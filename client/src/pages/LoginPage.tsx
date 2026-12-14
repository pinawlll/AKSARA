import { useState, type FormEvent } from 'react';
import { Navigate, useLocation } from 'react-router-dom';

import { APP_NAME, APP_TAGLINE } from '../config/branding';
import { useAuth } from '../features/auth/AuthContext';
import { dashboardPathForRole } from '../features/auth/roles';
import { ApiClientError } from '../services/api';

interface LoginLocationState {
  readonly from?: string;
}

/**
 * Halaman login dua peran. Pesan error berasal dari API (generik untuk
 * kredensial salah) dan tidak pernah menampilkan detail internal.
 */
export function LoginPage() {
  const { isAuthenticated, user, login } = useAuth();
  const location = useLocation();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const from = (location.state as LoginLocationState | null)?.from;

  if (isAuthenticated && user !== null) {
    return <Navigate to={dashboardPathForRole(user.role)} replace />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      await login(identifier.trim(), password);
    } catch (caught) {
      setError(
        caught instanceof ApiClientError
          ? caught.message
          : 'Terjadi kesalahan tak terduga. Silakan coba lagi.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="auth">
      <div className="auth__shell">
        <aside className="auth__card auth__aside">
          <div className="auth__aside-content">
            <div className="auth__brand">
              <span className="auth__logo" aria-hidden="true">
                A
              </span>
              <span className="auth__brand-name">{APP_NAME}</span>
            </div>
            <p className="auth__aside-title">Satu ruang untuk kuota dan bimbingan tugas akhir.</p>
            <p className="auth__aside-copy">
              Ajukan dosen pembimbing, pantau sisa kuota, dan kelola bimbingan dalam alur yang
              terstruktur.
            </p>
            <ul className="auth__points">
              <li>Kuota pembimbing terlihat jelas sebelum mengajukan.</li>
              <li>Keputusan Kaprodi tercatat dan mudah ditinjau ulang.</li>
              <li>Status pengajuan & bimbingan terbaca di setiap tahap.</li>
            </ul>
          </div>
          <figure className="auth__figure" aria-hidden="true">
            <svg viewBox="0 0 340 190" focusable="false">
              <rect
                x="2"
                y="2"
                width="336"
                height="186"
                rx="12"
                fill="#fff9ee"
                stroke="#1b2748"
                strokeWidth="2.2"
              />
              {/* Aksen grid halus */}
              <line x1="20" y1="38" x2="320" y2="38" stroke="#fdeec5" strokeWidth="1.5" />
              <line x1="20" y1="154" x2="320" y2="154" stroke="#fdeec5" strokeWidth="1.5" />
              {/* Dokumen / proposal tugas akhir */}
              <rect
                x="34"
                y="34"
                width="108"
                height="122"
                rx="8"
                fill="#ffffff"
                stroke="#1b2748"
                strokeWidth="2.2"
              />
              <rect
                x="48"
                y="48"
                width="54"
                height="10"
                rx="3"
                fill="#e9b44c"
                stroke="#1b2748"
                strokeWidth="1.6"
              />
              <line x1="48" y1="72" x2="128" y2="72" stroke="#1b2748" strokeWidth="2.2" />
              <line x1="48" y1="86" x2="118" y2="86" stroke="#1b2748" strokeWidth="2" />
              <line x1="48" y1="100" x2="124" y2="100" stroke="#1b2748" strokeWidth="2" />
              <line x1="48" y1="114" x2="102" y2="114" stroke="#1b2748" strokeWidth="2" />
              {/* Lencana validasi / stempel */}
              <circle cx="116" cy="134" r="12" fill="#e9b44c" stroke="#1b2748" strokeWidth="2" />
              <path
                d="M111 134l3.5 3.5 6.5-7"
                fill="none"
                stroke="#1b2748"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Tumpukan buku akademik */}
              <rect
                x="166"
                y="132"
                width="136"
                height="22"
                rx="5"
                fill="#e9b44c"
                stroke="#1b2748"
                strokeWidth="2.2"
              />
              <rect
                x="176"
                y="110"
                width="126"
                height="22"
                rx="5"
                fill="#ffffff"
                stroke="#1b2748"
                strokeWidth="2.2"
              />
              <rect
                x="188"
                y="88"
                width="114"
                height="22"
                rx="5"
                fill="#fdeec5"
                stroke="#1b2748"
                strokeWidth="2.2"
              />
              {/* Toga akademik */}
              <path
                d="M202 52 246 34 290 52 246 70Z"
                fill="#1b2748"
                stroke="#1b2748"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <rect x="228" y="60" width="36" height="14" rx="3" fill="#1b2748" />
              <line x1="278" y1="56" x2="278" y2="76" stroke="#1b2748" strokeWidth="2.2" />
              <circle cx="278" cy="80" r="5" fill="#e9b44c" stroke="#1b2748" strokeWidth="1.8" />
            </svg>
          </figure>
        </aside>

        <section className="auth__card auth__panel" aria-labelledby="login-title">
          <p className="auth__eyebrow">{APP_TAGLINE}</p>
          <h1 id="login-title" className="auth__title">
            Masuk ke {APP_NAME}
          </h1>
          <p className="auth__intro">
            Gunakan ID pengguna dan kata sandi yang diberikan program studi untuk mengelola
            pengajuan Tugas Akhir.
          </p>

          {from !== undefined ? (
            <p className="notice" role="status">
              Silakan masuk terlebih dahulu untuk membuka halaman yang Anda tuju.
            </p>
          ) : null}

          {error !== null ? (
            <p className="form-error" role="alert">
              {error}
            </p>
          ) : null}

          <form className="form" onSubmit={handleSubmit} noValidate>
            <div className="form__field">
              <label className="form__label" htmlFor="identifier">
                ID Pengguna
              </label>
              <input
                className="form__input"
                id="identifier"
                name="identifier"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                disabled={isSubmitting}
                aria-describedby="identifier-hint"
              />
              <p className="form__hint" id="identifier-hint">
                Contoh: NIM mahasiswa, nama pengguna Dosen, atau Kaprodi.
              </p>
            </div>

            <div className="form__field">
              <label className="form__label" htmlFor="password">
                Kata sandi
              </label>
              <input
                className="form__input"
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={isSubmitting}
              />
            </div>

            <button
              className="button button--primary button--block"
              type="submit"
              disabled={isSubmitting}
              aria-busy={isSubmitting}
            >
              {isSubmitting ? 'Memproses…' : 'Masuk'}
            </button>
          </form>

          <p className="auth__note">
            Sesi hanya tersimpan di memori browser. Menyegarkan halaman berarti Anda harus masuk
            kembali.
          </p>
        </section>
      </div>
    </main>
  );
}
