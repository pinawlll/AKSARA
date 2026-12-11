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

**Progres implementasi & validasi (termasuk gate):** 12/36 tugas (33%).
**Tugas berikutnya:** T13.
**Writer aktif:** Hermes Agent.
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
- [ ] **T13 — Service/API pembuatan dan perubahan dosen/kuota.** Dep: T12. Buat helper transaksi, tambah/edit dosen, set capacity dengan lock lecturer; tambah/hapus slot kosong atomik. Selesai jika tambah/kurang, batas 0–1000, kode dosen duplikat, dan penurunan di bawah terpakai teruji.
- [ ] **T14 — API submit pengajuan.** Dep: T10,T12. Validasi judul/ringkasan/dosen, identity dari auth, insert OPEN, mapping unique active. Selesai jika submit PENDING, input salah, dosen tidak ada, duplikasi dan kondisi dosen penuh teruji.
- [ ] **T15 — API riwayat dan review pengajuan.** Dep: T14. Implementasikan query status terpusat, riwayat sendiri, daftar/detail Kaprodi, filter dan pagination. Selesai jika status turunan, akses milik sendiri dan pembatasan role teruji.
- [ ] **T16 — API reject.** Dep: T15. Lock application, validasi PENDING, alasan dan metadata, commit; tidak memakai slot. Selesai jika penolakan, pengajuan ulang, alasan invalid dan status terminal teruji.
- [ ] **T17 — Dashboard, daftar dosen dan form mahasiswa.** Dep: T11,T12,T14–T16. Integrasi API, validasi form, warning penuh, riwayat dan status. Selesai jika alur submit dan reject terlihat benar tanpa data hard-coded.
- [ ] **T18 — Dashboard Kaprodi dan manajemen dosen/kuota.** Dep: T11–T13,T15. Buat ringkasan, list, form tambah/edit, perubahan kapasitas dan error konflik. Selesai jika UI menggunakan API nyata dan refresh setelah perubahan.

### Fase 5 — The 30% Hard Problem (transaksi alokasi)

- [ ] **T19 — Implementasi approve atomik.** Dep: T08,T13,T15–T16. Lock application lalu lecturer, query slot terbaru setelah lock, insert allocation dengan metadata, commit/rollback. Selesai jika normal approve, penuh, kuota nol dan approve ulang teruji; tanpa penambahan slot pada approve.
- [ ] **T20 — API daftar alokasi dan integrasi UI review.** Dep: T17–T19. Kaprodi melihat daftar alokasi, approve/reject dengan konfirmasi, 409 dan refetch; mahasiswa melihat APPROVED. Selesai jika alur lengkap dua peran teruji.
- [ ] **T21 — Review transaksi dan keamanan (HUMAN REVIEW).** Dep: T09–T10,T13,T16,T19–T20. Tunjukkan transaction boundary, lock order, SQL parameterization, role, error mapping, timeout, no token leak dan invariant. Selesai jika pemilik proyek menyetujui implementasi atau perbaikan telah diverifikasi.

### Fase 6 — Verifikasi dan pengujian ekstrem

