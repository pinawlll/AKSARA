# ARCHITECTURE.md — Aksara

**Status:** Arsitektur MVP T01–T36 telah diwujudkan; kebijakan ekspansi disetujui pada T37, tetapi implementasi tetap menunggu konfirmasi sebelum T38.
**Acuan:** Final Project slide 3–4, 9–10; OpenCode – Praktikum Terstruktur slide 5, 8, 11. Baca `REQUIREMENTS.md` untuk aturan bisnis.

## 1. Keputusan teknologi

Pilihan teknologi berikut adalah stack MVP yang benar-benar digunakan pada T01–T36; versi terpasang dicatat di `README.md`/lockfile. Dependency untuk ekspansi belum dipilih dan wajib diaudit sebelum ditambahkan.

| Komponen | Teknologi |
|---|---|
| Klien | React + TypeScript + Vite; React Router; CSS responsif |
| REST API | Node.js + Express + TypeScript, pola MVC dengan service/repository |
| Database | PostgreSQL, driver `pg`, migration SQL terurut |
| Auth | Password hash Argon2id atau bcrypt (pilih satu: bcrypt), JWT bearer berumur pendek, RBAC |
| Pengujian | Vitest (unit/integration), Supertest (API), Playwright (E2E), concurrency runner TypeScript |
| Lingkungan | Node.js LTS kompatibel dengan dependency yang dipilih, npm, PostgreSQL lokal atau Docker Compose |

Gunakan versi kompatibel dan lockfile yang benar-benar terpasang; jangan mengarang versi atau hasil instalasi. Jangan mengganti PostgreSQL dengan SQLite/mock untuk pengujian hard problem. Docker bukan syarat mutlak: PostgreSQL lokal dapat digunakan. Tidak bergantung pada agent, cloud, atau layanan berbayar.

## 2. Arsitektur 3-tier

```mermaid
flowchart LR
    U[Mahasiswa / Kaprodi] --> V[Presentation: React SPA]
    V -->|HTTPS JSON REST| C[Controller + Middleware]
    subgraph B[Business Logic - MVC REST API]
      C --> S[Service: aturan bisnis dan transaksi]
      S --> M[Model / Repository: SQL terparameterisasi]
    end
    M --> D[(Data Layer: PostgreSQL)]
    D --> M
```

- Presentation: halaman, komponen, state, validasi UX, API client. Tidak ada SQL maupun secret backend.
- Controller: routing, validasi bentuk request, middleware auth, terjemahkan hasil service ke HTTP. Tidak melakukan query langsung atau menyimpan logika kuota.
- Service: otorisasi berbasis resource, state transition, aturan bisnis, transaction boundary.
- Model/repository: tipe data, query SQL dan mapping; seluruh query suatu transaksi menerima objek client yang sama.
- Database: PK, FK, UNIQUE, CHECK, integritas referensial, lock transaksi dan persistensi. DB adalah sumber kebenaran kuota.

Dalam pola MVC, React adalah View; controller Express dan model/repository mengelola aliran data, dengan service terpisah untuk logika bisnis. Jangan membuat akses langsung View → database.

## 3. Struktur repository MVP dan target ekspansi

```text
aksara/
├── REQUIREMENTS.md
├── ARCHITECTURE.md
├── RULES.md
├── TASKS.md
├── README.md
├── .gitignore
├── package.json              # npm workspaces/scripts
├── package-lock.json
├── .env.example              # tanpa secret nyata
├── compose.yaml               # opsional: PostgreSQL lokal
├── client/
│   ├── package.json
│   └── src/
│       ├── app/               # router, provider auth
│       ├── pages/             # login, student, kaprodi; proposal ekspansi menambah lecturer/profile
│       ├── components/
│       ├── features/          # applications, lecturers, quota
│       ├── services/          # HTTP client
│       ├── types/
│       └── styles/
├── server/
│   ├── package.json
│   ├── src/
│   │   ├── app.ts             # Express app, tanpa listen (untuk test)
│   │   ├── index.ts           # entry point
│   │   ├── config/
│   │   ├── routes/
│   │   ├── controllers/
│   │   ├── services/
│   │   ├── repositories/
│   │   ├── models/
│   │   ├── middleware/
│   │   ├── validators/
│   │   └── db/                # pool, transaction helper
│   ├── migrations/
│   ├── seeds/
│   └── tests/                 # unit, integration, concurrency
├── e2e/                       # Playwright dua peran pada MVP; ekspansi menambah role Dosen
└── docs/evidence/             # bukti nyata + laporan verifikasi
```

