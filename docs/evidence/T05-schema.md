# Bukti T05 — Migration `users`, `lecturers`, `lecturer_slots`

**Tanggal:** 2026-12-12  
**Agent:** OpenCode (`oc/deepseek-v4.1-flash-free`)  
**Database:** PostgreSQL 17.12 lokal, `aksara_test` (kosong sebelum migration)

## Perintah dan hasil

### 1. Database test kosong sebelum migration

```text
select count(*) from information_schema.tables
where table_schema not in ('pg_catalog','information_schema');
-- 0
```

### 2. `npm run db:migrate:test --workspace server`

```text
APPLIED 0001_users_lecturers_slots.sql

Database test: 1 migration baru, 0 sudah diterapkan.
```

Dijalankan ulang (idempotensi):

```text
SKIP    0001_users_lecturers_slots.sql (sudah diterapkan)

Database test: 0 migration baru, 1 sudah diterapkan.
```

### 3. Constraint pada schema

```text
     tabel      |          constraint_name          | tipe
----------------+-----------------------------------+------
 lecturer_slots | lecturer_slots_lecturer_fk        | f
 lecturer_slots | lecturer_slots_pkey               | p
 lecturer_slots | lecturer_slots_slot_no_check      | c
 lecturers      | lecturers_lecturer_code_not_blank | c
 lecturers      | lecturers_lecturer_code_unique    | u
 lecturers      | lecturers_name_not_blank          | c
 lecturers      | lecturers_pkey                    | p
 users          | users_identifier_not_blank        | c
 users          | users_identifier_unique           | u
 users          | users_name_not_blank              | c
 users          | users_password_hash_not_blank     | c
 users          | users_pkey                        | p
 users          | users_role_check                  | c
(13 rows)
```

### 4. `npm test --workspace server`

```text
 Test Files  1 passed (1)
      Tests  8 passed (8)
```

Test integrasi `server/tests/integration/schema.test.ts` memakai koneksi role
runtime (`aksara_app`) dan membuktikan:

| Kasus | SQLSTATE | Hasil |
|---|---|---|
| role pengguna `LECTURER` | 23514 (CHECK) | ditolak |
| identifier pengguna ganda | 23505 (UNIQUE) | ditolak |
| `lecturer_code` ganda | 23505 (UNIQUE) | ditolak |
| slot dengan `lecturer_id` tak ada | 23503 (FK) | ditolak |
| `slot_no` 0 dan -1 | 23514 (CHECK) | ditolak |
| slot ganda (`lecturer_id`,`slot_no`) | 23505 (PK) | ditolak |
| role runtime mencoba `CREATE TABLE` | 42501 | ditolak (tanpa DDL) |

Semua penulisan data di test dilakukan dalam transaksi dan di-rollback, sehingga
tidak ada data uji yang tertinggal.

### 5. `npm run verify`

```text
lint: exit 0
format:check: All matched files use Prettier code style!
typecheck: server dan client lulus
test: 8 passed
```

## Catatan

- Kapasitas dosen belum berupa kolom; kapasitas = jumlah baris `lecturer_slots`
  sesuai `ARCHITECTURE.md` §4.2.
- Migration memberi grant DML kepada role runtime `aksara_app`, tetapi tidak
  memberi akses ke tabel internal `schema_migrations`.
- Tabel `applications` dan `allocations` belum dibuat (T06).
