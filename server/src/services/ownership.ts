import { ApiError } from '../errors/ApiError.js';
import type { PublicUser } from '../models/user.js';

/** Data minimal pengajuan yang dibutuhkan pemeriksaan kepemilikan. */
export interface ApplicationOwnership {
  readonly studentId: string;
}

/**
 * Kaprodi boleh membaca semua pengajuan; mahasiswa hanya miliknya sendiri.
 */
export function canAccessApplication(user: PublicUser, application: ApplicationOwnership): boolean {
  return user.role === 'KAPRODI' || application.studentId === user.id;
}

/**
 * Menolak akses ke pengajuan milik mahasiswa lain dengan 404 (bukan 403) agar
 * keberadaan/identitas pengajuan tersebut tidak bocor (TC02, NFR-09).
 */
export function assertCanAccessApplication(
  user: PublicUser,
  application: ApplicationOwnership,
): void {
  if (!canAccessApplication(user, application)) {
    throw new ApiError(404, 'NOT_FOUND', 'Pengajuan tidak ditemukan.');
  }
}
