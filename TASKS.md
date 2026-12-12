# TASKS.md — Aksara

**Proyek:** Kuota & Bimbingan Tugas Akhir (Tema 5)  
**Format:** Sprint backlog / micro-task checklist, W5HH dan Plan → Execute → Verify → Report.  
**Status awal:** Dokumen perencanaan tersedia; implementasi aplikasi belum dimulai dan belum diuji.

## 1. Cara memakai checklist (semua AI coding agent)

- `- [ ]` = belum memenuhi Definition of Done (termasuk ongoing, blocked, gagal, menunggu review).
- `- [x]` = seluruh kriteria tugas terpenuhi, pekerjaan disimpan, bukti verifikasi dicatat dan persetujuan manusia ada bila diwajibkan.
- Baca empat file Markdown di root, cek repository dan handoff. Ambil tugas ber-ID terkecil yang belum selesai dengan dependensi terpenuhi, kecuali pemilik proyek memberi urutan lain yang tetap memenuhi dependensi.
- Kerjakan satu micro-task; verifikasi; **edit checkbox pada file ini** setelah selesai; isi log. Jangan centang hanya karena kode sudah ditulis atau karena agent lain mengatakan selesai tanpa bukti.
- Gate `HUMAN REVIEW` tidak bisa dicentang sendiri oleh agent. Berhenti dan minta persetujuan pemilik proyek sebelum melanjutkan tugas yang bergantung pada gate tersebut.
- Jangan mengisi bukti, persetujuan, tanggal eksekusi atau hasil tes fiktif. Jika tugas dibuka kembali karena regresi, catat alasan, ubah ke belum selesai dan perbarui progres.

**Progres implementasi & validasi (termasuk gate):** 36/36 tugas (100%).
**Tugas berikutnya:** Selesai — repository siap diserahkan; commit/push final menunggu izin pemilik proyek.
**Writer aktif:** OpenCode (oc/deepseek-v4.1-flash-free).
Ringkasan harus diperbarui setiap checkbox berubah; hitung hanya baris tugas ber-ID T01–T36. Log tidak dihitung.

## 2. W5HH proyek

| Aspek | Rencana |
|---|---|
| What | Web Aksara: pengajuan proposal, pemilihan dosen, kuota dan persetujuan |
| Why | Integritas alokasi, terutama batas kuota absolut pada permintaan bersamaan |
| Who | Mahasiswa sebagai arsitek/reviewer; AI agent sebagai pair programmer; aktor aplikasi: Mahasiswa dan Kaprodi |
| When | Urutan fase di bawah; tidak mengasumsikan tanggal deadline yang belum diberikan |
| Where | Root repository `aksara`, klien web, backend REST API, PostgreSQL lokal/test |
| How | 3-tier MVC, transaksi dan constraint slot, tes berlapis, human review |
| How much | MVP terukur lewat 36 tugas dan bukti acceptance, tanpa layanan berbayar yang diwajibkan |

## 3. Backlog

### Fase 0 — Baseline dan persetujuan arsitek

- [x] **T01 — Review empat dokumen konteks (HUMAN REVIEW).** Dep: —. Periksa identitas Aksara, scope, keputusan stack, aktor, alur PENDING/APPROVED/REJECTED, hard problem dan checklist terhadap kedua PPT. Selesai jika pemilik proyek menyetujui baseline atau revisi telah disetujui; catat keputusan nyata.

### Fase 1 — Setup dan fondasi

- [x] **T02 — Inisialisasi repository/workspaces.** Dep: T01. Buat struktur client/server, package scripts, README awal, gitignore dan lockfile. Selesai jika dependency terpasang dan perintah dasar terdokumentasi, tanpa menghapus file konteks.
- [x] **T03 — Setup PostgreSQL dan konfigurasi.** Dep: T02. Siapkan env contoh, DB development dan DB test yang terisolasi; Docker opsional. Selesai jika koneksi keduanya terverifikasi dan tidak ada secret di repo.
- [x] **T04 — Scaffold client dan Express REST API.** Dep: T02–T03. Buat router, controller, service/repository folder, error handler dan `/api/v1/health`; siapkan Vite proxy. Selesai jika client build, API health 200 dan lint/typecheck awal lulus.

### Fase 2 — Database relasional dan constraint

- [x] **T05 — Migration users, lecturers, lecturer_slots.** Dep: T03–T04. Terapkan PK/FK/UNIQUE/CHECK, index dan kolom sesuai arsitektur. Selesai jika migration berhasil di DB test kosong dan query membuktikan constraint dasar.
- [x] **T06 — Migration applications dan allocations.** Dep: T05. Terapkan partial unique index, FK gabungan, unique student/slot/application, metadata reject/approve, status dasar OPEN/REJECTED. Selesai jika migration dan tes constraint awal lulus.
- [x] **T07 — Seed data demo dan fixture test.** Dep: T06. Buat akun Mahasiswa/Kaprodi fiktif dengan password hash, dosen A kuota 5/teralokasi 4, tiga calon mahasiswa berbeda, dosen lain dan kuota nol. Selesai jika fixture konsisten dan reset aman hanya untuk test; query menunjukkan 4/5.
- [x] **T08 — Review desain dan implementasi invariant DB (HUMAN REVIEW).** Dep: T05–T07. Tunjukkan ERD, migration, FK/UNIQUE dan alasan slot menjamin cap. Selesai jika pemilik proyek memahami dan menyetujui bukti constraint sebelum implementasi transaksi dilanjutkan.

### Fase 3 — Authentication dan authorization

- [x] **T09 — Implementasi login/auth.** Dep: T04–T08. Implementasikan login, JWT TTL, bcrypt, `/auth/me`, validasi dan rate limit. Selesai jika login valid/invalid, expiry dan token invalid teruji.
- [x] **T10 — RBAC dan ownership guard.** Dep: T09. Middleware STUDENT/KAPRODI, cek role aktual, helper ownership dan error mapping. Selesai jika tes 401/403 dan isolasi identitas lulus; cek kepemilikan endpoint aktual di T22.
- [x] **T11 — Halaman login dan layout peran.** Dep: T09–T10. Buat auth state memory, router guard, navigasi role, logout, loading/error. Selesai jika uji login dua peran, logout dan refresh sesuai kontrak; tidak menyimpan token di browser storage.

### Fase 4 — Core features (70% scaffolding + business logic)

- [x] **T12 — API baca dosen dan kuota.** Dep: T08–T10. Hitung kapasitas/terpakai/sisa dari slot/alokasi termasuk nol slot, tanpa counter duplikat. Selesai jika FR-03 teruji untuk 4/5, 5/5, 0/0.
- [x] **T13 — Service/API pembuatan dan perubahan dosen/kuota.** Dep: T12. Buat helper transaksi, tambah/edit dosen, set capacity dengan lock lecturer; tambah/hapus slot kosong atomik. Selesai jika tambah/kurang, batas 0–1000, kode dosen duplikat, dan penurunan di bawah terpakai teruji.
- [x] **T14 — API submit pengajuan.** Dep: T10,T12. Validasi judul/ringkasan/dosen, identity dari auth, insert OPEN, mapping unique active. Selesai jika submit PENDING, input salah, dosen tidak ada, duplikasi dan kondisi dosen penuh teruji.
- [x] **T15 — API riwayat dan review pengajuan.** Dep: T14. Implementasikan query status terpusat, riwayat sendiri, daftar/detail Kaprodi, filter dan pagination. Selesai jika status turunan, akses milik sendiri dan pembatasan role teruji.
- [x] **T16 — API reject.** Dep: T15. Lock application, validasi PENDING, alasan dan metadata, commit; tidak memakai slot. Selesai jika penolakan, pengajuan ulang, alasan invalid dan status terminal teruji.
- [x] **T17 — Dashboard, daftar dosen dan form mahasiswa.** Dep: T11,T12,T14–T16. Integrasi API, validasi form, warning penuh, riwayat dan status. Selesai jika alur submit dan reject terlihat benar tanpa data hard-coded.
- [x] **T18 — Dashboard Kaprodi dan manajemen dosen/kuota.** Dep: T11–T13,T15. Buat ringkasan, list, form tambah/edit, perubahan kapasitas dan error konflik. Selesai jika UI menggunakan API nyata dan refresh setelah perubahan.

### Fase 5 — The 30% Hard Problem (transaksi alokasi)

- [x] **T19 — Implementasi approve atomik.** Dep: T08,T13,T15–T16. Lock application lalu lecturer, query slot terbaru setelah lock, insert allocation dengan metadata, commit/rollback. Selesai jika normal approve, penuh, kuota nol dan approve ulang teruji; tanpa penambahan slot pada approve.
- [x] **T20 — API daftar alokasi dan integrasi UI review.** Dep: T17–T19. Kaprodi melihat daftar alokasi, approve/reject dengan konfirmasi, 409 dan refetch; mahasiswa melihat APPROVED. Selesai jika alur lengkap dua peran teruji.
- [x] **T21 — Review transaksi dan keamanan (HUMAN REVIEW).** Dep: T09–T10,T13,T16,T19–T20. Tunjukkan transaction boundary, lock order, SQL parameterization, role, error mapping, timeout, no token leak dan invariant. Selesai jika pemilik proyek menyetujui implementasi atau perbaikan telah diverifikasi.

### Fase 6 — Verifikasi dan pengujian ekstrem

- [x] **T22 — Integration/API regression.** Dep: T21. Uji seluruh FR, termasuk role, ownership, input, 401/403/404/409, kondisi nol, terminal, duplicate dan status konsisten. Selesai jika suite lulus dan hasil dicatat.
- [x] **T23 — Tes langsung constraint database.** Dep: T21. Coba insert slot tidak ada, slot ganda, student ganda, mismatch application, REJECTED, hapus slot terisi. Selesai jika semua ditolak DB dan state awal tetap benar. Gunakan DB test.

