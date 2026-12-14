import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { appRoutes } from '../src/app/routes';
import { AuthProvider } from '../src/features/auth/AuthContext';
import type { AuthUser } from '../src/types/auth';

type FetchMock = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

interface Account {
  readonly identifier: string;
  readonly password: string;
  readonly user: AuthUser;
  readonly token: string;
}

const STUDENT: AuthUser = {
  id: '11111111-1111-4111-8111-111111111111',
  identifier: '2210001',
  name: 'Mahasiswa Demo',
  role: 'STUDENT',
};

const KAPRODI: AuthUser = {
  id: '22222222-2222-4222-8222-222222222222',
  identifier: 'kaprodi',
  name: 'Kaprodi Demo',
  role: 'KAPRODI',
};

const LECTURER: AuthUser = {
  id: '33333333-3333-4333-8333-333333333333',
  identifier: 'dospem',
  name: 'Dosen Demo',
  role: 'LECTURER',
};

const STUDENT_TOKEN = 'token-mahasiswa';
const KAPRODI_TOKEN = 'token-kaprodi';
const LECTURER_TOKEN = 'token-dosen';

const ACCOUNTS: readonly Account[] = [
  {
    identifier: STUDENT.identifier,
    password: 'Mahasiswa#2026',
    user: STUDENT,
    token: STUDENT_TOKEN,
  },
  {
    identifier: KAPRODI.identifier,
    password: 'Kaprodi#2026',
    user: KAPRODI,
    token: KAPRODI_TOKEN,
  },
  {
    identifier: LECTURER.identifier,
    password: 'DemoDosen#2026',
    user: LECTURER,
    token: LECTURER_TOKEN,
  },
];

/** Respons tiruan minimal; cukup untuk kontrak JSON yang dipakai klien. */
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

    if (url.endsWith('/auth/login') && init?.method === 'POST') {
      const body = JSON.parse(String(init.body ?? '{}')) as {
        identifier?: string;
        password?: string;
      };
      const account = ACCOUNTS.find(
        (candidate) =>
          candidate.identifier === body.identifier && candidate.password === body.password,
      );

      if (account === undefined) {
        return jsonResponse(401, {
          error: { code: 'INVALID_CREDENTIALS', message: 'ID pengguna atau kata sandi salah.' },
        });
      }

      return jsonResponse(200, {
        data: { accessToken: account.token, expiresIn: 900, user: account.user },
      });
    }

    return jsonResponse(404, {
      error: { code: 'NOT_FOUND', message: 'Endpoint tidak ditemukan.' },
    });
  };
}

function renderApp(initialEntries: readonly string[]) {
  const router = createMemoryRouter(appRoutes, { initialEntries: [...initialEntries] });
  const view = render(
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>,
  );

  return { router, unmount: view.unmount };
}

async function loginAs(identifier: string, password: string): Promise<void> {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('ID Pengguna'), identifier);
  await user.type(screen.getByLabelText('Kata sandi'), password);
  await user.click(screen.getByRole('button', { name: 'Masuk' }));
}

function expectNoBrowserStorage(): void {
  expect(window.localStorage.length).toBe(0);
  expect(window.sessionStorage.length).toBe(0);
  expect(document.cookie).toBe('');
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(createFetchMock()));
});

describe('guard rute', () => {
  it('mengarahkan pengguna tanpa sesi ke login dan menjelaskan alasannya', async () => {
    renderApp(['/kaprodi']);

    expect(await screen.findByRole('heading', { name: 'Masuk ke Aksara' })).toBeTruthy();
    expect(screen.getByRole('status').textContent).toMatch(/silakan masuk terlebih dahulu/i);
    expectNoBrowserStorage();
  });

  it('meneruskan halaman utama ke login saat belum masuk', async () => {
    renderApp(['/']);

    expect(await screen.findByRole('heading', { name: 'Masuk ke Aksara' })).toBeTruthy();
  });
});

