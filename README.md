# Aksara

**Sistem Informasi Pengelolaan Kuota dan Bimbingan Tugas Akhir Berbasis Web**
_Tagline: Awali Karya, Wujudkan Gelar._

Aksara membantu mahasiswa mengajukan judul/proposal Tugas Akhir dan memilih dosen
pembimbing, serta membantu Kaprodi memvalidasi pengajuan dan mengatur kuota bimbingan.
Integritas alokasi dijaga oleh transaksi database dan constraint PostgreSQL, bukan oleh
validasi UI.

> **Status:** **39/57 tugas selesai**; gate T30 dan T35 disetujui pemilik proyek. Handoff akhir ada di [`docs/HANDOFF.md`](docs/HANDOFF.md). Traceability FR/NFR/BR tersedia di `docs/TRACEABILITY.md`. Audit T29 tidak menemukan temuan kritis (`npm audit` 0 vulnerability), bukti hard problem T30 mencakup concurrency 1 sukses + 2 `QUOTA_FULL`, SQL sebelum/sesudah, penolakan alokasi ke-6 oleh FK/unique constraint, serta rollback paksa tanpa jejak parsial, dan demo ekstrem T33 menjalankan 3 approve paralel pada seed 4/5 dengan hasil 1 sukses + 2 `QUOTA_FULL` serta state akhir tidak berubah. Regresi akhir T34: verify (server 82/82, client 18/18), build, E2E Chromium 5/5, concurrency 20/20, demo, dan audit 0 vulnerability lulus; higiene repo bersih. Bukti lengkap: `docs/evidence/`. Implementasi ekspansi dimulai T38 (schema role/profil) dan T39 (profil & kata sandi) — lihat log `TASKS.md`.

## Dokumen konteks (wajib dibaca sebelum berkontribusi)

| Dokumen | Isi |
| --- | --- |
| [REQUIREMENTS.md](REQUIREMENTS.md) | Scope MVP, FR/NFR, business rules, hard problem 30% |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Stack, arsitektur 3-tier, ERD, transaksi, kontrak API |
| [RULES.md](RULES.md) | Standar kualitas, aturan DB/transaksi, alur Plan → Verify → Report |
| [TASKS.md](TASKS.md) | Urutan tugas, progres, gate human review, log handoff |
| [docs/TRACEABILITY.md](docs/TRACEABILITY.md) | Peta FR/NFR/BR → implementasi → test → bukti, ERD, catatan hard problem |
| [docs/HANDOFF.md](docs/HANDOFF.md) | Handoff final: status, cara run, langkah demo, tes akhir, keterbatasan |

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
| Pengujian | Vitest 5.1, Testing Library 16.3, Supertest 7.3, Playwright 1.66 (Chromium) |
| Tooling | npm workspaces, ESLint 10.16 (flat config), Prettier 3.10 |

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

## Setup dari nol (environment bersih)

