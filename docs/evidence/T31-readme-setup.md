# Bukti T31 — README dan instruksi setup/test

Tanggal: 2026-12-12
Cakupan: merapikan `README.md` agar setup ulang, konfigurasi, migration/seed, akun demo, menjalankan aplikasi, seluruh jenis pengujian, dan keterbatasan dapat diikuti dari repository.

## Perubahan

Hanya `README.md` (+ dokumen bukti ini dan `TASKS.md`). Tidak ada perubahan kode produksi.

| Bagian README | Perubahan |
| --- | --- |
| Status | Diperbarui ke 30/36, audit T29 dan gate T30 disetujui, ringkasan hasil + tautan `docs/evidence/` |
| Stack | Koreksi ESLint 9 → **ESLint 10.16**; versi lain disamakan dengan `npm ls` |
| **Setup dari nol** (baru) | Urutan dependency → `.env` → start PostgreSQL → SQL role/database → verifikasi → migrate/seed → jalankan |
| **Tabel variabel `.env`** (baru) | 11 variabel: wajib/default/rahasia/keterangan (tanpa nilai nyata) |
| Perintah | Jumlah test aktual, `verify` tanpa E2E, runner concurrency 1 dan 20 putaran |
| **Pengujian** (baru) | Perintah fokus race/rollback/constraint, cakupan tiap file, larangan menjalankan suite bersamaan di DB test |
| Kode error | Daftar kode yang benar-benar dipakai + `INTERNAL_ERROR` generik |
| Data demo | Tetap fiktif; akun `2210101` (dipakai E2E) sudah termasuk dalam rentang |
| Struktur repository | Disinkronkan dengan isi aktual client/server/e2e/docs |
| Keamanan & keterbatasan | Ditulis ulang: secret, role DB, auth/RBAC, integritas + 8 keterbatasan eksplisit |

## Verifikasi aktual

Urutan perintah yang didokumentasikan dijalankan ulang pada 2026-12-12:

| Perintah | Hasil |
| --- | --- |
| `npm run db:ping --workspace server` | **4/4 OK** (dev/test, app/migrator) |
| `npm run db:migrate:test --workspace server` | 0 migration baru, 2 sudah diterapkan |
| `npm run db:reset:test --workspace server` | Seed bersih: 8 pengguna, 3 dosen, 8 slot, 7 pengajuan, 4 alokasi |
| `npm run verify` | **LULUS** — lint, format, typecheck; server 14 file/**82 test**, client 3 file/**18 test** (exit 0) |
| `npm run test:e2e` | **5/5 PASS** (Chromium, exit 0) |
| `NODE_ENV=test npm run test:concurrency --workspace server -- --rounds=1` | **LULUS** — `database=aksara_test`, `fixtureCleanupVerified=true`, respons 200 + 2×409, `capacity=5, allocated=5, pending=2, duplicate_students=0, distinct_slots=5` |
| Pemeriksaan tautan lokal README | Semua tautan file lokal resolve (tidak ada path rusak) |
| Pemeriksaan code fence Markdown | 24 fence (genap, tidak ada blok tidak tertutup) |

## Batas verifikasi

- **Tidak ada mesin kedua yang benar-benar bersih.** Setup diverifikasi dengan mengeksekusi setiap perintah yang didokumentasikan pada lingkungan pengembangan ini (Windows 11, Node v24.16.0, npm 11.13.0, PostgreSQL 17.12 portable). SQL pembuatan role/database disusun dari log T03 yang sudah diuji (10/10 pemeriksaan hak akses) dan tidak memuat password nyata.
- Langkah `npm install` tidak dijalankan ulang dari nol pada audit ini (dependency sudah terpasang); `package-lock.json` tetap acuan reproducible.
- Perintah start/stop PostgreSQL bergantung pada path instalasi pengguna dan didokumentasikan sebagai contoh PowerShell, bukan skrip otomatis.
- README tidak menjanjikan dukungan Docker, HTTPS, atau deployment produksi; keterbatasan tersebut dicatat eksplisit.