- [ ] **T22 — Integration/API regression.** Dep: T21. Uji seluruh FR, termasuk role, ownership, input, 401/403/404/409, kondisi nol, terminal, duplicate dan status konsisten. Selesai jika suite lulus dan hasil dicatat.
- [ ] **T23 — Tes langsung constraint database.** Dep: T21. Coba insert slot tidak ada, slot ganda, student ganda, mismatch application, REJECTED, hapus slot terisi. Selesai jika semua ditolak DB dan state awal tetap benar. Gunakan DB test.
- [ ] **T24 — Siapkan concurrency runner dan fixture repeatable.** Dep: T07,T19,T22. Buat barrier, request API sah, pool >=3, fixture terisolasi, verifikasi output HTTP dan SQL. Selesai jika runner dapat dijalankan ulang dan tidak menjalankan reset terhadap DB non-test.
- [ ] **T25 — Uji utama 4/5 + 3 request simultan.** Dep: T24. Submit tiga PENDING paralel, lalu approve paralel; ulang minimal 20 putaran. Selesai jika setiap putaran tepat 1×200, 2×409 QUOTA_FULL, akhir 5/5, 2 PENDING dan tidak ada alokasi duplikat; simpan output aktual tiap putaran.
- [ ] **T26 — Uji race tambahan dan lock contention.** Dep: T24–T25. Tahan lock per dosen pada koneksi terpisah untuk memastikan contention; uji double approve, approve vs reject, submit ganda, approve vs quota update, dosen berbeda. Selesai jika hasil sesuai urutan serial yang sah, kapasitas tidak dilanggar dan konflik tidak menghasilkan 500 tak terduga.
- [ ] **T27 — Uji rollback atomik.** Dep: T23,T25–T26. Paksa kegagalan setelah insert alokasi sebelum commit pada integration test; paksa kegagalan tengah perubahan slot. Selesai jika state/metadata/kapasitas kembali utuh, tidak ada sukses palsu dan tidak ada fault injection pada endpoint production.
- [ ] **T28 — E2E dua peran.** Dep: T20,T22,T25–T27. Jalankan browser test login, pengajuan, review, approve/reject, konflik penuh, logout, route guard dan responsivitas. Selesai jika semua skenario UI yang diwajibkan lulus atau blocker diselesaikan.
- [ ] **T29 — Audit kualitas, keamanan dan technical debt.** Dep: T21–T28. Jalankan lint, typecheck, unit/integration, build, dependency audit dan scan statis tersedia; review secret, lisensi, error handling dan query. Selesai jika tidak ada temuan kritis terbuka, hasil/keterbatasan tercatat dan regresi lulus.
- [ ] **T30 — Review bukti hard problem (HUMAN REVIEW).** Dep: T23–T29. Tunjukkan output concurrency, SQL sebelum/sesudah, rollback, constraint dan explain mengapa DB menolak alokasi keenam. Selesai jika pemilik proyek menyetujui bukti nyata; agent tidak boleh mengklaim lulus atas nama manusia.

### Fase 7 — Integrasi akhir dan persiapan presentasi

- [ ] **T31 — Rapikan README dan instruksi setup/test.** Dep: T29–T30. Dokumentasikan prasyarat, env, instalasi, migration/seed, akun demo fiktif, run, test, concurrency runner dan keterbatasan. Selesai jika setup ulang dapat diikuti pada environment bersih atau keterbatasan verifikasi diselesaikan.
- [ ] **T32 — Dokumentasi bukti dan traceability.** Dep: T30–T31. Simpan bukti tes, FR/NFR mapping, ringkasan arsitektur/ERD dan catatan 30% Hard Problem. Selesai jika klaim dapat ditelusuri ke output nyata; tidak ada secret.
- [ ] **T33 — Siapkan skenario demo ekstrem.** Dep: T32. Siapkan fixture 4/5, tiga mahasiswa dan runner, demonstrasikan 1 sukses/2 gagal, SQL akhir, rollback dan alasan constraint. Selesai jika dry run berhasil; bukan hanya happy path.
- [ ] **T34 — Final regression dan repository hygiene.** Dep: T31–T33. Jalankan seluruh suite dan build akhir, cek git diff/status, empat Markdown di root, lockfile, migration, seed, README dan evidence. Selesai jika deliverables lengkap dan tidak ada regresi.
- [ ] **T35 — Review kesiapan presentasi dan rilis (HUMAN REVIEW).** Dep: T34. Pemilik proyek memeriksa demo, memahami arsitektur dan mekanisme 30% serta menyetujui kesiapan. Selesai jika persetujuan nyata tercatat; perbaikan wajib ditangani sebelum gate dicentang.
- [ ] **T36 — Handoff final.** Dep: T35. Catat status akhir seluruh tes, file, keterbatasan, cara menjalankan dan langkah demo. Selesai jika repository siap diserahkan, progress dihitung ulang dan tidak ada klaim pekerjaan yang belum dilakukan. Push/publikasi hanya jika pemilik proyek mengizinkan.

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

### Log 05

