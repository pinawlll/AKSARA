# Bukti T23 — Tes langsung constraint database

Tanggal: 2026-12-12
Database: PostgreSQL test terisolasi melalui `createTestClient()` runtime role; seluruh kasus dibungkus transaksi dan rollback.

Perubahan: `server/tests/integration/applications.test.ts` menambahkan satu integration case yang menjalankan direct SQL terhadap constraints, memeriksa nama constraint/SQLSTATE, dan membandingkan snapshot tabel setelah setiap statement ditolak. Tidak ada production code/schema change.

Direct SQL rejection coverage:
- Slot yang tidak ada → `23503 allocations_slot_fk`.
- Slot yang telah teralokasi → `23505 allocations_slot_unique`.
- Student sudah teralokasi pada application lain → `23505 allocations_student_id_unique`.
- Student/lecturer tidak konsisten dengan application → `23503 allocations_application_consistency_fk`.
- Allocation pada application REJECTED → `23503 allocations_application_consistency_fk`.
- Hapus slot terisi → `23503 allocations_slot_fk`.

Setelah tiap kegagalan, snapshot jumlah applications, allocations, lecturer_slots, OPEN dan REJECTED tetap identik dengan keadaan sebelum operasi. Seluruh test fixture di-rollback pada akhir kasus.

Hasil aktual:
- `npm test --workspace server -- --run tests/integration/applications.test.ts` — 1 file, 11/11 PASS.
- `npm run verify` — lulus: lint, format check, typecheck; server 12 file/71 test, client 3 file/18 test.
- `npm run build` — server/client lulus; Vite mentransformasi 36 modul.
- `git diff --check` — lulus.

Batas verifikasi: concurrency, contention dan forced rollback pada boundary service transaksi tetap di T25–T27; test ini menguji constraint SQL langsung, bukan race API.
