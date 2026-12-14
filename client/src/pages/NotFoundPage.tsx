import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <main className="auth">
      <section className="auth__card auth__panel" aria-labelledby="not-found-title">
        <p className="auth__eyebrow">404</p>
        <p className="auth__code" aria-hidden="true">
          404
        </p>
        <h1 id="not-found-title" className="auth__title">
          Halaman tidak ditemukan
        </h1>
        <p className="auth__intro">
          Alamat yang Anda buka tidak tersedia. Periksa kembali tautan atau kembali ke halaman
          utama.
        </p>
        <Link className="button button--primary" to="/">
          Kembali ke halaman utama
        </Link>
      </section>
    </main>
  );
}
