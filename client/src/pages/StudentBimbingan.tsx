import { useState, type FormEvent } from 'react';

import { Table } from '../components/Table';
import { toast } from '../components/Toast';
import { Breadcrumb, Button, Field, Input, Panel, Select, StatusBadge } from '../components/ui';
import { useAuth } from '../features/auth/AuthContext';
import { useApiSimple } from '../hooks/useApi';
import {
  ApiClientError,
  createStudentLogbook,
  downloadProtectedFile,
  fetchMyAllocation,
  fetchMyLogbooks,
  fetchMyReadiness,
  requestSemproReadiness,
  requestSidangReadiness,
  uploadRawDocument,
  type BimbinganLogbookItem,
  type LogbookStage,
  type MyAllocationInfo,
  type SemproSidangReadiness,
} from '../services/api';

interface BimbinganData {
  readonly allocation: MyAllocationInfo | null;
  readonly logbooks: readonly BimbinganLogbookItem[];
  readonly readiness: SemproSidangReadiness | null;
}

const STAGES: readonly LogbookStage[] = [
  'BAB_1',
  'BAB_2',
  'BAB_3',
  'BAB_4',
  'BAB_5',
  'SEMPRO',
  'SIDANG',
];

export function StudentBimbingan() {
  const { token } = useAuth();
  const [bimbinganDate, setBimbinganDate] = useState(new Date().toISOString().slice(0, 10));
  const [progressStage, setProgressStage] = useState<LogbookStage>('BAB_1');
  const [topic, setTopic] = useState('');
  const [notes, setNotes] = useState('');
  const [attachment, setAttachment] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [readinessNotes, setReadinessNotes] = useState('');

  const { data, isLoading, error, refetch } = useApiSimple<BimbinganData>(
    async () => {
      if (token === null) return { allocation: null, logbooks: [], readiness: null };
      const allocation = await fetchMyAllocation(token);
      if (allocation === null) {
        return { allocation: null, logbooks: [], readiness: null };
      }
      const [logbooks, readiness] = await Promise.all([
        fetchMyLogbooks(token),
        fetchMyReadiness(token),
      ]);
      return { allocation, logbooks, readiness };
    },
    { allocation: null, logbooks: [], readiness: null },
  );

  async function handleCreateLogbook(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (token === null || submitting) return;
    if (topic.trim().length < 2) {
      toast('Topik bimbingan wajib diisi.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      let documentId: string | null = null;
      if (attachment !== null) {
        const uploaded = await uploadRawDocument(token, attachment);
        documentId = uploaded.id;
      }
      await createStudentLogbook(token, {
        bimbinganDate,
        progressStage,
        topic: topic.trim(),
        notes: notes.trim() === '' ? null : notes.trim(),
        documentId,
      });
      toast('Jadwal & logbook bimbingan berhasil dikirim.');
      setTopic('');
      setNotes('');
      setAttachment(null);
      await refetch();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Gagal menyimpan logbook.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRequestSempro(): Promise<void> {
    if (token === null || data.allocation === null || submitting) return;
    setSubmitting(true);
    try {
      await requestSemproReadiness(
        token,
        data.allocation.id,
        readinessNotes.trim() === '' ? null : readinessNotes.trim(),
      );
      toast('Pengajuan kesiapan Sempro berhasil dikirim.');
      setReadinessNotes('');
      await refetch();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Gagal mengajukan Sempro.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRequestSidang(): Promise<void> {
    if (token === null || data.allocation === null || submitting) return;
    setSubmitting(true);
    try {
      await requestSidangReadiness(
        token,
        data.allocation.id,
        readinessNotes.trim() === '' ? null : readinessNotes.trim(),
      );
      toast('Pengajuan kesiapan Sidang berhasil dikirim.');
      setReadinessNotes('');
      await refetch();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Gagal mengajukan Sidang.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDownloadDoc(docId: string): Promise<void> {
    if (token === null) return;
    try {
      await downloadProtectedFile(token, `/documents/${docId}`, `lampiran-logbook-${docId}.pdf`);
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Gagal mengunduh lampiran.', 'error');
    }
  }

  const approvedStages = new Set(
    data.logbooks.filter((item) => item.status === 'APPROVED').map((item) => item.progressStage),
  );

  return (
    <section className="page-section" aria-label="Bimbingan dan Progres Tugas Akhir">
      <Breadcrumb
        items={[{ label: 'Mahasiswa', to: '/mahasiswa' }, { label: 'Bimbingan & Progres' }]}
      />
      <header className="page-header">
        <h1 className="page-title">Jadwal Bimbingan, Logbook & Progres TA</h1>
        <p className="page-lead">
          Ajukan jadwal bimbingan, catat logbook BAB I–V, dan ajukan kesiapan Sempro atau Sidang.
        </p>
      </header>

      {isLoading ? (
        <p className="loading-note">Memuat data bimbingan…</p>
      ) : error ? (
        <p className="error-note" role="alert">
          {error}
        </p>
      ) : data.allocation === null ? (
        <Panel>
          <p className="panel__placeholder">
            Anda belum memiliki alokasi dosen pembimbing yang disetujui. Fitur bimbingan dan progres
            tersedia setelah pengajuan disetujui Kaprodi.
          </p>
        </Panel>
      ) : (
        <div style={{ display: 'grid', gap: '1.5rem' }}>
          <Panel title="Pembimbing Aktif & Progres Tahapan">
            <p>
              <strong>Judul:</strong> {data.allocation.title}
            </p>
            <p>
              <strong>Dosen Pembimbing:</strong> {data.allocation.lecturerName} (
              {data.allocation.lecturerCode}) · Slot #{data.allocation.slotNo}
            </p>
            <div className="stat-grid" style={{ marginTop: '1rem' }}>
              {(['BAB_1', 'BAB_2', 'BAB_3', 'BAB_4', 'BAB_5'] as const).map((stage) => (
                <div key={stage} className={`stat ${approvedStages.has(stage) ? 'stat--approved' : ''}`}>
                  <span className="stat__value">{approvedStages.has(stage) ? 'OK' : '—'}</span>
                  <span className="stat__label">{stage.replace('_', ' ')}</span>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title="Ajukan Jadwal & Catat Logbook Bimbingan">
            <form className="form" noValidate onSubmit={(event) => void handleCreateLogbook(event)}>
              <Field label="Tanggal Bimbingan">
                <Input
                  type="date"
                  value={bimbinganDate}
                  onChange={(event) => setBimbinganDate(event.target.value)}
                  required
                />
              </Field>
              <Field label="Tahap Progres">
                <Select
                  value={progressStage}
                  onChange={(event) => setProgressStage(event.target.value as LogbookStage)}
                >
                  {STAGES.map((stage) => (
                    <option key={stage} value={stage}>
                      {stage.replace('_', ' ')}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Topik / Agenda Bimbingan">
                <Input
                  type="text"
                  value={topic}
                  onChange={(event) => setTopic(event.target.value)}
                  placeholder="Contoh: Konsultasi BAB II Tinjauan Pustaka"
                  required
                />
              </Field>
              <Field label="Catatan Mahasiswa (opsional)">
                <textarea
                  className="form__input"
                  rows={3}
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                />
              </Field>
              <Field label="Lampiran Draft / Revisi (.pdf atau .docx, opsional)">
                <input
                  className="form__input"
                  type="file"
                  accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={(event) => setAttachment(event.target.files?.[0] ?? null)}
                />
              </Field>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Mengirim…' : 'Simpan Jadwal & Logbook'}
              </Button>
            </form>
          </Panel>

          <Panel title="Riwayat Jadwal & Logbook Bimbingan">
            <Table<BimbinganLogbookItem>
              data={data.logbooks}
              pageSize={10}
              emptyMessage="Belum ada catatan bimbingan."
              columns={[
                { header: 'Tanggal', accessor: (row) => row.bimbinganDate.slice(0, 10) },
                { header: 'Tahap', accessor: (row) => row.progressStage.replace('_', ' ') },
                { header: 'Topik', accessor: (row) => row.topic },
                { header: 'Status', accessor: (row) => <StatusBadge status={row.status} /> },
                {
                  header: 'Catatan Dosen',
                  accessor: (row) => row.lecturerFeedback ?? '—',
                },
                {
                  header: 'Lampiran',
                  accessor: (row) =>
                    row.documentId ? (
                      <Button variant="ghost" onClick={() => void handleDownloadDoc(row.documentId!)}>
                        Unduh
                      </Button>
                    ) : (
                      '—'
                    ),
                },
              ]}
            />
          </Panel>

          <Panel title="Kesiapan Sempro & Sidang">
            <div className="stat-grid" style={{ marginBottom: '1rem' }}>
              <div className="stat">
                <span className="stat__label">Status Sempro</span>
                <div style={{ marginTop: '0.35rem' }}>
                  <StatusBadge status={data.readiness?.semproStatus ?? 'PENDING'} />
                </div>
                {data.readiness?.semproNotes ? (
                  <p className="form__hint">{data.readiness.semproNotes}</p>
                ) : null}
              </div>
              <div className="stat">
                <span className="stat__label">Status Sidang</span>
                <div style={{ marginTop: '0.35rem' }}>
                  <StatusBadge status={data.readiness?.sidangStatus ?? 'PENDING'} />
                </div>
                {data.readiness?.sidangNotes ? (
                  <p className="form__hint">{data.readiness.sidangNotes}</p>
                ) : null}
              </div>
            </div>

            <Field label="Catatan Pengajuan Kesiapan (opsional)">
              <Input
                type="text"
                value={readinessNotes}
                onChange={(event) => setReadinessNotes(event.target.value)}
                placeholder="Contoh: BAB I–III sudah lengkap dan disetujui"
              />
            </Field>
            <div className="page-actions" style={{ marginTop: '0.75rem' }}>
              <Button disabled={submitting} onClick={() => void handleRequestSempro()}>
                Ajukan Kesiapan Sempro
              </Button>
              <Button
                variant="accent"
                disabled={submitting || data.readiness?.semproStatus !== 'READY'}
                onClick={() => void handleRequestSidang()}
              >
                Ajukan Kesiapan Sidang
              </Button>
            </div>
          </Panel>
        </div>
      )}
    </section>
  );
}
