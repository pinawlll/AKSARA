import { randomUUID } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { Client } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { env } from '../../src/config/env.js';
import { defaultMigrationsDir } from '../../src/db/migrate.js';
import { prepareTestDatabase } from '../helpers/testDatabase.js';

const LEGACY_ID = '00000000-0000-4000-8000-000000000999';

let client: Client | undefined;
const schemas: string[] = [];

function quoteIdentifier(identifier: string): string {
  return `"${identifier.replaceAll('"', '""')}"`;
}

async function createSchema(): Promise<string> {
  const schema = `t40_${randomUUID().replaceAll('-', '')}`;
  schemas.push(schema);
  await client!.query(`create schema ${quoteIdentifier(schema)}`);
  await client!.query(`grant usage on schema ${quoteIdentifier(schema)} to aksara_app`);
  return schema;
}

async function useSchema(schema: string): Promise<void> {
  await client!.query(`set search_path to ${quoteIdentifier(schema)}, public`);
}

async function applyMigration(schema: string, filename: string): Promise<void> {
  await useSchema(schema);
  const sql = await readFile(join(defaultMigrationsDir, filename), 'utf8');
  await client!.query(sql);
}

async function migrationNames(): Promise<string[]> {
  return (await readdir(defaultMigrationsDir))
    .filter((name) => /^\d{4}_[a-z0-9_]+\.sql$/.test(name))
    .sort();
}

async function insertLegacyRows(): Promise<void> {
  const kaprodi = await client!.query<{ id: string }>(
    `insert into users (identifier, name, password_hash, role)
     values ($1, 'Kaprodi Legacy T40', '$2b$12$legacy-fixture', 'KAPRODI') returning id`,
    [`t40-kaprodi-${randomUUID()}`],
  );
  const student = await client!.query<{ id: string }>(
    `insert into users (identifier, name, password_hash, role)
     values ($1, 'Mahasiswa Legacy T40', '$2b$12$legacy-fixture', 'STUDENT') returning id`,
    [`t40-student-${randomUUID()}`],
  );
  const lecturer = await client!.query<{ id: string }>(
    `insert into lecturers (lecturer_code, name)
     values ($1, 'Dosen Legacy T40') returning id`,
    [`t40-lecturer-${randomUUID()}`],
  );

  const kaprodiId = kaprodi.rows[0]!.id;
  const studentId = student.rows[0]!.id;
  const lecturerId = lecturer.rows[0]!.id;

  await client!.query(`insert into lecturer_slots (lecturer_id, slot_no) values ($1, 1)`, [
    lecturerId,
  ]);
  const application = await client!.query<{ id: string }>(
    `insert into applications (student_id, lecturer_id, title, proposal_summary, created_at)
     values ($1, $2, 'Pengajuan Legacy T40', 'Ringkasan proposal legacy yang cukup panjang dan valid.', '2024-02-03T04:05:06Z')
     returning id`,
    [studentId, lecturerId],
  );
  await client!.query(
    `insert into allocations (application_id, student_id, lecturer_id, slot_no, approved_by)
     values ($1, $2, $3, 1, $4)`,
    [application.rows[0]!.id, studentId, lecturerId, kaprodiId],
  );
}

async function readLegacySnapshot(): Promise<unknown> {
  const applications = await client!.query(
    `select u.identifier, a.title, a.decision, a.created_at, a.rejection_reason,
            (select count(*) from allocations al where al.application_id = a.id)::int as allocations
       from applications a join users u on u.id = a.student_id
      where u.identifier like 't40-%'
      order by u.identifier`,
  );
  const quota = await client!.query(
    `select l.lecturer_code,
            (select count(*) from lecturer_slots s where s.lecturer_id = l.id)::int as capacity,
            (select count(*) from allocations a where a.lecturer_id = l.id)::int as allocated
       from lecturers l
      where l.lecturer_code like 't40-%'
      order by l.lecturer_code`,
  );
  return { applications: applications.rows, quota: quota.rows };
}

beforeAll(async () => {
  await prepareTestDatabase();
  client = new Client({ connectionString: env.TEST_DATABASE_URL_MIGRATION });
  await client.connect();
  const result = await client.query<{ database_name: string }>(
    'select current_database() as database_name',
  );
  if (!result.rows[0]?.database_name.endsWith('_test')) {
    throw new Error('Migration fixture refused: database name must end in _test.');
  }
}, 60_000);

afterAll(async () => {
  if (!client) return;
  for (const schema of schemas) {
    await client.query(`drop schema if exists ${quoteIdentifier(schema)} cascade`);
  }
  await client.end();
});

