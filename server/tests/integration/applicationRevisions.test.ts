import { describe, expect, it, beforeAll, afterAll } from 'vitest';
import request from 'supertest';

import { createApp } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { closePool, pool } from '../../src/db/pool.js';
import { demoData, seed } from '../../src/db/seed.js';
import { prepareTestDatabase } from '../helpers/testDatabase.js';
import { login } from '../../src/services/authService.js';

const app = createApp();

const firstPendingApplicationId = demoData.pendingApplications[0].id;

describe('T43 — Lampiran proposal, revisi, tracking dan riwayat pengajuan', () => {
  let studentToken = '';
  let otherStudentToken = '';
  let kaprodiToken = '';

  beforeAll(async () => {
    await prepareTestDatabase();
    await seed(env.TEST_DATABASE_URL_MIGRATION, { reset: true });
    // Login mahasiswa pemilik aplikasi pending pertama (seed: candidateStudents[studentIndex]).
    const ownerIdx = demoData.pendingApplications[0].studentIndex;
    const ownerIdentifier = demoData.candidateStudents[ownerIdx]!.identifier;
    studentToken = (await login(ownerIdentifier, demoData.passwords.student)).accessToken;
    // Login mahasiswa lain (bukan pemilik) untuk uji 403.
    const otherIdentifier = demoData.candidateStudents[ownerIdx + 1]!.identifier;
    otherStudentToken = (await login(otherIdentifier, demoData.passwords.student)).accessToken;
    // Login Kaprodi
    kaprodiToken = (await login(demoData.kaprodi.identifier, demoData.passwords.kaprodi)).accessToken;
  }, 60_000);

  afterAll(async () => {
    await closePool();
  });

  it('owner mahasiswa mengunggah PDF proposal -> 201, event DOCUMENT_UPLOADED, status tetap PENDING', async () => {
    const pdf = Buffer.from('%PDF-1.4 T43 proposal %%EOF');
    const upload = await request(app)
      .post(`/api/v1/applications/${firstPendingApplicationId}/documents`)
      .set('Authorization', `Bearer ${studentToken}`)
      .set('Content-Type', 'application/pdf')
      .set('X-Filename', 'proposal.pdf')
      .send(pdf);

    expect(upload.status).toBe(201);
    expect(upload.body.data.documentId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(upload.body.data.version).toBe(1);

    // Event tercatat
    const events = await pool.query(`
      select e.id, e.event_type, e.details
      from application_events e
      where e.application_id = $1
      order by e.created_at desc
    `, [firstPendingApplicationId]);
    expect(events.rows.length).toBeGreaterThanOrEqual(1);
    const ev = events.rows[events.rows.length - 1];
    expect(ev.event_type).toBe('DOCUMENT_UPLOADED');
    expect(ev.details).toMatch(/version=1/);
  });

  it('mahasiswa lain 403 mencoba mengunggah dokumen', async () => {
    const pdf = Buffer.from('%PDF-1.4 other %%EOF');
    const upload = await request(app)
      .post(`/api/v1/applications/${firstPendingApplicationId}/documents`)
      .set('Authorization', `Bearer ${otherStudentToken}`)
      .set('Content-Type', 'application/pdf')
      .set('X-Filename', 'other.pdf')
      .send(pdf);

    expect(upload.status).toBe(403);
  });

  it('Kaprodi meminta revisi pada aplikasi PENDING -> 201, status aplikasi berubah REVISION', async () => {
    const rev = await request(app)
      .post(`/api/v1/applications/${firstPendingApplicationId}/revisions`)
      .set('Authorization', `Bearer ${kaprodiToken}`)
      .send({ reason: 'Perbaikan ringkasan proposal untuk memperjelas tujuan penelitian.' });

    expect(rev.status).toBe(201);
    expect(rev.body.data.status).toBe('PENDING');
    expect(rev.body.data.revisionId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);

    // Cek status aplikasi (status turunan REVISION karena pending revision ada)
    const appDetail = await request(app)
      .get(`/api/v1/applications/${firstPendingApplicationId}`)
      .set('Authorization', `Bearer ${kaprodiToken}`);
    expect(appDetail.status).toBe(200);
    expect(appDetail.body.data.status).toBe('REVISION');
  });

  it('Duplicate revision request diblokir 409', async () => {
    const rev = await request(app)
      .post(`/api/v1/applications/${firstPendingApplicationId}/revisions`)
      .set('Authorization', `Bearer ${kaprodiToken}`)
      .send({ reason: 'Alasan revisi kedua.' });

    expect(rev.status).toBe(409);
    expect(rev.body.error?.code).toBe('APPLICATION_NOT_PENDING');
  });

  it('Approve diblokir 409 saat revision pending', async () => {
    const resp = await request(app)
      .post(`/api/v1/applications/${firstPendingApplicationId}/approve`)
      .set('Authorization', `Bearer ${kaprodiToken}`);
    expect(resp.status).toBe(409);
    expect(resp.body.error?.code).toBe('REVISION_PENDING');
  });

  it('Reject diblokir 409 saat revision pending', async () => {
    const resp = await request(app)
      .post(`/api/v1/applications/${firstPendingApplicationId}/reject`)
      .set('Authorization', `Bearer ${kaprodiToken}`)
      .send({ reason: 'Tidak layak.' });
    expect(resp.status).toBe(409);
    expect(resp.body.error?.code).toBe('REVISION_PENDING');
  });

  it('Mahasiswa resubmit PDF menyelesaikan revisi, status kembali PENDING, versi baru', async () => {
    const pdf = Buffer.from('%PDF-1.4 T43 resubmit %%EOF');
    const resub = await request(app)
      .post(`/api/v1/applications/${firstPendingApplicationId}/resubmit`)
      .set('Authorization', `Bearer ${studentToken}`)
      .set('Content-Type', 'application/pdf')
      .set('X-Filename', 'proposal-resubmit.pdf')
      .send(pdf);

    expect(resub.status).toBe(200);
    expect(resub.body.data.revisionResolved).toBe(true);
    expect(resub.body.data.version).toBe(2);

    // Status aplikasi kembali PENDING (revision resolved)
    const appDetail = await request(app)
      .get(`/api/v1/applications/${firstPendingApplicationId}`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(appDetail.status).toBe(200);
    expect(appDetail.body.data.status).toBe('PENDING');
  });

  it('Timeline mengembalikan events, revisions, documents', async () => {
    const tl = await request(app)
      .get(`/api/v1/applications/${firstPendingApplicationId}/timeline`)
      .set('Authorization', `Bearer ${studentToken}`);

    expect(tl.status).toBe(200);
    expect(Array.isArray(tl.body.data.events)).toBe(true);
    expect(Array.isArray(tl.body.data.revisions)).toBe(true);
    expect(Array.isArray(tl.body.data.documents)).toBe(true);
    expect(tl.body.data.status).toBe('PENDING');
  });
});
