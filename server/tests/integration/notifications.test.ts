import type { Client } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { closePool } from '../../src/db/pool.js';
import { demoData, seed } from '../../src/db/seed.js';
import { login } from '../../src/services/authService.js';
import { createTestClient, prepareTestDatabase } from '../helpers/testDatabase.js';

const app = createApp();
let client: Client;
let kaprodiToken = '';
let ownerToken = '';
let otherStudentToken = '';
let candidateToken = '';

function bearer(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

beforeAll(async () => {
  await prepareTestDatabase();
  await seed(env.TEST_DATABASE_URL_MIGRATION, { reset: true });
  client = await createTestClient();
  kaprodiToken = (await login(demoData.kaprodi.identifier, demoData.passwords.kaprodi)).accessToken;
  // Owner of first pending application (studentIndex 0 -> candidateStudents[0]).
  ownerToken = (await login(demoData.candidateStudents[0].identifier, demoData.passwords.student)).accessToken;
  otherStudentToken = (
    await login(demoData.candidateStudents[1].identifier, demoData.passwords.student)
  ).accessToken;
  candidateToken = (
    await login(demoData.candidateStudents[0].identifier, demoData.passwords.student)
  ).accessToken;
}, 60_000);

beforeEach(async () => {
  await seed(env.TEST_DATABASE_URL_MIGRATION, { reset: true });
});

afterAll(async () => {
  await client.end();
  await closePool();
});

describe('T44 — Notifikasi in-app', () => {
  it('mengirim notifikasi APPLICATION_SUBMITTED ke Kaprodi saat mahasiswa mengajukan baru', async () => {
    // Bebaskan candidateStudents[0] dari pengajuan pending seed agar bisa submit baru.
    await client.query('delete from applications where id = $1', [demoData.pendingApplications[0].id]);

    const created = await request(app)
      .post('/api/v1/applications')
      .set(bearer(candidateToken))
      .send({
        lecturerId: demoData.lecturers.a.id,
        title: 'Sistem Rekomendasi Tugas Akhir',
        proposalSummary: 'Sistem ini membantu mahasiswa menemukan tugas akhir yang sesuai minat.',
      });
    expect(created.status).toBe(201);
    const applicationId = created.body.data.id as string;

    const inbox = await request(app).get('/api/v1/notifications').set(bearer(kaprodiToken));
    expect(inbox.status).toBe(200);
    expect(inbox.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'APPLICATION_SUBMITTED',
          referenceId: applicationId,
          isRead: false,
        }),
      ]),
    );

    // Retry submit gagal 409 (satu pengajuan terbuka) dan tidak ada notifikasi duplikat.
    const retry = await request(app)
      .post('/api/v1/applications')
      .set(bearer(candidateToken))
      .send({
        lecturerId: demoData.lecturers.a.id,
        title: 'Sistem Rekomendasi Tugas Akhir Duplikat',
        proposalSummary: 'Percobaan kedua yang harus ditolak karena sudah ada pengajuan aktif.',
      });
    expect(retry.status).toBe(409);

    const count = await client.query<{ count: number }>(
      `select count(*)::integer as count from notifications where type = 'APPLICATION_SUBMITTED' and reference_id = $1`,
      [applicationId],
    );
    expect(count.rows[0]?.count).toBe(1);
  });

  it('mengirim REVISION_REQUESTED ke mahasiswa, DOCUMENT_RESUBMITTED ke peninjau, dan menghormati read state', async () => {
    const applicationId = demoData.pendingApplications[0].id;

    // Kaprodi meminta revisi.
    const rev = await request(app)
      .post(`/api/v1/applications/${applicationId}/revisions`)
      .set(bearer(kaprodiToken))
      .send({ reason: 'Perjelas latar belakang dan tinjauan pustaka proposal.' });
    expect(rev.status).toBe(201);

    const studentInbox = await request(app).get('/api/v1/notifications').set(bearer(ownerToken));
    expect(studentInbox.status).toBe(200);
    const revisionNotification = studentInbox.body.data.find(
      (item: { type: string }) => item.type === 'REVISION_REQUESTED',
    );
    expect(revisionNotification).toBeDefined();
    expect(revisionNotification.isRead).toBe(false);
    expect(revisionNotification.referenceId).toBe(applicationId);

    // Mahasiswa lain tidak melihat notifikasi pemilik.
    const otherInbox = await request(app).get('/api/v1/notifications').set(bearer(otherStudentToken));
    expect(otherInbox.status).toBe(200);
    expect(otherInbox.body.data).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ id: revisionNotification.id })]),
    );

    // Mahasiswa resubmit.
    const pdf = Buffer.from('%PDF-1.4 T44 resubmit %%EOF');
    const resubmitted = await request(app)
      .post(`/api/v1/applications/${applicationId}/resubmit`)
      .set(bearer(ownerToken))
      .set('Content-Type', 'application/pdf')
      .set('X-Filename', 'proposal-revisi.pdf')
      .send(pdf);
    expect(resubmitted.status).toBe(200);

    const kaprodiInbox = await request(app).get('/api/v1/notifications').set(bearer(kaprodiToken));
    expect(kaprodiInbox.status).toBe(200);
    expect(kaprodiInbox.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: 'DOCUMENT_RESUBMITTED', referenceId: applicationId }),
      ]),
    );

    // Mahasiswa menandai notifikasinya sebagai dibaca.
    const beforeUnread = await request(app)
      .get('/api/v1/notifications/unread-count')
      .set(bearer(ownerToken));
    expect(beforeUnread.status).toBe(200);
    expect(beforeUnread.body.data.count).toBeGreaterThanOrEqual(1);

    const markRead = await request(app)
      .post(`/api/v1/notifications/${revisionNotification.id}/read`)
      .set(bearer(ownerToken));
    expect(markRead.status).toBe(200);
    expect(markRead.body.data.isRead).toBe(true);

    const afterUnread = await request(app)
      .get('/api/v1/notifications/unread-count')
      .set(bearer(ownerToken));
    expect(afterUnread.body.data.count).toBe(beforeUnread.body.data.count - 1);

    const unreadOnly = await request(app)
      .get('/api/v1/notifications?unreadOnly=true')
      .set(bearer(ownerToken));
    expect(unreadOnly.body.data).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ id: revisionNotification.id })]),
    );

    // Mahasiswa lain tidak bisa menandai notifikasi pemilik sebagai dibaca.
    const stolenRead = await request(app)
      .post(`/api/v1/notifications/${revisionNotification.id}/read`)
      .set(bearer(otherStudentToken));
    expect(stolenRead.status).toBe(404);

    // Mark-all dibaca bersifat idempoten.
    const markAll = await request(app)
      .post('/api/v1/notifications/read-all')
      .set(bearer(ownerToken));
    expect(markAll.status).toBe(200);
    const afterAllUnread = await request(app)
      .get('/api/v1/notifications/unread-count')
      .set(bearer(ownerToken));
    expect(afterAllUnread.body.data.count).toBe(0);
  });

  it('mengirim APPLICATION_APPROVED ke mahasiswa dan tidak menduplikat pada approve berulang', async () => {
    // Bebaskan dulu supaya Bisa diapprove
    await client.query('delete from applications where id = $1', [demoData.pendingApplications[0].id]);
    const applicationId = demoData.pendingApplications[0].id;

    const approved = await request(app)
      .post(`/api/v1/applications/${applicationId}/approve`)
      .set(bearer(kaprodiToken));
    expect(approved.status).toBe(200);

    const studentInbox = await request(app).get('/api/v1/notifications').set(bearer(ownerToken));
    expect(studentInbox.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: 'APPLICATION_APPROVED', referenceId: applicationId }),
      ]),
    );

    const retry = await request(app)
      .post(`/api/v1/applications/${applicationId}/approve`)
      .set(bearer(kaprodiToken));
    expect(retry.status).toBe(409);

    const count = await client.query<{ count: number }>(
      `select count(*)::integer as count from notifications where type = 'APPLICATION_APPROVED' and reference_id = $1`,
      [applicationId],
    );
    expect(count.rows[0]?.count).toBe(1);
  });

  it('mengirim APPLICATION_REJECTED ke mahasiswa dan tidak menduplikat pada reject berulang', async () => {
    const applicationId = demoData.pendingApplications[1].id;
    // pendingApplications[1] owner is candidateStudents[1]
    const ownerOfSecond = demoData.candidateStudents[1];
    const secondOwnerToken = (
      await login(ownerOfSecond.identifier, demoData.passwords.student)
    ).accessToken;

    const rejected = await request(app)
      .post(`/api/v1/applications/${applicationId}/reject`)
      .set(bearer(kaprodiToken))
      .send({ reason: 'Topik sudah terlalu umum dan kurang kebaruan.' });
    expect(rejected.status).toBe(200);

    const studentInbox = await request(app)
      .get('/api/v1/notifications')
      .set(bearer(secondOwnerToken));
    expect(studentInbox.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: 'APPLICATION_REJECTED', referenceId: applicationId }),
      ]),
    );

    const retry = await request(app)
      .post(`/api/v1/applications/${applicationId}/reject`)
      .set(bearer(kaprodiToken))
      .send({ reason: 'Alasan ulangan.' });
    expect(retry.status).toBe(409);

    const count = await client.query<{ count: number }>(
      `select count(*)::integer as count from notifications where type = 'APPLICATION_REJECTED' and reference_id = $1`,
      [applicationId],
    );
    expect(count.rows[0]?.count).toBe(1);
  });

  it('membutuhkan autentikasi', async () => {
    const response = await request(app).get('/api/v1/notifications');
    expect(response.status).toBe(401);
  });
});
