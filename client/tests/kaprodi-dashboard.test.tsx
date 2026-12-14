import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { appRoutes } from '../src/app/routes';
import { AuthProvider } from '../src/features/auth/AuthContext';
import type { AuthUser } from '../src/types/auth';

const KAPRODI: AuthUser = {
  id: '22222222-2222-4222-8222-222222222222',
  identifier: 'kaprodi',
  name: 'Kaprodi Demo',
  role: 'KAPRODI',
};
const TOKEN = 'token-kaprodi-dashboard';
const LECTURER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

type Lecturer = {
  id: string;
  lecturerCode: string;
  name: string;
  capacity: number;
  allocated: number;
  remaining: number;
};
let lecturers: Lecturer[];
let pendingApplications: Array<{
  id: string;
  title: string;
  status: 'PENDING';
  lecturerName: string;
  studentName: string;
  studentIdentifier: string;
}>;
let allocations: Array<{
  id: string;
  applicationId: string;
  title: string;
  studentName: string;
  lecturerName: string;
  slotNo: number;
}>;
let requests: Array<{ url: string; method: string; body?: Record<string, unknown> }>;
let conflictQuota = false;
let conflictApproval = false;

function response(status: number, body: unknown): Response {
  return { ok: status >= 200 && status < 300, status, json: async () => body } as Response;
}

function mockFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = String(input);
  const method = init?.method ?? 'GET';
  const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : undefined;
  requests.push(body === undefined ? { url, method } : { url, method, body });
  if (url.endsWith('/auth/login'))
    return Promise.resolve(
      response(200, { data: { accessToken: TOKEN, expiresIn: 900, user: KAPRODI } }),
    );
  if (url.endsWith('/lecturers') && method === 'GET')
    return Promise.resolve(response(200, { data: lecturers }));
  if (url.includes('/applications/') && method === 'POST') {
    if (conflictApproval)
      return Promise.resolve(
        response(409, { error: { code: 'QUOTA_FULL', message: 'Kuota dosen sudah penuh.' } }),
      );
    const applicationId = url.split('/').at(-2) ?? '';
    const selected = pendingApplications.find((item) => item.id === applicationId);
    pendingApplications = pendingApplications.filter((item) => item.id !== applicationId);
    if (url.endsWith('/approve') && selected) {
      allocations = [
        {
          id: 'allocation-1',
          applicationId,
          title: selected.title,
          studentName: selected.studentName,
          lecturerName: selected.lecturerName,
          slotNo: 5,
        },
        ...allocations,
      ];
      lecturers = lecturers.map((item) =>
        item.id === LECTURER_ID
          ? { ...item, allocated: item.allocated + 1, remaining: item.remaining - 1 }
          : item,
      );
    }
    return Promise.resolve(
      response(200, {
        data: { id: applicationId, status: url.endsWith('/approve') ? 'APPROVED' : 'REJECTED' },
      }),
    );
  }
  if (url.includes('/applications?') && method === 'GET')
    return Promise.resolve(
      response(200, {
        data: pendingApplications,
        meta: { total: pendingApplications.length, page: 1, limit: 100, totalPages: 1 },
      }),
    );
  if (url.includes('/allocations') && method === 'GET')
    return Promise.resolve(
      response(200, {
        data: allocations,
        meta: { total: allocations.length, page: 1, limit: 100, totalPages: 1 },
      }),
    );
  if (url.endsWith('/lecturers') && method === 'POST') {
    const created: Lecturer = {
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      lecturerCode: String(body?.lecturerCode),
      name: String(body?.name),
      capacity: Number(body?.capacity),
      allocated: 0,
      remaining: Number(body?.capacity),
    };
    lecturers = [...lecturers, created];
    return Promise.resolve(response(201, { data: created }));
  }
  if (url.includes('/quota') && method === 'PUT') {
    if (conflictQuota)
      return Promise.resolve(
        response(409, {
          error: {
            code: 'QUOTA_BELOW_ALLOCATED',
            message: 'Kapasitas tidak boleh lebih kecil dari jumlah mahasiswa teralokasi.',
          },
        }),
      );
    const capacity = Number(body?.capacity);
    lecturers = lecturers.map((item) =>
      item.id === LECTURER_ID ? { ...item, capacity, remaining: capacity - item.allocated } : item,
    );
    return Promise.resolve(
      response(200, { data: lecturers.find((item) => item.id === LECTURER_ID) }),
    );
  }
  if (url.includes('/lecturers/') && method === 'PATCH') {
    lecturers = lecturers.map((item) =>
      item.id === LECTURER_ID ? { ...item, name: String(body?.name ?? item.name) } : item,
    );
    return Promise.resolve(
      response(200, { data: lecturers.find((item) => item.id === LECTURER_ID) }),
    );
  }
  return Promise.resolve(
    response(404, { error: { code: 'NOT_FOUND', message: 'Endpoint tidak ditemukan.' } }),
  );
}

async function loginKaprodi(): Promise<void> {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('ID Pengguna'), 'kaprodi');
  await user.type(screen.getByLabelText('Kata sandi'), 'Kaprodi#2026');
  await user.click(screen.getByRole('button', { name: 'Masuk' }));
  await screen.findByRole('heading', { name: 'Dashboard Kaprodi' });
}

