# Aksara

**Sistem Informasi Pengelolaan Kuota dan Bimbingan Tugas Akhir Berbasis Web**
_Tagline: Awali Karya, Wujudkan Gelar._

Aksara membantu mahasiswa mengajukan judul/proposal Tugas Akhir dan memilih dosen
pembimbing, serta membantu Kaprodi memvalidasi pengajuan dan mengatur kuota bimbingan.
Integritas alokasi dijaga oleh transaksi database dan constraint PostgreSQL, bukan oleh
validasi UI.

> **Status:** implementasi sedang berjalan. Workspace, tooling, dan konfigurasi dasar
> selesai pada **T02**; fitur aplikasi (auth, pengajuan, kuota, approve) **belum ada**.
> Jangan menganggap repository ini dapat didemokan sebelum tugas terkait selesai dan
> diverifikasi.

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
| Database | PostgreSQL (belum terpasang di mesin pengembangan — lihat T03) |
| Auth | bcrypt 6.0, JWT `jsonwebtoken` 9.0 (akses token di memory klien) |
| Validasi | zod 4.6 |
| Pengujian | Vitest 5.1, Supertest 7.3 (Playwright menyusul pada T28) |
| Tooling | npm workspaces, ESLint 9 (flat config), Prettier 3 |

Versi di atas adalah hasil `npm ls` setelah instalasi nyata; `package-lock.json` adalah
acuan reproducible.

## Prasyarat

- Node.js ≥ 20.19 (diuji pada v24.16.0) dan npm 11.
- PostgreSQL lokal untuk tugas database (T03 dan seterusnya). Docker opsional.

## Instalasi

```bash
npm install
```

Semua dependency workspace (`server/`, `client/`) dipasang dari root.

## Perintah

| Perintah | Fungsi |
| --- | --- |
| `npm run lint` | ESLint untuk seluruh workspace |
| `npm run lint:fix` | ESLint dengan auto-fix |
| `npm run format` | Prettier menulis ulang format |
| `npm run format:check` | Cek format tanpa mengubah file |
| `npm run typecheck` | `tsc --noEmit` di setiap workspace (strict) |
| `npm run test` | Vitest di setiap workspace (belum ada test file pada T02) |
| `npm run verify` | lint + format check + typecheck + test |

Script `dev` dan `build` untuk aplikasi ditambahkan pada **T04** (scaffold Express + Vite).
Dokumen Markdown sengaja tidak diformat Prettier (lihat `.prettierignore`).

## Struktur repository

```text
AKSARA/
├── REQUIREMENTS.md, ARCHITECTURE.md, RULES.md, TASKS.md
├── README.md
├── package.json           # npm workspaces + script orkestrasi
├── eslint.config.js, .prettierrc.json
├── client/                # React SPA (dasar; UI pada T04/T11)
│   ├── package.json, tsconfig.json
│   └── src/
└── server/                # REST API (dasar; app pada T04)
    ├── package.json, tsconfig.json
    └── src/
```

Folder `migrations/`, `seeds/`, `tests/`, `docs/evidence/`, dan `tests/e2e/` dibuat pada
tugas terkait (T05–T07, T22–T28).

## Konvensi kode

- TypeScript `strict` + `noUncheckedIndexedAccess` + `exactOptionalPropertyTypes`.
- ES modules di kedua workspace. Import internal server memakai ekstensi `.js`
  (kebutuhan resolusi `NodeNext` saat build); klien memakai resolusi `Bundler`.
- camelCase untuk variabel/fungsi, PascalCase untuk komponen/tipe React,
  UPPER_SNAKE_CASE untuk konstanta, snake_case untuk tabel/kolom database.
- Controller tanpa SQL; repository tanpa HTTP; service memegang transaksi dan aturan bisnis.

## Keamanan dan keterbatasan saat ini

- Tidak ada secret di repository. `.env` di-ignore; `.env.example` dibuat pada T03.
- Belum ada autentikasi, endpoint, schema database, seed, atau akun demo. Jangan
  menambahkan kredensial contoh yang dapat disalahgunakan.
- Belum ada hasil pengujian integritas kuota/concurrency; klaim tersebut hanya boleh
  dibuat setelah T25–T30 dengan PostgreSQL nyata dan bukti di `docs/evidence/`.
