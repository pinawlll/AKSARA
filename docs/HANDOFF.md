# HANDOFF.md — Aksara

**Status akhir:** 36/36 tugas selesai (100%), termasuk gate HUMAN REVIEW T30 dan T35 yang disetujui pemilik proyek.
**Tanggal handoff:** 2026-12-13
**Commit terakhir sebelum handoff:** `b2a30fb` (`main` == `origin/main`, working tree bersih).
**Proyek:** Sistem Informasi Pengelolaan Kuota dan Bimbingan Tugas Akhir berbasis web (Tema 5).

> Angka 100% berarti seluruh task dan gate selesai — **bukan** klaim bebas bug. Keterbatasan tetap berlaku dan dicantumkan di bagian 7.

## 1. Ringkasan fitur

- Login/logout dua peran: **Mahasiswa** dan **Kaprodi** (JWT 15 menit, sesi di memori).
- Mahasiswa: lihat dosen & kuota, submit pengajuan TA, lihat riwayat/status.
- Kaprodi: kelola dosen dan kapasitas, tinjau pengajuan, approve/reject, pantau alokasi.
- Integritas kuota dijaga transaksi + constraint PostgreSQL (bukan validasi UI).
- Hard problem 30%: 3 approve paralel pada kuota tersisa 1 → tepat **1 sukses + 2 gagal `QUOTA_FULL`**, tanpa alokasi ke-6/duplikasi.

## 2. Cara menjalankan (ringkas)

Prasyarat: Node.js ≥ 20.19 (diuji v24.16.0), npm 11, PostgreSQL 17 lokal.

```bash
npm install
cp .env.example .env          # PowerShell: Copy-Item .env.example .env
# isi 4 URL database + JWT_SECRET (>= 32 karakter) di .env
npm run db:ping --workspace server     # harus 4/4 OK
npm run db:migrate --workspace server  # schema development
npm run db:seed --workspace server     # data demo fiktif
npm run dev                             # API :3000, web :5173
```

Buka `http://localhost:5173` (bukan `127.0.0.1`). Setup database dari nol (role `aksara_app`/`aksara_migrator`, DB `aksara_dev`/`aksara_test`) ada di `README.md` bagian **Setup dari nol**. `.env` tidak boleh di-commit.

Akun demo fiktif:

| Peran | Identifier | Password |
| --- | --- | --- |
| Kaprodi | `kaprodi` | `Kaprodi#2026` |
| Mahasiswa | `2210101` | `Mahasiswa#2026` |

## 3. Cara mendemonstrasikan hard problem 30%

```bash
npm run db:reset:test --workspace server
NODE_ENV=test npm run demo:extreme --workspace server
```

Seed Dosen DSN-A: kapasitas 5, sudah 4 alokasi, 3 pengajuan pending. Skrip mengirim 3 approve **bersamaan** dan melakukan assertion:

| Hasil | Nilai |
| --- | --- |
| Respons | 1× `200`, 2× `409 QUOTA_FULL` |
| SQL akhir | `capacity=5 allocated=5 pending=2 duplicate_students=0 distinct_slots=5` |
| Alokasi | slot 1–5, slot 5 untuk mahasiswa yang menang |
| Alokasi ke-6 | ditolak DB: `23503 allocations_slot_fk` (slot 6 tidak ada) / `23505 allocations_slot_unique` (slot terisi) |
| State setelah percobaan | tidak berubah (`stateUnchanged=true`) |

Mekanisme: lock baris pengajuan → lock baris dosen → cari slot bebas **setelah lock** → insert alokasi + metadata dalam satu transaksi; jika tidak ada slot → `409 QUOTA_FULL`.

Bukti mentah: `docs/evidence/T34-demo-output.txt`, `T33-extreme-demo.md`, `T30-hard-problem-review.md`.
Rollback: `npm test --workspace server -- --run tests/integration/atomicRollback.test.ts`.
Race: `npm test --workspace server -- --run tests/integration/applicationRaces.test.ts`.
Concurrency 20 putaran: `NODE_ENV=test npm run test:concurrency --workspace server -- --rounds=20`.

Jangan menjalankan `npm test`, `npm run test:e2e`, dan runner concurrency bersamaan — semuanya memakai `aksara_test`.

## 4. Status pengujian akhir

