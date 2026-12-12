# Traceability dan Indeks Bukti — Aksara

Dokumen ini menghubungkan **FR/NFR/BR → implementasi → test → output bukti** agar setiap klaim dapat ditelusuri ke pekerjaan dan hasil nyata. Dokumen ini tidak menggantikan `REQUIREMENTS.md`/`ARCHITECTURE.md`, dan tidak mengklaim hasil yang belum dijalankan.

Commit acuan: `4886848` (HEAD saat dokumen dibuat, 2026-12-12).
Status progres: 31/36 tugas (lihat `TASKS.md`).

## 1. Ringkasan arsitektur

- **Presentation:** React 19 + Vite (`client/`) — SPA dua peran, sesi hanya di memori, akses API lewat proxy `/api`.
- **Business logic:** Express 5 REST API (`server/src/`) — controller (validasi HTTP) → service (aturan bisnis + transaksi) → repository (SQL).
- **Data:** PostgreSQL 17 (`server/migrations/`) — sumber kebenaran kuota, constraint ketat, dua role (runtime tanpa DDL, migrasi pemilik).

```mermaid
flowchart LR
  B[Browser React SPA] -->|HTTPS/HTTP + JWT| A[Express REST API]
  A --> C[Controller: validasi/zod]
  C --> S[Service: aturan bisnis + transaksi]
  S --> R[Repository: SQL parameterized]
  R --> D[(PostgreSQL 17)]
```

Batasan lapisan: controller tanpa SQL, repository tanpa HTTP, service pemilik transaksi (`RULES.md` §3). Detail lengkap: `ARCHITECTURE.md` §3–§7.

## 2. ERD dan invariant database

```mermaid
erDiagram
  USERS ||--o{ APPLICATIONS : "student_id"
  USERS ||--o{ ALLOCATIONS : "student_id"
  USERS ||--o{ APPLICATIONS : "rejected_by"
  USERS ||--o{ ALLOCATIONS : "approved_by"
  LECTURERS ||--o{ LECTURER_SLOTS : "satu baris = satu unit kapasitas"
  LECTURERS ||--o{ APPLICATIONS : "lecturer_id"
  LECTURERS ||--o{ ALLOCATIONS : "lecturer_id"
  APPLICATIONS ||--o| ALLOCATIONS : "maksimal satu"
  LECTURER_SLOTS ||--o| ALLOCATIONS : "(lecturer_id, slot_no)"
```

| Invariant | Mekanisme database | Bukti |
| --- | --- | --- |
| Kapasitas = jumlah slot, bukan counter | `capacity = COUNT(lecturer_slots)`; tidak ada kolom counter | `T05-schema.md`, `applications.test.ts` |
| Slot harus ada | FK `allocations_slot_fk` → `lecturer_slots(lecturer_id, slot_no)` | `applications.test.ts` (`23503`) |
| Satu slot maksimal satu alokasi | UNIQUE `allocations_slot_unique` | `applications.test.ts` (`23505`) |
| Satu mahasiswa maksimal satu alokasi | UNIQUE `allocations_student_id_unique` | `applications.test.ts` |
| Satu pengajuan maksimal satu alokasi | UNIQUE `allocations_application_id_unique` | `applications.test.ts` |
| Satu pengajuan aktif per mahasiswa | partial unique index `applications_one_open_per_student` | `applications.test.ts`, `T14-application-submit.md` |
| Alokasi konsisten dengan pengajuan OPEN | FK gabungan `allocations_application_consistency_fk` + CHECK `application_decision = 'OPEN'` | `applications.test.ts` |
| Metadata keputusan lengkap/tepat waktu | CHECK `applications_rejection_metadata_check` | `applications.test.ts` |
| Kapasitas tidak negatif / slot valid | CHECK `slot_no > 0`, `capacity` divalidasi service 0–1000 | `schema.test.ts`, `lecturers.test.ts` |
| Tidak ada alokasi parsial | transaksi + rollback; trigger uji khusus DB test | `T27-atomic-rollback.md` |

## 3. Functional Requirements

Catatan lokasi: nama test tanpa direktori berada di `server/tests/integration/` (mis. `auth.test.ts`, `applications.test.ts`), test unit di `server/tests/unit/`, test UI di `client/tests/`, dan E2E di `e2e/`. Seluruh file bukti berada di `docs/evidence/`.

