# Bukti T18 — Dashboard Kaprodi dan manajemen dosen

Tanggal: 2026-12-12
Cakupan: ringkasan jumlah pengajuan PENDING dan total alokasi/kapasitas, daftar pengajuan, daftar dosen/kuota, tambah dosen, edit kode/nama, ubah kapasitas, konflik bisnis, serta pemuatan ulang data setelah mutasi.

Perubahan:
- client/src/pages/KaprodiDashboard.tsx: dashboard memakai endpoint daftar pengajuan Kaprodi dan kuota; form pengelolaan dosen dan kapasitas dengan loading, success, validation, dan API conflict states.
- client/src/services/api.ts: typed calls untuk daftar pengajuan Kaprodi, create lecturer, update lecturer, dan update quota.
- client/tests/kaprodi-dashboard.test.tsx: test dashboard, create + refetch, edit + refetch, serta konflik penurunan kuota.
- README.md: ringkasan status UI terbaru.

Hasil verifikasi aktual:
- RED: test fokus awal menunjukkan placeholder Kaprodi tidak memuat proposal, kuota, atau kontrol pengelolaan yang diwajibkan.
- GREEN fokus: npm test --workspace client -- --run tests/kaprodi-dashboard.test.tsx — 1 file, 2/2 lulus.
- npm run verify — lulus: ESLint, Prettier, typecheck; server 10 file/64 test; client 3 file/15 test.
- npm run build — lulus: server TypeScript; Vite mengubah 36 modul dan build produksi berhasil.
- git diff --check — lulus.

Batas verifikasi:
- UI test memakai fetch mock; endpoint pengelolaan dosen/kuota memiliki integration tests PostgreSQL dari T13, dan daftar pengajuan/kuota dari T12/T15.
- Browser E2E langsung masih dijadwalkan pada T28. Aksi approve/reject belum termasuk T18 dan dikerjakan dalam T20.