describe('login dua peran', () => {
  it('mahasiswa berhasil masuk dan melihat dashboard mahasiswa', async () => {
    const { router } = renderApp(['/login']);

    await loginAs(STUDENT.identifier, 'Mahasiswa#2026');

    expect(await screen.findByRole('heading', { name: 'Dashboard Mahasiswa' })).toBeTruthy();
    expect(screen.getByText(STUDENT.name)).toBeTruthy();
    expect(document.body.innerHTML).not.toContain(STUDENT_TOKEN);
    expect(router.state.location.pathname).toBe('/mahasiswa');
    expectNoBrowserStorage();
  });

  it('Kaprodi berhasil masuk dan melihat dashboard Kaprodi', async () => {
    const { router } = renderApp(['/login']);

    await loginAs(KAPRODI.identifier, 'Kaprodi#2026');

    expect(await screen.findByRole('heading', { name: 'Dashboard Kaprodi' })).toBeTruthy();
    expect(screen.getByText(/ketua program studi · kaprodi/i)).toBeTruthy();
    expect(router.state.location.pathname).toBe('/kaprodi');
    expectNoBrowserStorage();
  });

  it('Dosen Pembimbing berhasil masuk dan melihat dashboard Dosen', async () => {
    const { router } = renderApp(['/login']);

    await loginAs(LECTURER.identifier, 'DemoDosen#2026');

    expect(await screen.findByRole('heading', { name: 'Dashboard Dosen Pembimbing' })).toBeTruthy();
    expect(screen.getByText(/dosen pembimbing · dospem/i)).toBeTruthy();
    expect(router.state.location.pathname).toBe('/dosen');
    expectNoBrowserStorage();
  });

  it('menampilkan error generic dan tetap di halaman login saat password salah', async () => {
    renderApp(['/login']);

    await loginAs(STUDENT.identifier, 'PasswordSalah#1');

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('ID pengguna atau kata sandi salah.');
    expect(screen.getByRole('heading', { name: 'Masuk ke Aksara' })).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Masuk' }) as HTMLButtonElement).disabled).toBe(
      false,
    );
    expectNoBrowserStorage();
  });

  it('menampilkan status loading dan menonaktifkan tombol saat login diproses', async () => {
    let resolveLogin: (response: Response) => void = () => {};
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            resolveLogin = resolve;
          }),
      ),
    );

    renderApp(['/login']);

    const user = userEvent.setup();
    await user.type(screen.getByLabelText('ID Pengguna'), STUDENT.identifier);
    await user.type(screen.getByLabelText('Kata sandi'), 'Mahasiswa#2026');
    await user.click(screen.getByRole('button', { name: 'Masuk' }));

    const pending = await screen.findByRole('button', { name: 'Memproses…' });
    expect((pending as HTMLButtonElement).disabled).toBe(true);

    await act(async () => {
      resolveLogin(
        jsonResponse(200, {
          data: {
            accessToken: STUDENT_TOKEN,
            expiresIn: 900,
            user: STUDENT,
          },
        }),
      );
    });

    expect(await screen.findByRole('heading', { name: 'Dashboard Mahasiswa' })).toBeTruthy();
  });
});

describe('pemisahan peran', () => {
  it('mahasiswa tidak dapat membuka dashboard Kaprodi', async () => {
    const { router } = renderApp(['/login']);

    await loginAs(STUDENT.identifier, 'Mahasiswa#2026');
    await screen.findByRole('heading', { name: 'Dashboard Mahasiswa' });

    await router.navigate('/kaprodi');

    expect(await screen.findByRole('heading', { name: 'Dashboard Mahasiswa' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Dashboard Kaprodi' })).toBeNull();
    await waitFor(() => expect(router.state.location.pathname).toBe('/mahasiswa'));
  });

  it('Kaprodi tidak dapat membuka dashboard mahasiswa', async () => {
    const { router } = renderApp(['/login']);

    await loginAs(KAPRODI.identifier, 'Kaprodi#2026');
    await screen.findByRole('heading', { name: 'Dashboard Kaprodi' });

    await router.navigate('/mahasiswa');

    expect(await screen.findByRole('heading', { name: 'Dashboard Kaprodi' })).toBeTruthy();
    await waitFor(() => expect(router.state.location.pathname).toBe('/kaprodi'));
  });

  it('Dosen tidak dapat membuka dashboard Kaprodi atau mahasiswa', async () => {
    const { router } = renderApp(['/login']);

    await loginAs(LECTURER.identifier, 'DemoDosen#2026');
    await screen.findByRole('heading', { name: 'Dashboard Dosen Pembimbing' });

    await router.navigate('/kaprodi');
    await waitFor(() => expect(router.state.location.pathname).toBe('/dosen'));

    await router.navigate('/mahasiswa');
    await waitFor(() => expect(router.state.location.pathname).toBe('/dosen'));
  });
});

describe('logout dan refresh', () => {
  it('logout menghapus sesi dan guard kembali menolak halaman terproteksi', async () => {
    const { router } = renderApp(['/login']);

    await loginAs(STUDENT.identifier, 'Mahasiswa#2026');
    await screen.findByRole('heading', { name: 'Dashboard Mahasiswa' });

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Keluar' }));

    expect(await screen.findByRole('heading', { name: 'Masuk ke Aksara' })).toBeTruthy();
    expect(screen.queryByText(STUDENT.name)).toBeNull();

    await router.navigate('/mahasiswa');
    expect(await screen.findByRole('heading', { name: 'Masuk ke Aksara' })).toBeTruthy();
    expectNoBrowserStorage();
  });

  it('refresh (render ulang aplikasi) menghilangkan sesi dan meminta login ulang', async () => {
    const first = renderApp(['/login']);

    await loginAs(KAPRODI.identifier, 'Kaprodi#2026');
    await screen.findByRole('heading', { name: 'Dashboard Kaprodi' });

    first.unmount();

    renderApp(['/kaprodi']);

    expect(await screen.findByRole('heading', { name: 'Masuk ke Aksara' })).toBeTruthy();
    expect(screen.queryByText(KAPRODI.name)).toBeNull();
    expectNoBrowserStorage();
  });
});
