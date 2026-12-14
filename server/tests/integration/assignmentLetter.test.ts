import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';

import { createApp } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { closePool, pool } from '../../src/db/pool.js';
import { demoData, seed } from '../../src/db/seed.js';
import { login } from '../../src/services/authService.js';
import { createTestClient, prepareTestDatabase } from '../helpers/testDatabase.js';

const app = createApp();
const kaprodiIdentifier = demoData.kaprodi.identifier;

let kaprodiToken = '';
let studentToken = '';
let allocationId = '';

function bearer(token: string) {
  return { Authorization: `Bearer ${token}` };
}

async function approve(token: string, applicationId: string) {
  return request(app).post(`/api/v1/applications/${applicationId}/approve`).set(bearer(token));
}

beforeAll(async () => {
  await prepareTestDatabase();
  await seed(env.TEST_DATABASE_URL_MIGRATION, { reset: true });

  const client = await createTestClient();
  // Login mahasiswa yang akan diterima bimbingannya (pendingApplications[0] studentIndex 0)
  const ownerIdx = demoData.pendingApplications[0].studentIndex;
  studentToken = (await login(demoData.candidateStudents[ownerIdx]!.identifier, demoData.passwords.student)).accessToken;
  kaprodiToken = (await login(kaprodiIdentifier, demoData.passwords.kaprodi)).accessToken;
  await client.end();
}, 60_000);

beforeEach(async () => {
  await seed(env.TEST_DATABASE_URL_MIGRATION, { reset: true });
});

afterAll(async () => {
  await closePool();
});

describe('T45 — Unduh surat penetapan pembimbing', () => {
  it('mengunduh PDF surat penetapan pembimbing setelah approve', async () => {
    // 1. Approve aplikasi untuk membuat allocation
    const appId = demoData.pendingApplications[0].id;
    const approveResp = await approve(kaprodiToken, appId);
    expect(approveResp.status).toBe(200);

    // Dapatkan allocationId dari query
    const allocResult = await pool.query<{ id: string }>(
      `select al.id from allocations al where al.application_id = $1`,
      [appId],
    );
    allocationId = allocResult.rows[0]?.id ?? '';
    expect(allocationId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);

    // 2. Mahasiswa mengunduh surat
    const pdfResp = await request(app)
      .get(`/api/v1/allocations/${allocationId}/letter`)
      .set(bearer(studentToken));

    expect(pdfResp.status).toBe(200);
    expect(pdfResp.header['content-type']).toBe('application/pdf');
    expect(pdfResp.header['content-disposition']).toContain('attachment');
    expect(pdfResp.body).toBeInstanceOf(Buffer);
    expect(pdfResp.body.slice(0, 4).toString()).toBe('%PDF');
  });

  it('mahasiswa lain 403 mengunduh surat milik orang lain', async () => {
    // Approve aplikasi mahasiswa lain
    const otherAppId = demoData.pendingApplications[2].id;
    const approveResp = await approve(kaprodiToken, otherAppId);
    expect(approveResp.status).toBe(200);

    const allocResult = await pool.query<{ id: string }>(
      `select al.id from allocations al where al.application_id = $1`,
      [otherAppId],
    );
    const otherAllocId = allocResult.rows[0]?.id ?? '';

    // Mahasiswa yang bukan pemilik tidak boleh unduh
    const pdfResp = await request(app)
      .get(`/api/v1/allocations/${otherAllocId}/letter`)
      .set(bearer(studentToken));

    expect(pdfResp.status).toBe(403);
  });

  it('Kaprodi dapat mengunduh surat milik mahasiswa mana pun', async () => {
    const seededAllocationId = demoData.approvedApplications[0].allocationId;
    const allocResp = await request(app)
      .get(`/api/v1/allocations/${seededAllocationId}/letter`)
      .set(bearer(kaprodiToken));

    expect(allocResp.status).toBe(200);
    expect(allocResp.header['content-type']).toBe('application/pdf');
    expect(allocResp.body).toBeInstanceOf(Buffer);
    expect(allocResp.body.slice(0, 4).toString()).toBe('%PDF');
  });

  it('mengembalikan 404 untuk allocation yang tidak ada', async () => {
    const ghostId = '00000000-0000-4000-8000-000000009999';
    const resp = await request(app)
      .get(`/api/v1/allocations/${ghostId}/letter`)
      .set(bearer(kaprodiToken));

    expect(resp.status).toBe(404);
    expect(resp.body.error?.code).toBe('NOT_FOUND');
  });

  it('mengembalikan 401 tanpa token', async () => {
    const resp = await request(app).get(`/api/v1/allocations/${allocationId}/letter`);
    expect(resp.status).toBe(401);
  });
});