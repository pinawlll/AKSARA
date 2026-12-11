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
}, 60_000);

afterAll(async () => {
  await client.end();
});

describe('seed demo', () => {
  it('membuat 8 akun fiktif dengan password bcrypt, bukan teks biasa', async () => {
    const users = await client.query<{ identifier: string; role: string; password_hash: string }>(
      `select identifier, role, password_hash from users order by identifier`,
    );

    expect(users.rows).toHaveLength(8);
    expect(users.rows.filter((row) => row.role === 'KAPRODI')).toHaveLength(1);
    expect(users.rows.filter((row) => row.role === 'STUDENT')).toHaveLength(7);

    const kaprodi = users.rows.find((row) => row.identifier === demoData.kaprodi.identifier);
    expect(kaprodi).toBeDefined();
    expect(kaprodi?.password_hash).not.toBe(demoData.passwords.kaprodi);
    expect(await bcrypt.compare(demoData.passwords.kaprodi, kaprodi?.password_hash ?? '')).toBe(
      true,
    );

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
    expect(users.rows[0]?.count).toBe(8);
  });

  it('menolak reset pada database yang bukan database test', async () => {
    await expect(seed(env.DATABASE_URL_MIGRATION, { reset: true })).rejects.toThrow(
      /bukan database test/,
    );
  });
});