| Perintah | Hasil | Tanggal / bukti |
| --- | --- | --- |
| `npm run verify` | **Lulus** — lint, format, typecheck; server 14 file/**82 test**, client 3 file/**18 test** | 2026-12-13 (T36, final) |
| `npm run build` | Lulus — server `tsc` + Vite 36 modul | 2026-12-13 (T34) |
| `npm run test:e2e` | **5/5 PASS** (Chromium) | 2026-12-13 (T34) |
| concurrency `--rounds=20` | **20/20 putaran** sesuai invariant; cleanup terverifikasi | 2026-12-13 (T34) |
| `demo:extreme` | exit 0; 1×200 + 2×409; constraint menolak; state tetap | 2026-12-13 (T34) |
| `npm audit --omit=dev` / full | **0 vulnerabilities** | 2026-12-13 (T34) |
| `npm run db:ping` | **4/4 OK** | 2026-12-13 (T36) |
| `npm run db:migrate:test` | 0 baru, 2 diterapkan | 2026-12-13 (T34) |
| `npm run db:reset:test` | Seed bersih: 8 pengguna, 3 dosen, 8 slot, 7 pengajuan, 4 alokasi | 2026-12-13 (T36) |

Bukti lengkap: `docs/evidence/T34-final-regression.md` beserta tiga output mentah.

## 5. Struktur repository

```text
client/            React SPA (auth, dashboard mahasiswa/Kaprodi)
server/            REST API Express + PostgreSQL
  migrations/      0001 skema dasar, 0002 pengajuan/alokasi + constraint
  scripts/         concurrency-runner.ts, extreme-demo.ts
  src/             controllers → services → repositories, middleware, db
  tests/           unit + integration (PostgreSQL nyata)
e2e/               Playwright dua peran
docs/
  TRACEABILITY.md  peta FR/NFR/BR → implementasi → test → bukti
  evidence/        39 artefak bukti
  HANDOFF.md       dokumen ini
```

Dokumen wajib root: `REQUIREMENTS.md`, `ARCHITECTURE.md`, `RULES.md`, `TASKS.md`; ringkasan operasional di `README.md`.

## 6. Keamanan dan kualitas

- Tidak ada secret nyata pada file tracked; `.env` di-ignore. `.env.example` hanya placeholder.
- bcrypt cost 12, pesan login generik, rate limit 10 percobaan gagal/15 menit/IP.
- JWT HS256 dengan verifikasi algoritma, issuer, audience, dan expiry; role dibaca ulang dari DB.
- RBAC pada semua route + ownership guard (data mahasiswa lain → 404).
- SQL parameterized; error tak terduga → 500 generik tanpa detail internal.
- `helmet`, CORS allowlist, body limit 100kb.
- Dependency produksi memakai lisensi permisif (MIT/ISC/BSD/Apache); `npm audit` 0 vulnerability saat audit terakhir.

## 7. Keterbatasan dan risiko residual

1. **Sesi hanya di memori** — refresh halaman = login ulang; token tidak disimpan di browser storage.
2. **Tidak ada revocation token** — logout tidak membatalkan JWT; token valid sampai expiry (≤15 menit).
3. **Rate limit per proses** — belum terbagi antar instance; `trust proxy` belum diatur.
4. **HTTPS/HSTS tidak ditegakkan aplikasi** — tanggung jawab deployment.
5. **Observability minimal** — tanpa structured logging/metrics/tracing.
6. **E2E terbatas** — hanya Chromium, dua viewport, alur serial/stateful.
7. **`npm audit` manual** — belum menjadi gate CI; hasil terikat tanggal eksekusi.
8. **PostgreSQL portable** — harus dijalankan manual (`pg_ctl`), bukan Windows Service.
9. **Belum diuji di mesin kedua yang benar-benar bersih** — perintah setup dieksekusi di lingkungan pengembangan ini.
10. **Akun demo fiktif** — hanya untuk lokal/demo, jangan dipakai di deployment publik.
11. **Tidak ada uji penetrasi/fuzzing/uji beban lanjutan** — race dan rollback diuji, tetapi bukan jaminan bebas risiko.

## 8. Checklist serah terima

- [x] Seluruh 36 task selesai dan checkbox `TASKS.md` terisi.
- [x] Gate T30 dan T35 disetujui pemilik proyek dan tercatat.
- [x] Regresi akhir lulus tanpa kegagalan.
- [x] Dokumen root, README, traceability, dan evidence lengkap.
- [x] Tidak ada secret nyata pada file tracked.
- [x] Perintah menjalankan dan langkah demo terdokumentasi.
- [x] Keterbatasan dicatat, bukan disembunyikan.
- [x] Tidak ada pekerjaan yang diklaim tanpa bukti.

**Serah terima:** repository siap diserahkan pada commit final setelah dokumen handoff ini di-commit. Push/publikasi hanya dilakukan dengan izin pemilik proyek.
