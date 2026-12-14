import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

import { env } from '../config/env.js';
import { pool } from '../db/pool.js';
import { ApiError } from '../errors/ApiError.js';
import type { PublicUser, TokenPayload } from '../models/user.js';
import { toPublicUser } from '../models/user.js';
import { findById, findByIdentifier } from '../repositories/userRepository.js';

export interface LoginResult {
  readonly accessToken: string;
  readonly expiresIn: number;
  readonly user: PublicUser;
}

/**
 * Menandatangani access token dengan claim tokenVersion agar perubahan kata
 * sandi otomatis menaikkan versi token. Token lama ditolak oleh verify
 * berikutnya melalui perbandingan versi di database.
 */
export function signAccessToken(userId: string, tokenVersion: number): string {
  return jwt.sign({ tokenVersion }, env.JWT_SECRET, {
    algorithm: 'HS256',
    subject: userId,
    expiresIn: env.JWT_TTL_SECONDS,
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
  });
}

/**
 * Memverifikasi signature, algoritma, issuer, audience, dan expiry. Versi
 * token dibandingkan dengan versi di database oleh middleware authenticate.
 * Semua kegagalan dipetakan 401 generik agar detail token tidak bocor.
 */
export async function verifyAccessToken(token: string): Promise<TokenPayload> {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    }) as { sub?: unknown; tokenVersion?: unknown };

    if (
      typeof payload.sub !== 'string' ||
      payload.sub === '' ||
      typeof payload.tokenVersion !== 'number'
    ) {
      throw new Error('payload token tidak valid');
    }

    return { userId: payload.sub, tokenVersion: payload.tokenVersion };
  } catch {
    throw new ApiError(
      401,
      'UNAUTHORIZED',
      'Token autentikasi tidak valid atau sudah kedaluwarsa.',
    );
  }
}

/**
 * Login memakai identifier + password. Pesan gagal selalu generik dan tidak
 * membedakan identifier tidak ada, password salah, atau akun nonaktif.
 */
export async function login(identifier: string, password: string): Promise<LoginResult> {
  const user = await findByIdentifier(identifier);

  if (!user || !user.isActive) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'ID pengguna atau kata sandi salah.');
  }

  const matches = await bcrypt.compare(password, user.passwordHash);
  if (!matches) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'ID pengguna atau kata sandi salah.');
  }

  return {
    accessToken: signAccessToken(user.id, user.tokenVersion),
    expiresIn: env.JWT_TTL_SECONDS,
    user: toPublicUser(user),
  };
}

/** Nama dapat diubah; identifier dan role tidak dapat diubah lewat endpoint ini. */
export async function updateProfile(userId: string, name: string): Promise<PublicUser> {
  const user = await findById(userId);
  if (!user) {
    throw new ApiError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan.');
  }

  const result = await pool.query<PublicUser>(
    `update users set name = $2 where id = $1 returning id, identifier, name, role`,
    [userId, name],
  );

  return result.rows[0]!;
}

/**
 * Mengganti kata sandi pengguna terautentikasi. Hash kata sandi saat ini
 * diverifikasi dulu. Perubahan dilakukan dalam satu UPDATE: hash baru dan
 * token_version + 1, sehingga seluruh token lama menjadi invalid. Hash dan
 * detail akun tidak pernah disertakan dalam respons.
 */
export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const user = await findById(userId);
  if (!user) {
    throw new ApiError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan.');
  }

  const currentMatches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!currentMatches) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Kata sandi saat ini salah.');
  }

  if (newPassword === currentPassword) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      'Kata sandi baru harus berbeda dari kata sandi saat ini.',
    );
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  await pool.query(
    `update users
        set password_hash = $2,
            token_version = token_version + 1
      where id = $1`,
    [userId, passwordHash],
  );
}
