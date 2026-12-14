import { useCallback, useEffect, useState, type FormEvent } from 'react';

import { Panel } from '../components/ui';
import { applicationStatusLabel } from '../features/applications/statusLabel';
import { useAuth } from '../features/auth/AuthContext';
import {
  ApiClientError,
  fetchLecturers,
  fetchMyApplications,
  submitApplication,
} from '../services/api';
import type { ApplicationListItem } from '../types/application';
import type { LecturerQuota } from '../types/lecturer';

function messageFrom(error: unknown): string {
  return error instanceof ApiClientError ? error.message : 'Terjadi kesalahan. Silakan coba lagi.';
}

export function StudentDashboard() {
  const { user, token } = useAuth();
  const [lecturers, setLecturers] = useState<LecturerQuota[]>([]);
  const [applications, setApplications] = useState<ApplicationListItem[]>([]);
  const [title, setTitle] = useState('');
  const [proposalSummary, setProposalSummary] = useState('');
  const [lecturerId, setLecturerId] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');

  const loadData = useCallback(async () => {
    if (token === null) return;
    setLoading(true);
    setLoadError('');
    try {
      const [quota, history] = await Promise.all([
        fetchLecturers(token),
        fetchMyApplications(token),
      ]);
      setLecturers(quota);
      setApplications(history);
      setLecturerId((current) => current || quota[0]?.id || '');
    } catch (error) {
      setLoadError(messageFrom(error));
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setFormError('');
    setNotice('');
    const cleanTitle = title.trim();
    const cleanSummary = proposalSummary.trim();
    if (cleanTitle.length < 5 || cleanTitle.length > 200) {
      setFormError('Judul harus minimal 5 dan maksimal 200 karakter.');
      return;
    }
    if (cleanSummary.length < 20 || cleanSummary.length > 5000) {
      setFormError('Ringkasan proposal harus minimal 20 dan maksimal 5000 karakter.');
      return;
    }
    if (lecturerId === '') {
      setFormError('Pilih dosen pembimbing terlebih dahulu.');
      return;
    }
    if (token === null) return;
    setSubmitting(true);
    try {
      await submitApplication(token, {
        title: cleanTitle,
        proposalSummary: cleanSummary,
        lecturerId,
      });
      setNotice('Pengajuan berhasil dikirim dengan status Menunggu.');
      setTitle('');
      setProposalSummary('');
      await loadData();
    } catch (error) {
      setFormError(messageFrom(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="dashboard" aria-labelledby="student-title">
      <header className="dashboard__header">
        <p className="dashboard__eyebrow">Ruang Mahasiswa</p>
        <h1 id="student-title" className="dashboard__title">
          Dashboard Mahasiswa
        </h1>
        <p className="dashboard__lead">
          Selamat datang{user === null ? '' : `, ${user.name}`}. Pantau pengajuan Tugas Akhir dan
          pilihan dosen pembimbing.
        </p>
      </header>
      {loadError ? (
        <p className="form-error" role="alert">
          {loadError}
        </p>
      ) : null}
      {loading ? <p role="status">Memuat data…</p> : null}
      <div className="dashboard__grid" style={{ gridTemplateColumns: '1fr', gap: '1.5rem' }}>
        <Panel aria-labelledby="application-form-title">
          <h2 className="panel__title" id="application-form-title">
            Ajukan Tugas Akhir
          </h2>
          {formError ? (
            <p className="form-error" role="alert">
              {formError}
            </p>
          ) : null}
          {notice ? (
            <p className="notice" role="status">
              {notice}
            </p>
          ) : null}
          <form className="form" noValidate onSubmit={(event) => void handleSubmit(event)}>
            <label className="form__field">
              <span className="form__label">Judul Tugas Akhir</span>
              <input
                className="form__input"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={200}
                required
              />
            </label>
            <label className="form__field">
              <span className="form__label">Ringkasan Proposal</span>
              <textarea
                className="form__input"
                value={proposalSummary}
                onChange={(event) => setProposalSummary(event.target.value)}
                minLength={20}
                maxLength={5000}
                rows={5}
                required
              />
            </label>
            <label className="form__field">
              <span className="form__label">Dosen Pembimbing</span>
              <select
                className="form__input"
                value={lecturerId}
                onChange={(event) => setLecturerId(event.target.value)}
                required
              >
                <option value="">Pilih dosen</option>
                {lecturers.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} ({item.remaining} slot tersisa)
                  </option>
                ))}
              </select>
            </label>
            {lecturers.find((item) => item.id === lecturerId)?.remaining === 0 ? (
              <p className="form__hint">
                Kuota dosen tersebut penuh. Pengajuan tetap dapat dikirim, tetapi persetujuan
                membutuhkan slot tersedia.
              </p>
            ) : null}
            <button
              className="button button--primary button--block"
              type="submit"
              disabled={submitting || loading || lecturers.length === 0}
            >
              {submitting ? 'Mengirim…' : 'Kirim Pengajuan'}
            </button>
          </form>
        </Panel>
        <Panel aria-labelledby="student-quota-title">
          <h2 className="panel__title" id="student-quota-title">
            Daftar dosen dan kuota
          </h2>
          {lecturers.length === 0 && !loading ? (
            <p className="panel__placeholder">Belum ada data dosen.</p>
          ) : null}
          <ul className="data-list">
            {lecturers.map((item) => (
              <li key={item.id}>
                <strong>{item.name}</strong>
                <span>
                  {item.allocated}/{item.capacity} terpakai · sisa {item.remaining}
                </span>
                <span className={`status ${item.remaining === 0 ? 'status--rejected' : ''}`}>
                  {item.remaining === 0 ? 'Penuh' : 'Tersedia'}
                </span>
                {item.expertise?.length > 0 && (
                  <span className="expertise-chip">Keahlian: {item.expertise.join(', ')}</span>
                )}
                {item.bio && <span className="bio-text">{item.bio}</span>}
              </li>
            ))}
          </ul>
        </Panel>
        <Panel aria-labelledby="student-status-title">
          <h2 className="panel__title" id="student-status-title">
            Riwayat pengajuan
          </h2>
          {applications.length === 0 && !loading ? (
            <p className="panel__placeholder">Belum ada pengajuan.</p>
          ) : null}
          <ul className="data-list">
            {applications.map((item) => (
              <li key={item.id}>
                <strong>{item.title}</strong>
                <span>{item.lecturerName}</span>
                <span className={`status status--${item.status.toLowerCase()}`}>
                  {applicationStatusLabel(item.status)}
                </span>
                {item.rejectionReason ? <p>Alasan penolakan: {item.rejectionReason}</p> : null}
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </section>
  );
}
