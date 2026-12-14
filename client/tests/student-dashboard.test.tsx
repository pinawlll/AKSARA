import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { appRoutes } from '../src/app/routes';
import { AuthProvider } from '../src/features/auth/AuthContext';
import type { AuthUser } from '../src/types/auth';

type FetchMock = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

const STUDENT: AuthUser = {
  id: '11111111-1111-4111-8111-111111111111',
  identifier: '2210101',
  name: 'Mahasiswa Demo',
  role: 'STUDENT',
};
const TOKEN = 'token-mahasiswa-dashboard';
const FULL_LECTURER = {
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  lecturerCode: 'DSN-A',
  name: 'Dosen A',
  capacity: 5,
  allocated: 5,
  remaining: 0,
};
const AVAILABLE_LECTURER = {
  id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  lecturerCode: 'DSN-B',
  name: 'Dosen B',
  capacity: 3,
  allocated: 2,
  remaining: 1,
};
const LECTURERS = [FULL_LECTURER, AVAILABLE_LECTURER];

interface StudentApplication {
  readonly id: string;
  readonly studentId: string;
  readonly studentIdentifier: string;
  readonly studentName: string;
  readonly lecturerId: string;
  readonly lecturerCode: string;
  readonly lecturerName: string;
  readonly title: string;
  readonly proposalSummary: string;
  readonly status: 'PENDING' | 'APPROVED' | 'REJECTED';
  readonly rejectionReason: string | null;
  readonly rejectedAt: string | null;
  readonly createdAt: string;
}

let applications: StudentApplication[];
let postedPayloads: Array<Record<string, unknown>>;
let rejectSubmission = false;

function jsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as unknown as Response;
}

function createFetchMock(): FetchMock {
  return async (input, init) => {
    const url = String(input);
    const method = init?.method ?? 'GET';

    if (url.endsWith('/auth/login') && method === 'POST') {
      return jsonResponse(200, {
        data: { accessToken: TOKEN, expiresIn: 900, user: STUDENT },
      });
    }
    if (url.endsWith('/lecturers') && method === 'GET') {
      return jsonResponse(200, { data: LECTURERS });
    }
    if (url.includes('/applications/me') && method === 'GET') {
      return jsonResponse(200, {
        data: applications,
        meta: { page: 1, limit: 100, total: applications.length, totalPages: 1 },
      });
    }
    if (url.endsWith('/applications') && method === 'POST') {
      const payload = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      postedPayloads.push(payload);
      if (rejectSubmission) {
        return jsonResponse(409, {
          error: {
            code: 'ACTIVE_APPLICATION_EXISTS',
            message: 'Anda masih memiliki pengajuan aktif.',
          },
        });
      }
      const lecturer = LECTURERS.find((item) => item.id === payload.lecturerId);
      if (!lecturer) {
        return jsonResponse(404, {
          error: { code: 'NOT_FOUND', message: 'Dosen tidak ditemukan.' },
        });
      }
      const created: StudentApplication = {
        id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
        studentId: STUDENT.id,
        studentIdentifier: STUDENT.identifier,
        studentName: STUDENT.name,
        lecturerId: lecturer.id,
        lecturerCode: lecturer.lecturerCode,
        lecturerName: lecturer.name,
        title: String(payload.title),
        proposalSummary: String(payload.proposalSummary),
        status: 'PENDING',
        rejectionReason: null,
        rejectedAt: null,
        createdAt: new Date(0).toISOString(),
      };
      applications = [created, ...applications];
      return jsonResponse(201, { data: created });
    }

    return jsonResponse(404, {
      error: { code: 'NOT_FOUND', message: 'Endpoint tidak ditemukan.' },
    });
  };
}

function renderApp() {
  const router = createMemoryRouter(appRoutes, { initialEntries: ['/login'] });
  const view = render(
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>,
  );
  return { router, unmount: view.unmount };
}

async function loginAsStudent(): Promise<void> {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('ID Pengguna'), STUDENT.identifier);
  await user.type(screen.getByLabelText('Kata sandi'), 'Mahasiswa#2026');
  await user.click(screen.getByRole('button', { name: 'Masuk' }));
}

