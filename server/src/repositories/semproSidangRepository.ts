import type { PoolClient } from 'pg';

import { pool } from '../db/pool.js';
import type { SemproSidangVerificationItem } from '../models/semproSidang.js';

type Row = Omit<
  SemproSidangVerificationItem,
  'semproReviewedAt' | 'sidangReviewedAt' | 'createdAt' | 'updatedAt'
> & { semproReviewedAt: Date | null; sidangReviewedAt: Date | null; createdAt: Date; updatedAt: Date };

const COLS = `id, allocation_id as "allocationId", student_id as "studentId", lecturer_id as "lecturerId",
  sempro_status as "semproStatus", sidang_status as "sidangStatus",
  sempro_notes as "semproNotes", sidang_notes as "sidangNotes",
  sempro_reviewed_by as "semproReviewedBy", sidang_reviewed_by as "sidangReviewedBy",
  sempro_reviewed_at as "semproReviewedAt", sidang_reviewed_at as "sidangReviewedAt",
  created_at as "createdAt", updated_at as "updatedAt"`;

function toItem(row: Row): SemproSidangVerificationItem {
  return {
    ...row,
    semproReviewedAt: row.semproReviewedAt?.toISOString() ?? null,
    sidangReviewedAt: row.sidangReviewedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export interface AllocationRef {
  readonly allocationId: string;
  readonly studentId: string;
  readonly lecturerId: string;
}

export async function findAllocationRef(allocationId: string): Promise<AllocationRef | null> {
  const result = await pool.query<{ id: string; student_id: string; lecturer_id: string }>(
    'select id, student_id, lecturer_id from allocations where id = $1',
    [allocationId],
  );
  const row = result.rows[0];
  return row ? { allocationId: row.id, studentId: row.student_id, lecturerId: row.lecturer_id } : null;
}

/** Buat baris verifikasi bila belum ada; kembalikan baris yang sudah ada. */
export async function upsertVerification(
  client: PoolClient,
  ref: AllocationRef,
  stage: 'sempro' | 'sidang',
  notes: string | null,
): Promise<SemproSidangVerificationItem> {
  const column = stage === 'sempro' ? 'sempro_notes' : 'sidang_notes';
  const statusColumn = stage === 'sempro' ? 'sempro_status' : 'sidang_status';
  const result = await client.query<Row>(
    `insert into sempro_sidang_verification (allocation_id, student_id, lecturer_id, ${column})
     values ($1, $2, $3, $4)
     on conflict (allocation_id) do update
       set ${column} = excluded.${column}, updated_at = now()
     returning ${COLS}`,
    [ref.allocationId, ref.studentId, ref.lecturerId, notes],
  );
  void statusColumn;
  return toItem(result.rows[0]!);
}

export async function findVerificationByAllocation(allocationId: string): Promise<SemproSidangVerificationItem | null> {
  const result = await pool.query<Row>(
    `select ${COLS} from sempro_sidang_verification where allocation_id = $1`,
    [allocationId],
  );
  return result.rows[0] ? toItem(result.rows[0]) : null;
}

export async function findVerificationByStudent(studentId: string): Promise<SemproSidangVerificationItem | null> {
  const result = await pool.query<Row>(
    `select ${COLS} from sempro_sidang_verification where student_id = $1 order by created_at desc limit 1`,
    [studentId],
  );
  return result.rows[0] ? toItem(result.rows[0]) : null;
}

export async function lockVerificationByAllocation(
  client: PoolClient,
  allocationId: string,
): Promise<SemproSidangVerificationItem | null> {
  const result = await client.query<Row>(
    `select ${COLS} from sempro_sidang_verification where allocation_id = $1 for update`,
    [allocationId],
  );
  return result.rows[0] ? toItem(result.rows[0]) : null;
}

export async function updateReview(
  client: PoolClient,
  allocationId: string,
  stage: 'sempro' | 'sidang',
  status: 'READY' | 'NOT_READY',
  notes: string | null,
  reviewedBy: string,
): Promise<SemproSidangVerificationItem> {
  const statusColumn = stage === 'sempro' ? 'sempro_status' : 'sidang_status';
  const notesColumn = stage === 'sempro' ? 'sempro_notes' : 'sidang_notes';
  const reviewedByColumn = stage === 'sempro' ? 'sempro_reviewed_by' : 'sidang_reviewed_by';
  const reviewedAtColumn = stage === 'sempro' ? 'sempro_reviewed_at' : 'sidang_reviewed_at';
  const result = await client.query<Row>(
    `update sempro_sidang_verification
        set ${statusColumn} = $2, ${notesColumn} = $3, ${reviewedByColumn} = $4, ${reviewedAtColumn} = now(), updated_at = now()
      where allocation_id = $1
      returning ${COLS}`,
    [allocationId, status, notes, reviewedBy],
  );
  return toItem(result.rows[0]!);
}
