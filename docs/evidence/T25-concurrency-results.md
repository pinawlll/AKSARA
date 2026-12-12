# Bukti T25 — Uji utama concurrency kuota 4/5

Tanggal: 2026-12-12
Perintah aktual: `NODE_ENV=test npm run test:concurrency --workspace server -- --rounds=20`
Output mentah tiap putaran: `docs/evidence/T25-concurrency-runner-output.txt`.

Hasil aktual:
- Seluruh 20 putaran menggunakan fixture terisolasi PostgreSQL `aksara_test`; API pool max 10.
- Tiap putaran menjalankan tiga POST approve PENDING serentak melalui barrier.
- Ke-20 putaran menghasilkan tepat 1×200 dan 2×409 `QUOTA_FULL`.
- Keadaan akhir tiap putaran: kapasitas 5, allocation 5, pending 2, duplicate student groups 0, distinct allocated slots 5.
- Runner mengonfirmasi `fixtureCleanupVerified: true`.
- Ringkasan diverifikasi secara programatik dari output aktual; 20/20 putaran lolos semua assertion HTTP dan SQL.

Batas verifikasi: hasil ini membuktikan skenario utama T25. Race approve/reject, double approve, lock contention, quota-update race dan rollback tetap T26–T27.