Struktur inti tersebut ada pada repository MVP; perluas secara modular saat task ekspansi disetujui. Jalankan `git status`/inspeksi tree sebelum menganggap folder target tersedia. Pisahkan kredensial migrasi (DDL) dari akun runtime (DML terbatas); runtime tidak boleh drop/alter constraint atau schema.

## 4. Model data relasional (ERD)

```mermaid
erDiagram
    USERS ||--o{ APPLICATIONS : submits
    USERS ||--o{ APPLICATIONS : rejects
    USERS ||--o{ ALLOCATIONS : approves
    LECTURERS ||--o{ APPLICATIONS : selected
    LECTURERS ||--o{ LECTURER_SLOTS : owns
    APPLICATIONS ||--o| ALLOCATIONS : yields
    LECTURER_SLOTS ||--o| ALLOCATIONS : occupies
```

Gunakan ID UUID untuk users, lecturers, applications, allocations (generate di server atau database); timestamp `timestamptz` UTC. Tabel berikut merangkum schema MVP yang sudah diwujudkan pada migration 0001–0002; tambahan ada di proposal Bagian 9.

| Tabel | Kolom dan constraint inti |
|---|---|
| `users` | `id` PK, `identifier` UNIQUE NOT NULL (NIM atau identitas akun), `name`, `password_hash`, `role` CHECK STUDENT/KAPRODI, `created_at` |
| `lecturers` | `id` PK, `lecturer_code` UNIQUE NOT NULL, `name` NOT NULL, `created_at` |
| `lecturer_slots` | `lecturer_id` FK lecturers, `slot_no` integer CHECK > 0, PK (`lecturer_id`,`slot_no`); setiap row adalah satu unit kapasitas |
| `applications` | `id` PK, `student_id` FK users, `lecturer_id` FK lecturers, `title`, `proposal_summary`, `decision` CHECK OPEN/REJECTED DEFAULT OPEN, `rejected_by` FK users nullable, `rejected_at` nullable, `rejection_reason` nullable, `created_at`; CHECK metadata penolakan lengkap hanya saat REJECTED; UNIQUE (`id`,`student_id`,`lecturer_id`,`decision`) untuk FK alokasi |
| `allocations` | `id` PK, `application_id` UNIQUE NOT NULL, `student_id` UNIQUE NOT NULL, `lecturer_id` NOT NULL, `slot_no` NOT NULL, `application_decision` DEFAULT OPEN CHECK = OPEN, `approved_by` FK users NOT NULL, `approved_at` NOT NULL; UNIQUE (`lecturer_id`,`slot_no`); FK gabungan (`lecturer_id`,`slot_no`) → lecturer_slots; FK gabungan (`application_id`,`student_id`,`lecturer_id`,`application_decision`) → applications (`id`,`student_id`,`lecturer_id`,`decision`) |

Tabel dan constraint di atas adalah skema MVP yang benar-benar ada saat ini. Perluasan role menjadi LECTURER dan tabel profil dilakukan lewat migration additive baru setelah T37; jangan mengedit migration 0001–0002 yang sudah diterapkan.

Semua kolom identitas, judul, ringkasan, status dasar dan timestamp wajib NOT NULL kecuali metadata penolakan sebelum ditolak. FK alokasi menggunakan ON DELETE/UPDATE RESTRICT atau NO ACTION non-deferrable, bukan CASCADE. Tambahkan partial unique index `applications(student_id) WHERE decision = 'OPEN'` agar hanya satu pengajuan aktif per mahasiswa (OPEN mencakup PENDING dan APPROVED). Tambahkan index pengajuan lecturer/decision dan created_at bila diperlukan. Validasi panjang teks sesuai BR-11; boleh memperkuat dengan CHECK. Service memeriksa role mahasiswa/Kaprodi dari users; FK user memastikan identitas ada. Jangan membuat akun dosen.

### 4.1 Status yang ditampilkan

- REJECTED: `applications.decision = 'REJECTED'`.
- APPROVED: `decision = 'OPEN'` dan terdapat row `allocations` terkait.
- PENDING: `decision = 'OPEN'` dan tidak terdapat row `allocations` terkait.

