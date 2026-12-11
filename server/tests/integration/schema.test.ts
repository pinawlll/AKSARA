import { randomUUID } from 'node:crypto';

import type { Client } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  createTestClient,
  expectSqlState,
  prepareTestDatabase,
  withRollback,
} from '../helpers/testDatabase.js';

/**
 * Test integrasi tabel dasar `users`, `lecturers`, `lecturer_slots`
 * (migration 0001). Semua data ditulis di dalam transaksi dan di-rollback.
 *
 * Nilai unik memakai UUID acak agar tidak bertabrakan dengan seed demo yang
 * mungkin sudah ter-commit pada database test.
 */
let client: Client;

function uniqueValue(prefix: string): string {
  return `${prefix}-${randomUUID()}`;
}

beforeAll(async () => {
  await prepareTestDatabase();
  client = await createTestClient();
}, 30_000);

afterAll(async () => {
  await client.end();
});

describe('migration 0001: skema dasar', () => {
  it('membuat tabel domain dan membatasi hak baca role runtime', async () => {
    const tables = await withRollback(client, async () => {
      const result = await client.query<{ table_name: string }>(
        `select table_name
           from information_schema.tables
          where table_schema = 'public'
          order by table_name`,
      );
      return result.rows.map((row) => row.table_name);
    });

    // Role runtime hanya melihat tabel yang boleh diakses. Tabel internal
    // schema_migrations sengaja tidak diberi grant kepada aksara_app.
    expect(tables).toEqual(['allocations', 'applications', 'lecturer_slots', 'lecturers', 'users']);

    await withRollback(client, () =>
      expectSqlState(client, '42501', `create table should_be_denied (id integer)`),
    );
  });

  it('menyimpan data valid dan mengisi UUID secara default', async () => {
    await withRollback(client, async () => {
      const lecturer = await client.query<{ id: string }>(
        `insert into lecturers (lecturer_code, name)
         values ($1, 'Dosen A')
         returning id`,
        [uniqueValue('DSN')],
      );
      const lecturerId = lecturer.rows[0]?.id;
      expect(lecturerId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);

      const user = await client.query<{ id: string; role: string }>(
        `insert into users (identifier, name, password_hash, role)
         values ($1, 'Mahasiswa A', '$2b$12$contoh-hash', 'STUDENT')
         returning id, role`,
        [uniqueValue('NIM')],
      );
      expect(user.rows[0]?.id).toMatch(/^[0-9a-f-]{36}$/);
      expect(user.rows[0]?.role).toBe('STUDENT');

      const slot = await client.query<{ slot_no: number }>(
        `insert into lecturer_slots (lecturer_id, slot_no)
         values ($1, 1)
         returning slot_no`,
        [lecturerId],
      );
      expect(slot.rows[0]?.slot_no).toBe(1);
    });
  });
});

describe('constraint dasar menolak data tidak valid', () => {
  it('menolak role pengguna di luar STUDENT/KAPRODI (CHECK)', async () => {
    await withRollback(client, () =>
      expectSqlState(
        client,
        '23514',
        `insert into users (identifier, name, password_hash, role)
         values ($1, 'Dosen X', '$2b$12$contoh-hash', 'LECTURER')`,
        [uniqueValue('NIM')],
      ),
    );
  });

  it('menolak identifier pengguna ganda (UNIQUE)', async () => {
    await withRollback(client, async () => {
      const identifier = uniqueValue('NIM');
      await client.query(
        `insert into users (identifier, name, password_hash, role)
         values ($1, 'Mahasiswa B', '$2b$12$contoh-hash', 'STUDENT')`,
        [identifier],
      );
      await expectSqlState(
        client,
        '23505',
        `insert into users (identifier, name, password_hash, role)
         values ($1, 'Mahasiswa C', '$2b$12$contoh-hash', 'STUDENT')`,
        [identifier],
      );
    });
  });

  it('menolak dosen dengan kode ganda (UNIQUE)', async () => {
    await withRollback(client, async () => {
      const lecturerCode = uniqueValue('DSN');
      await client.query(`insert into lecturers (lecturer_code, name) values ($1, 'Dosen B')`, [
        lecturerCode,
      ]);
      await expectSqlState(
        client,
        '23505',
        `insert into lecturers (lecturer_code, name) values ($1, 'Dosen B lain')`,
        [lecturerCode],
      );
    });
  });

  it('menolak slot dengan dosen yang tidak ada (FK)', async () => {
    await withRollback(client, () =>
      expectSqlState(
        client,
        '23503',
        `insert into lecturer_slots (lecturer_id, slot_no) values (gen_random_uuid(), 1)`,
      ),
    );
  });

  it('menolak slot_no nol atau negatif (CHECK)', async () => {
    await withRollback(client, async () => {
      const lecturer = await client.query<{ id: string }>(
        `insert into lecturers (lecturer_code, name) values ($1, 'Dosen C') returning id`,
        [uniqueValue('DSN')],
      );
      const lecturerId = lecturer.rows[0]?.id;

      await expectSqlState(
        client,
        '23514',
        `insert into lecturer_slots (lecturer_id, slot_no) values ($1, 0)`,
        [lecturerId],
      );
      await expectSqlState(
        client,
        '23514',
        `insert into lecturer_slots (lecturer_id, slot_no) values ($1, -1)`,
        [lecturerId],
      );
    });
  });

  it('menolak slot ganda untuk dosen yang sama (PRIMARY KEY)', async () => {
    await withRollback(client, async () => {
      const lecturer = await client.query<{ id: string }>(
        `insert into lecturers (lecturer_code, name) values ($1, 'Dosen D') returning id`,
        [uniqueValue('DSN')],
      );
      const lecturerId = lecturer.rows[0]?.id;

      await client.query(`insert into lecturer_slots (lecturer_id, slot_no) values ($1, 1)`, [
        lecturerId,
      ]);
      await expectSqlState(
        client,
        '23505',
        `insert into lecturer_slots (lecturer_id, slot_no) values ($1, 1)`,
        [lecturerId],
      );
    });
  });
});
