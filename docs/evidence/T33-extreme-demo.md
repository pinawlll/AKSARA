# Bukti T33 — Skenario demo ekstrem (hard problem)

Tanggal: 2026-12-12
Commit acuan: `9a9ea58` (HEAD == `origin/main` sebelum T33).
Database: PostgreSQL 17.12 lokal, **`aksara_test`** dengan seed fiktif.
Skrip: `server/scripts/extreme-demo.ts` (`npm run demo:extreme`).

## 1. Skenario

Seed Dosen **DSN-A** (`00000000-0000-4000-8000-000000001001`): kapasitas **5** slot, sudah **4** alokasi (slot 1–4), dan **3** pengajuan pending (2210101, 2210102, 2210103).

Tiga request `POST /api/v1/applications/:id/approve` dikirim **bersamaan** memakai barrier, lalu skrip memeriksa respons HTTP, state SQL, dan penolakan langsung di level database. Skrip melakukan assertion; bila invariant tidak terpenuhi, proses keluar dengan kode 1.

## 2. Hasil dry run aktual

Perintah:

```bash
npm run db:reset:test --workspace server
NODE_ENV=test npm run demo:extreme --workspace server
```

Keluaran (`docs/evidence/T33-extreme-demo-output.txt`), kode keluar **0**:

| Tahap | capacity | allocated | pending | distinct_slots | duplicate_students |
| --- | --- | --- | --- | --- | --- |
| Seed awal | 5 | 4 | 3 | 4 | 0 |
| Setelah 1 sukses + 2 gagal | 5 | **5** | 2 | 5 | 0 |
| State akhir (setelah insert di-rollback) | 5 | 5 | 2 | 5 | 0 |

Respons paralel:

| Pengajuan | Mahasiswa | HTTP | Kode |
| --- | --- | --- | --- |
| 2201 | 2210101 | **200** | — |
| 2202 | 2210102 | **409** | `QUOTA_FULL` |
| 2203 | 2210103 | **409** | `QUOTA_FULL` |

Pesan API untuk kedua kegagalan: `Kuota dosen sudah penuh.`

Alokasi akhir: slot `1:2210001`, `2:2210002`, `3:2210003`, `4:2210004`, `5:2210101` — kapasitas penuh 5/5, tidak ada duplikasi mahasiswa/slot.

## 3. Alasan constraint menolak alokasi ke-6

Dua `INSERT` langsung dijalankan di dalam transaksi lalu di-rollback:

| Percobaan | SQLSTATE | Constraint | Pesan |
| --- | --- | --- | --- |
| `slot_no = 6` (slot tidak ada) | **23503** | **`allocations_slot_fk`** | `insert or update on table "allocations" violates foreign key constraint "allocations_slot_fk"` |
| `slot_no = 1` (slot sudah terisi) | **23505** | **`allocations_slot_unique`** | `duplicate key value violates unique constraint "allocations_slot_unique"` |

Kapasitas bukan counter: `capacity = COUNT(lecturer_slots)`; DSN-A hanya memiliki slot 1–5. Alokasi ke-6 tidak mungkin tersimpan karena tidak ada baris slot yang dapat dirujuk, dan slot yang ada sudah unik-terisi.

Setelah kedua percobaan, snapshot state identik dengan sebelum percobaan (`stateUnchanged=true`).

## 4. Rollback

Perintah: `npm test --workspace server -- --run tests/integration/atomicRollback.test.ts`

Hasil (`docs/evidence/T33-rollback-output.txt`): **1 file, 5/5 PASS**, kode keluar **0**. Test memaksa kegagalan setelah insert alokasi, di tengah penambahan slot, dan di tengah pengurangan slot; state/metadata/kapasitas kembali utuh, respons `500 INTERNAL_ERROR` generik, dan kontrol positif `200` saat trigger uji dimatikan.

## 5. Regresi

| Perintah | Hasil |
| --- | --- |
| `npm run typecheck --workspace server` | Lulus (exit 0) |
| `npm run verify` | **Lulus** — lint, format check, typecheck, server 82/82, client 18/18 |
| `npm run db:reset:test --workspace server` setelah demo | Seed bersih: 8 pengguna, 3 dosen, 8 slot, 7 pengajuan, 4 alokasi |

## 6. Batas

- Demo memakai `aksara_test` dan seed fiktif, bukan data produksi.
- Skrip membutuhkan seed awal tepat `capacity=5 allocated=4 pending=3`; bila tidak, skrip menolak berjalan dan meminta reset.
- Rollback disimulasikan lewat trigger PostgreSQL khusus DB test (T27), bukan crash proses/jaringan/disk.
- Demo membuktikan perilaku pada PostgreSQL lokal ini; bukan jaminan bebas bug pada lingkungan lain.
