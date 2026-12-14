import { useState, type FormEvent } from 'react';

import { ConfirmModal, Modal } from '../components/Modal';
import { Table } from '../components/Table';
import { toast } from '../components/Toast';
import { Breadcrumb, Button, Field, Input, Panel, StatusBadge } from '../components/ui';
import { useAuth } from '../features/auth/AuthContext';
import { useApiSimple } from '../hooks/useApi';
import {
  ApiClientError,
  createStudent,
  fetchStudentPage,
  updateStudent,
  type StudentListItem,
} from '../services/api';

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiClientError ? error.message : fallback;
}

export function KaprodiMahasiswa() {
  const { token } = useAuth();
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'true' | 'false'>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StudentListItem | null>(null);
  const [identifier, setIdentifier] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmToggle, setConfirmToggle] = useState<StudentListItem | null>(null);

  const {
    data: students,
    isLoading,
    error,
    refetch,
  } = useApiSimple<StudentListItem[]>(async () => {
    if (token === null) return [];
    const page = await fetchStudentPage(token, { page: 1, limit: 100 });
    return page?.data ? [...page.data] : [];
  }, []);

  const filteredStudents = students.filter((student) => {
    if (statusFilter === 'true') return student.isActive;
    if (statusFilter === 'false') return !student.isActive;
    return true;
  });

  function openCreate(): void {
    setEditing(null);
    setIdentifier('');
    setName('');
    setPassword('');
    setModalOpen(true);
  }

  function openEdit(student: StudentListItem): void {
    setEditing(student);
    setIdentifier(student.identifier);
    setName(student.name);
    setPassword('');
    setModalOpen(true);
  }

  async function handleSave(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (token === null || submitting) return;
    const cleanId = identifier.trim();
    const cleanName = name.trim();
    if (cleanId.length < 3 || cleanName.length < 2) {
      toast('NIM minimal 3 karakter dan nama minimal 2 karakter.', 'error');
      return;
    }
    if (!editing && password.length < 8) {
      toast('Kata sandi akun baru minimal 8 karakter.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      if (editing) {
        await updateStudent(token, editing.id, {
          identifier: cleanId,
          name: cleanName,
        });
        toast('Akun mahasiswa berhasil diperbarui.');
      } else {
        await createStudent(token, {
          identifier: cleanId,
          name: cleanName,
          password,
        });
        toast('Akun mahasiswa baru berhasil dibuat.');
      }
      setModalOpen(false);
      setEditing(null);
      await refetch();
    } catch (err) {
      toast(errorMessage(err, 'Gagal menyimpan akun mahasiswa.'), 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleActive(student: StudentListItem): Promise<void> {
    if (token === null) return;
    try {
      await updateStudent(token, student.id, { isActive: !student.isActive });
      toast(
        student.isActive ? 'Akun mahasiswa dinonaktifkan.' : 'Akun mahasiswa diaktifkan kembali.',
      );
      setConfirmToggle(null);
      await refetch();
    } catch (err) {
      toast(errorMessage(err, 'Gagal mengubah status akun mahasiswa.'), 'error');
    }
  }

  return (
    <section className="page-section" aria-label="Daftar Mahasiswa">
      <Breadcrumb items={[{ label: 'Kaprodi', to: '/kaprodi' }, { label: 'Mahasiswa' }]} />
      <header className="page-header">
        <h1 className="page-title">Pengelolaan Akun Mahasiswa</h1>
        <p className="page-lead">
          Tambah akun mahasiswa, ubah identitas, atau aktifkan/nonaktifkan akses login.
        </p>
      </header>

      <div className="page-actions" style={{ justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <Button
            variant={statusFilter === 'ALL' ? 'primary' : 'ghost'}
            onClick={() => setStatusFilter('ALL')}
          >
            Semua ({students.length})
          </Button>
          <Button
            variant={statusFilter === 'true' ? 'primary' : 'ghost'}
            onClick={() => setStatusFilter('true')}
          >
            Aktif ({students.filter((s) => s.isActive).length})
          </Button>
          <Button
            variant={statusFilter === 'false' ? 'primary' : 'ghost'}
            onClick={() => setStatusFilter('false')}
          >
            Nonaktif ({students.filter((s) => !s.isActive).length})
          </Button>
        </div>
        <Button onClick={openCreate}>Tambah Mahasiswa</Button>
      </div>

      {isLoading ? (
        <p className="loading-note">Memuat data mahasiswa…</p>
      ) : error ? (
        <p className="error-note" role="alert">
          {error}
        </p>
      ) : (
        <Panel>
          <Table<StudentListItem>
            data={filteredStudents}
            pageSize={10}
            emptyMessage="Belum ada data mahasiswa."
            columns={[
              {
                header: 'No.',
                accessor: (_row, index) => index + 1,
                width: 60,
              },
              {
                header: 'NIM',
                accessor: (s) => s.identifier,
              },
              {
                header: 'Nama',
                accessor: (s) => s.name,
              },
              {
                header: 'Status',
                accessor: (s) => <StatusBadge status={s.isActive ? 'APPROVED' : 'REJECTED'} />,
              },
              {
                header: 'Aksi',
                accessor: (s) => (
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <Button variant="ghost" onClick={() => openEdit(s)}>
                      Edit
                    </Button>
                    <Button
                      variant={s.isActive ? 'danger' : 'accent'}
                      onClick={() => setConfirmToggle(s)}
                    >
                      {s.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                    </Button>
                  </div>
                ),
              },
            ]}
          />
        </Panel>
      )}

      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        title={editing ? 'Edit Akun Mahasiswa' : 'Tambah Akun Mahasiswa'}
      >
        <form noValidate onSubmit={(event) => void handleSave(event)}>
          <div className="modal__body">
            <Field label="NIM / ID Pengguna">
              <Input
                type="text"
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                required
              />
            </Field>
            <Field label="Nama Lengkap">
              <Input
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
            </Field>
            {!editing ? (
              <Field label="Kata Sandi Awal" hint="Minimal 8 karakter.">
                <Input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  minLength={8}
                />
              </Field>
            ) : null}
          </div>
          <div className="modal__actions">
            <Button
              variant="ghost"
              onClick={() => {
                setModalOpen(false);
                setEditing(null);
              }}
            >
              Batal
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Menyimpan…' : editing ? 'Simpan Perubahan' : 'Buat Akun'}
            </Button>
          </div>
        </form>
      </Modal>

      {confirmToggle !== null ? (
        <ConfirmModal
          open
          title={confirmToggle.isActive ? 'Nonaktifkan Akun' : 'Aktifkan Akun'}
          body={
            confirmToggle.isActive
              ? `Yakin menonaktifkan akun ${confirmToggle.name} (${confirmToggle.identifier})? Mahasiswa tidak dapat login hingga diaktifkan kembali.`
              : `Aktifkan kembali akun ${confirmToggle.name} (${confirmToggle.identifier})?`
          }
          onConfirm={() => void handleToggleActive(confirmToggle)}
          onCancel={() => setConfirmToggle(null)}
        />
      ) : null}
    </section>
  );
}
