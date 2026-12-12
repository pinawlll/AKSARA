# Bukti T29 — Audit kualitas, keamanan, dan technical debt

Tanggal: 2026-12-12
Cakupan: lint, format, typecheck, unit/integration test, build, dependency audit (prod & dev), scan secret pada file tracked, inventaris lisensi, review error handling, parameterisasi query, RBAC/autentikasi, dan scan statis pola berbahaya.
Commit yang diaudit: `1ebffd5` (HEAD == `origin/main`, working tree bersih sebelum audit).

**Tidak ada perubahan kode produksi pada T29** — audit tidak menemukan temuan kritis yang memerlukan perbaikan.

## 1. Perintah dan hasil aktual

| Perintah | Hasil |
| --- | --- |
| `npm run db:ping --workspace server` | **4/4 OK** (dev/test, app/migrator) |
| `npm run verify` | **LULUS** — lint, format check, typecheck (`tsc --noEmit` server+client), server **14 file / 82 test**, client **3 file / 18 test** |
| `npm run build` | **LULUS** — server `tsc` → `dist/`, client Vite 36 modul (exit 0) |
| `npm run test:e2e` | **5/5 PASS** (Chromium, exit 0) — regresi E2E dijalankan ulang pada audit ini |
| `npm audit --omit=dev` | **0 vulnerabilities** |
| `npm audit` (termasuk dev) | **0 vulnerabilities** |
| `npm ls --all` | Tidak ada `UNMET DEPENDENCY`/`invalid`/`extraneous`; 78 *unmet optional dependency* adalah binary platform lain (esbuild/rolldown/canvas) dan normal |

## 2. Scan secret (hanya file tracked git: 134 file)

Pola yang dipindai: private key, URL dengan password, Google API key, Stripe live key, AWS access key, literal JWT, dan assignment `password/secret/apiKey` yang di-hardcode.

Hasil: **7 match, semuanya bukan secret nyata** dan diklasifikasikan sebagai berikut.

| Lokasi | Isi | Klasifikasi |
| --- | --- | --- |
| `.env.example` baris 13, 14, 17, 18 | `postgresql://...:GANTI_PASSWORD@127.0.0.1/...` | Placeholder, bukan nilai nyata; file contoh memang di-commit |
| `server/scripts/concurrency-runner.ts:14` | `ConcurrencyRunner#2026` | Password fixture sementara untuk user uji di `aksara_test` |
| `server/tests/integration/applicationRaces.test.ts:13` | `RaceFixture#2026` | Password fixture test di `aksara_test` |
| `server/tests/integration/rbac.test.ts:33` | `RBAC#12345` | Password fixture test di `aksara_test` |

Verifikasi tambahan:
- `git check-ignore -v .env` → `.gitignore:10:.env .env` (file `.env` benar-benar di-ignore).
- `git ls-files --error-unmatch .env` → **tidak terlacak**; hanya `.env.example` yang tracked.
- Hash bcrypt dummy di `authService.ts` adalah hash tetap untuk mitigasi *user enumeration*, bukan password siapa pun.
- Tidak ada connection string/JWT secret nyata di file tracked; nilai nyata hanya di `.env` lokal (tidak dibaca/dicetak dalam audit ini).

## 3. Inventaris lisensi (dependency produksi)

Sumber: `package-lock.json` + `node_modules/<pkg>/package.json`, hanya paket non-dev (**112 paket produksi**).

| Lisensi | Jumlah |
| --- | --- |
| MIT | 101 |
| ISC | 7 |
| BSD-3-Clause | 2 |
| BSD-2-Clause | 1 |
| Apache-2.0 | 1 |

- **Tidak ada** GPL/AGPL/LGPL/SSPL/CC-BY-NC atau lisensi copyleft kuat pada dependency produksi.
- Tidak ada paket tanpa field lisensi.
- Semua entri `resolved` di lockfile berasal dari `https://registry.npmjs.org/` (404 entri); **tidak ada** dependency `git+`/`http://`.
- Semua dependency yang dideklarasikan benar-benar dipakai (express, cors, helmet, pg, zod, bcrypt, jsonwebtoken, express-rate-limit, dotenv, react, react-dom, react-router-dom).

## 4. Review query SQL (parameterisasi)

- Seluruh nilai dari user dikirim sebagai parameter `$1..$n` (`pool.query`/`client.query` dengan array values).
- Interpolasi template literal di `server/src` hanya untuk **fragmen statis** dan **indeks placeholder**, bukan data user:
  - `applicationRepository.ts`: `conditions.push('... = $' + n)`, `ALLOCATION_ROWS_QUERY`/`APPLICATION_ROWS_QUERY` (konstanta), `limit $n offset $n`.
  - `userRepository.ts`: `select ${USER_COLUMNS} ... where id = $1` (`USER_COLUMNS` konstanta).
  - `allocationRepository.ts`: subquery dari konstanta.
