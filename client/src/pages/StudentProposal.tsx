import { useEffect, useState, type FormEvent } from 'react';

import { toast } from '../components/Toast';
import { Breadcrumb, Button, Field, Panel, Select, StatusBadge } from '../components/ui';
import { applicationStatusLabel } from '../features/applications/statusLabel';
import { useAuth } from '../features/auth/AuthContext';
import { useApiSimple } from '../hooks/useApi';
import {
  ApiClientError,
  downloadProtectedFile,
  fetchApplicationTimeline,
  fetchMyApplications,
  resubmitProposalDocument,
  uploadProposalDocument,
  type ApplicationTimeline,
} from '../services/api';
import type { ApplicationListItem } from '../types/application';

export function StudentProposal() {
  const { token } = useAuth();
  const [selectedAppId, setSelectedAppId] = useState('');
  const [timeline, setTimeline] = useState<ApplicationTimeline | null>(null);
  const [loadingTimeline, setLoadingTimeline] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const {
    data: applications,
    isLoading,
    error,
    refetch,
  } = useApiSimple<ApplicationListItem[]>(async () => {
    if (token === null) return [];
    return fetchMyApplications(token);
  }, []);

  useEffect(() => {
    if (applications.length > 0 && selectedAppId === '') {
      setSelectedAppId(applications[0]!.id);
    }
  }, [applications, selectedAppId]);

  async function loadTimeline(appId: string): Promise<void> {
    if (token === null || !appId) return;
    setLoadingTimeline(true);
    try {
      const data = await fetchApplicationTimeline(token, appId);
      setTimeline(data);
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Gagal memuat riwayat proposal.', 'error');
    } finally {
      setLoadingTimeline(false);
    }
  }

  useEffect(() => {
    if (selectedAppId) {
      void loadTimeline(selectedAppId);
    }
  }, [selectedAppId]);

  const currentApp = applications.find((item) => item.id === selectedAppId) ?? null;

  async function handleUpload(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (token === null || currentApp === null || selectedFile === null || uploading) return;
    const lowerName = selectedFile.name.toLowerCase();
    if (!lowerName.endsWith('.pdf') && !lowerName.endsWith('.docx')) {
      toast('Berkas harus berformat .pdf atau .docx.', 'error');
      return;
    }

    setUploading(true);
    try {
      if (currentApp.status === 'REVISION') {
        await resubmitProposalDocument(token, currentApp.id, selectedFile);
        toast('Revisi proposal berhasil dikirim ulang.');
      } else {
        await uploadProposalDocument(token, currentApp.id, selectedFile);
        toast('Draft proposal berhasil diunggah.');
      }
      setSelectedFile(null);
      await refetch();
      await loadTimeline(currentApp.id);
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Gagal mengunggah proposal.', 'error');
    } finally {
      setUploading(false);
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

  return (
    <section className="page-section" aria-label="Proposal dan Revisi">
      <Breadcrumb items={[{ label: 'Mahasiswa', to: '/mahasiswa' }, { label: 'Proposal & Revisi' }]} />
      <header className="page-header">
        <h1 className="page-title">Draft Proposal & Riwayat Revisi</h1>
        <p className="page-lead">
          Unggah draft proposal (PDF atau DOCX), kirim ulang berkas revisi, dan pantau riwayat
          tinjauan dosen/Kaprodi.
        </p>
      </header>

      {isLoading ? (
        <p className="loading-note">Memuat data pengajuan…</p>
      ) : error ? (
        <p className="error-note" role="alert">
          {error}
        </p>
      ) : applications.length === 0 ? (
        <Panel>
          <p className="panel__placeholder">
            Belum ada pengajuan. Ajukan judul Tugas Akhir terlebih dahulu di Dashboard Mahasiswa.
          </p>
        </Panel>
      ) : (
        <div style={{ display: 'grid', gap: '1.5rem' }}>
          <Panel title="Pilih Pengajuan">
            <Field label="Pengajuan Tugas Akhir">
              <Select
                value={selectedAppId}
                onChange={(event) => setSelectedAppId(event.target.value)}
              >
                {applications.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title} — {applicationStatusLabel(item.status)}
                  </option>
                ))}
              </Select>
            </Field>
            {currentApp ? (
              <div style={{ marginTop: '0.75rem', display: 'grid', gap: '0.35rem' }}>
                <div>
                  <strong>Status: </strong>
                  <StatusBadge status={currentApp.status} />
                </div>
                <p>
                  <strong>Pembimbing:</strong> {currentApp.lecturerName} ({currentApp.lecturerCode})
                </p>
                <p>{currentApp.proposalSummary}</p>
              </div>
            ) : null}
          </Panel>

          {currentApp && (currentApp.status === 'PENDING' || currentApp.status === 'REVISION') ? (
            <Panel
              title={
                currentApp.status === 'REVISION'
                  ? 'Kirim Ulang Dokumen Revisi (PDF / DOCX)'
                  : 'Upload Draft Proposal (PDF / DOCX)'
              }
            >
              <form className="form" noValidate onSubmit={(event) => void handleUpload(event)}>
                <Field
                  label="Berkas Proposal (.pdf atau .docx, maks 10 MB)"
                  hint="Tipe berkas divalidasi langsung dari isi biner di server."
                >
                  <input
                    className="form__input"
                    type="file"
                    accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)}
                    required
                  />
                </Field>
                <Button type="submit" disabled={uploading || selectedFile === null}>
                  {uploading
                    ? 'Mengunggah…'
                    : currentApp.status === 'REVISION'
                      ? 'Kirim Ulang Revisi'
                      : 'Upload Draft Proposal'}
                </Button>
              </form>
            </Panel>
          ) : null}

          <Panel title="Versi Dokumen Proposal">
            {loadingTimeline ? (
              <p className="loading-note">Memuat daftar dokumen…</p>
            ) : !timeline || timeline.documents.length === 0 ? (
              <p className="panel__placeholder">Belum ada dokumen yang diunggah.</p>
            ) : (
              <ul className="data-list">
                {timeline.documents.map((doc) => (
                  <li key={`${doc.version}-${doc.sha256}`}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '0.75rem',
                      }}
                    >
                      <span>
                        <strong>v{doc.version}</strong> ({doc.docType}) · {doc.originalFilename} ·{' '}
                        {(doc.sizeBytes / 1024).toFixed(1)} KB
                      </span>
                      <Button
                        variant="ghost"
                        onClick={() => void handleDownload(doc.documentId, doc.originalFilename)}
                      >
                        Unduh
                      </Button>
                    </div>
                    <span className="form__hint">
                      Diunggah {new Date(doc.createdAt).toLocaleString('id-ID')}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Riwayat Revisi & Timeline">
            {loadingTimeline ? (
              <p className="loading-note">Memuat riwayat revisi…</p>
            ) : !timeline || timeline.revisions.length === 0 ? (
              <p className="panel__placeholder">Belum ada permintaan revisi.</p>
            ) : (
              <ul className="data-list">
                {timeline.revisions.map((rev) => (
                  <li key={rev.id}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '0.75rem',
                      }}
                    >
                      <strong>{rev.reason}</strong>
                      <StatusBadge status={rev.status} />
                    </div>
                    <span className="form__hint">
                      Diminta oleh {rev.requesterIdentifier ?? '-'} pada{' '}
                      {new Date(rev.requestedAt).toLocaleString('id-ID')}
                      {rev.resolvedAt
                        ? ` · Diselesaikan ${new Date(rev.resolvedAt).toLocaleString('id-ID')}`
                        : ''}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      )}
    </section>
  );
}
