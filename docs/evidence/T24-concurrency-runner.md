# Bukti T24 — Runner concurrency dan fixture terisolasi

Tanggal: 2026-12-12
Perintah: `NODE_ENV=test npm run test:concurrency --workspace server -- --rounds=2`

Implementasi:
- `server/scripts/concurrency-runner.ts`: fail-closed kecuali NODE_ENV=test dan actual database name berakhiran `_test`; pastikan API runtime pool memakai database yang sama dan max pool >=3.
- Membuat Kaprodi, mahasiswa, dosen, slots, empat allocation awal, dan tiga application PENDING dengan UUID/identifier unik; setup/cleanup hanya menyentuh row fixture tersebut, tidak TRUNCATE/reset DB.
- Barrier melepaskan tiga HTTP `POST /api/v1/applications/:id/approve` secara serentak.
- Setelah respons, query PostgreSQL memverifikasi capacity, allocated, pending, distinct slots, dan duplicate students. Runner membersihkan semua row; query sesudah cleanup memastikan fixture/admin tidak tertinggal.
- `server/package.json`: script `test:concurrency`; `server/tsconfig.json`: scripts ikut strict typecheck.
- `README.md`: command dan perilaku fail-safe dicatat.

Hasil aktual (dua putaran dalam satu eksekusi):
- Database: `aksara_test`; API pool max: 10.
- Masing-masing putaran: 1×HTTP 200, 2×HTTP 409 `QUOTA_FULL`.
- SQL tiap putaran: kapasitas 5, allocation 5, pending 2, duplicate student groups 0, distinct allocated slots 5.
- `fixtureCleanupVerified: true`.
- Percobaan `NODE_ENV=development npm run test:concurrency --workspace server` ditolak sebelum koneksi DB dengan pesan refusal; safety check lulus.

Regresi aktual setelah runner ditambahkan:
- `npm run typecheck --workspace server` lulus termasuk scripts.
- `npm run verify` lulus: server 12 file/71 test, client 3 file/18 test; lint, format, typecheck lulus.
- `npm run build` lulus (server/client; Vite 36 modul).
- `git diff --check` lulus.

Batas verifikasi: ini preflight dua putaran untuk membuktikan runner/barrier/fixture. T25 tetap harus menjalankan sedikitnya 20 putaran dan menyimpan output tiap putaran; race tambahan T26 dan rollback T27 belum diuji.