APPROVED sengaja diturunkan dari keberadaan alokasi, bukan kolom status kedua yang dapat tidak sinkron. FK gabungan ke decision OPEN mencegah alokasi untuk pengajuan REJECTED dan mencegah penolakan setelah alokasi ada. API mengembalikan status bisnis, tidak mengekspos detail implementasi OPEN kepada UI. Buat view/query bersama untuk status supaya tidak terduplikasi.

### 4.2 Kuota sebagai slot — invariant database

Kapasitas dosen = COUNT row `lecturer_slots` miliknya. Terpakai = COUNT row `allocations` miliknya. Sisa = kapasitas − terpakai. Tidak ada kolom `used_quota` atau `remaining_quota` yang perlu disinkronkan, dan tidak ada kolom kapasitas duplikat. Query agregat gunakan subquery/CTE terpisah atau LEFT JOIN slot ke alokasi yang unik, termasuk dosen dengan nol slot.

**Bukti desain:** setiap alokasi harus memiliki slot yang benar-benar ada (FK), satu slot tidak dapat dimiliki dua alokasi (UNIQUE), dan satu mahasiswa tidak dapat memiliki dua alokasi (UNIQUE). Oleh karena itu jumlah alokasi suatu dosen tidak dapat melebihi jumlah slotnya, bahkan jika aplikasi mencoba insert langsung menggunakan akses DML yang diizinkan. Slot terpakai tidak dapat dihapus karena FK. Kapasitas hanya berubah melalui operasi pengelolaan slot oleh Kaprodi; upaya pengguna database berprivilege tinggi mengubah schema/constraint bukan lingkup jaminan ini.

Contoh Dosen A: slot 1–5, empat slot terisi. Hanya satu slot bebas. Request approve tidak boleh membuat slot baru; slot dibuat hanya oleh service kapasitas. Ini adalah solusi desain Aksara terhadap konflik limitasi agregat di PPT, bukan metode yang diwajibkan secara spesifik oleh dosen.

## 5. Mekanisme transaksi dan concurrency

Gunakan PostgreSQL `READ COMMITTED`, satu koneksi `pg` per transaksi, `BEGIN`/`COMMIT`/`ROLLBACK` dan `release()` di finally. Semua query transaksi dijalankan melalui client yang sama, bukan `pool.query`. Atur lock/statement timeout wajar, tangani timeout dengan error retryable (503) tanpa mengklaim kuota penuh. Jangan mengirim respons sukses sebelum COMMIT berhasil.

### 5.1 Approve (FR-09, BR-01–05)

Pseudocode berikut merupakan kontrak rancangan, bukan kode yang sudah diuji:

```text
require authenticated KAPRODI
BEGIN
  SELECT application ... FOR UPDATE                 -- lock pengajuan
  if absent: rollback -> 404
  if decision != OPEN or allocation exists: rollback -> 409 APPLICATION_NOT_PENDING
  SELECT lecturer ... FOR UPDATE                    -- lock per dosen
  SELECT first free slot                             -- query BARU setelah lock didapat
    FROM lecturer_slots s
    WHERE s.lecturer_id = application.lecturer_id
      AND NOT EXISTS (matching allocation for s)
    ORDER BY s.slot_no LIMIT 1
  if no slot: rollback -> 409 QUOTA_FULL
  INSERT allocation(application, student, lecturer, slot, OPEN, approver, timestamp)
  -- row alokasi sekaligus menjadi jejak keputusan approval
COMMIT
return 200 + status APPROVED
on error: ROLLBACK; map known conflict or generic error; release connection
```

Lock parent dosen menserialisasi approve dan perubahan kuota untuk dosen yang sama, tetapi dosen berbeda dapat diproses paralel. Pada READ COMMITTED, query pencarian slot yang terpisah setelah memperoleh lock melihat commit terbaru. Constraint tetap melindungi database bila jalur service salah/terlewati. Unique violation yang diketahui dipetakan sesuai constraint, bukan semua error sebagai QUOTA_FULL. Jika konflik slot terjadi dari writer lain, kembalikan 409 SLOT_CONFLICT (klien refresh/retry eksplisit); pada skenario normal tiga approve, dua gagal dengan QUOTA_FULL. FK violation lain merupakan konflik/integritas yang harus ditangani, tidak disembunyikan.