Urutan ini mengasumsikan repository baru di-clone dan PostgreSQL 17 tersedia (lihat
[Database lokal](#database-lokal) untuk binaries portable dan cara menjalankan server).

1. **Dependency** — dari root repository:

   ```bash
   npm install
   ```

2. **Konfigurasi** — salin placeholder, lalu isi nilai nyata. `.env` tidak boleh di-commit:

   ```bash
   cp .env.example .env        # PowerShell: Copy-Item .env.example .env
   ```

   Server memvalidasi environment dengan zod saat start; nilai yang hilang/tidak valid
   menghentikan proses dengan pesan yang hanya menyebut **nama** field (bukan nilainya).

   | Variabel | Wajib | Default | Rahasia | Keterangan |
   | --- | --- | --- | --- | --- |
   | `NODE_ENV` | tidak | `development` | tidak | `development`, `test`, atau `production` |
   | `PORT` | tidak | `3000` | tidak | Port API |
   | `CORS_ORIGIN` | tidak | `http://localhost:5173` | tidak | Daftar origin dipisah koma |
   | `DATABASE_URL` | ya | — | ya | Koneksi runtime ke `aksara_dev` (role `aksara_app`) |
   | `DATABASE_URL_MIGRATION` | ya | — | ya | Koneksi migrasi ke `aksara_dev` (role `aksara_migrator`) |
   | `TEST_DATABASE_URL` | ya | — | ya | Koneksi runtime ke `aksara_test` |
   | `TEST_DATABASE_URL_MIGRATION` | ya | — | ya | Koneksi migrasi ke `aksara_test` |
   | `JWT_SECRET` | ya | — | ya | Acak, minimal 32 karakter |
   | `JWT_ISSUER` | tidak | `aksara` | tidak | Klaim `iss` token |
   | `JWT_AUDIENCE` | tidak | `aksara-web` | tidak | Klaim `aud` token |
   | `JWT_TTL_SECONDS` | tidak | `900` | tidak | Umur access token (60–3600 detik) |

3. **Role dan database** — jalankan sebagai superuser PostgreSQL. Ganti password
   placeholder dengan password acak; jangan memakai nilai contoh:

   ```sql
   create role aksara_app login password 'GANTI_PASSWORD_APP'
     nosuperuser nocreatedb nocreaterole;
   create role aksara_migrator login password 'GANTI_PASSWORD_MIGRATOR'
     nosuperuser nocreatedb nocreaterole;

   create database aksara_dev owner aksara_migrator template template0 encoding 'UTF8';
   create database aksara_test owner aksara_migrator template template0 encoding 'UTF8';

   revoke all on database aksara_dev, aksara_test from public;
   grant connect on database aksara_dev, aksara_test to aksara_app, aksara_migrator;
   ```

   Lalu **terhubung ke masing-masing database** (`aksara_dev` dan `aksara_test`) dan
   jalankan:

   ```sql
   revoke create on schema public from public;
   grant usage on schema public to aksara_app;
   ```

   Role runtime (`aksara_app`) hanya mendapat DML dari migration dan tidak boleh DDL;
   role migrasi adalah pemilik database dan dipakai script migration. Isi `.env` dengan
   kredensial yang baru dibuat.

4. **Verifikasi koneksi, schema, dan data demo**:

   ```bash
   npm run db:ping --workspace server        # harus 4/4 OK (dev/test, app/migrator)
   npm run db:migrate --workspace server     # schema database development
   npm run db:seed --workspace server        # data demo fiktif (dev)
   ```

   Database test disiapkan terpisah:

   ```bash
   npm run db:migrate:test --workspace server
   npm run db:reset:test --workspace server  # seed bersih; hanya untuk DB *_test
   ```

5. **Jalankan aplikasi**: `npm run dev`, lalu buka `http://localhost:5173` (bukan
   `127.0.0.1`) dan login dengan akun demo di [Data demo](#data-demo-seed).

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
| `npm run test` | Vitest di setiap workspace (saat ini server 14 file/82 test, client 3 file/18 test) |
| `npm run test:e2e` | Browser E2E Playwright (Chromium) terhadap API + DB `aksara_test`; reset seed otomatis |
| `npm run verify` | lint + format check + typecheck + test (E2E tidak dijalankan) |
| `NODE_ENV=test npm run test:concurrency --workspace server -- --rounds=1` | Smoke test concurrency API; hanya mengizinkan DB `_test`, fixture unik dibersihkan setelah tiap run |
| `NODE_ENV=test npm run test:concurrency --workspace server -- --rounds=20` | Uji hard problem 20 putaran (setiap putaran 1 sukses + 2 `QUOTA_FULL`) |
| `NODE_ENV=test npm run demo:extreme --workspace server` | Demo skenario ekstrem: seed 4/5 + 3 approve paralel (1 sukses, 2 `QUOTA_FULL`), SQL akhir, penolakan constraint, state tak berubah |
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
memakai format `{"error":{"code":"NOT_FOUND","message":"..."}}`. Kode error bisnis yang
dipakai saat ini: `VALIDATION_ERROR`, `UNAUTHORIZED`, `INVALID_CREDENTIALS`, `FORBIDDEN`,
`NOT_FOUND`, `ACTIVE_APPLICATION_EXISTS`, `QUOTA_FULL`, `QUOTA_BELOW_ALLOCATED`,
`APPLICATION_NOT_PENDING`, `LECTURER_CODE_EXISTS`, `PERIOD_NOT_ACTIVE`, `PERIOD_CODE_EXISTS`,
`PERIOD_OVERLAP`, `PERIOD_IMMUTABLE`, `PERIOD_ALREADY_ACTIVE`, `RATE_LIMITED`, dan `INTERNAL_ERROR`
(respons `500` generik tanpa detail SQL/internal).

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
mencabut token di server. Refresh halaman meminta login ulang. Test UI unit memakai fetch
mock; browser E2E Playwright tersedia (lihat [E2E (Playwright)](#e2e-playwright)).

Profil & kata sandi (T39, role STUDENT maupun KAPRODI):

```text
PATCH  /api/v1/auth/me
  body: {"name":"Nama Baru"}
  -> 200 {"data":{"id":"...","identifier":"...","name":"Nama Baru","role":"..."}}

POST   /api/v1/auth/password
  body: {"currentPassword":"...","newPassword":"..."}
  -> 200 {"data":{"message":"Kata sandi berhasil diubah."}}
```

Endpoint ini memerlukan bearer token. Nama minimal 2 dan maksimal 200 karakter; identifier
dan role tidak dapat diubah. Ganti kata sandi memverifikasi kata sandi saat ini; kata
sandii baru wajib berbeda dan 8–72 karakter. Setelah berhasil, seluruh token lama tidak
lagi valid karena token diterbitkan dengan versi token (`token_version`) yang di-inkrement
dalam satu UPDATE yang sama dengan penyimpanan hash baru; request dengan versi lama
menghasilkan `401 UNAUTHORIZED`. Percobaan ganti kata sandi yang gagal dibatasi 5 kali per
15 menit per IP (429). Respons tidak pernah menyertakan hash kata sandi; akun dinonaktifkan
tidak dapat login dan token-nya ditolak.

API baca dosen dan kuota (T12):

```bash
curl http://localhost:3000/api/v1/lecturers -H "Authorization: Bearer <ACCESS_TOKEN>"
```

Endpoint ini memerlukan bearer token dan tersedia untuk role STUDENT maupun KAPRODI.
Setiap elemen `data` memuat `id`, `lecturerCode`, `name`, `capacity`, `allocated`, dan
`remaining`. Kapasitas dihitung dari jumlah `lecturer_slots`, alokasi dari jumlah
`allocations`, dan dosen tanpa slot tetap dikembalikan dengan kuota 0/0/0.

Pengelolaan periode akademik (T40; endpoint manajemen hanya untuk role KAPRODI):

```text
GET    /api/v1/periods
  -> 200 {"data":[{"id":"...","code":"...","label":"...","status":"..."},...]}

POST   /api/v1/periods
  body: {"code":"2026-GANJIL","label":"Semester Ganjil 2026/2027","startsOn":"2026-08-01","endsOn":"2027-01-31"}
  -> 201 {"data":{...}}

PATCH  /api/v1/periods/:id
  body: {"label":"...","startsOn":"...","endsOn":"..."}
  -> 200 {"data":{...}}

POST   /api/v1/periods/:id/activate
  -> 200 {"data":{...}}  (menutup periode aktif lain secara atomik)

POST   /api/v1/periods/:id/close
  -> 200 {"data":{...}}
```

Pengajuan baru wajib memiliki periode aktif; bila tidak ada, request ditolak dengan
`409 PERIOD_NOT_ACTIVE`. Data lama dibackfill ke periode `LEGACY` yang immutable (`409
PERIOD_IMMUTABLE`). Menutup periode tidak mengubah kuota dosen atau melepas alokasi yang
sudah ada; pengajuan terbuka tetap dapat direview. Rentang tanggal periode tidak boleh
tumpang tindih (`409 PERIOD_OVERLAP`), kode periode unik (`409 PERIOD_CODE_EXISTS`).

Pengelolaan dosen hanya tersedia untuk role KAPRODI (semua endpoint perlu bearer token):

| Method & route | Payload | Hasil |
|---|---|---|
| `POST /api/v1/lecturers` | `lecturerCode`, `name`, `capacity` (integer 0–1000) | `201`; dosen dan slot kapasitas awal dibuat atomik |
| `PATCH /api/v1/lecturers/:id` | `lecturerCode` dan/atau `name` | `200`; kuota tetap |
| `PUT /api/v1/lecturers/:id/quota` | `capacity` (integer 0–1000) | `200`; kapasitas diselaraskan dengan jumlah slot |

Perubahan kuota mengunci row dosen dalam transaksi. Pengurangan hanya menghapus slot kosong;
kapasitas di bawah jumlah alokasi aktif ditolak dengan `409 QUOTA_BELOW_ALLOCATED` tanpa
mengubah kuota. Kode dosen duplikat ditolak dengan `409 LECTURER_CODE_EXISTS`.

Submit pengajuan (T14) hanya untuk role STUDENT:

```text
POST /api/v1/applications
Authorization: Bearer <access-token>
Content-Type: application/json

{"title":"Judul tugas akhir minimal lima karakter","proposalSummary":"Ringkasan proposal minimal dua puluh karakter.","lecturerId":"<uuid-dosen>"}
```

Identitas mahasiswa diambil dari token, bukan dari body. Input judul 5–200 karakter dan
ringkasan 20–5000 karakter; input invalid menghasilkan `400 VALIDATION_ERROR`, dosen
hilang `404 NOT_FOUND`, dan pengajuan aktif kedua `409 ACTIVE_APPLICATION_EXISTS`.
Pengajuan yang berhasil berstatus `PENDING`, termasuk saat kuota dosen sudah penuh;
submit tidak membuat alokasi atau mengambil slot.

Baca riwayat/review pengajuan (T15):

| Method & route | Role | Fungsi |
|---|---|---|
| `GET /api/v1/applications/me` | STUDENT | Riwayat milik mahasiswa pada token |
| `GET /api/v1/applications` | KAPRODI | Daftar semua pengajuan |
| `GET /api/v1/applications/:id` | pemilik/KAPRODI | Detail; akses mahasiswa lain disamarkan sebagai 404 |
| `POST /api/v1/applications/:id/approve` | KAPRODI | Setujui PENDING dan alokasikan satu slot atomik |
| `GET /api/v1/allocations` | KAPRODI | Daftar alokasi aktif dengan mahasiswa, dosen, slot, dan approver |

Daftar menerima `status=PENDING|APPROVED|REJECTED`, `page` (default 1), dan `limit`
(default 20, maksimum 100); respons menyertakan `meta` pagination. Status diturunkan dari
`decision` dan keberadaan alokasi, bukan kolom status duplikat.

Persetujuan mengunci row pengajuan lalu row dosen, mencari slot kosong dari database setelah
lock dosen didapat, kemudian memasukkan alokasi beserta reviewer/waktu dalam satu transaksi.
Approve tidak membuat slot. Respons sukses dikirim setelah commit; kuota penuh atau approve
ulang menghasilkan `409 QUOTA_FULL` atau `409 APPLICATION_NOT_PENDING` tanpa alokasi parsial.

Penolakan pengajuan (T16) hanya untuk KAPRODI:

```text
POST /api/v1/applications/:id/reject
Authorization: Bearer ***
Content-Type: application/json

{"reason":"Topik belum sesuai dengan bidang dosen."}
```

Alasan wajib 3–500 karakter setelah trim. Hanya PENDING yang bisa ditolak; keputusan
terminal menghasilkan `409 APPLICATION_NOT_PENDING`. Penolakan menyimpan identitas reviewer,
waktu dan alasan tanpa menggunakan slot; mahasiswa dapat mengajukan kembali.

## Pengujian

Seluruh test integrasi memakai PostgreSQL **nyata** pada database `aksara_test`; invariant
kuota tidak diuji dengan mock database.

```bash
npm run verify                 # lint + format + typecheck + seluruh unit/integration test

# fokus hard problem (dapat dijalankan terpisah):
npm test --workspace server -- --run tests/integration/applicationRaces.test.ts
npm test --workspace server -- --run tests/integration/atomicRollback.test.ts
npm test --workspace server -- --run tests/integration/applications.test.ts

# runner concurrency (fixture sendiri; hanya database *_test)
NODE_ENV=test npm run test:concurrency --workspace server -- --rounds=20

# demo skenario ekstrem (butuh seed bersih; hanya database *_test)
npm run db:reset:test --workspace server
NODE_ENV=test npm run demo:extreme --workspace server
```

Cakupan ringkas:

- `applicationRaces.test.ts` — double approve, approve-vs-reject, duplicate submit,
  approve-vs-penurunan kuota, dosen berbeda secara paralel, dan lock contention.
- `atomicRollback.test.ts` — kegagalan paksa setelah insert alokasi dan di tengah
  perubahan slot; state/metadata/kapasitas harus kembali utuh.
- `applications.test.ts` — constraint SQL langsung (FK, unique, partial unique index)
  dengan SQLSTATE dan nama constraint.
- `extreme-demo` — dry run skenario 4/5 + 3 approve paralel: 1 sukses, 2 `QUOTA_FULL`,
  SQL akhir 5/5, penolakan alokasi ke-6 oleh FK/unique, dan state tidak berubah.
- `applicationApprove`, `applicationSubmit`, `applicationRead`, `applicationReject`,
  `allocations`, `lecturers`, `rbac`, `auth`, `seed`, `schema` — kontrak API dan schema.

Jangan menjalankan `npm test`, `npm run test:e2e`, dan runner concurrency secara bersamaan:
ketiganya memakai `aksara_test` yang sama. Test integrasi melakukan seed ulang sendiri;
reset hanya diizinkan pada database yang namanya berakhiran `_test`.

## E2E (Playwright)

Browser E2E dua peran memakai Chromium dan menjalankan aplikasi nyata (API + Vite) terhadap
database **test** pada port terpisah (API 3100, web 5174):

```bash
npx playwright install chromium   # sekali per mesin; browser disimpan di luar repo
npm run test:e2e
```

`e2e/global-setup.ts` menerapkan migration test lalu `db:reset:test`, sehingga suite selalu
mulai dari fixture seed bersih; reset ditolak untuk database yang namanya tidak berakhiran
`_test`. API E2E berjalan dengan `NODE_ENV=test` dan `DATABASE_URL` diarahkan ke DB test,
jadi data development tidak tersentuh. Skenario berjalan serial: login kedua peran, route
guard, submit, approve, konflik kuota penuh (`409`), reject, logout, dan responsivitas pada
lebar 390 px. Jangan menjalankan `npm run test:e2e` bersamaan dengan `npm test` karena
keduanya memakai DB test yang sama. Screenshot/trace kegagalan ada di `test-results/`
(di-ignore git); `npm run verify` tidak menjalankan E2E agar tidak mewajibkan browser.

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
├── playwright.config.ts   # E2E: port 3100/5174, DB test, Chromium
├── e2e/                   # global setup (seed reset) + spec dua peran
├── eslint.config.js, .prettierrc.json
├── client/                # React SPA (auth, dashboard mahasiswa & Kaprodi)
│   ├── index.html
│   ├── vite.config.ts     # proxy /api → 127.0.0.1:3000 (dapat di-override untuk E2E)
│   ├── package.json, tsconfig.json, vitest.config.ts
│   ├── src/
│   │   ├── main.tsx, App.tsx
│   │   ├── app/routes.tsx
│   │   ├── components/AppLayout.tsx
│   │   ├── config/branding.ts
│   │   ├── features/auth/ # AuthContext, RequireAuth, RequireRole, roles
│   │   ├── pages/         # LoginPage, StudentDashboard, KaprodiDashboard, NotFound
│   │   ├── services/api.ts
│   │   ├── styles/global.css
│   │   └── types/{auth,application,allocation,lecturer}.ts
│   └── tests/             # login, student dashboard, Kaprodi dashboard (Testing Library)
└── server/                # REST API Express + PostgreSQL
    ├── package.json, tsconfig.json, tsconfig.build.json, vitest.config.ts
    ├── migrations/        # 0001 skema dasar, 0002 pengajuan/alokasi + constraint
    ├── scripts/
    │   ├── concurrency-runner.ts   # npm run test:concurrency (hard problem)
    │   └── extreme-demo.ts         # npm run demo:extreme (skenario demo T33)
    ├── tests/
    │   ├── helpers/testDatabase.ts
    │   ├── integration/  # schema, seed, auth, rbac, applications*, allocations,
    │   │                 # lecturers, races, atomicRollback
    │   └── unit/ownership.test.ts
    └── src/
        ├── app.ts, index.ts
        ├── config/env.ts
        ├── controllers/  # health, auth, lecturer, lecturerAdmin, application, allocation
        ├── db/           # pool, transaction, ping, migrate, seed (+ CLI)
        ├── errors/ApiError.ts
        ├── middleware/   # errorHandler, authenticate, authorize
        ├── models/       # user, lecturer, application, allocation
        ├── repositories/ # user, lecturer, lecturerAdmin, application, allocation
        ├── routes/       # index, health, auth, lecturers, applications, allocations
        ├── services/     # health, auth, lecturer, lecturerAdmin, application,
        │                 # allocation, ownership
        └── types/express.d.ts
```

Bukti verifikasi disimpan di `docs/evidence/` (test mentah, audit, dan review gate).

## Konvensi kode

- TypeScript `strict` + `noUncheckedIndexedAccess` + `exactOptionalPropertyTypes`.
- ES modules di kedua workspace. Import internal server memakai ekstensi `.js`
  (kebutuhan resolusi `NodeNext` saat build); klien memakai resolusi `Bundler`.
- camelCase untuk variabel/fungsi, PascalCase untuk komponen/tipe React,
  UPPER_SNAKE_CASE untuk konstanta, snake_case untuk tabel/kolom database.
- Controller tanpa SQL; repository tanpa HTTP; service memegang transaksi dan aturan bisnis.

## Keamanan dan keterbatasan saat ini

- **Secret:** tidak ada secret nyata pada file tracked. `.env` di-ignore dan terverifikasi
  tidak terlacak; `.env.example` hanya berisi placeholder. Password database dan
  `JWT_SECRET` hanya ada di `.env` lokal; jangan mencetak nilainya ke log/issue. Audit T29
  juga memverifikasi dependency produksi memakai lisensi permisif (MIT/ISC/BSD/Apache)
  dan `npm audit` melaporkan 0 vulnerability saat audit dijalankan.
- **Database:** role runtime `aksara_app` tidak memiliki hak DDL; schema/tabel dibuat lewat
  role migrasi `aksara_migrator`. Database test terpisah dari development, dan reset hanya
  diizinkan untuk nama database berakhiran `_test`.
- **Autentikasi/otorisasi:** login bcrypt (cost 12) dengan pesan generik dan rate limit
  10 percobaan gagal/15 menit/IP; JWT HS256 15 menit dengan algoritma, issuer, audience,
  dan expiry diverifikasi; role selalu dibaca ulang dari database. Semua endpoint terlindungi
  memakai bearer token, `requireRole`, dan ownership guard (data mahasiswa lain disamarkan
  sebagai `404`).
- **Integritas:** kuota bukan counter; kapasitas = jumlah baris `lecturer_slots`. Approval
  mengunci pengajuan lalu dosen, membaca slot bebas setelah lock, dan commit hanya setelah
  alokasi + metadata berhasil. Constraint FK/unique/partial index menolak alokasi keenam
  dan penulisan parsial (lihat `docs/evidence/T30-hard-problem-review.md`).

Keterbatasan yang diketahui (bukan klaim bebas risiko):

- **Sesi hanya di memori:** refresh halaman menghapus sesi dan meminta login ulang; token
  tidak disimpan di localStorage/sessionStorage/cookie.
- **Tidak ada revocation token:** logout hanya membersihkan state klien, sedangkan token
  stateless tetap valid sampai expiry (maksimal 15 menit).
- **Rate limit per proses:** belum dibagi antar instance dan `trust proxy` belum diatur;
  perlu ditinjau saat deployment di belakang reverse proxy.
- **HTTPS/HSTS tidak ditegakkan aplikasi:** menjadi tanggung jawab deployment; `helmet`
  mengaktifkan security header tetapi tidak memaksa TLS.
- **Observability minimal:** error tak terduga dicatat sebagai pesan ringkas tanpa stack;
  belum ada structured logging/metrics.
- **E2E terbatas:** hanya Chromium, dua viewport (390×844 dan 1280×800), alur serial/stateful;
  bukan pengganti uji race API dan tidak mencakup semua kombinasi input/aksesibilitas.
- **Audit dependency manual:** `npm audit` belum menjadi gate CI; hasil bergantung pada
  database advisory saat dijalankan.
- **PostgreSQL bukan Windows Service:** server database harus dijalankan manual dengan
  `pg_ctl` dan tidak auto-start saat boot.
- **Akun demo fiktif** hanya untuk lokal/demo, jangan dipakai pada deployment publik.
