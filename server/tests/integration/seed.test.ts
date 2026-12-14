import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import type { Client } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { env } from '../../src/config/env.js';
import { demoData, seed } from '../../src/db/seed.js';
import { createTestClient, prepareTestDatabase } from '../helpers/testDatabase.js';

/**
 * Test fixture demo T07. Test ini sengaja me-reset database TEST (bukan dev)
 * agar keadaan 4/5 dapat dipastikan; setelah itu verifikasi memakai role runtime.
 */
let client: Client;
let connected = false;

interface Quota {
  capacity: number;
  allocated: number;
}

async function quotaOf(lecturerId: string): Promise<Quota> {
  const result = await client.query<Quota>(
    `select (select count(*) from lecturer_slots s where s.lecturer_id = $1)::int as capacity,
            (select count(*) from allocations a where a.lecturer_id = $1)::int as allocated`,
    [lecturerId],
  );
  const row = result.rows[0];
  if (!row) {
    throw new Error('Query kuota tidak mengembalikan baris.');
  }
  return row;
}

beforeAll(async () => {
  await prepareTestDatabase();
  await seed(env.TEST_DATABASE_URL_MIGRATION, { reset: true });
  client = await createTestClient();
  connected = true;
}, 60_000);

afterAll(async () => {
  if (connected) await client.end();
});

describe('seed demo', () => {
  it('membuat 9 akun fiktif dengan password bcrypt, bukan teks biasa', async () => {
    const users = await client.query<{ identifier: string; role: string; password_hash: string }>(
      `select identifier, role, password_hash from users order by identifier`,
    );

    expect(users.rows).toHaveLength(9);
    expect(users.rows.filter((row) => row.role === 'KAPRODI')).toHaveLength(1);
    expect(users.rows.filter((row) => row.role === 'LECTURER')).toHaveLength(1);
    expect(users.rows.filter((row) => row.role === 'STUDENT')).toHaveLength(7);

    const kaprodi = users.rows.find((row) => row.identifier === demoData.kaprodi.identifier);
    expect(kaprodi).toBeDefined();
    expect(kaprodi?.password_hash).not.toBe(demoData.passwords.kaprodi);
    expect(await bcrypt.compare(demoData.passwords.kaprodi, kaprodi?.password_hash ?? '')).toBe(
      true,
    );

    const dosen = users.rows.find((row) => row.identifier === demoData.dospem.identifier);
    expect(dosen).toBeDefined();
    expect(dosen?.password_hash).not.toBe(demoData.passwords.dosen);
    expect(await bcrypt.compare(demoData.passwords.dosen, dosen?.password_hash ?? '')).toBe(true);

    const student = users.rows.find(
      (row) => row.identifier === demoData.allocatedStudents[0].identifier,
    );
    expect(student).toBeDefined();
    expect(student?.password_hash).not.toBe(demoData.passwords.student);
    expect(await bcrypt.compare(demoData.passwords.student, student?.password_hash ?? '')).toBe(
      true,
    );
  });

  it('membuat Dosen A 4/5, Dosen B 0/3, dan Dosen C 0/0', async () => {
    expect(await quotaOf(demoData.lecturers.a.id)).toEqual({ capacity: 5, allocated: 4 });
    expect(await quotaOf(demoData.lecturers.b.id)).toEqual({ capacity: 3, allocated: 0 });
    expect(await quotaOf(demoData.lecturers.c.id)).toEqual({ capacity: 0, allocated: 0 });
  });

  it('membuat profil untuk setiap dosen demo', async () => {
    const profiles = await client.query<{ count: number }>(
      `select count(*)::int as count
         from lecturer_profiles
        where lecturer_id = any($1::uuid[])`,
      [[demoData.lecturers.a.id, demoData.lecturers.b.id, demoData.lecturers.c.id]],
    );
    expect(profiles.rows[0]?.count).toBe(3);
  });

  it('menyediakan tiga calon mahasiswa PENDING pada Dosen A tanpa alokasi', async () => {
    const result = await client.query<{ count: number }>(
      `select count(*)::int as count
         from applications a
        where a.lecturer_id = $1
          and a.decision = 'OPEN'
          and not exists (select 1 from allocations al where al.application_id = a.id)`,
      [demoData.lecturers.a.id],
    );

    expect(result.rows[0]?.count).toBe(3);

    const slots = await client.query<{ count: number }>(
      `select count(*)::int as count from allocations where lecturer_id = $1`,
      [demoData.lecturers.a.id],
    );
    expect(slots.rows[0]?.count).toBe(4);
  });

  it('dapat dijalankan ulang tanpa menggandakan data', async () => {
    await seed(env.TEST_DATABASE_URL_MIGRATION);

    expect(await quotaOf(demoData.lecturers.a.id)).toEqual({ capacity: 5, allocated: 4 });

    const users = await client.query<{ count: number }>(`select count(*)::int as count from users`);
    expect(users.rows[0]?.count).toBe(9);

    const profiles = await client.query<{ count: number }>(
      `select count(*)::int as count from lecturer_profiles`,
    );
    expect(profiles.rows[0]?.count).toBe(3);
  });

  it('mempertahankan akun dan profil dosen saat seed idempotent dijalankan ulang', async () => {
    const userId = randomUUID();
    const identifier = `seed-lecturer-${randomUUID()}`;
    const lecturerId = demoData.lecturers.c.id;

    await client.query(
      `insert into users (id, identifier, name, password_hash, role)
       values ($1, $2, 'Dosen Seed', '$2b$12$contoh-hash', 'LECTURER')`,
      [userId, identifier],
    );
    await client.query(`insert into lecturer_accounts (user_id, lecturer_id) values ($1, $2)`, [
      userId,
      lecturerId,
    ]);
    await client.query(
      `update lecturer_profiles set expertise = ARRAY['basis data'] where lecturer_id = $1`,
      [lecturerId],
    );

    try {
      await seed(env.TEST_DATABASE_URL_MIGRATION);
      const account = await client.query<{ role: string; lecturer_id: string }>(
        `select u.role, la.lecturer_id
           from users u join lecturer_accounts la on la.user_id = u.id
          where u.id = $1`,
        [userId],
      );
      expect(account.rows[0]).toEqual({ role: 'LECTURER', lecturer_id: lecturerId });

      const profile = await client.query<{ expertise: string[] }>(
        `select expertise from lecturer_profiles where lecturer_id = $1`,
        [lecturerId],
      );
      expect(profile.rows[0]?.expertise).toEqual(['basis data']);
    } finally {
      await client.query(`delete from lecturer_accounts where user_id = $1`, [userId]);
      await client.query(`delete from users where id = $1`, [userId]);
    }
  });

  it('menolak reset pada database yang bukan database test', async () => {
    await expect(seed(env.DATABASE_URL_MIGRATION, { reset: true })).rejects.toThrow(
      /bukan database test/,
    );
  });
});