| ID | Kebutuhan | Implementasi utama | Test | Bukti |
| --- | --- | --- | --- | --- |
| FR-01 | Login/logout | `server/src/services/authService.ts`, `server/src/routes/auth.ts`, `client/src/features/auth/AuthContext.tsx`, `client/src/components/AppLayout.tsx` | `auth.test.ts` (10 kasus), `auth-ui.test.tsx`, `e2e/two-roles.spec.ts` | `T09-auth.md`, `T11-auth-ui.md`, `T28-e2e-two-roles.md` |
| FR-02 | Otorisasi peran | `server/src/middleware/authenticate.ts`, `server/src/middleware/authorize.ts`, `server/src/services/ownership.ts`, `server/src/routes/*` | `rbac.test.ts`, `server/tests/unit/ownership.test.ts`, `applicationRead.test.ts` | `T10-rbac.md`, `T21-transaction-security-review.md`, `T22-api-regression.md` |
| FR-03 | Daftar dosen & kuota | `server/src/services/lecturerService.ts`, `server/src/repositories/lecturerRepository.ts`, `GET /api/v1/lecturers`, `client/src/pages/StudentDashboard.tsx` | `lecturers.test.ts` (kuota 0/0 & penuh), `student-dashboard.test.tsx` | `T12-lecturers.md`, `T17-student-dashboard.md` |
| FR-04 | Pengajuan TA | `server/src/services/applicationService.ts` (submit + partial index), `POST /api/v1/applications` | `applicationSubmit.test.ts` (6 kasus), `applications.test.ts` (OPEN kedua) | `T14-application-submit.md`, `T22-api-regression.md` |
| FR-05 | Riwayat mahasiswa | `applicationService` (status dari `decision` + alokasi), `StudentDashboard.tsx` | `applicationRead.test.ts`, `student-dashboard.test.tsx` | `T15-application-read.md`, `T17-student-dashboard.md` |
| FR-06 | Kelola dosen | `server/src/services/lecturerAdminService.ts` (create/update, kode unik, tanpa delete), `server/src/routes/lecturers.ts` | `lecturers.test.ts` (create/update/duplikat), `kaprodi-dashboard.test.tsx` | `T13-lecturer-management.md`, `T18-kaprodi-dashboard.md` |
| FR-07 | Kelola kuota | `setLecturerCapacity` (lock + snapshot slot), `QUOTA_BELOW_ALLOCATED`, `PUT /:id/quota` | `lecturers.test.ts` (0–1000, di bawah alokasi, capacity paralel), `atomicRollback.test.ts` | `T13-lecturer-management.md`, `T26-concurrency-races.md`, `T27-atomic-rollback.md` |
| FR-08 | Peninjauan | `listApplications` (filter/pagination), `getApplicationDetail` + ownership, `KaprodiDashboard.tsx` | `applicationRead.test.ts` (4 kasus), `kaprodi-dashboard.test.tsx`, E2E | `T15-application-read.md`, `T18-kaprodi-dashboard.md`, `T20-allocation-review-ui.md` |
| FR-09 | Persetujuan | `approveApplication`: lock pengajuan → dosen → cari slot setelah lock → insert alokasi; `409 QUOTA_FULL` | `applicationApprove.test.ts`, `applicationRaces.test.ts`, runner concurrency, demo T30 | `T19-application-approve.md`, `T25-concurrency-results.md`, `T26-concurrency-races.md`, `T30-hard-problem-review.md` |
| FR-10 | Penolakan | `rejectApplication` (alasan 3–500, metadata, tanpa slot), pengajuan ulang | `applicationReject.test.ts` (4 kasus), `kaprodi-dashboard.test.tsx`, E2E | `T16-application-reject.md`, `T18-kaprodi-dashboard.md`, `T28-e2e-two-roles.md` |
| FR-11 | Pemantauan alokasi | `server/src/services/allocationService.ts`, `GET /api/v1/allocations`, daftar alokasi UI | `allocations.test.ts`, `kaprodi-dashboard.test.tsx`, E2E (Slot 5) | `T20-allocation-review-ui.md`, `T28-e2e-two-roles.md` |
| FR-12 | Jejak keputusan | `allocations.approved_by/approved_at`, `applications.rejected_by/rejected_at/rejection_reason`, CHECK metadata | `applicationApprove.test.ts`, `applicationReject.test.ts`, `applications.test.ts`, `atomicRollback.test.ts` | `T16-application-reject.md`, `T19-application-approve.md`, `T27-atomic-rollback.md` |
| FR-13 | Permintaan berulang | Cek `decision` + keberadaan alokasi → `409 APPLICATION_NOT_PENDING`; unique constraint | `applicationApprove.test.ts` (approve ulang), `applicationRaces.test.ts` (double approve), `applicationReject.test.ts` | `T19-application-approve.md`, `T26-concurrency-races.md` |

