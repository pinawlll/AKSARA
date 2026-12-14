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

export interface ApplicationStats {
  readonly total: number;
  readonly byStatus: Readonly<Record<'PENDING' | 'APPROVED' | 'REJECTED' | 'REVISION', number>>;
  readonly allocationCount: number;
  readonly pendingRevisionCount: number;
  readonly studentCount: number;
  readonly lecturerCount: number;
}

export interface StudentListItem {
  readonly id: string;
  readonly name: string;
  readonly identifier: string;
  readonly isActive: boolean;
  readonly createdAt: string;
}

export interface PageMeta {
  readonly page: number;
  readonly limit: number;
  readonly total: number;
  readonly totalPages: number;
}

export interface PagedResult<T> {
  readonly data: readonly T[];
  readonly meta: PageMeta;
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

async function requestPaged<T>(
  path: string,
  init: RequestInit = {},
  token?: string,
): Promise<PagedResult<T>> {
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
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

  return payload as PagedResult<T>;
}

async function uploadBinary<T>(path: string, file: File, token: string): Promise<T> {
  const headers = new Headers();
  headers.set('Accept', 'application/json');
  headers.set('Authorization', `Bearer ${token}`);
  headers.set('X-Filename', file.name);
  headers.set('Content-Type', 'application/octet-stream');

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers,
      body: file,
    });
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
      body?.error?.message ?? 'Gagal mengunggah berkas. Silakan coba lagi.',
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

export interface ApplicationListParams {
  readonly status?: string;
  readonly search?: string;
  readonly page?: number;
  readonly limit?: number;
}

export async function fetchKaprodiApplicationPage(
  token: string,
  params: ApplicationListParams = {},
): Promise<PagedResult<ApplicationListItem>> {
  const query = new URLSearchParams();
  if (params.status !== undefined) query.set('status', params.status);
  if (params.search !== undefined) query.set('search', params.search);
  query.set('page', String(params.page ?? 1));
  query.set('limit', String(params.limit ?? 20));
  return requestPaged<ApplicationListItem>(
    `/applications?${query.toString()}`,
    { method: 'GET' },
    token,
  );
}

export async function fetchStudentPage(
  token: string,
  params: {
    readonly search?: string;
    readonly isActive?: string;
    readonly page?: number;
    readonly limit?: number;
  } = {},
): Promise<PagedResult<StudentListItem>> {
  const query = new URLSearchParams();
  if (params.search !== undefined) query.set('search', params.search);
  if (params.isActive !== undefined) query.set('isActive', params.isActive);
  query.set('page', String(params.page ?? 1));
  query.set('limit', String(params.limit ?? 20));
  return requestPaged<StudentListItem>(`/students?${query.toString()}`, { method: 'GET' }, token);
}

