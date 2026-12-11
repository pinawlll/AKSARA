import { APP_NAME, APP_TAGLINE } from './config/branding';
import './styles/global.css';

/**
 * Kerangka awal aplikasi (T04). Halaman login, dashboard mahasiswa, dan
 * dashboard Kaprodi ditambahkan pada tahap berikutnya; jangan menampilkan
 * data contoh seolah-olah berasal dari API.
 */
export function App() {
  return (
    <main className="landing">
      <section className="landing__panel" aria-labelledby="app-title">
        <p className="landing__eyebrow">Sistem Informasi Tugas Akhir</p>
        <h1 id="app-title" className="landing__title">
          {APP_NAME}
        </h1>
        <p className="landing__tagline">{APP_TAGLINE}</p>
        <p className="landing__note">
          Aplikasi sedang dalam tahap pengembangan. Fitur pengajuan proposal, pemilihan dosen
          pembimbing, dan pengelolaan kuota akan tersedia setelah tahap implementasi berikutnya
          selesai.
        </p>
      </section>
    </main>
  );
}