## 4. Non-Functional Requirements

| ID | Kebutuhan | Implementasi | Test / bukti |
| --- | --- | --- | --- |
| NFR-01 | Integritas & concurrency | Lock row dosen/pengajuan, query setelah lock, constraint; tanpa counter | `T25-concurrency-results.md` (20 putaran), `T26-concurrency-races.md` (6 race), `T30-hard-problem-output.txt` (3 putaran) |
| NFR-02 | ACID | `server/src/db/transaction.ts` (satu koneksi, commit/rollback/ release), trigger uji rollback | `T27-atomic-rollback.md`, `atomicRollback.test.ts` (5 kasus), `T30-rollback-constraint-output.txt` |
| NFR-03 | Keamanan | bcrypt cost 12, zod di boundary, SQL parameterized, JWT HS256 + issuer/audience/expiry, `.env` ignored | `T09-auth.md`, `T10-rbac.md`, `T21-transaction-security-review.md`, `T29-quality-audit.md` |
| NFR-04 | Arsitektur 3-tier | `client/`, `server/src/{controllers,services,repositories}`, `server/migrations`; tidak ada SQL di controller | Struktur repo di `README.md`; `T29-quality-audit.md` |
| NFR-05 | Usability | UI responsif (perbaikan overflow 390 px), label status, loading/error, konfirmasi, pesan `QUOTA_FULL` | `T28-e2e-two-roles.md`, `auth-ui.test.tsx`, `student-dashboard.test.tsx`, `kaprodi-dashboard.test.tsx` |
| NFR-06 | Maintainability | TypeScript strict, ESLint 10, Prettier, modular per layer, nama konsisten | `npm run verify` (T29/T31), `T29-quality-audit.md` |
| NFR-07 | Testability | PostgreSQL nyata, DB `_test` terpisah, fixture unik + cleanup, suite serial | 82 server + 18 client + 5 E2E; `T22`–`T30` |
| NFR-08 | Reliability | 409 untuk konflik, 500 generik tanpa detail DB, timeout pool (connect 5 dtk, statement 10 dtk) | `server/src/middleware/errorHandler.ts`, `server/src/db/pool.ts`; `T27`, `T29`, `T22` |
| NFR-09 | Data privacy | `PublicUser` tanpa hash, akses data mahasiswa lain → 404, seed fiktif, token tidak di DOM | `auth-ui.test.tsx` (token absen dari DOM), `server/tests/unit/ownership.test.ts`, `T29-quality-audit.md` |

## 5. Business Rules

