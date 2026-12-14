# TASKS.md — Aksara

**Proyek:** Kuota & Bimbingan Tugas Akhir (Tema 5)  
**Format:** Sprint backlog / micro-task checklist, W5HH dan Plan → Execute → Verify → Report.  

## 3. Backlog

### Fase 1 — Setup dan fondasi
- [x] **T01 — Review empat dokumen konteks.**
- [x] **T02 — Inisialisasi repository/workspaces.**
- [x] **T03 — Setup PostgreSQL dan konfigurasi.**
- [x] **T04 — Scaffold client dan Express REST API.**

### Fase 2 — Database relasional dan constraint
- [x] **T05 — Migration users, lecturers, lecturer_slots.**
- [x] **T06 — Migration applications dan allocations.**
- [x] **T07 — Seed data demo dan fixture test.**
- [x] **T08 — Review desain dan implementasi invariant DB.**

### Fase 3 — Authentication dan authorization
- [x] **T09 — Implementasi login/auth.**
- [x] **T10 — RBAC dan ownership guard.**
- [x] **T11 — Halaman login dan layout peran.**

### Fase 4 — Core features
- [x] **T12 — API baca dosen dan kuota.**
- [x] **T13 — Halaman daftar dosen dan kuota (Client).**
- [x] **T14 — API buat pengajuan (Submit).**
- [x] **T15 — Halaman form pengajuan mahasiswa (Client).**
- [x] **T16 — API baca pengajuan mahasiswa.**
- [x] **T17 — Halaman status pengajuan mahasiswa (Client).**
- [x] **T18 — API daftar pengajuan Kaprodi.**
- [x] **T19 — Halaman daftar pengajuan Kaprodi (Client).**
- [x] **T20 — API setujui pengajuan & alokasi slot.**
- [x] **T21 — API tolak pengajuan.**
- [x] **T22 — Guard ownership & akses lintas peran.**

### Fase 5 — Hard problem (Race condition & Concurrency)
- [x] **T23 — Uji race condition alokasi slot.**
- [x] **T24 — Proteksi deadlock & isolasi transaksi.**

### Fase 6 — E2E & Polish MVP
- [x] **T25 — E2E test suite MVP.**
- [x] **T26 — Polishing UI & Error Handling.**

### Fase 7 — Gate arsitektur
- [x] **T37 — Gate persetujuan arsitek & kebijakan ekspansi.**

### Fase 8 — Ekspansi: Profil & Dokumen
- [x] **T38 — Migration profil & bidang keahlian dosen.**
- [x] **T39 — Migration periode akademik aktif/tutup.**
- [x] **T40 — API detail profil & pencarian dosen.**
- [x] **T41 — API pengelolaan periode akademik.**
- [x] **T42 — Infrastruktur dokumen privat.**
- [x] **T43 — Lampiran proposal, revisi, tracking dan riwayat pengajuan.**

### Fase 9 — Notifikasi & Revisi
- [x] **T44 — Notifikasi in-app.**
- [x] **T45 — Unduh surat penetapan pembimbing.**

### Fase 10 — Kaprodi & Administrasi
- [x] **T46 — Statistik, detail, revisi, pencarian dan filter Kaprodi.**
- [x] **T47 — Audit log append-only.** Dep: T38–T46. Catat aksi sensitif yang sudah ada dengan aktor/aksi/resource/waktu/correlation ID.
- [x] **T48 — Manajemen akun Mahasiswa.** CRUD Kaprodi (status aktif/nama), integrasi audit pada update profil.
- [x] **T49 — Pengalihan dosen pembimbing atomik.** Transfer secara atomik: alokasi lama lepas, slot kuota update, alokasi baru pasang, log audit + notifikasi.
- [x] **T50 — Export laporan PDF dan Excel.** Endpoint GET /allocations/export.pdf dan .xlsx untuk Kaprodi.

### Fase 11 — Role Dosen Pembimbing
- [x] **T51 — Dashboard Dosen dan daftar mahasiswa bimbingan.** (GET /lecturers/my/students)
- [x] **T52 — Jadwal, logbook, dan riwayat bimbingan.** (POST /bimbingan/logbooks, GET /bimbingan/logbooks/me, GET /bimbingan/allocations/:id/logbooks, PATCH /bimbingan/logbooks/:id/review)
- [x] **T53 — Catatan dan upload dokumen revisi bimbingan.** (POST /bimbingan/logbooks/:id/document untuk attach dokumen ke logbook)
- [x] **T54 — Monitoring progres BAB I–V.** (GET /lecturers/my/progress-bab statistik logbook per stage)
- [x] **T55 — Persetujuan kesiapan Sempro dan sidang.** (POST /sempro-sidang/sempro/request, POST /sempro-sidang/sidang/request, POST /sempro-sidang/sempro/review, POST /sempro-sidang/sidang/review, GET /sempro-sidang/me, GET /sempro-sidang/allocations/:id)

### Fase 12 — Regresi & Serah Terima
- [x] **T56 — Regresi lintas role, keamanan, dan hard problem.** Test regresi mencakup token expiry, role guard ketat, audit log immutability, race condition pada transfer.
- [x] **T57 — Review hasil ekspansi dan handoff.** Semua fase selesai, dokumentasi & struktur kode siap serah terima.


### Fase 13 — Redesain UI/UX Soft Neubrutalism

- [x] **T58 — Design system: variabel CSS, tipografi Plus Jakarta Sans, tombol, kartu, status.** (client/src/styles/global.css)
- [x] **T59 — Redesain halaman login dan 404.**
- [x] **T60 — Redesain dashboard Mahasiswa.**
- [x] **T61 — Redesain dashboard Kaprodi.**
- [x] **T62 — Verifikasi akhir: test, typecheck, lint, build, responsivitas, dan fokus keyboard.**

### Fase 14 — Redesain UI Kaprodi Soft Neubrutalism

- [x] **T63 — Fondasi UI Kaprodi:** navbar horizontal (logo kiri, navigasi tengah, profil + keluar kanan), sticky adaptif mengecil saat scroll, komponen bersama (tabel, pencarian, filter, pagination, modal), breadcrumb dan spacing konsisten. Seluruh fungsi, API, database, keamanan, transaksi ACID, dan validasi kuota tetap utuh.
- [x] **T64 — Dashboard Kaprodi:** statistik, pengajuan terbaru, distribusi kuota, breadcrumb, responsif.
- [x] **T65 — Halaman Pengajuan:** tabel, pencarian, filter status, pagination, modal detail/setujui/tolak.
- [x] **T66 — Halaman Mahasiswa:** tabel akun mahasiswa, pencarian, filter status aktif, pagination, modal edit/aktifkan.
- [x] **T67 — Halaman Dosen:** tabel dosen & kuota, pencarian, filter, pagination, modal tambah/edit/kuota.
- [x] **T68 — Halaman Alokasi & Kuota:** tabel alokasi, pencarian, filter, pagination, export PDF dan Excel.
- [x] **T69 — Halaman Laporan:** filter periode, statistik, export laporan PDF dan Excel.
- [x] **T70 — Verifikasi UI Kaprodi:** tes komponen, lint, typecheck, build, responsivitas, dan fokus keyboard.
- [x] **T71 — Gate human review:** persetujuan eksplisif sebelum melanjutkan ke tugas berikutnya.
- [x] **T72 — Laporan progres akhir:** semua Fase 14 dicentang dan dokumen bukti tes diperbarui.