- **Tidak ditemukan** string concatenation nilai user ke SQL; tidak ada identifikasi SQL injection pada jalur yang ditinjau.
- Validasi UUID/enum/panjang/capacity dilakukan di controller (zod) sebelum menyentuh repository.

## 5. Review error handling dan kebocoran informasi

- `middleware/errorHandler.ts`: `ApiError` diteruskan dengan status + kode stabil; error tak terduga → **500 generik** `INTERNAL_ERROR`/`Terjadi kesalahan pada server.` tanpa stack/SQL.
- Log server hanya mencatat `error.message` internal (tidak ke klien); tidak mencetak password/hash/token/connection string.
- `app.ts`: `x-powered-by` dimatikan, `helmet()` aktif, CORS allowlist dari `CORS_ORIGIN`, body JSON dibatasi `100kb`.
- `authService.ts`: bcrypt compare terhadap hash dummy saat identifier tidak ada (waktu respons setara), pesan login selalu generik; JWT diverifikasi dengan `algorithms: ['HS256']`, issuer, audience, expiry; role dibaca ulang dari DB.
- `models/user.ts`: tipe publik tidak memuat `passwordHash`; `toPublicUser` hanya mengembalikan id/identifier/name/role.
- Semua route terlindungi memakai `authenticate`; operasi tulis/approve/reject/kuota memakai `requireRole('KAPRODI')`, submit/history mahasiswa `requireRole('STUDENT')`, akses detail pengajuan dicek kepemilikannya.
- `routes/auth.ts`: rate limit login 10 percobaan gagal / 15 menit / IP, login sukses tidak dihitung.

## 6. Scan statis pola berbahaya

| Pola | Hasil |
| --- | --- |
| `dangerouslySetInnerHTML` / `innerHTML` / `document.write` / `eval(` / `new Function(` | Tidak ada di kode produksi; satu-satunya `innerHTML` ada di assertion test (`client/tests/auth-ui.test.tsx`) yang memastikan token tidak muncul di DOM |
| `: any` / `as any` / `@ts-ignore` / `@ts-expect-error` | Tidak ada di `server/src` maupun `client/src` |
| `TODO` / `FIXME` / `HACK` / `XXX` | Tidak ada |
| `console.log` di `src` | Hanya pesan startup/CLI (port, migration, seed, ping) — tidak ada data sensitif |

## 7. Temuan kritis

**Tidak ada temuan kritis yang terbuka.** Semua pemeriksaan wajib lulus dan tidak ada kerentanan dependency yang dilaporkan.

## 8. Technical debt / risiko residual (dicatat, bukan blocker)

1. **Sesi hanya di memori** — refresh halaman = login ulang; sesuai kontrak MVP dan sudah diuji di T28, tetapi bukan pengalaman pengguna ideal.
2. **Tidak ada revocation token** — JWT stateless berlaku maksimal 15 menit; logout hanya menghapus state klien. Kompromi token tetap valid sampai expiry (didokumentasikan).
3. **Rate limit in-memory per proses** — tidak terbagi antar instance; `trust proxy` tidak diatur (perlu ditinjau saat deployment di belakang reverse proxy).
4. **HTTPS/HSTS tidak ditegakkan aplikasi** — menjadi tanggung jawab deployment; `helmet` tidak memaksa TLS tanpa konfigurasi server.
5. **Observability minimal** — `console.error` hanya mencatat `error.message` tanpa stack/structured log; cukup untuk MVP, belum untuk operasi produksi.
6. **`npm audit` belum menjadi gate CI** — audit dijalankan manual pada T29; otomasi CI belum ada di repo.
7. **E2E terbatas** — hanya Chromium, dua viewport, alur serial/stateful; bukan pengganti uji race/rollback API.
8. **Fixture password test hardcoded** — hanya untuk user sementara di `aksara_test`, tidak pernah dipakai di produksi.

## 9. Batas verifikasi

- Audit ini tidak menggantikan *human review* keamanan (T30/T35) dan tidak mengklaim "bebas risiko"; hasil hanya menyatakan tidak ada temuan kritis yang terdeteksi oleh alat/pemeriksaan yang tersedia.
- `npm audit` bergantung pada database advisory npm pada saat eksekusi (2026-12-12); hasil dapat berubah setelahnya.
- Pemindaian secret bersifat pola (regex) dan tidak menjamin menangkap semua format secret.
- Tidak ada uji penetrasi, SAST berbayar, atau fuzzing; tidak ada uji beban di luar T25–T26.
- Reviu SQL mencakup `server/src` (jalur produksi), bukan seluruh test/script.

## 10. Kesimpulan

Seluruh kriteria T29 terpenuhi: lint/typecheck/test/build lulus, dependency audit bersih, tidak ada secret nyata pada file tracked, lisensi dependency permisif, query terparameterisasi, error handling tidak membocorkan detail internal, dan regresi (unit/integration/E2E/build) lulus. Temuan non-kritis dicatat sebagai technical debt pada bagian 8.
