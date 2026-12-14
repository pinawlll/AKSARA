/**
 * T48 — Integrasi manajemen akun mahasiswa.
 *
 * Verifikasi:
 * 1. Daftar mahasiswa dengan pencarian/filter status.
 * 3. Update nama/hak aktif oleh Kaprodi.
 * 3. Audit log ditulis bila update berhasil.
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
let kaprodiToken: string;

function bearer(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

beforeAll(async () => {
  await prepareTestDatabase();
  await seed(env.TEST_DATABASE_URL_MIGRATION, { reset: true });
  client = await createTestClient();
  kaprodiToken = (await login(demoData.kaprodi.identifier, demoData.passwords.kaprodi)).accessToken;
}, 60_000);

beforeEach(async () => {
  await seed(env.TEST_DATABASE_URL_MIGRATION, { reset: true });
});

afterAll(async () => {
  await client.end();
  await closePool();
});

describe('T48 — Manajemen akun mahasiswa', () => {
  it('mengizinkan Kaprodi melihat daftar mahasiswa', async () => {
    const response = await request(app)
      .get('/api/v1/students')
      .set(bearer(kaprodiToken));

    expect(response.status).toBe(200);
    expect(response.body.data).toBeInstanceOf(Array);
    expect(response.body.meta.total).toBeGreaterThan(0);
  });

  it('mengizinkan pencarian mahasiswa by nama atau identifier', async () => {
    const query = encodeURIComponent('Bima');
    const response = await request(app)
      .get(`/api/v1/students?search=${query}`)
      .set(bearer(kaprodiToken));

    expect(response.status).toBe(200);
    if (response.body.data.length > 0) {
      for (const student of response.body.data) {
        const name = student.name.toLowerCase();
        const identifier = student.identifier.toLowerCase();
        expect(name.includes('bima') || identifier.includes('bima')).toBe(true);
      }
    }
  });

  it('mengizinkan filter status aktif tidakaktif', async () => {
    const inactiveResponse = await request(app)
      .get('/api/v1/students?isActive=false')
      .set(bearer(kaprodiToken));

    expect(inactiveResponse.status).toBe(200);
    expect(inactiveResponse.body.meta.total).toBeGreaterThanOrEqual(0);

    const activeResponse = await request(app)
      .get('/api/v1/students?isActive=true')
      .set(bearer(kaprodiToken));
    expect(activeResponse.status).toBe(200);
  });

  it('menolak akses STUDENT tidak bisa mengakses endpoint', async () => {
    const studentToken = (
      await login(demoData.allocatedStudents[0].identifier, demoData.passwords.student)
    ).accessToken;

    const response = await request(app)
      .get('/api/v1/students')
      .set(bearer(studentToken));

    expect(response.status).toBe(403);
  });

  it('mengizinkan Kaprodi update nama mahasiswa', async () => {
    const targetStudent = demoData.allocatedStudents[0];
    const newName = 'Mahasiswa Baru';

    const response = await request(app)
      .patch(`/api/v1/students/${targetStudent.id}`)
      .set(bearer(kaprodiToken))
      .send({ name: newName });

    expect(response.status).toBe(200);
    expect(response.body.data.name).toBe(newName);

    // Verifikasi di database
    const check = await client.query<{ name: string }>(
      'select name from users where id = $1 and role = $2',
      [targetStudent.id, 'STUDENT'],
    );
    const row = check.rows[0];
    if (!row) throw new Error('Row not found');
    expect(row.name).toBe(newName);
  });

  it('mencatat audit log bila akun mahasiswa diupdate', async () => {
    const targetStudent = demoData.allocatedStudents[0];
    const newName = 'Nama Diubah Through Audit';

    await request(app)
      .patch(`/api/v1/students/${targetStudent.id}`)
      .set(bearer(kaprodiToken))
      .send({ name: newName });

    // Cek audit event
    const auditRow = await client.query<{
      id: string;
      action: string;
      resource_type: string;
      details: Record<string, unknown>;
    }>(
      `select id, action, resource_type, details
       from audit_events
      where action = 'STUDENT_ACCOUNT_UPDATED' and resource_id = $1`,
      [targetStudent.id],
    );

    expect(auditRow.rows.length).toBe(1);
    const row = auditRow.rows[0];
    if (!row) throw new Error('Row not found');
    expect(row.details.changedFields).toContain('name');
  });

  it('mengizinkan Kaprodi nonasikan mahasiswa', async () => {
    const targetStudent = demoData.allocatedStudents[0];

    const response = await request(app)
      .patch(`/api/v1/students/${targetStudent.id}`)
      .set(bearer(kaprodiToken))
      .send({ isActive: false });

    expect(response.status).toBe(200);
    expect(response.body.data.isActive).toBe(false);

    // Mahasiswa login kembali akan gagal (karena isActive = false)
    const verify = await client.query<{ is_active: boolean }>(
      'select is_active from users where id = $1',
      [targetStudent.id],
    );
    const row = verify.rows[0];
    if (!row) throw new Error('Row not found');
    expect(row.is_active).toBe(false);
  });

  it('menolak update identifier duplikat', async () => {
    const targetStudent = demoData.allocatedStudents[0];
    const takenIdentifier = demoData.kaprodi.identifier;

    const response = await request(app)
      .patch(`/api/v1/students/${targetStudent.id}`)
      .set(bearer(kaprodiToken))
      .send({ identifier: takenIdentifier });

    expect(response.status).toBe(409);
    expect(response.body.error?.code).toBe('IDENTIFIER_TAKEN');
  });

  it('menolak akses STUDENT tidak bisa mengakses endpoint', async () => {
    const studentToken = (
      await login(demoData.allocatedStudents[0].identifier, demoData.passwords.student)
    ).accessToken;

    const response = await request(app)
      .get('/api/v1/students')
      .set(bearer(studentToken));

    expect(response.status).toBe(403);
  });

  it('menolak akses STUDENT tidak bisa mengakses detail akun mahasiswa', async () => {
    const studentToken = (
      await login(demoData.allocatedStudents[0].identifier, demoData.passwords.student)
    ).accessToken;

    const response = await request(app)
      .get(`/api/v1/students/${demoData.allocatedStudents[0].id}`)
      .set(bearer(studentToken));

    expect(response.status).toBe(403);
  });

  it('menolak akses STUDENT tidak bisa mengakses update akun mahasiswa', async () => {
    const studentToken = (
      await login(demoData.allocatedStudents[0].identifier, demoData.passwords.student)
    ).accessToken;

    const response = await request(app)
      .patch(`/api/v1/students/${demoData.allocatedStudents[0].id}`)
      .set(bearer(studentToken))
      .send({ name: 'New Name' });

    expect(response.status).toBe(403);
  });
});