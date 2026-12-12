# Bukti T20 — Daftar alokasi dan UI review dua peran

Tanggal: 2026-12-12
Cakupan: API alokasi khusus Kaprodi, peninjauan PENDING, persetujuan/penolakan dengan konfirmasi, konflik 409/refetch, daftar alokasi, dan status APPROVED di riwayat mahasiswa.

Perubahan:
- server/src/models/allocation.ts, server/src/repositories/allocationRepository.ts, server/src/services/allocationService.ts, server/src/controllers/allocationController.ts, server/src/routes/allocations.ts, server/src/routes/index.ts: GET /api/v1/allocations dengan pagination, detail mahasiswa/dosen/slot/approver, KAPRODI-only.
- client/src/types/allocation.ts dan client/src/types/application.ts: model response.
- client/src/services/api.ts: list allocations, approve, reject.
- client/src/pages/KaprodiDashboard.tsx: queue pengajuan, confirmation approve/reject, alasan reject, tampilkan allocation list, refetch setelah sukses atau 409.
- client/src/styles/global.css: gaya daftar, status, dan aksi review.
- client/tests/kaprodi-dashboard.test.tsx, client/tests/student-dashboard.test.tsx, server/tests/integration/allocations.test.ts: coverage UI dan integration PostgreSQL.
- README.md: dokumentasi endpoint allocation dan workflow approval.

Hasil verifikasi aktual:
- RED API: GET /api/v1/allocations menerima 404 sebelum endpoint ada.
- RED UI: test interaksi tidak menemukan tombol Setujui/Tolak sebelum review UI tersedia.
- Test fokus API: 1 file, 2/2 PASS; test fokus client: Kaprodi 4/4 dan Student dashboard 4/4 PASS.
- npm run verify — lulus: lint, format check, typecheck; server 12 file/70 test, client 3 file/18 test.
- npm run build — lulus: server TypeScript dan Vite production build (36 modul).
- git diff --check — lulus sebelum pembaruan checklist.
- Integration API membuktikan list allocation berisi student, lecturer, slot dan approver, role 401/403, serta riwayat mahasiswa berubah menjadi APPROVED sesudah approve.
- UI test membuktikan konfirmasi approve/reject, reason payload, refetch setelah QUOTA_FULL, dan allocation tampil setelah sukses.

Batas verifikasi:
- UI test memakai fetch mock; endpoint list memakai PostgreSQL test nyata.
- Alur browser E2E menyeluruh masih T28.
- T21 adalah HUMAN REVIEW wajib atas transaksi/keamanan; belum ada persetujuan pemilik proyek.
