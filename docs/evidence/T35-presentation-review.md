# Bukti T35 — Review kesiapan presentasi dan rilis (HUMAN REVIEW)

Tanggal review: 2026-12-13
Commit yang direview: `234cea0` (HEAD == `origin/main`, working tree bersih).
Reviewer: **pemilik proyek** (melalui sesi chat).
Status gate: **DISETUJUI**.

## 1. Materi yang direview

| Materi | Ringkasan |
| --- | --- |
| Arsitektur | 3-tier: React SPA → Express REST API (controller → service → repository) → PostgreSQL 17 |
| Model data & invariant | Kapasitas = jumlah `lecturer_slots`; FK slot, unique slot/mahasiswa/pengajuan, FK konsistensi, partial unique index |
| Mekanisme 30% | Lock pengajuan → lock dosen → cari slot setelah lock → insert alokasi dalam satu transaksi; `409 QUOTA_FULL` |
| Demo ekstrem | Seed 4/5 + 3 approve paralel → 1×200 + 2×409; SQL akhir 5/5; alokasi ke-6 ditolak `23503 allocations_slot_fk` / `23505 allocations_slot_unique`; `stateUnchanged=true` |
| Regresi akhir | `verify` server 82/82 + client 18/18, build, E2E 5/5, concurrency 20/20, demo, audit 0 vulnerability |
| Keterbatasan | Sesi memory-only, tanpa revocation token, rate limit per proses, HTTPS/HSTS deployment, observability minimal, E2E Chromium/serial, audit manual, PostgreSQL portable, akun demo fiktif |

Bukti pendukung: `docs/TRACEABILITY.md`, `docs/evidence/T30-hard-problem-review.md`, `docs/evidence/T33-extreme-demo.md`, `docs/evidence/T34-final-regression.md` beserta output mentah.

## 2. Checklist review

- [x] Demo ekstrem menunjukkan 1 sukses + 2 gagal `QUOTA_FULL` pada seed 4/5.
- [x] SQL akhir 5/5 tanpa duplikasi; penolakan alokasi ke-6 oleh FK/unique dapat diterima.
- [x] Rollback mengembalikan state/metadata/kapasitas.
- [x] Arsitektur 3-tier dan mekanisme lock/constraint dapat dipahami.
- [x] Keterbatasan dapat diterima untuk skala proyek/demo.
- [x] Kesiapan presentasi dan rilis disetujui.

## 3. Pernyataan persetujuan

Pada 2026-12-13, pemilik proyek menyatakan **"Setujui T35"** setelah meninjau arsitektur, mekanisme 30% hard problem, bukti demo/regresi, dan daftar keterbatasan di atas.

Tidak ada perbaikan wajib yang diminta pada gate ini.

## 4. Batas

- Persetujuan diberikan berdasarkan bukti yang tersimpan di repository dan sesi review; bukan jaminan bebas bug pada lingkungan lain.
- T35 tidak menggantikan T36 (handoff final) maupun pengujian pada mesin yang benar-benar bersih.
- Persetujuan tidak mengubah keterbatasan yang sudah didokumentasikan.