- [x] **T24 — Siapkan concurrency runner dan fixture repeatable.** Dep: T07,T19,T22. Buat barrier, request API sah, pool >=3, fixture terisolasi, verifikasi output HTTP dan SQL. Selesai jika runner dapat dijalankan ulang dan tidak menjalankan reset terhadap DB non-test.
- [x] **T25 — Uji utama 4/5 + 3 request simultan.** Dep: T24. Submit tiga PENDING paralel, lalu approve paralel; ulang minimal 20 putaran. Selesai jika setiap putaran tepat 1×200, 2×409 QUOTA_FULL, akhir 5/5, 2 PENDING dan tidak ada alokasi duplikat; simpan output aktual tiap putaran.
- [x] **T26 — Uji race tambahan dan lock contention.** Dep: T24–T25. Tahan lock per dosen pada koneksi terpisah untuk memastikan contention; uji double approve, approve vs reject, submit ganda, approve vs quota update, dosen berbeda. Selesai jika hasil sesuai urutan serial yang sah, kapasitas tidak dilanggar dan konflik tidak menghasilkan 500 tak terduga.
- [x] **T27 — Uji rollback atomik.** Dep: T23,T25–T26. Paksa kegagalan setelah insert alokasi sebelum commit pada integration test; paksa kegagalan tengah perubahan slot. Selesai jika state/metadata/kapasitas kembali utuh, tidak ada sukses palsu dan tidak ada fault injection pada endpoint production.
- [x] **T28 — E2E dua peran.** Dep: T20,T22,T25–T27. Jalankan browser test login, pengajuan, review, approve/reject, konflik penuh, logout, route guard dan responsivitas. Selesai jika semua skenario UI yang diwajibkan lulus atau blocker diselesaikan.
- [x] **T29 — Audit kualitas, keamanan dan technical debt.** Dep: T21–T28. Jalankan lint, typecheck, unit/integration, build, dependency audit dan scan statis tersedia; review secret, lisensi, error handling dan query. Selesai jika tidak ada temuan kritis terbuka, hasil/keterbatasan tercatat dan regresi lulus.
- [x] **T30 — Review bukti hard problem (HUMAN REVIEW).** Dep: T23–T29. Tunjukkan output concurrency, SQL sebelum/sesudah, rollback, constraint dan explain mengapa DB menolak alokasi keenam. Selesai jika pemilik proyek menyetujui bukti nyata; agent tidak boleh mengklaim lulus atas nama manusia.

### Fase 7 — Integrasi akhir dan persiapan presentasi

- [x] **T31 — Rapikan README dan instruksi setup/test.** Dep: T29–T30. Dokumentasikan prasyarat, env, instalasi, migration/seed, akun demo fiktif, run, test, concurrency runner dan keterbatasan. Selesai jika setup ulang dapat diikuti pada environment bersih atau keterbatasan verifikasi diselesaikan.
- [x] **T32 — Dokumentasi bukti dan traceability.** Dep: T30–T31. Simpan bukti tes, FR/NFR mapping, ringkasan arsitektur/ERD dan catatan 30% Hard Problem. Selesai jika klaim dapat ditelusuri ke output nyata; tidak ada secret.
- [x] **T33 — Siapkan skenario demo ekstrem.** Dep: T32. Siapkan fixture 4/5, tiga mahasiswa dan runner, demonstrasikan 1 sukses/2 gagal, SQL akhir, rollback dan alasan constraint. Selesai jika dry run berhasil; bukan hanya happy path.
- [x] **T34 - Final regression dan repository hygiene.** Dep: T31–T33. Jalankan seluruh suite dan build akhir, cek git diff/status, empat Markdown di root, lockfile, migration, seed, README dan evidence. Selesai jika deliverables lengkap dan tidak ada regresi.
- [x] **T35 - Review kesiapan presentasi dan rilis (HUMAN REVIEW).** Dep: T34. Pemilik proyek memeriksa demo, memahami arsitektur dan mekanisme 30% serta menyetujui kesiapan. Selesai jika persetujuan nyata tercatat; perbaikan wajib ditangani sebelum gate dicentang.
- [x] **T36 - Handoff final.** Dep: T35. Catat status akhir seluruh tes, file, keterbatasan, cara menjalankan dan langkah demo. Selesai jika repository siap diserahkan, progress dihitung ulang dan tidak ada klaim pekerjaan yang belum dilakukan. Push/publikasi hanya jika pemilik proyek mengizinkan.

## 4. Matriks uji penerimaan minimum

| ID uji | Kondisi | Ekspektasi | Tugas |
|---|---|---|---|
| TC01 | Login benar/salah, token kedaluwarsa, role salah | 200/401/403 sesuai kontrak | T09–T11,T22 |
| TC02 | Mahasiswa A akses pengajuan B | 404, tanpa data bocor | T22 |
| TC03 | Submit valid, invalid, duplicate aktif | 201 PENDING, 400, 409 | T14,T22 |
| TC04 | Reject PENDING, alasan kosong, submit ulang | REJECTED tanpa slot; 400; submit ulang 201 | T16,T22 |
| TC05 | Approve 4/5 normal | 200, total 5/5, APPROVED | T19 |
| TC06 | Approve saat 5/5 atau 0/0 | 409 QUOTA_FULL, PENDING | T19,T22 |
| TC07 | Kuota dikurangi di bawah terpakai | 409, kapasitas tidak berubah | T13,T22 |
| TC08 | 3 approve paralel pada 4/5 | 1×200, 2×409 QUOTA_FULL, final 5/5 | T25 |
| TC09 | Approve dua kali untuk pengajuan yang sama | 1 sukses, 1 konflik, hanya satu alokasi | T26 |
| TC10 | Approve vs reject | Hanya satu keputusan terminal; konsisten | T26 |
| TC11 | Approve vs set quota | Hasil sesuai salah satu urutan serial; alokasi <= kapasitas | T26 |
| TC12 | Insert melanggar FK/UNIQUE atau hapus slot terisi | Database menolak, rollback | T23 |
| TC13 | Gagal setelah insert sebelum commit | Tidak ada alokasi/metadata parsial | T27 |
| TC14 | Gagal saat perubahan beberapa slot | Kapasitas sebelumnya tetap | T27 |
| TC15 | UI dua peran dan refresh data konflik | Status dan kuota sesuai API/database | T28 |
| TC16 | Submit paralel mahasiswa yang sama | Satu aktif; konflik request lain | T26 |
| TC17 | Approve dosen berbeda | Keduanya dapat berhasil jika slot tersedia | T26 |

## 5. Log progres / handoff antar-agent

Entri berikut dicatat berdasarkan kejadian nyata. Tambahkan entri baru untuk setiap tugas yang diverifikasi, percobaan terblokir, perubahan keputusan, atau gate review. Jangan hapus log sebelumnya.

Template (isi hanya berdasarkan kejadian sebenarnya):

```text
Tanggal/waktu:
Agent/pengembang:
ID tugas:
Status: DONE / IN_PROGRESS / BLOCKED / WAITING_REVIEW / REOPENED
File berubah:
Perintah/verifikasi aktual:
Hasil aktual (pass/fail/not run):
Bukti (path atau ringkasan output):
Persetujuan manusia (jika perlu, siapa dan kapan):
Kendala/risiko:
Tugas berikutnya:
```

### Log 01

```text
Tanggal/waktu: 2026-12-11
Agent/pengembang: OpenCode (oc/deepseek-v4.1-flash-free)
ID tugas: T01
Status: DONE
File berubah: TASKS.md (checkbox T01, ringkasan progres, writer aktif, entri log ini)
Perintah/verifikasi aktual: membaca REQUIREMENTS.md, ARCHITECTURE.md, RULES.md, TASKS.md;
  inspeksi isi folder AKSARA; cek environment: node -v (v24.16.0), npm -v (11.13.0),
  git --version (2.51.2), psql (tidak ditemukan), docker (tidak ditemukan)
Hasil aktual: Review dokumen selesai. Pemilik proyek menyetujui baseline apa adanya
  (scope MVP, stack, schema slot, lock order, kontrak API, gate review). Tidak ada kode
  yang diklaim; repository memang belum berisi implementasi.
Bukti: Pernyataan persetujuan pemilik proyek pada sesi OpenCode tanggal 2026-12-11
  (jawaban atas pertanyaan gate T01).
Persetujuan manusia: Pemilik proyek — 2026-12-11 — baseline disetujui apa adanya.
Kendala/risiko: PostgreSQL belum terpasang dan Docker tidak tersedia di mesin ini.
  T03 dan seluruh pengujian DB/concurrency bergantung pada instalasi PostgreSQL lokal
  oleh pemilik proyek (sesuai keputusan pemilik: akan diinstal sendiri).
Tugas berikutnya: T02
```

### Log 02

