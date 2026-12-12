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

interface LecturerQuota {
  readonly id: string;
  readonly lecturerCode: string;
  readonly name: string;
  readonly capacity: number;
  readonly allocated: number;
  readonly remaining: number;
}

let client: Client;
let studentToken = '';
let kaprodiToken = '';

function bearer(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

async function fetchLecturers(token: string) {
  return request(app).get('/api/v1/lecturers').set(bearer(token));
}

beforeAll(async () => {
  await prepareTestDatabase();
  await seed(env.TEST_DATABASE_URL_MIGRATION, { reset: true });
  client = await createTestClient();
  studentToken = (await login(demoData.allocatedStudents[0].identifier, demoData.passwords.student))
    .accessToken;
  kaprodiToken = (await login(demoData.kaprodi.identifier, demoData.passwords.kaprodi)).accessToken;
}, 60_000);

afterAll(async () => {
  await client.end();
  await closePool();
});

describe('GET /api/v1/lecturers', () => {
  it('requires an authenticated user', async () => {
    const response = await request(app).get('/api/v1/lecturers');

    expect(response.status).toBe(401);
    expect(response.body.error?.code).toBe('UNAUTHORIZED');
  });

  it('returns quota counts to both roles, including lecturers with no slots', async () => {
    const [studentResponse, kaprodiResponse] = await Promise.all([
      fetchLecturers(studentToken),
      fetchLecturers(kaprodiToken),
    ]);

    for (const response of [studentResponse, kaprodiResponse]) {
      expect(response.status).toBe(200);
      const lecturers = response.body.data as LecturerQuota[];
      expect(lecturers.map((lecturer) => lecturer.lecturerCode)).toEqual([
        'DSN-A',
        'DSN-B',
        'DSN-C',
      ]);
      expect(lecturers.find((lecturer) => lecturer.lecturerCode === 'DSN-A')).toMatchObject({
        capacity: 5,
        allocated: 4,
        remaining: 1,
      });
      expect(lecturers.find((lecturer) => lecturer.lecturerCode === 'DSN-C')).toMatchObject({
        capacity: 0,
        allocated: 0,
        remaining: 0,
      });
    }
  });

  it('reports full quota after a valid allocation fills the final slot', async () => {
    const pendingApplication = demoData.pendingApplications[0];
    const student = demoData.candidateStudents[pendingApplication.studentIndex];
    if (!student) {
      throw new Error('Fixture mahasiswa pending tidak ditemukan.');
    }

    await client.query(
      `insert into allocations
         (application_id, student_id, lecturer_id, slot_no, application_decision, approved_by)
       values ($1, $2, $3, 5, 'OPEN', $4)`,
      [pendingApplication.id, student.id, demoData.lecturers.a.id, demoData.kaprodi.id],
    );

    const response = await fetchLecturers(kaprodiToken);

    expect(response.status).toBe(200);
    const lecturers = response.body.data as LecturerQuota[];
    expect(lecturers.find((lecturer) => lecturer.lecturerCode === 'DSN-A')).toMatchObject({
      capacity: 5,
      allocated: 5,
      remaining: 0,
    });
  });
});

describe('POST /api/v1/lecturers', () => {
  it('creates a lecturer and its initial capacity atomically', async () => {
    const response = await request(app)
      .post('/api/v1/lecturers')
      .set(bearer(kaprodiToken))
      .send({ lecturerCode: 'DSN-T13-CREATE', name: 'Dosen Tiga Belas', capacity: 2 });

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      lecturerCode: 'DSN-T13-CREATE',
      name: 'Dosen Tiga Belas',
      capacity: 2,
      allocated: 0,
      remaining: 2,
    });

    const slots = await client.query<{ slot_no: number }>(
      'select slot_no from lecturer_slots where lecturer_id = $1 order by slot_no',
      [response.body.data.id as string],
    );
    expect(slots.rows.map((row) => row.slot_no)).toEqual([1, 2]);
  });
});

describe('PATCH /api/v1/lecturers/:id', () => {
  it('updates lecturer identity and preserves its quota', async () => {
    const created = await request(app)
      .post('/api/v1/lecturers')
      .set(bearer(kaprodiToken))
      .send({ lecturerCode: 'DSN-T13-PATCH', name: 'Nama Awal', capacity: 1 });

    const response = await request(app)
      .patch(`/api/v1/lecturers/${created.body.data.id as string}`)
      .set(bearer(kaprodiToken))
      .send({ lecturerCode: 'DSN-T13-UPDATED', name: 'Nama Baru' });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      lecturerCode: 'DSN-T13-UPDATED',
      name: 'Nama Baru',
      capacity: 1,
      allocated: 0,
      remaining: 1,
    });
  });
});

