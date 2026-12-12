# Bukti T19 — Persetujuan dan alokasi atomik

Tanggal: 2026-12-12
Cakupan: Kaprodi menyetujui pengajuan PENDING dengan mengalokasikan satu slot existing dalam satu transaksi; full/zero capacity dan approve ulang menghasilkan konflik tanpa perubahan parsial.

Perubahan:
- server/src/repositories/applicationRepository.ts: lock pengajuan, cek allocation pada query baru setelah lock, cari slot kosong, dan insert alokasi dengan approver/waktu menggunakan koneksi transaksi yang sama.
- server/src/services/applicationService.ts: urut lock pengajuan lalu dosen; query slot setelah lock dosen; QUOTA_FULL, APPLICATION_NOT_PENDING, SLOT_CONFLICT dan timeout terpetakan.
- server/src/controllers/applicationController.ts dan server/src/routes/applications.ts: POST /api/v1/applications/:id/approve khusus KAPRODI.
- server/src/models/application.ts: tipe respons ApprovedApplication.
- server/tests/integration/applicationApprove.test.ts: integration tests PostgreSQL melalui Express/Supertest.
- README.md: kontrak endpoint dan invariant approval.

Hasil verifikasi aktual:
- RED: test baru mendapat 404 sebelum route approval tersedia (4 acceptance cases gagal sesuai harapan).
- GREEN fokus: npm test --workspace server -- --run tests/integration/applicationApprove.test.ts — 1 file, 4/4 lulus.
- npm run verify — lulus: lint, format check, typecheck; server 11 file/68 test; client 3 file/15 test.
- npm run build — lulus: TypeScript server dan Vite production (36 modul).
- git diff --check — lulus.
- Tes normal memverifikasi allocation satu slot, approved_by/approved_at, kapasitas tak bertambah; kasus penuh dan kapasitas nol tetap OPEN tanpa allocation; approve kedua 409 tanpa alokasi tambahan.

Batas verifikasi:
- Race bersamaan/lock contention dijadwalkan pada T25–T26; forced rollback dijadwalkan pada T27.
- API test memakai PostgreSQL test nyata. Uji browser dan integrasi workflow UI termasuk T20/T28.
- T21 human review transaksi/keamanan masih wajib dan belum disetujui.
