import { useState } from 'react';

import { toast } from '../components/Toast';
import { Breadcrumb, Button, Panel, Select } from '../components/ui';
import { useAuth } from '../features/auth/AuthContext';
import { useApiSimple } from '../hooks/useApi';
import {
  ApiClientError,
  downloadProtectedFile,
  fetchApplicationStats,
  fetchLecturers,
  fetchPeriods,
  type AcademicPeriodItem,
  type ApplicationStats,
} from '../services/api';
import type { LecturerQuota } from '../types/lecturer';

interface ReportBundle {
  readonly stats: ApplicationStats;
  readonly lecturers: readonly LecturerQuota[];
  readonly periods: readonly AcademicPeriodItem[];
}

const EMPTY_REPORT: ReportBundle = {
  stats: {
    total: 0,
    byStatus: { PENDING: 0, APPROVED: 0, REJECTED: 0, REVISION: 0 },
    allocationCount: 0,
    pendingRevisionCount: 0,
    studentCount: 0,
    lecturerCount: 0,
  },
  lecturers: [],
  periods: [],
};

export function KaprodiLaporan() {
  const { token } = useAuth();
  const [selectedPeriod, setSelectedPeriod] = useState('ALL');

  const { data, isLoading, error } = useApiSimple<ReportBundle>(async () => {
    if (token === null) return EMPTY_REPORT;
    const [stats, lecturers, periods] = await Promise.all([
      fetchApplicationStats(token),
      fetchLecturers(token),
      fetchPeriods(token),
    ]);
    return { stats, lecturers, periods };
  }, EMPTY_REPORT);

  const { stats, lecturers, periods } = data;
  const pct = (n: number) => (stats.total > 0 ? Math.round((n / stats.total) * 100) : 0);

  async function handleExport(path: string, filename: string): Promise<void> {
    if (token === null) return;
    try {
      await downloadProtectedFile(token, path, filename);
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Gagal mengekspor laporan.', 'error');
    }
  }

  const statusRows = [
    { label: 'Menunggu (PENDING)', count: stats.byStatus.PENDING, color: 'var(--accent)' },
    { label: 'Revisi (REVISION)', count: stats.byStatus.REVISION, color: '#eab308' },
    { label: 'Disetujui (APPROVED)', count: stats.byStatus.APPROVED, color: '#16a34a' },
    { label: 'Ditolak (REJECTED)', count: stats.byStatus.REJECTED, color: '#dc2626' },
  ];

  return (
    <section className="page-section" aria-label="Laporan Kaprodi">
      <Breadcrumb items={[{ label: 'Kaprodi', to: '/kaprodi' }, { label: 'Laporan' }]} />
      <header className="page-header">
        <h1 className="page-title">Laporan & Grafik Statistik</h1>
        <p className="page-lead">
          Ringkasan pengajuan, distribusi kuota dosen pembimbing, dan ekspor laporan resmi.
        </p>
      </header>

      <div className="page-actions" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <div style={{ minWidth: '240px' }}>
          <Select
            aria-label="Filter Periode Akademik"
            value={selectedPeriod}
            onChange={(event) => setSelectedPeriod(event.target.value)}
          >
            <option value="ALL">Semua Periode ({periods.length})</option>
            {periods.map((period) => (
              <option key={period.id} value={period.id}>
                {period.label} ({period.status})
              </option>
            ))}
          </Select>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <Button
            onClick={() => void handleExport('/allocations/export.pdf', 'laporan-alokasi.pdf')}
          >
            Export PDF
          </Button>
          <Button
            variant="ghost"
            onClick={() => void handleExport('/allocations/export.xlsx', 'laporan-alokasi.xlsx')}
          >
            Export Excel
          </Button>
        </div>
      </div>

      {isLoading ? (
        <p className="loading-note">Memuat statistik…</p>
      ) : error ? (
        <p className="error-note" role="alert">
          {error}
        </p>
      ) : (
        <div style={{ display: 'grid', gap: '1.5rem' }}>
          <Panel title="Ringkasan Statistik Pengajuan">
            <div className="stat-grid">
              <div className="stat">
                <span className="stat__value">{stats.byStatus.PENDING}</span>
                <span className="stat__label">Menunggu</span>
              </div>
              <div className="stat stat--approved">
                <span className="stat__value">{stats.byStatus.APPROVED}</span>
                <span className="stat__label">Disetujui</span>
              </div>
              <div className="stat stat--rejected">
                <span className="stat__value">{stats.byStatus.REJECTED}</span>
                <span className="stat__label">Ditolak</span>
              </div>
              <div className="stat stat--accent">
                <span className="stat__value">{stats.allocationCount}</span>
                <span className="stat__label">Total Alokasi</span>
              </div>
            </div>
          </Panel>

          <Panel title="Grafik Distribusi Status Pengajuan">
            <div style={{ display: 'grid', gap: '0.85rem' }}>
              {statusRows.map((row) => {
                const widthPct = pct(row.count);
                return (
                  <div key={row.label} style={{ display: 'grid', gap: '0.3rem' }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '0.9rem',
                        fontWeight: 600,
                      }}
                    >
                      <span>{row.label}</span>
                      <span>
                        {row.count} ({widthPct}%)
                      </span>
                    </div>
                    <div
                      style={{
                        height: '18px',
                        border: '2px solid var(--ink)',
                        borderRadius: '6px',
                        background: 'var(--bg-soft, #fff9ee)',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: `${widthPct}%`,
                          height: '100%',
                          background: row.color,
                          transition: 'width 200ms ease',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </Panel>

          <Panel title="Grafik Utilisasi Kuota Dosen Pembimbing">
            {lecturers.length === 0 ? (
              <p className="panel__placeholder">Belum ada data dosen.</p>
            ) : (
              <div style={{ display: 'grid', gap: '0.85rem' }}>
                {lecturers.map((lecturer) => {
                  const usedPct =
                    lecturer.capacity > 0
                      ? Math.round((lecturer.allocated / lecturer.capacity) * 100)
                      : 0;
                  return (
                    <div key={lecturer.id} style={{ display: 'grid', gap: '0.3rem' }}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: '0.9rem',
                          fontWeight: 600,
                        }}
                      >
                        <span>
                          {lecturer.name} ({lecturer.lecturerCode})
                        </span>
                        <span>
                          {lecturer.allocated}/{lecturer.capacity} terpakai ({usedPct}%)
                        </span>
                      </div>
                      <div
                        style={{
                          height: '18px',
                          border: '2px solid var(--ink)',
                          borderRadius: '6px',
                          background: 'var(--bg-soft, #fff9ee)',
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            width: `${usedPct}%`,
                            height: '100%',
                            background: usedPct >= 100 ? '#dc2626' : '#1b2748',
                            transition: 'width 200ms ease',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>
        </div>
      )}
    </section>
  );
}
