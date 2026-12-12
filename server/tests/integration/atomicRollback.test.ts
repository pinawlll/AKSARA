import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { Client } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { closePool } from '../../src/db/pool.js';
import { demoData, seed } from '../../src/db/seed.js';
import { login } from '../../src/services/authService.js';
import { createTestClient, prepareTestDatabase } from '../helpers/testDatabase.js';

/**
 * T27 — rollback atomik dengan kegagalan yang dipaksa.
 *
 * Kegagalan disuntikkan lewat trigger PostgreSQL yang hanya dibuat pada database
 * test (guard `NODE_ENV=test` dan nama database berakhiran `_test`). Kode produksi
 * di `src/` tidak memuat fault injection; trigger dihapus kembali pada `afterAll`.
 */

const app = createApp();
let client: Client;
let triggerClient: Client;
let kaprodiToken = '';

const FAILING_APPLICATION_ID = demoData.pendingApplications[0].id;
const SLOT_GROWTH_LECTURER_ID = demoData.lecturers.b.id;
const SLOT_GROWTH_FAIL_SLOT_NO = 6;
const SLOT_SHRINK_LECTURER_ID = demoData.lecturers.a.id;
const SLOT_SHRINK_FAIL_SLOT_NO = 5;

function bearer(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

function approve(token: string, applicationId: string) {
  return request(app).post(`/api/v1/applications/${applicationId}/approve`).set(bearer(token));
}

function putQuota(token: string, lecturerId: string, capacity: number) {
  return request(app)
    .put(`/api/v1/lecturers/${lecturerId}/quota`)
    .set(bearer(token))
    .send({ capacity });
}

function assertIsolatedTestDatabase(): void {
  if (process.env.NODE_ENV !== 'test') {
    throw new Error('Uji rollback T27 hanya boleh berjalan pada NODE_ENV=test.');
  }

  const databaseName = decodeURIComponent(
    new URL(env.TEST_DATABASE_URL_MIGRATION).pathname.replace(/^\//, ''),
  );
  if (!databaseName.toLowerCase().endsWith('_test')) {
    throw new Error(
      `Trigger uji T27 ditolak: database "${databaseName}" bukan database test (harus *_test).`,
    );
  }
}

async function installFailureTriggers(): Promise<void> {
  await triggerClient.query(`
    create or replace function t27_fail_allocation_insert() returns trigger
    language plpgsql as $fn$
    begin
      if new.application_id = '${FAILING_APPLICATION_ID}'::uuid then
        raise exception 'T27 forced failure after allocation insert';
      end if;
      return new;
    end;
    $fn$;

    create or replace function t27_fail_slot_insert() returns trigger
    language plpgsql as $fn$
    begin
      if new.lecturer_id = '${SLOT_GROWTH_LECTURER_ID}'::uuid
         and new.slot_no = ${SLOT_GROWTH_FAIL_SLOT_NO} then
        raise exception 'T27 forced failure in the middle of a slot increase';
      end if;
      return new;
    end;
    $fn$;

    create or replace function t27_fail_slot_delete() returns trigger
    language plpgsql as $fn$
    begin
      if old.lecturer_id = '${SLOT_SHRINK_LECTURER_ID}'::uuid
         and old.slot_no = ${SLOT_SHRINK_FAIL_SLOT_NO} then
        raise exception 'T27 forced failure in the middle of a slot decrease';
      end if;
      return old;
    end;
    $fn$;

    drop trigger if exists t27_fail_allocation_insert on allocations;
    create trigger t27_fail_allocation_insert
      after insert on allocations
      for each row execute function t27_fail_allocation_insert();

    drop trigger if exists t27_fail_slot_insert on lecturer_slots;
    create trigger t27_fail_slot_insert
      after insert on lecturer_slots
      for each row execute function t27_fail_slot_insert();

    drop trigger if exists t27_fail_slot_delete on lecturer_slots;
    create trigger t27_fail_slot_delete
      after delete on lecturer_slots
      for each row execute function t27_fail_slot_delete();
  `);
}

async function removeFailureTriggers(): Promise<void> {
  await triggerClient.query(`
    drop trigger if exists t27_fail_allocation_insert on allocations;
    drop trigger if exists t27_fail_slot_insert on lecturer_slots;
    drop trigger if exists t27_fail_slot_delete on lecturer_slots;
    drop function if exists t27_fail_allocation_insert();
    drop function if exists t27_fail_slot_insert();
    drop function if exists t27_fail_slot_delete();
  `);
}

interface LecturerSlotState {
  capacity: number;
  max_slot_no: number;
  allocated: number;
}

async function readLecturerSlotState(lecturerId: string): Promise<LecturerSlotState> {
  const result = await client.query<LecturerSlotState>(
    `select (select count(*)::integer from lecturer_slots where lecturer_id = $1) as capacity,
            (select coalesce(max(slot_no), 0)::integer from lecturer_slots where lecturer_id = $1)
              as max_slot_no,
            (select count(*)::integer from allocations where lecturer_id = $1) as allocated`,
    [lecturerId],
  );
  const row = result.rows[0];
  if (!row) {
    throw new Error('State dosen tidak terbaca.');
  }
  return row;
}

async function readApplicationState(applicationId: string): Promise<{
  decision: string;
  allocations: number;
  capacity: number;
  allocated: number;
}> {
  const result = await client.query<{
    decision: string;
    allocations: number;
    capacity: number;
    allocated: number;
  }>(
    `select a.decision,
            (select count(*)::integer from allocations al
              where al.application_id = a.id) as allocations,
            (select count(*)::integer from lecturer_slots s
              where s.lecturer_id = a.lecturer_id) as capacity,
            (select count(*)::integer from allocations al
              where al.lecturer_id = a.lecturer_id) as allocated
     from applications a where a.id = $1`,
    [applicationId],
  );
  const row = result.rows[0];
  if (!row) {
    throw new Error('State pengajuan tidak terbaca.');
  }
  return row;
}

function expectGenericInternalError(response: request.Response): void {
  expect(response.status).toBe(500);
  expect(response.body).toEqual({
    error: { code: 'INTERNAL_ERROR', message: 'Terjadi kesalahan pada server.' },
  });
  // Detail SQL/trigger tidak boleh bocor ke klien, dan respons tidak boleh
  // terlihat seperti sukses.
  const serialized = JSON.stringify(response.body);
  expect(serialized).not.toContain('T27');
  expect(serialized).not.toContain('plpgsql');
  expect(serialized).not.toContain('raise exception');
  expect(response.body.data).toBeUndefined();
}

beforeAll(async () => {
  assertIsolatedTestDatabase();
  await prepareTestDatabase();
  await seed(env.TEST_DATABASE_URL_MIGRATION, { reset: true });

  triggerClient = new Client({
    connectionString: env.TEST_DATABASE_URL_MIGRATION,
    connectionTimeoutMillis: 5000,
    statement_timeout: 10_000,
  });
  await triggerClient.connect();
  await installFailureTriggers();

  client = await createTestClient();
  kaprodiToken = (await login(demoData.kaprodi.identifier, demoData.passwords.kaprodi)).accessToken;
}, 60_000);

beforeEach(async () => {
  await seed(env.TEST_DATABASE_URL_MIGRATION, { reset: true });
});

afterAll(async () => {
  if (triggerClient) {
    await removeFailureTriggers().catch(() => undefined);
    await triggerClient.end();
  }
  if (client) {
    await client.end();
  }
  await closePool();
});

describe('T27 — rollback atomik saat transaksi dipaksa gagal', () => {
  it('tidak menyisakan alokasi atau metadata approval saat insert alokasi gagal', async () => {
    const before = await readApplicationState(FAILING_APPLICATION_ID);
    expect(before).toEqual({ decision: 'OPEN', allocations: 0, capacity: 5, allocated: 4 });

    const response = await approve(kaprodiToken, FAILING_APPLICATION_ID);
    expectGenericInternalError(response);

    const after = await readApplicationState(FAILING_APPLICATION_ID);
    expect(after).toEqual(before);

    const leftovers = await client.query<{ total: number }>(
      'select count(*)::integer as total from allocations',
    );
    expect(leftovers.rows[0]?.total).toBe(4);

    const metadata = await client.query<{ rejected_by: string | null; rejected_at: Date | null }>(
      'select rejected_by, rejected_at from applications where id = $1',
      [FAILING_APPLICATION_ID],
    );
    expect(metadata.rows[0]).toEqual({ rejected_by: null, rejected_at: null });
  });

  it('mengembalikan kapasitas sebelumnya saat penambahan slot gagal di tengah', async () => {
    const before = await readLecturerSlotState(SLOT_GROWTH_LECTURER_ID);
    expect(before).toEqual({ capacity: 3, max_slot_no: 3, allocated: 0 });

    const response = await putQuota(kaprodiToken, SLOT_GROWTH_LECTURER_ID, 8);
    expectGenericInternalError(response);

    const after = await readLecturerSlotState(SLOT_GROWTH_LECTURER_ID);
    expect(after).toEqual(before);

    const addedSlots = await client.query<{ total: number }>(
      `select count(*)::integer as total from lecturer_slots
       where lecturer_id = $1 and slot_no between 4 and 8`,
      [SLOT_GROWTH_LECTURER_ID],
    );
    expect(addedSlots.rows[0]?.total).toBe(0);
  });

  it('mengembalikan slot yang terlanjur dihapus saat penurunan kapasitas gagal', async () => {
    const before = await readLecturerSlotState(SLOT_SHRINK_LECTURER_ID);
    expect(before).toEqual({ capacity: 5, max_slot_no: 5, allocated: 4 });

    const response = await putQuota(kaprodiToken, SLOT_SHRINK_LECTURER_ID, 4);
    expectGenericInternalError(response);

    const after = await readLecturerSlotState(SLOT_SHRINK_LECTURER_ID);
    expect(after).toEqual(before);

    const keptSlot = await client.query<{ total: number }>(
      `select count(*)::integer as total from lecturer_slots
       where lecturer_id = $1 and slot_no = $2`,
      [SLOT_SHRINK_LECTURER_ID, SLOT_SHRINK_FAIL_SLOT_NO],
    );
    expect(keptSlot.rows[0]?.total).toBe(1);
  });

  it('kontrol positif: approval berhasil setelah fault injection dimatikan', async () => {
    await triggerClient.query('alter table allocations disable trigger t27_fail_allocation_insert');
    try {
      const response = await approve(kaprodiToken, FAILING_APPLICATION_ID);
      expect(response.status).toBe(200);
      expect(response.body.data).toMatchObject({
        id: FAILING_APPLICATION_ID,
        status: 'APPROVED',
        approvedBy: demoData.kaprodi.id,
      });

      const after = await readApplicationState(FAILING_APPLICATION_ID);
      expect(after).toEqual({ decision: 'OPEN', allocations: 1, capacity: 5, allocated: 5 });
    } finally {
      await triggerClient.query(
        'alter table allocations enable trigger t27_fail_allocation_insert',
      );
    }
  });

  it('kode produksi tidak memuat fault injection trigger/exception', async () => {
    const srcDir = fileURLToPath(new URL('../../src/', import.meta.url));
    const entries = await readdir(srcDir, { recursive: true, withFileTypes: true });
    const files = entries
      .filter((entry) => entry.isFile() && entry.name.endsWith('.ts'))
      .map((entry) => `${entry.parentPath}/${entry.name}`);

    expect(files.length).toBeGreaterThan(0);

    const offenders: string[] = [];
    for (const file of files) {
      const source = await readFile(file, 'utf8');
      if (/create\s+(or\s+replace\s+)?trigger/i.test(source) || /raise\s+exception/i.test(source)) {
        offenders.push(file);
      }
    }

    expect(offenders).toEqual([]);
  });
});
