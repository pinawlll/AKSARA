import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  BookOpen,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Users,
  WalletCards,
} from 'lucide-react';

import { APP_NAME } from '../config/branding';
import { useAuth } from '../features/auth/AuthContext';
import { dashboardPathForRole, roleLabel } from '../features/auth/roles';
import { ToastContainer } from './Toast';
import { cx } from './utils';

interface KaprodiNavItem {
  readonly to: string;
  readonly label: string;
  readonly icon: typeof LayoutDashboard;
}

const KAPRODI_NAV: readonly KaprodiNavItem[] = [
  { to: '/kaprodi', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/kaprodi/pengajuan', label: 'Pengajuan', icon: FileText },
  { to: '/kaprodi/mahasiswa', label: 'Mahasiswa', icon: GraduationCap },
  { to: '/kaprodi/dosen', label: 'Dosen', icon: Users },
  { to: '/kaprodi/alokasi', label: 'Alokasi & Kuota', icon: WalletCards },
  { to: '/kaprodi/laporan', label: 'Laporan', icon: BarChart3 },
];

const STUDENT_NAV: readonly KaprodiNavItem[] = [
  { to: '/mahasiswa', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/mahasiswa/proposal', label: 'Proposal & Revisi', icon: FileText },
  { to: '/mahasiswa/bimbingan', label: 'Bimbingan & Progres', icon: BookOpen },
  { to: '/mahasiswa/notifikasi', label: 'Notifikasi', icon: Bell },
];

const LECTURER_NAV: readonly KaprodiNavItem[] = [
  { to: '/dosen', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/dosen/proposal', label: 'Proposal & Revisi', icon: FileText },
  { to: '/dosen/bimbingan', label: 'Bimbingan & Progres', icon: BookOpen },
  { to: '/dosen/notifikasi', label: 'Notifikasi', icon: Bell },
];

/** Navigasi tengah header — adaptif sesuai peran pengguna. */
function RoleNav({
  items,
  homePath,
  label,
}: {
  readonly items: readonly KaprodiNavItem[];
  readonly homePath: string;
  readonly label: string;
}) {
  return (
    <nav className="app-nav" aria-label={label}>
      <ul className="app-nav__list">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.to === homePath}
                className={({ isActive }) =>
                  cx('app-nav__link', isActive && 'app-nav__link--active')
                }
              >
                <Icon aria-hidden="true" size={16} />
                <span>{item.label}</span>
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

/**
 * Kerangka halaman terautentikasi: logo kiri, menu di tengah, profil dan
 * tombol keluar kanan. Header sticky; mengecil halus saat scroll.
 */
export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const navConfig =
    user?.role === 'KAPRODI'
      ? { items: KAPRODI_NAV, homePath: '/kaprodi', label: 'Navigasi Kaprodi' }
      : user?.role === 'LECTURER'
        ? { items: LECTURER_NAV, homePath: '/dosen', label: 'Navigasi Dosen' }
        : user?.role === 'STUDENT'
          ? { items: STUDENT_NAV, homePath: '/mahasiswa', label: 'Navigasi Mahasiswa' }
          : null;

  function handleLogout(): void {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header__brand">
          <NavLink
            className="app-header__home"
            to={user === null ? '/login' : dashboardPathForRole(user.role)}
            aria-label={`${APP_NAME} — beranda`}
          >
            <span className="app-header__logo" aria-hidden="true">
              {APP_NAME[0]}
            </span>
            <span className="app-header__wordmark">{APP_NAME}</span>
          </NavLink>
        </div>

        <div className="app-header__center">
          {navConfig !== null ? (
            <RoleNav
              items={navConfig.items}
              homePath={navConfig.homePath}
              label={navConfig.label}
            />
          ) : null}
        </div>

        <div className="app-header__end">
          {user !== null ? (
            <>
              <span className="app-header__identity">
                <span className="app-header__avatar" aria-hidden="true">
                  {initialsOf(user.name)}
                </span>
                <span className="app-header__identity-text">
                  <strong>{user.name}</strong>
                  <span className="app-header__meta">
                    {roleLabel(user.role)} · {user.identifier}
                  </span>
                </span>
              </span>
              <button className="button button--ghost" type="button" onClick={handleLogout}>
                <LogOut aria-hidden="true" size={16} />
                <span>Keluar</span>
              </button>
            </>
          ) : null}
        </div>
      </header>

      <main className="app-main">
        <Outlet />
      </main>
      <ToastContainer />
    </div>
  );
}
