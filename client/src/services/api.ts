import type { AuthUser, LoginResponse } from '../types/auth';

const API_BASE = '/api/v1';

interface ApiErrorBody {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

/**
 * Error dari API dengan kode stabil dan pesan siap tampil.
 *
 * `status` 0 menandai kegagalan jaringan sehingga UI dapat membedakannya dari
 * respons 4xx/5xx server.
 */
export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

async function parseJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

async function request<T>(path: string, init: RequestInit = {}, token?: string): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');

  if (init.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }

  if (token !== undefined && token !== '') {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...init, headers });
  } catch {
    throw new ApiClientError(
      0,
      'NETWORK_ERROR',
      'Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.',
    );
  }

  const payload = await parseJson(response);

  if (!response.ok) {
    const body = payload as ApiErrorBody | null;
    throw new ApiClientError(
      response.status,
      body?.error?.code ?? 'UNKNOWN_ERROR',
      body?.error?.message ?? 'Permintaan gagal diproses. Silakan coba lagi.',
    );
  }

  return (payload as { data: T }).data;
}

export async function loginRequest(identifier: string, password: string): Promise<LoginResponse> {
  return request<LoginResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identifier, password }),
  });
}

/**
 * Memeriksa token ke server. Belum dipakai untuk memulihkan sesi setelah
 * refresh: sesuai kontrak MVP, refresh berarti login ulang.
 */
export async function fetchCurrentUser(token: string): Promise<AuthUser> {
  return request<AuthUser>('/auth/me', { method: 'GET' }, token);
}
