/**
 * T49 — Integrasi pengalihan dosen pembimbing atomik.
 *
 * Verifikasi:
 * 1. Transfer allocation dari dosen A ke dosen B (slot kosong).
 * 2. Slot lama bebas, slot baru terisi.
 * 3. Audit log ALLOCATION_TRANSFERRED ditulis.
 * 4. Notifikasi mahasiswa diterima.
 * 5. Transfer ke dosen penuh (capacity 0) ditolak.
 * 6. Transfer ke dosen sama ditolak.
 * 7. Mahasiswa tidak bisa transfer (403).
 * 8. Tanpa token 401.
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
let studentToken: string;

// Seed: approvedApplications[0] milik allocatedStudents[0],
// dosen awal = lecturers.a (capacity 5, terisi 4).
// Target transfer: lecturers.b (capacity 3, terisi 0).
const approvedApplication = demoData.approvedApplications[0];
const originalLecturer = demoData.lecturers.a;
const transferTarget = demoData.lecturers.b;
const fullLecturer = demoData.lecturers.c; // capacity 0

function bearer(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

beforeAll(async () => {
  await prepareTestDatabase();
  await seed(env.TEST_DATABASE_URL_MIGRATION, { reset: true });
  client = await createTestClient();
  kaprodiToken = (await login(demoData.kaprodi.identifier, demoData.passwords.kaprodi)).accessToken;
  studentToken = (
    await login(demoData.allocatedStudents[0].identifier, demoData.passwords.student)
  ).accessToken;
}, 60_000);

beforeEach(async () => {
  await seed(env.TEST_DATABASE_URL_MIGRATION, { reset: true });
});

afterAll(async () => {
  await client.end();
  await closePool();
});

describe('T49 — Pengalihan dosen pembimbing atomik', () => {
  it('mengalihkan allocation ke dosen baru (slot kosong) secara atomik', async () => {
    const response = await request(app)
      .post(`/api/v1/allocations/${approvedApplication.id}/transfer`)
      .set(bearer(kaprodiToken))
      .send({ newLecturerId: transferTarget.id });

    expect(response.status).toBe(200);
    expect(response.body.data.oldLecturerId).toBe(originalLecturer.id);
    expect(response.body.data.newLecturerId).toBe(transferTarget.id);
    expect(response.body.data.allocationId).toBeDefined();

    // Verifikasi DB: hanya satu allocation aktif untuk application ini, ke dosen baru.
    const rows = await client.query<{ lecturer_id: string }>(
      'select lecturer_id from allocations where application_id = $1',
      [approvedApplication.id],
    );
    expect(rows.rows).toHaveLength(1);
    expect(rows.rows[0]?.lecturer_id).toBe(transferTarget.id);
  });

  it('mencatat audit log ALLOCATION_TRANSFERRED', async () => {
    const response = await request(app)
      .post(`/api/v1/allocations/${approvedApplication.id}/transfer`)
      .set(bearer(kaprodiToken))
      .send({ newLecturerId: transferTarget.id });
    expect(response.status).toBe(200);

    const audit = await client.query<{
      id: string;
      action: string;
      resource_type: string;
      details: Record<string, unknown>;
    }>(
      `select id, action, resource_type, details
       from audit_events
      where action = 'ALLOCATION_TRANSFERRED'`,
    );
    expect(audit.rows).toHaveLength(1);
    expect(audit.rows[0]?.resource_type).toBe('ALLOCATION');
    expect(audit.rows[0]?.details.oldLecturerId).toBe(originalLecturer.id);
    expect(audit.rows[0]?.details.newLecturerId).toBe(transferTarget.id);
  });

  it('mengirim notifikasi ke mahasiswa pemilik', async () => {
    await request(app)
      .post(`/api/v1/allocations/${approvedApplication.id}/transfer`)
      .set(bearer(kaprodiToken))
      .send({ newLecturerId: transferTarget.id });

    const student = demoData.allocatedStudents[0];
    const inbox = await client.query<{ title: string; reference_id: string }>(
      'select title, reference_id from notifications where user_id = $1 order by created_at desc limit 1',
      [student.id],
    );
    expect(inbox.rows[0]?.title).toBe('Pengalihan Dosen Pembimbing');
    expect(inbox.rows[0]?.reference_id).toBe(approvedApplication.id);
  });

  it('menolak transfer ke dosen penuh (capacity 0)', async () => {
    const response = await request(app)
      .post(`/api/v1/allocations/${approvedApplication.id}/transfer`)
      .set(bearer(kaprodiToken))
      .send({ newLecturerId: fullLecturer.id });

    expect(response.status).toBe(400);
    expect(response.body.error?.code).toBe('CAPACITY_EXCEEDED');

    // Rollback: allocation tetap ke dosen awal.
    const rows = await client.query<{ lecturer_id: string }>(
      'select lecturer_id from allocations where application_id = $1',
      [approvedApplication.id],
    );
    expect(rows.rows[0]?.lecturer_id).toBe(originalLecturer.id);
  });

  it('menolak transfer ke dosen yang sama', async () => {
    const response = await request(app)
      .post(`/api/v1/allocations/${approvedApplication.id}/transfer`)
      .set(bearer(kaprodiToken))
      .send({ newLecturerId: originalLecturer.id });

    expect(response.status).toBe(400);
    expect(response.body.error?.code).toBe('VALIDATION_ERROR');
  });

  it('menolak transfer untuk application tanpa allocation (404)', async () => {
    const pending = demoData.pendingApplications[0];
    const response = await request(app)
      .post(`/api/v1/allocations/${pending.id}/transfer`)
      .set(bearer(kaprodiToken))
      .send({ newLecturerId: transferTarget.id });

    expect(response.status).toBe(404);
    expect(response.body.error?.code).toBe('NOT_FOUND');
  });

  it('menolak transfer jika dosen baru tidak ditemukan (404)', async () => {
    const unknownLecturerId = '00000000-0000-4000-8000-000000009999';
    const response = await request(app)
      .post(`/api/v1/allocations/${approvedApplication.id}/transfer`)
      .set(bearer(kaprodiToken))
      .send({ newLecturerId: unknownLecturerId });

    expect(response.status).toBe(404);
    expect(response.body.error?.code).toBe('NOT_FOUND');
  });

  it('menolak akses mahasiswa (403)', async () => {
    const response = await request(app)
      .post(`/api/v1/allocations/${approvedApplication.id}/transfer`)
      .set(bearer(studentToken))
      .send({ newLecturerId: transferTarget.id });

    expect(response.status).toBe(403);
  });

  it('membutuhkan autentikasi (401)', async () => {
    const response = await request(app)
      .post(`/api/v1/allocations/${approvedApplication.id}/transfer`)
      .send({ newLecturerId: transferTarget.id });

    expect(response.status).toBe(401);
  });
});