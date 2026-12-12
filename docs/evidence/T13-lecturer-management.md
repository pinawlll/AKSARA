# Bukti T13 — Pengelolaan dosen dan kuota

**Tanggal:** 2026-12-12  
**Cakupan:** tambah/edit dosen, kapasitas 0–1000, slot kuota dalam transaksi, penguncian lecturer, konflik kode duplikat, dan perlindungan alokasi aktif.

## Implementasi

- `server/src/db/transaction.ts`: satu koneksi PostgreSQL per transaksi; commit saat sukses, rollback saat error, release di `finally`.
- `server/src/repositories/lecturerAdminRepository.ts`: query parameterized untuk create/update, hitung slot/alokasi, lock `lecturers FOR UPDATE`, tambah rentang slot, hapus hanya slot kosong, dan baca kuota.
- `server/src/services/lecturerAdminService.ts`: orchestration transaksi; map kode dosen unik ke `409 LECTURER_CODE_EXISTS`; tolak penurunan di bawah alokasi dengan `409 QUOTA_BELOW_ALLOCATED`.
- `server/src/controllers/lecturerAdminController.ts` dan `server/src/routes/lecturers.ts`: `POST /lecturers`, `PATCH /lecturers/:id`, `PUT /lecturers/:id/quota`; hanya KAPRODI boleh mengubah.
- `server/tests/integration/lecturers.test.ts`: integration test Supertest terhadap Express dan PostgreSQL test nyata.
- `README.md`: kontrak API pengelolaan dosen dan kuota.

## Siklus RED–GREEN dan hasil aktual

- RED: sebelum endpoint admin tersedia, test POST, PATCH, dan PUT menerima 404 ketika mengharapkan 201/200.
- GREEN fokus: `npm test --workspace server -- tests/integration/lecturers.test.ts` — 1 file, 10/10 test lulus.
- Cakupan test: create dan slot awal 1..N, edit identitas tanpa mengubah kuota, kapasitas 0→1000→2→0, penolakan kode duplikat untuk create/update, penolakan kapasitas di bawah alokasi tanpa perubahan state, input kapasitas negatif/non-integer/>1000, role STUDENT ditolak 403, dan dua update kapasitas paralel terserialisasi dengan jumlah slot konsisten.
- Verifikasi akhir `npm run verify && npm run build` lulus:
  - lint, format check, typecheck server/client lulus.
  - Server: 7 file, 50/50 test lulus; client: 1 file, 10/10 test lulus.
  - Build TypeScript server dan build Vite client lulus (36 modul).

## Batas verifikasi

- Tes integrasi memakai PostgreSQL test nyata. UI manajemen dosen/kuota belum dibuat; itu termasuk T18.
- Forced failure di tengah transaksi slot/rollback khusus belum diuji di sini; cakupannya T27.
- Integration/API regression lintas seluruh FR dan audit keamanan masih menyusul pada T21–T29.
