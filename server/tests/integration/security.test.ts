/**
 * T56 — Regresi lintas role dan keamanan.
 */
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
let studentToken = '';
let kaprodiToken = '';
let lecturerToken = '';
const newLecturerId = demoData.lecturers.b.id;

function bearer(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

async function setup() {
  await seed(env.TEST_DATABASE_URL_MIGRATION, { reset: true });
  const student = demoData.allocatedStudents[0];
  studentToken = (await login(student.identifier, demoData.passwords.student)).accessToken;
  lecturerToken = (await login(demoData.dospem.identifier, demoData.passwords.dosen)).accessToken;
  kaprodiToken = (await login(demoData.kaprodi.identifier, demoData.passwords.kaprodi)).accessToken;
}

beforeAll(async () => {
  await prepareTestDatabase();
  client = await createTestClient();
  await setup();
}, 60_000);

beforeEach(async () => {
  await setup();
}, 60_000);

afterAll(async () => {
  await client.end();
  await closePool();
});

describe('T56 — Security & Regression', () => {
  it('mengunci mahasiswa yang dinonaktifkan (login 401)', async () => {
    const patchRes = await request(app)
      .patch(`/api/v1/students/${demoData.allocatedStudents[0].id}`)
      .set(bearer(kaprodiToken))
      .send({ isActive: false });
    expect(patchRes.status, JSON.stringify(patchRes.body)).toBe(200);

    const verify = await client.query<{ is_active: boolean }>(
      'select is_active from users where id = $1',
      [demoData.allocatedStudents[0].id],
    );
    expect(verify.rows[0]?.is_active).toBe(false);

    const res = await request(app).post('/api/v1/auth/login').send({
      identifier: demoData.allocatedStudents[0].identifier,
      password: demoData.passwords.student,
    });
    expect(res.status).toBe(401);
  });

  it('role guard: mahasiswa tidak akses endpoint staff (403)', async () => {
    const endpoints = [
      { method: 'get' as const, path: '/api/v1/students' },
      { method: 'get' as const, path: '/api/v1/allocations' },
      { method: 'get' as const, path: '/api/v1/lecturers/my/students' },
      { method: 'get' as const, path: '/api/v1/lecturers/my/progress-bab' },
    ];
    for (const ep of endpoints) {
      const res = await request(app)[ep.method](ep.path).set(bearer(studentToken));
      expect(res.status, `${ep.method} ${ep.path}`).toBe(403);
    }
  });

  it('kaprodi dapat transfer alokasi ke dosen baru', async () => {
    const appId = demoData.approvedApplications[0].id;
    const res = await request(app)
      .post(`/api/v1/allocations/${appId}/transfer`)
      .set(bearer(kaprodiToken))
      .send({ newLecturerId });
    expect(res.status, JSON.stringify(res.body)).toBe(200);

    const rows = await client.query<{ lecturer_id: string }>(
      'select lecturer_id from allocations where application_id = $1',
      [appId],
    );
    expect(rows.rows[0]?.lecturer_id).toBe(newLecturerId);
  });

  it('lecturer token valid untuk dashboard bimbingan', async () => {
    const res = await request(app).get('/api/v1/lecturers/my/students').set(bearer(lecturerToken));
    expect([200, 404]).toContain(res.status);
  });
});
