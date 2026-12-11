import { useAuth } from '../features/auth/AuthContext';

/**
 * Dashboard mahasiswa (kerangka T11). Data pengajuan/kuota belum ditampilkan
 * karena endpoint domain baru dibuat pada tugas berikutnya; jangan mengisi
 * angka contoh yang terlihat seperti data nyata.
 */
export function StudentDashboard() {
  const { user } = useAuth();

  return (
    <section className="dashboard" aria-labelledby="student-title">
      <header className="dashboard__header">
        <p className="dashboard__eyebrow">Ruang Mahasiswa</p>
        <h1 id="student-title" className="dashboard__title">
          Dashboard Mahasiswa
        </h1>
        <p className="dashboard__lead">
          Selamat datang{user === null ? '' : `, ${user.name}`}. Pantau status pengajuan Tugas Akhir
          dan pilihan dosen pembimbing dari halaman ini.
        </p>
      </header>

      <div className="dashboard__grid">
        <article className="panel" aria-labelledby="student-status-title">
          <h2 className="panel__title" id="student-status-title">
            Status pengajuan
          </h2>
          <p className="panel__placeholder">Belum ada pengajuan.</p>
          <p className="panel__hint">
            Formulir pengajuan judul dan pemilihan dosen tersedia pada tahap implementasi
            berikutnya.
          </p>
        </article>

        <article className="panel" aria-labelledby="student-quota-title">
          <h2 className="panel__title" id="student-quota-title">
            Kuota dosen
          </h2>
          <p className="panel__placeholder">Data kuota belum dimuat.</p>
          <p className="panel__hint">
            Sisa slot bimbingan tiap dosen akan tampil setelah API kuota tersedia.
          </p>
        </article>
      </div>
    </section>
  );
}
