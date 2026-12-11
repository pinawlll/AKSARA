import type { RequestHandler } from 'express';

import { ApiError } from '../errors/ApiError.js';
import type { UserRole } from '../models/user.js';

/**
 * Membatasi endpoint ke role tertentu. Harus dipasang SETELAH `authenticate`,
 * karena role diambil dari `request.user` yang sudah diverifikasi ulang dari
 * database (bukan dari payload token).
 *
 * 401 = belum terautentikasi, 403 = terautentikasi tetapi role tidak berhak.
 */
export function requireRole(...allowedRoles: readonly UserRole[]): RequestHandler {
  return (request, _response, next) => {
    if (!request.user) {
      next(new ApiError(401, 'UNAUTHORIZED', 'Token autentikasi diperlukan.'));
      return;
    }

    if (!allowedRoles.includes(request.user.role)) {
      next(new ApiError(403, 'FORBIDDEN', 'Anda tidak memiliki akses ke sumber daya ini.'));
      return;
    }

    next();
  };
}
