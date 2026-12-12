import { useCallback, useEffect, useState, type FormEvent } from 'react';

import { useAuth } from '../features/auth/AuthContext';
import type { AllocationListItem } from '../types/allocation';
import {
  ApiClientError,
  approveApplication,
  createLecturer,
  fetchAllocations,
  fetchKaprodiApplications,
  fetchLecturers,
  rejectApplication,
  updateLecturer,
  updateLecturerQuota,
  type KaprodiApplication,
} from '../services/api';
import type { LecturerQuota } from '../types/lecturer';

function messageFrom(error: unknown): string {
  return error instanceof ApiClientError ? error.message : 'Terjadi kesalahan. Silakan coba lagi.';
}

export function KaprodiDashboard() {
  const { user, token } = useAuth();
  const [lecturers, setLecturers] = useState<LecturerQuota[]>([]);
  const [applications, setApplications] = useState<KaprodiApplication[]>([]);
  const [allocations, setAllocations] = useState<AllocationListItem[]>([]);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [capacity, setCapacity] = useState('0');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editCode, setEditCode] = useState('');
  const [editName, setEditName] = useState('');
  const [capacityDrafts, setCapacityDrafts] = useState<Record<string, string>>({});

  const loadData = useCallback(async () => {
    if (token === null) return;
    setLoading(true);
    setLoadError('');
    try {
      const [quota, pending, committedAllocations] = await Promise.all([
        fetchLecturers(token),
        fetchKaprodiApplications(token),
        fetchAllocations(token),
      ]);
      setLecturers(quota);
      setApplications(pending);
      setAllocations(committedAllocations);
      setCapacityDrafts(Object.fromEntries(quota.map((item) => [item.id, String(item.capacity)])));
    } catch (error) {
      setLoadError(messageFrom(error));
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function create(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setFormError('');
    setNotice('');
    const initialCapacity = Number(capacity);
    if (
      !code.trim() ||
      !name.trim() ||
      !Number.isInteger(initialCapacity) ||
      initialCapacity < 0 ||
      initialCapacity > 1000
    ) {
      setFormError('Kode, nama, dan kapasitas 0–1000 wajib diisi dengan benar.');
      return;
    }
    if (token === null) return;
    setSaving(true);
    try {
      await createLecturer(token, {
        lecturerCode: code.trim(),
        name: name.trim(),
        capacity: initialCapacity,
      });
      setNotice('Dosen berhasil ditambahkan.');
      setCode('');
      setName('');
      setCapacity('0');
      await loadData();
    } catch (error) {
      setFormError(messageFrom(error));
    } finally {
      setSaving(false);
    }
  }

  async function edit(event: FormEvent<HTMLFormElement>, id: string): Promise<void> {
    event.preventDefault();
    setFormError('');
    setNotice('');
    if (!editCode.trim() || !editName.trim()) {
      setFormError('Kode dan nama dosen tidak boleh kosong.');
      return;
    }
    if (token === null) return;
    setSaving(true);
    try {
      await updateLecturer(token, id, { lecturerCode: editCode.trim(), name: editName.trim() });
      setNotice('Data dosen berhasil diperbarui.');
      setEditingId(null);
      await loadData();
    } catch (error) {
      setFormError(messageFrom(error));
    } finally {
      setSaving(false);
    }
  }

  async function saveQuota(id: string): Promise<void> {
    setFormError('');
    setNotice('');
    const target = Number(capacityDrafts[id]);
    if (!Number.isInteger(target) || target < 0 || target > 1000) {
      setFormError('Kapasitas harus berupa bilangan bulat 0–1000.');
      return;
    }
    if (token === null) return;
    setSaving(true);
    try {
      await updateLecturerQuota(token, id, target);
      setNotice('Kapasitas dosen berhasil diperbarui.');
      await loadData();
    } catch (error) {
      setFormError(messageFrom(error));
    } finally {
      setSaving(false);
    }
  }

  async function handleApprove(application: KaprodiApplication): Promise<void> {
    if (token === null || !window.confirm(`Setujui pengajuan “${application.title}”?`)) return;
    setFormError('');
    setNotice('');
    setSaving(true);
    try {
      await approveApplication(token, application.id);
      setNotice('Pengajuan berhasil disetujui.');
      await loadData();
    } catch (error) {
      setFormError(messageFrom(error));
      if (error instanceof ApiClientError && error.status === 409) await loadData();
    } finally {
      setSaving(false);
    }
  }

  async function handleReject(
    event: FormEvent<HTMLFormElement>,
    application: KaprodiApplication,
  ): Promise<void> {
    event.preventDefault();
    const reason = rejectionReason.trim();
    if (reason.length < 3 || reason.length > 500) {
      setFormError('Alasan penolakan harus 3–500 karakter.');
      return;
    }
    if (token === null || !window.confirm(`Tolak pengajuan “${application.title}”?`)) return;
    setFormError('');
    setNotice('');
    setSaving(true);
    try {
      await rejectApplication(token, application.id, reason);
      setNotice('Pengajuan berhasil ditolak.');
      setRejectingId(null);
      setRejectionReason('');
      await loadData();
    } catch (error) {
      setFormError(messageFrom(error));
      if (error instanceof ApiClientError && error.status === 409) await loadData();
    } finally {
      setSaving(false);
    }
  }

  const totalCapacity = lecturers.reduce((sum, item) => sum + item.capacity, 0);
  const totalAllocated = lecturers.reduce((sum, item) => sum + item.allocated, 0);

  return (
    <section className="dashboard" aria-labelledby="kaprodi-title">
      <header className="dashboard__header">
        <p className="dashboard__eyebrow">Ruang Ketua Program Studi</p>
        <h1 id="kaprodi-title" className="dashboard__title">
          Dashboard Kaprodi
        </h1>
        <p className="dashboard__lead">
          Selamat datang{user === null ? '' : `, ${user.name}`}. Tinjau pengajuan dan kelola
          kapasitas bimbingan dosen.
        </p>
      </header>
      {loadError ? (
        <p className="form-error" role="alert">
          {loadError}
        </p>
      ) : null}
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
      {loading ? <p role="status">Memuat data…</p> : null}
      <div className="dashboard__grid">
        <article className="panel">
          <h2 className="panel__title">Ringkasan</h2>
          <p>
            Pengajuan menunggu: <strong>{applications.length}</strong>
          </p>
          <p>
            Alokasi: <strong>{totalAllocated}</strong> / {totalCapacity}
          </p>
        </article>
        <article className="panel">
          <h2 className="panel__title">Pengajuan menunggu</h2>
          {applications.length === 0 && !loading ? (
            <p className="panel__placeholder">Tidak ada pengajuan yang menunggu.</p>
          ) : null}
          <ul className="data-list">
            {applications.map((item) => (
              <li key={item.id}>
                <strong>{item.title}</strong>
                <span>
                  {item.studentName} ({item.studentIdentifier}) · {item.lecturerName}
                </span>
                <span className="status status--pending">PENDING</span>
                <div className="review-actions">
                  <button
                    className="button button--primary"
                    type="button"
                    disabled={saving}
                    onClick={() => void handleApprove(item)}
                  >
                    Setujui
                  </button>
                  <button
                    className="button button--ghost"
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      setRejectingId(item.id);
                      setRejectionReason('');
                    }}
                  >
                    Tolak
                  </button>
                </div>
                {rejectingId === item.id ? (
                  <form
                    className="form"
                    noValidate
                    onSubmit={(event) => void handleReject(event, item)}
                  >
                    <label className="form__field">
                      <span className="form__label">Alasan penolakan {item.title}</span>
                      <textarea
                        className="form__input"
                        rows={3}
                        maxLength={500}
                        value={rejectionReason}
                        onChange={(event) => setRejectionReason(event.target.value)}
                        required
                      />
                    </label>
                    <button className="button button--primary" type="submit" disabled={saving}>
                      Konfirmasi Penolakan
                    </button>
                    <button
                      className="button button--ghost"
                      type="button"
                      onClick={() => setRejectingId(null)}
                    >
                      Batal
                    </button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        </article>
        <article className="panel" aria-labelledby="allocation-list-title">
          <h2 className="panel__title" id="allocation-list-title">
            Daftar alokasi aktif
          </h2>
          {allocations.length === 0 && !loading ? (
            <p className="panel__placeholder">Belum ada mahasiswa teralokasi.</p>
          ) : null}
          <ul className="data-list">
            {allocations.map((item) => (
              <li key={item.id}>
                <strong>{item.studentName}</strong>
                <span>{item.title}</span>
                <span>
                  {item.lecturerName} · Slot {item.slotNo}
                </span>
              </li>
            ))}
          </ul>
        </article>
        <article className="panel">
          <h2 className="panel__title">Tambah dosen</h2>
          <form className="form" noValidate onSubmit={(event) => void create(event)}>
            <label className="form__field">
              <span className="form__label">Kode Dosen</span>
              <input
                className="form__input"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                required
              />
            </label>
            <label className="form__field">
              <span className="form__label">Nama Dosen</span>
              <input
                className="form__input"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
            </label>
            <label className="form__field">
              <span className="form__label">Kapasitas Awal</span>
              <input
                className="form__input"
                type="number"
                min="0"
                max="1000"
                step="1"
                value={capacity}
                onChange={(event) => setCapacity(event.target.value)}
                required
              />
            </label>
            <button className="button button--primary" type="submit" disabled={saving || loading}>
              {saving ? 'Menyimpan…' : 'Tambah Dosen'}
            </button>
          </form>
        </article>
        <article className="panel">
          <h2 className="panel__title">Dosen dan kapasitas</h2>
          {lecturers.length === 0 && !loading ? (
            <p className="panel__placeholder">Belum ada data dosen.</p>
          ) : null}
          <ul className="data-list">
            {lecturers.map((item) => (
              <li key={item.id}>
                <strong>
                  {item.name} ({item.lecturerCode})
                </strong>
                <span>
                  {item.allocated}/{item.capacity} terpakai · sisa {item.remaining}
                </span>
                {editingId === item.id ? (
                  <form className="form" noValidate onSubmit={(event) => void edit(event, item.id)}>
                    <label className="form__field">
                      <span className="form__label">Kode Dosen</span>
                      <input
                        className="form__input"
                        value={editCode}
                        onChange={(event) => setEditCode(event.target.value)}
                      />
                    </label>
                    <label className="form__field">
                      <span className="form__label">Nama Dosen</span>
                      <input
                        className="form__input"
                        value={editName}
                        onChange={(event) => setEditName(event.target.value)}
                      />
                    </label>
                    <button className="button button--primary" type="submit" disabled={saving}>
                      Simpan Perubahan
                    </button>
                    <button
                      className="button button--ghost"
                      type="button"
                      onClick={() => setEditingId(null)}
                    >
                      Batal
                    </button>
                  </form>
                ) : (
                  <button
                    className="button button--ghost"
                    type="button"
                    aria-label={`Edit ${item.name}`}
                    onClick={() => {
                      setEditingId(item.id);
                      setEditCode(item.lecturerCode);
                      setEditName(item.name);
                    }}
                  >
                    Edit
                  </button>
                )}
                <label className="form__field">
                  <span className="form__label">Kapasitas {item.lecturerCode}</span>
                  <input
                    className="form__input"
                    type="number"
                    min="0"
                    max="1000"
                    step="1"
                    value={capacityDrafts[item.id] ?? item.capacity}
                    onChange={(event) =>
                      setCapacityDrafts((current) => ({
                        ...current,
                        [item.id]: event.target.value,
                      }))
                    }
                  />
                </label>
                <button
                  className="button button--ghost"
                  type="button"
                  disabled={saving}
                  onClick={() => void saveQuota(item.id)}
                >
                  Simpan Kuota {item.lecturerCode}
                </button>
              </li>
            ))}
          </ul>
        </article>
      </div>
    </section>
  );
}
