/**
 * T55 — Integrasi persetujuan kesiapan Sempro dan Sidang.
 *
 * Alur: mahasiswa ajukan kesiapan -> dosen pembimbing nilai READY/NOT_READY.
 * Sidang mensyaratkan Sempro READY.
 */
import bcrypt from 'bcrypt';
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

const allocationId = demoData.approvedApplications[0].allocationId;
const studentId = demoData.allocatedStudents[0].id;
const otherStudentId = demoData.allocatedStudents[1].id;
const lecturerBId = demoData.lecturers.b.id;
const lecturerUserId = demoData.dospem.id;
const otherLecturerUserId = '00000000-0000-4000-8000-000000000302';
const lecturerPassword = 'Dosen#2026';

let client: Client;
let passwordHash: string;
let kaprodiToken = '';
let studentToken = '';
let otherStudentToken = '';
let lecturerToken = '';
let otherLecturerToken = '';

function bearer(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

async function createLecturerUser(
  userId: string,
  identifier: string,
  lecturerId: string,
): Promise<void> {
  await client.query(
    `insert into users (id, identifier, name, password_hash, role) values ($1, $2, $3, $4, 'LECTURER')`,
    [userId, identifier, 'Dosen Fixture', passwordHash],
  );
  await client.query('insert into lecturer_accounts (user_id, lecturer_id) values ($1, $2)', [
    userId,
    lecturerId,
  ]);
}

async function setup() {
  await seed(env.TEST_DATABASE_URL_MIGRATION, { reset: true });
  await createLecturerUser(otherLecturerUserId, 'dosen-b', lecturerBId);
  kaprodiToken = (await login(demoData.kaprodi.identifier, demoData.passwords.kaprodi)).accessToken;
  studentToken = (await login(demoData.allocatedStudents[0].identifier, demoData.passwords.student))
    .accessToken;
  otherStudentToken = (
    await login(demoData.allocatedStudents[1].identifier, demoData.passwords.student)
  ).accessToken;
  lecturerToken = (await login(demoData.dospem.identifier, demoData.passwords.dosen)).accessToken;
  otherLecturerToken = (await login('dosen-b', lecturerPassword)).accessToken;
}

beforeAll(async () => {
  await prepareTestDatabase();
  client = await createTestClient();
  passwordHash = await bcrypt.hash(lecturerPassword, 12);
  await setup();
}, 120_000);

beforeEach(async () => {
  await setup();
});

afterAll(async () => {
  await client.end();
  await closePool();
});

async function requestSempro(token = studentToken) {
  return request(app)
    .post('/api/v1/sempro-sidang/sempro/request')
    .set(bearer(token))
    .send({ allocationId });
}

async function readySempro() {
  await requestSempro();
  const res = await request(app)
    .post('/api/v1/sempro-sidang/sempro/review')
    .set(bearer(lecturerToken))
    .send({ allocationId, decision: 'READY', notes: 'Siap sempro.' });
  expect(res.status).toBe(200);
}

describe('T55 — Persetujuan kesiapan Sempro dan sidang', () => {
  it('mahasiswa mengajukan kesiapan sempro (PENDING)', async () => {
    const res = await requestSempro();
    expect(res.status).toBe(201);
    expect(res.body.data.semproStatus).toBe('PENDING');
    expect(res.body.data.sidangStatus).toBe('PENDING');
    expect(res.body.data.allocationId).toBe(allocationId);
    expect(res.body.data.studentId).toBe(studentId);
  });

  it('dosen pembimbing menilai sempro READY', async () => {
    await requestSempro();
    const res = await request(app)
      .post('/api/v1/sempro-sidang/sempro/review')
      .set(bearer(lecturerToken))
      .send({ allocationId, decision: 'READY', notes: 'Siap.' });
    expect(res.status).toBe(200);
    expect(res.body.data.semproStatus).toBe('READY');
    expect(res.body.data.semproNotes).toBe('Siap.');
    expect(res.body.data.semproReviewedBy).toBe(lecturerUserId);
    expect(res.body.data.semproReviewedAt).not.toBeNull();
  });

  it('menolak pengajuan sidang sebelum sempro READY (409)', async () => {
    await requestSempro();
    const res = await request(app)
      .post('/api/v1/sempro-sidang/sidang/request')
      .set(bearer(studentToken))
      .send({ allocationId });
    expect(res.status).toBe(409);
    expect(res.body.error?.code).toBe('SEMPRO_NOT_READY');
  });

  it('setelah sempro READY, sidang dapat diajukan dan dinilai NOT_READY', async () => {
    await readySempro();
    const req = await request(app)
      .post('/api/v1/sempro-sidang/sidang/request')
      .set(bearer(studentToken))
      .send({ allocationId, notes: 'Mohon penilaian sidang.' });
    expect(req.status).toBe(201);

    const res = await request(app)
      .post('/api/v1/sempro-sidang/sidang/review')
      .set(bearer(lecturerToken))
      .send({ allocationId, decision: 'NOT_READY', notes: 'BAB V belum selesai.' });
    expect(res.status).toBe(200);
    expect(res.body.data.semproStatus).toBe('READY');
    expect(res.body.data.sidangStatus).toBe('NOT_READY');
  });

  it('menolak review dari dosen bukan pembimbing alokasi (404)', async () => {
    await requestSempro();
    const res = await request(app)
      .post('/api/v1/sempro-sidang/sempro/review')
      .set(bearer(otherLecturerToken))
      .send({ allocationId, decision: 'READY' });
    expect(res.status).toBe(404);
  });

  it('menolak mahasiswa mengajukan untuk alokasi mahasiswa lain (404)', async () => {
    const res = await requestSempro(otherStudentToken);
    expect(res.status).toBe(404);
    void otherStudentId;
  });

  it('GET /me mengembalikan kesiapan mahasiswa', async () => {
    await readySempro();
    const res = await request(app).get('/api/v1/sempro-sidang/me').set(bearer(studentToken));
    expect(res.status).toBe(200);
    expect(res.body.data.semproStatus).toBe('READY');
  });

  it('Kaprodi dapat membaca kesiapan per alokasi; mahasiswa ditolak (403)', async () => {
    await requestSempro();
    const kaprodi = await request(app)
      .get(`/api/v1/sempro-sidang/allocations/${allocationId}`)
      .set(bearer(kaprodiToken));
    expect(kaprodi.status).toBe(200);

    const student = await request(app)
      .get(`/api/v1/sempro-sidang/allocations/${allocationId}`)
      .set(bearer(studentToken));
    expect(student.status).toBe(403);
  });

  it('mahasiswa tidak bisa review (403) dan tanpa token 401', async () => {
    const forbidden = await request(app)
      .post('/api/v1/sempro-sidang/sempro/review')
      .set(bearer(studentToken))
      .send({ allocationId, decision: 'READY' });
    expect(forbidden.status).toBe(403);

    const unauth = await request(app)
      .post('/api/v1/sempro-sidang/sempro/request')
      .send({ allocationId });
    expect(unauth.status).toBe(401);
  });
});
