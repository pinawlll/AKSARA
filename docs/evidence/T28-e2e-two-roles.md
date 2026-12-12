# Bukti T28 — E2E dua peran (Playwright)

Tanggal: 2026-12-12
Cakupan: login dua peran, route guard, submit, approve, konflik kuota penuh (409), reject, logout, dan responsivitas; dijalankan pada Chromium terhadap API Express + PostgreSQL nyata.

## Perubahan

| File | Isi |
| --- | --- |
| `playwright.config.ts` (baru) | 1 worker, serial, API port 3100 + Vite 5174, API `NODE_ENV=test` dengan `DATABASE_URL` DB test, trace/screenshot saat gagal |
| `e2e/global-setup.ts` (baru) | `db:migrate:test` + `db:reset:test` sebelum suite (seed bersih, reset ditolak untuk DB non-`_test`) |
| `e2e/two-roles.spec.ts` (baru) | 5 skenario dua peran |
| `client/vite.config.ts` | Target proxy `/api` dapat di-override `VITE_API_PROXY_TARGET`; default tetap `127.0.0.1:3000` |
| `client/src/styles/global.css` | Perbaikan responsif: `minmax(min(16rem, 100%), 1fr)`, `min-width: 0` pada panel/field, input `width/max-width: 100%`, `overflow-wrap: anywhere` |
| `package.json` | Script `test:e2e` |
| `.prettierignore` | Abaikan `playwright-report/`, `test-results/`, `blob-report/` |
| `README.md`, `TASKS.md` | Dokumentasi E2E, status, log |

Dependency baru: `@playwright/test` 1.66.0 (dev, root). Browser Chromium 1259 diunduh ke
`%LOCALAPPDATA%\ms-playwright` (di luar repo) dengan `npx playwright install chromium`.
`.gitignore` sudah mengabaikan `playwright-report/`, `test-results/`, dan `blob-report/`.

## Lingkungan

- Node.js v24.16.0, npm 11, Windows 11.
- PostgreSQL 17.12 lokal (portable, `127.0.0.1:5432`), database `aksara_test`.
- Chromium headless via Playwright 1.66.0.
- API E2E: `http://127.0.0.1:3100`; web E2E: `http://localhost:5174`.

## Hasil aktual

- `npm run test:e2e`: **5/5 PASS**, berjalan 3× (sebelum/sesudah penambahan assert
  responsif Kaprodi dan sesudah `prettier`) dengan hasil sama.
- `npm run verify`: **lulus**; server 14 file/82 test, client 3 file/18 test; lint, format,
  typecheck lulus.
- `npm run build`: **lulus**; server `tsc` dan client Vite 36 modul.

```
✓ 1 rute terlindungi mengarah ke login saat belum masuk
✓ 2 mahasiswa: login, guard peran, responsif, dan logout
✓ 3 kaprodi: menolak pengajuan dan daftar langsung diperbarui
✓ 4 mahasiswa: submit pengajuan baru dan riwayat diperbarui
✓ 5 kaprodi: approve, konflik kuota penuh 409, reject, dan logout
5 passed
```

## Assertion per skenario

1. **Anonim:** `GET /mahasiswa` (reload) → `/login` + notice “Silakan masuk terlebih dahulu”.
2. **Mahasiswa:** login `2210101` → dashboard + riwayat PENDING; navigasi SPA ke `/kaprodi`
   diarahkan kembali ke `/mahasiswa`; viewport 390×844 tanpa overflow horizontal
   (`scrollWidth ≤ clientWidth + 1`) dan tombol kirim/keluar terlihat; logout → `/login`.
3. **Kaprodi:** login → dashboard; viewport 390×844 tanpa overflow horizontal; tolak
   pengajuan 2201 dengan alasan → notice sukses dan item hilang dari daftar (refetch).
4. **Mahasiswa:** submit pengajuan baru ke DSN-A → notice “berhasil dikirim … PENDING” dan
   riwayat menampilkan pengajuan baru berstatus PENDING.
5. **Kaprodi:** approve pengajuan baru → respons **200**, daftar alokasi menampilkan
   “Slot 5”; approve pengajuan berikutnya → respons **409** dan alert
   “Kuota dosen sudah penuh.” sementara item tetap PENDING; reject pengajuan terakhir →
   item hilang; logout → `/login`.

## Temuan saat iterasi (diperbaiki, bukan dilonggarkan)

1. **Guard peran diuji lewat `page.goto()` gagal karena sesi memang hanya di memori** —
   reload penuh menghapus sesi dan mengarah ke `/login`. Test diubah memakai navigasi SPA
   (`history.pushState` + `popstate`) agar guard `RequireRole` benar-benar dievaluasi tanpa
   mengubah kontrak sesi. Perilaku “refresh = login ulang” tetap sesuai desain.
2. **Overflow horizontal nyata 7 px pada lebar 390 px** (398 vs 391). Penyebab: track grid
   `minmax(16rem, 1fr)` tidak boleh lebih kecil dari min-content, dan `<select>` dengan teks
   opsi panjang memperlebar panel. Diperbaiki di CSS (lihat tabel perubahan), lalu E2E
   diulang sampai lulus pada dashboard Mahasiswa dan Kaprodi.

## Batas verifikasi

- Hanya Chromium (tidak Firefox/WebKit) dan hanya dua ukuran viewport (390×844 dan 1280×800).
- Alur E2E bersifat serial dan stateful: skenario 3–5 bergantung pada hasil skenario
  sebelumnya. Suite harus dijalankan utuh; `global-setup` menjamin mulai dari seed bersih.
- `npm run test:e2e` tidak termasuk `npm run verify` (butuh browser) dan tidak boleh
  dijalankan bersamaan dengan `npm test` karena memakai DB test yang sama.
- E2E tidak menggantikan uji race API (T25–T26), rollback (T27), atau RBAC API (T10).
- Data demo fiktif dipakai; tidak ada kredensial nyata di test.
