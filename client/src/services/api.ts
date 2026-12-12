import type { AllocationListItem } from '../types/allocation';
import type { AuthUser, LoginResponse } from '../types/auth';
import type {
  ApplicationListItem,
  ApprovedApplication,
  RejectedApplication,
  SubmittedApplication,
} from '../types/application';
import type { LecturerQuota } from '../types/lecturer';

export interface KaprodiApplication {
  readonly id: string;
  readonly title: string;
  readonly status: 'PENDING' | 'APPROVED' | 'REJECTED';
  readonly lecturerName: string;
  readonly studentIdentifier: string;
  readonly studentName: string;
}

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

export async function fetchLecturers(token: string): Promise<LecturerQuota[]> {
  return request<LecturerQuota[]>('/lecturers', { method: 'GET' }, token);
}

export async function fetchMyApplications(token: string): Promise<ApplicationListItem[]> {
  return request<ApplicationListItem[]>('/applications/me?limit=100', { method: 'GET' }, token);
}

export async function submitApplication(
  token: string,
  input: { readonly title: string; readonly proposalSummary: string; readonly lecturerId: string },
): Promise<SubmittedApplication> {
  return request<SubmittedApplication>(
    '/applications',
    { method: 'POST', body: JSON.stringify(input) },
    token,
  );
}

export async function fetchKaprodiApplications(token: string): Promise<KaprodiApplication[]> {
  return request<KaprodiApplication[]>(
    '/applications?status=PENDING&limit=100',
    { method: 'GET' },
    token,
  );
}

export async function createLecturer(
  token: string,
  input: { readonly lecturerCode: string; readonly name: string; readonly capacity: number },
): Promise<LecturerQuota> {
  return request<LecturerQuota>(
    '/lecturers',
    { method: 'POST', body: JSON.stringify(input) },
    token,
  );
}

export async function updateLecturer(
  token: string,
  id: string,
  input: { readonly lecturerCode?: string; readonly name?: string },
): Promise<LecturerQuota> {
  return request<LecturerQuota>(
    `/lecturers/${id}`,
    { method: 'PATCH', body: JSON.stringify(input) },
    token,
  );
}

export async function updateLecturerQuota(
  token: string,
  id: string,
  capacity: number,
): Promise<LecturerQuota> {
  return request<LecturerQuota>(
    `/lecturers/${id}/quota`,
    { method: 'PUT', body: JSON.stringify({ capacity }) },
    token,
  );
}

export async function fetchAllocations(token: string): Promise<AllocationListItem[]> {
  return request<AllocationListItem[]>('/allocations?limit=100', { method: 'GET' }, token);
}

export async function approveApplication(token: string, id: string): Promise<ApprovedApplication> {
  return request<ApprovedApplication>(`/applications/${id}/approve`, { method: 'POST' }, token);
}

export async function rejectApplication(
  token: string,
  id: string,
  reason: string,
): Promise<RejectedApplication> {
  return request<RejectedApplication>(
    `/applications/${id}/reject`,
    { method: 'POST', body: JSON.stringify({ reason }) },
    token,
  );
}
