import { randomUUID } from 'node:crypto';

import bcrypt from 'bcrypt';
import express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { env } from '../../src/config/env.js';
import { closePool, pool } from '../../src/db/pool.js';
import type { UserRole } from '../../src/models/user.js';
import { demoData, seed } from '../../src/db/seed.js';
import { authenticate } from '../../src/middleware/authenticate.js';
import { requireRole } from '../../src/middleware/authorize.js';
import { errorHandler } from '../../src/middleware/errorHandler.js';
import { login } from '../../src/services/authService.js';
import { prepareTestDatabase } from '../helpers/testDatabase.js';

/**
 * Test RBAC terhadap role aktual di database (T10).
 *
 * Endpoint uji hanya hidup di file ini, bukan di aplikasi produksi. Middleware
 * autentikasi, otorisasi, dan error handler yang diuji adalah kode produksi.
 */
const lecturerRole: UserRole = 'LECTURER';
const rbacApp = express();
rbacApp.use(express.json());
rbacApp.get('/student-only', authenticate, requireRole('STUDENT'), (request, response) => {
  response.status(200).json({ data: { user: request.user } });
});
rbacApp.get('/kaprodi-only', authenticate, requireRole('KAPRODI'), (request, response) => {
  response.status(200).json({ data: { user: request.user } });
});
rbacApp.get('/lecturer-only', authenticate, requireRole(lecturerRole), (request, response) => {
  response.status(200).json({ data: { user: request.user } });
});
rbacApp.use(errorHandler);

const tempPassword = 'RBAC#12345';
const tempUserId = randomUUID();
const tempIdentifier = `rbac-${randomUUID()}`;
const tempLecturerId = randomUUID();
const tempLecturerUserId = randomUUID();
const tempLecturerCode = `rbac-lecturer-${randomUUID()}`;
const tempLecturerIdentifier = `lecturer-rbac-${randomUUID()}`;
const tempLecturerPassword = 'LecturerRBAC#12345';

let studentToken = '';
let kaprodiToken = '';
let tempToken = '';
let lecturerToken = '';

function bearer(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

beforeAll(async () => {
  await prepareTestDatabase();
  await seed(env.TEST_DATABASE_URL_MIGRATION, { reset: true });

  const passwordHash = await bcrypt.hash(tempPassword, 12);
  await pool.query(
    `insert into users (id, identifier, name, password_hash, role)
     values ($1, $2, 'Pengguna RBAC', $3, 'STUDENT')`,
    [tempUserId, tempIdentifier, passwordHash],
  );

  const lecturerPasswordHash = await bcrypt.hash(tempLecturerPassword, 12);
  await pool.query(
    `insert into lecturers (id, lecturer_code, name) values ($1, $2, 'Dosen RBAC')`,
    [tempLecturerId, tempLecturerCode],
  );
  await pool.query(`insert into lecturer_profiles (lecturer_id) values ($1)`, [tempLecturerId]);
  await pool.query(
    `insert into users (id, identifier, name, password_hash, role)
     values ($1, $2, 'Dosen RBAC', $3, 'LECTURER')`,
    [tempLecturerUserId, tempLecturerIdentifier, lecturerPasswordHash],
  );
  await pool.query(`insert into lecturer_accounts (user_id, lecturer_id) values ($1, $2)`, [
    tempLecturerUserId,
    tempLecturerId,
  ]);

  studentToken = (await login(demoData.allocatedStudents[0].identifier, demoData.passwords.student))
    .accessToken;
  kaprodiToken = (await login(demoData.kaprodi.identifier, demoData.passwords.kaprodi)).accessToken;
  tempToken = (await login(tempIdentifier, tempPassword)).accessToken;
  lecturerToken = (await login(tempLecturerIdentifier, tempLecturerPassword)).accessToken;
}, 60_000);

afterAll(async () => {
  await pool.query(`delete from lecturer_accounts where user_id = $1`, [tempLecturerUserId]);
  await pool.query(`delete from users where id in ($1, $2)`, [tempUserId, tempLecturerUserId]);
  await pool.query(`delete from lecturer_profiles where lecturer_id = $1`, [tempLecturerId]);
  await pool.query(`delete from lecturers where id = $1`, [tempLecturerId]);
  await closePool();
});

describe('requireRole', () => {
  it('menolak request tanpa token dengan 401', async () => {
    const response = await request(rbacApp).get('/student-only');

    expect(response.status).toBe(401);
    expect(response.body.error?.code).toBe('UNAUTHORIZED');
  });

  it('menolak role yang tidak berhak dengan 403', async () => {
    const response = await request(rbacApp).get('/kaprodi-only').set(bearer(studentToken));

    expect(response.status).toBe(403);
    expect(response.body.error?.code).toBe('FORBIDDEN');
  });

  it('mengizinkan role yang sesuai', async () => {
    const student = await request(rbacApp).get('/student-only').set(bearer(studentToken));
    const kaprodi = await request(rbacApp).get('/kaprodi-only').set(bearer(kaprodiToken));

    expect(student.status).toBe(200);
    expect(student.body.data.user.role).toBe('STUDENT');
    expect(kaprodi.status).toBe(200);
    expect(kaprodi.body.data.user.role).toBe('KAPRODI');
  });

  it('mengizinkan Dosen hanya pada route LECTURER dan menolak role Mahasiswa/Kaprodi', async () => {
    const lecturer = await request(rbacApp).get('/lecturer-only').set(bearer(lecturerToken));
    const studentRoute = await request(rbacApp).get('/student-only').set(bearer(lecturerToken));
    const kaprodiRoute = await request(rbacApp).get('/kaprodi-only').set(bearer(lecturerToken));

    expect(lecturer.status).toBe(200);
    expect(lecturer.body.data.user.role).toBe('LECTURER');
    expect(studentRoute.status).toBe(403);
    expect(kaprodiRoute.status).toBe(403);
  });

  it('memakai role aktual dari database, bukan role saat token diterbitkan', async () => {
    const before = await request(rbacApp).get('/kaprodi-only').set(bearer(tempToken));
    expect(before.status).toBe(403);

    try {
      await pool.query(`update users set role = 'KAPRODI' where id = $1`, [tempUserId]);

      const promoted = await request(rbacApp).get('/kaprodi-only').set(bearer(tempToken));
      expect(promoted.status).toBe(200);
      expect(promoted.body.data.user.role).toBe('KAPRODI');
    } finally {
      await pool.query(`update users set role = 'STUDENT' where id = $1`, [tempUserId]);
    }

    // Token yang sama kembali ditolak setelah role diturunkan.
    const after = await request(rbacApp).get('/kaprodi-only').set(bearer(tempToken));
    expect(after.status).toBe(403);
  });
});
