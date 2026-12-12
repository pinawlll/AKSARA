# Bukti T16 — API penolakan pengajuan

**Tanggal:** 2026-12-12  
**Cakupan:** penolakan PENDING oleh KAPRODI, row lock, alasan 3–500 karakter setelah trim, metadata reviewer/waktu, status terminal, pengajuan ulang, dan kuota tetap.

## Implementasi

- `server/src/models/application.ts`: tipe hasil penolakan.
- `server/src/repositories/applicationRepository.ts`: lock baris aplikasi `FOR UPDATE`, query status alokasi sesudah lock pada statement baru, dan update metadata penolakan pada koneksi transaksi yang sama.
- `server/src/services/applicationService.ts`: validasi status PENDING, konflik `409 APPLICATION_NOT_PENDING`, transaksi commit/rollback.
- `server/src/controllers/applicationController.ts` dan `server/src/routes/applications.ts`: `POST /api/v1/applications/:id/reject`, hanya KAPRODI.
- `server/tests/integration/applicationReject.test.ts`: integration test terhadap Express dan PostgreSQL test nyata.
- `README.md`: dokumentasi payload dan respons.

## Siklus RED–GREEN dan hasil aktual

- RED: sebelum route ditambahkan, keempat test mendapat 404; acceptance mengharapkan 200, 400, 409, 403, atau 404 sesuai kasus.
- GREEN fokus: `npm test --workspace server -- tests/integration/applicationReject.test.ts` — 1 file, 4/4 test lulus.
- Cakupan: penolakan PENDING mengisi reviewer/waktu/alasan dan tidak mengubah jumlah alokasi; mahasiswa dapat submit ulang; alasan kosong/pendek/terlalu panjang ditolak tanpa perubahan state; APPROVED dan REJECTED terminal; role, UUID, serta resource hilang dipetakan benar.
- Verifikasi akhir `npm run verify && npm run build` lulus:
  - lint, format check, typecheck server/client lulus.
  - Server: 10 file, 64/64 test lulus; client: 1 file, 10/10 test lulus.
  - Build TypeScript server dan build Vite client lulus (36 modul).

## Batas verifikasi

- Forced transaction failure dan rollback terkontrol dijadwalkan pada T27.
- Race reject vs approve dan submit paralel diuji pada T26.
- Integrasi UI reject menyusul pada T17/T28.
