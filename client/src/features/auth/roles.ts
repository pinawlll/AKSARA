import { USER_ROLES } from '../../types/auth';
import type { UserRole } from '../../types/auth';

/**
 * Halaman awal tiap peran. Dipakai router guard dan redirect setelah login
 * agar tidak ada peran yang diarahkan ke dashboard peran lain.
 */
export function dashboardPathForRole(role: UserRole): string {
  return role === 'KAPRODI' ? '/kaprodi' : '/mahasiswa';
}

/** Label peran untuk ditampilkan di antarmuka (bahasa Indonesia). */
export function roleLabel(role: UserRole): string {
  return role === 'KAPRODI' ? 'Ketua Program Studi' : 'Mahasiswa';
}

/** Validasi runtime sederhana untuk nilai role dari luar TypeScript. */
export function isUserRole(value: unknown): value is UserRole {
  return typeof value === 'string' && (USER_ROLES as readonly string[]).includes(value);
}
