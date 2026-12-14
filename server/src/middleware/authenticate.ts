import type { RequestHandler } from 'express';

import { ApiError } from '../errors/ApiError.js';
import { toPublicUser } from '../models/user.js';
import { findById } from '../repositories/userRepository.js';
import { verifyAccessToken } from '../services/authService.js';

const BEARER_PREFIX = 'Bearer ';

/**
 * Middleware autentikasi bearer token.
 *
 * Role TIDAK diambil dari payload token, melainkan dibaca ulang dari database
 * agar perubahan role/perubahan data langsung berlaku dan token lama tidak
 * menyimpan otorisasi yang basi.
 */
export const authenticate: RequestHandler = async (request, _response, next) => {
  try {
    const header = request.header('authorization');
    const token = header?.startsWith(BEARER_PREFIX)
      ? header.slice(BEARER_PREFIX.length).trim()
      : '';

    if (token === '') {
      throw new ApiError(401, 'UNAUTHORIZED', 'Token autentikasi diperlukan.');
    }

    const payload = await verifyAccessToken(token);
    const user = await findById(payload.userId);

    if (!user || !user.isActive) {
      throw new ApiError(
        401,
        'UNAUTHORIZED',
        'Token autentikasi tidak valid atau akun dinonaktifkan.',
      );
    }

    if (payload.tokenVersion !== user.tokenVersion) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Token sudah kedaluwarsa karena kata sandi diubah.');
    }

    request.user = toPublicUser(user);
    next();
  } catch (error) {
    next(error);
  }
};
