import { useState, type FormEvent } from 'react';

import { Modal } from '../components/Modal';
import { Table } from '../components/Table';
import { toast } from '../components/Toast';
import { Breadcrumb, Button, Field, Panel, StatusBadge } from '../components/ui';
import { useAuth } from '../features/auth/AuthContext';
import { useApiSimple } from '../hooks/useApi';
import {
  ApiClientError,
  downloadProtectedFile,
  fetchApplicationTimeline,
  fetchAssignedApplications,
  requestApplicationRevision,
  type ApplicationTimeline,
} from '../services/api';
import type { ApplicationListItem } from '../types/application';

export function DosenProposal() {
  const { token } = useAuth();
  const [detailTarget, setDetailTarget] = useState<ApplicationListItem | null>(null);
  const [timeline, setTimeline] = useState<ApplicationTimeline | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [revisionTarget, setRevisionTarget] = useState<ApplicationListItem | null>(null);
  const [revisionReason, setRevisionReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const {
    data: applications,
    isLoading,
    error,
    refetch,
  } = useApiSimple<ApplicationListItem[]>(async () => {
    if (token === null) return [];
    return fetchAssignedApplications(token);
  }, []);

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
        err instanceof ApiClientError ? err.message : 'Gagal memuat dokumen proposal.',
        'error',
      );
    } finally {
      setLoadingDetail(false);
    }
  }

  async function handleDownload(documentId: string, filename: string): Promise<void> {
    if (token === null) return;
    try {
      await downloadProtectedFile(token, `/documents/${documentId}`, filename);
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Gagal mengunduh dokumen.', 'error');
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
      toast('Catatan revisi berhasil dikirim ke mahasiswa.');
      setRevisionTarget(null);
      setRevisionReason('');
      await refetch();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Gagal mengirim revisi.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="page-section" aria-label="Review Proposal dan Revisi">
      <Breadcrumb items={[{ label: 'Dosen', to: '/dosen' }, { label: 'Proposal & Revisi' }]} />
      <header className="page-header">
        <h1 className="page-title">Review Proposal & Catatan Revisi</h1>
        <p className="page-lead">
          Tinjau draft proposal mahasiswa yang ditujukan kepada Anda dan kirimkan catatan revisi
          bila diperlukan.
        </p>
      </header>

      {isLoading ? (
        <p className="loading-note">Memuat daftar proposal…</p>
      ) : error ? (
        <p className="error-note" role="alert">
          {error}
        </p>
      ) : (
        <Panel>
          <Table<ApplicationListItem>
            data={applications}
            pageSize={10}
            emptyMessage="Belum ada proposal yang masuk."
            columns={[
              {
                header: 'Mahasiswa',
                accessor: (item) => `${item.studentName} (${item.studentIdentifier})`,
              },
              { header: 'Judul Proposal', accessor: (item) => item.title },
              { header: 'Status', accessor: (item) => <StatusBadge status={item.status} /> },
              {
                header: 'Aksi',
                accessor: (item) => (
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <Button variant="ghost" onClick={() => void openDetail(item)}>
                      Review Proposal
                    </Button>
                    {item.status === 'PENDING' ? (
                      <Button
                        variant="accent"
                        onClick={() => {
                          setRevisionTarget(item);
                          setRevisionReason('');
                        }}
                      >
                        Catatan Revisi
                      </Button>
                    ) : null}
                  </div>
                ),
              },
            ]}
          />
        </Panel>
      )}

      <Modal
        open={detailTarget !== null}
        onClose={() => {
          setDetailTarget(null);
          setTimeline(null);
        }}
        title={detailTarget?.title ?? 'Review Proposal'}
      >
        <div className="modal__body">
          {detailTarget ? (
            <>
              <p>
                <strong>Mahasiswa:</strong> {detailTarget.studentName} (
                {detailTarget.studentIdentifier})
              </p>
              <p>
                <strong>Ringkasan Proposal:</strong> {detailTarget.proposalSummary}
              </p>
            </>
          ) : null}

          {loadingDetail ? <p className="loading-note">Memuat dokumen…</p> : null}

          {timeline ? (
            <>
              <div>
                <strong>Dokumen Proposal ({timeline.documents.length})</strong>
                {timeline.documents.length === 0 ? (
                  <p className="form__hint">Mahasiswa belum mengunggah dokumen.</p>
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
                          onClick={() => void handleDownload(doc.documentId, doc.originalFilename)}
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

      <Modal
        open={revisionTarget !== null}
        onClose={() => {
          setRevisionTarget(null);
          setRevisionReason('');
        }}
        title="Kirim Catatan Revisi"
      >
        <form noValidate onSubmit={(event) => void handleRequestRevision(event)}>
          <div className="modal__body">
            <p>
              Proposal: <strong>{revisionTarget?.title}</strong>
            </p>
            <Field label="Catatan Revisi untuk Mahasiswa" hint="Minimal 3 karakter.">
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
              {submitting ? 'Mengirim…' : 'Kirim Revisi'}
            </Button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
