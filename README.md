# Aksara

**Sistem Informasi Pengelolaan Kuota dan Bimbingan Tugas Akhir Berbasis Web**
_Tagline: Awali Karya, Wujudkan Gelar._

Aksara membantu mahasiswa mengajukan judul/proposal Tugas Akhir dan memilih dosen
pembimbing, serta membantu Kaprodi memvalidasi pengajuan dan mengatur kuota bimbingan.
Integritas alokasi dijaga oleh transaksi database dan constraint PostgreSQL, bukan oleh
validasi UI.

> **Status:** implementasi berjalan. Workspace dan tooling selesai pada **T02**,
> konfigurasi PostgreSQL (DB dev/test terpisah, role runtime tanpa DDL) pada **T03**,
> scaffold REST API (health endpoint, error handler) + kerangka React pada **T04**,
> migration awal (`users`, `lecturers`, `lecturer_slots`) pada **T05**,
> migration pengajuan/alokasi dengan constraint kuota pada **T06**, seed data
> demo (akun fiktif, Dosen A 4/5) pada **T07**, gate review invariant DB pada
> **T08**, API autentikasi login/JWT pada **T09**, RBAC/ownership guard pada
> **T10**, UI login, sesi memory dan guard role pada **T11**, serta `GET /lecturers`
> dengan kuota dari database pada **T12**. API pengelolaan dosen/kuota dan fitur
> pengajuan/review/alokasi masih belum selesai (T13–T20). Bukti: `docs/evidence/T11-auth-ui.md`
> dan `docs/evidence/T12-lecturers.md`.

## Dokumen konteks (wajib dibaca sebelum berkontribusi)

| Dokumen | Isi |
| --- | --- |
| [REQUIREMENTS.md](REQUIREMENTS.md) | Scope MVP, FR/NFR, business rules, hard problem 30% |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Stack, arsitektur 3-tier, ERD, transaksi, kontrak API |
| [RULES.md](RULES.md) | Standar kualitas, aturan DB/transaksi, alur Plan → Verify → Report |
| [TASKS.md](TASKS.md) | Urutan tugas, progres, gate human review, log handoff |

Source of truth perilaku sistem adalah `REQUIREMENTS.md` + `ARCHITECTURE.md`. Jika kode
dan dokumen berbeda, laporkan sebagai konflik; jangan mengubah requirement agar tes lulus.

## Stack

| Komponen | Teknologi (versi terpasang) |
| --- | --- |
| Klien | React 19.3 + TypeScript 6.0 + Vite 8.4, React Router 7.18 |
| REST API | Node.js 24.16 + Express 5.3 + TypeScript 6.0 (ESM, MVC) |
| Database | PostgreSQL 17.12 (binaries resmi EDB, dijalankan lokal sebagai proses user) |
| Auth | bcrypt 6.0, JWT `jsonwebtoken` 9.0 (akses token di memory klien) |
| Validasi | zod 4.6 |
| Pengujian | Vitest 5.1, Testing Library 16.3, Supertest 7.3 (Playwright menyusul pada T28) |
| Tooling | npm workspaces, ESLint 9 (flat config), Prettier 3 |

Versi di atas adalah hasil `npm ls` setelah instalasi nyata; `package-lock.json` adalah
acuan reproducible.

## Prasyarat