export async function createStudent(
  token: string,
  payload: { readonly identifier: string; readonly name: string; readonly password: string },
): Promise<StudentListItem> {
  return request<StudentListItem>(
    '/students',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
}

export async function updateStudent(
  token: string,
  id: string,
  payload: { readonly name?: string; readonly identifier?: string; readonly isActive?: boolean },
): Promise<StudentListItem> {
  return request<StudentListItem>(
    `/students/${id}`,
    { method: 'PATCH', body: JSON.stringify(payload) },
    token,
  );
}

export async function fetchAllocationPage(
  token: string,
  page = 1,
  limit = 20,
): Promise<PagedResult<AllocationListItem>> {
  return requestPaged<AllocationListItem>(
    `/allocations?page=${page}&limit=${limit}`,
    { method: 'GET' },
    token,
  );
}

export async function fetchApplicationStats(token: string): Promise<ApplicationStats> {
  return request<ApplicationStats>('/applications/stats', { method: 'GET' }, token);
}

export async function exportAllocationsPdf(token: string): Promise<Response> {
  const headers = new Headers();
  headers.set('Authorization', `Bearer ${token}`);
  return fetch(`${API_BASE}/allocations/export.pdf`, { headers });
}

export async function exportAllocationsExcel(token: string): Promise<Response> {
  const headers = new Headers();
  headers.set('Authorization', `Bearer ${token}`);
  return fetch(`${API_BASE}/allocations/export.xlsx`, { headers });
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
  input: {
    readonly lecturerCode?: string;
    readonly name?: string;
    readonly expertise?: string[];
    readonly bio?: string | null;
  },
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
export async function transferAllocation(
  token: string,
  applicationId: string,
  newLecturerId: string,
): Promise<AllocationListItem> {
  return request<AllocationListItem>(
    `/allocations/${applicationId}/transfer`,
    { method: 'POST', body: JSON.stringify({ newLecturerId }) },
    token,
  );
}

export async function checkLecturerAllocations(token: string, id: string): Promise<boolean> {
  const result = await request<{ hasActiveAllocations: boolean }>(
    `/lecturers/${id}/allocations`,
    { method: 'GET' },
    token,
  );
  return result.hasActiveAllocations;
}

export async function deleteLecturer(token: string, id: string): Promise<void> {
  return request<void>(`/lecturers/${id}`, { method: 'DELETE' }, token);
}

export interface BimbinganStudent {
  readonly id: string;
  readonly applicationId: string;
  readonly studentId: string;
  readonly studentIdentifier: string;
  readonly studentName: string;
  readonly title: string;
  readonly slotNo: number;
  readonly approvedAt: string;
}

export interface ProgressBabStats {
  readonly total: number;
  readonly byStage: Readonly<Record<string, number>>;
}

export async function fetchMyBimbinganStudents(token: string): Promise<BimbinganStudent[]> {
  return request<BimbinganStudent[]>('/lecturers/my/students', { method: 'GET' }, token);
}

export async function fetchMyProgressBab(token: string): Promise<ProgressBabStats> {
  return request<ProgressBabStats>('/lecturers/my/progress-bab', { method: 'GET' }, token);
}

export interface BimbinganMonitoringItem {
  readonly allocationId: string;
  readonly studentIdentifier: string;
  readonly studentName: string;
  readonly lecturerCode: string;
  readonly lecturerName: string;
  readonly title: string;
  readonly slotNo: number;
  readonly logbookTotal: number;
  readonly logbookApproved: number;
  readonly latestStage: string | null;
  readonly semproStatus: string;
  readonly sidangStatus: string;
}

export async function fetchBimbinganMonitoring(token: string): Promise<BimbinganMonitoringItem[]> {
  return request<BimbinganMonitoringItem[]>('/allocations/monitoring', { method: 'GET' }, token);
}

export interface AcademicPeriodItem {
  readonly id: string;
  readonly code: string;
  readonly label: string;
  readonly startsOn: string | null;
  readonly endsOn: string | null;
  readonly status: 'DRAFT' | 'ACTIVE' | 'CLOSED';
}

export async function fetchPeriods(token: string): Promise<AcademicPeriodItem[]> {
  return request<AcademicPeriodItem[]>('/periods', { method: 'GET' }, token);
}

export interface TimelineEvent {
  readonly id: string;
  readonly eventType: string;
  readonly details: string | null;
  readonly createdAt: string;
  readonly actorIdentifier: string;
  readonly actorName: string;
}

export interface TimelineRevision {
  readonly id: string;
  readonly reason: string;
  readonly status: string;
  readonly requestedAt: string;
  readonly resolvedAt: string | null;
  readonly requesterIdentifier: string | null;
  readonly resolverIdentifier: string | null;
}

export interface TimelineDocument {
  readonly documentId: string;
  readonly version: number;
  readonly docType: string;
  readonly createdAt: string;
  readonly originalFilename: string;
  readonly sha256: string;
  readonly sizeBytes: number;
  readonly createdBy: string;
}

export interface ApplicationTimeline {
  readonly status: string;
  readonly events: readonly TimelineEvent[];
  readonly revisions: readonly TimelineRevision[];
  readonly documents: readonly TimelineDocument[];
}

export async function fetchApplicationTimeline(
  token: string,
  applicationId: string,
): Promise<ApplicationTimeline> {
  return request<ApplicationTimeline>(
    `/applications/${applicationId}/timeline`,
    { method: 'GET' },
    token,
  );
}

export async function uploadProposalDocument(
  token: string,
  applicationId: string,
  file: File,
): Promise<{ documentId: string; version: number }> {
  return uploadBinary<{ documentId: string; version: number }>(
    `/applications/${applicationId}/documents`,
    file,
    token,
  );
}

export async function resubmitProposalDocument(
  token: string,
  applicationId: string,
  file: File,
): Promise<{ documentId: string; version: number; revisionResolved: boolean }> {
  return uploadBinary<{ documentId: string; version: number; revisionResolved: boolean }>(
    `/applications/${applicationId}/resubmit`,
    file,
    token,
  );
}

export async function uploadRawDocument(
  token: string,
  file: File,
): Promise<{ id: string; originalFilename: string }> {
  return uploadBinary<{ id: string; originalFilename: string }>('/documents', file, token);
}

export async function downloadProtectedFile(
  token: string,
  path: string,
  fallbackFilename: string,
): Promise<void> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const payload = (await parseJson(response)) as ApiErrorBody | null;
    throw new ApiClientError(
      response.status,
      payload?.error?.code ?? 'DOWNLOAD_ERROR',
      payload?.error?.message ?? 'Gagal mengunduh berkas.',
    );
  }
  const blob = await response.blob();
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = fallbackFilename;
  link.click();
  URL.revokeObjectURL(link.href);
}

