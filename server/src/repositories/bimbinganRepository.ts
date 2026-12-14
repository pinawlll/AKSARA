import { pool } from '../db/pool.js';
import type { BimbinganLogbookItem } from '../models/bimbingan.js';

const COLS = `id, allocation_id as "allocationId", student_id as "studentId", lecturer_id as "lecturerId",
  bimbingan_date as "bimbinganDate", progress_stage as "progressStage", topic, notes, feedback, status,
  document_id as "documentId", created_at as "createdAt", updated_at as "updatedAt"`;

export interface CreateLogbookInput {
  readonly allocationId: string;
  readonly studentId: string;
  readonly lecturerId: string;
  readonly bimbinganDate: string;
  readonly progressStage: string;
  readonly topic: string;
  readonly notes?: string | null | undefined;
  readonly documentId?: string | null | undefined;
}

export async function createLogbook(input: CreateLogbookInput): Promise<BimbinganLogbookItem> {
  const result = await pool.query<BimbinganLogbookItem>(
    `insert into bimbingan_logbooks (
       allocation_id, student_id, lecturer_id, bimbingan_date, progress_stage, topic, notes, document_id
     ) values ($1, $2, $3, $4, $5, $6, $7, $8)
      returning ${COLS}`,
    [
      input.allocationId,
      input.studentId,
      input.lecturerId,
      input.bimbinganDate,
      input.progressStage,
      input.topic,
      input.notes ?? null,
      input.documentId ?? null,
    ],
  );
  return result.rows[0]!;
}

export async function findLogbooksByAllocation(allocationId: string): Promise<BimbinganLogbookItem[]> {
  const result = await pool.query<BimbinganLogbookItem>(
    `select ${COLS} from bimbingan_logbooks where allocation_id = $1 order by created_at desc`,
    [allocationId],
  );
  return result.rows;
}

export async function findLogbooksByStudent(studentId: string): Promise<BimbinganLogbookItem[]> {
  const result = await pool.query<BimbinganLogbookItem>(
    `select ${COLS} from bimbingan_logbooks where student_id = $1 order by created_at desc`,
    [studentId],
  );
  return result.rows;
}

export async function updateLogbookFeedback(
  id: string,
  lecturerId: string,
  input: { status: string; feedback: string | null },
): Promise<BimbinganLogbookItem | null> {
  const result = await pool.query<BimbinganLogbookItem>(
    `update bimbingan_logbooks set status = $2, feedback = $3, updated_at = now()
      where id = $1 and lecturer_id = $4 returning ${COLS}`,
    [id, input.status, input.feedback, lecturerId],
  );
  return result.rows[0] ?? null;
}

/** Lampirkan dokumen milik mahasiswa sendiri ke logbook miliknya (hanya status SUBMITTED). */
export async function attachDocumentToLogbook(
  id: string,
  studentId: string,
  documentId: string,
): Promise<BimbinganLogbookItem | null> {
  const result = await pool.query<BimbinganLogbookItem>(
    `update bimbingan_logbooks set document_id = $3, updated_at = now()
      where id = $1 and student_id = $2 and status = 'SUBMITTED' returning ${COLS}`,
    [id, studentId, documentId],
  );
  return result.rows[0] ?? null;
}