```text
Tanggal/waktu: 2026-12-11
Agent/pengembang: OpenCode (oc/deepseek-v4.1-flash-free)
ID tugas: T02
Status: DONE
File berubah: .gitignore, .gitattributes, .prettierrc.json, .prettierignore,
  eslint.config.js, package.json, package-lock.json, README.md,
  client/package.json, client/tsconfig.json, client/src/main.ts,
  server/package.json, server/tsconfig.json, server/src/index.ts
Perintah/verifikasi aktual:
  - git init -b main; commit baseline dokumen (44c022b)
  - npm install (root, server, client; workspaces)
  - npm ls --workspaces --depth=0
  - node --input-type=module -e "import bcrypt, pg, express, zod ..." (smoke import)
  - Set-Content .env dummy; git status --porcelain; Remove-Item .env
  - npm run lint / npm run format:check / npm run typecheck / npm run test
  - npm run verify *> $null; $LASTEXITCODE
Hasil aktual:
  - npm install: 0 vulnerabilities pada setiap langkah; lockfile terbentuk.
  - Workspace terpasang: @aksara/client (react 19.3.1, react-dom 19.3.1,
    react-router-dom 7.18.7, vite 8.4.2, @vitejs/plugin-react 6.3.1,
    typescript 6.0.3) dan @aksara/server (express 5.3.0, pg 8.23.1, bcrypt 6.0.0,
    jsonwebtoken 9.0.3, dotenv 18.0.10, cors 2.8.6, helmet 9.0.0,
    express-rate-limit 8.7.6, zod 4.6.7, tsx 4.23.15, vitest 5.1.2, supertest 7.3.2,
    typescript 6.0.3).
  - Smoke import bcrypt/pg/express/zod: {"bcrypt":true,"pg":"function",
    "express":"function","zod":"function"} — bcrypt native bekerja di Windows.
  - .env dummy TIDAK muncul di git status -> .gitignore efektif; file dummy dihapus.
  - npm run lint: exit 0. format:check: "All matched files use Prettier code style!".
  - typecheck: kedua workspace lulus (tsc --noEmit, strict).
  - test: Vitest "No test files found, exiting with code 0" (--passWithNoTests).
  - npm run verify: exit=0.
Bukti: output perintah di sesi 2026-12-11; commit git untuk snapshot file.
Persetujuan manusia: Rencana T02 dan pemakaian zod disetujui pemilik proyek 2026-12-11.
Kendala/risiko:
  - PostgreSQL dan Docker belum tersedia di mesin ini; T03 BLOCKED sampai pemilik
    proyek memasang PostgreSQL lokal (keputusan pemilik).
  - Registry memasang versi mayor lebih baru dari dugaan awal (TypeScript 6, Vite 8,
    Vitest 5, Express 5). Semua lolos lint/typecheck/test; perilaku Express 5 akan
    diverifikasi pada T04.
  - Script dev/build aplikasi belum ada (dijadwalkan T04); Playwright dijadwalkan T28.
Tugas berikutnya: T03 (butuh PostgreSQL lokal) atau T04 setelah T03.
```

### Log 03

```text
Tanggal/waktu: 2026-12-11
Agent/pengembang: OpenCode (oc/deepseek-v4.1-flash-free)
ID tugas: — (langkah operasional non-backlog: publikasi repository GitHub)
Status: DONE
File berubah: .gitignore (pola file kredensial), TASKS.md (entri log ini)
Perintah/verifikasi aktual:
  - git ls-remote https://github.com/pinawlll/AKSARA.git  -> kosong (repo ada, belum berisi ref)
  - git remote add origin https://github.com/pinawlll/AKSARA.git
  - git push -u origin main
  - git ls-remote origin; git rev-parse HEAD; git status -sb
  - git ls-tree -r --name-only origin/main (bandingkan dengan git ls-files)
Hasil aktual:
  - Remote HEAD = 9fb119760f1b146ba1c067d4b9a342980b181f04, sama dengan HEAD lokal.
  - 18 file lokal = 18 file remote; hanya branch main; working tree bersih
    (main...origin/main tanpa ahead/behind).
  - Repository dibuat PUBLIK atas permintaan pemilik proyek (semula direncanakan
    private). Tidak ada pengubahan visibilitas oleh agent.
Bukti: output git ls-remote dan ls-tree pada sesi 2026-12-11.
Persetujuan manusia: Pemilik proyek meminta repository publik dan memberikan URL
  https://github.com/pinawlll/AKSARA.git pada 2026-12-11.
Kendala/risiko:
  - Karena publik, seluruh dokumen, riwayat commit, dan nanti kode dapat dibaca
    siapa pun. Pemindaian rahasia dilakukan sebelum push (tidak ditemukan
    kredensial/token/.env/private key), tetapi T03 wajib memastikan .env dan
    kredensial database tetap tidak pernah di-commit.
  - Nama repository di GitHub "AKSARA" (huruf kapital); tidak memengaruhi kode.
Tugas berikutnya: T03 (menunggu PostgreSQL lokal terpasang).
```

### Log 04

```text
Tanggal/waktu: 2026-12-11
Agent/pengembang: OpenCode (oc/deepseek-v4.1-flash-free)
ID tugas: T03
Status: DONE
File berubah: .env.example, server/package.json, server/src/config/env.ts,
  server/src/db/ping.ts, README.md, TASKS.md; .env (lokal, tidak di-commit)
Perintah/verifikasi aktual:
  - Instalasi: unduh postgresql-17.12-4-windows-x64-binaries.zip resmi EDB
    (368,4 MB, SHA256 A8CC32B7B87F849FE02F53A07A08F5F3FEA1941BD607D347F1454E0502806A08),
    ekstrak ke %LOCALAPPDATA%\Programs\PostgreSQL\pgsql, initdb scram-sha-256,
    data di %LOCALAPPDATA%\PostgreSQL\17\data, listen 127.0.0.1:5432.
  - Role/DB: aksara_app (LOGIN, NOSUPERUSER, NOCREATEDB, NOCREATEROLE),
    aksara_migrator (sama + pemilik DB), database aksara_dev & aksara_test
    (template0, UTF8, owner aksara_migrator); REVOKE ALL ON DATABASE FROM PUBLIC,
    GRANT CONNECT ke kedua role, REVOKE CREATE ON SCHEMA public FROM PUBLIC,
    GRANT USAGE ON SCHEMA public TO aksara_app.
  - npm run db:ping --workspace server
  - verifikasi hak akses (script sementara di luar repo): CREATE TABLE sebagai
    aksara_app, CREATE/DROP sebagai aksara_migrator, sisa tabel, atribut role,
    owner database.
  - npm run lint, npm run format:check, npm run typecheck, npm run test,
    npm run verify
  - git check-ignore -v .env; git status --porcelain
Hasil aktual (pass/fail):
  - db:ping: 4/4 OK — dev app aksara_app@aksara_dev, dev migration
    aksara_migrator@aksara_dev, test app aksara_app@aksara_test, test migration
    aksara_migrator@aksara_test. exit 0.
  - Uji hak akses: 10/10 PASS — app role ditolak CREATE TABLE (SQLSTATE 42501)
    pada dev dan test; migrator berhasil CREATE/DROP; 0 tabel tersisa; kedua role
    non-superuser/non-createdb/non-createrole; owner kedua DB aksara_migrator.
  - npm run verify: exit 0 (lint, format, typecheck, test).
  - git: .env ter-ignore (aturan .gitignore baris 10) dan tidak muncul di status.
Bukti: output perintah pada sesi 2026-12-11; README bagian "Database lokal".
Persetujuan manusia: Pemilik proyek memilih pemasangan binaries portable EDB
  (2026-12-11) setelah instalasi via winget gagal karena UAC tidak tersedia.
Kendala/risiko:
  - Instalasi winget gagal (ShellExecute installer failed: 1) dan percobaan
    Start-Process -Verb RunAs dibatalkan UAC; dipakai binaries portable resmi EDB.
    Password superuser dibuat acak dan disimpan di
    %TEMP%\opencode\aksara-pg-super.txt (di luar repo); tidak pernah dicetak.
  - Server PostgreSQL berjalan sebagai proses user, bukan Windows Service, dan
    tidak auto-start saat boot; harus dijalankan manual dengan pg_ctl (didokumentasikan
    di README). Pada sesi agent, server harus dijalankan di luar job shell agar
    tidak ikut berhenti saat perintah selesai.
  - Binaries EDB tidak menyediakan checksum publik pada halaman unduhan; integritas
    diverifikasi dari HTTPS resmi, ukuran file, dan hash lokal yang dicatat di log ini.
  - Bug awal db:ping (kolom current_user/current_database tampil undefined) ditemukan
    oleh pengujian dan diperbaiki dengan alias eksplisit sebelum dinyatakan lulus.
Tugas berikutnya: T04
```

### Log 05 — Verifikasi checklist T04–T12

```text
Tanggal/waktu: 2026-12-12
Agent/pengembang: Hermes Agent
ID tugas: T04–T12
Status: DONE
File berubah: TASKS.md (checkbox T04–T12, ringkasan progres, entri log ini)
Perintah/verifikasi aktual:
  - npm run verify && npm run build
  - Jalankan node server/dist/index.js lalu GET /api/v1/health dengan curl
Hasil aktual:
  - lint, format:check, typecheck server/client lulus.
  - Test server: 7 file, 43/43 lulus; test client: 1 file, 10/10 lulus.
  - Build server dan client lulus; Vite mentransformasi 36 modul.
  - Health check: HTTP 200, {"data":{"status":"ok"}}.
  - T05–T07 dan T09–T12 memiliki bukti rinci di docs/evidence/T05-schema.md,
    T06-schema.md, T07-seed.md, T09-auth.md, T10-rbac.md,
    T11-auth-ui.md, T12-lecturers.md.
  - T08: persetujuan pemilik proyek atas invariant DB sudah diberikan sebelumnya
    (2026-12-12; “Push + setujui T08, lanjut”).
Bukti: docs/evidence/T05-schema.md sampai T12-lecturers.md; output aktual
  verifikasi/build dan health check pada sesi ini.
Persetujuan manusia: T08 — persetujuan terdahulu pemilik proyek sebagaimana
  dicatat di atas. Tidak ada gate manusia tambahan pada T04–T07, T09–T12.
Kendala/risiko:
  - Browser E2E UI belum dilakukan (T28); tes UI T11 memakai fetch mock.
  - Integrasi UI daftar dosen belum dilakukan (T17/T28).
  - Kepemilikan pada endpoint domain aktual diverifikasi pada T22.
Tugas berikutnya: T13
```