| ID | Aturan | Mekanisme | Bukti |
| --- | --- | --- | --- |
| BR-01 | Kuota dihitung dari APPROVED, PENDING tidak mencadangkan slot | Alokasi hanya dibuat saat approve; submit tidak menyentuh slot | `applicationSubmit.test.ts`, `applicationApprove.test.ts`, `T14`, `T19` |
| BR-02 | Maksimal satu pengajuan aktif & satu alokasi per mahasiswa | Partial unique index + `allocations_student_id_unique` | `applications.test.ts`, `T14` |
| BR-03 | Alokasi sama dengan mahasiswa/dosen pengajuan | FK gabungan `allocations_application_consistency_fk` | `applications.test.ts`, `T23-database-constraints.md` |
| BR-04 | Hanya Kaprodi approve/reject/ubah kapasitas | `requireRole('KAPRODI')` pada route terkait | `rbac.test.ts`, `lecturers.test.ts`, `T10`, `T13` |
| BR-05 | Status terminal; gagal approve tetap PENDING | Cek `decision`/alokasi, rollback penuh | `applicationApprove.test.ts`, `applicationRaces.test.ts`, `T26` |
| BR-06 | Kapasitas nonnegatif; pengurangan hanya slot kosong | CHECK `slot_no > 0`, validator 0–1000, delete slot kosong, `QUOTA_BELOW_ALLOCATED` | `lecturers.test.ts`, `atomicRollback.test.ts` |
| BR-07 | Server/database yang memutuskan, bukan UI | Semua keputusan di service + constraint; UI refetch | `applicationRaces.test.ts`, `T21`, `T26` |
| BR-08 | Validasi frontend bukan pengganti backend | zod di controller + constraint DB | `applicationSubmit.test.ts`, `applications.test.ts` |
| BR-09 | REJECTED tidak memakai slot; pengajuan ulang = record baru | Reject tanpa alokasi + partial index mengizinkan record baru | `applicationReject.test.ts`, `T16` |
| BR-10 | Tidak ada hapus/pindah alokasi | Tidak ada route delete/patch alokasi; FK `on delete restrict` | `server/src/routes/allocations.ts`, `schema.test.ts` |
| BR-11 | Batas panjang input | zod + CHECK panjang judul/ringkasan/alasan, kapasitas 0–1000 | `applicationSubmit.test.ts`, `applicationReject.test.ts`, `lecturers.test.ts` |

## 6. Catatan 30% Hard Problem

Skenario wajib (`REQUIREMENTS.md` §8): Dosen A kuota 5, sudah 4 mahasiswa, 3 pengajuan → 3 approve paralel harus menghasilkan **tepat 1 sukses + 2 gagal `QUOTA_FULL`**, 5/5 teralokasi, tidak ada alokasi keenam/duplikasi.

| Aspek | Hasil nyata | Artefak |
| --- | --- | --- |
| Mekanisme | Lock row pengajuan lalu row dosen (urutan tetap), query slot bebas setelah lock, insert alokasi + metadata dalam satu transaksi | `server/src/services/applicationService.ts` |
| 20 putaran | Setiap putaran 1×200 + 2×409 `QUOTA_FULL`; `capacity=5 allocated=5 pending=2 duplicate_students=0 distinct_slots=5`; fixture cleanup terverifikasi | `docs/evidence/T25-concurrency-results.md`, `T25-concurrency-runner-output.txt` |
| 3 putaran (T30) | Pola sama; `state_unchanged=true` pada penolakan | `docs/evidence/T30-concurrency-output.txt`, `T30-hard-problem-output.txt` |
| Demo ekstrem (T33) | Seed 4/5 + 3 approve paralel → **1×200 + 2×409 `QUOTA_FULL`**, SQL akhir 5/5, penolakan slot 6 `23503`/slot 1 `23505`, state tetap | `docs/evidence/T33-extreme-demo.md`, `T33-extreme-demo-output.txt`, `T33-rollback-output.txt` |
| Race tambahan | Double approve, approve-vs-reject, duplicate submit, approve-vs-penurunan kuota, dosen berbeda paralel, lock contention | `docs/evidence/T26-concurrency-races.md` |
| Rollback | 3 kegagalan paksa → state/metadata/kapasitas kembali utuh; 500 generik; kontrol positif 200 | `docs/evidence/T27-atomic-rollback.md`, `T30-rollback-constraint-output.txt` |
| Penolakan DB alokasi ke-6 | Slot 6 tidak ada → `23503 allocations_slot_fk`; slot terisi → `23505 allocations_slot_unique`; kapasitas = jumlah slot | `docs/evidence/T30-hard-problem-review.md` |
| Persetujuan manusia | Gate T30 disetujui pemilik proyek (2026-12-12) | `docs/evidence/T30-hard-problem-review.md` §F, `TASKS.md` Log 23 |

## 7. Indeks bukti (`docs/evidence/`)

