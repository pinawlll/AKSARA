import { useState, type FormEvent } from 'react';

import { ConfirmModal, Modal } from '../components/Modal';
import { Table } from '../components/Table';
import { toast } from '../components/Toast';
import { Breadcrumb, Button, Field, Panel, StatusBadge } from '../components/ui';
import { useAuth } from '../features/auth/AuthContext';
import { useApiSimple } from '../hooks/useApi';
import {
  ApiClientError,
  approveApplication,
  downloadProtectedFile,
  fetchApplicationTimeline,
  fetchKaprodiApplicationPage,
  rejectApplication,
  requestApplicationRevision,
  type ApplicationTimeline,
} from '../services/api';
import type { ApplicationListItem } from '../types/application';

type StatusFilter = 'ALL' | 'PENDING' | 'REVISION' | 'APPROVED' | 'REJECTED';

export function KaprodiPengajuan() {
  const { token } = useAuth();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [approveTarget, setApproveTarget] = useState<ApplicationListItem | null>(null);
  const [rejectTarget, setRejectTarget] = useState<ApplicationListItem | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [revisionTarget, setRevisionTarget] = useState<ApplicationListItem | null>(null);
  const [revisionReason, setRevisionReason] = useState('');
  const [detailTarget, setDetailTarget] = useState<ApplicationListItem | null>(null);
  const [timeline, setTimeline] = useState<ApplicationTimeline | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const {
    data: applications,
    isLoading,
    error,
    refetch,
  } = useApiSimple<ApplicationListItem[]>(async () => {
    if (token === null) return [];
    const page = await fetchKaprodiApplicationPage(token, { page: 1, limit: 100 });
    return page?.data ? [...page.data] : [];
  }, []);

  const filtered = applications.filter((item) =>
    statusFilter === 'ALL' ? true : item.status === statusFilter,
  );

  async function openDetail(item: ApplicationListItem): Promise<void> {
    setDetailTarget(item);
    setTimeline(null);
    if (token === null) return;
    setLoadingDetail(true);
    try {
      const data = await fetchApplicationTimeline(token, item.id);
      setTimeline(data);
    } catch (err) {
      toast(
        err instanceof ApiClientError ? err.message : 'Gagal memuat detail pengajuan.',
        'error',
      );
    } finally {
      setLoadingDetail(false);
    }
  }

  async function handleApprove(item: ApplicationListItem): Promise<void> {
    if (token === null || submitting) return;
    setSubmitting(true);
    try {
      await approveApplication(token, item.id);
      toast('Pengajuan berhasil disetujui dan slot dialokasikan.');
      setApproveTarget(null);
      await refetch();
    } catch (err) {
      toast(
        err instanceof ApiClientError ? err.message : 'Gagal menyetujui pengajuan.',
        'error',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReject(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (token === null || rejectTarget === null || submitting) return;
    if (rejectReason.trim().length < 3) {
      toast('Alasan penolakan minimal 3 karakter.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await rejectApplication(token, rejectTarget.id, rejectReason.trim());
      toast('Pengajuan telah ditolak.');
      setRejectTarget(null);
      setRejectReason('');
      await refetch();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Gagal menolak pengajuan.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRequestRevision(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (token === null || revisionTarget === null || submitting) return;
    if (revisionReason.trim().length < 3) {
      toast('Catatan revisi minimal 3 karakter.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await requestApplicationRevision(token, revisionTarget.id, revisionReason.trim());
      toast('Permintaan revisi dikirim ke mahasiswa.');
      setRevisionTarget(null);
      setRevisionReason('');
      await refetch();
    } catch (err) {
      toast(
        err instanceof ApiClientError ? err.message : 'Gagal mengirim permintaan revisi.',
        'error',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDownloadDoc(documentId: string, filename: string): Promise<void> {
    if (token === null) return;
    try {
      await downloadProtectedFile(token, `/documents/${documentId}`, filename);
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Gagal mengunduh dokumen.', 'error');
    }
  }

  return (
    <section className="page-section" aria-label="Daftar Pengajuan">
      <Breadcrumb items={[{ label: 'Kaprodi', to: '/kaprodi' }, { label: 'Pengajuan' }]} />
      <header className="page-header">
        <h1 className="page-title">Persetujuan Pengajuan Tugas Akhir</h1>
        <p className="page-lead">
          Tinjau proposal, minta revisi, atau setujui/tolak pengajuan mahasiswa secara transaksional.
        </p>
      </header>

      <div className="page-actions">
        {(['ALL', 'PENDING', 'REVISION', 'APPROVED', 'REJECTED'] as const).map((status) => (
          <Button
            key={status}
            variant={statusFilter === status ? 'primary' : 'ghost'}
            onClick={() => setStatusFilter(status)}
          >
            {status === 'ALL' ? 'Semua' : status} (
            {status === 'ALL'
              ? applications.length
              : applications.filter((a) => a.status === status).length}
            )
          </Button>
        ))}
      </div>

      {isLoading ? (
        <p className="loading-note">Memuat data pengajuan…</p>
      ) : error ? (
        <p className="error-note" role="alert">
          {error}
        </p>
      ) : (
        <Panel>
          <Table<ApplicationListItem>
            data={filtered}
            pageSize={10}
            emptyMessage="Tidak ada pengajuan."
            columns={[
              {
                header: 'No.',
                accessor: (_row, index) => index + 1,
                width: 60,
              },
              {
                header: 'Judul',
                accessor: (item) => item.title,
              },
              {
                header: 'Mahasiswa',
                accessor: (item) => `${item.studentName} (${item.studentIdentifier})`,
              },
              {
                header: 'Dosen',
                accessor: (item) => item.lecturerName,
              },
              {
                header: 'Status',
                accessor: (item) => <StatusBadge status={item.status} />,
              },
              {
                header: 'Aksi',
                accessor: (item) => (
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <Button variant="ghost" onClick={() => void openDetail(item)}>
                      Detail
                    </Button>
                    {item.status === 'PENDING' ? (
                      <>
                        <Button variant="accent" onClick={() => setApproveTarget(item)}>
                          Setujui
                        </Button>
                        <Button
                          variant="ghost"
                          onClick={() => {
                            setRevisionTarget(item);
                            setRevisionReason('');
                          }}
                        >
                          Revisi
                        </Button>
                        <Button
                          variant="danger"
                          onClick={() => {
                            setRejectTarget(item);
                            setRejectReason('');
                          }}
                        >
                          Tolak
                        </Button>
                      </>
                    ) : null}
                  </div>
                ),
              },
            ]}
          />
        </Panel>
      )}

      {approveTarget !== null ? (
        <ConfirmModal
          open
          title="Setujui Pengajuan"
          body={`Setujui "${approveTarget.title}" oleh ${approveTarget.studentName} untuk pembimbing ${approveTarget.lecturerName}?`}
          onConfirm={() => void handleApprove(approveTarget)}
          onCancel={() => setApproveTarget(null)}
        />
      ) : null}

      <Modal
        open={rejectTarget !== null}
        onClose={() => {
          setRejectTarget(null);
          setRejectReason('');
        }}
        title="Tolak Pengajuan"
      >
        <form noValidate onSubmit={(event) => void handleReject(event)}>
          <div className="modal__body">
            <p>
              Pengajuan: <strong>{rejectTarget?.title}</strong>
            </p>
            <Field label="Alasan Penolakan" hint="Minimal 3 karakter.">
              <textarea
                className="form__input"
                rows={4}
                value={rejectReason}
                onChange={(event) => setRejectReason(event.target.value)}
                required
              />
            </Field>
          </div>
          <div className="modal__actions">
            <Button variant="ghost" onClick={() => setRejectTarget(null)}>
              Batal
            </Button>
            <Button type="submit" variant="danger" disabled={submitting}>
              {submitting ? 'Memproses…' : 'Tolak Pengajuan'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={revisionTarget !== null}
        onClose={() => {
          setRevisionTarget(null);
          setRevisionReason('');
        }}
        title="Minta Revisi Pengajuan"
      >
        <form noValidate onSubmit={(event) => void handleRequestRevision(event)}>
          <div className="modal__body">
            <p>
              Pengajuan: <strong>{revisionTarget?.title}</strong>
            </p>
            <Field label="Catatan Revisi" hint="Minimal 3 karakter.">
              <textarea
                className="form__input"
                rows={4}
                value={revisionReason}
                onChange={(event) => setRevisionReason(event.target.value)}
                required
              />
            </Field>
          </div>
          <div className="modal__actions">
            <Button variant="ghost" onClick={() => setRevisionTarget(null)}>
              Batal
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Mengirim…' : 'Kirim Permintaan Revisi'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={detailTarget !== null}
        onClose={() => {
          setDetailTarget(null);
          setTimeline(null);
        }}
        title={detailTarget?.title ?? 'Detail Pengajuan'}
      >
        <div className="modal__body">
          {detailTarget ? (
            <>
              <p>
                <strong>Mahasiswa:</strong> {detailTarget.studentName} (
                {detailTarget.studentIdentifier})
              </p>
              <p>
                <strong>Dosen:</strong> {detailTarget.lecturerName} ({detailTarget.lecturerCode})
              </p>
              <p>
                <strong>Ringkasan:</strong> {detailTarget.proposalSummary}
              </p>
              {detailTarget.rejectionReason ? (
                <p>
                  <strong>Alasan Penolakan:</strong> {detailTarget.rejectionReason}
                </p>
              ) : null}
            </>
          ) : null}

          {loadingDetail ? <p className="loading-note">Memuat dokumen & riwayat…</p> : null}

          {timeline ? (
            <>
              <div>
                <strong>Dokumen Proposal ({timeline.documents.length})</strong>
                {timeline.documents.length === 0 ? (
                  <p className="form__hint">Belum ada berkas proposal yang diunggah.</p>
                ) : (
                  <ul className="data-list">
                    {timeline.documents.map((doc) => (
                      <li key={`${doc.version}-${doc.sha256}`}>
                        <span>
                          v{doc.version} · {doc.originalFilename} (
                          {(doc.sizeBytes / 1024).toFixed(1)} KB)
                        </span>
                        <Button
                          variant="ghost"
                          onClick={() => void handleDownloadDoc(doc.documentId, doc.originalFilename)}
                        >
                          Unduh
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <strong>Riwayat Revisi ({timeline.revisions.length})</strong>
                {timeline.revisions.length === 0 ? (
                  <p className="form__hint">Belum ada catatan revisi.</p>
                ) : (
                  <ul className="data-list">
                    {timeline.revisions.map((rev) => (
                      <li key={rev.id}>
                        <span>{rev.reason}</span>
                        <StatusBadge status={rev.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          ) : null}
        </div>
      </Modal>
    </section>
  );
}
