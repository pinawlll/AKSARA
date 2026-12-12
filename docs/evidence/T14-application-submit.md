# Bukti T14 — API submit pengajuan

**Tanggal:** 2026-12-12  
**Cakupan:** submit oleh STUDENT, validasi judul/ringkasan/dosen, identitas dari token, insert OPEN/PENDING, konflik pengajuan aktif, dan perilaku saat kuota penuh.

## Implementasi

- `server/src/models/application.ts`: model hasil submit dengan status bisnis `PENDING`.
- `server/src/repositories/applicationRepository.ts`: INSERT terparameterisasi dan mapping row PostgreSQL.
- `server/src/services/applicationService.ts`: mapping partial unique index `applications_one_open_per_student` ke `409 ACTIVE_APPLICATION_EXISTS`, dan FK dosen ke `404 NOT_FOUND`.
- `server/src/controllers/applicationController.ts`: validasi Zod; `studentId` berasal dari `request.user`, bukan payload.
- `server/src/routes/applications.ts` dan `server/src/routes/index.ts`: `POST /api/v1/applications`, dibatasi ke role STUDENT setelah autentikasi.
- `server/tests/integration/applicationSubmit.test.ts`: integration test HTTP terhadap Express dan PostgreSQL test nyata.
- `README.md`: kontrak request dan aturan hasil submit.

## Siklus RED–GREEN dan hasil aktual

- RED: sebelum route dibuat, request submit valid mendapat 404 (ekspektasi 201); request invalid tidak mendapat validasi 400.
- GREEN fokus: `npm test --workspace server -- tests/integration/applicationSubmit.test.ts` — 1 file, 6/6 test lulus.
- Cakupan: status PENDING dan identity dari token diverifikasi terhadap DB; trim/validasi panjang judul 5–200 dan ringkasan 20–5000; ID dosen invalid 400 dan dosen tidak ada 404; duplikasi aktif 409 tanpa row tambahan; submit tetap PENDING saat kuota penuh tanpa alokasi; unauthenticated 401 dan KAPRODI 403.
- Verifikasi akhir `npm run verify && npm run build` lulus:
  - lint, format check, typecheck server/client lulus.
  - Server: 8 file, 56/56 test lulus; client: 1 file, 10/10 test lulus.
  - Build TypeScript server dan build Vite client lulus (36 modul).

## Batas verifikasi

- Test API menggunakan Supertest dan PostgreSQL test nyata; browser/UI submit belum dibuat (T17/T28).
- Riwayat, review, dan reject pengajuan belum termasuk (T15–T16).
- Race submit ganda paralel dan regresi lintas seluruh FR dijadwalkan untuk T22/T26.
