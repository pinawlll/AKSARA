import type { Client } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  createTestClient,
  expectSqlState,
  prepareTestDatabase,
  withRollback,
} from '../helpers/testDatabase.js';

/**
 * Test integrasi migration 0002 (`applications`, `allocations`).
 * Fokus: status terminal, partial unique index pengajuan aktif, dan invariant
 * slot/alokasi yang harus ditolak database. Semua data di-rollback.
 */
let client: Client;
let sequence = 0;

const VALID_TITLE = 'Sistem Informasi Kuota Bimbingan Tugas Akhir';
const VALID_SUMMARY =
  'Ringkasan proposal penelitian tugas akhir yang memenuhi batas minimal karakter.';

function nextValue(prefix: string): string {
  sequence += 1;
  return `${prefix}-${sequence}`;
}

function idOf(result: { rows: Array<{ id: string }> }, label: string): string {
  const id = result.rows[0]?.id;
  if (!id) {
    throw new Error(`Gagal membuat ${label}.`);
  }
  return id;
}

async function createUser(role: 'STUDENT' | 'KAPRODI'): Promise<string> {
  const result = await client.query<{ id: string }>(
    `insert into users (identifier, name, password_hash, role)
     values ($1, $2, '$2b$12$contoh-hash', $3)
     returning id`,
    [nextValue('pengguna'), `Pengguna ${sequence}`, role],
  );
  return idOf(result, 'pengguna');
}

async function createLecturer(slotCount: number): Promise<string> {
  const result = await client.query<{ id: string }>(
    `insert into lecturers (lecturer_code, name)
     values ($1, $2)
     returning id`,
    [nextValue('DSN'), `Dosen ${sequence}`],
  );
  const lecturerId = idOf(result, 'dosen');

  for (let slotNo = 1; slotNo <= slotCount; slotNo += 1) {
    await client.query(`insert into lecturer_slots (lecturer_id, slot_no) values ($1, $2)`, [
      lecturerId,
      slotNo,
    ]);
  }
  return lecturerId;
}

async function createOpenApplication(studentId: string, lecturerId: string): Promise<string> {
  const result = await client.query<{ id: string }>(
    `insert into applications (student_id, lecturer_id, title, proposal_summary)
     values ($1, $2, $3, $4)
     returning id`,
    [studentId, lecturerId, VALID_TITLE, VALID_SUMMARY],
  );
  return idOf(result, 'pengajuan OPEN');
}

async function createRejectedApplication(
  studentId: string,
  lecturerId: string,
  rejectedBy: string,
): Promise<string> {
  const result = await client.query<{ id: string }>(
    `insert into applications
       (student_id, lecturer_id, title, proposal_summary,
        decision, rejected_by, rejected_at, rejection_reason)
     values ($1, $2, $3, $4, 'REJECTED', $5, now(), 'Topik tidak sesuai bidang dosen.')
     returning id`,
    [studentId, lecturerId, VALID_TITLE, VALID_SUMMARY, rejectedBy],
  );
  return idOf(result, 'pengajuan REJECTED');
}

async function allocate(
  applicationId: string,
  studentId: string,
  lecturerId: string,
  slotNo: number,
  approvedBy: string,
): Promise<void> {
  await client.query(
    `insert into allocations (application_id, student_id, lecturer_id, slot_no, approved_by)
     values ($1, $2, $3, $4, $5)`,
    [applicationId, studentId, lecturerId, slotNo, approvedBy],
  );
}

async function expectSqlConstraint(
  sqlState: string,
  constraint: string,
  sql: string,
  values: unknown[] = [],
): Promise<void> {
  await client.query('savepoint expect_sql_constraint');
  let caught: unknown;
  try {
    await client.query(sql, values);
  } catch (error) {
    caught = error;
  }
  await client.query('rollback to savepoint expect_sql_constraint');
  expect(caught).toMatchObject({ code: sqlState, constraint });
}