### Log 06 — T13

```text
Tanggal/waktu: 2026-12-12
Agent/pengembang: Hermes Agent
ID tugas: T13
Status: DONE
File berubah: server/src/db/transaction.ts (baru),
  server/src/repositories/lecturerAdminRepository.ts (baru),
  server/src/services/lecturerAdminService.ts (baru),
  server/src/controllers/lecturerAdminController.ts (baru),
  server/src/routes/lecturers.ts, server/tests/integration/lecturers.test.ts,
  README.md, docs/evidence/T13-lecturer-management.md, TASKS.md
Perintah/verifikasi aktual:
  - npm test --workspace server -- tests/integration/lecturers.test.ts (RED/GREEN)
  - npx prettier --write pada file implementasi dan test T13
  - npm run verify && npm run build
Hasil aktual:
  - RED: POST, PATCH, dan PUT endpoint admin belum terdaftar; test menerima 404,
    sedangkan acceptance mengharapkan 201/200.
  - Test fokus akhir: 1 file, 10/10 PASS dengan PostgreSQL test nyata.
  - Test server keseluruhan: 7 file, 50/50 PASS; test client: 1 file, 10/10 PASS.
  - Lint, format check, typecheck server/client, build server/client lulus.
  - Skenario meliputi capacity 0–1000, create/update, penambahan/penghapusan
    slot kosong, duplicate code, kapasitas di bawah alokasi, role, dan update paralel.
Bukti: docs/evidence/T13-lecturer-management.md.
Persetujuan manusia: Tidak ada gate review khusus T13.
Kendala/risiko:
  - UI manajemen dosen/kuota belum dibuat (T18).
  - Forced rollback test khusus perubahan slot dijadwalkan pada T27.
Tugas berikutnya: T14
```

### Log 07 — T14

```text
Tanggal/waktu: 2026-12-12
Agent/pengembang: Hermes Agent
ID tugas: T14
Status: DONE
File berubah: server/src/models/application.ts (baru),
  server/src/repositories/applicationRepository.ts (baru),
  server/src/services/applicationService.ts (baru),
  server/src/controllers/applicationController.ts (baru),
  server/src/routes/applications.ts (baru), server/src/routes/index.ts,
  server/tests/integration/applicationSubmit.test.ts (baru), README.md,
  docs/evidence/T14-application-submit.md, TASKS.md
Perintah/verifikasi aktual:
  - npm test --workspace server -- tests/integration/applicationSubmit.test.ts (RED/GREEN)
  - npx prettier --write pada file implementasi dan test T14
  - npm run verify && npm run build
Hasil aktual:
  - RED: route POST /applications belum terdaftar; request valid menerima 404
    (ekspektasi 201) dan skenario validasi tidak mendapat 400.
  - Test fokus akhir: 1 file, 6/6 PASS dengan PostgreSQL test nyata.
  - Test server keseluruhan: 8 file, 56/56 PASS; test client: 1 file, 10/10 PASS.
  - Lint, format check, typecheck server/client, build server/client lulus.
  - Skenario memverifikasi identity dari auth, status PENDING, validasi input,
    lecturer not found, duplikasi aktif, submit saat penuh, serta 401/403.
Bukti: docs/evidence/T14-application-submit.md.
Persetujuan manusia: Tidak ada gate review khusus T14.
Kendala/risiko:
  - Daftar/detail/riwayat Kaprodi dan mahasiswa menyusul pada T15.
  - UI submit menyusul pada T17/T28; race submit ganda paralel pada T26.
Tugas berikutnya: T15
```

### Log 08 — T15

```text
Tanggal/waktu: 2026-12-12
Agent/pengembang: Hermes Agent
ID tugas: T15
Status: DONE
File berubah: server/src/models/application.ts,
  server/src/repositories/applicationRepository.ts,
  server/src/services/applicationService.ts,
  server/src/controllers/applicationController.ts,
  server/src/routes/applications.ts, server/tests/integration/applicationRead.test.ts,
  README.md, docs/evidence/T15-application-read.md, TASKS.md
Perintah/verifikasi aktual:
  - npm test --workspace server -- tests/integration/applicationRead.test.ts (RED/GREEN)
  - npx prettier --write pada file implementasi dan test T15
  - npm run verify && npm run build
Hasil aktual:
  - RED: sebelum route baca ditambahkan, keempat test menerima 404 pada endpoint
    history/list/detail atau role guard yang diharapkan.
  - Test fokus: 1 file, 4/4 PASS dengan PostgreSQL test nyata.
  - Full verify/build: server 9 file/60 test PASS, client 1 file/10 test PASS;
    lint, format, typecheck, build server/client lulus.
  - Status dibaca dari query terpusat; filter status dan pagination; ownership
    mahasiswa lain 404, Kaprodi boleh membaca detail.
Catatan verifikasi:
  - Full verify awal menemukan fixture test yang reset database berulang, sehingga
    timeout dan menghitung satu row tambahan. Fixture dipindahkan ke setup sekali;
    full verify/build dijalankan ulang dan lulus.
Bukti: docs/evidence/T15-application-read.md.
Persetujuan manusia: Tidak ada gate review khusus T15.
Kendala/risiko:
  - Endpoint reject dan perubahan status menyusul pada T16.
  - UI dan regression lintas seluruh FR menyusul pada T17/T22/T28.
Tugas berikutnya: T16
```

### Log 09 — T16

```text
Tanggal/waktu: 2026-12-12
Agent/pengembang: Hermes Agent
ID tugas: T16
Status: DONE
File berubah: server/src/models/application.ts,
  server/src/repositories/applicationRepository.ts,
  server/src/services/applicationService.ts,
  server/src/controllers/applicationController.ts,
  server/src/routes/applications.ts, server/tests/integration/applicationReject.test.ts
  (baru), README.md, docs/evidence/T16-application-reject.md, TASKS.md
Perintah/verifikasi aktual:
  - npm test --workspace server -- tests/integration/applicationReject.test.ts (RED/GREEN)
  - npx prettier --write pada file implementasi dan test T16
  - npm run verify && npm run build
Hasil aktual:
  - RED: sebelum endpoint ditambahkan, empat test API reject menerima 404.
  - Test fokus: 1 file, 4/4 PASS dengan PostgreSQL test nyata.
  - Test server keseluruhan: 10 file, 64/64 PASS; test client: 1 file, 10/10 PASS.
  - Lint, format check, typecheck server/client, build server/client lulus.
  - Penolakan menyimpan reviewer/waktu/alasan, tidak mengubah jumlah alokasi,
    menolak reason invalid, menjaga status terminal, dan mengizinkan submit ulang.
Bukti: docs/evidence/T16-application-reject.md.
Persetujuan manusia: Tidak ada gate review khusus T16.
Kendala/risiko:
  - Forced transaction failure dijadwalkan pada T27; race reject vs approve pada T26.
  - Integrasi UI reject menyusul pada T17/T28.
Tugas berikutnya: T17
```

### Log 10 — T17

```text
Tanggal/waktu: 2026-12-12
Agent/pengembang: Hermes Agent
ID tugas: T17
Status: DONE
File berubah: client/src/pages/StudentDashboard.tsx, client/src/services/api.ts,
  client/src/types/application.ts (baru), client/src/types/lecturer.ts (baru),
  client/tests/student-dashboard.test.tsx, README.md,
  docs/evidence/T17-student-dashboard.md, TASKS.md
Perintah/verifikasi aktual:
  - npm test --workspace client -- --run tests/student-dashboard.test.tsx
  - npm run verify
  - npm run build
  - git diff --check
Hasil aktual:
  - Test fokus: 1 file, 3/3 PASS.
  - npm run verify: lulus; server 10 file/64 test, client 2 file/13 test;
    lint, format check, typecheck seluruh workspace lulus.
  - Build server dan client lulus; Vite mentransformasi 36 modul.
  - Alur diuji: data kuota/riwayat, warning dosen penuh, submit valid,
    validasi client, konflik pengajuan aktif. Tidak ada data hard-coded aplikasi.
Bukti: docs/evidence/T17-student-dashboard.md.
Persetujuan manusia: Tidak ada gate review khusus T17.
Kendala/risiko:
  - UI test memakai fetch mock; integrasi browser/API langsung dijadwalkan pada T28.
  - Review UI Kaprodi/manajemen dosen/kuota adalah T18 dan belum dikerjakan.
Tugas berikutnya: T18 (menunggu konfirmasi pemilik proyek sebelum mulai).
```

### Log 11 — T18

```text
Tanggal/waktu: 2026-12-12
Agent/pengembang: Hermes Agent
ID tugas: T18
Status: DONE
File berubah: client/src/pages/KaprodiDashboard.tsx, client/src/services/api.ts,
  client/tests/kaprodi-dashboard.test.tsx (baru), README.md,
  docs/evidence/T18-kaprodi-dashboard.md, TASKS.md
Perintah/verifikasi aktual:
  - npm test --workspace client -- --run tests/kaprodi-dashboard.test.tsx
  - npm run verify
  - npm run build
  - git diff --check
Hasil aktual:
  - Test fokus: 1 file, 2/2 PASS.
  - npm run verify: lulus; server 10 file/64 test, client 3 file/15 test;
    lint, format check, typecheck seluruh workspace lulus.
  - Build server dan client lulus; Vite mentransformasi 36 modul.
  - UI menampilkan pengajuan pending dan kuota dari API, membuat/mengubah dosen,
    mengubah kapasitas, menangani konflik kapasitas dan memuat ulang data setelah sukses.
Bukti: docs/evidence/T18-kaprodi-dashboard.md.
Persetujuan manusia: Tidak ada gate review khusus T18.
Kendala/risiko:
  - UI tests menggunakan fetch mock; service API terkait memiliki integration coverage
    PostgreSQL pada tugas sebelumnya. Browser E2E menyusul pada T28.
  - Workflow approve/reject belum disambungkan ke UI; cakupan T20.
Tugas berikutnya: T19 (menunggu konfirmasi pemilik proyek sebelum mulai).
```

