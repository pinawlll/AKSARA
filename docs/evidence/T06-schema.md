# Bukti T06 — Migration `applications` dan `allocations`

**Tanggal:** 2026-12-12  
**Agent:** OpenCode (`oc/deepseek-v4.1-flash-free`)  
**Database:** PostgreSQL 17.12 lokal, `aksara_test` (migration 0001 sudah terpasang)

## Perintah dan hasil

### 1. `npm run db:migrate --workspace server` (development)

```text
SKIP    0001_users_lecturers_slots.sql (sudah diterapkan)
APPLIED 0002_applications_allocations.sql

Database development: 1 migration baru, 1 sudah diterapkan.
```

### 2. `npm run db:migrate:test --workspace server`

```text
SKIP    0001_users_lecturers_slots.sql (sudah diterapkan)
SKIP    0002_applications_allocations.sql (sudah diterapkan)

Database test: 0 migration baru, 2 sudah diterapkan.
```

### 3. Constraint pada `applications` dan `allocations`

```text
    tabel      |            constraint_name             | tipe
---------------+----------------------------------------+------
 allocations   | allocations_application_consistency_fk | f
 allocations   | allocations_application_decision_check | c
 allocations   | allocations_application_fk             | f
 allocations   | allocations_application_id_unique      | u
 allocations   | allocations_approved_by_fk             | f
 allocations   | allocations_lecturer_fk                | f
 allocations   | allocations_pkey                       | p
 allocations   | allocations_slot_fk                    | f
 allocations   | allocations_slot_no_check              | c
 allocations   | allocations_slot_unique                | u
 allocations   | allocations_student_fk                 | f
 allocations   | allocations_student_id_unique          | u
 applications  | applications_decision_check            | c
 applications  | applications_identity_decision_unique  | u
 applications  | applications_lecturer_fk               | f
 applications  | applications_pkey                      | p
 applications  | applications_rejected_by_fk            | f
 applications  | applications_rejection_metadata_check  | c
 applications  | applications_student_fk                | f
 applications  | applications_summary_length_check      | c
 applications  | applications_title_length_check        | c
(21 rows)
```

### 4. Index (termasuk partial unique index)

```text
 allocations  | allocations_application_id_unique     | UNIQUE (application_id)
 allocations  | allocations_pkey                       | UNIQUE (id)
 allocations  | allocations_slot_unique                | UNIQUE (lecturer_id, slot_no)
 allocations  | allocations_student_id_unique          | UNIQUE (student_id)
 applications | applications_created_at_idx           | (created_at DESC)
 applications | applications_identity_decision_unique | UNIQUE (id, student_id, lecturer_id, decision)
 applications | applications_lecturer_decision_idx    | (lecturer_id, decision)
 applications | applications_one_open_per_student     | UNIQUE (student_id) WHERE decision = 'OPEN'
 applications | applications_pkey                     | UNIQUE (id)
```

### 5. `npm test --workspace server`

```text
 Test Files  2 passed (2)
      Tests  18 passed (18)
```

Test baru: `server/tests/integration/applications.test.ts` (10 kasus) memakai role
runtime `aksara_app` dan membuktikan:

| Kasus | SQLSTATE | Hasil |
|---|---|---|
| pengajuan OPEN kedua untuk mahasiswa yang sama | 23505 (`applications_one_open_per_student`) | ditolak |
| dua riwayat REJECTED untuk mahasiswa yang sama | — | diterima (tidak dibatasi) |
| judul 3 karakter / ringkasan 12 karakter | 23514 (CHECK panjang) | ditolak |
| REJECTED tanpa metadata / alasan 2 karakter | 23514 (`..._rejection_metadata_check`) | ditolak |
| OPEN dengan metadata penolakan | 23514 (`..._rejection_metadata_check`) | ditolak |
| alokasi valid pada slot 1 | — | diterima; status turunan APPROVED, kapasitas 5, terpakai 1 |
| alokasi untuk pengajuan REJECTED | 23503 (`allocations_application_consistency_fk`) | ditolak |
| alokasi dengan mahasiswa berbeda | 23503 (`allocations_application_consistency_fk`) | ditolak |
| alokasi dengan dosen berbeda | 23503 (`allocations_application_consistency_fk`) | ditolak |
| alokasi ke slot 99 yang tidak ada | 23503 (`allocations_slot_fk`) | ditolak |
| dua alokasi pada slot 1 dosen yang sama | 23505 (`allocations_slot_unique`) | ditolak |
| alokasi kedua untuk pengajuan yang sama | 23505 (`allocations_application_id_unique`) | ditolak |
| hapus slot terisi / hapus pengajuan beralokasi | 23503 | ditolak |
| ubah decision OPEN menjadi REJECTED setelah alokasi | 23503 (`allocations_application_consistency_fk`, ON UPDATE RESTRICT) | ditolak |

### 6. `npm run verify`

```text
lint: exit 0
format:check: All matched files use Prettier code style!
typecheck: server dan client lulus
test: 18 passed
```

## Catatan

- APPROVED tidak disimpan sebagai kolom; status diturunkan dari
  `decision = 'OPEN'` + keberadaan baris `allocations`.
- FK gabungan `(application_id, student_id, lecturer_id, application_decision)` →
  `applications (id, student_id, lecturer_id, decision)` mencegah alokasi pada
  pengajuan REJECTED dan mencegah penolakan setelah alokasi ada.
- Slot terpakai tidak dapat dihapus karena FK `allocations_slot_fk`.
- Belum ada service transaksi approve/reject; pengujian transaksi/konkurensi
  menyusul pada T09+ dan T19/T24–T27.