- Node.js ≥ 20.19 (diuji pada v24.16.0) dan npm 11.
- PostgreSQL 17 lokal (lihat [Database lokal](#database-lokal)). Docker opsional, bukan
  syarat; pengujian tetap memakai PostgreSQL nyata.

## Instalasi

```bash
npm install
```

Semua dependency workspace (`server/`, `client/`) dipasang dari root.

## Perintah

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | API (`tsx watch`, port 3000) + Vite (port 5173) bersamaan |
| `npm run build` | Build server (`tsc` → `dist/`) dan client (`vite build`) |
| `npm run start` | Jalankan API hasil build (`server/dist/index.js`) |
| `npm run lint` | ESLint untuk seluruh workspace |
| `npm run lint:fix` | ESLint dengan auto-fix |
| `npm run format` | Prettier menulis ulang format |
| `npm run format:check` | Cek format tanpa mengubah file |
| `npm run typecheck` | `tsc --noEmit` di setiap workspace (strict) |
| `npm run test` | Vitest di setiap workspace (43 test server + 10 test client) |
| `npm run verify` | lint + format check + typecheck + test |
| `npm run db:ping --workspace server` | Verifikasi 4 koneksi DB (dev/test, app/migration) |
| `npm run db:migrate --workspace server` | Terapkan migration ke database development |
| `npm run db:migrate:test --workspace server` | Terapkan migration ke database test (wajib sebelum test integrasi) |
| `npm run db:seed --workspace server` | Isi/segarkan data demo pada database development |
| `npm run db:seed:test --workspace server` | Isi data demo pada database test (tanpa reset) |
| `npm run db:reset:test --workspace server` | Kosongkan tabel domain database test lalu seed ulang (ditolak untuk DB non-test) |

Dokumen Markdown sengaja tidak diformat Prettier (lihat `.prettierignore`).

## Menjalankan aplikasi

```bash
npm run dev   # API: http://localhost:3000/api/v1 — Web: http://localhost:5173
```

Gunakan `http://localhost:5173` (bukan `127.0.0.1`) untuk Vite; development memakai
proxy `/api` ke Express sehingga origin konsisten dan CORS tidak dibutuhkan di browser.
Health check API: `GET /api/v1/health` → `200 {"data":{"status":"ok"}}`. Route tak dikenal
memakai format `{"error":{"code":"NOT_FOUND","message":"..."}}`. Kode produk lain
(`QUOTA_FULL`, dll.) ditambahkan pada tugas terkait.

Autentikasi (API, T09):

```bash
# login demo (data seed T07) -> accessToken + expiresIn (900 detik)
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"identifier":"kaprodi","password":"Kaprodi#2026"}'

# identitas & role dari token
curl http://localhost:3000/api/v1/auth/me -H "Authorization: Bearer <accessToken>"
```

Token JWT HS256 berlaku 15 menit; role selalu dibaca ulang dari database. Percobaan
login gagal dibatasi 10 kali per 15 menit per IP (429). UI login T11 menggunakan endpoint
ini; access token hanya berada di state React, logout menghapus sesi dari memori dan tidak
mencabut token di server. Refresh halaman meminta login ulang. Test UI saat ini memakai
fetch mock; browser E2E dijadwalkan pada T28.

API baca dosen dan kuota (T12):

```bash
curl http://localhost:3000/api/v1/lecturers -H "Authorization: Bearer <ACCESS_TOKEN>"
```

Endpoint ini memerlukan bearer token dan tersedia untuk role STUDENT maupun KAPRODI.
Setiap elemen `data` memuat `id`, `lecturerCode`, `name`, `capacity`, `allocated`, dan
`remaining`. Kapasitas dihitung dari jumlah `lecturer_slots`, alokasi dari jumlah
`allocations`, dan dosen tanpa slot tetap dikembalikan dengan kuota 0/0/0.

## Database lokal

Mesin pengembangan ini tidak mengizinkan elevasi (UAC), sehingga PostgreSQL 17.12
dipasang dari **binaries resmi EDB** sebagai proses user, bukan Windows Service:

| Item | Lokasi / nilai |
| --- | --- |
| Binaries | `%LOCALAPPDATA%\Programs\PostgreSQL\pgsql` |
| Data | `%LOCALAPPDATA%\PostgreSQL\17\data` |
| Log | `%LOCALAPPDATA%\PostgreSQL\17\server.log` |
| Port / host | `5432` / `127.0.0.1` (hanya loopback) |
| Autentikasi | `scram-sha-256` |
| Database | `aksara_dev`, `aksara_test` (terpisah, owner `aksara_migrator`) |
| Role runtime | `aksara_app` — login, tanpa DDL (`CREATE` ditolak dengan SQLSTATE 42501) |
| Role migrasi | `aksara_migrator` — pemilik DB, dipakai script migration |

Menjalankan dan menghentikan server (jalankan dari terminal pengguna):

```powershell
$PG = "$env:LOCALAPPDATA\Programs\PostgreSQL\pgsql"
$DATA = "$env:LOCALAPPDATA\PostgreSQL\17\data"
& "$PG\bin\pg_ctl.exe" -D $DATA -l "$env:LOCALAPPDATA\PostgreSQL\17\server.log" -o "-p 5432 -c listen_addresses=127.0.0.1" start
& "$PG\bin\pg_ctl.exe" -D $DATA -m fast stop
```

Konfigurasi koneksi disimpan di `.env` (root, di-ignore git):

```bash
cp .env.example .env   # PowerShell: Copy-Item .env.example .env
# isi password role + JWT_SECRET acak (>= 32 karakter), lalu:
npm run db:ping --workspace server
```

Keterbatasan yang diketahui: server database **tidak** menyala otomatis saat Windows
boot dan bukan Windows Service; jalankan perintah `pg_ctl start` di atas sebelum
menjalankan test atau server API.

## Data demo (seed)

Data demo bersifat fiktif dan hanya untuk pengembangan/demo lokal:

```bash
npm run db:migrate --workspace server   # pastikan schema terpasang
npm run db:seed --workspace server     # isi/segarkan data demo (dev)
```

| Peran | Identifier | Password |
| --- | --- | --- |
| Kaprodi | `kaprodi` | `Kaprodi#2026` |
| Mahasiswa teralokasi | `2210001`–`2210004` | `Mahasiswa#2026` |
| Calon mahasiswa (PENDING) | `2210101`–`2210103` | `Mahasiswa#2026` |

Fixture awal: **Dosen A `DSN-A` 5 slot / 4 teralokasi / 3 PENDING**, Dosen B
`DSN-B` 3/0, Dosen C `DSN-C` 0/0. Password disimpan sebagai hash bcrypt (cost 12).
Seed ulang bersifat idempoten; `db:reset:test` menghapus seluruh tabel domain
**hanya** bila nama database berakhiran `_test` (dijaga dua kali: flag CLI dan
pengecekan `current_database()`). Jangan memakai akun demo ini pada deployment
publik.

## Struktur repository

```text
AKSARA/
├── REQUIREMENTS.md, ARCHITECTURE.md, RULES.md, TASKS.md
├── README.md
├── .env.example           # placeholder, tanpa secret nyata
├── package.json           # npm workspaces + script orkestrasi
├── eslint.config.js, .prettierrc.json
├── client/                # React SPA (auth UI T11; fitur domain UI T17+)
│   ├── index.html
│   ├── vite.config.ts     # proxy /api → 127.0.0.1:3000
│   ├── package.json, tsconfig.json
│   ├── src/
│   │   ├── main.tsx, App.tsx
│   │   ├── app/routes.tsx
│   │   ├── components/AppLayout.tsx
│   │   ├── features/auth/ # auth context dan route guards
│   │   ├── pages/        # login, dashboard mahasiswa/Kaprodi, 404
│   │   ├── services/api.ts
│   │   ├── types/auth.ts
│   │   ├── config/branding.ts
│   │   └── styles/global.css
│   ├── tests/             # auth UI test (Vitest + Testing Library)
│   └── vitest.config.ts
└── server/                # API auth T09/T10, baca kuota T12, fitur berikutnya T13+
    ├── package.json, tsconfig.json, tsconfig.build.json
    ├── migrations/        # SQL migration terurut (0001 skema dasar, 0002 pengajuan/alokasi)
    ├── tests/             # integration test Vitest (PostgreSQL nyata, berurutan)
    │   ├── helpers/testDatabase.ts
    │   ├── integration/{schema,applications,seed,auth,rbac,lecturers}.test.ts
    │   └── unit/ownership.test.ts
    ├── vitest.config.ts
    └── src/
        ├── app.ts, index.ts
        ├── config/env.ts
        ├── controllers/{healthController,authController,lecturerController}.ts
        ├── services/{healthService,authService,lecturerService}.ts
        ├── db/
        │   ├── ping.ts        # verifikasi koneksi dev/test
        │   ├── pool.ts        # pool runtime (dev/test)
        │   ├── migrate.ts     # runner migration + checksum + advisory lock
        │   ├── migrate-cli.ts # npm run db:migrate[:test]
        │   ├── seed.ts        # fixture demo + guard reset test
        │   └── seed-cli.ts    # npm run db:seed / db:reset:test
        ├── errors/ApiError.ts
        ├── middleware/{errorHandler,authenticate,authorize}.ts
        ├── models/{user,lecturer}.ts
        ├── repositories/{userRepository,lecturerRepository}.ts
        ├── services/ownership.ts
        ├── types/express.d.ts
        └── routes/{index,health,auth,lecturers}.ts
```

Folder `tests/e2e/` dibuat pada T28, dan bukti verifikasi disimpan di
`docs/evidence/`.

## Konvensi kode

- TypeScript `strict` + `noUncheckedIndexedAccess` + `exactOptionalPropertyTypes`.
- ES modules di kedua workspace. Import internal server memakai ekstensi `.js`
  (kebutuhan resolusi `NodeNext` saat build); klien memakai resolusi `Bundler`.
- camelCase untuk variabel/fungsi, PascalCase untuk komponen/tipe React,
  UPPER_SNAKE_CASE untuk konstanta, snake_case untuk tabel/kolom database.
- Controller tanpa SQL; repository tanpa HTTP; service memegang transaksi dan aturan bisnis.

## Keamanan dan keterbatasan saat ini

- Tidak ada secret di repository. `.env` di-ignore dan terverifikasi tidak terlacak;
  `.env.example` hanya berisi placeholder. Password database dan `JWT_SECRET` hanya
  ada di `.env` lokal; jangan mencetak nilainya ke log.
- Role runtime `aksara_app` tidak memiliki hak DDL; pembuatan schema/tabel dilakukan
  melalui role migrasi pada T05–T06.
- API autentikasi T09 sudah ada: login bcrypt + JWT HS256 15 menit, `/auth/me`, dan
  rate limit login. Role dibaca ulang dari database. RBAC (`requireRole`) dan helper
  kepemilikan pengajuan (404 untuk data mahasiswa lain) tersedia sejak T10. `GET /lecturers`
  pada T12 mewajibkan autentikasi dan tersedia bagi kedua role; endpoint pengajuan yang
  memakai ownership guard menyusul pada T14–T16. UI login, guard role, logout dan sesi memory
  selesai pada T11; token tidak disimpan di browser storage. Akun demo fiktif hanya
  untuk lokal/demo.
- Belum ada hasil pengujian integritas kuota/concurrency; klaim tersebut hanya boleh
  dibuat setelah T25–T30 dengan PostgreSQL nyata dan bukti di `docs/evidence/`.
