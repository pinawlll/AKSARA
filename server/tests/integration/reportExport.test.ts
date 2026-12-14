/**
 * T50 — Integrasi export laporan PDF dan Excel.
 *
 * Verifikasi:
 * 1. Kaprodi bisa export PDF (application/pdf, magic bytes %PDF).
 * 2. Kaprodi bisa export Excel (XLSX, PK magic bytes).
 * 3. Mahasiswa ditolak (403).
 * 4. Tanpa token 401.
 */
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { closePool } from '../../src/db/pool.js';
import { demoData, seed } from '../../src/db/seed.js';
import { login } from '../../src/services/authService.js';
import { prepareTestDatabase } from '../helpers/testDatabase.js';

const app = createApp();

let kaprodiToken = '';
let studentToken = '';

function bearer(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

beforeAll(async () => {
  await prepareTestDatabase();
  await seed(env.TEST_DATABASE_URL_MIGRATION, { reset: true });
  kaprodiToken = (await login(demoData.kaprodi.identifier, demoData.passwords.kaprodi)).accessToken;
  studentToken = (
    await login(demoData.allocatedStudents[0].identifier, demoData.passwords.student)
  ).accessToken;
}, 60_000);

beforeEach(async () => {
  await seed(env.TEST_DATABASE_URL_MIGRATION, { reset: true });
});

afterAll(async () => {
  await closePool();
});

describe('T50 — Export laporan PDF dan Excel', () => {
  it('Kaprodi bisa export laporan PDF', async () => {
    const response = await request(app)
      .get('/api/v1/allocations/export.pdf')
      .set(bearer(kaprodiToken))
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('application/pdf');
    expect(response.headers['content-disposition']).toContain('laporan-alokasi.pdf');
    const body = response.body as Buffer;
    expect(body.slice(0, 4).toString()).toBe('%PDF');
  });

  it('Kaprodi bisa export laporan Excel (XLSX)', async () => {
    const response = await request(app)
      .get('/api/v1/allocations/export.xlsx')
      .set(bearer(kaprodiToken))
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('spreadsheetml.sheet');
    expect(response.headers['content-disposition']).toContain('laporan-alokasi.xlsx');
    const body = response.body as Buffer;
    // XLSX adalah ZIP: magic bytes PK
    expect(body[0]).toBe(0x50);
    expect(body[1]).toBe(0x4b);
  });

  it('Mahasiswa ditolak export (403)', async () => {
    const pdf = await request(app).get('/api/v1/allocations/export.pdf').set(bearer(studentToken));
    expect(pdf.status).toBe(403);

    const xlsx = await request(app).get('/api/v1/allocations/export.xlsx').set(bearer(studentToken));
    expect(xlsx.status).toBe(403);
  });

  it('membutuhkan autentikasi (401)', async () => {
    const pdf = await request(app).get('/api/v1/allocations/export.pdf');
    expect(pdf.status).toBe(401);

    const xlsx = await request(app).get('/api/v1/allocations/export.xlsx');
    expect(xlsx.status).toBe(401);
  });
});