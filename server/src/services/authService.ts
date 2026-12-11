import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

import { env } from '../config/env.js';
import { ApiError } from '../errors/ApiError.js';
import type { PublicUser } from '../models/user.js';
import { toPublicUser } from '../models/user.js';
import { findByIdentifier } from '../repositories/userRepository.js';

/**
 * Hash dummy dengan cost yang sama. Saat identifier tidak ditemukan, bcrypt
 * tetap dijalankan agar waktu respons tidak membocorkan keberadaan akun
 * (mitigasi user enumeration). Nilai ini bukan password siapa pun.
 */
const DUMMY_PASSWORD_HASH = '$2b$12$35OUEJgZeg0BDhEKV8glE.gr6y5ar6Znt9gqUGr3LGJJRk8bbjP7u';

export interface LoginResult {
  readonly accessToken: string;
  readonly expiresIn: number;
  readonly user: PublicUser;
}

export function signAccessToken(userId: string): string {
  return jwt.sign({}, env.JWT_SECRET, {
    algorithm: 'HS256',
    subject: userId,
    expiresIn: env.JWT_TTL_SECONDS,
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
  });
}

/**
 * Memverifikasi signature, algoritma, issuer, audience, dan expiry sekaligus.
 * Semua kegagalan dipetakan ke 401 generik agar detail token tidak bocor.
 */
export function verifyAccessToken(token: string): string {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    });

    if (typeof payload === 'string' || typeof payload.sub !== 'string' || payload.sub === '') {
      throw new Error('subjek token tidak valid');
    }
    return payload.sub;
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
 * membedakan identifier tidak ada dengan password salah.
 */
export async function login(identifier: string, password: string): Promise<LoginResult> {
  const user = await findByIdentifier(identifier);
  const matches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);

  if (!user || !matches) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Identifier atau password salah.');
  }

  return {
    accessToken: signAccessToken(user.id),
    expiresIn: env.JWT_TTL_SECONDS,
    user: toPublicUser(user),
  };
}
