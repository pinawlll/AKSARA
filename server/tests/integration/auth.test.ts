import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createApp } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { closePool } from '../../src/db/pool.js';
import { demoData, seed } from '../../src/db/seed.js';
import { prepareTestDatabase } from '../helpers/testDatabase.js';

/**
 * Test API autentikasi (T09) terhadap PostgreSQL test nyata.
 * Fixture demo di-reset sekali; request memakai role runtime.
 */
const app = createApp();

interface LoginBody {
  accessToken: string;
  expiresIn: number;
  user: { id: string; identifier: string; name: string; role: 'STUDENT' | 'KAPRODI' | 'LECTURER' };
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

beforeAll(async () => {
  await prepareTestDatabase();
  await seed(env.TEST_DATABASE_URL_MIGRATION, { reset: true });
}, 60_000);

afterAll(async () => {
  await closePool();
});

describe('POST /api/v1/auth/login', () => {
  it('menerima kredensial Kaprodi yang valid', async () => {
    const response = await login(demoData.kaprodi.identifier, demoData.passwords.kaprodi);

    expect(response.status).toBe(200);
    expect(response.body.data?.expiresIn).toBe(900);
    expect(response.body.data?.accessToken).toMatch(/^[\w-]+\.[\w-]+\.[\w-]+$/);
    expect(response.body.data?.user).toEqual({
      id: demoData.kaprodi.id,
      identifier: demoData.kaprodi.identifier,
      name: demoData.kaprodi.name,
      role: 'KAPRODI',
    });
    expect(JSON.stringify(response.body)).not.toMatch(/password|hash/i);
  });

  it('menerima kredensial Mahasiswa yang valid', async () => {
    const student = demoData.allocatedStudents[0];
    const response = await login(student.identifier, demoData.passwords.student);

    expect(response.status).toBe(200);
    expect(response.body.data?.user.role).toBe('STUDENT');
    expect(response.body.data?.user.id).toBe(student.id);
  });

  it('menerima kredensial Dosen Pembimbing yang valid', async () => {
    const response = await login(demoData.dospem.identifier, demoData.passwords.dosen);

    expect(response.status).toBe(200);
    expect(response.body.data?.user).toEqual({
      id: demoData.dospem.id,
      identifier: demoData.dospem.identifier,
      name: demoData.dospem.name,
      role: 'LECTURER',
    });
  });

  it('menolak password salah dengan 401 generik', async () => {
    const response = await login(demoData.kaprodi.identifier, 'PasswordSalah#1');

    expect(response.status).toBe(401);
    expect(response.body.error?.code).toBe('INVALID_CREDENTIALS');
    expect(response.body.error?.message).toBe('ID pengguna atau kata sandi salah.');
  });

  it('menolak identifier yang tidak terdaftar dengan pesan yang sama', async () => {
    const response = await login('tidak-ada', demoData.passwords.kaprodi);

    expect(response.status).toBe(401);
    expect(response.body.error?.code).toBe('INVALID_CREDENTIALS');
  });

  it('menolak body tanpa identifier/password dengan 400', async () => {
    const response = await request(app).post('/api/v1/auth/login').send({ identifier: '' });

    expect(response.status).toBe(400);
    expect(response.body.error?.code).toBe('VALIDATION_ERROR');
  });
});

describe('GET /api/v1/auth/me', () => {
  it('mengembalikan identitas dan role dari token yang sah', async () => {
    const student = demoData.allocatedStudents[1];
    const session = await login(student.identifier, demoData.passwords.student);
    const token = session.body.data?.accessToken ?? '';

    const response = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({
      id: student.id,
      identifier: student.identifier,
      name: student.name,
      role: 'STUDENT',
    });
  });

  it('menolak request tanpa token', async () => {
    const response = await request(app).get('/api/v1/auth/me');

    expect(response.status).toBe(401);
    expect(response.body.error?.code).toBe('UNAUTHORIZED');
  });

  it('menolak token cacat, signature salah, dan audience salah', async () => {
    const userId = demoData.kaprodi.id;

    const invalidSignature = jwt.sign({}, 'secret-yang-salah-sekali-1234567890', {
      algorithm: 'HS256',
      subject: userId,
      expiresIn: 900,
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    });
    const wrongAudience = jwt.sign({}, env.JWT_SECRET, {
      algorithm: 'HS256',
      subject: userId,
      expiresIn: 900,
      issuer: env.JWT_ISSUER,
      audience: 'audience-lain',
    });

    for (const token of ['bukan-token-jwt', invalidSignature, wrongAudience]) {
      const response = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${token}`);
      expect(response.status, `token: ${token.slice(0, 12)}...`).toBe(401);
    }
  });

  it('menolak token yang sudah kedaluwarsa', async () => {
    const expired = jwt.sign({}, env.JWT_SECRET, {
      algorithm: 'HS256',
      subject: demoData.kaprodi.id,
      expiresIn: -10,
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    });

    const response = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${expired}`);

    expect(response.status).toBe(401);
    expect(response.body.error?.code).toBe('UNAUTHORIZED');
  });
});

describe('rate limit login', () => {
  it('mengembalikan 429 setelah percobaan gagal berulang', async () => {
    let rateLimited = false;

    for (let attempt = 0; attempt < 12; attempt += 1) {
      const response = await login('tidak-ada', 'PasswordSalah#1');
      if (response.status === 429) {
        rateLimited = true;
        break;
      }
      expect(response.status).toBe(401);
    }

    expect(rateLimited).toBe(true);
  });
});
