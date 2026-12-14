import { randomUUID } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { Client } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { env } from '../../src/config/env.js';
import { defaultMigrationsDir } from '../../src/db/migrate.js';
import { prepareTestDatabase } from '../helpers/testDatabase.js';

let client: Client | undefined;
const schemas: string[] = [];

function quoteIdentifier(identifier: string): string {
  return `"${identifier.replaceAll('"', '""')}"`;
}

async function createSchema(): Promise<string> {
  const schema = `t38_${randomUUID().replaceAll('-', '')}`;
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
     values ($1, 'Kaprodi Legacy', '$2b$12$legacy-fixture', 'KAPRODI') returning id`,
    [`t38-kaprodi-${randomUUID()}`],
  );
  const student1 = await client!.query<{ id: string }>(
    `insert into users (identifier, name, password_hash, role)
     values ($1, 'Mahasiswa Legacy 1', '$2b$12$legacy-fixture', 'STUDENT') returning id`,
    [`t38-student-1-${randomUUID()}`],
  );
  const student2 = await client!.query<{ id: string }>(
    `insert into users (identifier, name, password_hash, role)
     values ($1, 'Mahasiswa Legacy 2', '$2b$12$legacy-fixture', 'STUDENT') returning id`,
    [`t38-student-2-${randomUUID()}`],
  );
  const lecturer = await client!.query<{ id: string }>(
    `insert into lecturers (lecturer_code, name)
     values ($1, 'Dosen Legacy') returning id`,
    [`t38-lecturer-${randomUUID()}`],
  );

  const kaprodiId = kaprodi.rows[0]!.id;
  const student1Id = student1.rows[0]!.id;
  const student2Id = student2.rows[0]!.id;
  const lecturerId = lecturer.rows[0]!.id;

  await client!.query(`insert into lecturer_slots (lecturer_id, slot_no) values ($1, 1), ($1, 2)`, [
    lecturerId,
  ]);
  const approved = await client!.query<{ id: string }>(
    `insert into applications (student_id, lecturer_id, title, proposal_summary)
     values ($1, $2, 'Proposal Legacy Approved', 'Ringkasan proposal legacy yang valid dan cukup panjang.')
     returning id`,
    [student1Id, lecturerId],
  );
  await client!.query(
    `insert into allocations (
       application_id, student_id, lecturer_id, slot_no, approved_by
     ) values ($1, $2, $3, 1, $4)`,
    [approved.rows[0]!.id, student1Id, lecturerId, kaprodiId],
  );
  await client!.query(
    `insert into applications (student_id, lecturer_id, title, proposal_summary)
     values ($1, $2, 'Proposal Legacy Pending', 'Ringkasan proposal legacy pending yang valid.')`,
    [student2Id, lecturerId],
  );
}

async function readLegacySnapshot(): Promise<unknown> {
  const users = await client!.query(
    `select identifier, name, password_hash, role
       from users
      where identifier like 't38-%'
      order by identifier`,
  );
  const lecturers = await client!.query(
    `select lecturer_code, name from lecturers where lecturer_code like 't38-%' order by lecturer_code`,
  );
  const slots = await client!.query(
    `select l.lecturer_code, s.slot_no
       from lecturer_slots s join lecturers l on l.id = s.lecturer_id
      where l.lecturer_code like 't38-%'
      order by l.lecturer_code, s.slot_no`,
  );
  const applications = await client!.query(
    `select u.identifier, a.title, a.decision, a.rejection_reason
       from applications a join users u on u.id = a.student_id
      where u.identifier like 't38-%'
      order by u.identifier`,
  );
  const allocations = await client!.query(
    `select u.identifier, l.lecturer_code, a.slot_no, a.approved_by
       from allocations a
       join users u on u.id = a.student_id
       join lecturers l on l.id = a.lecturer_id
      where u.identifier like 't38-%'
      order by u.identifier`,
  );
  return {
    users: users.rows,
    lecturers: lecturers.rows,
    slots: slots.rows,
    applications: applications.rows,
    allocations: allocations.rows,
  };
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

describe('migration 0003 upgrade and fresh schema', () => {
  it('upgrades 0001–0002 without losing legacy data and backfills profiles idempotently', async () => {
    const schema = await createSchema();
    await applyMigration(schema, '0001_users_lecturers_slots.sql');
    await applyMigration(schema, '0002_applications_allocations.sql');
    await insertLegacyRows();
    const before = await readLegacySnapshot();

    const files = await migrationNames();
    expect(files).toContain('0003_profiles_roles.sql');
    await applyMigration(schema, '0003_profiles_roles.sql');

    expect(await readLegacySnapshot()).toEqual(before);
    const backfilled = await client!.query<{ count: number }>(
      `select count(*)::integer as count
         from lecturer_profiles p join lecturers l on l.id = p.lecturer_id
        where l.lecturer_code like 't38-%'`,
    );
    expect(backfilled.rows[0]?.count).toBe(1);

    await client!.query(
      `insert into lecturer_profiles (lecturer_id)
       select id from lecturers where lecturer_code like 't38-%'
       on conflict (lecturer_id) do nothing`,
    );
    const afterRetry = await client!.query<{ count: number }>(
      `select count(*)::integer as count
         from lecturer_profiles p join lecturers l on l.id = p.lecturer_id
        where l.lecturer_code like 't38-%'`,
    );
    expect(afterRetry.rows[0]?.count).toBe(1);
  }, 30_000);

  it('creates the extension from an empty schema and accepts the lecturer role', async () => {
    const schema = await createSchema();
    const files = await migrationNames();
    expect(files).toContain('0003_profiles_roles.sql');
    for (const file of files) {
      await applyMigration(schema, file);
    }

    const tables = await client!.query<{ table_name: string }>(
      `select table_name from information_schema.tables
        where table_schema = $1 and table_type = 'BASE TABLE'
        order by table_name`,
      [schema],
    );
    expect(tables.rows.map((row) => row.table_name)).toEqual([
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
      'sempro_sidang_verification',
      'users',
    ]);
  }, 30_000);
});
