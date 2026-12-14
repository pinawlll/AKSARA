import { pool } from '../db/pool.js';
import { ApiError } from '../errors/ApiError.js';
import type { BimbinganLogbookItem } from '../models/bimbingan.js';
import {
  attachDocumentToLogbook,
  createLogbook,
  findLogbooksByAllocation,
  findLogbooksByStudent,
  updateLogbookFeedback,
} from '../repositories/bimbinganRepository.js';
import { findDocumentById } from '../repositories/documentRepository.js';

export interface CreateLogbookInputService {
  readonly studentId: string;
  readonly bimbinganDate: string;
  readonly progressStage: string;
  readonly topic: string;
  readonly notes?: string | null | undefined;
  readonly documentId?: string | null | undefined;
}

async function assertAllocationForStudent(studentId: string): Promise<{ allocationId: string; lecturerId: string }> {
  const result = await pool.query<{ id: string; lecturer_id: string }>(
    'select id, lecturer_id from allocations where student_id = $1 limit 1',
    [studentId],
  );
  if (result.rows.length === 0) {
    throw new ApiError(404, 'NOT_FOUND', 'Alokasi pembimbing tidak ditemukan untuk mahasiswa ini.');
  }
  const row = result.rows[0]!;
  return { allocationId: row.id, lecturerId: row.lecturer_id };
}

async function assertLecturerForUser(userId: string): Promise<string> {
  const result = await pool.query<{ lecturer_id: string }>(
    'select lecturer_id from lecturer_accounts where user_id = $1',
    [userId],
  );
  if (result.rows.length === 0) {
    throw new ApiError(404, 'NOT_FOUND', 'Akun dosen tidak terhubung dengan data dosen.');
  }
  return result.rows[0]!.lecturer_id;
}

export async function createStudentLogbook(
  studentId: string,
  input: CreateLogbookInputService,
): Promise<BimbinganLogbookItem> {
  const alloc = await assertAllocationForStudent(studentId);
  if (input.documentId != null) {
    await assertDocumentOwnedByStudent(input.documentId, studentId);
  }
  return createLogbook({
    allocationId: alloc.allocationId,
    studentId,
    lecturerId: alloc.lecturerId,
    bimbinganDate: input.bimbinganDate,
    progressStage: input.progressStage,
    topic: input.topic,
    notes: input.notes ?? null,
    documentId: input.documentId ?? null,
  });
}

async function assertDocumentOwnedByStudent(documentId: string, studentId: string): Promise<void> {
  const doc = await findDocumentById(documentId);
  if (!doc || doc.owner_user_id !== studentId || doc.status !== 'ACTIVE') {
    throw new ApiError(404, 'NOT_FOUND', 'Dokumen tidak ditemukan atau bukan milik Anda.');
  }
}

export async function attachLogbookDocument(
  studentId: string,
  logbookId: string,
  documentId: string,
): Promise<BimbinganLogbookItem> {
  await assertDocumentOwnedByStudent(documentId, studentId);
  const updated = await attachDocumentToLogbook(logbookId, studentId, documentId);
  if (!updated) {
    throw new ApiError(404, 'NOT_FOUND', 'Logbook tidak ditemukan, bukan milik Anda, atau sudah dinilai.');
  }
  return updated;
}

export function getStudentLogbooks(studentId: string): Promise<BimbinganLogbookItem[]> {
  return findLogbooksByStudent(studentId);
}

export async function getAllocationLogbooks(lecturerUserId: string, allocationId: string): Promise<BimbinganLogbookItem[]> {
  const lecturerId = await assertLecturerForUser(lecturerUserId);
  const alloc = await pool.query<{ lecturer_id: string }>(
    'select lecturer_id from allocations where id = $1',
    [allocationId],
  );
  if (alloc.rows.length === 0 || alloc.rows[0]!.lecturer_id !== lecturerId) {
    throw new ApiError(404, 'NOT_FOUND', 'Alokasi ini bukan bimbingan Anda atau tidak ditemukan.');
  }
  return findLogbooksByAllocation(allocationId);
}

export async function reviewLogbook(
  lecturerUserId: string,
  logbookId: string,
  input: { status: string; feedback: string | null },
): Promise<BimbinganLogbookItem> {
  const lecturerId = await assertLecturerForUser(lecturerUserId);
  const updated = await updateLogbookFeedback(logbookId, lecturerId, input);
  if (!updated) {
    throw new ApiError(404, 'NOT_FOUND', 'Logbook tidak ditemukan atau bukan bimbingan Anda.');
  }
  return updated;
}
