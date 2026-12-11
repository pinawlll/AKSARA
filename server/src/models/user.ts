export const USER_ROLES = ['STUDENT', 'KAPRODI'] as const;
export type UserRole = (typeof USER_ROLES)[number];

/** Representasi pengguna yang aman dikirim ke klien (tanpa hash). */
export interface PublicUser {
  readonly id: string;
  readonly identifier: string;
  readonly name: string;
  readonly role: UserRole;
}

/** Baris pengguna tanpa password, dipakai untuk autentikasi token. */
export type UserRecord = PublicUser;

/** Baris pengguna lengkap; hash hanya boleh hidup di server. */
export interface UserWithPassword extends UserRecord {
  readonly passwordHash: string;
}

export function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    identifier: user.identifier,
    name: user.name,
    role: user.role,
  };
}
