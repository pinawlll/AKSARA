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
      <section className="auth__panel" aria-labelledby="login-title">
        <p className="auth__eyebrow">{APP_TAGLINE}</p>
        <h1 id="login-title" className="auth__title">
          Masuk ke {APP_NAME}
        </h1>
        <p className="auth__intro">
          Gunakan identifier dan password yang diberikan program studi untuk mengelola pengajuan
          Tugas Akhir.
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
              Identifier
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
              Contoh: NIM mahasiswa atau username Kaprodi.
            </p>
          </div>

          <div className="form__field">
            <label className="form__label" htmlFor="password">
              Password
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
            className="button button--primary"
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
    </main>
  );
}