```text
Tanggal/waktu: 2026-12-11
Agent/pengembang: OpenCode (oc/deepseek-v4.1-flash-free)
ID tugas: T04
Status: DONE
File berubah: server/src/{app.ts,index.ts,errors/ApiError.ts,middleware/errorHandler.ts,
  routes/index.ts,routes/health.ts,controllers/healthController.ts,
  services/healthService.ts,repositories/README.md,config/env.ts}, server tsconfig.build.json,
  client/{index.html,vite.config.ts}, client/src/{main.tsx,App.tsx,config/branding.ts,
  styles/global.css}, client/tsconfig.json, .env.example, package.json,
  package-lock.json, README.md, TASKS.md; hapus client/src/main.ts (placeholder T02)
Perintah/verifikasi aktual:
  - npm install -D concurrently (root)
  - npm run typecheck / lint / format:check (setelah prettier --write pada 2 file)
  - npm run build  (tsc -p tsconfig.build.json; tsc --noEmit && vite build)
  - node dist/index.js + curl /api/v1/health, /api/v1/tidak-ada, curl -I (header)
  - npm run dev (concurrently) + curl http://localhost:5173/ dan
    http://localhost:5173/api/v1/health
  - npm run verify; git status --porcelain
Hasil aktual (pass/fail):
  - GET /api/v1/health -> 200 {"data":{"status":"ok"}}
  - GET /api/v1/tidak-ada -> 404 {"error":{"code":"NOT_FOUND",
    "message":"Endpoint tidak ditemukan."}}
  - Header: X-Content-Type-Options: nosniff; tidak ada X-Powered-By (helmet,
    app.disable('x-powered-by')).
  - Vite dev: GET http://localhost:5173/ -> 200; proxy /api/v1/health -> 200
    {"data":{"status":"ok"}} (origin konsisten, tanpa CORS browser).
  - Build: server dist/ dan client dist/ terbentuk; 17 modul client,
    index-*.js 219,69 kB (gzip 68,80 kB).
  - npm run verify: exit 0; npm run build: exit 0.
Bukti: output perintah pada sesi 2026-12-11; README bagian "Menjalankan aplikasi".
Persetujuan manusia: Rencana T04 dan penambahan dependency dev `concurrently`
  disetujui pemilik proyek 2026-12-11.
Kendala/risiko:
  - Vite dev server hanya merespons pada host `localhost`; `http://127.0.0.1:5173`
    memberi HTTP 000 pada uji ini. README mengarahkan memakai http://localhost:5173.
  - Percobaan pertama Start-Process gagal karena stdout/stderr diarahkan ke file yang
    sama (batasan PowerShell, bukan bug aplikasi); diulang dengan file terpisah.
  - Halaman React masih placeholder; login/dashboard tidak diklaim selesai (T11/T17).
  - Folder repositories baru berisi dokumentasi; implementasi query dimulai T05/T12.
Tugas berikutnya: T05
```

### Log 06

```text
Tanggal/waktu: 2026-12-12
Agent/pengembang: OpenCode (oc/deepseek-v4.1-flash-free)
ID tugas: T05
Status: DONE
File berubah: server/migrations/0001_users_lecturers_slots.sql (baru),
  server/src/db/migrate.ts (baru), server/src/db/migrate-cli.ts (baru),
  server/tests/integration/schema.test.ts (baru), server/package.json,
  server/tsconfig.json, docs/evidence/T05-schema.md (baru), README.md, TASKS.md
Perintah/verifikasi aktual:
  - pg_ctl start (PostgreSQL 17.12 lokal) lalu npm run db:ping --workspace server
  - psql: hitung tabel non-sistem pada aksara_test -> 0 (kosong)
  - npm run db:migrate:test --workspace server
  - npm run db:migrate:test --workspace server (ulang, uji idempotensi)
  - npm run db:migrate --workspace server (database development)
  - psql: select nama/tipe constraint pada users, lecturers, lecturer_slots
  - npm run typecheck --workspace server; npm test --workspace server
  - npx prettier --write (3 file baru + package.json/tsconfig)
  - npm run verify
Hasil aktual (pass/fail):
  - Sebelum migration: 0 tabel domain pada aksara_test.
  - Migration pertama: APPLIED 0001_users_lecturers_slots.sql (test dan dev).
  - Migration ulang: SKIP 0001 (idempotent), checksum terverifikasi.
  - Constraint terbentuk: 13 baris (2 PK, 1 FK, 3 UNIQUE, 7 CHECK) pada tiga tabel.
  - Test integrasi: 8/8 PASS. Role runtime aksara_app: DML diterima; INSERT role
    LECTURER -> 23514, identifier ganda -> 23505, kode dosen ganda -> 23505,
    slot tanpa dosen -> 23503, slot_no 0/-1 -> 23514, slot ganda -> 23505,
    CREATE TABLE -> 42501 (tanpa DDL). Semua tulisan di-rollback.
  - npm run verify: exit 0 (lint, format, typecheck server+client, test 8 passed).
