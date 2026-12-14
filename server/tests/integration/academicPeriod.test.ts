import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import bcrypt from 'bcrypt';
import { Client } from 'pg';

import { createApp } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { closePool } from '../../src/db/pool.js';
import { seed } from '../../src/db/seed.js';
import { prepareTestDatabase } from '../helpers/testDatabase.js';

const app = createApp();

interface PeriodItem {
  readonly id: string;
  readonly code: string;
  readonly label: string;
  readonly status: 'ACTIVE' | 'CLOSED';
}

async function login(identifier: string, password: string) {
  const response = await request(app).post('/api/v1/auth/login').send({ identifier, password });
  return response.body.data.accessToken;
}

let kaprodiToken = '';
let studentToken = '';

beforeAll(async () => {
  await prepareTestDatabase();
  await seed(env.TEST_DATABASE_URL_MIGRATION, { reset: true });
  kaprodiToken = await login('kaprodi', 'Kaprodi#2026');
  studentToken = await login('2210001', 'Mahasiswa#2026');
}, 60_000);

afterAll(async () => {
  await closePool();
});

describe('Academic Periods API (T40)', () => {
  it('Kaprodi dapat membuat periode akademik baru', async () => {
    const response = await request(app)
      .post('/api/v1/periods')
      .set('Authorization', `Bearer ${kaprodiToken}`)
      .send({
        code: '2027-GANJIL',
        label: 'Semester Ganjil 2027/2028',
        startsOn: '2027-08-01',
        endsOn: '2028-01-31',
      });

    expect(response.status).toBe(201);
    expect(response.body.data.code).toBe('2027-GANJIL');
    expect(response.body.data.status).toBe('CLOSED');
  });

  it('menolak pembuatan periode dengan kode duplikat', async () => {
    const response = await request(app)
      .post('/api/v1/periods')
      .set('Authorization', `Bearer ${kaprodiToken}`)
      .send({
        code: '2027-GANJIL',
        label: 'Duplikat',
        startsOn: '2028-08-01',
        endsOn: '2029-01-31',
      });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('PERIOD_CODE_EXISTS');
  });

  it('menolak pembuatan periode yang tumpang tindih', async () => {
    const response = await request(app)
      .post('/api/v1/periods')
      .set('Authorization', `Bearer ${kaprodiToken}`)
      .send({
        code: '2027-OVERLAP',
        label: 'Overlap',
        startsOn: '2027-12-01', // Tumpang tindih dengan 2027-GANJIL
        endsOn: '2028-02-28',
      });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('PERIOD_OVERLAP');
  });

  it('Kaprodi dapat mengaktifkan periode (otomatis menutup yang lain)', async () => {
    const list = await request(app)
      .get('/api/v1/periods')
      .set('Authorization', `Bearer ${kaprodiToken}`);
    const target = list.body.data.find((p: PeriodItem) => p.code === '2027-GANJIL');

    const response = await request(app)
      .post(`/api/v1/periods/${target.id}/activate`)
      .set('Authorization', `Bearer ${kaprodiToken}`);

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('ACTIVE');

    const listAfter = await request(app)
      .get('/api/v1/periods')
      .set('Authorization', `Bearer ${kaprodiToken}`);
    const prev = listAfter.body.data.find((p: PeriodItem) => p.code === '2026-GANJIL');
    expect(prev.status).toBe('CLOSED');
  });

  it('Mahasiswa tidak dapat membuat periode', async () => {
    const response = await request(app)
      .post('/api/v1/periods')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ code: 'X', label: 'X', startsOn: '2030-01-01', endsOn: '2030-01-02' });

    expect(response.status).toBe(403);
  });

  it('menolak pengajuan mahasiswa jika tidak ada periode aktif', async () => {
    // Buat mahasiswa baru tanpa pengajuan
    const pg = new Client({ connectionString: env.TEST_DATABASE_URL_MIGRATION });
    await pg.connect();
    const hash = await bcrypt.hash('Mahasiswa#2026', 12);
    await pg.query(
      `insert into users (identifier, name, password_hash, role)
       values ('2210099', 'Mahasiswa Fresh', $1, 'STUDENT')`,
      [hash],
    );
    await pg.end();

    const freshToken = await login('2210099', 'Mahasiswa#2026');

    // Tutup semua periode aktif
    const list = await request(app)
      .get('/api/v1/periods')
      .set('Authorization', `Bearer ${kaprodiToken}`);
    const active = list.body.data.find((p: PeriodItem) => p.status === 'ACTIVE');
    if (active) {
      await request(app)
        .post(`/api/v1/periods/${active.id}/close`)
        .set('Authorization', `Bearer ${kaprodiToken}`);
    }

    const response = await request(app)
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${freshToken}`)
      .send({
        title: 'Judul Tanpa Periode',
        proposalSummary: 'Ringkasan proposal yang cukup panjang untuk melewati validasi minimal.',
        lecturerId: '00000000-0000-4000-8000-000000001001',
      });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('PERIOD_NOT_ACTIVE');
  });

  it('menolak modifikasi periode LEGACY', async () => {
    const list = await request(app)
      .get('/api/v1/periods')
      .set('Authorization', `Bearer ${kaprodiToken}`);
    const legacy = list.body.data.find((p: PeriodItem) => p.code === 'LEGACY');

    const patch = await request(app)
      .patch(`/api/v1/periods/${legacy.id}`)
      .set('Authorization', `Bearer ${kaprodiToken}`)
      .send({ label: 'Diubah' });
    expect(patch.status).toBe(409);
    expect(patch.body.error.code).toBe('PERIOD_IMMUTABLE');

    const activate = await request(app)
      .post(`/api/v1/periods/${legacy.id}/activate`)
      .set('Authorization', `Bearer ${kaprodiToken}`);
    expect(activate.status).toBe(409);
  });

  it('pengajuan tetap dapat disetujui meskipun periode pengajuan sudah ditutup', async () => {
    // Buat mahasiswa fresh lain
    const pg = new Client({ connectionString: env.TEST_DATABASE_URL_MIGRATION });
    await pg.connect();
    const hash = await bcrypt.hash('Mahasiswa#2026', 12);
    await pg.query(
      `insert into users (identifier, name, password_hash, role)
       values ('2210098', 'Mahasiswa Fresh 2', $1, 'STUDENT')`,
      [hash],
    );
    await pg.end();

    const freshToken2 = await login('2210098', 'Mahasiswa#2026');

    // Aktifkan periode baru
    const create = await request(app)
      .post('/api/v1/periods')
      .set('Authorization', `Bearer ${kaprodiToken}`)
      .send({
        code: 'TEST-APPROVE',
        label: 'Test Approve',
        startsOn: '2029-01-01',
        endsOn: '2029-12-31',
      });
    const periodId = create.body.data.id;
    await request(app)
      .post(`/api/v1/periods/${periodId}/activate`)
      .set('Authorization', `Bearer ${kaprodiToken}`);

    // Submit proposal oleh mahasiswa fresh 2
    const submit = await request(app)
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${freshToken2}`)
      .send({
        title: 'Judul Untuk Test Approve',
        proposalSummary: 'Ringkasan proposal yang cukup panjang untuk melewati validasi minimal.',
        lecturerId: '00000000-0000-4000-8000-000000001001',
      });
    const appId = submit.body.data.id;

    // Tutup periode
    await request(app)
      .post(`/api/v1/periods/${periodId}/close`)
      .set('Authorization', `Bearer ${kaprodiToken}`);

    // Kaprodi approve pengajuan (meski periode sudah CLOSED)
    const approve = await request(app)
      .post(`/api/v1/applications/${appId}/approve`)
      .set('Authorization', `Bearer ${kaprodiToken}`);

    expect(approve.status).toBe(200);
    expect(approve.body.data.status).toBe('APPROVED');
  });

  it('menutup periode tidak mereset kuota atau melepas alokasi', async () => {
    const pg = new Client({ connectionString: env.TEST_DATABASE_URL_MIGRATION });
    await pg.connect();

    try {
      const list = await request(app)
        .get('/api/v1/periods')
        .set('Authorization', `Bearer ${kaprodiToken}`);
      const period = list.body.data.find((p: PeriodItem) => p.code === '2027-GANJIL');

      await request(app)
        .post(`/api/v1/periods/${period.id}/activate`)
        .set('Authorization', `Bearer ${kaprodiToken}`);

      const before = await pg.query(
        `select
           (select count(*) from lecturer_slots s where s.lecturer_id = $1)::int as capacity,
           (select count(*) from allocations a where a.lecturer_id = $1)::int as allocated`,
        ['00000000-0000-4000-8000-000000001001'],
      );

      const close = await request(app)
        .post(`/api/v1/periods/${period.id}/close`)
        .set('Authorization', `Bearer ${kaprodiToken}`);
      expect(close.status).toBe(200);
      expect(close.body.data.status).toBe('CLOSED');

      const after = await pg.query(
        `select
           (select count(*) from lecturer_slots s where s.lecturer_id = $1)::int as capacity,
           (select count(*) from allocations a where a.lecturer_id = $1)::int as allocated`,
        ['00000000-0000-4000-8000-000000001001'],
      );

      expect(after.rows[0]).toEqual(before.rows[0]);
      expect(after.rows[0]?.allocated).toBeGreaterThan(0);
    } finally {
      await pg.end();
    }
  });
});
