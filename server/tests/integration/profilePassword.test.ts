import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Client } from 'pg';
import jwt from 'jsonwebtoken';
import request from 'supertest';

import { createApp } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { closePool } from '../../src/db/pool.js';
import { seed } from '../../src/db/seed.js';
import { prepareTestDatabase } from '../helpers/testDatabase.js';

const app = createApp();

interface LoginBody {
  accessToken: string;
  expiresIn: number;
  user: { id: string; identifier: string; name: string; role: string };
}

async function login(
  identifier: string,
  password: string,
): Promise<{
  status: number;
  body: { data?: LoginBody; error?: { code: string; message?: string } };
}> {
  const response = await request(app).post('/api/v1/auth/login').send({ identifier, password });
  return { status: response.status, body: response.body };
}

async function patchProfile(
  token: string,
  body: unknown,
): Promise<{
  status: number;
  body: {
    data?: { name: string; identifier: string; role: string };
    error?: { code: string; message?: string };
  };
}> {
  const response = await request(app)
    .patch('/api/v1/auth/me')
    .set('Authorization', `Bearer ${token}`)
    .send(body as Record<string, unknown>);
  return { status: response.status, body: response.body };
}

async function changePassword(
  token: string,
  body: unknown,
): Promise<{
  status: number;
  body: { data?: unknown; error?: { code: string; message?: string } };
}> {
  const response = await request(app)
    .post('/api/v1/auth/password')
    .set('Authorization', `Bearer ${token}`)
    .send(body as Record<string, unknown>);
  return { status: response.status, body: response.body };
}

let authToken = '';

beforeAll(async () => {
  await prepareTestDatabase();
}, 60_000);

beforeEach(async () => {
  await seed(env.TEST_DATABASE_URL_MIGRATION, { reset: true });
  const response = await login('2210001', 'Mahasiswa#2026');
  authToken = response.body.data?.accessToken ?? '';
});

afterAll(async () => {
  await closePool();
});

describe('PATCH /api/v1/auth/me (profil)', () => {
  it('mengubah nama milik pengguna terautentikasi', async () => {
    const response = await patchProfile(authToken, { name: 'Alya Nama Baru' });

    expect(response.status).toBe(200);
    expect(response.body.data?.name).toBe('Alya Nama Baru');
    expect(response.body.data?.identifier).toBe('2210001');
    expect(response.body.data?.role).toBe('STUDENT');
    expect(JSON.stringify(response.body)).not.toMatch(/password|hash|token/i);
  });

  it('menolak nama terlalu pendek dan kosong', async () => {
    const responseEmpty = await patchProfile(authToken, { name: '' });
    const responseShort = await patchProfile(authToken, { name: 'A' });

    expect(responseEmpty.status).toBe(400);
    expect(responseShort.status).toBe(400);
    expect(responseEmpty.body.error?.code).toBe('VALIDATION_ERROR');
  });

  it('tidak mengizinkan mengubah identifier dan role lewat endpoint profil', async () => {
    const response = await patchProfile(authToken, {
      name: 'Alya Aman',
      identifier: '2210002',
      role: 'KAPRODI',
    } as { name: string; identifier: string; role: string });

    expect(response.status).toBe(200);
    expect(response.body.data?.identifier).toBe('2210001');
    expect(response.body.data?.role).toBe('STUDENT');
  });
});

describe('POST /api/v1/auth/password (ganti kata sandi)', () => {
  const newPassword = 'Mahasiswa#Baru2026!';

  it('ganti kata sandi valid, lalu login lama gagal dan baru berhasil', async () => {
    const response = await changePassword(authToken, {
      currentPassword: 'Mahasiswa#2026',
      newPassword,
    });

    expect(response.status).toBe(200);

    const oldLogin = await login('2210001', 'Mahasiswa#2026');
    expect(oldLogin.status).toBe(401);

    const newLogin = await login('2210001', newPassword);
    expect(newLogin.status).toBe(200);
  });

  it('menolak kata sandi saat ini salah', async () => {
    const response = await changePassword(authToken, {
      currentPassword: 'Salah#2026',
      newPassword,
    });

    expect(response.status).toBe(401);
    expect(response.body.error?.code).toBe('INVALID_CREDENTIALS');
  });

  it('menolak kata sandi baru sama dengan kata sandi saat ini', async () => {
    const response = await changePassword(authToken, {
      currentPassword: 'Mahasiswa#2026',
      newPassword: 'Mahasiswa#2026',
    });

    expect(response.status).toBe(400);
    expect(response.body.error?.code).toBe('VALIDATION_ERROR');
  });

  it('menolak token setelah kata sandi diubah', async () => {
    const { body } = await login('2210001', 'Mahasiswa#2026');
    const oldToken = body.data?.accessToken ?? '';

    await changePassword(oldToken, {
      currentPassword: 'Mahasiswa#2026',
      newPassword: 'Mahasiswa#Baru2027!',
    });

    const response = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${oldToken}`);

    expect(response.status).toBe(401);
  });
});

describe('rate limit ubah kata sandi', () => {
  it('mengembalikan 429 setelah banyak percobaan gagal', async () => {
    let rateLimited = false;

    for (let attempt = 0; attempt < 10; attempt += 1) {
      const response = await changePassword(authToken, {
        currentPassword: 'Salah#2026',
        newPassword: 'Mahasiswa#Baru2026!',
      });
      if (response.status === 429) {
        rateLimited = true;
        break;
      }
      expect(response.status).toBe(401);
    }

    expect(rateLimited).toBe(true);
  });
});

describe('akun nonaktif', () => {
  it('menolak login dan token untuk pengguna yang dinonaktifkan', async () => {
    const pgClient = new Client({ connectionString: env.TEST_DATABASE_URL_MIGRATION });
    await pgClient.connect();

    try {
      // Deactivate student
      await pgClient.query(`update users set is_active = false where identifier = '2210001'`);

      // Attempt login
      const loginResponse = await login('2210001', 'Mahasiswa#2026');
      expect(loginResponse.status).toBe(401);

      // Attempt authenticated request with token obtained before deactivation
      const tokenResponse = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${authToken}`);
      expect(tokenResponse.status).toBe(401);
    } finally {
      await pgClient.end();
    }
  });

  it('menolak token kedaluwarsa atau versi salah', async () => {
    const invalidVer = jwt.sign({ tokenVersion: 999 }, env.JWT_SECRET, {
      algorithm: 'HS256',
      subject: '00000000-0000-4000-8000-000000000101',
      expiresIn: 900,
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    });

    const response = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${invalidVer}`);

    expect(response.status).toBe(401);
  });
});
