import { Navigate, Outlet } from 'react-router-dom';

import type { UserRole } from '../../types/auth';
import { useAuth } from './AuthContext';
import { dashboardPathForRole } from './roles';

/**
 * Guard rute berbasis peran. Pengguna dengan peran lain diarahkan ke dashboard
 * miliknya sendiri, sehingga tidak ada halaman peran lain yang bisa dibuka.
 */
export function RequireRole({ role }: { readonly role: UserRole }) {
  const { user } = useAuth();

  if (user === null) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== role) {
    return <Navigate to={dashboardPathForRole(user.role)} replace />;
  }

  return <Outlet />;
}
