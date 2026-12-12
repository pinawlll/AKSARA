# Paket bukti T30 — Review bukti hard problem (HUMAN REVIEW)

Tanggal disiapkan: 2026-12-12
Commit: `4b76128` (HEAD, sama dengan `origin/main`) — tidak ada perubahan kode produksi.
Database: PostgreSQL 17.12 lokal, **`aksara_test`** (bukan data development).
Status gate: **DISETUJUI pemilik proyek pada 2026-12-12** (lihat bagian F); T30 dicentang di `TASKS.md`.

Dokumen ini merangkum bukti nyata (bukan klaim) untuk hard problem 30%: integritas kuota pada approval paralel, alokasi keenam, rollback, dan constraint database.

## Artefak output mentah

| File | Isi |
| --- | --- |
| `docs/evidence/T30-concurrency-output.txt` | Runner concurrency 3 putaran (1×200 + 2×409 `QUOTA_FULL`) terhadap `aksara_test` |
| `docs/evidence/T30-hard-problem-output.txt` | Demo SQL sebelum/sesudah + approve 1 sukses/2 gagal + penolakan langsung level DB |
| `docs/evidence/T30-rollback-constraint-output.txt` | Test `atomicRollback` (T27) + `applications` (termasuk constraint langsung T23): 2 file, 16/16 PASS |
| `docs/evidence/T25-concurrency-runner-output.txt` | Bukti lama 20 putaran (T25), tetap berlaku |

## A. Concurrency: 3 request submit → 3 approve paralel

Runner: `NODE_ENV=test npm run test:concurrency --workspace server -- --rounds=3`

Hasil aktual (`T30-concurrency-output.txt`):

- `database: aksara_test`, `poolMax: 10`, `fixtureCleanupVerified: true`.
- 3 putaran; **setiap putaran** menghasilkan tepat:
  - 1 respons `200` (sukses),
  - 2 respons `409 QUOTA_FULL`,
  - SQL: `capacity=5, allocated=5, pending=2, duplicate_students=0, distinct_slots=5`.
- Ringkasan regex atas file: `rounds=3`, `status 200=3`, `status 409=6`.

Bukti 20 putaran sebelumnya (T25) menunjukkan pola yang sama untuk 20/20 putaran: setiap putaran 1 sukses + 2 `QUOTA_FULL`, tanpa duplikasi, 5 slot berbeda.

## B. SQL sebelum dan sesudah approval

Dari `T30-hard-problem-output.txt` (langsung ke `aksara_test`, dosen DSN-A):

| Tahap | capacity | allocated | pending | slots | Alokasi |
| --- | --- | --- | --- | --- | --- |
| Sebelum | 5 | 4 | 3 | 1–5 | slot 1–4 (2210001–2210004) |
| Setelah approve 2201 → **HTTP 200** | 5 | **5** | 2 | 1–5 | slot 1–5 (slot 5 = 2210101) |
| Setelah approve 2202 → **HTTP 409 `QUOTA_FULL`** | 5 | 5 | 2 | 1–5 | tidak berubah |
| Setelah approve 2203 → **HTTP 409 `QUOTA_FULL`** | 5 | 5 | 2 | 1–5 | tidak berubah |
| State akhir | 5 | 5 | 2 | 1–5 | identik; `state_unchanged=true` |

Pesan API untuk penolakan: `Kuota dosen sudah penuh.` (`QUOTA_FULL`).

## C. Mengapa database menolak alokasi keenam

Kapasitas **bukan counter**: `capacity = COUNT(lecturer_slots)`. Dosen DSN-A memiliki tepat slot `1..5`; tidak ada baris slot 6.

Dua lapis penolakan:

1. **Service (jalur API):** transaksi mengunci row dosen, menghitung alokasi, lalu menolak dengan `409 QUOTA_FULL` sebelum insert. Ini yang terlihat di bagian B.
2. **Database (invariant terakhir, tetap berlaku walau service dilewati):**
   - Insert alokasi `slot_no = 6` → **SQLSTATE `23503`**, constraint **`allocations_slot_fk`** (`insert or update on table "allocations" violates foreign key constraint "allocations_slot_fk"`) karena slot 6 tidak ada di `lecturer_slots`.
   - Insert alokasi ke slot 1 yang sudah terisi → **SQLSTATE `23505`**, constraint **`allocations_slot_unique`** (`duplicate key value violates unique constraint "allocations_slot_unique"`).
   - Keduanya dijalankan di dalam transaksi lalu di-rollback; state akhir tetap `capacity=5, allocated=5, pending=2` (`state_unchanged=true`).

