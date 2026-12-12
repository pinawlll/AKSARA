# Bukti T21 — Review transaksi dan keamanan

Tanggal: 2026-12-12
Jenis: HUMAN REVIEW — persetujuan pemilik proyek diperlukan.

Cakupan yang ditinjau:
- Batas transaksi satu koneksi: `server/src/db/transaction.ts` menjalankan BEGIN/COMMIT, ROLLBACK pada error, dan release pada finally.
- Approval lock order: `server/src/services/applicationService.ts` mengunci application lalu lecturer; repository membaca status alokasi dan slot pada statement baru setelah lock terkait diperoleh.
- SQL terparameterisasi: application/allocation/lecturer repositories memakai placeholder parameter untuk ID, data, limit, dan offset.
- Otorisasi: route approve dan daftar allocation memakai authenticate + requireRole('KAPRODI'); route reject juga dibatasi KAPRODI.
- Error mapping: pending/status, quota full, slot conflict, unique conflict dan timeout memiliki kode/status yang stabil. Generic error response tidak membocorkan detail database.
- Timeout: pool memakai statement_timeout 10 detik; SQLSTATE 57014/55P03 dipetakan menjadi 503 DATABASE_TIMEOUT, bukan QUOTA_FULL.
- Token: kredensial tidak menjadi bagian payload alokasi/review; authorization dipakai melalui header dan sesi frontend tetap memory-only. Error handler tidak mengirim stack/DB detail.
- Invariant: approval hanya memilih slot existing; constraints schema menjaga slot valid/unik, satu allocation per application/student, dan konsistensi OPEN/application identity.

Catatan batas verifikasi:
- npm run verify terakhir setelah T20 lulus (server 12 file/70 test; client 3 file/18 test); npm run build lulus. Ini bukan pengganti concurrency/rollback tests T25–T27.
- Dedicated lock_timeout belum ditetapkan terpisah; statement_timeout pool membatasi waktu statement/lock. T26 akan memverifikasi contention.

Keputusan manusia:
- Pemilik proyek menyatakan: “Ya—saya sudah meninjau dan menyetujui gate T21”.
- Status gate: APPROVED oleh pemilik proyek; agent tidak menganggap review sebelumnya yang timeout sebagai persetujuan.
