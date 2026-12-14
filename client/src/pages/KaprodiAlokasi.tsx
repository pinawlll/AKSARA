import { useState, type FormEvent } from 'react';

import { Modal } from '../components/Modal';
import { Table } from '../components/Table';
import { toast } from '../components/Toast';
import { Breadcrumb, Button, Field, Panel, Select, StatusBadge } from '../components/ui';
import { useAuth } from '../features/auth/AuthContext';
import { useApiSimple } from '../hooks/useApi';
import {
  ApiClientError,
  downloadProtectedFile,
  fetchAllocationPage,
  fetchBimbinganMonitoring,
  fetchLecturers,
  transferAllocation,
  type BimbinganMonitoringItem,
} from '../services/api';
import type { AllocationListItem } from '../types/allocation';
import type { LecturerQuota } from '../types/lecturer';

interface AlokasiViewData {
  readonly allocations: readonly AllocationListItem[];
  readonly lecturers: readonly LecturerQuota[];
  readonly monitoring: readonly BimbinganMonitoringItem[];
}

export function KaprodiAlokasi() {
  const { token } = useAuth();
  const [open, setOpen] = useState(false);
  const [targetApp, setTargetApp] = useState<AllocationListItem | null>(null);
  const [newLecturerId, setNewLecturerId] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { data, isLoading, error, refetch } = useApiSimple<AlokasiViewData>(
    async () => {
      if (token === null) return { allocations: [], lecturers: [], monitoring: [] };
      const [page, lecturers, monitoring] = await Promise.all([
        fetchAllocationPage(token, 1, 100),
        fetchLecturers(token),
        fetchBimbinganMonitoring(token),
      ]);
      return {
        allocations: page?.data ?? [],
        lecturers,
        monitoring,
      };
    },
    { allocations: [], lecturers: [], monitoring: [] },
  );

  async function handleTransfer(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (!targetApp || !newLecturerId || token === null || submitting) return;
    setSubmitting(true);
    try {
      await transferAllocation(token, targetApp.applicationId, newLecturerId);
      toast('Pengalihan dosen pembimbing berhasil.');
      setOpen(false);
      setTargetApp(null);
      setNewLecturerId('');
      await refetch();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Gagal mengalihkan dosen.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDownload(path: string, filename: string): Promise<void> {
    if (token === null) return;
    try {
      await downloadProtectedFile(token, path, filename);
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Gagal mengunduh berkas.', 'error');
    }
  }

  return (
    <section className="page-section" aria-label="Alokasi & Kuota">
      <Breadcrumb items={[{ label: 'Kaprodi', to: '/kaprodi' }, { label: 'Alokasi & Kuota' }]} />
      <header className="page-header">
        <h1 className="page-title">Alokasi, Transfer & Monitoring Bimbingan</h1>
        <p className="page-lead">
          Pantau alokasi pembimbing, lakukan transfer dosen secara atomik, unduh surat penetapan,
          dan awasi progres bimbingan mahasiswa.
        </p>
      </header>

      <div className="page-actions">
        <Button
          type="button"
          onClick={() => void handleDownload('/allocations/export.pdf', 'laporan-alokasi.pdf')}
        >
          Export PDF
        </Button>
        <Button
          variant="ghost"
          type="button"
          onClick={() => void handleDownload('/allocations/export.xlsx', 'laporan-alokasi.xlsx')}
        >
          Export Excel
        </Button>
      </div>

      {isLoading ? (
        <p className="loading-note">Memuat data alokasi…</p>
      ) : error ? (
        <p className="error-note" role="alert">
          {error}
        </p>
      ) : (
        <div style={{ display: 'grid', gap: '1.5rem' }}>
          <Panel title="Daftar Alokasi Pembimbing">
            <Table<AllocationListItem>
              data={data.allocations}
              pageSize={10}
              emptyMessage="Belum ada alokasi."
              columns={[
                {
                  header: 'No.',
                  accessor: (_row, index) => index + 1,
                  width: 60,
                },
                {
                  header: 'Mahasiswa',
                  accessor: (a) => `${a.studentName} (${a.studentIdentifier})`,
                },
                {
                  header: 'Judul',
                  accessor: (a) => a.title,
                },
                {
                  header: 'Dosen Pembimbing',
                  accessor: (a) => `${a.lecturerName} (${a.lecturerCode})`,
                },
                {
                  header: 'Slot',
                  accessor: (a) => `#${a.slotNo}`,
                },
                {
                  header: 'Aksi',
                  accessor: (a) => (
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => {
                          setTargetApp(a);
                          setNewLecturerId('');
                          setOpen(true);
                        }}
                      >
                        Transfer Dosen
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() =>
                          void handleDownload(
                            `/allocations/${a.id}/letter`,
                            `surat-penetapan-${a.studentIdentifier}.pdf`,
                          )
                        }
                      >
                        Surat
                      </Button>
                    </div>
                  ),
                },
              ]}
            />
          </Panel>

          <Panel title="Monitoring Progres Bimbingan & Kesiapan">
            <Table<BimbinganMonitoringItem>
              data={data.monitoring}
              pageSize={10}
              emptyMessage="Belum ada data monitoring bimbingan."
              columns={[
                {
                  header: 'Mahasiswa',
                  accessor: (m) => `${m.studentName} (${m.studentIdentifier})`,
                },
                {
                  header: 'Pembimbing',
                  accessor: (m) => `${m.lecturerName} (${m.lecturerCode})`,
                },
                {
                  header: 'Logbook Disetujui',
                  accessor: (m) => `${m.logbookApproved}/${m.logbookTotal}`,
                },
                {
                  header: 'Tahap Terakhir',
                  accessor: (m) => m.latestStage ?? 'Belum ada',
                },
                {
                  header: 'Sempro',
                  accessor: (m) => <StatusBadge status={m.semproStatus} />,
                },
                {
                  header: 'Sidang',
                  accessor: (m) => <StatusBadge status={m.sidangStatus} />,
                },
              ]}
            />
          </Panel>

          <Modal
            open={open}
            onClose={() => {
              setOpen(false);
              setTargetApp(null);
              setNewLecturerId('');
            }}
            title="Transfer Dosen Pembimbing"
          >
            <form noValidate onSubmit={(event) => void handleTransfer(event)}>
              <div className="modal__body">
                <p>
                  Mahasiswa: <strong>{targetApp?.studentName}</strong>
                </p>
                <p>
                  Pembimbing Saat Ini: <strong>{targetApp?.lecturerName}</strong>
                </p>
                <Field label="Pilih Dosen Pembimbing Baru">
                  <Select
                    value={newLecturerId}
                    onChange={(event) => setNewLecturerId(event.target.value)}
                    required
                  >
                    <option value="">-- Pilih dosen tujuan --</option>
                    {data.lecturers
                      .filter((lecturer) => lecturer.id !== targetApp?.lecturerId)
                      .map((lecturer) => (
                        <option key={lecturer.id} value={lecturer.id}>
                          {lecturer.name} ({lecturer.lecturerCode}) — sisa {lecturer.remaining}/
                          {lecturer.capacity} slot
                        </option>
                      ))}
                  </Select>
                </Field>
              </div>
              <div className="modal__actions">
                <Button
                  variant="ghost"
                  onClick={() => {
                    setOpen(false);
                    setTargetApp(null);
                  }}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={submitting || !newLecturerId}>
                  {submitting ? 'Memindahkan…' : 'Transfer'}
                </Button>
              </div>
            </form>
          </Modal>
        </div>
      )}
    </section>
  );
}
