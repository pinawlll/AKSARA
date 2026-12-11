import { Navigate, Outlet, useLocation } from 'react-router-dom';

import { useAuth } from './AuthContext';

interface LoginRedirectState {
  readonly from?: string;
}

/**
 * Guard rute: hanya pengguna terautentikasi yang boleh merender halaman anak.
 * Tanpa sesi, pengguna diarahkan ke login dan diberi tahu halaman asalnya.
 */
export function RequireAuth() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    const state: LoginRedirectState = { from: location.pathname };
    return <Navigate to="/login" replace state={state} />;
  }

  return <Outlet />;
}
