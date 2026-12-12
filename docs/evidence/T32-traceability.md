# Bukti T32 — Dokumentasi bukti dan traceability

Tanggal: 2026-12-12
Commit acuan: `4886848` (HEAD == `origin/main` sebelum T32).
Cakupan: membuat `docs/TRACEABILITY.md` yang memetakan FR-01–13, NFR-01–09, BR-01–11 ke implementasi, test, dan artefak bukti; ringkasan arsitektur/ERD; catatan 30% hard problem; indeks seluruh evidence; serta tautan dari `README.md`.

Tidak ada perubahan kode produksi.

## 1. Isi dokumen

| Bagian | Isi |
| --- | --- |
| 1 | Ringkasan arsitektur 3-tier + diagram Mermaid |
| 2 | ERD + tabel invariant database (kapasitas, FK, unique, partial index, CHECK) |
| 3 | FR-01–13: implementasi utama, test, bukti |
| 4 | NFR-01–09: implementasi, test/bukti |
| 5 | BR-01–11: aturan, mekanisme, bukti |
| 6 | Catatan hard problem: mekanisme lock, hasil 20/3 putaran, race, rollback, penolakan alokasi ke-6, persetujuan manusia |
| 7 | Indeks seluruh artefak `docs/evidence/` |
| 8 | Hasil verifikasi terakhir beserta tanggal |
| 9 | Batas traceability (bukan klaim coverage 100%) |

## 2. Verifikasi aktual

| Pemeriksaan | Hasil |
| --- | --- |
| Path konkret yang dirujuk (`*.ts`, `*.tsx`, `*.sql`, `*.md`, `*.txt`) | **25/25 resolve** di filesystem (skrip checker di luar repo) |
| Nama constraint | Dicocokkan dengan `server/migrations/0001–0002`: `allocations_slot_fk`, `allocations_slot_unique`, `allocations_student_id_unique`, `allocations_application_id_unique`, `allocations_application_consistency_fk`, `applications_rejection_metadata_check`, `applications_one_open_per_student` — semuanya ada |
| Jumlah test per file (klaim di tabel FR) | `auth` 10, `applicationSubmit` 6, `applicationRead` 4, `applicationReject` 4, `applicationApprove` 4, `applicationRaces` 6, `applications` 11, `atomicRollback` 5, `allocations` 2, `lecturers` 10, `rbac` 4, `schema` 8, `seed` 5, `ownership` 3 — sesuai klaim |
| Total test | 79 integration + 3 unit = **82 server**; 18 client; 5 E2E |
| Code fence Markdown | `docs/TRACEABILITY.md` 4 (genap); `README.md` 24 (genap) |
| Tautan lokal README | Semua resolve |
| `npm run format:check` | Lulus (`docs/` di luar cakupan Prettier) |
| Secret | Dokumen tidak memuat password, token, atau connection string; hanya nama variabel/placeholder dan akun demo yang sudah publik di README |

## 3. Koreksi yang dilakukan saat verifikasi

- 16 path relatif (`routes/auth.ts`, `components/AppLayout.tsx`, `middleware/*`, `services/*`, `db/*`, `unit/ownership.test.ts`, dll.) diperbaiki menjadi path penuh (`server/src/...`, `client/src/...`, `server/tests/unit/...`).
- Ditambahkan catatan lokasi test agar nama file pendek (`auth.test.ts`, `auth-ui.test.tsx`, `two-roles.spec.ts`) tidak ambigu.
- Glob `routes/*` diperjelas menjadi `server/src/routes/*`.
- `README.md` mendapat tautan ke `docs/TRACEABILITY.md` pada tabel dokumen konteks.

## 4. Batas

- Peta traceability menunjukkan **lokasi** implementasi dan bukti, bukan bukti cakupan 100% atau jaminan bebas bug.
- Sebagian bukti bersifat manual (audit T29, demo T30); hasilnya terikat tanggal eksekusi.
- E2E hanya Chromium dan serial; race API diuji terpisah.
- Tidak ada mesin/lingkungan kedua yang dipakai untuk memverifikasi klaim; verifikasi dilakukan terhadap repository dan output yang tersimpan.
