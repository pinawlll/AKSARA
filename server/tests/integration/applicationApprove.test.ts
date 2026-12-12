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

function approve(token: string, applicationId: string) {
  return request(app).post(`/api/v1/applications/${applicationId}/approve`).set(bearer(token));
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

describe('POST /api/v1/applications/:id/approve', () => {
  it('allocates one free slot and records approver metadata atomically', async () => {
    const before = await client.query<{ capacity: number; allocated: number }>(
      `select (select count(*)::integer from lecturer_slots where lecturer_id = $1) as capacity,
              (select count(*)::integer from allocations where lecturer_id = $1) as allocated`,
      [demoData.lecturers.a.id],
    );
    const response = await approve(kaprodiToken, demoData.pendingApplications[0].id);
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      id: demoData.pendingApplications[0].id,
      status: 'APPROVED',
    });
    expect(response.body.data.approvedBy).toBe(demoData.kaprodi.id);
    expect(response.body.data.approvedAt).toEqual(expect.any(String));

    const after = await client.query<{
      capacity: number;
      allocated: number;
      slot_no: number;
      approved_by: string;
      has_approval_time: boolean;
    }>(
      `select (select count(*)::integer from lecturer_slots where lecturer_id = $1) as capacity,
              (select count(*)::integer from allocations where lecturer_id = $1) as allocated,
              al.slot_no, al.approved_by, (al.approved_at is not null) as has_approval_time
       from allocations al where al.application_id = $2`,
      [demoData.lecturers.a.id, demoData.pendingApplications[0].id],
    );
    expect(after.rows[0]).toMatchObject({
      capacity: before.rows[0]?.capacity,
      allocated: 5,
      slot_no: 5,
      approved_by: demoData.kaprodi.id,
      has_approval_time: true,
    });
  });

  it('keeps a full lecturer application pending and rejects zero-capacity lecturers', async () => {
    const first = await approve(kaprodiToken, demoData.pendingApplications[0].id);
    expect(first.status).toBe(200);
    const full = await approve(kaprodiToken, demoData.pendingApplications[1].id);
    expect(full.status).toBe(409);
    expect(full.body.error?.code).toBe('QUOTA_FULL');
    const fullState = await client.query<{ decision: string; allocation_count: number }>(
      `select a.decision,
              (select count(*)::integer from allocations al where al.application_id = a.id) as allocation_count
       from applications a where a.id = $1`,
      [demoData.pendingApplications[1].id],
    );
    expect(fullState.rows[0]).toEqual({ decision: 'OPEN', allocation_count: 0 });

    await client.query('update applications set lecturer_id = $2 where id = $1', [
      demoData.pendingApplications[2].id,
      demoData.lecturers.c.id,
    ]);
    const zero = await approve(kaprodiToken, demoData.pendingApplications[2].id);
    expect(zero.status).toBe(409);
    expect(zero.body.error?.code).toBe('QUOTA_FULL');
    const pending = await client.query<{
      decision: string;
      allocation_count: number;
      capacity: number;
    }>(
      `select a.decision,
              (select count(*)::integer from allocations al where al.application_id = a.id) as allocation_count,
              (select count(*)::integer from lecturer_slots s where s.lecturer_id = a.lecturer_id) as capacity
       from applications a where a.id = $1`,
      [demoData.pendingApplications[2].id],
    );
    expect(pending.rows[0]).toEqual({ decision: 'OPEN', allocation_count: 0, capacity: 0 });
  });

  it('rejects repeated approval without allocating another slot', async () => {
    const first = await approve(kaprodiToken, demoData.pendingApplications[0].id);
    expect(first.status).toBe(200);
    const repeated = await approve(kaprodiToken, demoData.pendingApplications[0].id);
    expect(repeated.status).toBe(409);
    expect(repeated.body.error?.code).toBe('APPLICATION_NOT_PENDING');
    const count = await client.query<{ count: number }>(
      'select count(*)::integer as count from allocations where application_id = $1',
      [demoData.pendingApplications[0].id],
    );
    expect(count.rows[0]?.count).toBe(1);
  });

  it('requires KAPRODI and maps invalid and missing application IDs', async () => {
    expect((await approve(studentToken, demoData.pendingApplications[0].id)).status).toBe(403);
    expect((await approve(kaprodiToken, 'bad-id')).status).toBe(400);
    const missing = await approve(kaprodiToken, '00000000-0000-4000-8000-000000009999');
    expect(missing.status).toBe(404);
  });
});