### Log 12 — T19

```text
Tanggal/waktu: 2026-12-12
Agent/pengembang: Hermes Agent
ID tugas: T19
Status: DONE
File berubah: server/src/models/application.ts,
  server/src/repositories/applicationRepository.ts,
  server/src/services/applicationService.ts,
  server/src/controllers/applicationController.ts,
  server/src/routes/applications.ts,
  server/tests/integration/applicationApprove.test.ts (baru), README.md,
  docs/evidence/T19-application-approve.md, TASKS.md
Perintah/verifikasi aktual:
  - npm test --workspace server -- --run tests/integration/applicationApprove.test.ts
  - npm run verify
  - npm run build
  - git diff --check
Hasil aktual:
  - RED: route belum ada, acceptance tests menerima 404.
  - GREEN fokus: 1 file, 4/4 PASS pada PostgreSQL test nyata.
  - npm run verify: lulus; server 11 file/68 test, client 3 file/15 test;
    lint, format check, typecheck seluruh workspace lulus.
  - Build server dan client lulus; Vite mentransformasi 36 modul.
  - Approve mengunci application lalu lecturer, melakukan query slot kosong
    setelah lock lecturer, menyimpan allocation dan metadata approver/waktu,
    serta tidak menambah kapasitas. QUOTA_FULL, approve ulang dan kuota nol
    tidak menghasilkan allocation parsial.
Bukti: docs/evidence/T19-application-approve.md.
Persetujuan manusia: Tidak ada gate review khusus T19; gate T21 masih wajib.
Kendala/risiko:
  - Race/lock contention T25–T26 dan forced rollback T27 belum diuji.
Tugas berikutnya: T20 (menunggu konfirmasi pemilik proyek sebelum mulai).
```

### Log 13 — T20

```text
Tanggal/waktu: 2026-12-12
Agent/pengembang: Hermes Agent
ID tugas: T20
Status: DONE
File berubah: server/src/models/allocation.ts (baru),
  server/src/repositories/allocationRepository.ts (baru),
  server/src/services/allocationService.ts (baru),
  server/src/controllers/allocationController.ts (baru),
  server/src/routes/allocations.ts (baru), server/src/routes/index.ts,
  server/tests/integration/allocations.test.ts (baru),
  client/src/types/allocation.ts (baru), client/src/types/application.ts,
  client/src/services/api.ts, client/src/pages/KaprodiDashboard.tsx,
  client/src/styles/global.css, client/tests/kaprodi-dashboard.test.tsx,
  client/tests/student-dashboard.test.tsx, README.md,
  docs/evidence/T20-allocation-review-ui.md, TASKS.md
Perintah/verifikasi aktual:
  - npm test --workspace client -- --run tests/kaprodi-dashboard.test.tsx tests/student-dashboard.test.tsx
  - npm test --workspace server -- --run tests/integration/allocations.test.ts
  - npm run verify
  - npm run build
  - git diff --check
Hasil aktual:
  - API allocations fokus: 1 file, 2/2 PASS; UI fokus student/kaprodi: 8/8 PASS.
  - npm run verify: lulus; server 12 file/70 test, client 3 file/18 test;
    lint, format check, typecheck seluruh workspace lulus.
  - Build server/client lulus; Vite mentransformasi 36 modul.
  - UI mengonfirmasi approve/reject, mengirim alasan reject, refetch daftar setelah
    sukses/409; daftar alokasi dan status APPROVED mahasiswa diverifikasi.
  - GET /allocations memerlukan KAPRODI dan menyajikan data alokasi plus pagination.
Bukti: docs/evidence/T20-allocation-review-ui.md.
Persetujuan manusia: T21 adalah HUMAN REVIEW yang belum dilakukan.
Kendala/risiko:
  - UI integration test menggunakan fetch mock; browser E2E menyeluruh T28.
Tugas berikutnya: T21 (menunggu review/persetujuan pemilik proyek).
```

### Log 14 — T21 (HUMAN REVIEW)

```text
Tanggal/waktu: 2026-12-12
Agent/pengembang: Hermes Agent
ID tugas: T21
Status: DONE — HUMAN REVIEW APPROVED
Cakupan/file yang ditinjau: server/src/db/transaction.ts,
  server/src/services/applicationService.ts, server/src/repositories/applicationRepository.ts,
  server/src/repositories/allocationRepository.ts, server/src/routes/applications.ts,
  server/src/routes/allocations.ts, server/src/middleware/errorHandler.ts,
  docs/evidence/T19-application-approve.md, docs/evidence/T20-allocation-review-ui.md
Review findings:
  - Transaction uses one client with BEGIN/COMMIT, rollback on error, finally release.
  - Approval locks application then lecturer; slot query occurs after lecturer lock.
  - SQL values and pagination are parameterized; allocation routes enforce KAPRODI.
  - Stable errors cover full quota, status/uniqueness conflict, slot conflict and timeout;
    generic error handler does not send DB internals.
  - DB constraints enforce slot existence/uniqueness, one allocation per application/student,
    and application identity/decision consistency. Approval never adds capacity.
  - Pool statement_timeout is 10s; no separate lock_timeout. Contention verification remains T26.
  - Concurrency/rollback evidence remains future T25–T27; review approval does not claim those tests.
Persetujuan manusia: Pemilik proyek menyatakan “Ya—saya sudah meninjau dan menyetujui gate T21”.
Bukti: docs/evidence/T21-transaction-security-review.md.
Perintah baru: Tidak ada perubahan kode; verifikasi aktual terakhir T20: npm run verify,
  npm run build, git diff --check semuanya lulus.
Tugas berikutnya: T22 (menunggu konfirmasi pemilik proyek sebelum mulai).
```

### Log 15 — T22

```text
Tanggal/waktu: 2026-12-12
Agent/pengembang: Hermes Agent
ID tugas: T22
Status: DONE — regression evidence reused
Perubahan: TASKS.md, README.md, docs/evidence/T22-api-regression.md.
Tidak ada perubahan source/test pada T22.
Dasar verifikasi aktual:
  - Eksekusi terbaru setelah perubahan source T20: npm run verify.
  - Output aktual: server 12 file/70 test lulus; client 3 file/18 test lulus;
    lint, format check, typecheck seluruh workspace lulus.
  - npm run build juga lulus (server/client; Vite 36 modul).
  - git diff --check lulus.
  - Tidak ada perubahan kode setelah eksekusi tersebut; T21 hanya review dan dokumentasi.
Coverage map FR-01–FR-13 serta jalur 401/403/404/409, ownership, full/zero quota,
terminal/duplicate, metadata keputusan dan status-derived tercatat di bukti.
Bukti: docs/evidence/T22-api-regression.md.
Batas: concurrency/race/rollback T25–T27 dan browser E2E T28 belum dicakup.
Tugas berikutnya: T23 (menunggu konfirmasi pemilik proyek sebelum mulai).
```

### Log 16 — T23

```text
Tanggal/waktu: 2026-12-12
Agent/pengembang: Hermes Agent
ID tugas: T23
Status: DONE
File berubah: server/tests/integration/applications.test.ts,
  docs/evidence/T23-database-constraints.md, README.md, TASKS.md.
Verifikasi aktual:
  - npm test --workspace server -- --run tests/integration/applications.test.ts
    -> 1 file, 11/11 PASS.
  - npm run verify -> lulus; server 12 file/71 test, client 3 file/18 test;
    lint, format check dan typecheck seluruh workspace lulus.
  - npm run build -> server/client lulus; Vite 36 modul.
  - git diff --check -> lulus.
Hasil:
  - PostgreSQL test runtime role menolak six direct SQL constraint violations:
    absent slot, occupied slot, duplicate student allocation, mismatched application,
    REJECTED application allocation, and delete occupied slot.
  - Exact SQLSTATE/constraint names asserted; table-count/status snapshot unchanged
    after every rejected query; all setup fixtures rolled back.
Bukti: docs/evidence/T23-database-constraints.md.
Batas: service-level forced rollback and concurrency remain T25–T27.
Tugas berikutnya: T24 (menunggu konfirmasi pemilik proyek sebelum mulai).
```

### Log 17 — T24

```text
Tanggal/waktu: 2026-12-12
Agent/pengembang: Hermes Agent
ID tugas: T24
Status: DONE
File berubah: server/scripts/concurrency-runner.ts (baru), server/package.json,
  server/tsconfig.json, README.md, docs/evidence/T24-concurrency-runner.md, TASKS.md.
Perintah/verifikasi aktual:
  - NODE_ENV=test npm run test:concurrency --workspace server -- --rounds=2
  - NODE_ENV=development npm run test:concurrency --workspace server (expected refusal)
  - npm run typecheck --workspace server
  - npm run verify
  - npm run build
  - git diff --check
Hasil aktual:
  - Database actual aksara_test; API pool max=10; fixtureCleanupVerified=true.
  - Dua round berhasil: masing-masing 1×200, 2×409 QUOTA_FULL; SQL 5 slot,
    5 allocations, 2 pending, 0 duplicate student groups, 5 distinct slots.
  - NODE_ENV=development ditolak sebelum koneksi DB; safety check lulus.
  - Regression lulus: server 12 file/71 test, client 3 file/18 test;
    lint, format, typecheck, build lulus (36 modul Vite).
Bukti: docs/evidence/T24-concurrency-runner.md.
Batas: smoke dua putaran hanya preflight; acceptance 20 round adalah T25,
lock contention T26 dan forced rollback T27.
Tugas berikutnya: T25 (menunggu konfirmasi pemilik proyek sebelum mulai).
```

