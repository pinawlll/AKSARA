import { Client } from 'pg';
import request from 'supertest';

import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { closePool, pool } from '../src/db/pool.js';
import { demoData } from '../src/db/seed.js';

/**
 * Demo skenario ekstrem hard problem (T33).
 *
 * Seed Dosen DSN-A: kapasitas 5, sudah 4 alokasi, dan 3 pengajuan pending.
 * Tiga approve dikirim bersamaan; harus tepat 1 sukses dan 2 ditolak
 * `QUOTA_FULL`. Setelah itu skrip membuktikan database tetap menolak alokasi
 * ke-6 lewat FK/unique constraint, lalu memastikan state tidak berubah.
 *
 * Hanya boleh dijalankan pada database test yang sudah di-seed
 * (`npm run db:reset:test --workspace server`).
 */

const app = createApp();
const LECTURER_ID = demoData.lecturers.a.id;

interface Snapshot {
  readonly capacity: number;
  readonly allocated: number;
  readonly pending: number;
  readonly duplicateStudents: number;
  readonly distinctSlots: number;
  readonly slots: readonly number[];
  readonly allocations: ReadonlyArray<{ readonly slot: number; readonly student: string }>;
}

interface ApprovalResult {
  readonly applicationId: string;
  readonly student: string;
  readonly status: number;
  readonly code: string | null;
  readonly message: string | null;
}

interface RejectionResult {
  readonly scenario: string;
  readonly inserted: boolean;
  readonly code: string | null;
  readonly constraint: string | null;
  readonly message: string | null;
}

interface PgErrorShape {
  readonly code?: string;
  readonly constraint?: string;
  readonly message?: string;
}

function toPgError(error: unknown): PgErrorShape {
  if (typeof error !== 'object' || error === null) return {};
  return error as PgErrorShape;
}

function createStartBarrier(parties: number): () => Promise<void> {
  let arrived = 0;
  let release!: () => void;
  const open = new Promise<void>((resolve) => {
    release = resolve;
  });

  return async (): Promise<void> => {
    arrived += 1;
    if (arrived === parties) release();
    await open;
  };
}

async function readSnapshot(client: Client): Promise<Snapshot> {
  const summary = await client.query<{
    capacity: number;
    allocated: number;
    pending: number;
    duplicateStudents: number;
    distinctSlots: number;
  }>(
    `select
       (select count(*)::integer from lecturer_slots where lecturer_id = $1) as capacity,
       (select count(*)::integer from allocations where lecturer_id = $1) as allocated,
       (select count(*)::integer from applications a
         where a.lecturer_id = $1 and a.decision = 'OPEN'
           and not exists (select 1 from allocations al where al.application_id = a.id)) as pending,
       (select count(*)::integer from (
          select student_id from allocations
           where lecturer_id = $1 group by student_id having count(*) > 1
        ) duplicates) as "duplicateStudents",
       (select count(distinct slot_no)::integer from allocations where lecturer_id = $1) as "distinctSlots"`,
    [LECTURER_ID],
  );
  const row = summary.rows[0];
  if (!row) throw new Error('Snapshot ringkasan tidak mengembalikan baris.');

  const slotRows = await client.query<{ slot_no: number }>(
    'select slot_no from lecturer_slots where lecturer_id = $1 order by slot_no',
    [LECTURER_ID],
  );
  const allocationRows = await client.query<{ slot_no: number; student: string }>(
    `select al.slot_no, u.identifier as student
       from allocations al
       join users u on u.id = al.student_id
      where al.lecturer_id = $1
      order by al.slot_no`,
    [LECTURER_ID],
  );

  return {
    ...row,
    slots: slotRows.rows.map((item) => item.slot_no),
    allocations: allocationRows.rows.map((item) => ({
      slot: item.slot_no,
      student: item.student,
    })),
  };
}

