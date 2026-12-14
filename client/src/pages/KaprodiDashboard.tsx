import { StatusBadge } from '../components/ui';
import { Table } from '../components/Table';
import { useApiSimple } from '../hooks/useApi';
import { useAuth } from '../features/auth/AuthContext';
import { fetchKaprodiApplications } from '../services/api';
import type { KaprodiApplication } from '../services/api';

export function KaprodiDashboard() {
  const { user, token } = useAuth();
  const {
    data: applications,
    isLoading,
    error,
  } = useApiSimple<KaprodiApplication[]>(async () => {
    if (token === null) return [];
    return fetchKaprodiApplications(token);
  }, []);

  const pendingCount = applications.filter((a) => a.status === 'PENDING').length;
  const approvedCount = applications.filter((a) => a.status === 'APPROVED').length;
  const rejectedCount = applications.filter((a) => a.status === 'REJECTED').length;

  return (
    <section className="page-section" aria-labelledby="dashboard-title">
      <header className="page-header">
        <h1 id="dashboard-title" className="page-title">
          Dashboard Kaprodi
        </h1>
        <p className="page-lead">
          Selamat datang{user === null ? '' : `, ${user.name}`}. Ringkasan pengajuan terbaru dan
          statistik alokasi.
        </p>
      </header>

      {isLoading ? (
        <p className="loading-note">Memuat data…</p>
      ) : error ? (
        <p className="error-note" role="alert">
          {error}
        </p>
      ) : (
        <div className="dashboard__grid" style={{ gridTemplateAreas: `"stats" "table"` }}>
          <article className="panel stat-grid dashboard__stats" style={{ gridArea: 'stats' }}>
            <h2 className="panel__title sr-only">Statistik</h2>
            <div className="stat stat--accent">
              <span className="stat__value">{pendingCount}</span>
              <span className="stat__label">Menunggu</span>
            </div>
            <div className="stat">
              <span className="stat__value">{approvedCount}</span>
              <span className="stat__label">Disetujui</span>
            </div>
            <div className="stat">
              <span className="stat__value">{rejectedCount}</span>
              <span className="stat__label">Ditolak</span>
            </div>
            <div className="stat">
              <span className="stat__value">{applications.length}</span>
              <span className="stat__label">Total Pengajuan</span>
            </div>
          </article>

          <article className="panel" style={{ gridArea: 'table' }}>
            <h2 className="panel__title">Pengajuan Terbaru</h2>
            <Table<KaprodiApplication>
              data={applications.slice(0, 5)}
              pageSize={5}
              emptyMessage="Tidak ada pengajuan terbaru."
              columns={[
                { header: 'Judul', accessor: (a) => a.title },
                { header: 'Dosen', accessor: (a) => a.lecturerName },
                { header: 'Mahasiswa', accessor: (a) => a.studentName },
                { header: 'Status', accessor: (a) => <StatusBadge status={a.status} /> },
              ]}
            />
          </article>
        </div>
      )}
    </section>
  );
}