| Kelompok | Artefak | Isi |
| --- | --- | --- |
| Fondasi | `T05-schema.md`, `T06-schema.md`, `T07-seed.md` | Migration, constraint, seed fiktif |
| Auth & RBAC | `T09-auth.md`, `T10-rbac.md`, `T11-auth-ui.md` | Login/JWT/rate limit, RBAC/ownership, UI sesi memory |
| Domain API | `T12-lecturers.md`, `T13-lecturer-management.md`, `T14-application-submit.md`, `T15-application-read.md`, `T16-application-reject.md`, `T19-application-approve.md` | Kuota, kelola dosen, submit/baca/reject/approve |
| UI | `T17-student-dashboard.md`, `T18-kaprodi-dashboard.md`, `T20-allocation-review-ui.md` | Dashboard dua peran, alokasi, refresh setelah aksi |
| Keamanan & regresi | `T21-transaction-security-review.md`, `T22-api-regression.md`, `T29-quality-audit.md` | Review transaksi/keamanan, regresi API, audit dependency/secret/lisensi |
| Database & concurrency | `T23-database-constraints.md`, `T24-concurrency-runner.md`, `T25-concurrency-results.md`, `T25-concurrency-runner-output.txt`, `T26-concurrency-races.md`, `T27-atomic-rollback.md` | Constraint langsung, runner, 20 putaran, race, rollback |
| E2E | `T28-e2e-two-roles.md` | 5 skenario Chromium dua peran |
| Gate hard problem | `T30-hard-problem-review.md`, `T30-hard-problem-output.txt`, `T30-concurrency-output.txt`, `T30-rollback-constraint-output.txt` | Paket review manusia + output mentah |
| Demo ekstrem | `T33-extreme-demo.md`, `T33-extreme-demo-output.txt`, `T33-rollback-output.txt` | Dry run 3 approve paralel, SQL akhir, penolakan constraint, rollback |
| Traceability | `T32-traceability.md` | Verifikasi path, jumlah test, nama constraint, dan batas klaim |
| Dokumentasi | `T31-readme-setup.md` | README/setup dari nol dan verifikasi perintah |
| Regresi akhir | `T34-final-regression.md`, `T34-e2e-output.txt`, `T34-concurrency-output.txt`, `T34-demo-output.txt` | Verify/build/E2E/concurrency 20 putaran/demo/audit + higiene repo |
| Gate presentasi | `T35-presentation-review.md` | Persetujuan pemilik proyek atas kesiapan presentasi & rilis |
| Handoff final | `T36-handoff.md` | Status akhir 36/36, verifikasi ulang, higiene, batas handoff |

## 8. Verifikasi terakhir (dapat diulang)

| Perintah | Hasil terakhir | Tanggal |
| --- | --- | --- |
| `npm run db:ping --workspace server` | 4/4 OK (dev/test, app/migration) | 2026-12-13 (T34) |
| `npm run verify` | Lulus; server 14 file/82 test, client 3 file/18 test; lint/format/typecheck | 2026-12-13 (T36) |
| `npm run build` | Lulus; server `tsc` + Vite 36 modul | 2026-12-13 (T34) |
| `npm run test:e2e` | 5/5 PASS (Chromium) | 2026-12-13 (T34) |
| `NODE_ENV=test npm run demo:extreme --workspace server` | 1×200 + 2×409 `QUOTA_FULL`; SQL 5/5; penolakan `23503`/`23505`; state tetap | 2026-12-13 (T34) |
| `NODE_ENV=test npm run test:concurrency --workspace server -- --rounds=20` | 20/20 putaran sesuai ekspektasi; cleanup terverifikasi | 2026-12-13 (T34) |
| `NODE_ENV=test npm run test:concurrency --workspace server -- --rounds=1` | 1 putaran sesuai ekspektasi; cleanup terverifikasi | 2026-12-12 (T31) |
| `npm audit --omit=dev` / `npm audit` | 0 vulnerabilities | 2026-12-13 (T34) |

Perintah lengkap dan batasannya ada di `README.md` serta file bukti terkait.

## 9. Batas traceability

- Pemetaan menunjukkan **di mana** setiap requirement diimplementasikan dan diuji; pemetaan ini bukan bukti coverage 100% dan tidak menggantikan review manusia.
- Beberapa bukti bersifat manual (audit T29/T34, demo T30/T33) dan mencatat perintah + output saat dijalankan; hasil `npm audit` dapat berubah setelah tanggal tersebut.
- E2E hanya Chromium dan alur serial/stateful; race API diuji terpisah dengan runner/integration test.
- Dokumen ini tidak memuat secret, password, atau connection string; nilai rahasia hanya ada di `.env` lokal.
