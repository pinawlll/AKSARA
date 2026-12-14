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
 * - Error body-parser 413 (`entity.too.large`) dipetakan menjadi `FILE_TOO_LARGE`
 *   agar kegagalan upload berukuran besar tidak membocor sebagai 500.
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

  if (
    error !== null &&
    typeof error === 'object' &&
    'type' in error &&
    (error as { type?: unknown }).type === 'entity.too.large'
  ) {
    response.status(413).json({
      error: { code: 'FILE_TOO_LARGE', message: 'Ukuran berkas melebihi batas maksimal 10 MB.' },
    });
    return;
  }

  console.error('[error]', error instanceof Error ? error.message : 'unknown error');
  response.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'Terjadi kesalahan pada server.' },
  });
};
