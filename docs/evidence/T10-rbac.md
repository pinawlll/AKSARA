# Bukti T10 — RBAC dan ownership guard

**Tanggal:** 2026-12-12  
**Agent:** OpenCode (`oc/deepseek-v4.1-flash-free`)  
**Database:** PostgreSQL 17.12 lokal (`aksara_test`)

## Implementasi

| Komponen | File |
|---|---|
| Middleware role (STUDENT/KAPRODI) | `server/src/middleware/authorize.ts` |
| Helper kepemilikan pengajuan + error 404 | `server/src/services/ownership.ts` |
| Middleware autentikasi (role dari DB) | `server/src/middleware/authenticate.ts` (T09) |

Aturan:
- `requireRole('STUDENT' | 'KAPRODI')` dipasang setelah `authenticate`.
- Tanpa token → `401 UNAUTHORIZED`; role tidak berhak → `403 FORBIDDEN`.
- Role yang diperiksa adalah role **aktual dari database** pada setiap request.
- Akses pengajuan milik mahasiswa lain → `404 NOT_FOUND` (bukan 403) agar
  keberadaan data tidak bocor (TC02).
- Kaprodi boleh mengakses semua pengajuan.

## Perintah dan hasil

### `npm run typecheck --workspace server`, `npm run lint`, `npm test --workspace server`

```text
typecheck: exit 0
lint: exit 0

 Test Files  6 passed (6)
      Tests  40 passed (40)
```

Test baru:

`server/tests/integration/rbac.test.ts` (4 kasus, endpoint uji hanya di file test):

| Kasus | Hasil |
|---|---|
| request tanpa token | 401 `UNAUTHORIZED` |
| token STUDENT ke endpoint KAPRODI | 403 `FORBIDDEN` |
| token sesuai role | 200 (STUDENT dan KAPRODI) |
| role diubah di DB setelah token diterbitkan | 403 → 200 setelah naik role → 403 setelah diturunkan, memakai token yang sama |

`server/tests/unit/ownership.test.ts` (3 kasus):

| Kasus | Hasil |
|---|---|
| mahasiswa mengakses pengajuan sendiri | diizinkan |
| mahasiswa mengakses pengajuan mahasiswa lain | `ApiError` 404 `NOT_FOUND` |
| Kaprodi mengakses pengajuan siapa pun | diizinkan |

### `npm run verify`

```text
lint: exit 0
format:check: All matched files use Prettier code style!
typecheck: server dan client lulus
test: 40 passed
```

## Catatan

- Belum ada endpoint domain (pengajuan/dosen) pada tahap ini; helper ownership
  akan dipakai oleh `GET /applications/:id` dan endpoint terkait pada T14–T16.
- Pemeriksaan kepemilikan endpoint aktual dijadwalkan T22 (TC02).
- Endpoint uji RBAC tidak ditambahkan ke aplikasi produksi.
