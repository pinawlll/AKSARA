import type {
  LecturerListInput,
  LecturerListPage,
  LecturerQuotaSnapshot,
} from '../models/lecturer.js';
import type { PublicUser } from '../models/user.js';
import { findAllWithQuota, findLecturerQuotaSnapshot } from '../repositories/lecturerRepository.js';

/**
 * Direktori dosen. Mahasiswa dan Kaprodi melihat seluruh dosen; akun Dosen
 * hanya melihat entri miliknya sendiri sehingga data dosen lain tidak bocor.
 * Filter role dikerjakan di query (server-side), bukan di klien.
 */
export async function getLecturerQuotas(
  user: PublicUser,
  input: LecturerListInput = {},
): Promise<LecturerListPage> {
  return findAllWithQuota({
    ...input,
    viewerId: user.role === 'LECTURER' ? user.id : null,
  });
}

export async function getLecturerQuota(lecturerId: string): Promise<LecturerQuotaSnapshot | null> {
  return findLecturerQuotaSnapshot(lecturerId);
}
