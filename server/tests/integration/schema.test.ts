import { Client } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { env } from '../../src/config/env.js';
import { migrate } from '../../src/db/migrate.js';

/**
 * Test integrasi schema T05 terhadap PostgreSQL nyata (bukan mock).
 * Migration dijalankan lebih dulu pada database test, lalu koneksi memakai
 * role runtime untuk membuktikan DML diizinkan tanpa hak DDL.
 *
 * Semua data ditulis di dalam transaksi dan selalu di-rollback, sehingga test
 * dapat diulang tanpa mereset database.
 */
let client: Client;

async function expectSqlState(
  sqlState: string,
  sql: string,
  values: unknown[] = [],
): Promise<void> {
  await client.query('begin');
  let caught: unknown;
  try {
    await client.query(sql, values);
  } catch (error) {
    caught = error;
  }
  await client.query('rollback');

  const code =
    typeof caught === 'object' && caught !== null && 'code' in caught
      ? (caught as { code?: string }).code
      : undefined;
  expect(code, `SQLSTATE yang diharapkan ${sqlState} untuk query: ${sql}`).toBe(sqlState);
}

beforeAll(async () => {
  await migrate(env.TEST_DATABASE_URL_MIGRATION);
  client = new Client({
    connectionString: env.TEST_DATABASE_URL,
    connectionTimeoutMillis: 5000,
    statement_timeout: 10_000,
  });
  await client.connect();
}, 30_000);

afterAll(async () => {
  await client.end();
});

describe('migration 0001: skema dasar', () => {
  it('membuat tabel domain dan membatasi hak baca role runtime', async () => {
    const result = await client.query<{ table_name: string }>(
      `select table_name
         from information_schema.tables
        where table_schema = 'public'
        order by table_name`,
    );

    // Role runtime hanya melihat tabel yang boleh diakses. Tabel internal
    // schema_migrations sengaja tidak diberi grant kepada aksara_app.
    expect(result.rows.map((row) => row.table_name)).toEqual([
      'lecturer_slots',
      'lecturers',
      'users',
    ]);

    await expectSqlState('42501', `create table should_be_denied (id integer)`);
  });

  it('menyimpan data valid dan mengisi UUID secara default', async () => {
    await client.query('begin');
    try {
      const lecturer = await client.query<{ id: string }>(
        `insert into lecturers (lecturer_code, name)
         values ('DSN-A', 'Dosen A')
         returning id`,
      );
      const lecturerId = lecturer.rows[0]?.id;
      expect(lecturerId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);

      const user = await client.query<{ id: string; role: string }>(
        `insert into users (identifier, name, password_hash, role)
         values ('2210001', 'Mahasiswa A', '$2b$12$contoh-hash', 'STUDENT')
         returning id, role`,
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
    } finally {
      await client.query('rollback');
    }
  });
});

describe('constraint dasar menolak data tidak valid', () => {
  it('menolak role pengguna di luar STUDENT/KAPRODI (CHECK)', async () => {
    await expectSqlState(
      '23514',
      `insert into users (identifier, name, password_hash, role)
       values ('2210002', 'Dosen X', '$2b$12$contoh-hash', 'LECTURER')`,
    );
  });

  it('menolak identifier pengguna ganda (UNIQUE)', async () => {
    await client.query('begin');
    try {
      await client.query(
        `insert into users (identifier, name, password_hash, role)
         values ('2210003', 'Mahasiswa B', '$2b$12$contoh-hash', 'STUDENT')`,
      );

      let caught: unknown;
      try {
        await client.query(
          `insert into users (identifier, name, password_hash, role)
           values ('2210003', 'Mahasiswa C', '$2b$12$contoh-hash', 'STUDENT')`,
        );
      } catch (error) {
        caught = error;
      }

      expect((caught as { code?: string } | undefined)?.code).toBe('23505');
    } finally {
      await client.query('rollback');
    }
  });

  it('menolak dosen dengan kode ganda (UNIQUE)', async () => {
    await client.query('begin');
    try {
      await client.query(`insert into lecturers (lecturer_code, name) values ('DSN-B', 'Dosen B')`);

      let caught: unknown;
      try {
        await client.query(
          `insert into lecturers (lecturer_code, name) values ('DSN-B', 'Dosen B lain')`,
        );
      } catch (error) {
        caught = error;
      }

      expect((caught as { code?: string } | undefined)?.code).toBe('23505');
    } finally {
      await client.query('rollback');
    }
  });

  it('menolak slot dengan dosen yang tidak ada (FK)', async () => {
    await expectSqlState(
      '23503',
      `insert into lecturer_slots (lecturer_id, slot_no) values (gen_random_uuid(), 1)`,
    );
  });

  it('menolak slot_no nol atau negatif (CHECK)', async () => {
    await client.query('begin');
    try {
      const lecturer = await client.query<{ id: string }>(
        `insert into lecturers (lecturer_code, name) values ('DSN-C', 'Dosen C') returning id`,
      );
      const lecturerId = lecturer.rows[0]?.id;

      for (const slotNo of [0, -1]) {
        await client.query('savepoint slot_check');
        let caught: unknown;
        try {
          await client.query(`insert into lecturer_slots (lecturer_id, slot_no) values ($1, $2)`, [
            lecturerId,
            slotNo,
          ]);
        } catch (error) {
          caught = error;
        }
        await client.query('rollback to savepoint slot_check');
        expect((caught as { code?: string } | undefined)?.code, `slot_no=${slotNo}`).toBe('23514');
      }
    } finally {
      await client.query('rollback');
    }
  });

  it('menolak slot ganda untuk dosen yang sama (PRIMARY KEY)', async () => {
    await client.query('begin');
    try {
      const lecturer = await client.query<{ id: string }>(
        `insert into lecturers (lecturer_code, name) values ('DSN-D', 'Dosen D') returning id`,
      );
      const lecturerId = lecturer.rows[0]?.id;

      await client.query(`insert into lecturer_slots (lecturer_id, slot_no) values ($1, 1)`, [
        lecturerId,
      ]);

      let caught: unknown;
      try {
        await client.query(`insert into lecturer_slots (lecturer_id, slot_no) values ($1, 1)`, [
          lecturerId,
        ]);
      } catch (error) {
        caught = error;
      }

      expect((caught as { code?: string } | undefined)?.code).toBe('23505');
    } finally {
      await client.query('rollback');
    }
  });
});
