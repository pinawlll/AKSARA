import { useState, type FormEvent } from 'react';

import { ConfirmModal, Modal } from '../components/Modal';
import { Table } from '../components/Table';
import { toast } from '../components/Toast';
import { Breadcrumb, Button, Field, Input, Panel } from '../components/ui';
import { useAuth } from '../features/auth/AuthContext';
import { useApiSimple } from '../hooks/useApi';
import {
  ApiClientError,
  createLecturer,
  deleteLecturer,
  fetchLecturers,
  updateLecturer,
  updateLecturerQuota,
} from '../services/api';
import type { LecturerQuota } from '../types/lecturer';

export function KaprodiDosen() {
  const { token } = useAuth();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<LecturerQuota | null>(null);
  const [lecturerCode, setLecturerCode] = useState('');
  const [name, setName] = useState('');
  const [capacity, setCapacity] = useState(5);
  const [expertiseText, setExpertiseText] = useState('');
  const [bio, setBio] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<LecturerQuota | null>(null);

  const {
    data: lecturers,
    isLoading,
    error,
    refetch,
  } = useApiSimple<LecturerQuota[]>(async () => {
    if (token === null) return [];
    return fetchLecturers(token);
  }, []);

  function openCreate(): void {
    setEditing(null);
    setLecturerCode('');
    setName('');
    setCapacity(5);
    setExpertiseText('');
    setBio('');
    setOpen(true);
  }

  function openEdit(lecturer: LecturerQuota): void {
    setEditing(lecturer);
    setLecturerCode(lecturer.lecturerCode);
    setName(lecturer.name);
    setCapacity(lecturer.capacity);
    setExpertiseText(lecturer.expertise.join(', '));
    setBio(lecturer.bio ?? '');
    setOpen(true);
  }

  async function save(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (token === null || submitting) return;
    if (!lecturerCode.trim() || !name.trim()) {
      toast('Kode dan nama dosen wajib diisi.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      if (editing) {
        const expertise = expertiseText
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean);
        await updateLecturer(token, editing.id, {
          lecturerCode: lecturerCode.trim(),
          name: name.trim(),
          expertise,
          bio: bio.trim() === '' ? null : bio.trim(),
        });
        if (capacity !== editing.capacity) {
          await updateLecturerQuota(token, editing.id, capacity);
        }
        toast('Data dan kapasitas kuota dosen berhasil diperbarui.');
      } else {
        await createLecturer(token, {
          lecturerCode: lecturerCode.trim(),
          name: name.trim(),
          capacity,
        });
        toast('Dosen baru berhasil ditambahkan.');
      }
      setOpen(false);
      setEditing(null);
      await refetch();
    } catch (err) {
      toast(
        err instanceof ApiClientError ? err.message : 'Gagal menyimpan data dosen.',
        'error',
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleDeleteClick(lecturer: LecturerQuota): void {
    if (lecturer.allocated > 0) {
      toast(
        `Tidak dapat menghapus ${lecturer.name} karena masih memiliki ${lecturer.allocated} alokasi aktif.`,
        'error',
      );
      return;
    }
    setConfirmDelete(lecturer);
  }

  async function executeDelete(lecturer: LecturerQuota): Promise<void> {
    if (token === null) return;
    try {
      await deleteLecturer(token, lecturer.id);
      toast('Dosen berhasil dihapus.');
      setConfirmDelete(null);
      await refetch();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Gagal menghapus dosen.', 'error');
    }
  }

  return (
    <section className="page-section" aria-label="Daftar Dosen">
      <Breadcrumb items={[{ label: 'Kaprodi', to: '/kaprodi' }, { label: 'Dosen' }]} />
      <header className="page-header">
        <h1 className="page-title">Pengelolaan Dosen & Kapasitas Kuota</h1>
        <p className="page-lead">
          Kelola profil dosen pembimbing dan kapasitas slot bimbingan (penurunan di bawah alokasi
          aktif ditolak oleh database).
        </p>
      </header>

      <div className="page-actions">
        <Button type="button" onClick={openCreate}>
          Tambah Dosen
        </Button>
      </div>

      {isLoading ? (
        <p className="loading-note">Memuat data dosen…</p>
      ) : error ? (
        <p className="error-note" role="alert">
          {error}
        </p>
      ) : (
        <Panel>
          <Table<LecturerQuota>
            data={lecturers}
            pageSize={10}
            emptyMessage="Belum ada data dosen."
            columns={[
              {
                header: 'No.',
                accessor: (_row, index) => index + 1,
                width: 60,
              },
              {
                header: 'Kode',
                accessor: (l) => l.lecturerCode,
              },
              {
                header: 'Nama',
                accessor: (l) => l.name,
              },
              {
                header: 'Kapasitas',
                accessor: (l) => l.capacity,
              },
              {
                header: 'Terisi',
                accessor: (l) => l.allocated,
              },
              {
                header: 'Sisa Kuota',
                accessor: (l) => `${l.remaining}`,
              },
              {
                header: 'Aksi',
                accessor: (l) => (
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <Button type="button" variant="ghost" onClick={() => openEdit(l)}>
                      Edit
                    </Button>
                    <Button type="button" variant="danger" onClick={() => handleDeleteClick(l)}>
                      Hapus
                    </Button>
                  </div>
                ),
              },
            ]}
          />
        </Panel>
      )}

      {confirmDelete !== null ? (
        <ConfirmModal
          open
          title="Hapus Dosen"
          body={`Yakin ingin menghapus ${confirmDelete.name} (${confirmDelete.lecturerCode})?`}
          onConfirm={() => void executeDelete(confirmDelete)}
          onCancel={() => setConfirmDelete(null)}
        />
      ) : null}

      <Modal
        open={open}
        onClose={() => {
          setOpen(false);
          setEditing(null);
        }}
        title={editing ? 'Edit Dosen & Kuota' : 'Tambah Dosen'}
      >
        <form noValidate onSubmit={(event) => void save(event)}>
          <div className="modal__body">
            <Field label="Kode Dosen">
              <Input
                type="text"
                value={lecturerCode}
                onChange={(event) => setLecturerCode(event.target.value)}
                required
              />
            </Field>
            <Field label="Nama Dosen">
              <Input
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
            </Field>
            <Field
              label="Kapasitas Slot"
              hint={
                editing
                  ? `Saat ini teralokasi: ${editing.allocated} mahasiswa.`
                  : 'Jumlah slot bimbingan awal (0–1000).'
              }
            >
              <Input
                type="number"
                value={capacity}
                onChange={(event) => setCapacity(Number(event.target.value) || 0)}
                required
                min={0}
                max={1000}
              />
            </Field>
            {editing ? (
              <>
                <Field label="Bidang Keahlian (pisahkan koma)">
                  <Input
                    type="text"
                    value={expertiseText}
                    onChange={(event) => setExpertiseText(event.target.value)}
                    placeholder="Contoh: Rekayasa Perangkat Lunak, Kecerdasan Buatan"
                  />
                </Field>
                <Field label="Bio Singkat">
                  <textarea
                    className="form__input"
                    rows={3}
                    value={bio}
                    onChange={(event) => setBio(event.target.value)}
                  />
                </Field>
              </>
            ) : null}
          </div>
          <div className="modal__actions">
            <Button
              variant="ghost"
              onClick={() => {
                setOpen(false);
                setEditing(null);
              }}
            >
              Batal
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Menyimpan…' : editing ? 'Simpan' : 'Tambah'}
            </Button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
