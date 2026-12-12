import type { Client } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createApp } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { closePool } from '../../src/db/pool.js';
import { demoData, seed } from '../../src/db/seed.js';
import { login } from '../../src/services/authService.js';
import { createTestClient, prepareTestDatabase } from '../helpers/testDatabase.js';

const app = createApp();
const pending = demoData.pendingApplications[0];
const otherPending = demoData.pendingApplications[1];
const VALID_TITLE = 'Riwayat Sistem Informasi Kuota Bimbingan';
const VALID_SUMMARY = 'Ringkasan proposal untuk menguji status riwayat pengajuan.';

let client: Client;
let studentToken = '';
let kaprodiToken = '';
let rejectedApplicationId = '';

function bearer(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

beforeAll(async () => {
  await prepareTestDatabase();
  await seed(env.TEST_DATABASE_URL_MIGRATION, { reset: true });
  client = await createTestClient();
  studentToken = (await login(demoData.candidateStudents[0].identifier, demoData.passwords.student))
    .accessToken;
  kaprodiToken = (await login(demoData.kaprodi.identifier, demoData.passwords.kaprodi)).accessToken;
  const rejected = await client.query<{ id: string }>(
    `insert into applications
       (student_id, lecturer_id, title, proposal_summary,
        decision, rejected_by, rejected_at, rejection_reason)
     values ($1, $2, $3, $4, 'REJECTED', $5, now(), 'Topik perlu diperbaiki.')
     returning id`,
    [
      demoData.candidateStudents[0].id,
      demoData.lecturers.a.id,
      VALID_TITLE,
      VALID_SUMMARY,
      demoData.kaprodi.id,
    ],
  );
  rejectedApplicationId = rejected.rows[0]?.id ?? '';
}, 60_000);

afterAll(async () => {
  await client.end();
  await closePool();
});

describe('API baca pengajuan', () => {
  it('returns only the authenticated student history with status derived from allocations', async () => {
    const response = await request(app).get('/api/v1/applications/me').set(bearer(studentToken));

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(2);
    expect(response.body.data.map((item: { status: string }) => item.status).sort()).toEqual([
      'PENDING',
      'REJECTED',
    ]);
    expect(
      response.body.data.every(
        (item: { studentId: string }) => item.studentId === demoData.candidateStudents[0].id,
      ),
    ).toBe(true);
    expect(response.body.meta).toMatchObject({ page: 1, limit: 20, total: 2, totalPages: 1 });
  });

  it('lists Kaprodi applications with derived status filters and pagination', async () => {
    const page = await request(app)
      .get('/api/v1/applications?page=1&limit=2')
      .set(bearer(kaprodiToken));

    expect(page.status).toBe(200);
    expect(page.body.data).toHaveLength(2);
    expect(page.body.meta).toMatchObject({ page: 1, limit: 2, total: 8, totalPages: 4 });
    expect(
      page.body.data.every((item: { status: string }) =>
        ['PENDING', 'APPROVED', 'REJECTED'].includes(item.status),
      ),
    ).toBe(true);

    const approved = await request(app)
      .get('/api/v1/applications?status=APPROVED&limit=100')
      .set(bearer(kaprodiToken));
    expect(approved.status).toBe(200);
    expect(approved.body.data).toHaveLength(4);
    expect(approved.body.data.every((item: { status: string }) => item.status === 'APPROVED')).toBe(
      true,
    );
    expect(approved.body.meta.total).toBe(4);
  });

  it('allows owners and Kaprodi to read detail but hides another student application', async () => {
    const own = await request(app)
      .get(`/api/v1/applications/${pending.id}`)
      .set(bearer(studentToken));
    expect(own.status).toBe(200);
    expect(own.body.data.status).toBe('PENDING');

    const other = await request(app)
      .get(`/api/v1/applications/${otherPending.id}`)
      .set(bearer(studentToken));
    expect(other.status).toBe(404);
    expect(other.body.error?.code).toBe('NOT_FOUND');

    const kaprodi = await request(app)
      .get(`/api/v1/applications/${otherPending.id}`)
      .set(bearer(kaprodiToken));
    expect(kaprodi.status).toBe(200);
    expect(kaprodi.body.data.status).toBe('PENDING');

    const rejected = await request(app)
      .get(`/api/v1/applications/${rejectedApplicationId}`)
      .set(bearer(studentToken));
    expect(rejected.status).toBe(200);
    expect(rejected.body.data.status).toBe('REJECTED');
    expect(rejected.body.data.rejectionReason).toBe('Topik perlu diperbaiki.');
  });

  it('restricts list routes by role and validates pagination, status, and IDs', async () => {
    const studentList = await request(app).get('/api/v1/applications').set(bearer(studentToken));
    expect(studentList.status).toBe(403);

    const kaprodiHistory = await request(app)
      .get('/api/v1/applications/me')
      .set(bearer(kaprodiToken));
    expect(kaprodiHistory.status).toBe(403);

    const invalidStatus = await request(app)
      .get('/api/v1/applications?status=OPEN')
      .set(bearer(kaprodiToken));
    expect(invalidStatus.status).toBe(400);

    const invalidPage = await request(app)
      .get('/api/v1/applications?page=0')
      .set(bearer(kaprodiToken));
    expect(invalidPage.status).toBe(400);

    const invalidId = await request(app)
      .get('/api/v1/applications/not-a-uuid')
      .set(bearer(studentToken));
    expect(invalidId.status).toBe(400);

    const missing = await request(app)
      .get('/api/v1/applications/00000000-0000-4000-8000-000000009999')
      .set(bearer(kaprodiToken));
    expect(missing.status).toBe(404);

    const unauthenticated = await request(app).get('/api/v1/applications/me');
    expect(unauthenticated.status).toBe(401);
  });
});
