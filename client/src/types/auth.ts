export const USER_ROLES = ['STUDENT', 'KAPRODI', 'LECTURER'] as const;

export type UserRole = (typeof USER_ROLES)[number];

/** Identitas pengguna yang diterima klien dari API (tanpa hash password). */
export interface AuthUser {
  readonly id: string;
  readonly identifier: string;
  readonly name: string;
  readonly role: UserRole;
}

/** Bentuk respons `POST /api/v1/auth/login`. */
export interface LoginResponse {
  readonly accessToken: string;
  readonly expiresIn: number;
  readonly user: AuthUser;
}