Artinya alokasi ke-6 **tidak mungkin** tersimpan: tidak ada slot fisik untuk dirujuk, dan slot yang ada sudah unik-terisi.

## D. Rollback atomik (T27)

Perintah: `npm test --workspace server -- --run tests/integration/atomicRollback.test.ts tests/integration/applications.test.ts`

Hasil: **2 file, 16/16 PASS** (`T30-rollback-constraint-output.txt`).

Tiga kegagalan yang dipaksa lewat trigger khusus DB test (guard `NODE_ENV=test` + nama DB `_test`), lalu diverifikasi:

1. Gagal **setelah insert alokasi**: `decision` tetap `OPEN`, 0 alokasi, `rejected_by`/`rejected_at` tetap `null`, kapasitas/allocated utuh.
2. Gagal **di tengah penambahan slot** (3→8, gagal di slot 6): kembali `capacity=3`, `max_slot_no=3`, tidak ada slot 4–8 tersisa.
3. Gagal **di tengah penurunan slot** (5→4, gagal hapus slot 5): kembali `capacity=5`, slot 5 tetap ada.
4. Kontrol positif: approval yang sama berhasil `200` saat trigger di-disable → membuktikan `500` berasal dari kegagalan yang disuntikkan.
5. Respons gagal selalu `500 INTERNAL_ERROR` generik tanpa detail SQL, dan tidak ada fault injection di `server/src`.

## E. Constraint langsung (T23, dijalankan ulang di T30)

Test `applications.test.ts` menjalankan SQL langsung dan memeriksa SQLSTATE + nama constraint:

| Kasus | Ditolak dengan |
| --- | --- |
| Slot tidak ada | `23503 allocations_slot_fk` |
| Slot sudah teralokasi | `23505 allocations_slot_unique` |
| Mahasiswa sudah teralokasi di pengajuan lain | `23505 allocations_student_id_unique` |
| Mahasiswa/dosen tidak konsisten dengan pengajuan | `23503 allocations_application_consistency_fk` |
| Alokasi pada pengajuan REJECTED | `23503 allocations_application_consistency_fk` |
| Hapus slot terisi | `23503 allocations_slot_fk` |

Snapshot jumlah tabel setelah setiap penolakan identik dengan sebelum operasi (tidak ada partial write).

## F. Yang perlu diverifikasi pemilik proyek

- [x] Output concurrency menunjukkan **1 sukses + 2 gagal** `QUOTA_FULL` per putaran, total 5/5, tanpa duplikasi.
- [x] SQL sebelum/sesudah menunjukkan `allocated` naik hanya pada approval sukses, dan penolakan tidak mengubah state.
- [x] Penjelasan penolakan alokasi ke-6 dapat diterima: tidak ada slot fisik (FK) dan slot unik (constraint).
- [x] Bukti rollback meyakinkan: state/metadata/kapasitas kembali utuh setelah kegagalan paksa.
- [x] Constraint database menolak kasus tidak valid dengan SQLSTATE/nama constraint yang diharapkan.
- [x] Tidak ada klaim yang melampaui output nyata di atas.

Checklist diverifikasi ulang dan dicentang pada 2026-12-13 setelah pemilik proyek menyetujui T30; seluruh item sudah dicocokkan dengan output mentah.

**Keputusan pemilik proyek:** [x] Disetujui · [ ] Perlu perbaikan
Tanggal & catatan persetujuan: 2026-12-12 — pemilik proyek menyetujui bukti hard problem melalui sesi chat (concurrency, SQL sebelum/sesudah, penolakan alokasi ke-6, rollback, constraint).

## Batas verifikasi

- Bukti dijalankan pada `aksara_test` dengan seed fiktif; bukan data produksi.
- Concurrency T30 memakai 3 putaran untuk demonstrasi cepat; bukti 20 putaran ada di T25 dan tetap berlaku.
- Rollback disimulasikan lewat trigger PostgreSQL di DB test, bukan crash proses/jaringan/disk.
- Concurrency/rollback tidak menggantikan review manusia atas desain dan kode.
