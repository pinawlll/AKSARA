export const USER_ROLES = ['STUDENT', 'KAPRODI', 'LECTURER'] as const;
export type UserRole = (typeof USER_ROLES)[number];

/** Identitas pengguna yang aman dikirim ke klien (tanpa hash dan data sensitif). */
export interface PublicUser {
  readonly id: string;
  readonly identifier: string;
  readonly name: string;
  readonly role: UserRole;
}

/** Baris pengguna lengkap; hash, isActive, dan tokenVersion hanya boleh hidup di server. */
export interface UserWithPassword extends PublicUser {
  readonly passwordHash: string;
  readonly isActive: boolean;
  readonly tokenVersion: number;
}

/** Payload hasil verifikasi token (dengan cek versi sudah dilakukan oleh caller). */
export interface TokenPayload {
  readonly userId: string;
  readonly tokenVersion: number;
}

export function toPublicUser(user: PublicUser): PublicUser {
  return {
    id: user.id,
    identifier: user.identifier,
    name: user.name,
    role: user.role,
  };
}
