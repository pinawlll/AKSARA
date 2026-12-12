# Bukti T34 — Final regression dan repository hygiene

Tanggal: 2026-12-13
Commit acuan: `ed3734c` (HEAD == `origin/main` sebelum T34).
Cakupan: regresi akhir seluruh suite/build, audit dependency, pemeriksaan higiene repository, konsistensi dokumentasi/evidence, dan pemastian tidak ada secret.

## 1. Regresi dan build

| Perintah | Hasil |
| --- | --- |
| `npm run db:ping --workspace server` | **4/4 OK** (dev/test, app/migration) |
| `npm run verify` | **LULUS** — lint, format check, typecheck; server **14 file / 82 test**, client **3 file / 18 test** (exit 0) |
| `npm run build` | **LULUS** — server `tsc` + Vite client 36 modul (exit 0) |
| `npm run test:e2e` | **5/5 PASS** (Chromium, exit 0) — output: `T34-e2e-output.txt` |
| `NODE_ENV=test npm run test:concurrency --workspace server -- --rounds=20` | **20/20 putaran** sesuai invariant; `fixtureCleanupVerified=true`; setiap putaran 1×200 + 2×409 `QUOTA_FULL`, `capacity=5 allocated=5 pending=2 duplicate_students=0 distinct_slots=5` — output: `T34-concurrency-output.txt` |
| `NODE_ENV=test npm run demo:extreme --workspace server` | **exit 0** — seed 4/5 + 3 approve paralel (1×200 + 2×409), penolakan `23503 allocations_slot_fk` / `23505 allocations_slot_unique`, `stateUnchanged=true` — output: `T34-demo-output.txt` |
| `npm run db:migrate:test --workspace server` | 0 migration baru, 2 sudah diterapkan (checksum cocok) |
| `npm run db:reset:test --workspace server` | Seed bersih: 8 pengguna, 3 dosen, 8 slot, 7 pengajuan, 4 alokasi |

## 2. Audit dependency

| Perintah | Hasil |
| --- | --- |
| `npm audit --omit=dev` | **0 vulnerabilities** (exit 0) |
| `npm audit` (termasuk dev) | **0 vulnerabilities** (exit 0) |
| `npm ls --all` | Tidak ada `UNMET DEPENDENCY` / `invalid` / `extraneous` |

## 3. Higiene repository

| Pemeriksaan | Hasil |
| --- | --- |
| Empat dokumen wajib di root | `REQUIREMENTS.md`, `ARCHITECTURE.md`, `RULES.md`, `TASKS.md` — semua ada |
| `README.md` | Ada; perintah setup/test/demo dan tautan lokal resolve |
| `package-lock.json` | Terlacak git |
| Migration | `server/migrations/0001_users_lecturers_slots.sql`, `0002_applications_allocations.sql` terlacak |
| `.env` | **Tidak terlacak**; hanya `.env.example` yang di-commit |
| `git diff --check` | Tidak ada whitespace error (exit 0) |
| Scan secret (tracked + untracked, 149 file) | **5 hit, semuanya placeholder**: 4 baris `GANTI_PASSWORD` di `.env.example` dan 1 kutipan placeholder yang sama di `T29-quality-audit.md`. Tidak ada secret nyata. |
| Path konkret di `docs/TRACEABILITY.md` | **26/26 resolve** |
| Cakupan indeks evidence | Seluruh file `docs/evidence/` terdaftar di `TRACEABILITY.md` setelah T34 |
| Code fence Markdown | `README.md` 24, `docs/TRACEABILITY.md` 4 (keduanya genap) |
| `npm run format:check` | Lulus |

Total evidence: **38 file** di `docs/evidence/` (termasuk dokumen ini dan tiga output mentah T34).

## 4. Status deliverable

- Implementasi T01–T33 selesai; T34 menutup regresi akhir.
- Dokumen root lengkap; traceability dan indeks bukti sinkron.
- Tidak ada perubahan kode produksi pada T34.
- Tersisa **T35 (HUMAN REVIEW)** dan **T36 (handoff final)**.

## 5. Batas

- Regresi dijalankan pada lingkungan pengembangan ini (Windows 11, Node v24.16.0, npm 11.13.0, PostgreSQL 17.12 portable); tidak ada mesin kedua yang benar-benar bersih.
- E2E hanya Chromium dan alur serial; race API diuji terpisah lewat integration test/runner.
- Hasil `npm audit` bergantung pada database advisory npm saat eksekusi (2026-12-13).
- Pemindaian secret berbasis pola; tidak menjamin menangkap semua format secret.
- T34 tidak menggantikan review kesiapan presentasi oleh pemilik proyek (T35).
