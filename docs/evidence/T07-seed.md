# Bukti T07 — Seed data demo dan fixture test

**Tanggal:** 2026-12-12  
**Agent:** OpenCode (`oc/deepseek-v4.1-flash-free`)  
**Database:** PostgreSQL 17.12 lokal (`aksara_dev`, `aksara_test`)

## Perintah dan hasil

### 1. `npm run db:seed --workspace server` (development)

```text
Seed database development selesai: 8 pengguna, 3 dosen, 8 slot, 7 pengajuan, 4 alokasi.
```

### 2. Query kuota pada development (role runtime `aksara_app`)

```text
 lecturer_code | kapasitas | terpakai | pending
---------------+-----------+----------+---------
 DSN-A         |         5 |        4 |       3
 DSN-B         |         3 |        0 |       0
 DSN-C         |         0 |        0 |       0
(3 rows)
```

- Dosen A: kapasitas 5, teralokasi 4, sisa 1, tiga pengajuan PENDING.
- Dosen B: kapasitas 3, belum ada alokasi.
- Dosen C: kapasitas 0 (kuota nol).

### 3. Akun demo

```text
 role    | count
---------+-------
 KAPRODI |     1
 STUDENT |     7
(2 rows)
```

| Peran | Identifier | Password (demo lokal) |
|---|---|---|
| Kaprodi | `kaprodi` | `Kaprodi#2026` |
| Mahasiswa teralokasi | `2210001`–`2210004` | `Mahasiswa#2026` |
| Calon mahasiswa (PENDING) | `2210101`–`2210103` | `Mahasiswa#2026` |

Password disimpan sebagai hash bcrypt (cost 12). Test membandingkan dengan
`bcrypt.compare`, dan memastikan hash tidak sama dengan teks password.

### 4. `npm run db:reset:test --workspace server`

```text
Seed database test selesai (reset): 8 pengguna, 3 dosen, 8 slot, 7 pengajuan, 4 alokasi.
```

Mode reset hanya diterima bila nama database berakhiran `_test`. Upaya reset pada
`aksara_dev` ditolak oleh `seed()` sebelum transaksi (diuji otomatis).

### 5. `npm test --workspace server`

```text
 Test Files  3 passed (3)
      Tests  23 passed (23)
```

Test baru `server/tests/integration/seed.test.ts` (5 kasus) membuktikan:

| Kasus | Hasil |
|---|---|
| 8 akun fiktif, 1 KAPRODI + 7 STUDENT, password bcrypt | PASS |
| Dosen A 5/4, Dosen B 3/0, Dosen C 0/0 | PASS |
| tiga calon mahasiswa PENDING pada Dosen A tanpa alokasi | PASS |
| seed dijalankan ulang tanpa reset tidak menggandakan data | PASS |
| reset ditolak pada database non-test (`aksara_dev`) | PASS |

### 6. `npm run verify`

```text
lint: exit 0
format:check: All matched files use Prettier code style!
typecheck: server dan client lulus
test: 23 passed
```

## Catatan

- File test kini dijalankan berurutan (`fileParallelism: false`) karena berbagi
  satu database test; reset fixture tidak boleh bertabrakan dengan transaksi lain.
- ID fixture bersifat deterministik; mode tanpa reset menghapus baris demo
  berdasarkan ID tersebut saja, sehingga data lain pada development tidak terhapus.
- Seed bukan fitur aplikasi; akun demo hanya untuk lokal/demo dan tidak boleh
  digunakan pada deployment publik.