```mermaid
sequenceDiagram
    participant K as Kaprodi/API Client
    participant C as Controller
    participant S as Allocation Service
    participant D as PostgreSQL
    K->>C: POST /applications/:id/approve
    C->>S: Auth + validasi
    S->>D: BEGIN; lock application; lock lecturer
    S->>D: SELECT free slot (query baru)
    alt Slot tersedia
        S->>D: INSERT allocation; COMMIT
        S-->>C: APPROVED
        C-->>K: 200
    else Kuota penuh
        S->>D: ROLLBACK
        S-->>C: QUOTA_FULL
        C-->>K: 409
    end
```

### 5.2 Reject dan submit

Reject: autentikasi Kaprodi → lock application → validasi PENDING dan alasan → set decision REJECTED dan metadata penolakan atomik → commit. Tidak menyentuh slot. Approve/reject untuk pengajuan yang sama memakai lock pengajuan yang sama; salah satu menang. FK juga mencegah REJECTED untuk aplikasi yang memiliki alokasi. Submit: identitas mahasiswa berasal dari auth, validasi input/dosen, insert OPEN. Partial unique index menjadi pengaman request submit ganda. Pengajuan penuh tetap boleh PENDING; UI memberi peringatan.

### 5.3 Set kapasitas (FR-07)

Dalam satu transaksi: lock row lecturer `FOR UPDATE` → baca jumlah slot/alokasi terbaru → validasi target 0–1000 → bila target < terpakai, rollback 409 QUOTA_BELOW_ALLOCATED → bila bertambah, insert slot baru dengan nomor unik (MAX slot_no + 1 dan seterusnya) → bila berkurang, hapus tepat selisih slot kosong (mis. nomor terbesar dahulu) → verifikasi jumlah slot sama dengan target → commit. Kapasitas lama tetap utuh jika operasi gagal. Membuat dosen dan kapasitas awal juga satu transaksi. Slot boleh memiliki celah nomor; kapasitas dihitung dari jumlah row, bukan MAX(slot_no).

Lock order: operasi approve mengambil application kemudian lecturer; set kapasitas hanya lecturer; reject hanya application. Jangan menambah jalur yang mengambil lecturer lalu application tanpa review deadlock. Jangan gunakan lock in-memory atau mutex JavaScript sebagai pengaman utama; tidak aman lintas instance.

## 6. REST API contract

Base `/api/v1`, JSON. Semua endpoint kecuali login dan health membutuhkan bearer token. `:id` UUID, kapasitas integer. List dapat memakai pagination `page`, `limit` (maks 100). Hindari respons yang membocorkan data antar mahasiswa.

| Method & route | Role | Payload/hasil utama |
|---|---|---|
| GET `/health` | publik | status layanan tanpa informasi rahasia |
| POST `/auth/login` | publik | identifier, password → accessToken, expiresIn, user |
| GET `/auth/me` | semua | identitas & role |
| GET `/lecturers` | semua | id, lecturerCode, name, capacity, allocated, remaining |
| POST `/lecturers` | KAPRODI | lecturerCode, name, capacity → 201 |
| PATCH `/lecturers/:id` | KAPRODI | lecturerCode/name → 200 |
| PUT `/lecturers/:id/quota` | KAPRODI | capacity → 200 atau 409 |
| GET `/lecturers/:id/allocations` | KAPRODI | daftar mahasiswa teralokasi |
| POST `/applications` | STUDENT | title, proposalSummary, lecturerId → 201 PENDING |
| GET `/applications/me` | STUDENT | riwayat sendiri |
| GET `/applications` | KAPRODI | daftar/filter status/pagination |
| GET `/applications/:id` | pemilik/KAPRODI | detail, 404 bila bukan milik mahasiswa |
| POST `/applications/:id/approve` | KAPRODI | 200 APPROVED; 409 jika konflik |
| POST `/applications/:id/reject` | KAPRODI | reason → 200 REJECTED |

Logout pada MVP berupa penghapusan token dan state autentikasi dari klien; tidak ada endpoint logout palsu. Token yang sudah diterbitkan masih valid sampai expiry, kecuali mekanisme revocation ditambahkan melalui perubahan desain. Gunakan JWT TTL 15 menit, secret acak kuat dari env, verifikasi algoritma/issuer/audience/expiry; ambil role aktual dari database. Simpan token hanya di memory, bukan localStorage/sessionStorage. Refresh halaman membutuhkan login ulang (trade-off MVP). Production gunakan HTTPS; development Vite proxy ke server agar origin konsisten.

