import type { PublicUser } from '../models/user.js';
import { ApiError } from '../errors/ApiError.js';
import { findAllocationById } from '../repositories/allocationRepository.js';
import { generateAssignmentLetter } from './letterService.js';
import { withTransaction } from '../db/transaction.js';
import { logAuditEvent } from './auditService.js';

/**
 * Ambil surat penetapan pembimbing untuk alokasi yang sudah committed.
 *
 * Akses:
 * - Mahasiswa hanya dapat mengunduh surat miliknya (student_id = user.id).
 * - Kaprodi dapat mengakses sesuai wewenangnya (semua alokasi).
 * - Role lain (mis. dosen pembimbing lewat user dengan role LECTURER) ditolak 403.
 */
export async function getAssignmentLetter(
  allocationId: string,
  user: PublicUser,
): Promise<Buffer> {
  const allocation = await findAllocationById(allocationId);
  if (!allocation) {
    throw new ApiError(404, 'NOT_FOUND', 'Alokasi tidak ditemukan.');
  }
  if (user.role !== 'KAPRODI' && user.id !== allocation.studentId) {
    throw new ApiError(403, 'FORBIDDEN', 'Anda tidak berwenang mengunduh surat ini.');
  }
  const pdfBuffer = await generateAssignmentLetter(allocation.id);
  await withTransaction(async (client) => {
    await logAuditEvent(client, {
      actorId: user.id,
      action: 'LETTER_DOWNLOADED',
      resourceType: 'ALLOCATION',
      resourceId: allocation.id,
      details: { correlationId: allocation.applicationId },
    });
  });
  return pdfBuffer;
}