describe('migration 0005 academic periods upgrade', () => {
  it('backfills legacy applications to LEGACY without changing timestamps, status, quota, or allocations', async () => {
    const schema = await createSchema();
    await applyMigration(schema, '0001_users_lecturers_slots.sql');
    await applyMigration(schema, '0002_applications_allocations.sql');
    await applyMigration(schema, '0003_profiles_roles.sql');
    await applyMigration(schema, '0004_token_version.sql');
    await insertLegacyRows();
    const before = await readLegacySnapshot();

    const files = await migrationNames();
    expect(files).toContain('0005_academic_periods.sql');
    await applyMigration(schema, '0005_academic_periods.sql');

    expect(await readLegacySnapshot()).toEqual(before);

    const backfilled = await client!.query<{ period_id: string; count: number }>(
      `select a.period_id, count(*)::int as count
         from applications a join users u on u.id = a.student_id
        where u.identifier like 't40-%'
        group by a.period_id`,
    );
    expect(backfilled.rows).toEqual([{ period_id: LEGACY_ID, count: 1 }]);

    const legacy = await client!.query<{ code: string; status: string; starts_on: Date | null }>(
      `select code, status, starts_on from academic_periods where id = $1`,
      [LEGACY_ID],
    );
    expect(legacy.rows[0]).toEqual({ code: 'LEGACY', status: 'CLOSED', starts_on: null });

    // Backfill tetap idempotent bila diulang.
    await client!.query(`update applications set period_id = $1 where period_id is null`, [
      LEGACY_ID,
    ]);
    const retry = await client!.query<{ count: number }>(
      `select count(*)::int as count from applications where period_id = $1`,
      [LEGACY_ID],
    );
    expect(retry.rows[0]?.count).toBe(1);
  }, 30_000);

  it('enforces a single active period and the period foreign key', async () => {
    const schema = await createSchema();
    for (const file of await migrationNames()) {
      await applyMigration(schema, file);
    }

    const first = await client!.query<{ id: string }>(
      `insert into academic_periods (code, label, starts_on, ends_on, status)
       values ($1, 'Periode Aktif 1', '2030-01-01', '2030-06-30', 'ACTIVE')
       returning id`,
      [`T40-ACTIVE-1-${randomUUID()}`],
    );

    await client!.query('begin');
    await client!.query('savepoint expect_period_state');
    let caught: unknown;
    try {
      await client!.query(
        `insert into academic_periods (code, label, starts_on, ends_on, status)
         values ($1, 'Periode Aktif 2', '2031-01-01', '2031-06-30', 'ACTIVE')`,
        [`T40-ACTIVE-2-${randomUUID()}`],
      );
    } catch (error) {
      caught = error;
    }
    await client!.query('rollback to savepoint expect_period_state');
    await client!.query('commit');

    const code =
      typeof caught === 'object' && caught !== null && 'code' in caught
        ? (caught as { code?: string }).code
        : undefined;
    expect(code).toBe('23505');

    // Aplikasi dengan periode yang tidak ada harus ditolak FK.
    const kaprodi = await client!.query<{ id: string }>(
      `insert into users (identifier, name, password_hash, role)
       values ($1, 'Kaprodi FK T40', '$2b$12$legacy-fixture', 'KAPRODI') returning id`,
      [`t40-fk-kaprodi-${randomUUID()}`],
    );
    const student = await client!.query<{ id: string }>(
      `insert into users (identifier, name, password_hash, role)
       values ($1, 'Mahasiswa FK T40', '$2b$12$legacy-fixture', 'STUDENT') returning id`,
      [`t40-fk-student-${randomUUID()}`],
    );
    const lecturer = await client!.query<{ id: string }>(
      `insert into lecturers (lecturer_code, name) values ($1, 'Dosen FK T40') returning id`,
      [`T40-FK-DSN-${randomUUID()}`],
    );

    let fkCaught: unknown;
    try {
      await client!.query(
        `insert into applications (student_id, lecturer_id, title, proposal_summary, period_id)
         values ($1, $2, 'Pengajuan FK T40', 'Ringkasan proposal yang cukup panjang dan valid.', gen_random_uuid())`,
        [student.rows[0]!.id, lecturer.rows[0]!.id],
      );
    } catch (error) {
      fkCaught = error;
    }
    const fkCode =
      typeof fkCaught === 'object' && fkCaught !== null && 'code' in fkCaught
        ? (fkCaught as { code?: string }).code
        : undefined;
    expect(fkCode).toBe('23503');
    expect(first.rows[0]?.id).toBeDefined();
    expect(kaprodi.rows[0]?.id).toBeDefined();
  }, 30_000);
});