### Log 18 — T25

```text
Tanggal/waktu: 2026-12-12
Agent/pengembang: Hermes Agent
ID tugas: T25
Status: DONE
Perubahan: docs/evidence/T25-concurrency-runner-output.txt (raw output),
  docs/evidence/T25-concurrency-results.md, README.md, TASKS.md.
Perintah aktual:
  - NODE_ENV=test npm run test:concurrency --workspace server -- --rounds=20
  - Python validation over saved output: assert 20 rounds, each 1×200 +
    2×409 QUOTA_FULL, expected SQL state and cleanup flag.
Hasil aktual:
  - Database aksara_test; pool max 10; 20/20 rounds passed.
  - Every round: capacity=5, allocated=5, pending=2, duplicate_students=0,
    distinct_slots=5; fixture cleanup verified.
  - Output lengkap response/SQL tiap round disimpan tanpa perubahan di
    docs/evidence/T25-concurrency-runner-output.txt.
Batas: skenario T25 4/5 terpenuhi; race/contention tambahan T26 dan rollback T27
belum dijalankan. Tidak ada perubahan source pada T25.
Bukti: docs/evidence/T25-concurrency-results.md.
Tugas berikutnya: T26 (menunggu konfirmasi pemilik proyek sebelum mulai).
```

### Log 19 — T26

```text
Tanggal/waktu: 2026-12-12
Agent/pengembang: Hermes Agent
ID tugas: T26
Status: DONE
File berubah: server/tests/integration/applicationRaces.test.ts (baru),
  docs/evidence/T26-concurrency-races.md, README.md, TASKS.md.
Verifikasi aktual:
  - npm test --workspace server -- --run tests/integration/applicationRaces.test.ts
    -> 1 file, 6/6 PASS.
  - npm run verify -> lulus; server 13 file/77 test, client 3 file/18 test.
  - npm run build -> lulus; Vite 36 modul.
Hasil:
  - Lock contention diverifikasi dengan koneksi PostgreSQL terpisah: request approve
    tertahan selama lock lecturer masih dipegang dan sukses setelah dilepas.
  - Double approve, approve-vs-reject, duplicate submit, approve-vs-quota reduction,
    dan approve ke lecturer berbeda memberi hasil serial yang sah; tidak ada 5xx,
    kapasitas/slot/student uniqueness tetap benar.
Bukti: docs/evidence/T26-concurrency-races.md.
Batas: forced failure/rollback service-level masih T27.
Tugas berikutnya: T27 (menunggu konfirmasi pemilik proyek sebelum mulai).
```

### Log 20 — T27

```text
Tanggal/waktu: 2026-12-12
Agent/pengembang: OpenCode (oc/deepseek-v4.1-flash-free)
ID tugas: T27
Status: DONE
File berubah: server/tests/integration/atomicRollback.test.ts (baru),
  docs/evidence/T27-atomic-rollback.md (baru), TASKS.md. Tidak ada perubahan
  kode produksi.
Perintah/verifikasi aktual:
  - npm test --workspace server -- --run tests/integration/atomicRollback.test.ts
    -> 1 file, 5/5 PASS.
  - npm run verify -> lulus; server 14 file/82 test, client 3 file/18 test;
    lint, format check, typecheck lulus.
  - npm run build -> lulus; tsc server + Vite client 36 modul.
  - Pemeriksaan pg_trigger/pg_proc pada aksara_test setelah suite -> kosong
    (tidak ada trigger/function t27 tertinggal).
  - grep 'create trigger|raise exception' pada server/src -> tidak ada hasil.
Hasil aktual:
  - Trigger khusus test (dibuat via TEST_DATABASE_URL_MIGRATION, guard
    NODE_ENV=test + nama DB *_test) memaksa kegagalan AFTER INSERT allocations
    untuk pengajuan target, AFTER INSERT lecturer_slots di tengah pertambahan
    (slot 6 dari 3->8), dan AFTER DELETE lecturer_slots di tengah pengurangan
    (slot 5 dari 5->4).
  - Ketiga respons 500 generik INTERNAL_ERROR tanpa detail SQL dan tanpa
    body/data sukses; setelah request state pengajuan (OPEN, 0 alokasi, metadata
    null), kapasitas/max slot/allocated dosen, dan baris slot kembali persis
    seperti sebelum request; tidak ada baris parsial.
  - Kontrol positif: approval berhasil 200 saat trigger gagal di-disable
    (memastikan 500 berasal dari fault injection, bukan endpoint rusak).
  - Test statis memastikan tidak ada create trigger/raise exception pada
    server/src (tidak ada fault injection di endpoint production).
Bukti: docs/evidence/T27-atomic-rollback.md.
Batas: kegagalan disimulasikan di level database pada DB test; bukan crash
  proses/jaringan/disk dan bukan pengganti uji beban T25-T26.
Tugas berikutnya: T28 (menunggu konfirmasi pemilik proyek sebelum mulai).
```

### Log 21 — T28

```text
Tanggal/waktu: 2026-12-12
Agent/pengembang: OpenCode (oc/deepseek-v4.1-flash-free)
ID tugas: T28
Status: DONE
File berubah: playwright.config.ts, e2e/global-setup.ts, e2e/two-roles.spec.ts
  (baru), client/vite.config.ts, client/src/styles/global.css, package.json,
  package-lock.json, .prettierignore, README.md, TASKS.md,
  docs/evidence/T28-e2e-two-roles.md (baru).
Perintah/verifikasi aktual:
  - npm install -D @playwright/test
  - npx playwright install chromium (Chromium 1259, di luar repo)
  - npm run test:e2e -> 5/5 PASS (dijalankan 3x, termasuk setelah format)
  - npm run verify -> lulus; server 14 file/82 test, client 3 file/18 test
  - npm run build -> lulus; server tsc + Vite 36 modul
Hasil aktual:
  - E2E Chromium pada API port 3100 + Vite port 5174 dengan NODE_ENV=test dan
    DATABASE_URL diarahkan ke aksara_test; global setup menjalankan
    db:migrate:test + db:reset:test (seed bersih, reset ditolak untuk non-_test).
  - Skenario lulus: anonim -> login; login mahasiswa + guard peran + responsif
    390px + logout; Kaprodi reject (UI refresh); mahasiswa submit baru (riwayat
    PENDING); Kaprodi approve 200 + slot 5, approve berikutnya 409 alert
    "Kuota dosen sudah penuh." tetap PENDING, reject, logout.
  - Temuan nyata yang diperbaiki: (a) guard peran tidak bisa diuji via reload
    karena sesi memang hanya di memori -> test memakai navigasi SPA popstate;
    (b) overflow horizontal 7px pada 390px akibat minmax(16rem) dan select
    panjang -> CSS diperbaiki (minmax(min(16rem,100%),1fr), min-width:0,
    input width/max-width 100%, overflow-wrap) lalu diuji ulang sampai lulus.
Bukti: docs/evidence/T28-e2e-two-roles.md; test-results/trace tersedia saat
  kegagalan (di-ignore git).
Persetujuan manusia: pemilik proyek menyetujui rencana T28 dan unduhan
  Chromium (2026-12-12).
Batas: hanya Chromium dan dua viewport; alur serial/stateful sehingga suite
  harus dijalankan utuh; test:e2e tidak termasuk npm run verify dan tidak boleh
  paralel dengan npm test (DB test sama); bukan pengganti uji race/rollback API.
Tugas berikutnya: T29 (menunggu konfirmasi pemilik proyek sebelum mulai).
```

### Log 22 — T29

```text
Tanggal/waktu: 2026-12-12
Agent/pengembang: OpenCode (oc/deepseek-v4.1-flash-free)
ID tugas: T29
Status: DONE
File berubah: docs/evidence/T29-quality-audit.md (baru), TASKS.md. Tidak ada
  perubahan kode produksi.
Commit yang diaudit: 1ebffd5 (HEAD == origin/main, working tree bersih).
Perintah/verifikasi aktual:
  - npm run db:ping --workspace server -> 4/4 OK (dev/test, app/migrator).
  - npm run verify -> lulus; lint, format check, typecheck; server 14 file/82
    test, client 3 file/18 test.
  - npm run build -> lulus; server tsc + Vite client 36 modul (exit 0).
  - npm run test:e2e -> 5/5 PASS (Chromium, exit 0); regresi E2E diulang.
  - npm audit --omit=dev -> 0 vulnerabilities; npm audit (dev) -> 0.
  - npm ls --all -> tidak ada UNMET DEPENDENCY/invalid/extraneous; 78 unmet
    optional dependency adalah binary platform lain (normal).
  - Scan secret regex pada 134 file tracked -> 7 match, semuanya placeholder
    .env.example atau password fixture test (aksara_test), bukan secret nyata;
    .env terverifikasi di-ignore dan tidak terlacak.
  - Inventaris lisensi 112 paket produksi -> MIT 101, ISC 7, BSD-3 2, BSD-2 1,
    Apache-2.0 1; tidak ada copyleft kuat/unknown; semua resolved dari
    registry.npmjs.org.
  - Review query: seluruh nilai user memakai parameter $n; interpolasi hanya
    fragmen statis/indeks placeholder.
  - Review error handling: 500 generik tanpa stack/SQL; log server tidak
    memuat password/hash/token; helmet, CORS allowlist, body limit 100kb;
    JWT HS256 + issuer/audience/expiry, role dibaca ulang dari DB; rate limit
    login; RBAC pada semua route terlindungi.
  - Scan statis: tidak ada eval/new Function/innerHTML produksi, tidak ada
    any/ts-ignore, tidak ada TODO/FIXME, console.log hanya startup/CLI.
Hasil aktual:
  - Tidak ada temuan kritis terbuka; dependency audit bersih; tidak ada secret
    nyata pada file tracked; lisensi permisif; query terparameterisasi; tidak
    ada kebocoran detail internal pada respons error.
  - Technical debt/risiko residual dicatat di bukti bagian 8 (sesi memory-only,
    tanpa revocation JWT, rate limit per proses, HTTPS/HSTS tanggung jawab
    deployment, observability minimal, npm audit belum gate CI, E2E terbatas).
Bukti: docs/evidence/T29-quality-audit.md.
Batas: audit tidak menggantikan human review keamanan (T30/T35); npm audit
  bergantung advisory saat eksekusi; pemindaian secret berbasis pola; tidak ada
  pentest/fuzzing/uji beban baru.
Tugas berikutnya: T30 (HUMAN REVIEW — berhenti dan minta persetujuan pemilik
  proyek; agent tidak boleh mencentang gate ini).
```

