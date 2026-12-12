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
const validPayload = {
  title: '  Sistem Informasi Kuota Bimbingan Tugas Akhir  ',
  proposalSummary:
    '  Penelitian ini membahas sistem informasi untuk mengelola kuota bimbingan tugas akhir.  ',
  lecturerId: demoData.lecturers.a.id,
};

let client: Client;
let studentToken = '';
let kaprodiToken = '';

function bearer(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

async function submitApplication(token: string, payload: Record<string, unknown> = validPayload) {
  return request(app).post('/api/v1/applications').set(bearer(token)).send(payload);
}

beforeAll(async () => {
  await prepareTestDatabase();
  await seed(env.TEST_DATABASE_URL_MIGRATION, { reset: true });
  client = await createTestClient();
  studentToken = (await login(demoData.candidateStudents[0].identifier, demoData.passwords.student))
    .accessToken;
  kaprodiToken = (await login(demoData.kaprodi.identifier, demoData.passwords.kaprodi)).accessToken;
}, 60_000);

beforeEach(async () => {
  await seed(env.TEST_DATABASE_URL_MIGRATION, { reset: true });
  // Bebaskan satu fixture mahasiswa untuk request API di setiap test.
  await client.query('delete from applications where id = $1', [
    demoData.pendingApplications[0].id,
  ]);
});

afterAll(async () => {
  await client.end();
  await closePool();
});

describe('POST /api/v1/applications', () => {
  it('creates a PENDING application for the authenticated student', async () => {
    const response = await submitApplication(studentToken);

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      lecturerId: demoData.lecturers.a.id,
      title: validPayload.title.trim(),
      proposalSummary: validPayload.proposalSummary.trim(),
      status: 'PENDING',
    });

    const saved = await client.query<{
      student_id: string;
      lecturer_id: string;
      decision: string;
      title: string;
      proposal_summary: string;
    }>(
      `select student_id, lecturer_id, decision, title, proposal_summary
       from applications where id = $1`,
      [response.body.data.id as string],
    );
    expect(saved.rows[0]).toEqual({
      student_id: demoData.candidateStudents[0].id,
      lecturer_id: demoData.lecturers.a.id,
      decision: 'OPEN',
      title: validPayload.title.trim(),
      proposal_summary: validPayload.proposalSummary.trim(),
    });
    const allocations = await client.query<{ count: number }>(
      'select count(*)::integer as count from allocations where application_id = $1',
      [response.body.data.id as string],
    );
    expect(allocations.rows[0]?.count).toBe(0);
  });

  it('validates title, summary, and lecturer identifier at the API boundary', async () => {
    const invalidPayloads = [
      { ...validPayload, title: 'abc' },
      { ...validPayload, proposalSummary: 'Pendek' },
      { ...validPayload, title: 'x'.repeat(201) },
      { ...validPayload, proposalSummary: 'x'.repeat(5001) },
      { ...validPayload, lecturerId: 'bukan-uuid' },
    ];

    for (const payload of invalidPayloads) {
      const response = await submitApplication(studentToken, payload);
      expect(response.status, JSON.stringify(payload)).toBe(400);
      expect(response.body.error?.code).toBe('VALIDATION_ERROR');
    }

    const count = await client.query<{ count: number }>(
      'select count(*)::integer as count from applications where student_id = $1',
      [demoData.candidateStudents[0].id],
    );
    expect(count.rows[0]?.count).toBe(0);
  });

  it('returns 404 when the selected lecturer does not exist', async () => {
    const response = await submitApplication(studentToken, {
      ...validPayload,
      lecturerId: '00000000-0000-4000-8000-000000009999',
    });

    expect(response.status).toBe(404);
    expect(response.body.error?.code).toBe('NOT_FOUND');
  });

  it('maps a second active submission to 409 without inserting another row', async () => {
    const first = await submitApplication(studentToken);
    const second = await submitApplication(studentToken);

    expect(first.status).toBe(201);
    expect(second.status).toBe(409);
    expect(second.body.error?.code).toBe('ACTIVE_APPLICATION_EXISTS');

    const count = await client.query<{ count: number }>(
      `select count(*)::integer as count
       from applications where student_id = $1 and decision = 'OPEN'`,
      [demoData.candidateStudents[0].id],
    );
    expect(count.rows[0]?.count).toBe(1);
  });

  it('accepts a PENDING submission even when the lecturer has no free quota', async () => {
    const pending = demoData.pendingApplications[1];
    const student = demoData.candidateStudents[pending.studentIndex];
    if (!student) {
      throw new Error('Fixture mahasiswa pending tidak ditemukan.');
    }
    await client.query(
      `insert into allocations
         (application_id, student_id, lecturer_id, slot_no, application_decision, approved_by)
       values ($1, $2, $3, 5, 'OPEN', $4)`,
      [pending.id, student.id, demoData.lecturers.a.id, demoData.kaprodi.id],
    );

    const response = await submitApplication(studentToken);

    expect(response.status).toBe(201);
    expect(response.body.data.status).toBe('PENDING');
    const counts = await client.query<{
      capacity: number;
      allocated: number;
      new_allocations: number;
    }>(
      `select
         (select count(*)::integer from lecturer_slots where lecturer_id = $1) as capacity,
         (select count(*)::integer from allocations where lecturer_id = $1) as allocated,
         (select count(*)::integer from allocations where application_id = $2) as new_allocations`,
      [demoData.lecturers.a.id, response.body.data.id as string],
    );
    expect(counts.rows[0]).toEqual({ capacity: 5, allocated: 5, new_allocations: 0 });
  });

  it('requires STUDENT role and authentication', async () => {
    const unauthenticated = await request(app).post('/api/v1/applications').send(validPayload);
    expect(unauthenticated.status).toBe(401);

    const kaprodi = await submitApplication(kaprodiToken);
    expect(kaprodi.status).toBe(403);
    expect(kaprodi.body.error?.code).toBe('FORBIDDEN');
  });
});
