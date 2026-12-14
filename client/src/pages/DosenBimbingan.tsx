import { useEffect, useState, type FormEvent } from 'react';

import { Modal } from '../components/Modal';
import { Table } from '../components/Table';
import { toast } from '../components/Toast';
import { Breadcrumb, Button, Field, Input, Panel, Select, StatusBadge } from '../components/ui';
import { useAuth } from '../features/auth/AuthContext';
import { useApiSimple } from '../hooks/useApi';
import {
  ApiClientError,
  downloadProtectedFile,
  fetchAllocationLogbooks,
  fetchAllocationReadiness,
  fetchMyBimbinganStudents,
  reviewLogbook,
  reviewSemproReadiness,
  reviewSidangReadiness,
  type BimbinganLogbookItem,
  type BimbinganStudent,
  type SemproSidangReadiness,
} from '../services/api';

export function DosenBimbingan() {
  const { token } = useAuth();
  const [selectedAllocationId, setSelectedAllocationId] = useState('');
  const [logbooks, setLogbooks] = useState<BimbinganLogbookItem[]>([]);
  const [readiness, setReadiness] = useState<SemproSidangReadiness | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [reviewTarget, setReviewTarget] = useState<BimbinganLogbookItem | null>(null);
  const [reviewDecision, setReviewDecision] = useState<'APPROVED' | 'REJECTED'>('APPROVED');
  const [reviewFeedback, setReviewFeedback] = useState('');
  const [readinessNotes, setReadinessNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const {
    data: students,
    isLoading,
    error,
  } = useApiSimple<BimbinganStudent[]>(async () => {
    if (token === null) return [];
    return fetchMyBimbinganStudents(token);
  }, []);

  useEffect(() => {
    if (students.length > 0 && selectedAllocationId === '') {
      setSelectedAllocationId(students[0]!.id);
    }
  }, [students, selectedAllocationId]);

  async function loadDetail(allocationId: string): Promise<void> {
    if (token === null || !allocationId) return;
    setLoadingDetail(true);
    try {
      const [lb, rd] = await Promise.all([
        fetchAllocationLogbooks(token, allocationId),
        fetchAllocationReadiness(token, allocationId),
      ]);
      setLogbooks(lb);
      setReadiness(rd);
    } catch (err) {
      toast(
        err instanceof ApiClientError ? err.message : 'Gagal memuat detail bimbingan.',
        'error',
      );
    } finally {
      setLoadingDetail(false);
    }
  }

  useEffect(() => {
    if (selectedAllocationId) {
      void loadDetail(selectedAllocationId);
    }
  }, [selectedAllocationId]);

  const currentStudent = students.find((s) => s.id === selectedAllocationId) ?? null;

  async function handleReviewLogbook(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (token === null || reviewTarget === null || submitting) return;
    setSubmitting(true);
    try {
      await reviewLogbook(token, reviewTarget.id, {
        status: reviewDecision,
        feedback: reviewFeedback.trim() === '' ? null : reviewFeedback.trim(),
      });
      toast('Tinjauan jadwal/logbook berhasil disimpan.');
      setReviewTarget(null);
      setReviewFeedback('');
      await loadDetail(selectedAllocationId);
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Gagal menyimpan tinjauan.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReviewStage(
    stage: 'sempro' | 'sidang',
    decision: 'READY' | 'NOT_READY',
  ): Promise<void> {
    if (token === null || !selectedAllocationId || submitting) return;
    setSubmitting(true);
    try {
      const notes = readinessNotes.trim() === '' ? null : readinessNotes.trim();
      if (stage === 'sempro') {
        await reviewSemproReadiness(token, selectedAllocationId, decision, notes);
        toast(`Kesiapan Sempro ditandai ${decision}.`);
      } else {
        await reviewSidangReadiness(token, selectedAllocationId, decision, notes);
        toast(`Kesiapan Sidang ditandai ${decision}.`);
      }
      setReadinessNotes('');
      await loadDetail(selectedAllocationId);
    } catch (err) {
      toast(
        err instanceof ApiClientError ? err.message : 'Gagal memvalidasi kesiapan.',
        'error',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDownloadDoc(docId: string): Promise<void> {
    if (token === null) return;
    try {
      await downloadProtectedFile(token, `/documents/${docId}`, `lampiran-bimbingan-${docId}.pdf`);
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Gagal mengunduh berkas.', 'error');
    }
  }

  return (
    <section className="page-section" aria-label="Bimbingan dan Validasi Progres">
      <Breadcrumb items={[{ label: 'Dosen', to: '/dosen' }, { label: 'Bimbingan & Progres' }]} />
      <header className="page-header">
        <h1 className="page-title">Detail Bimbingan, Persetujuan Jadwal & Validasi Progres</h1>
        <p className="page-lead">
          Pilih mahasiswa bimbingan untuk menyetujui jadwal/logbook dan memvalidasi kesiapan Sempro
          atau Sidang.
        </p>
      </header>

      {isLoading ? (
        <p className="loading-note">Memuat daftar mahasiswa bimbingan…</p>
      ) : error ? (
        <p className="error-note" role="alert">
          {error}
        </p>
      ) : students.length === 0 ? (
        <Panel>
          <p className="panel__placeholder">Belum ada mahasiswa bimbingan yang teralokasi.</p>
        </Panel>
      ) : (
        <div style={{ display: 'grid', gap: '1.5rem' }}>
          <Panel title="Detail Mahasiswa Bimbingan">
            <Field label="Pilih Mahasiswa Bimbingan">
              <Select
                value={selectedAllocationId}
                onChange={(event) => setSelectedAllocationId(event.target.value)}
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.studentName} ({s.studentIdentifier}) — Slot #{s.slotNo}
                  </option>
                ))}
              </Select>
            </Field>
            {currentStudent ? (
              <div style={{ marginTop: '0.75rem', display: 'grid', gap: '0.3rem' }}>
                <p>
                  <strong>Judul Tugas Akhir:</strong> {currentStudent.title}
                </p>
                <p>
                  <strong>Slot Bimbingan:</strong> #{currentStudent.slotNo} · Disetujui{' '}
                  {new Date(currentStudent.approvedAt).toLocaleDateString('id-ID')}
                </p>
              </div>
            ) : null}
          </Panel>

          {loadingDetail ? (
            <p className="loading-note">Memuat logbook dan status kesiapan…</p>
          ) : (
            <>
              <Panel title="Jadwal & Logbook Bimbingan">
                <Table<BimbinganLogbookItem>
                  data={logbooks}
                  pageSize={10}
                  emptyMessage="Mahasiswa belum mencatat jadwal atau logbook bimbingan."
                  columns={[
                    { header: 'Tanggal', accessor: (row) => row.bimbinganDate.slice(0, 10) },
                    { header: 'Tahap', accessor: (row) => row.progressStage.replace('_', ' ') },
                    { header: 'Topik', accessor: (row) => row.topic },
                    { header: 'Status', accessor: (row) => <StatusBadge status={row.status} /> },
                    {
                      header: 'Lampiran',
                      accessor: (row) =>
                        row.documentId ? (
                          <Button
                            variant="ghost"
                            onClick={() => void handleDownloadDoc(row.documentId!)}
                          >
                            Unduh
                          </Button>
                        ) : (
                          '—'
                        ),
                    },
                    {
                      header: 'Aksi',
                      accessor: (row) => (
                        <Button
                          variant="accent"
                          onClick={() => {
                            setReviewTarget(row);
                            setReviewDecision('APPROVED');
                            setReviewFeedback(row.lecturerFeedback ?? '');
                          }}
                        >
                          Tinjau
                        </Button>
                      ),
                    },
                  ]}
                />
              </Panel>

              <Panel title="Validasi Kesiapan Sempro & Sidang">
                <div className="stat-grid" style={{ marginBottom: '1rem' }}>
                  <div className="stat">
                    <span className="stat__label">Status Sempro</span>
                    <div style={{ marginTop: '0.35rem' }}>
                      <StatusBadge status={readiness?.semproStatus ?? 'PENDING'} />
                    </div>
                    {readiness?.semproNotes ? (
                      <p className="form__hint">{readiness.semproNotes}</p>
                    ) : null}
                  </div>
                  <div className="stat">
                    <span className="stat__label">Status Sidang</span>
                    <div style={{ marginTop: '0.35rem' }}>
                      <StatusBadge status={readiness?.sidangStatus ?? 'PENDING'} />
                    </div>
                    {readiness?.sidangNotes ? (
                      <p className="form__hint">{readiness.sidangNotes}</p>
                    ) : null}
                  </div>
                </div>

                {readiness === null ? (
                  <p className="panel__placeholder">
                    Mahasiswa belum mengajukan permohonan kesiapan Sempro atau Sidang.
                  </p>
                ) : (
                  <>
                    <Field label="Catatan Validasi (opsional)">
                      <Input
                        type="text"
                        value={readinessNotes}
                        onChange={(event) => setReadinessNotes(event.target.value)}
                        placeholder="Catatan kesiapan seminar atau sidang"
                      />
                    </Field>
                    <div className="page-actions" style={{ marginTop: '0.75rem', flexWrap: 'wrap' }}>
                      <Button
                        disabled={submitting}
                        onClick={() => void handleReviewStage('sempro', 'READY')}
                      >
                        Sempro: READY
                      </Button>
                      <Button
                        variant="danger"
                        disabled={submitting}
                        onClick={() => void handleReviewStage('sempro', 'NOT_READY')}
                      >
                        Sempro: NOT READY
                      </Button>
                      <Button
                        variant="accent"
                        disabled={submitting || readiness.semproStatus !== 'READY'}
                        onClick={() => void handleReviewStage('sidang', 'READY')}
                      >
                        Sidang: READY
                      </Button>
                      <Button
                        variant="danger"
                        disabled={submitting || readiness.semproStatus !== 'READY'}
                        onClick={() => void handleReviewStage('sidang', 'NOT_READY')}
                      >
                        Sidang: NOT READY
                      </Button>
                    </div>
                  </>
                )}
              </Panel>
            </>
          )}
        </div>
      )}

      <Modal
        open={reviewTarget !== null}
        onClose={() => {
          setReviewTarget(null);
          setReviewFeedback('');
        }}
        title="Persetujuan Jadwal & Logbook"
      >
        <form noValidate onSubmit={(event) => void handleReviewLogbook(event)}>
          <div className="modal__body">
            <p>
              <strong>Topik:</strong> {reviewTarget?.topic}
            </p>
            {reviewTarget?.notes ? (
              <p>
                <strong>Catatan Mahasiswa:</strong> {reviewTarget.notes}
              </p>
            ) : null}
            <Field label="Keputusan">
              <Select
                value={reviewDecision}
                onChange={(event) =>
                  setReviewDecision(event.target.value as 'APPROVED' | 'REJECTED')
                }
              >
                <option value="APPROVED">Setujui (APPROVED)</option>
                <option value="REJECTED">Tolak / Minta Perbaikan (REJECTED)</option>
              </Select>
            </Field>
            <Field label="Catatan Dosen Pembimbing">
              <textarea
                className="form__input"
                rows={3}
                value={reviewFeedback}
                onChange={(event) => setReviewFeedback(event.target.value)}
              />
            </Field>
          </div>
          <div className="modal__actions">
            <Button variant="ghost" onClick={() => setReviewTarget(null)}>
              Batal
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Menyimpan…' : 'Simpan Keputusan'}
            </Button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