### Log 23 — T30

```text
Tanggal/waktu: 2026-12-12
Agent/pengembang: OpenCode (oc/deepseek-v4.1-flash-free)
ID tugas: T30 (HUMAN REVIEW)
Status: DONE — disetujui pemilik proyek
File berubah: docs/evidence/T30-hard-problem-review.md,
  docs/evidence/T30-concurrency-output.txt,
  docs/evidence/T30-hard-problem-output.txt,
  docs/evidence/T30-rollback-constraint-output.txt (baru), TASKS.md.
  Tidak ada perubahan kode produksi.
Perintah/verifikasi aktual:
  - Demo nyata terhadap aksara_test (app hasil build, DB di-reset dari seed):
    home -> API approve 2201/2202/2203 -> SQL langsung -> insert paksa slot 6
    dan slot 1 -> cek state akhir.
  - NODE_ENV=test npm run test:concurrency --workspace server -- --rounds=3
    -> 3/3 putaran; tiap putaran 1x200 + 2x409 QUOTA_FULL; SQL capacity=5,
    allocated=5, pending=2, duplicate_students=0, distinct_slots=5;
    fixtureCleanupVerified=true.
  - npm test --workspace server -- --run tests/integration/atomicRollback.test.ts
    tests/integration/applications.test.ts -> 2 file, 16/16 PASS.
  - Database test di-reset kembali ke seed bersih setelah demo.
Hasil aktual:
  - SQL sebelum: capacity=5, allocated=4, pending=3, slot 1-5.
  - Approve 2201 -> 200, allocated=5; approve 2202 dan 2203 -> 409 QUOTA_FULL,
    state tidak berubah (state_unchanged=true).
  - Penolakan alokasi ke-6 terbukti dua lapis: service 409 QUOTA_FULL; DB
    menolak insert slot 6 dengan 23503 allocations_slot_fk (slot tidak ada) dan
    slot 1 terisi dengan 23505 allocations_slot_unique.
  - Rollback T27 5/5 (dalam 16/16) mengembalikan state/metadata/kapasitas;
    constraint langsung T23 menolak 6 kasus invalid dengan SQLSTATE/nama
    constraint yang diharapkan.
Persetujuan manusia: pemilik proyek menyetujui bukti hard problem melalui sesi
  chat pada 2026-12-12 (dicatat di dokumen T30 bagian F). Agent tidak mengklaim
  persetujuan tanpa pernyataan ini.
Bukti: docs/evidence/T30-hard-problem-review.md beserta tiga file output mentah.
Batas: demo memakai DB test dan data seed fiktif; concurrency demo 3 putaran
  (bukti 20 putaran ada di T25); rollback disimulasikan via trigger DB test.
Tugas berikutnya: T31 (menunggu konfirmasi pemilik proyek sebelum mulai).
```

### Log 24 — T31

```text
Tanggal/waktu: 2026-12-12
Agent/pengembang: OpenCode (oc/deepseek-v4.1-flash-free)
ID tugas: T31
Status: DONE
File berubah: README.md, docs/evidence/T31-readme-setup.md (baru), TASKS.md.
  Tidak ada perubahan kode produksi.
Perintah/verifikasi aktual:
  - npm run db:ping --workspace server -> 4/4 OK (dev/test, app/migrator).
  - npm run db:migrate:test --workspace server -> 0 migration baru, 2 sudah
    diterapkan.
  - npm run db:reset:test --workspace server -> seed bersih 8 pengguna,
    3 dosen, 8 slot, 7 pengajuan, 4 alokasi.
  - npm run verify -> lulus; lint, format, typecheck; server 14 file/82 test,
    client 3 file/18 test (exit 0).
  - npm run test:e2e -> 5/5 PASS (Chromium, exit 0).
  - NODE_ENV=test npm run test:concurrency --workspace server -- --rounds=1
    -> lulus; database aksara_test, fixtureCleanupVerified=true, 200 + 2x409,
    capacity=5 allocated=5 pending=2 duplicate_students=0 distinct_slots=5.
  - Pemeriksaan tautan lokal README -> semua resolve; code fence 24 (genap).
Hasil aktual:
  - README diperbarui: status 30/36, koreksi ESLint 10.16, bagian baru
    "Setup dari nol" (dependency -> .env -> PostgreSQL -> role/database ->
    ping/migrate/seed -> run), tabel 11 variabel .env (tanpa nilai nyata),
    bagian "Pengujian" (race/rollback/constraint + concurrency 1/20 putaran),
    daftar kode error aktual, struktur repository sinkron, dan bagian keamanan/
    keterbatasan ditulis ulang (sesi memory-only, tanpa revocation, rate limit
    per proses, HTTPS/HSTS deployment, observability, E2E terbatas, audit
    manual, PostgreSQL bukan service).
  - Semua perintah yang didokumentasikan dieksekusi ulang dan lulus.
Bukti: docs/evidence/T31-readme-setup.md.
Batas: tidak ada mesin kedua yang benar-benar bersih; verifikasi dilakukan
  dengan mengeksekusi seluruh urutan perintah pada lingkungan pengembangan ini
  dan memakai SQL role/database dari log T03 (10/10 pemeriksaan hak akses).
Tugas berikutnya: T32 (menunggu konfirmasi pemilik proyek sebelum mulai).
```

### Log 25 — T32

```text
Tanggal/waktu: 2026-12-12
Agent/pengembang: OpenCode (oc/deepseek-v4.1-flash-free)
ID tugas: T32
Status: DONE
File berubah: docs/TRACEABILITY.md, docs/evidence/T32-traceability.md (baru),
  README.md (tautan dokumen), TASKS.md. Tidak ada perubahan kode produksi.
Perintah/verifikasi aktual:
  - Skrip checker path (di luar repo) memindai seluruh path konkret yang
    dirujuk dokumen -> 25/25 resolve setelah 16 path relatif diperbaiki.
  - Hitung test per file -> sesuai klaim: auth 10, applicationSubmit 6,
    applicationRead 4, applicationReject 4, applicationApprove 4,
    applicationRaces 6, applications 11, atomicRollback 5, allocations 2,
    lecturers 10, rbac 4, schema 8, seed 5, ownership 3 (79 integration +
    3 unit = 82 server); client 18; E2E 5.
  - Nama constraint dicocokkan dengan migration 0001-0002: allocations_slot_fk,
    allocations_slot_unique, allocations_student_id_unique,
    allocations_application_id_unique, allocations_application_consistency_fk,
    applications_rejection_metadata_check, applications_one_open_per_student.
  - Code fence Markdown: TRACEABILITY 4 (genap), README 24 (genap); tautan
    lokal README resolve; npm run format:check lulus.
Hasil aktual:
  - Dokumen traceability berisi ringkasan arsitektur/ERD, FR-01-13, NFR-01-09,
    BR-01-11, catatan hard problem (20/3 putaran, race, rollback, penolakan
    alokasi ke-6, persetujuan manusia), indeks seluruh docs/evidence, hasil
    verifikasi terakhir, dan batas traceability.
  - Tidak ada secret/password/connection string di dokumen baru.
Bukti: docs/TRACEABILITY.md, docs/evidence/T32-traceability.md.
Batas: peta menunjukkan lokasi implementasi/bukti, bukan klaim coverage 100%;
  sebagian bukti manual dan terikat tanggal eksekusi; tidak memakai mesin kedua.
Tugas berikutnya: T33 (menunggu konfirmasi pemilik proyek sebelum mulai).
```

### Log 26 — T33

