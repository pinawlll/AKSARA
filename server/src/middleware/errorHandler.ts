import type { ErrorRequestHandler, RequestHandler } from 'express';

import { ApiError } from '../errors/ApiError.js';

/**
 * Fallback route: setiap endpoint yang tidak dikenal memakai format error yang
 * sama dengan endpoint lain.
 */
export const notFoundHandler: RequestHandler = (_request, _response, next) => {
  next(new ApiError(404, 'NOT_FOUND', 'Endpoint tidak ditemukan.'));
};

/**
 * Handler error terpusat.
 *
 * - `ApiError` diteruskan apa adanya (status + kode stabil).
 * - Error tak terduga dicatat ringkas di server, sedangkan klien hanya menerima
 *   pesan generik agar detail database/internal tidak bocor (NFR-08, NFR-09).
 */
export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof ApiError) {
    response.status(error.statusCode).json({
      error: { code: error.code, message: error.message },
    });
    return;
  }

  console.error('[error]', error instanceof Error ? error.message : 'unknown error');
  response.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'Terjadi kesalahan pada server.' },
  });
};
