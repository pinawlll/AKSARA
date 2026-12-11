/**
 * Error aplikasi dengan status HTTP dan kode konflik stabil.
 *
 * Kode yang dipakai lintas fitur didefinisikan sebagai konstanta agar tidak
 * tersebar sebagai string literal (mis. QUOTA_FULL, APPLICATION_NOT_PENDING).
 */
export class ApiError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
  }
}