beforeEach(() => {
  lecturers = [
    {
      id: LECTURER_ID,
      lecturerCode: 'DSN-A',
      name: 'Dosen A',
      capacity: 5,
      allocated: 4,
      remaining: 1,
    },
  ];
  requests = [];
  pendingApplications = [
    {
      id: 'app-1',
      title: 'Proposal Mahasiswa',
      status: 'PENDING',
      lecturerName: 'Dosen A',
      studentName: 'Mahasiswa A',
      studentIdentifier: '2210101',
    },
  ];
  allocations = [];
  conflictQuota = false;
  conflictApproval = false;
  vi.stubGlobal(
    'confirm',
    vi.fn(() => true),
  );
  vi.stubGlobal('fetch', vi.fn(mockFetch));
});

describe('dashboard Kaprodi dan pengelolaan dosen', () => {
  it('loads summary and lecturer quota from API, creates lecturers and refreshes the list', async () => {
    render(
      <AuthProvider>
        <RouterProvider router={createMemoryRouter(appRoutes, { initialEntries: ['/login'] })} />
      </AuthProvider>,
    );
    await loginKaprodi();
    expect(await screen.findByText('Proposal Mahasiswa')).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Pengajuan menunggu/ })).toBeTruthy();

    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Kode Dosen'), 'DSN-B');
    await user.type(screen.getByLabelText('Nama Dosen'), 'Dosen B');
    await user.type(screen.getByLabelText('Kapasitas Awal'), '3');
    await user.click(screen.getByRole('button', { name: 'Tambah Dosen' }));
    expect(await screen.findByText(/Dosen B/)).toBeTruthy();
    expect(
      requests.some((request) => request.method === 'POST' && request.url.endsWith('/lecturers')),
    ).toBe(true);
  });

  it('edits lecturer details, updates capacity, and reports quota conflicts', async () => {
    conflictQuota = true;
    render(
      <AuthProvider>
        <RouterProvider router={createMemoryRouter(appRoutes, { initialEntries: ['/login'] })} />
      </AuthProvider>,
    );
    await loginKaprodi();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Edit Dosen A' }));
    const nameInput = screen.getAllByLabelText('Nama Dosen').at(-1)!;
    await user.clear(nameInput);
    await user.type(nameInput, 'Dosen Alpha');
    await user.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
    expect(await screen.findByText(/Dosen Alpha/)).toBeTruthy();

    await user.clear(screen.getByLabelText('Kapasitas DSN-A'));
    await user.type(screen.getByLabelText('Kapasitas DSN-A'), '3');
    await user.click(screen.getByRole('button', { name: 'Simpan Kuota DSN-A' }));
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Kapasitas tidak boleh lebih kecil',
    );
    expect(
      requests.some((request) => request.method === 'PUT' && request.url.includes('/quota')),
    ).toBe(true);
  });

  it('confirms approval, refetches after QUOTA_FULL, then shows the committed allocation', async () => {
    conflictApproval = true;
    render(
      <AuthProvider>
        <RouterProvider router={createMemoryRouter(appRoutes, { initialEntries: ['/login'] })} />
      </AuthProvider>,
    );
    await loginKaprodi();
    const user = userEvent.setup();
    expect(await screen.findByText('Proposal Mahasiswa')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Setujui/ }));
    expect((await screen.findByRole('alert')).textContent).toContain('Kuota dosen sudah penuh');
    expect(globalThis.confirm as ReturnType<typeof vi.fn>).toHaveBeenCalled();
    expect(
      requests.filter((item) => item.url.includes('/applications?status=PENDING')).length,
    ).toBeGreaterThan(1);

    conflictApproval = false;
    await user.click(screen.getByRole('button', { name: /Setujui/ }));
    expect(await screen.findByText('Mahasiswa A')).toBeTruthy();
    expect(screen.getByText(/Slot 5/)).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: /Pengajuan menunggu/ }).closest('article')?.textContent,
    ).toContain('Tidak ada');
  });

  it('requires a reason and confirmation before rejecting a pending application', async () => {
    render(
      <AuthProvider>
        <RouterProvider router={createMemoryRouter(appRoutes, { initialEntries: ['/login'] })} />
      </AuthProvider>,
    );
    await loginKaprodi();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: /Tolak/ }));
    await user.type(
      screen.getByLabelText('Alasan penolakan Proposal Mahasiswa'),
      'Topik perlu diperjelas.',
    );
    await user.click(screen.getByRole('button', { name: 'Konfirmasi Penolakan' }));
    expect(await screen.findByText(/Pengajuan berhasil ditolak/)).toBeTruthy();
    expect(requests.some((item) => item.method === 'POST' && item.url.endsWith('/reject'))).toBe(
      true,
    );
    expect(
      requests.find((item) => item.method === 'POST' && item.url.endsWith('/reject'))?.body,
    ).toEqual({ reason: 'Topik perlu diperjelas.' });
    expect(globalThis.confirm).toHaveBeenCalled();
  });
});