async function allocationState() {
  const result = await client.query<{
    application_count: number;
    allocation_count: number;
    slot_count: number;
    open_count: number;
    rejected_count: number;
  }>(`select
    (select count(*)::integer from applications) as application_count,
    (select count(*)::integer from allocations) as allocation_count,
    (select count(*)::integer from lecturer_slots) as slot_count,
    (select count(*)::integer from applications where decision = 'OPEN') as open_count,
    (select count(*)::integer from applications where decision = 'REJECTED') as rejected_count`);
  return result.rows[0];
}

beforeAll(async () => {
  await prepareTestDatabase();
  client = await createTestClient();
}, 30_000);

afterAll(async () => {
  await client.end();
});

describe('pengajuan: status dan satu pengajuan aktif per mahasiswa', () => {
  it('menolak pengajuan OPEN kedua, tetapi tidak membatasi riwayat REJECTED', async () => {
    await withRollback(client, async () => {
      const student = await createUser('STUDENT');
      const kaprodi = await createUser('KAPRODI');
      const lecturer = await createLecturer(2);

      // Riwayat penolakan boleh lebih dari satu (BR-02/BR-09).
      await createRejectedApplication(student, lecturer, kaprodi);
      await createRejectedApplication(student, lecturer, kaprodi);

      await createOpenApplication(student, lecturer);

      await expectSqlState(
        client,
        '23505',
        `insert into applications (student_id, lecturer_id, title, proposal_summary)
         values ($1, $2, $3, $4)`,
        [student, lecturer, VALID_TITLE, VALID_SUMMARY],
      );
    });
  });

  it('menolak judul di bawah 5 karakter dan ringkasan di bawah 20 karakter', async () => {
    await withRollback(client, async () => {
      const student = await createUser('STUDENT');
      const lecturer = await createLecturer(1);

      await expectSqlState(
        client,
        '23514',
        `insert into applications (student_id, lecturer_id, title, proposal_summary)
         values ($1, $2, 'abc', $3)`,
        [student, lecturer, VALID_SUMMARY],
      );
      await expectSqlState(
        client,
        '23514',
        `insert into applications (student_id, lecturer_id, title, proposal_summary)
         values ($1, $2, $3, 'terlalu pendek')`,
        [student, lecturer, VALID_TITLE],
      );
    });
  });

  it('mewajibkan metadata penolakan lengkap hanya pada REJECTED', async () => {
    await withRollback(client, async () => {
      const student = await createUser('STUDENT');
      const kaprodi = await createUser('KAPRODI');
      const lecturer = await createLecturer(1);

      // REJECTED tanpa metadata.
      await expectSqlState(
        client,
        '23514',
        `insert into applications (student_id, lecturer_id, title, proposal_summary, decision)
         values ($1, $2, $3, $4, 'REJECTED')`,
        [student, lecturer, VALID_TITLE, VALID_SUMMARY],
      );

      // REJECTED dengan alasan terlalu pendek.
      await expectSqlState(
        client,
        '23514',
        `insert into applications
           (student_id, lecturer_id, title, proposal_summary,
            decision, rejected_by, rejected_at, rejection_reason)
         values ($1, $2, $3, $4, 'REJECTED', $5, now(), 'no')`,
        [student, lecturer, VALID_TITLE, VALID_SUMMARY, kaprodi],
      );

      // OPEN tidak boleh menyimpan metadata penolakan.
      await expectSqlState(
        client,
        '23514',
        `insert into applications
           (student_id, lecturer_id, title, proposal_summary,
            rejected_by, rejected_at, rejection_reason)
         values ($1, $2, $3, $4, $5, now(), 'Alasan tidak relevan.')`,
        [student, lecturer, VALID_TITLE, VALID_SUMMARY, kaprodi],
      );
    });
  });
});