describe('PUT /api/v1/lecturers/:id/quota', () => {
  it('adds and removes empty slots to match requested capacities from 0 through 1000', async () => {
    const created = await request(app)
      .post('/api/v1/lecturers')
      .set(bearer(kaprodiToken))
      .send({ lecturerCode: 'DSN-T13-QUOTA', name: 'Dosen Kuota', capacity: 0 });
    const lecturerId = created.body.data.id as string;

    const maximum = await request(app)
      .put(`/api/v1/lecturers/${lecturerId}/quota`)
      .set(bearer(kaprodiToken))
      .send({ capacity: 1000 });

    expect(maximum.status).toBe(200);
    expect(maximum.body.data).toMatchObject({ capacity: 1000, allocated: 0, remaining: 1000 });

    const minimum = await request(app)
      .put(`/api/v1/lecturers/${lecturerId}/quota`)
      .set(bearer(kaprodiToken))
      .send({ capacity: 2 });

    expect(minimum.status).toBe(200);
    expect(minimum.body.data).toMatchObject({ capacity: 2, allocated: 0, remaining: 2 });
    const slots = await client.query<{ slot_no: number }>(
      'select slot_no from lecturer_slots where lecturer_id = $1 order by slot_no',
      [lecturerId],
    );
    expect(slots.rows.map((row) => row.slot_no)).toEqual([1, 2]);

    const zero = await request(app)
      .put(`/api/v1/lecturers/${lecturerId}/quota`)
      .set(bearer(kaprodiToken))
      .send({ capacity: 0 });
    expect(zero.status).toBe(200);
    expect(zero.body.data).toMatchObject({ capacity: 0, allocated: 0, remaining: 0 });
  });
});

describe('lecturer administration conflicts and authorization', () => {
  it('maps duplicate lecturer codes to a stable conflict response', async () => {
    const response = await request(app)
      .post('/api/v1/lecturers')
      .set(bearer(kaprodiToken))
      .send({ lecturerCode: 'DSN-A', name: 'Kode Duplikat', capacity: 0 });

    expect(response.status).toBe(409);
    expect(response.body.error?.code).toBe('LECTURER_CODE_EXISTS');

    const existing = await request(app)
      .patch(`/api/v1/lecturers/${demoData.lecturers.b.id}`)
      .set(bearer(kaprodiToken))
      .send({ lecturerCode: 'DSN-A' });
    expect(existing.status).toBe(409);
    expect(existing.body.error?.code).toBe('LECTURER_CODE_EXISTS');
  });

  it('rejects capacity below allocated students without changing any slots', async () => {
    await seed(env.TEST_DATABASE_URL_MIGRATION, { reset: true });
    const response = await request(app)
      .put(`/api/v1/lecturers/${demoData.lecturers.a.id}/quota`)
      .set(bearer(kaprodiToken))
      .send({ capacity: 3 });

    expect(response.status).toBe(409);
    expect(response.body.error?.code).toBe('QUOTA_BELOW_ALLOCATED');
    const counts = await client.query<{ capacity: number; allocated: number }>(
      `select
         (select count(*)::integer from lecturer_slots where lecturer_id = $1) as capacity,
         (select count(*)::integer from allocations where lecturer_id = $1) as allocated`,
      [demoData.lecturers.a.id],
    );
    expect(counts.rows[0]).toEqual({ capacity: 5, allocated: 4 });
  });

  it('rejects non-integer or out-of-range capacity and forbids student mutations', async () => {
    const invalid = await request(app)
      .put(`/api/v1/lecturers/${demoData.lecturers.a.id}/quota`)
      .set(bearer(kaprodiToken))
      .send({ capacity: 1001 });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error?.code).toBe('VALIDATION_ERROR');

    const fractional = await request(app)
      .put(`/api/v1/lecturers/${demoData.lecturers.a.id}/quota`)
      .set(bearer(kaprodiToken))
      .send({ capacity: 4.5 });
    expect(fractional.status).toBe(400);

    const negative = await request(app)
      .put(`/api/v1/lecturers/${demoData.lecturers.a.id}/quota`)
      .set(bearer(kaprodiToken))
      .send({ capacity: -1 });
    expect(negative.status).toBe(400);

    const forbidden = await request(app)
      .post('/api/v1/lecturers')
      .set(bearer(studentToken))
      .send({ lecturerCode: 'DSN-STUDENT', name: 'Tidak Berhak', capacity: 0 });
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error?.code).toBe('FORBIDDEN');
  });

  it('serializes concurrent capacity changes for the same lecturer', async () => {
    await seed(env.TEST_DATABASE_URL_MIGRATION, { reset: true });
    const lecturerId = demoData.lecturers.b.id;
    const responses = await Promise.all([
      request(app)
        .put(`/api/v1/lecturers/${lecturerId}/quota`)
        .set(bearer(kaprodiToken))
        .send({ capacity: 6 }),
      request(app)
        .put(`/api/v1/lecturers/${lecturerId}/quota`)
        .set(bearer(kaprodiToken))
        .send({ capacity: 8 }),
    ]);

    expect(responses.map((response) => response.status)).toEqual([200, 200]);
    const final = await client.query<{ capacity: number; max_slot_no: number }>(
      `select count(*)::integer as capacity, max(slot_no)::integer as max_slot_no
       from lecturer_slots where lecturer_id = $1`,
      [lecturerId],
    );
    expect([6, 8]).toContain(final.rows[0]?.capacity);
    expect(final.rows[0]?.max_slot_no).toBe(final.rows[0]?.capacity);
  });
});