Respons sukses: `{ "data": ... }` (list dapat ditambah `meta`). Respons gagal: `{ "error": { "code": "QUOTA_FULL", "message": "Kuota dosen pembimbing sudah penuh." } }`. Status: 400 input salah, 401 tidak autentik, 403 role terlarang, 404 resource tidak ada/tidak milik mahasiswa, 409 konflik, 429 rate limit login, 503 timeout/transient, 500 kegagalan internal. Kode konflik stabil: QUOTA_FULL, QUOTA_BELOW_ALLOCATED, ACTIVE_APPLICATION_EXISTS, APPLICATION_NOT_PENDING, SLOT_CONFLICT, LECTURER_CODE_EXISTS. Jangan kembalikan raw SQL error.

## 7. UI dan aliran data

| Halaman | Isi utama |
|---|---|
| Login | Identitas Aksara, identifier/password, error dan loading |
| Dashboard mahasiswa | Status pengajuan, shortcut ajukan, kuota dosen |
| Daftar dosen | Nama, kapasitas/terpakai/sisa, indikator penuh |
| Form pengajuan | Judul, ringkasan, pilih dosen, konfirmasi dan warning bila penuh |
| Riwayat mahasiswa | PENDING/APPROVED/REJECTED, alasan/hasil |
| Dashboard Kaprodi | Ringkasan pengajuan dan kapasitas |
| Kelola dosen & kuota | Tambah/edit dosen, ubah kapasitas, daftar alokasi |
| Review pengajuan | Filter, detail, approve/reject dan feedback 409 |

Identitas visual awal: Aksara, tagline yang disepakati, warna netral dengan aksen biru tua/teal sebagai usulan, tipografi terbaca, layout sidebar pada desktop dan navigasi adaptif pada mobile. Bahasa UI Indonesia. Jangan mengganti aturan bisnis demi UI. Setelah submit/approve/reject/set quota, refetch data relevan; jangan mengurangi kuota optimistis secara permanen.

## 8. Strategi pengujian dan bukti

- Unit: validator, auth/role, error mapping, state transition, perhitungan tampilan. Mock hanya untuk unit yang sesuai.
- Integration/API: migration di PostgreSQL nyata, semua FR, rollback, constraints, akses pemilik, status terminal, duplicate dan kuota nol.
- Concurrency: tiga request submit kemudian tiga approve paralel menggunakan start barrier (mis. Promise.all setelah fixture siap), pool >= 3 dan koneksi berbeda. Ulang minimal 20 putaran independen; setiap putaran reset fixture terisolasi (4/5, 3 pengajuan). Verifikasi HTTP 1×200 dan 2×409 QUOTA_FULL, query 5 alokasi/5 slot, satu alokasi baru, dua PENDING. Tambah uji lock contention terkontrol (tahan lock lecturer dengan koneksi terpisah, pastikan request sedang berjalan, lalu lepaskan) agar race benar-benar teruji; tidak bergantung pada timing klik.
- Race lain: dua approve pengajuan sama; approve vs reject; approve vs set quota (hasil akhir valid untuk kedua urutan serial); kapasitas penuh/nol, dosen berbeda; submit ganda.
- Rollback: melalui integration test atau trigger khusus database uji, paksa kegagalan setelah INSERT alokasi sebelum COMMIT; pastikan tidak ada alokasi/jejak approval baru dan slot tetap kosong. Uji juga kegagalan di tengah perubahan beberapa slot. Tidak boleh ada endpoint fault injection di production.
- Constraint: uji SQL langsung pada database uji untuk duplicate slot/student, slot yang tidak ada, mahasiswa/dosen tidak sesuai pengajuan, allocation pada REJECTED, penghapusan slot terisi. Semua gagal dan rollback.
- E2E: login kedua peran, submit, approve/reject, UI refresh, responsif, 409, tidak bisa akses dashboard/endpoint peran lain. E2E tidak menggantikan uji race API.

Bukti simpan di `docs/evidence/`: perintah, tanggal, environment, skenario, output aktual (redaksi secret), query sebelum/sesudah dan ringkasan pass/fail. README harus menjelaskan setup, migration, seed, test, demo dan keterbatasan. Tidak ada hasil lulus yang diklaim dalam rancangan ini.

