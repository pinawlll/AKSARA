# Bukti T17 — Dashboard dan pengajuan mahasiswa

Tanggal: 2026-12-12
Cakupan: integrasi UI Mahasiswa dengan GET /lecturers, GET /applications/me, POST /applications; form judul/ringkasan/dosen, validasi, peringatan kuota penuh, riwayat/status/alasan reject.

Perubahan:
- client/src/pages/StudentDashboard.tsx: muat kuota serta riwayat dari API, tampilkan daftar dosen, form submit, warning ketika penuh, riwayat dan pesan status/alasan.
- client/src/services/api.ts dan client/src/types/{application,lecturer}.ts: fungsi API typed untuk daftar kuota, riwayat, dan submit.
- client/tests/student-dashboard.test.tsx: test interaksi dashboard, submit, warning penuh, validasi dan konflik API.

Hasil verifikasi aktual:
- RED: test dashboard yang sudah ada gagal karena dashboard hanya placeholder; dosen dan riwayat tidak ditemukan dan input form belum tersedia.
- GREEN fokus: npm test --workspace client -- --run tests/student-dashboard.test.tsx — 1 file, 3/3 lulus.
- npm run verify — lulus: ESLint, Prettier, typecheck; server 10 file/64 test; client 2 file/13 test.
- npm run build — lulus: server TypeScript; Vite mengubah 36 modul dan build produksi berhasil.
- git diff --check — lulus sebelum checklist diperbarui.

Batas verifikasi:
- UI test menggunakan fetch mock untuk API; API endpoint terkait sebelumnya diverifikasi dengan PostgreSQL nyata pada T12/T14/T15/T16.
- Browser E2E langsung masih dijadwalkan pada T28. Integrasi review Kaprodi/manajemen kuota belum termasuk T17.