```text
Tanggal/waktu: 2026-12-12
Agent/pengembang: OpenCode (oc/deepseek-v4.1-flash-free)
ID tugas: T33
Status: DONE
File berubah: server/scripts/extreme-demo.ts (baru), server/package.json
  (script demo:extreme), docs/evidence/T33-extreme-demo.md (baru),
  docs/evidence/T33-extreme-demo-output.txt (baru),
  docs/evidence/T33-rollback-output.txt (baru), README.md,
  docs/TRACEABILITY.md, TASKS.md. Tidak ada perubahan logika produksi.
Perintah/verifikasi aktual:
  - npm run db:reset:test --workspace server -> seed 8 pengguna, 3 dosen,
    8 slot, 7 pengajuan, 4 alokasi.
  - NODE_ENV=test npm run demo:extreme --workspace server -> exit 0.
    Seed DSN-A: capacity=5 allocated=4 pending=3.
    Tiga approve paralel (barrier): 2201 -> 200; 2202 -> 409 QUOTA_FULL;
    2203 -> 409 QUOTA_FULL.
    SQL setelah: capacity=5 allocated=5 pending=2 distinct_slots=5
    duplicate_students=0; alokasi slot 1-5.
    Insert slot 6 -> 23503 allocations_slot_fk; insert slot 1 ->
    23505 allocations_slot_unique; keduanya rollback dan state tetap
    (stateUnchanged=true).
  - npm test --workspace server -- --run tests/integration/atomicRollback.test.ts
    -> 1 file, 5/5 PASS (rollback paksa).
  - npm run typecheck --workspace server -> lulus.
  - npm run verify -> lulus; lint, format check, typecheck; server 82/82,
    client 18/18.
  - npm run db:reset:test --workspace server setelah demo -> seed bersih.
Hasil aktual:
  - Skrip demo ekstrem baru dapat dijalankan ulang, memakai seed fiktif dan
    hanya database *_test (guard NODE_ENV + nama database + pool yang sama).
  - Skrip melakukan assertion; jika respons/SQL/constraint tidak sesuai,
    proses gagal dengan exit code 1.
  - README menambahkan perintah demo:extreme, ringkasan skenario, dan struktur
    scripts; TRACEABILITY menambahkan bukti T33 pada catatan hard problem,
    indeks evidence, dan verifikasi terakhir.
Bukti: docs/evidence/T33-extreme-demo.md beserta dua file output mentah.
Batas: demo memakai DB test dan seed fiktif; rollback disimulasikan lewat
  trigger khusus DB test (T27); hasil terikat PostgreSQL lokal ini.
Tugas berikutnya: T34 (menunggu konfirmasi pemilik proyek sebelum mulai).
```

### Log 27 — T34

```text
Tanggal/waktu: 2026-12-13
Agent/pengembang: OpenCode (oc/deepseek-v4.1-flash-free)
ID tugas: T34
Status: DONE
File berubah: docs/evidence/T34-final-regression.md (baru),
  docs/evidence/T34-e2e-output.txt (baru),
  docs/evidence/T34-concurrency-output.txt (baru),
  docs/evidence/T34-demo-output.txt (baru), README.md,
  docs/TRACEABILITY.md, TASKS.md. Tidak ada perubahan kode produksi.
Perintah/verifikasi aktual:
  - npm run db:ping --workspace server -> 4/4 OK.
  - npm run verify -> lulus; lint, format check, typecheck; server 14 file/
    82 test, client 3 file/18 test.
  - npm run build -> lulus; server tsc + Vite 36 modul.
  - npm run test:e2e -> 5/5 PASS (Chromium, exit 0).
  - NODE_ENV=test npm run test:concurrency --workspace server -- --rounds=20
    -> 20/20 putaran; tiap putaran 1x200 + 2x409 QUOTA_FULL; capacity=5
    allocated=5 pending=2 duplicate_students=0 distinct_slots=5;
    fixtureCleanupVerified=true.
  - NODE_ENV=test npm run demo:extreme --workspace server -> exit 0; seed
    4/5 + 3 approve paralel; penolakan 23503 allocations_slot_fk dan
    23505 allocations_slot_unique; stateUnchanged=true.
  - npm run db:migrate:test -> 0 migration baru, 2 sudah diterapkan.
  - npm run db:reset:test -> seed bersih 8 pengguna, 3 dosen, 8 slot,
    7 pengajuan, 4 alokasi.
  - npm audit --omit=dev dan npm audit -> 0 vulnerabilities keduanya.
  - npm ls --all -> tidak ada UNMET DEPENDENCY/invalid/extraneous.
  - Empat dokumen root ada; package-lock.json dan 2 migration terlacak;
    .env tidak terlacak; git diff --check bersih.
  - Scan secret 149 file (tracked + untracked) -> 5 hit, semuanya placeholder
    GANTI_PASSWORD di .env.example dan kutipannya di T29; bukan secret nyata.
  - Path konkret TRACEABILITY -> 26/26 resolve; seluruh 38 file evidence
    terdaftar; code fence genap; format check lulus.
Hasil aktual:
  - Seluruh regresi akhir lulus tanpa kegagalan; dependency audit bersih;
    higiene repository dan dokumentasi lengkap.
  - README/TRACEABILITY diperbarui ke status 34/36 dan hasil regresi T34.
Bukti: docs/evidence/T34-final-regression.md beserta tiga output mentah.
Batas: dijalankan pada lingkungan pengembangan ini (bukan mesin kedua yang
  bersih); E2E hanya Chromium dan serial; audit terikat tanggal eksekusi;
  scan secret berbasis pola.
Tugas berikutnya: T35 (HUMAN REVIEW — berhenti dan minta review pemilik
  proyek; agent tidak boleh mencentang gate ini).
```

### Log 28 — T35

```text
Tanggal/waktu: 2026-12-13
Agent/pengembang: OpenCode (oc/deepseek-v4.1-flash-free)
ID tugas: T35 (HUMAN REVIEW)
Status: DONE — disetujui pemilik proyek
File berubah: docs/evidence/T35-presentation-review.md (baru), TASKS.md.
  Tidak ada perubahan kode produksi.
Materi review yang disajikan:
  - Arsitektur 3-tier dan pemisahan controller/service/repository.
  - Model data dan invariant (kapasitas = jumlah slot; FK/unique/partial
    index; FK konsistensi + CHECK OPEN).
  - Mekanisme 30%: lock pengajuan -> lock dosen -> cari slot setelah lock ->
    insert alokasi dalam satu transaksi; 409 QUOTA_FULL.
  - Bukti demo ekstrem T33/T34: seed 4/5 + 3 approve paralel -> 1x200 +
    2x409; SQL akhir 5/5; penolakan 23503 allocations_slot_fk dan
    23505 allocations_slot_unique; stateUnchanged=true.
  - Regresi T34: verify 82/82 server + 18/18 client, build, E2E 5/5,
    concurrency 20/20, audit 0 vulnerability.
  - Keterbatasan: sesi memory-only, tanpa revocation token, rate limit per
    proses, HTTPS/HSTS deployment, observability minimal, E2E Chromium/serial,
    audit manual, PostgreSQL portable, akun demo fiktif, tanpa mesin kedua.
Hasil aktual:
  - Pemilik proyek menyatakan "Setujui T35" pada 2026-12-13 setelah meninjau
    materi di atas; tidak ada perbaikan wajib yang diminta.
Persetujuan manusia: dicatat di docs/evidence/T35-presentation-review.md
  bagian 3 (pernyataan eksplisit pemilik proyek).
Bukti: docs/evidence/T35-presentation-review.md.
Batas: persetujuan berdasarkan bukti repository; bukan jaminan bebas bug pada
  lingkungan lain dan tidak menggantikan handoff final T36.
Tugas berikutnya: T36 (handoff final — menunggu konfirmasi pemilik proyek).
```

### Log 29 — T36

```text
Tanggal/waktu: 2026-12-13
Agent/pengembang: OpenCode (oc/deepseek-v4.1-flash-free)
ID tugas: T36
Status: DONE
File berubah: docs/HANDOFF.md (baru), docs/evidence/T36-handoff.md (baru),
  README.md, docs/TRACEABILITY.md, TASKS.md. Tidak ada perubahan kode produksi.
Perintah/verifikasi aktual:
  - npm run db:ping --workspace server -> 4/4 OK.
  - npm run verify -> lulus; lint, format check, typecheck; server 14 file/
    82 test, client 3 file/18 test.
  - npm run db:reset:test --workspace server -> seed bersih 8 pengguna,
    3 dosen, 8 slot, 7 pengajuan, 4 alokasi.
  - git status -> bersih setelah commit T35; hanya dokumen T36 sebelum commit.
  - Hasil build, E2E 5/5, concurrency 20/20, demo ekstrem, dan audit
    0 vulnerability dikutip dari T34 (commit yang sama; T35/T36 hanya
    menambah dokumen) dan dinyatakan eksplisit di HANDOFF.md.
Hasil aktual:
  - docs/HANDOFF.md memuat status 36/36, ringkasan fitur, cara menjalankan,
    langkah demo hard problem, matriks tes akhir beserta tanggal/bukti,
    struktur repo, keamanan, 11 keterbatasan, dan checklist serah terima.
  - Progres dihitung ulang: 36/36 checkbox; seluruh file evidence (40)
    terdaftar di TRACEABILITY; path konkret resolve; tautan README resolve.
  - Tidak ada secret nyata; akun demo yang tercantum fiktif dan sudah publik.
Bukti: docs/evidence/T36-handoff.md.
Batas: status 100% berarti seluruh task/gate selesai, bukan jaminan bebas bug;
  keterbatasan tetap berlaku; push final menunggu izin pemilik proyek.
Tugas berikutnya: tidak ada — repository siap diserahkan setelah commit final.
```

## 6. Catatan khusus untuk agent baru

Tidak perlu mengetahui percakapan dari agent sebelumnya. Empat dokumen ini dan log repository adalah konteks bersama. Jangan mengulang pekerjaan yang sudah terverifikasi tanpa alasan. Jika file/bukti yang disebutkan tidak ditemukan, laporkan dan verifikasi ulang sebelum melanjutkan. Setelah semua checkbox benar-benar selesai, tetap tampilkan bukti tes dan keterbatasan proyek; persentase 100% bukan pengganti bukti integritas sistem.
