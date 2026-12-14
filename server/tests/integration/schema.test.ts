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
    expect(tables).toEqual([
      'academic_periods',
      'allocations',
      'application_documents',
      'application_events',
      'applications',
      'audit_events',
      'bimbingan_logbooks',
      'documents',
      'lecturer_accounts',
      'lecturer_profiles',
      'lecturer_slots',
      'lecturers',
      'notifications',
      'revision_requests',
      'schema_migrations',
      'sempro_sidang_verification',
      'users',
    ]);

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

describe('migration 0003: role and profile dosen', () => {
  it('mengizinkan akun LECTURER dan menghubungkannya ke satu profil dosen', async () => {
    await withRollback(client, async () => {
      const lecturer = await client.query<{ id: string }>(
        `insert into lecturers (lecturer_code, name) values ($1, 'Dosen T38') returning id`,
        [uniqueValue('DSN')],
      );
      const lecturerId = lecturer.rows[0]?.id;
      const user = await client.query<{ id: string; is_active: boolean }>(
        `insert into users (identifier, name, password_hash, role)
         values ($1, 'Dosen T38', '$2b$12$contoh-hash', 'LECTURER')
         returning id, is_active`,
        [uniqueValue('DOSEN')],
      );
      const userId = user.rows[0]?.id;
      expect(user.rows[0]?.is_active).toBe(true);

      await client.query(
        `insert into lecturer_profiles (lecturer_id, expertise)
         values ($1, ARRAY['basis data'])`,
        [lecturerId],
      );
      await client.query(`insert into lecturer_accounts (user_id, lecturer_id) values ($1, $2)`, [
        userId,
        lecturerId,
      ]);

      const linked = await client.query<{ identifier: string; role: string; lecturer_id: string }>(
        `select u.identifier, u.role, la.lecturer_id
           from users u
           join lecturer_accounts la on la.user_id = u.id
          where u.id = $1`,
        [userId],
      );
      expect(linked.rows[0]).toEqual({
        identifier: expect.stringMatching(/^DOSEN-/),
        role: 'LECTURER',
        lecturer_id: lecturerId,
      });
    });
  });

  it('membatasi satu akun per dosen dan menolak akun non-LECTURER pada relasi', async () => {
    await withRollback(client, async () => {
      const lecturer = await client.query<{ id: string }>(
        `insert into lecturers (lecturer_code, name) values ($1, 'Dosen T38') returning id`,
        [uniqueValue('DSN')],
      );
      const lecturerId = lecturer.rows[0]?.id;
      await client.query(`insert into lecturer_profiles (lecturer_id) values ($1)`, [lecturerId]);

      const lecturerUser = await client.query<{ id: string }>(
        `insert into users (identifier, name, password_hash, role)
         values ($1, 'Dosen T38', '$2b$12$contoh-hash', 'LECTURER') returning id`,
        [uniqueValue('DOSEN')],
      );
      await client.query(`insert into lecturer_accounts (user_id, lecturer_id) values ($1, $2)`, [
        lecturerUser.rows[0]?.id,
        lecturerId,
      ]);

      const secondLecturerUser = await client.query<{ id: string }>(
        `insert into users (identifier, name, password_hash, role)
         values ($1, 'Dosen T38 kedua', '$2b$12$contoh-hash', 'LECTURER') returning id`,
        [uniqueValue('DOSEN')],
      );
      await expectSqlState(
        client,
        '23505',
        `insert into lecturer_accounts (user_id, lecturer_id) values ($1, $2)`,
        [secondLecturerUser.rows[0]?.id, lecturerId],
      );

      const student = await client.query<{ id: string }>(
        `insert into users (identifier, name, password_hash, role)
         values ($1, 'Mahasiswa T38', '$2b$12$contoh-hash', 'STUDENT') returning id`,
        [uniqueValue('NIM')],
      );
      const anotherLecturer = await client.query<{ id: string }>(
        `insert into lecturers (lecturer_code, name) values ($1, 'Dosen lain') returning id`,
        [uniqueValue('DSN')],
      );
      await expectSqlState(
        client,
        '23503',
        `insert into lecturer_accounts (user_id, lecturer_id) values ($1, $2)`,
        [student.rows[0]?.id, anotherLecturer.rows[0]?.id],
      );
    });
  });
});

describe('constraint dasar menolak data tidak valid', () => {
  it('menolak role pengguna di luar STUDENT/KAPRODI/LECTURER (CHECK)', async () => {
    await withRollback(client, () =>
      expectSqlState(
        client,
        '23514',
        `insert into users (identifier, name, password_hash, role)
         values ($1, 'Dosen X', '$2b$12$contoh-hash', 'ADMIN')`,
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