describe('alokasi: invariant slot dan konsistensi pengajuan', () => {
  it('menerima alokasi sah dan menurunkan status APPROVED dari baris alokasi', async () => {
    await withRollback(client, async () => {
      const student = await createUser('STUDENT');
      const kaprodi = await createUser('KAPRODI');
      const lecturer = await createLecturer(5);
      const application = await createOpenApplication(student, lecturer);

      await allocate(application, student, lecturer, 1, kaprodi);

      const result = await client.query<{
        status: string;
        capacity: number;
        allocated: number;
      }>(
        `select case
                  when a.decision = 'REJECTED' then 'REJECTED'
                  when al.id is not null then 'APPROVED'
                  else 'PENDING'
                end as status,
                (select count(*) from lecturer_slots s where s.lecturer_id = $2)::int as capacity,
                (select count(*) from allocations x where x.lecturer_id = $2)::int as allocated
           from applications a
           left join allocations al on al.application_id = a.id
          where a.id = $1`,
        [application, lecturer],
      );

      expect(result.rows[0]).toEqual({ status: 'APPROVED', capacity: 5, allocated: 1 });
    });
  });

  it('menolak alokasi untuk pengajuan REJECTED', async () => {
    await withRollback(client, async () => {
      const student = await createUser('STUDENT');
      const kaprodi = await createUser('KAPRODI');
      const lecturer = await createLecturer(1);
      const application = await createRejectedApplication(student, lecturer, kaprodi);

      await expectSqlState(
        client,
        '23503',
        `insert into allocations (application_id, student_id, lecturer_id, slot_no, approved_by)
         values ($1, $2, $3, 1, $4)`,
        [application, student, lecturer, kaprodi],
      );
    });
  });

  it('menolak alokasi dengan mahasiswa atau dosen yang berbeda dari pengajuan', async () => {
    await withRollback(client, async () => {
      const student = await createUser('STUDENT');
      const otherStudent = await createUser('STUDENT');
      const kaprodi = await createUser('KAPRODI');
      const lecturer = await createLecturer(2);
      const otherLecturer = await createLecturer(1);
      const application = await createOpenApplication(student, lecturer);

      // Mahasiswa berbeda, slot dosen yang benar tersedia.
      await expectSqlState(
        client,
        '23503',
        `insert into allocations (application_id, student_id, lecturer_id, slot_no, approved_by)
         values ($1, $2, $3, 1, $4)`,
        [application, otherStudent, lecturer, kaprodi],
      );

      // Dosen berbeda, slot dosen lain juga tersedia.
      await expectSqlState(
        client,
        '23503',
        `insert into allocations (application_id, student_id, lecturer_id, slot_no, approved_by)
         values ($1, $2, $3, 1, $4)`,
        [application, student, otherLecturer, kaprodi],
      );
    });
  });

  it('menolak alokasi ke slot yang tidak ada', async () => {
    await withRollback(client, async () => {
      const student = await createUser('STUDENT');
      const kaprodi = await createUser('KAPRODI');
      const lecturer = await createLecturer(5);
      const application = await createOpenApplication(student, lecturer);

      await expectSqlState(
        client,
        '23503',
        `insert into allocations (application_id, student_id, lecturer_id, slot_no, approved_by)
         values ($1, $2, $3, 99, $4)`,
        [application, student, lecturer, kaprodi],
      );
    });
  });

  it('menolak dua alokasi pada slot yang sama', async () => {
    await withRollback(client, async () => {
      const firstStudent = await createUser('STUDENT');
      const secondStudent = await createUser('STUDENT');
      const kaprodi = await createUser('KAPRODI');
      const lecturer = await createLecturer(2);
      const firstApplication = await createOpenApplication(firstStudent, lecturer);
      const secondApplication = await createOpenApplication(secondStudent, lecturer);

      await allocate(firstApplication, firstStudent, lecturer, 1, kaprodi);
      await expectSqlState(
        client,
        '23505',
        `insert into allocations (application_id, student_id, lecturer_id, slot_no, approved_by)
         values ($1, $2, $3, 1, $4)`,
        [secondApplication, secondStudent, lecturer, kaprodi],
      );
    });
  });

  it('menolak alokasi kedua untuk pengajuan yang sama', async () => {
    await withRollback(client, async () => {
      const student = await createUser('STUDENT');
      const kaprodi = await createUser('KAPRODI');
      const lecturer = await createLecturer(2);
      const application = await createOpenApplication(student, lecturer);

      await allocate(application, student, lecturer, 1, kaprodi);
      await expectSqlState(
        client,
        '23505',
        `insert into allocations (application_id, student_id, lecturer_id, slot_no, approved_by)
         values ($1, $2, $3, 2, $4)`,
        [application, student, lecturer, kaprodi],
      );
    });
  });

  it('rejects direct allocation violations and preserves database state after each failure', async () => {
    await withRollback(client, async () => {
      const firstStudent = await createUser('STUDENT');
      const secondStudent = await createUser('STUDENT');
      const kaprodi = await createUser('KAPRODI');
      const lecturer = await createLecturer(2);
      const otherLecturer = await createLecturer(1);
      const firstApplication = await createOpenApplication(firstStudent, lecturer);
      const secondApplication = await createOpenApplication(secondStudent, lecturer);
      const rejectedApplication = await createRejectedApplication(secondStudent, lecturer, kaprodi);
      await allocate(firstApplication, firstStudent, lecturer, 1, kaprodi);
      const initialState = await allocationState();

      const invalidOperations: Array<{
        readonly sqlState: string;
        readonly constraint: string;
        readonly sql: string;
        readonly values: unknown[];
      }> = [
        {
          sqlState: '23503',
          constraint: 'allocations_slot_fk',
          sql: `insert into allocations (application_id, student_id, lecturer_id, slot_no, approved_by)
                values ($1, $2, $3, 99, $4)`,
          values: [secondApplication, secondStudent, lecturer, kaprodi],
        },
        {
          sqlState: '23505',
          constraint: 'allocations_slot_unique',
          sql: `insert into allocations (application_id, student_id, lecturer_id, slot_no, approved_by)
                values ($1, $2, $3, 1, $4)`,
          values: [secondApplication, secondStudent, lecturer, kaprodi],
        },
        {
          sqlState: '23505',
          constraint: 'allocations_student_id_unique',
          sql: `insert into allocations (application_id, student_id, lecturer_id, slot_no, approved_by)
                values ($1, $2, $3, 2, $4)`,
          values: [secondApplication, firstStudent, lecturer, kaprodi],
        },
        {
          sqlState: '23503',
          constraint: 'allocations_application_consistency_fk',
          sql: `insert into allocations (application_id, student_id, lecturer_id, slot_no, approved_by)
                values ($1, $2, $3, 1, $4)`,
          values: [secondApplication, secondStudent, otherLecturer, kaprodi],
        },
        {
          sqlState: '23503',
          constraint: 'allocations_application_consistency_fk',
          sql: `insert into allocations (application_id, student_id, lecturer_id, slot_no, approved_by)
                values ($1, $2, $3, 2, $4)`,
          values: [rejectedApplication, secondStudent, lecturer, kaprodi],
        },
      ];

      for (const operation of invalidOperations) {
        await expectSqlConstraint(
          operation.sqlState,
          operation.constraint,
          operation.sql,
          operation.values,
        );
        expect(await allocationState()).toEqual(initialState);
      }

      await expectSqlConstraint(
        '23503',
        'allocations_slot_fk',
        'delete from lecturer_slots where lecturer_id = $1 and slot_no = 1',
        [lecturer],
      );
      expect(await allocationState()).toEqual(initialState);
    });
  });

  it('menolak penghapusan slot/pengajuan yang sudah dialokasikan dan perubahan decision', async () => {
    await withRollback(client, async () => {
      const student = await createUser('STUDENT');
      const kaprodi = await createUser('KAPRODI');
      const lecturer = await createLecturer(1);
      const application = await createOpenApplication(student, lecturer);
      await allocate(application, student, lecturer, 1, kaprodi);

      await expectSqlState(
        client,
        '23503',
        `delete from lecturer_slots where lecturer_id = $1 and slot_no = 1`,
        [lecturer],
      );
      await expectSqlState(client, '23503', `delete from applications where id = $1`, [
        application,
      ]);

      // APPROVED terminal: mengubah decision akan melanggar FK gabungan.
      await expectSqlState(
        client,
        '23503',
        `update applications
            set decision = 'REJECTED',
                rejected_by = $2,
                rejected_at = now(),
                rejection_reason = 'Alasan penolakan setelah alokasi.'
          where id = $1`,
        [application, kaprodi],
      );
    });
  });
});
