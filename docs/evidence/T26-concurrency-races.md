# Bukti T26 — Race tambahan dan lock contention

Tanggal: 2026-12-12
Cakupan: double approve, approve-vs-reject, duplicate submit, approve-vs-quota reduction, unrelated lecturers in parallel, dan lock contention pada row lecturer.

Perubahan: `server/tests/integration/applicationRaces.test.ts` menambahkan PostgreSQL-backed API race tests dengan fixture unik/terisolasi dan cleanup per test. Fixture dibuat committed sebelum request; cleanup hanya menghapus IDs/lecturers yang dibuat test. Tidak ada production code change.

Hasil aktual:
- Test fokus `npm test --workspace server -- --run tests/integration/applicationRaces.test.ts`: 1 file, 6/6 PASS.
- Lock contention: transaction terpisah memegang row lecturer lock; approve request tidak selesai selama lock ditahan, lalu berhasil setelah commit.
- Double approve: satu 200, satu 409 `APPLICATION_NOT_PENDING`, satu allocation.
- Approve vs reject: tepat satu keputusan menang; response lainnya 409 `APPLICATION_NOT_PENDING`; database decision/allocation konsisten.
- Duplicate submit: satu 201, satu 409 `ACTIVE_APPLICATION_EXISTS`; satu OPEN application, nol allocation.
- Approve vs quota reduction: serialisasi menghasilkan salah satu dari dua keadaan sah (approval 200 + quota 409, atau quota 200 + approval `QUOTA_FULL`); kapasitas tidak dilanggar.
- Dosen berbeda: kedua approve berhasil 200 paralel.
- Semua race asserts menolak unexpected 5xx dan memeriksa SQL akhir/duplicate allocation.
- `npm run verify`: lulus; server 13 file/77 test, client 3 file/18 test; lint, format, typecheck lulus.
- `npm run build`: lulus; server/client build dan Vite 36 modul.

Temuan iterasi awal:
- Lock-wait polling via `pg_stat_activity` tidak mendeteksi waiter pada konfigurasi runtime ini walaupun request selesai 200 setelah lock dilepas; assertion diganti dengan memastikan response belum selesai saat koneksi terpisah masih memegang row lock, lalu succeeds after release.
- Cleanup awal tidak menghapus application baru yang dibuat lewat API submit; fixture cleanup diperluas mencakup semua application/allocation milik lecturer fixture. Fokus test kemudian lulus 6/6.

Batas verifikasi: forced transaction rollback setelah allocation insert dan failure tengah perubahan slots masih di T27; uji utama 20 putaran T25 terpisah dan sudah lulus.
