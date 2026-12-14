import { Table } from '../components/Table';
import { useAuth } from '../features/auth/AuthContext';
import { useApiSimple } from '../hooks/useApi';
import {
  fetchLecturers,
  fetchMyBimbinganStudents,
  fetchMyProgressBab,
  type BimbinganStudent,
  type ProgressBabStats,
} from '../services/api';
import type { LecturerQuota } from '../types/lecturer';

interface DosenOverview {
  readonly profile: LecturerQuota | null;
  readonly students: readonly BimbinganStudent[];
  readonly progress: ProgressBabStats;
}

const EMPTY_OVERVIEW: DosenOverview = {
  profile: null,
  students: [],
  progress: { total: 0, byStage: {} },
};

/** Dashboard untuk peran Dosen Pembimbing (`LECTURER`). */
export function DosenDashboard() {
  const { user, token } = useAuth();
  const { data, isLoading, error } = useApiSimple<DosenOverview>(async () => {
    if (token === null) return EMPTY_OVERVIEW;
    const [profiles, students, progress] = await Promise.all([
      fetchLecturers(token),
      fetchMyBimbinganStudents(token),
      fetchMyProgressBab(token),
    ]);
    return {
      profile: profiles[0] ?? null,
      students,
      progress,
    };
  }, EMPTY_OVERVIEW);

  return (
    <section className="page-section" aria-labelledby="dosen-title">
      <header className="page-header">
        <p className="dashboard__eyebrow">Ruang Dosen Pembimbing</p>
        <h1 id="dosen-title" className="page-title">
          Dashboard Dosen Pembimbing
        </h1>
        <p className="page-lead">
          Selamat datang{user === null ? '' : `, ${user.name}`}. Pantau mahasiswa bimbingan dan
          kapasitas kuota Anda.
        </p>
      </header>

      {isLoading ? (
        <p className="loading-note" role="status">
          Memuat data…
        </p>
      ) : error ? (
        <p className="error-note" role="alert">
          {error}
        </p>
      ) : (
        <div className="dashboard__grid" style={{ gridTemplateAreas: '"stats" "table"' }}>
          <article className="panel stat-grid dashboard__stats" style={{ gridArea: 'stats' }}>
            <h2 className="panel__title sr-only">Statistik</h2>
            <div className="stat stat--accent">
              <span className="stat__value">{data.students.length}</span>
              <span className="stat__label">Mahasiswa Bimbingan</span>
            </div>
            <div className="stat">
              <span className="stat__value">{data.profile?.remaining ?? 0}</span>
              <span className="stat__label">Sisa Kuota</span>
            </div>
            <div className="stat">
              <span className="stat__value">{data.profile?.capacity ?? 0}</span>
              <span className="stat__label">Total Kuota</span>
            </div>
            <div className="stat">
              <span className="stat__value">{data.progress.total}</span>
              <span className="stat__label">Total Logbook</span>
            </div>
          </article>

          <article className="panel" style={{ gridArea: 'table' }}>
            <h2 className="panel__title">Daftar Mahasiswa Bimbingan</h2>
            <Table<BimbinganStudent>
              data={data.students}
              pageSize={10}
              emptyMessage="Belum ada mahasiswa bimbingan teralokasi."
              columns={[
                { header: 'NIM', accessor: (row) => row.studentIdentifier },
                { header: 'Nama', accessor: (row) => row.studentName },
                { header: 'Judul Tugas Akhir', accessor: (row) => row.title },
                { header: 'Slot', accessor: (row) => `Slot #${row.slotNo}` },
              ]}
            />
          </article>
        </div>
      )}
    </section>
  );
}
