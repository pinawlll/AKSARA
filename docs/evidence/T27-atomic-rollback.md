# Bukti T27 — Rollback atomik dengan kegagalan yang dipaksa

Tanggal: 2026-12-12
Cakupan: TC13 (gagal setelah insert alokasi sebelum commit) dan TC14 (gagal saat perubahan beberapa slot), plus kontrol positif dan pemeriksaan fault injection pada kode produksi.

Perubahan: `server/tests/integration/atomicRollback.test.ts` (baru). Tidak ada perubahan kode produksi.

## Cara kegagalan dipaksa

Trigger PostgreSQL khusus test dibuat lewat koneksi migrasi (`TEST_DATABASE_URL_MIGRATION`) dengan dua guard:

1. `process.env.NODE_ENV === 'test'`.
2. Nama database dari `TEST_DATABASE_URL_MIGRATION` harus berakhiran `_test`.

Trigger/function yang dibuat sementara:

| Trigger | Event | Cakupan | Kegagalan |
| --- | --- | --- | --- |
| `t27_fail_allocation_insert` | `AFTER INSERT` on `allocations` | hanya `application_id` pengajuan target | setelah insert alokasi |
| `t27_fail_slot_insert` | `AFTER INSERT` on `lecturer_slots` | hanya dosen target, `slot_no = 6` | di tengah penambahan slot 4–8 |
| `t27_fail_slot_delete` | `AFTER DELETE` on `lecturer_slots` | hanya dosen target, `slot_no = 5` | di tengah penurunan kapasitas 5 → 4 |

Semua trigger dan function dihapus pada `afterAll` (dan pada awal pembuatan memakai `drop ... if exists` agar idempoten).

## Hasil aktual

- Test fokus `npm test --workspace server -- --run tests/integration/atomicRollback.test.ts`: **1 file, 5/5 PASS**.
- `npm run verify`: **lulus**; server **14 file / 82 test**, client **3 file / 18 test**; lint, format check, typecheck lulus.
- `npm run build`: **lulus**; server `tsc` dan client Vite (36 modul) sukses.
- Pemeriksaan pasca-test pada `aksara_test`: `pg_trigger` non-internal `[]`, `pg_proc` bernama `t27%` `[]` — tidak ada objek uji yang tertinggal.
- `grep` pola `create trigger` / `raise exception` pada `server/src`: **tidak ada hasil** (fault injection hanya di test, tidak di endpoint produksi).

## Assertion per skenario

### 1. Gagal setelah insert alokasi

- Respons `500` dengan body tepat `{"error":{"code":"INTERNAL_ERROR","message":"Terjadi kesalahan pada server."}}`.
- Body tidak memuat `T27`, `plpgsql`, atau `raise exception`, dan tidak ada `data` (bukan sukses palsu).
- Setelah request: `decision = OPEN`, alokasi untuk pengajuan `0`, kapasitas dosen `5`, allocated `4` (sama persis dengan sebelum request).
- Total `allocations` tetap `4`; `rejected_by`/`rejected_at` tetap `null` (tidak ada metadata parsial).

### 2. Gagal di tengah penambahan slot (3 → 8, gagal di slot 6)

- Respons `500` generik seperti di atas.
- State dosen kembali `capacity = 3`, `max_slot_no = 3`, `allocated = 0`.
- Tidak ada baris slot `4–8` yang tersisa.

### 3. Gagal di tengah penurunan slot (5 → 4, gagal saat menghapus slot 5)

- Respons `500` generik.
- State dosen kembali `capacity = 5`, `max_slot_no = 5`, `allocated = 4`.
- Slot 5 tetap ada (penghapusan di-rollback).

### 4. Kontrol positif

- Dengan trigger `t27_fail_allocation_insert` di-`disable` sementara, approval yang sama berhasil `200`, alokasi tercatat (`allocations = 1`, `allocated = 5`).
- Ini membuktikan respons `500` pada skenario 1–3 berasal dari kegagalan yang disuntikkan, bukan endpoint yang rusak; trigger di-`enable` kembali di blok `finally`.

### 5. Pemeriksaan statis

- Test memindai seluruh `server/src/**/*.ts` dan gagal jika menemukan `create trigger`, `create or replace trigger`, atau `raise exception`.

## Batas verifikasi

- Kegagalan disimulasikan pada level database (trigger) di database test; bukan crash proses Node, kegagalan jaringan, atau kegagalan disk.
- Tidak menguji rollback DDL/migration (sudah dicakup T05–T06) dan bukan pengganti uji beban T25–T26.
- Trigger dihapus setelah suite; database test tidak menyimpan artefak uji.
