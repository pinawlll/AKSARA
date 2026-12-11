# Bukti T12 — API baca dosen dan kuota

**Tanggal:** 2026-12-12

**Cakupan:** `GET /api/v1/lecturers`, autentikasi, daftar seluruh dosen, hitungan kapasitas/alokasi dari PostgreSQL, sisa kuota, termasuk dosen tanpa slot.

## Implementasi

- `server/src/routes/lecturers.ts`: route hanya untuk request terautentikasi (mahasiswa maupun Kaprodi).
- `server/src/repositories/lecturerRepository.ts`: subquery agregat slot dan allocation dipisah agar JOIN tidak menggandakan hitungan; dosen tanpa slot tetap masuk lewat LEFT JOIN.
- `server/src/services/lecturerService.ts`: menghitung `remaining = capacity - allocated`.
- `server/src/controllers/lecturerController.ts`: membungkus hasil dalam `{ data: [...] }`.
- `server/tests/integration/lecturers.test.ts`: integration test melalui Supertest terhadap PostgreSQL test nyata.

## Siklus RED–GREEN dan verifikasi aktual

1. Sebelum route diimplementasikan, `npm test --workspace server -- tests/integration/lecturers.test.ts` gagal pada 3 kasus: endpoint belum terdaftar (404), sementara ekspektasi adalah 401 tanpa token dan 200 dengan token.
2. Setelah implementasi, test fokus tersebut lulus: 1 file, 3/3 test.
3. Setelah format dan integrasi akhir, `npm run verify && npm run build` lulus:
   - ESLint, Prettier, typecheck server/client lulus.
   - Test server: 7 file, 43/43 lulus; termasuk 3 test endpoint dosen.
   - Test client: 1 file, 10/10 lulus.
   - Build server dan client lulus; Vite mentransformasi 36 modul.

Kasus API yang diuji:

- Tanpa bearer token: 401 `UNAUTHORIZED`.
- STUDENT dan KAPRODI sama-sama dapat membaca daftar.
- Seed dosen A: kapasitas 5, teralokasi 4, sisa 1 (4/5).
- Dosen C tanpa slot/alokasi: 0/0/0 tetap dikembalikan.
- Setelah satu alokasi sah ditambahkan pada database test: dosen A 5/5/0.

Query kapasitas dan alokasi dihitung terpisah dari `lecturer_slots` serta `allocations`; tidak menambah counter kuota duplikat. Penambahan alokasi untuk kasus 5/5 hanya fixture di database test, bukan endpoint production.

## Batas verifikasi

API dibuktikan melalui integration test HTTP/Supertest ke Express dan PostgreSQL test nyata. Browser/UI integration untuk daftar dosen belum termasuk T12; itu bagian T17/T28. Perubahan fixture hanya pada database test yang di-reset sebelum test.