## 9. Rancangan arsitektur ekspansi (kebijakan T37 disetujui; belum diimplementasikan)

Bagian ini menambah domain ke arsitektur MVP, bukan mengganti pola 3-tier MVC, PostgreSQL, transaksi satu-koneksi, atau sumber kebenaran kuota. Pemilik proyek menyetujui kebijakan domain pada T37; implementasi tetap menunggu konfirmasi terpisah sebelum T38.

### 9.1 Batas domain dan komponen

- Identity/access: role STUDENT, KAPRODI, LECTURER; satu akun per profil Dosen. Kaprodi membuat akun dengan password sementara sekali pakai yang wajib diganti saat login pertama; akun nonaktif tidak dapat login dan histori dipertahankan. Dosen hanya mengakses mahasiswa dengan alokasi aktif.
- Academic periods: satu periode aktif; pengajuan baru terikat periode aktif; data lama dibackfill ke `LEGACY` tanpa mengubah timestamp/status. Periode tutup tetap dapat direview dan tidak mereset kuota.
- Applications/revisions: simpan versi proposal/berkas dan event revisi; jangan membuat status APPROVED kedua kali yang bertentangan dengan alokasi.
- Advising: allocation tetap menjadi pengikatan mahasiswa–dosen; jadwal, logbook, catatan, progres bab, dan kesiapan Sempro/sidang menjadi record domain terpisah dan mengacu ke allocation.
- Documents: service storage privat di balik adapter; controller memeriksa auth/ownership, service memvalidasi file dan state, metadata disimpan di PostgreSQL.
- Notifications/reporting/audit: notifikasi in-app dan audit event ditulis melalui service; laporan mengambil data melalui query terotorisasi dan tidak melewati API/business rules.

### 9.2 Model data usulan

Semua tabel baru memerlukan FK/UNIQUE/CHECK yang sesuai dan migration additive, diuji pada DB kosong serta upgrade data T01–T36. Nama berikut konseptual sampai T37 menyetujui desain rinci.

| Domain | Entitas usulan | Invariant utama |
|---|---|---|
| Akun/profil | `student_profiles`, `lecturer_profiles`, relasi akun-dosen, status akun | identifier tetap unik; tepat satu akun per profil Dosen; password sementara wajib diganti; akun nonaktif tidak dapat login; histori FK tidak dihapus cascade. |
| Periode | `academic_periods`, FK periode pada `applications` | tepat satu periode aktif; pengajuan baru hanya di periode aktif; data lama dibackfill ke `LEGACY` dengan timestamp/status dipertahankan; periode tutup tidak melepas allocation. |
| Proposal | `application_documents`/`proposal_versions`, `revision_requests`, `application_events` | versi immutable; versi terbaru teridentifikasi; file hanya dapat diakses pihak berwenang; revisi hanya pada state yang diizinkan. |
| Notifikasi | `notifications` | penerima ditentukan server; state baca per penerima; notifikasi perubahan domain ditulis dalam transaksi yang sama atau lewat outbox durable. |
| Audit | `audit_events` | append-only bagi role runtime; event penting satu transaksi dengan perubahan domain; payload disanitasi; tidak menyimpan password, token, file bytes, atau rahasia. |
| Bimbingan | `guidance_sessions`, `guidance_notes`, `chapter_progress`, `readiness_requests` | seluruh record mengacu pada allocation; chapter hanya I–V; Sempro dan sidang adalah keputusan berbeda; akses selalu dibatasi ke assignment. |

### 9.3 Kuota, ACID, dan pengalihan dosen

`lecturer_slots` tetap sumber kapasitas dan `allocations` tetap sumber pemakaian. Tidak menambah `used_quota`/counter/cache yang dapat drift. Setiap allocation harus menunjuk slot nyata; UNIQUE slot/student/application dan FK yang ada atau penggantinya harus terus membuktikan jumlah alokasi tidak melewati kapasitas. Periode tidak boleh menghapus/menggandakan slot.

Pengalihan dosen harus menjadi transaksi DB tunggal: lock allocation/pengajuan lalu lock row dosen lama dan baru dengan urutan deterministik berdasarkan ID; periksa state dan target; pilih slot kosong setelah lock target; ubah allocation ke slot yang sudah ada; tulis audit event/notifikasi; commit. Bila target penuh, akses gagal/rollback dan assignment lama tetap utuh. Urutan ini wajib direview terhadap lock order approve/ubah kuota sebelum implementasi.

