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
const REJECTION_REASON = 'Topik belum sesuai dengan bidang dosen.';
const RESUBMIT_PAYLOAD = {
  title: 'Pengajuan ulang setelah penolakan',
  proposalSummary: 'Ringkasan proposal untuk pengajuan ulang setelah ditolak.',
  lecturerId: demoData.lecturers.a.id,
};

let client: Client;
let studentToken = '';
let kaprodiToken = '';

function bearer(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

function rejectApplication(token: string, applicationId: string, reason: unknown) {
  return request(app)
    .post(`/api/v1/applications/${applicationId}/reject`)
    .set(bearer(token))
    .send({ reason });
}

beforeAll(async () => {
  await prepareTestDatabase();
  await seed(env.TEST_DATABASE_URL_MIGRATION, { reset: true });
  client = await createTestClient();
  studentToken = (await login(demoData.candidateStudents[0].identifier, demoData.passwords.student))
    .accessToken;
  kaprodiToken = (await login(demoData.kaprodi.identifier, demoData.passwords.kaprodi)).accessToken;
}, 60_000);

afterAll(async () => {
  await client.end();
  await closePool();
});

describe('POST /api/v1/applications/:id/reject', () => {
  it('rejects PENDING atomically, preserves quota, and allows the student to resubmit', async () => {
    const before = await client.query<{ count: number }>(
      'select count(*)::integer as count from allocations where lecturer_id = $1',
      [demoData.lecturers.a.id],
    );

    const response = await rejectApplication(
      kaprodiToken,
      demoData.pendingApplications[0].id,
      `  ${REJECTION_REASON}  `,
    );

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      id: demoData.pendingApplications[0].id,
      status: 'REJECTED',
      rejectionReason: REJECTION_REASON,
    });
    expect(response.body.data.rejectedAt).toEqual(expect.any(String));

    const stored = await client.query<{
      decision: string;
      rejected_by: string;
      rejection_reason: string;
      has_allocation: boolean;
    }>(
      `select a.decision, a.rejected_by, a.rejection_reason,
              exists(select 1 from allocations al where al.application_id = a.id) as has_allocation
       from applications a where a.id = $1`,
      [demoData.pendingApplications[0].id],
    );
    expect(stored.rows[0]).toMatchObject({
      decision: 'REJECTED',
      rejected_by: demoData.kaprodi.id,
      rejection_reason: REJECTION_REASON,
      has_allocation: false,
    });

    const after = await client.query<{ count: number }>(
      'select count(*)::integer as count from allocations where lecturer_id = $1',
      [demoData.lecturers.a.id],
    );
    expect(after.rows[0]?.count).toBe(before.rows[0]?.count);

    const resubmission = await request(app)
      .post('/api/v1/applications')
      .set(bearer(studentToken))
      .send(RESUBMIT_PAYLOAD);
    expect(resubmission.status).toBe(201);
    expect(resubmission.body.data.status).toBe('PENDING');
  });

  it('rejects a blank, short, or too-long reason without changing the application', async () => {
    for (const reason of ['', '  ', 'no', 'x'.repeat(501)]) {
      const response = await rejectApplication(
        kaprodiToken,
        demoData.pendingApplications[1].id,
        reason,
      );
      expect(response.status).toBe(400);
      expect(response.body.error?.code).toBe('VALIDATION_ERROR');
    }

    const state = await client.query<{
      decision: string;
      rejected_by: string | null;
      rejected_at: Date | null;
      rejection_reason: string | null;
    }>(
      `select decision, rejected_by, rejected_at, rejection_reason
       from applications where id = $1`,
      [demoData.pendingApplications[1].id],
    );
    expect(state.rows[0]).toEqual({
      decision: 'OPEN',
      rejected_by: null,
      rejected_at: null,
      rejection_reason: null,
    });
  });

  it('rejects already-approved and already-rejected applications as terminal', async () => {
    const approved = await rejectApplication(
      kaprodiToken,
      demoData.approvedApplications[0].id,
      REJECTION_REASON,
    );
    expect(approved.status).toBe(409);
    expect(approved.body.error?.code).toBe('APPLICATION_NOT_PENDING');

    const first = await rejectApplication(
      kaprodiToken,
      demoData.pendingApplications[2].id,
      REJECTION_REASON,
    );
    expect(first.status).toBe(200);
    const second = await rejectApplication(
      kaprodiToken,
      demoData.pendingApplications[2].id,
      REJECTION_REASON,
    );
    expect(second.status).toBe(409);
    expect(second.body.error?.code).toBe('APPLICATION_NOT_PENDING');
  });

  it('requires KAPRODI role and validates application IDs', async () => {
    const forbidden = await rejectApplication(
      studentToken,
      demoData.pendingApplications[1].id,
      REJECTION_REASON,
    );
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error?.code).toBe('FORBIDDEN');

    const invalidId = await rejectApplication(kaprodiToken, 'not-a-uuid', REJECTION_REASON);
    expect(invalidId.status).toBe(400);

    const missing = await rejectApplication(
      kaprodiToken,
      '00000000-0000-4000-8000-000000009999',
      REJECTION_REASON,
    );
    expect(missing.status).toBe(404);
  });
});