beforeEach(() => {
  applications = [
    {
      id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
      studentId: STUDENT.id,
      studentIdentifier: STUDENT.identifier,
      studentName: STUDENT.name,
      lecturerId: AVAILABLE_LECTURER.id,
      lecturerCode: AVAILABLE_LECTURER.lecturerCode,
      lecturerName: AVAILABLE_LECTURER.name,
      title: 'Proposal Awal Mahasiswa',
      proposalSummary: 'Ringkasan awal untuk data riwayat dari server.',
      status: 'PENDING',
      rejectionReason: null,
      rejectedAt: null,
      createdAt: new Date(0).toISOString(),
    },
  ];
  postedPayloads = [];
  rejectSubmission = false;
  vi.stubGlobal('fetch', vi.fn(createFetchMock()));
});

describe('dashboard mahasiswa', () => {
  it('loads real lecturer quotas and the student application history', async () => {
    renderApp();
    await loginAsStudent();

    expect(await screen.findByRole('heading', { name: 'Dashboard Mahasiswa' })).toBeTruthy();
    expect(await screen.findByText('Dosen A')).toBeTruthy();
    expect(screen.getAllByText('Dosen B')).toHaveLength(2);
    expect(screen.getByText('Proposal Awal Mahasiswa')).toBeTruthy();
    expect(screen.getByText('Menunggu')).toBeTruthy();
  });

  it('shows Disetujui when the server history reports a committed allocation', async () => {
    applications = [{ ...applications[0]!, status: 'APPROVED' }];
    renderApp();
    await loginAsStudent();
    expect(await screen.findByText('Proposal Awal Mahasiswa')).toBeTruthy();
    expect(await screen.findByText('Disetujui')).toBeTruthy();
  });

  it('shows Ditolak when the server history reports a rejected application', async () => {
    applications = [{ ...applications[0]!, status: 'REJECTED', rejectionReason: 'Tidak sesuai.' }];
    renderApp();
    await loginAsStudent();
    expect(await screen.findByText('Proposal Awal Mahasiswa')).toBeTruthy();
    expect(await screen.findByText('Ditolak')).toBeTruthy();
  });

  it('warns about a full lecturer and submits a valid application to the API', async () => {
    renderApp();
    await loginAsStudent();

    expect(await screen.findByText(/kuota dosen .* penuh/i)).toBeTruthy();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Judul Tugas Akhir'), 'Judul proposal baru mahasiswa');
    await user.type(
      screen.getByLabelText('Ringkasan Proposal'),
      'Ringkasan proposal baru yang cukup panjang untuk memenuhi validasi backend.',
    );
    await user.click(screen.getByRole('button', { name: 'Kirim Pengajuan' }));

    expect((await screen.findByText(/pengajuan berhasil dikirim/i)).textContent).toMatch(
      /status menunggu/i,
    );
    expect(postedPayloads).toHaveLength(1);
    expect(postedPayloads[0]).toMatchObject({
      title: 'Judul proposal baru mahasiswa',
      proposalSummary:
        'Ringkasan proposal baru yang cukup panjang untuk memenuhi validasi backend.',
      lecturerId: FULL_LECTURER.id,
    });
    expect(await screen.findByText('Judul proposal baru mahasiswa')).toBeTruthy();
  });

  it('validates the form locally and displays API conflicts', async () => {
    renderApp();
    await loginAsStudent();
    expect(await screen.findByRole('heading', { name: 'Dashboard Mahasiswa' })).toBeTruthy();

    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Judul Tugas Akhir'), 'abc');
    await user.type(screen.getByLabelText('Ringkasan Proposal'), 'short');
    await user.click(screen.getByRole('button', { name: 'Kirim Pengajuan' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/judul .* minimal 5/i);
    expect(postedPayloads).toHaveLength(0);

    rejectSubmission = true;
    await user.clear(screen.getByLabelText('Judul Tugas Akhir'));
    await user.type(screen.getByLabelText('Judul Tugas Akhir'), 'Judul yang sudah aktif');
    await user.clear(screen.getByLabelText('Ringkasan Proposal'));
    await user.type(
      screen.getByLabelText('Ringkasan Proposal'),
      'Ringkasan proposal yang memenuhi semua batas karakter.',
    );
    await user.click(screen.getByRole('button', { name: 'Kirim Pengajuan' }));
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Anda masih memiliki pengajuan aktif.',
    );
  });
});
