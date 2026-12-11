import { useAuth } from '../features/auth/AuthContext';

/**
 * Dashboard Kaprodi (kerangka T11). Ringkasan pengajuan dan kapasitas baru
 * diisi setelah endpoint domain tersedia, sehingga tidak ada angka fiktif.
 */
export function KaprodiDashboard() {
  const { user } = useAuth();

  return (
    <section className="dashboard" aria-labelledby="kaprodi-title">
      <header className="dashboard__header">
        <p className="dashboard__eyebrow">Ruang Ketua Program Studi</p>
        <h1 id="kaprodi-title" className="dashboard__title">
          Dashboard Kaprodi
        </h1>
        <p className="dashboard__lead">
          Selamat datang{user === null ? '' : `, ${user.name}`}. Tinjau pengajuan mahasiswa dan
          kelola kapasitas bimbingan dosen.
        </p>
      </header>

      <div className="dashboard__grid">
        <article className="panel" aria-labelledby="kaprodi-review-title">
          <h2 className="panel__title" id="kaprodi-review-title">
            Pengajuan menunggu
          </h2>
          <p className="panel__placeholder">Belum ada data pengajuan.</p>
          <p className="panel__hint">
            Daftar pengajuan PENDING dan aksi setujui/tolak tersedia pada tahap berikutnya.
          </p>
        </article>

        <article className="panel" aria-labelledby="kaprodi-capacity-title">
          <h2 className="panel__title" id="kaprodi-capacity-title">
            Kapasitas bimbingan
          </h2>
          <p className="panel__placeholder">Data kapasitas belum dimuat.</p>
          <p className="panel__hint">
            Ringkasan slot terpakai dan sisa kapasitas akan tampil setelah API kuota tersedia.
          </p>
        </article>
      </div>
    </section>
  );
}
