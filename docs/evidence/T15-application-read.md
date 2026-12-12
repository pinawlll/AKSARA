# Bukti T15 — API riwayat dan review pengajuan

**Tanggal:** 2026-12-12  
**Cakupan:** riwayat mahasiswa, daftar Kaprodi dengan filter/pagination, detail dengan ownership guard, dan status yang diturunkan dari decision/alokasi.

## Implementasi

- `server/src/models/application.ts`: tipe status bisnis dan hasil list/detail beserta metadata pagination.
- `server/src/repositories/applicationRepository.ts`: satu query dasar bersama menurunkan status `REJECTED` / `APPROVED` / `PENDING`; list menggunakan filter terparameterisasi dan pagination.
- `server/src/services/applicationService.ts`: riwayat per student ID dari auth, daftar Kaprodi, dan akses detail melalui `assertCanAccessApplication`.
- `server/src/controllers/applicationController.ts` dan `server/src/routes/applications.ts`: `GET /applications/me`, `GET /applications`, `GET /applications/:id`, filter/pagination validation, dan pembatasan role.
- `server/tests/integration/applicationRead.test.ts`: integration test Supertest terhadap Express dan PostgreSQL test nyata.
- `README.md`: dokumentasi endpoint baca pengajuan dan parameter.

## Siklus RED–GREEN dan hasil aktual

- RED: sebelum route baca tersedia, keempat integration test menerima 404 pada endpoint yang diharapkan mengembalikan data/403.
- GREEN fokus: `npm test --workspace server -- tests/integration/applicationRead.test.ts` — 1 file, 4/4 test lulus.
- Cakupan: history mahasiswa hanya miliknya sendiri; status PENDING/APPROVED/REJECTED diturunkan; daftar Kaprodi memfilter APPROVED dan mem-paginate; detail pemilik/Kaprodi 200, mahasiswa lain 404; role list 403; query dan ID invalid 400; resource tidak ada 404.
- Verifikasi akhir `npm run verify && npm run build` lulus:
  - lint, format check, typecheck server/client lulus.
  - Server: 9 file, 60/60 test lulus; client: 1 file, 10/10 test lulus.
  - Build TypeScript server dan build Vite client lulus (36 modul).

## Batas verifikasi

- Full-suite run awal menemukan fixture test baca yang melakukan reset berulang; fixture dipindahkan ke setup sekali sebelum test. Full suite dijalankan ulang dan lulus.
- Reject API dan perubahan status melalui endpoint belum diimplementasikan (T16); test REJECTED memakai fixture database test.
- Browser UI dan regression lintas seluruh FR menyusul pada T17/T22/T28.
