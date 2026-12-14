import { createBrowserRouter, Navigate, type RouteObject } from 'react-router-dom';

import { AppLayout } from '../components/AppLayout';
import { RequireAuth } from '../features/auth/RequireAuth';
import { RequireRole } from '../features/auth/RequireRole';
import { dashboardPathForRole } from '../features/auth/roles';
import { useAuth } from '../features/auth/AuthContext';
import { KaprodiDashboard } from '../pages/KaprodiDashboard';
import { KaprodiPengajuan } from '../pages/KaprodiPengajuan';
import { KaprodiMahasiswa } from '../pages/KaprodiMahasiswa';
import { KaprodiDosen } from '../pages/KaprodiDosen';
import { KaprodiAlokasi } from '../pages/KaprodiAlokasi';
import { KaprodiLaporan } from '../pages/KaprodiLaporan';
import { DosenBimbingan } from '../pages/DosenBimbingan';
import { DosenDashboard } from '../pages/DosenDashboard';
import { DosenProposal } from '../pages/DosenProposal';
import { LoginPage } from '../pages/LoginPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { NotificationsPage } from '../pages/NotificationsPage';
import { StudentBimbingan } from '../pages/StudentBimbingan';
import { StudentDashboard } from '../pages/StudentDashboard';
import { StudentProposal } from '../pages/StudentProposal';

/** Halaman `/` meneruskan ke dashboard peran atau login. */
function HomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={user === null ? '/login' : dashboardPathForRole(user.role)} replace />;
}

/**
 * Definisi rute dipisah dari `createBrowserRouter` agar dapat diuji dengan
 * memory router di jsdom.
 */
export const appRoutes: RouteObject[] = [
  { path: '/', element: <HomeRedirect /> },
  { path: '/login', element: <LoginPage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppLayout />,
        children: [
          {
            path: '/mahasiswa',
            element: <RequireRole role="STUDENT" />,
            children: [
              { index: true, element: <StudentDashboard /> },
              { path: 'proposal', element: <StudentProposal /> },
              { path: 'bimbingan', element: <StudentBimbingan /> },
              { path: 'notifikasi', element: <NotificationsPage /> },
            ],
          },
          {
            path: '/dosen',
            element: <RequireRole role="LECTURER" />,
            children: [
              { index: true, element: <DosenDashboard /> },
              { path: 'proposal', element: <DosenProposal /> },
              { path: 'bimbingan', element: <DosenBimbingan /> },
              { path: 'notifikasi', element: <NotificationsPage /> },
            ],
          },
          {
            path: '/kaprodi',
            element: <RequireRole role="KAPRODI" />,
            children: [
              { index: true, element: <KaprodiDashboard /> },
              { path: 'pengajuan', element: <KaprodiPengajuan /> },
              { path: 'mahasiswa', element: <KaprodiMahasiswa /> },
              { path: 'dosen', element: <KaprodiDosen /> },
              { path: 'alokasi', element: <KaprodiAlokasi /> },
              { path: 'laporan', element: <KaprodiLaporan /> },
            ],
          },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
];

export function createAppRouter() {
  return createBrowserRouter(appRoutes);
}
