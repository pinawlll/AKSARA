# Aksara

**Sistem Informasi Pengelolaan Kuota dan Bimbingan Tugas Akhir Berbasis Web**
_Tagline: Awali Karya, Wujudkan Gelar._

Aksara membantu mahasiswa mengajukan judul/proposal Tugas Akhir dan memilih dosen
pembimbing, serta membantu Kaprodi memvalidasi pengajuan dan mengatur kuota bimbingan.
Integritas alokasi dijaga oleh transaksi database dan constraint PostgreSQL, bukan oleh
validasi UI.

> **Status:** T27 rollback atomik dan T28 E2E dua peran lulus. Rollback paksa setelah insert alokasi serta di tengah perubahan slot mengembalikan state/metadata/kapasitas tanpa jejak parsial; E2E Chromium (5 skenario) mencakup login dua peran, route guard, submit, approve, konflik kuota penuh 409, reject, logout, dan responsivitas. Server 82/82, client 18/18, E2E 5/5 test lulus; build lulus. Bukti: `docs/evidence/T27-atomic-rollback.md` dan `docs/evidence/T28-e2e-two-roles.md`.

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
| Pengujian | Vitest 5.1, Testing Library 16.3, Supertest 7.3, Playwright 1.66 (Chromium) |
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
| `npm run test` | Vitest di setiap workspace (server/client; jumlah test bertambah sesuai coverage) |
| `npm run test:e2e` | Browser E2E Playwright (Chromium) terhadap API + DB `aksara_test`; reset seed otomatis |
| `npm run verify` | lint + format check + typecheck + test |
| `NODE_ENV=test npm run test:concurrency --workspace server -- --rounds=1` | Smoke test concurrency API; hanya mengizinkan DB `_test`, fixture unik dibersihkan setelah tiap run |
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
mencabut token di server. Refresh halaman meminta login ulang. Test UI unit memakai fetch
mock; browser E2E Playwright tersedia (lihat [E2E (Playwright)](#e2e-playwright)).

API baca dosen dan kuota (T12):

```bash
curl http://localhost:3000/api/v1/lecturers -H "Authorization: Bearer <ACCESS_TOKEN>"
```

Endpoint ini memerlukan bearer token dan tersedia untuk role STUDENT maupun KAPRODI.
Setiap elemen `data` memuat `id`, `lecturerCode`, `name`, `capacity`, `allocated`, dan
`remaining`. Kapasitas dihitung dari jumlah `lecturer_slots`, alokasi dari jumlah
`allocations`, dan dosen tanpa slot tetap dikembalikan dengan kuota 0/0/0.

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
- Integritas kuota/concurrency/rollback diuji pada PostgreSQL nyata (T25–T27) dan browser
  E2E dua peran pada T28. `npm run test:e2e` me-reset database test (bukan dev); jangan
  menjalankannya bersamaan dengan suite API karena memakai DB test yang sama. E2E bukan
  pengganti uji race API dan tidak mencakup semua kombinasi input/aksesibilitas.
