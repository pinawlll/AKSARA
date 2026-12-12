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
let studentToken = '';

function bearer(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

beforeAll(async () => {
  await prepareTestDatabase();
  await seed(env.TEST_DATABASE_URL_MIGRATION, { reset: true });
  client = await createTestClient();
  kaprodiToken = (await login(demoData.kaprodi.identifier, demoData.passwords.kaprodi)).accessToken;
  studentToken = (await login(demoData.candidateStudents[0].identifier, demoData.passwords.student))
    .accessToken;
}, 60_000);

beforeEach(async () => {
  await seed(env.TEST_DATABASE_URL_MIGRATION, { reset: true });
});

afterAll(async () => {
  await client.end();
  await closePool();
});

describe('GET /api/v1/allocations', () => {
  it('lists committed allocations with student, lecturer, slot, and approver details for KAPRODI', async () => {
    await request(app)
      .post(`/api/v1/applications/${demoData.pendingApplications[0].id}/approve`)
      .set(bearer(kaprodiToken))
      .expect(200);

    const response = await request(app)
      .get('/api/v1/allocations?limit=100')
      .set(bearer(kaprodiToken));
    expect(response.status).toBe(200);
    expect(response.body.meta.total).toBe(5);
    expect(response.body.data).toContainEqual(
      expect.objectContaining({
        applicationId: demoData.pendingApplications[0].id,
        studentName: demoData.candidateStudents[0].name,
        lecturerCode: demoData.lecturers.a.lecturerCode,
        slotNo: 5,
        approvedBy: demoData.kaprodi.id,
        approverName: demoData.kaprodi.name,
      }),
    );
    const studentHistory = await request(app)
      .get('/api/v1/applications/me?limit=100')
      .set(bearer(studentToken));
    expect(studentHistory.body.data).toContainEqual(
      expect.objectContaining({ id: demoData.pendingApplications[0].id, status: 'APPROVED' }),
    );
  });

  it('requires authentication and KAPRODI role', async () => {
    expect((await request(app).get('/api/v1/allocations')).status).toBe(401);
    const student = await request(app).get('/api/v1/allocations').set(bearer(studentToken));
    expect(student.status).toBe(403);
    expect(student.body.error?.code).toBe('FORBIDDEN');
  });
});