Keputusan pemilik proyek pada T37: kuota adalah satu batas global per dosen untuk seluruh bimbingan aktif; periode tidak mereset slot. Slot dilepas hanya lewat penutupan/pengalihan yang disetujui dan atomik. Kaprodi menutup assignment secara formal setelah sidang final atau termination/withdrawal dengan alasan; history tetap ada. Penutupan harus membebaskan slot dalam transaksi dan tidak boleh melebihi kuota.

### 9.4 Berkas, transaksi, dan privasi

- Jangan simpan PDF di web root atau sajikan URL filesystem/public yang dapat ditebak. Simpan metadata dan storage key acak; otorisasi dilakukan ulang pada setiap unduh.
- Validasi ukuran, ekstensi, MIME yang terdeteksi dari bytes, signature PDF, nama/path, hash, dan pemilik; tolak file rusak/jenis lain. Jangan percaya `Content-Type` atau nama dari browser.
- Tulis ke staging privat, lalu simpan metadata/status melalui transaksi; tangani kegagalan storage/DB dengan cleanup/reconciliation yang dapat diulang. Jangan mengklaim ACID atomik lintas PostgreSQL dan filesystem/object storage.
- Batas 10 MB per PDF, storage lokal privat di luar web root melalui adapter, retensi sesuai arsip akademik tanpa penghapusan otomatis, dan backup privat telah disetujui. Scanner malware wajib sebelum deployment publik.
- Surat PDF hanya dibuat setelah commit alokasi; template/data berasal dari snapshot yang konsisten. Ekspor PDF/XLSX memakai filter server terotorisasi, limit, audit, dan mitigasi formula injection pada cell spreadsheet.

### 9.5 API/UI usulan

Semua route baru melewati autentikasi, RBAC, ownership dan validasi; jangan membuka endpoint file publik.

| Kelompok | Route/domain yang diusulkan | Akses minimum |
|---|---|---|
| Profil/kata sandi | `/users/me`, `/auth/password`; admin `/users` | pengguna sendiri; manajemen akun KAPRODI |
| Periode | `/academic-periods` dan endpoint status | KAPRODI mengelola; semua list dibatasi data yang relevan |
| Dosen | `/lecturers` dengan pencarian, keahlian, filter | semua role membaca subset; KAPRODI mengubah profil |
| Proposal/revisi/dokumen | `/applications/:id/documents`, `/revisions`, `/events` | pemilik, dosen pembimbing aktif, KAPRODI berwenang |
| Notifikasi | `/notifications`, endpoint read/unread | penerima sendiri; tidak dapat mengubah penerima |
| Bimbingan | `/supervision`, `/guidance-sessions`, `/chapter-progress`, `/readiness` | Dosen aktif, Mahasiswa terkait, Kaprodi sesuai tugas |
| Audit/laporan/assignment | `/audit-events`, `/reports`, `/allocations/:id/reassign`, surat | KAPRODI untuk audit/export/reassign; mahasiswa untuk surat miliknya |

Kontrak final (metode HTTP, filter, pagination, payload, error codes) ditetapkan setelah keputusan T37 dan dicatat pada requirements/task terkait sebelum API dibangun.

### 9.6 Migration dan verifikasi ekspansi

1. Migration bersifat additive; tidak drop/rewrite constraint kuota. Backfill account/profile/period dilakukan dalam urutan terukur, dapat diulang atau punya prosedur rollback yang jelas. Jangan ubah data dev/prod dengan fixture test.
2. Untuk setiap fitur, tambahkan integration test PostgreSQL nyata yang memeriksa respons dan state DB setelah sukses, konflik, rollback, akses lintas role, duplikasi, dan batas data.
3. Reassignment/approval/kuota diuji dengan concurrency terkendali serta snapshot SQL; seluruh hasil harus menjaga invariant absolut. Tests harus membuktikan state lama tetap utuh saat dosen target penuh/lock conflict.
4. Upload/unduh diuji untuk PDF valid, MIME palsu, ukuran berlebih, path traversal, file hilang, owner lain, dan kegagalan storage/DB. Export diuji untuk filter/ownership/limit/formula injection.
5. Jalankan suite lama T01–T36 sebagai regression dan E2E untuk ketiga role; perluas `docs/TRACEABILITY.md` hanya saat implementasi dan bukti tiap FR baru tersedia.