Bukti: docs/evidence/T05-schema.md (output aktual perintah dan tabel constraint).
Persetujuan manusia: Tidak ada gate review pada T05; tidak diperlukan.
Kendala/risiko:
  - Test integrasi membutuhkan PostgreSQL lokal berjalan; jika server DB mati,
    `npm test`/`npm run verify` gagal pada tahap test (bukan skip diam-diam).
  - Migration runner memakai advisory lock dan checksum, tetapi belum ada rollback
    otomatis (down migration); perbaikan schema dilakukan lewat migration baru.
  - Grant DML dieksekusi hanya bila role aksara_app ada; environment lain perlu
    menyesuaikan sendiri.
Tugas berikutnya: T06
```

### Log 07

```text
Tanggal/waktu: 2026-12-12
Agent/pengembang: OpenCode (oc/deepseek-v4.1-flash-free)
ID tugas: T06
Status: DONE
File berubah: server/migrations/0002_applications_allocations.sql (baru),
  server/tests/helpers/testDatabase.ts (baru),
  server/tests/integration/applications.test.ts (baru),
  server/tests/integration/schema.test.ts (refactor ke helper + daftar tabel),
  docs/evidence/T06-schema.md (baru), README.md, TASKS.md
Perintah/verifikasi aktual:
  - npm run db:migrate --workspace server (development)
  - npm run db:migrate:test --workspace server (ulang; idempotensi)
  - psql: daftar constraint applications/allocations dan pg_indexes
  - npm test --workspace server
  - npx prettier --write tests/*.ts (SQL tidak diparse Prettier; dilewati)
  - npm run verify
Hasil aktual (pass/fail):
  - Migration 0002 APPLIED di dev dan test; migration 0001 tetap SKIP.
  - 21 constraint pada applications/allocations: 2 PK, 7 FK, 5 UNIQUE, 7 CHECK.
  - Index termasuk applications_one_open_per_student (partial UNIQUE student_id
    WHERE decision='OPEN'), unique application_id/student_id/(lecturer_id,slot_no),
    dan index lecturer/decision serta created_at.
  - Test integrasi: 2 file, 18/18 PASS. Ditolak DB: OPEN kedua (23505),
    judul/ringkasan terlalu pendek (23514), metadata penolakan tidak lengkap
    (23514), alokasi pada REJECTED / mahasiswa-dosen mismatch (23503),
    slot tidak ada (23503), slot ganda (23505), alokasi ganda per pengajuan
    (23505), hapus slot/pengajuan terisi (23503), ubah decision setelah
    alokasi (23503). Alokasi sah -> status turunan APPROVED, kapasitas 5,
    terpakai 1. Semua data di-rollback.
  - npm run verify: exit 0.
Bukti: docs/evidence/T06-schema.md.
Persetujuan manusia: T06 bukan gate review; persetujuan desain invariant
  dijadwalkan pada T08 (HUMAN REVIEW) setelah seed T07.
Kendala/risiko:
  - Test integrasi membutuhkan PostgreSQL lokal berjalan.
  - Status APPROVED bergantung pada baris alokasi; belum ada service yang
    menegakkan urutan lock (T19) sehingga invariant ini baru diuji di level DB.
  - Migration SQL tidak diformat Prettier (tidak ada parser SQL); dibaca manual.
Tugas berikutnya: T07
```

### Log 08

```text
Tanggal/waktu: 2026-12-12
Agent/pengembang: OpenCode (oc/deepseek-v4.1-flash-free)
ID tugas: T07
Status: DONE
File berubah: server/src/db/seed.ts (baru), server/src/db/seed-cli.ts (baru),
  server/vitest.config.ts (baru), server/tests/integration/seed.test.ts (baru),
  server/tests/integration/schema.test.ts (nilai unik UUID agar tidak bentrok seed),
  server/package.json, server/tsconfig.json, docs/evidence/T07-seed.md (baru),
  README.md, TASKS.md
Perintah/verifikasi aktual:
  - npm run db:seed --workspace server (development)
  - psql (role aksara_app): kapasitas/terpakai/pending per dosen; hitung role
  - npm run db:reset:test --workspace server
  - npm test --workspace server
  - npx vitest run --reporter=verbose (diagnosis kegagalan pertama)
  - npm run verify
Hasil aktual (pass/fail):
  - Seed dev: 8 pengguna (1 KAPRODI + 7 STUDENT), 3 dosen, 8 slot,
    7 pengajuan, 4 alokasi.
  - Query: DSN-A 5/4 (sisa 1, 3 PENDING), DSN-B 3/0, DSN-C 0/0.
  - Password demo di-hash bcrypt cost 12; test bcrypt.compare lulus dan hash
    terbukti bukan teks biasa.
  - Reset test berhasil; reset pada aksara_dev ditolak sebelum transaksi.
  - Kegagalan awal ditemukan: schema.test memakai kode/identifier tetap yang
    bentrok dengan seed yang sudah ter-commit. Diperbaiki dengan UUID acak;
    test dijalankan ulang.
  - Test integrasi akhir: 3 file, 23/23 PASS.
  - npm run verify: exit 0.
Bukti: docs/evidence/T07-seed.md.
Persetujuan manusia: T07 bukan gate review. T08 (HUMAN REVIEW) adalah gate
  berikutnya dan belum diminta/disetujui.
Kendala/risiko:
  - Vitest dijalankan berurutan (fileParallelism: false) karena satu DB test
    dipakai bersama; paralel akan membuat reset/TRUNCATE saling bertabrakan.
  - Seed mode tanpa reset menghapus baris demo berdasarkan ID tetap; jika baris
    demo sudah diubah pengguna (mis. alokasi buatan sendiri), FK dapat menolak
    penghapusan dan seed gagal - disengaja agar data tidak hilang diam-diam.
  - Akun demo memakai password terdokumentasi; hanya untuk lokal/demo.
Tugas berikutnya: T08 (HUMAN REVIEW)
```

### Log 09

```text
Tanggal/waktu: 2026-12-12
Agent/pengembang: OpenCode (oc/deepseek-v4.1-flash-free)
ID tugas: T08 (HUMAN REVIEW)
Status: DONE
File berubah: TASKS.md (checkbox T08, ringkasan progres, entri log ini)
Perintah/verifikasi aktual:
  - git status -sb -> main...origin/main [ahead 3]
  - git push origin main -> c5e3694..f476903 (T05-T07)
  - Menunjukkan ERD, migration 0001/0002, FK/UNIQUE/CHECK, partial unique index,
    dan argumen kapasitas = jumlah slot di sesi OpenCode
Hasil aktual:
  - Pemilik proyek menyetujui desain dan bukti invariant DB (jawaban gate:
    "Push + setujui T08, lanjut").
  - GitHub kini sinkron sampai commit f476903 (T07); T05-T07 sebelumnya hanya lokal.
  - 23/23 test integrasi lulus; bukti ada di docs/evidence/T05-schema.md,
    T06-schema.md, dan T07-seed.md.
Bukti: docs/evidence/T05-schema.md, T06-schema.md, T07-seed.md; riwayat commit
  4515af2, cef101e, f476903.
Persetujuan manusia: Pemilik proyek — 2026-12-12 — menyetujui desain schema,
  invariant slot, FK/UNIQUE, dan bukti constraint; implementasi transaksi boleh
  dilanjutkan.
Kendala/risiko:
  - Persetujuan diberikan atas ringkasan desain dan bukti tertulis; revisi schema
    setelah ini wajib memperbarui migration baru, dokumen, dan test terkait.
  - Migration terapan bersifat immutable (checksum); perubahan schema harus
    melalui migration 0003+.
Tugas berikutnya: T09
```

### Log 10

```text
Tanggal/waktu: 2026-12-12
Agent/pengembang: OpenCode (oc/deepseek-v4.1-flash-free)
ID tugas: T09
Status: DONE
File berubah: server/src/config/env.ts, server/src/db/pool.ts (baru),
  server/src/models/user.ts (baru), server/src/repositories/userRepository.ts (baru),
  server/src/services/authService.ts (baru), server/src/middleware/authenticate.ts (baru),
  server/src/controllers/authController.ts (baru), server/src/routes/auth.ts (baru),
  server/src/routes/index.ts, server/src/types/express.d.ts (baru),
  server/tests/integration/auth.test.ts (baru), .env.example,
  docs/evidence/T09-auth.md (baru), README.md, TASKS.md; .env lokal (tidak di-commit)
Perintah/verifikasi aktual:
  - Menambahkan JWT_SECRET acak 64 hex ke .env lokal tanpa mencetak nilainya
  - npm run typecheck --workspace server; npm run lint
  - npm test --workspace server
  - npm run build --workspace server
  - node server/dist/index.js + health, login valid, /auth/me, login salah, token palsu
  - npm run verify
Hasil aktual (pass/fail):
  - Typecheck dan lint exit 0.
  - Test: 4 file, 33/33 PASS (10 kasus auth baru).
  - Live HTTP: health 200; login Kaprodi 200 dengan expiresIn=900; /auth/me 200
    role KAPRODI; password salah 401; token palsu 401.
  - JWT diverifikasi dengan algoritma HS256, issuer, audience, dan expiry; role
    dibaca ulang dari database. Password bcrypt cost 12; identifier tidak ada
    tetap menjalankan compare hash dummy.
  - Rate limit login: percobaan gagal berulang -> 429 RATE_LIMITED.
  - Response login/me terbukti tidak memuat password/hash.
  - npm run verify: exit 0.
Bukti: docs/evidence/T09-auth.md.
Persetujuan manusia: T09 bukan gate review; gate berikutnya T21.
Kendala/risiko:
  - Rate limit berbasis memory proses (belum shared store) - keterbatasan MVP.
  - Belum ada logout server-side/revocation; token sah sampai expiry 900 detik.
  - UI login dan penyimpanan token di memory baru dikerjakan T11; RBAC/ownership T10.
  - Test API memakai TEST_DATABASE_URL otomatis saat NODE_ENV=test.
Tugas berikutnya: T10
```

### Log 11

```text
Tanggal/waktu: 2026-12-12
Agent/pengembang: OpenCode (oc/deepseek-v4.1-flash-free)
ID tugas: T10
Status: DONE
File berubah: server/src/middleware/authorize.ts (baru),
  server/src/services/ownership.ts (baru),
  server/tests/integration/rbac.test.ts (baru),
  server/tests/unit/ownership.test.ts (baru),
  docs/evidence/T10-rbac.md (baru), README.md, TASKS.md
Perintah/verifikasi aktual:
  - npm run typecheck --workspace server
  - npm run lint
  - npm test --workspace server
  - npm run verify
Hasil aktual (pass/fail):
  - Typecheck dan lint exit 0.
  - Test: 6 file, 40/40 PASS.
  - RBAC: tanpa token 401 UNAUTHORIZED; STUDENT ke endpoint KAPRODI 403
    FORBIDDEN; role sesuai 200.
  - Role aktual: token sementara milik pengguna STUDENT ditolak 403, lalu
    setelah role di DB dinaikkan menjadi KAPRODI token yang sama diterima 200,
    dan kembali 403 setelah role diturunkan (membuktikan role dibaca dari DB,
    bukan dari token).
  - Ownership: mahasiswa hanya boleh mengakses pengajuan sendiri; pengajuan
    mahasiswa lain -> ApiError 404 NOT_FOUND; Kaprodi diizinkan.
  - npm run verify: exit 0.
Bukti: docs/evidence/T10-rbac.md.
Persetujuan manusia: T10 bukan gate review.
Kendala/risiko:
  - Endpoint domain belum ada; helper ownership baru diuji unit dan akan
    dipakai pada T14-T16. Verifikasi kepemilikan endpoint aktual di T22 (TC02).
  - Endpoint uji RBAC hanya ada di file test, tidak diekspos produksi.
Tugas berikutnya: T11
```

### Log 12

```text
Tanggal/waktu: 2026-12-12
Agent/pengembang: Hermes Agent
ID tugas: T11
Status: DONE
File berubah: client/package.json, client/tsconfig.json, package-lock.json,
  client/src/{App.tsx,main.tsx,styles/global.css,app/routes.tsx,
  components/AppLayout.tsx,features/auth/{AuthContext.tsx,RequireAuth.tsx,
  RequireRole.tsx,roles.ts},pages/{LoginPage.tsx,NotFoundPage.tsx,
  StudentDashboard.tsx,KaprodiDashboard.tsx},services/api.ts,types/auth.ts},
  client/tests/{auth-ui.test.tsx,setup.ts}, client/vitest.config.ts,
  README.md, docs/evidence/T11-auth-ui.md, TASKS.md
Perintah/verifikasi aktual:
  - npm test --workspace client
  - npm run verify (percobaan pertama gagal pada format:check karena 8 file UI/test)
  - npx prettier --write pada 8 file yang dilaporkan
  - npm run verify && npm run build
Hasil aktual:
  - Client test: 1 file, 10/10 lulus; menguji login dua role, error/loading,
    guard role, logout, remount sebagai simulasi refresh, dan storage browser kosong.
  - Verifikasi akhir: ESLint dan Prettier lulus; typecheck server dan client lulus;
    test server 6 file/40 lulus; test client 1 file/10 lulus.
  - Build server dan client lulus; Vite mentransformasi 36 modul.
  - Token disimpan di state React, bukan localStorage/sessionStorage/cookie.
Bukti: docs/evidence/T11-auth-ui.md; output aktual npm run verify dan npm run build
  pada sesi 2026-12-12.
Persetujuan manusia: Tidak ada gate review untuk T11; gate transaksi/keamanan proyek
  tetap pada T21 dan tidak diklaim selesai.
Kendala/risiko:
  - Test UI menggunakan fetch mock; browser E2E API live belum dilakukan dan
    dijadwalkan pada T28. Test API PostgreSQL nyata tetap lulus pada suite server.
  - Logout membersihkan sesi klien; JWT yang sudah diterbitkan tetap berlaku sampai
    expiry 15 menit sesuai kontrak MVP.
Tugas berikutnya: T12 (menunggu konfirmasi pemilik proyek sebelum mulai).
```

### Log 13

```text
Tanggal/waktu: 2026-12-12
Agent/pengembang: Hermes Agent
ID tugas: T12
Status: DONE
File berubah: server/src/models/lecturer.ts (baru),
  server/src/repositories/lecturerRepository.ts (baru),
  server/src/services/lecturerService.ts (baru),
  server/src/controllers/lecturerController.ts (baru),
  server/src/routes/lecturers.ts (baru), server/src/routes/index.ts,
  server/tests/integration/lecturers.test.ts (baru), README.md,
  docs/evidence/T12-lecturers.md (baru), TASKS.md
Perintah/verifikasi aktual:
  - npm test --workspace server -- tests/integration/lecturers.test.ts (RED)
  - npm test --workspace server -- tests/integration/lecturers.test.ts (GREEN)
  - npx prettier --write pada file implementasi dan test T12
  - npm run verify && npm run build
Hasil aktual:
  - RED: 3/3 test gagal karena GET /api/v1/lecturers belum ada (404, ekspektasi
    401 tanpa token dan 200 dengan token).
  - GREEN fokus: 1 file, 3/3 test lulus terhadap PostgreSQL test nyata.
  - Tes: tanpa token 401; role STUDENT dan KAPRODI dapat membaca daftar;
    dosen A 4/5 menghasilkan sisa 1; dosen tanpa slot 0/0 tetap tampil; setelah
    satu alokasi fixture test, dosen A menjadi 5/5 dengan sisa 0.
  - Verifikasi akhir: ESLint, Prettier, typecheck server/client lulus; server
    7 file/43 test lulus; client 1 file/10 test lulus; build server/client lulus.
Bukti: docs/evidence/T12-lecturers.md.
Persetujuan manusia: Tidak ada gate review khusus T12; persetujuan invariant schema
  pada T08 sudah tercatat. Gate review T21 tetap belum diselesaikan.
Kendala/risiko:
  - Perubahan allocation untuk skenario 5/5 hanya fixture database test; route GET
    tetap read-only. Browser/UI integration daftar dosen belum dilakukan.
  - API mengembalikan `remaining`; status tersedia/penuh dapat diturunkan darinya.
Tugas berikutnya: T13 (menunggu konfirmasi pemilik proyek sebelum mulai).
```

## 6. Catatan khusus untuk agent baru

Tidak perlu mengetahui percakapan dari agent sebelumnya. Empat dokumen ini dan log repository adalah konteks bersama. Jangan mengulang pekerjaan yang sudah terverifikasi tanpa alasan. Jika file/bukti yang disebutkan tidak ditemukan, laporkan dan verifikasi ulang sebelum melanjutkan. Setelah semua checkbox benar-benar selesai, tetap tampilkan bukti tes dan keterbatasan proyek; persentase 100% bukan pengganti bukti integritas sistem.
