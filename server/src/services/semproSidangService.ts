import { withTransaction } from '../db/transaction.js';
import { ApiError } from '../errors/ApiError.js';
import type { ReadinessStatus, SemproSidangVerificationItem } from '../models/semproSidang.js';
import { findLecturerIdByUserId } from '../repositories/lecturerBimbinganRepository.js';
import {
  findAllocationRef,
  findVerificationByAllocation,
  findVerificationByStudent,
  lockVerificationByAllocation,
  updateReview,
  upsertVerification,
} from '../repositories/semproSidangRepository.js';

type Stage = 'sempro' | 'sidang';

async function requestReadiness(studentId: string, allocationId: string, stage: Stage, notes: string | null) {
  return withTransaction(async (client) => {
    const ref = await findAllocationRef(allocationId);
    if (!ref || ref.studentId !== studentId) {
      throw new ApiError(404, 'NOT_FOUND', 'Alokasi tidak ditemukan atau bukan milik Anda.');
    }
    if (stage === 'sidang') {
      const existing = await lockVerificationByAllocation(client, allocationId);
      if (!existing || existing.semproStatus !== 'READY') {
        throw new ApiError(409, 'SEMPRO_NOT_READY', 'Sempro belum dinyatakan READY oleh dosen pembimbing.');
      }
    }
    return upsertVerification(client, ref, stage, notes);
  });
}

export function requestSempro(studentId: string, allocationId: string, notes: string | null) {
  return requestReadiness(studentId, allocationId, 'sempro', notes);
}

export function requestSidang(studentId: string, allocationId: string, notes: string | null) {
  return requestReadiness(studentId, allocationId, 'sidang', notes);
}

async function reviewReadiness(
  lecturerUserId: string,
  allocationId: string,
  stage: Stage,
  decision: Exclude<ReadinessStatus, 'PENDING'>,
  notes: string | null,
): Promise<SemproSidangVerificationItem> {
  const lecturerId = await findLecturerIdByUserId(lecturerUserId);
  if (!lecturerId) {
    throw new ApiError(404, 'NOT_FOUND', 'Akun dosen tidak terhubung dengan data dosen.');
  }
  return withTransaction(async (client) => {
    const ref = await findAllocationRef(allocationId);
    if (!ref || ref.lecturerId !== lecturerId) {
      throw new ApiError(404, 'NOT_FOUND', 'Alokasi ini bukan bimbingan Anda atau tidak ditemukan.');
    }
    const existing = await lockVerificationByAllocation(client, allocationId);
    if (!existing) {
      throw new ApiError(404, 'NOT_FOUND', 'Mahasiswa belum mengajukan kesiapan tahap ini.');
    }
    if (stage === 'sidang' && existing.semproStatus !== 'READY') {
      throw new ApiError(409, 'SEMPRO_NOT_READY', 'Sempro belum READY; sidang belum dapat dinilai.');
    }
    return updateReview(client, allocationId, stage, decision, notes, lecturerUserId);
  });
}

export function reviewSempro(lecturerUserId: string, allocationId: string, decision: 'READY' | 'NOT_READY', notes: string | null) {
  return reviewReadiness(lecturerUserId, allocationId, 'sempro', decision, notes);
}

export function reviewSidang(lecturerUserId: string, allocationId: string, decision: 'READY' | 'NOT_READY', notes: string | null) {
  return reviewReadiness(lecturerUserId, allocationId, 'sidang', decision, notes);
}

export function getMyReadiness(studentId: string) {
  return findVerificationByStudent(studentId);
}

/** Dosen pemilik alokasi atau Kaprodi (route guard) boleh membaca. */
export async function getAllocationReadiness(
  userId: string,
  role: string,
  allocationId: string,
): Promise<SemproSidangVerificationItem | null> {
  if (role === 'LECTURER') {
    const lecturerId = await findLecturerIdByUserId(userId);
    const ref = await findAllocationRef(allocationId);
    if (!lecturerId || !ref || ref.lecturerId !== lecturerId) {
      throw new ApiError(404, 'NOT_FOUND', 'Alokasi ini bukan bimbingan Anda atau tidak ditemukan.');
    }
  }
  return findVerificationByAllocation(allocationId);
}