function printSnapshot(title: string, snapshot: Snapshot): void {
  console.log(`\n--- ${title} ---`);
  console.log(
    `capacity=${snapshot.capacity} allocated=${snapshot.allocated} pending=${snapshot.pending} ` +
      `distinct_slots=${snapshot.distinctSlots} duplicate_students=${snapshot.duplicateStudents}`,
  );
  console.log(`slots=${JSON.stringify(snapshot.slots)}`);
  console.log(
    `allocations=${JSON.stringify(snapshot.allocations.map((item) => `${item.slot}:${item.student}`))}`,
  );
}

async function tryDirectInsert(
  client: Client,
  scenario: string,
  applicationId: string,
  studentId: string,
  slotNo: number,
): Promise<RejectionResult> {
  await client.query('begin');
  try {
    await client.query(
      `insert into allocations (application_id, student_id, lecturer_id, slot_no, approved_by)
       values ($1, $2, $3, $4, $5)`,
      [applicationId, studentId, LECTURER_ID, slotNo, demoData.kaprodi.id],
    );
    await client.query('rollback');
    return { scenario, inserted: true, code: null, constraint: null, message: null };
  } catch (error) {
    await client.query('rollback').catch(() => undefined);
    const pgError = toPgError(error);
    return {
      scenario,
      inserted: false,
      code: pgError.code ?? null,
      constraint: pgError.constraint ?? null,
      message: pgError.message ?? null,
    };
  }
}

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function main(): Promise<void> {
  if (env.NODE_ENV !== 'test') {
    throw new Error('Set NODE_ENV=test; demo hanya untuk database test terisolasi.');
  }

  const client = new Client({
    connectionString: env.TEST_DATABASE_URL,
    connectionTimeoutMillis: 5000,
  });
  await client.connect();

  try {
    const databaseResult = await client.query<{ database_name: string }>(
      'select current_database() as database_name',
    );
    const databaseName = databaseResult.rows[0]?.database_name ?? '';
    if (!databaseName.toLowerCase().endsWith('_test')) {
      throw new Error(
        `Menolak database ${databaseName || '(unknown)'}: nama harus berakhiran _test.`,
      );
    }
    const runtimeDatabase = await pool.query<{ database_name: string }>(
      'select current_database() as database_name',
    );
    if (runtimeDatabase.rows[0]?.database_name !== databaseName) {
      throw new Error('Pool runtime tidak terhubung ke database test yang sama.');
    }

    console.log('=== Skenario ekstrem hard problem (T33) ===');
    console.log(`database=${databaseName}`);
    console.log(
      `dosen=${demoData.lecturers.a.lecturerCode} (${demoData.lecturers.a.name}) ` +
        `kapasitas_seed=${demoData.lecturers.a.capacity}`,
    );

    const before = await readSnapshot(client);
    printSnapshot('0. Seed awal', before);
    assert(
      before.capacity === 5 && before.allocated === 4 && before.pending === 3,
      'Seed tidak sesuai skenario (butuh capacity=5 allocated=4 pending=3). ' +
        'Jalankan npm run db:reset:test --workspace server lalu ulangi.',
    );

    const pending = demoData.pendingApplications.map((application) => {
      const student = demoData.candidateStudents[application.studentIndex];
      if (!student) throw new Error(`Fixture mahasiswa #${application.studentIndex} tidak ada.`);
      return { applicationId: application.id, student };
    });
    assert(pending.length === 3, 'Skenario membutuhkan tepat 3 pengajuan pending.');

    console.log('\n=== 1. Login Kaprodi melalui API ===');
    const loginResponse = await request(app).post('/api/v1/auth/login').send({
      identifier: demoData.kaprodi.identifier,
      password: demoData.passwords.kaprodi,
    });
    assert(loginResponse.status === 200, `Login demo gagal: HTTP ${loginResponse.status}.`);
    const token = String(loginResponse.body.data.accessToken);
    console.log(
      `login status=${loginResponse.status} role=${String(loginResponse.body.data.user.role)}`,
    );

    console.log('\n=== 2. Tiga approve dikirim bersamaan (barrier) ===');
    const waitAtBarrier = createStartBarrier(pending.length);
    const results: ApprovalResult[] = await Promise.all(
      pending.map(async (item): Promise<ApprovalResult> => {
        await waitAtBarrier();
        const response = await request(app)
          .post(`/api/v1/applications/${item.applicationId}/approve`)
          .set('Authorization', `Bearer ${token}`);
        return {
          applicationId: item.applicationId,
          student: item.student.identifier,
          status: response.status,
          code: response.body?.error?.code ?? null,
          message: response.body?.error?.message ?? null,
        };
      }),
    );
    for (const result of results) {
      console.log(
        `approve ${result.applicationId.slice(-4)} (${result.student}) -> HTTP ${result.status}` +
          (result.code ? ` ${result.code}` : ''),
      );
      if (result.message) console.log(`   pesan API: ${result.message}`);
    }

    const successful = results.filter((item) => item.status === 200);
    const quotaConflicts = results.filter(
      (item) => item.status === 409 && item.code === 'QUOTA_FULL',
    );
    assert(
      successful.length === 1 && quotaConflicts.length === 2,
      `Ekspektasi 1 sukses + 2 QUOTA_FULL, aktual ${successful.length} sukses + ` +
        `${quotaConflicts.length} QUOTA_FULL.`,
    );

    const after = await readSnapshot(client);
    printSnapshot('3. SQL setelah 1 sukses + 2 gagal', after);
    assert(
      after.capacity === 5 &&
        after.allocated === 5 &&
        after.pending === 2 &&
        after.distinctSlots === 5 &&
        after.duplicateStudents === 0,
      'State SQL setelah approve tidak sesuai invariant skenario.',
    );

    console.log('\n=== 4. Alasan database menolak alokasi ke-6 ===');
    const failed = results.filter((item) => item.status === 409);
    const firstFailure = failed[0];
    const secondFailure = failed[1];
    assert(firstFailure !== undefined && secondFailure !== undefined, 'Butuh dua approve gagal.');
    const firstStudent = pending.find(
      (item) => item.applicationId === firstFailure.applicationId,
    )?.student;
    const secondStudent = pending.find(
      (item) => item.applicationId === secondFailure.applicationId,
    )?.student;
    assert(
      firstStudent !== undefined && secondStudent !== undefined,
      'Mahasiswa untuk pengajuan gagal tidak ditemukan.',
    );

    const missingSlot = await tryDirectInsert(
      client,
      'insert slot_no=6 (slot tidak ada)',
      firstFailure.applicationId,
      firstStudent.id,
      6,
    );
    console.log(JSON.stringify(missingSlot));
    assert(
      missingSlot.inserted === false &&
        missingSlot.code === '23503' &&
        missingSlot.constraint === 'allocations_slot_fk',
      'Ekspektasi penolakan 23503 allocations_slot_fk untuk slot 6.',
    );

    const occupiedSlot = await tryDirectInsert(
      client,
      'insert slot_no=1 (slot sudah terisi)',
      secondFailure.applicationId,
      secondStudent.id,
      1,
    );
    console.log(JSON.stringify(occupiedSlot));
    assert(
      occupiedSlot.inserted === false &&
        occupiedSlot.code === '23505' &&
        occupiedSlot.constraint === 'allocations_slot_unique',
      'Ekspektasi penolakan 23505 allocations_slot_unique untuk slot 1.',
    );

    const finalState = await readSnapshot(client);
    printSnapshot('5. State akhir setelah percobaan insert di-rollback', finalState);
    const unchanged = JSON.stringify(after) === JSON.stringify(finalState);
    assert(unchanged, 'State berubah setelah percobaan insert yang seharusnya di-rollback.');

    console.log('\n=== Ringkasan ===');
    console.log(
      JSON.stringify(
        {
          scenario: 'extreme-quota-race',
          database: databaseName,
          lecturer: demoData.lecturers.a.lecturerCode,
          before,
          approvals: results,
          after,
          constraintRejections: [missingSlot, occupiedSlot],
          stateUnchanged: unchanged,
        },
        null,
        2,
      ),
    );
  } finally {
    await client.end();
    await closePool();
  }
}

main().catch((error: unknown) => {
  console.error('[extreme-demo]', error instanceof Error ? error.message : 'unknown error');
  process.exitCode = 1;
});
