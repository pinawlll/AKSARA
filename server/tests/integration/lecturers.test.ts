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