export async function requestApplicationRevision(
  token: string,
  applicationId: string,
  reason: string,
): Promise<{ revisionId: string; status: string }> {
  return request<{ revisionId: string; status: string }>(
    `/applications/${applicationId}/revisions`,
    { method: 'POST', body: JSON.stringify({ reason }) },
    token,
  );
}

export async function fetchAssignedApplications(token: string): Promise<ApplicationListItem[]> {
  return request<ApplicationListItem[]>('/applications/assigned?limit=100', { method: 'GET' }, token);
}

export type LogbookStage = 'BAB_1' | 'BAB_2' | 'BAB_3' | 'BAB_4' | 'BAB_5' | 'SEMPRO' | 'SIDANG';

export interface BimbinganLogbookItem {
  readonly id: string;
  readonly allocationId: string;
  readonly studentId: string;
  readonly lecturerId: string;
  readonly bimbinganDate: string;
  readonly progressStage: LogbookStage;
  readonly topic: string;
  readonly notes: string | null;
  readonly status: 'SUBMITTED' | 'APPROVED' | 'REJECTED';
  readonly lecturerFeedback: string | null;
  readonly documentId: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface MyAllocationInfo {
  readonly id: string;
  readonly applicationId: string;
  readonly lecturerId: string;
  readonly lecturerCode: string;
  readonly lecturerName: string;
  readonly title: string;
  readonly slotNo: number;
  readonly approvedAt: string;
}

export async function fetchMyAllocation(token: string): Promise<MyAllocationInfo | null> {
  return request<MyAllocationInfo | null>('/bimbingan/my-allocation', { method: 'GET' }, token);
}

export async function fetchMyLogbooks(token: string): Promise<BimbinganLogbookItem[]> {
  return request<BimbinganLogbookItem[]>('/bimbingan/logbooks/me', { method: 'GET' }, token);
}

export async function createStudentLogbook(
  token: string,
  input: {
    readonly bimbinganDate: string;
    readonly progressStage: LogbookStage;
    readonly topic: string;
    readonly notes?: string | null;
    readonly documentId?: string | null;
  },
): Promise<BimbinganLogbookItem> {
  return request<BimbinganLogbookItem>(
    '/bimbingan/logbooks',
    { method: 'POST', body: JSON.stringify(input) },
    token,
  );
}

export async function attachLogbookDocument(
  token: string,
  logbookId: string,
  documentId: string,
): Promise<BimbinganLogbookItem> {
  return request<BimbinganLogbookItem>(
    `/bimbingan/logbooks/${logbookId}/document`,
    { method: 'POST', body: JSON.stringify({ documentId }) },
    token,
  );
}

export async function fetchAllocationLogbooks(
  token: string,
  allocationId: string,
): Promise<BimbinganLogbookItem[]> {
  return request<BimbinganLogbookItem[]>(
    `/bimbingan/allocations/${allocationId}/logbooks`,
    { method: 'GET' },
    token,
  );
}

export async function reviewLogbook(
  token: string,
  logbookId: string,
  input: {
    readonly status: 'APPROVED' | 'REJECTED' | 'SUBMITTED';
    readonly feedback?: string | null;
  },
): Promise<BimbinganLogbookItem> {
  return request<BimbinganLogbookItem>(
    `/bimbingan/logbooks/${logbookId}/review`,
    { method: 'PATCH', body: JSON.stringify(input) },
    token,
  );
}

export interface SemproSidangReadiness {
  readonly id: string;
  readonly allocationId: string;
  readonly studentId: string;
  readonly lecturerId: string;
  readonly semproStatus: 'PENDING' | 'READY' | 'NOT_READY';
  readonly semproNotes: string | null;
  readonly semproReviewedAt: string | null;
  readonly sidangStatus: 'PENDING' | 'READY' | 'NOT_READY';
  readonly sidangNotes: string | null;
  readonly sidangReviewedAt: string | null;
}

export async function fetchMyReadiness(token: string): Promise<SemproSidangReadiness | null> {
  return request<SemproSidangReadiness | null>('/sempro-sidang/me', { method: 'GET' }, token);
}

export async function requestSemproReadiness(
  token: string,
  allocationId: string,
  notes?: string | null,
): Promise<SemproSidangReadiness> {
  return request<SemproSidangReadiness>(
    '/sempro-sidang/sempro/request',
    { method: 'POST', body: JSON.stringify({ allocationId, notes: notes ?? null }) },
    token,
  );
}

export async function requestSidangReadiness(
  token: string,
  allocationId: string,
  notes?: string | null,
): Promise<SemproSidangReadiness> {
  return request<SemproSidangReadiness>(
    '/sempro-sidang/sidang/request',
    { method: 'POST', body: JSON.stringify({ allocationId, notes: notes ?? null }) },
    token,
  );
}

export async function fetchAllocationReadiness(
  token: string,
  allocationId: string,
): Promise<SemproSidangReadiness | null> {
  return request<SemproSidangReadiness | null>(
    `/sempro-sidang/allocations/${allocationId}`,
    { method: 'GET' },
    token,
  );
}

export async function reviewSemproReadiness(
  token: string,
  allocationId: string,
  decision: 'READY' | 'NOT_READY',
  notes?: string | null,
): Promise<SemproSidangReadiness> {
  return request<SemproSidangReadiness>(
    '/sempro-sidang/sempro/review',
    { method: 'POST', body: JSON.stringify({ allocationId, decision, notes: notes ?? null }) },
    token,
  );
}

export async function reviewSidangReadiness(
  token: string,
  allocationId: string,
  decision: 'READY' | 'NOT_READY',
  notes?: string | null,
): Promise<SemproSidangReadiness> {
  return request<SemproSidangReadiness>(
    '/sempro-sidang/sidang/review',
    { method: 'POST', body: JSON.stringify({ allocationId, decision, notes: notes ?? null }) },
    token,
  );
}

export interface NotificationItem {
  readonly id: string;
  readonly type: string;
  readonly title: string;
  readonly body: string;
  readonly linkPath: string | null;
  readonly isRead: boolean;
  readonly createdAt: string;
}

export async function fetchNotifications(token: string): Promise<NotificationItem[]> {
  return request<NotificationItem[]>('/notifications', { method: 'GET' }, token);
}

export async function fetchUnreadNotificationCount(token: string): Promise<number> {
  const result = await request<{ count: number }>(
    '/notifications/unread-count',
    { method: 'GET' },
    token,
  );
  return result.count;
}

export async function markNotificationRead(token: string, id: string): Promise<void> {
  await request<unknown>(`/notifications/${id}/read`, { method: 'POST' }, token);
}

export async function markAllNotificationsRead(token: string): Promise<void> {
  await request<unknown>('/notifications/read-all', { method: 'POST' }, token);
}
