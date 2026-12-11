import { Link, Outlet, useNavigate } from 'react-router-dom';

import { APP_NAME, APP_TAGLINE } from '../config/branding';
import { useAuth } from '../features/auth/AuthContext';
import { dashboardPathForRole, roleLabel } from '../features/auth/roles';

/**
 * Kerangka halaman terautentikasi: identitas pengguna, navigasi ke dashboard
 * miliknya, dan tombol keluar yang menghapus sesi dari memori.
 */
export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout(): void {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header__brand">
          <Link
            className="app-header__home"
            to={user === null ? '/login' : dashboardPathForRole(user.role)}
          >
            {APP_NAME}
          </Link>
          <span className="app-header__tagline">{APP_TAGLINE}</span>
        </div>

        {user !== null ? (
          <div className="app-header__user">
            <span className="app-header__identity">
              <strong>{user.name}</strong>
              <span className="app-header__meta">
                {roleLabel(user.role)} · {user.identifier}
              </span>
            </span>
            <button className="button button--ghost" type="button" onClick={handleLogout}>
              Keluar
            </button>
          </div>
        ) : null}
      </header>

      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
