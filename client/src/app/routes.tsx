import { createBrowserRouter, Navigate, type RouteObject } from 'react-router-dom';

import { AppLayout } from '../components/AppLayout';
import { RequireAuth } from '../features/auth/RequireAuth';
import { RequireRole } from '../features/auth/RequireRole';
import { dashboardPathForRole } from '../features/auth/roles';
import { useAuth } from '../features/auth/AuthContext';
import { KaprodiDashboard } from '../pages/KaprodiDashboard';
import { LoginPage } from '../pages/LoginPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { StudentDashboard } from '../pages/StudentDashboard';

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
            children: [{ index: true, element: <StudentDashboard /> }],
          },
          {
            path: '/kaprodi',
            element: <RequireRole role="KAPRODI" />,
            children: [{ index: true, element: <KaprodiDashboard /> }],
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
