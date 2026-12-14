# RULES.md — Aksara

**Berlaku untuk:** seluruh AI coding agent (OpenCode, Codex, Claude Code, Cursor, GitHub Copilot, Gemini CLI, atau agent lain) dan pengembang manusia. Tidak bergantung pada fitur khusus satu agent.  
**Acuan:** OpenCode – Praktikum Terstruktur slide 7–13, Final Project slide 2–4 dan 9–12.

## 1. Kontrak kerja lintas-agent

1. Pada awal setiap sesi, baca `REQUIREMENTS.md`, `ARCHITECTURE.md`, `RULES.md`, dan `TASKS.md` sampai selesai. Periksa repository, `git status`, perubahan lokal, hasil tes dan catatan handoff terakhir. Jangan menganggap konteks chat agent sebelumnya tersedia.
2. Gunakan empat file ini sebagai kontrak proyek. `REQUIREMENTS.md` menentukan apa/mengapa; `ARCHITECTURE.md` menentukan bagaimana; `RULES.md` menentukan standar kualitas; `TASKS.md` menentukan urutan, progres dan bukti.
3. Jika terdapat konflik, prioritaskan syarat wajib dosen, integritas/keamanan, lalu kebutuhan dan arsitektur yang disepakati. Laporkan konflik; jangan memilih diam-diam atau mengubah requirement hanya agar tes lulus.
4. Jalankan satu micro-task atau paket tugas kecil yang dependensinya terpenuhi. Jangan langsung membangun seluruh aplikasi dari satu prompt besar. Gunakan pola Plan → Execute → Verify → Report (Human-in-the-Loop).
5. Pemilik proyek boleh mengarahkan beberapa agent, tetapi hanya satu writer aktif untuk file yang sama. Sebelum menyunting, cek perubahan agent lain dan log handoff; jangan menimpa perubahan yang belum dipahami. Jika paralel, gunakan branch/worktree terpisah dan integrasikan dengan review manusia.
6. Jangan mengubah stack, scope, schema, aturan kuota, kontrak API atau test acceptance tanpa persetujuan pemilik proyek. Usulkan perubahan beserta alasan, risiko dan file terdampak. Perbarui dokumen terkait bersama bila disetujui.
7. Jangan memasang layanan cloud berbayar, mengirim source/secret ke pihak lain, melakukan deploy, push, force push, menghapus data non-uji, atau menjalankan perintah destruktif tanpa izin eksplisit.
8. Jika akses terminal, filesystem, database atau tool tes tidak tersedia, nyatakan keterbatasan. Berikan diff atau instruksi yang diperlukan, tetapi jangan mengaku telah mengedit atau menguji repository dan jangan mencentang tugas terkait.
9. Untuk ekspansi T37+, dokumen Bagian proposal bukan izin implementasi. T37 adalah gate review; setelah T37 disetujui, **T38 tetap memerlukan konfirmasi eksplisit**. Setelah setiap task diselesaikan, diuji, dicentang, dan dilog, **berhenti dan minta konfirmasi eksplisit sebelum task berikutnya**. Jangan menafsirkan persetujuan satu task sebagai persetujuan seluruh backlog.

## 2. Prosedur pengerjaan wajib

### Plan

- Identifikasi ID tugas berikutnya di `TASKS.md`, dependensi, FR/NFR terkait, file target, risiko dan kriteria selesai.
- Sebelum pekerjaan kritis (schema, kuota, transaksi, auth, concurrency, atau integrasi akhir), jelaskan pendekatan dan berhenti pada gate review manusia yang ditentukan dalam `TASKS.md`.

### Execute

- Baca kode yang sudah ada. Buat perubahan kecil, relevan, dan konsisten dengan struktur.
- Tulis/perbarui tes untuk perilaku yang diubah; untuk bug dan hard problem, buat tes regresi yang dapat membuktikan perbaikan.
- Jangan memasukkan mock, hard-coded data atau fallback palsu sebagai solusi fitur sebenarnya. Seed fiktif diperbolehkan hanya untuk demo/test.

### Verify

- Jalankan perintah yang relevan: lint, typecheck, test, build atau verifikasi dokumen/migration sesuai kriteria tugas. Tidak semua tugas memerlukan semua perintah, tetapi setiap kriteria harus punya bukti yang sesuai.
- Untuk tes concurrency/rollback, gunakan PostgreSQL nyata; cek respons API dan keadaan database setelah transaksi.
- Jika tes gagal, perbaiki akar masalah dan jalankan ulang. Jangan menghapus, skip atau melemahkan assertion demi mendapatkan status hijau.
- Jangan menandai hasil lulus apabila tes belum dijalankan, terblokir, atau hanya berasumsi kode benar.

### Report dan update progress

- Setelah verifikasi, edit **file fisik `TASKS.md`**: ubah hanya checkbox tugas yang memenuhi Definition of Done dari `- [ ]` menjadi `- [x]`. Pertahankan ID tugas dan urutannya.
- Tugas yang masih dikerjakan, terblokir, gagal, atau menunggu persetujuan manusia tetap `[ ]`. Catat kondisi di log handoff dan, bila perlu, tambahkan status singkat di baris tugas tanpa mengubah checkbox.
- Tambahkan entri log dengan tanggal, agent, ID tugas, perubahan file, perintah dan ringkasan output aktual, kendala, lokasi bukti, dan ID berikutnya. Jika review manusia wajib, catat persetujuan yang benar-benar diterima; jangan mengisi persetujuan fiktif.
- Perbarui ringkasan progres berdasarkan jumlah checkbox tugas utama ber-ID `Txx` saja. Gate review dihitung sebagai tugas utama; contoh dan log tidak ikut dihitung. Bila perubahan baru membatalkan hasil lama, buka kembali tugas terkait menjadi `[ ]` beserta alasannya dan lakukan regresi.
- Laporkan kepada pengguna: tugas, file, tes aktual, hasil, blocker dan langkah berikut. Jangan menyembunyikan kegagalan.

## 3. Arsitektur, Clean Code dan konvensi

- Terapkan KISS, DRY, separation of concerns, high cohesion, low coupling, SOLID secara proporsional. Hindari abstraksi berlebihan dan duplikasi aturan status/kuota.
- TypeScript strict, hindari `any` tanpa justifikasi. Gunakan camelCase untuk variabel/fungsi, PascalCase untuk React component/type, UPPER_SNAKE_CASE untuk konstanta/status, snake_case untuk tabel/kolom database, dan plural resource REST.
- Controller tidak mengandung SQL; repository tidak berisi HTTP logic; service menentukan transaksi dan business rules. React tidak mengakses DB langsung.
- Gunakan fungsi kecil dengan nama yang bermakna; komentar menjelaskan alasan/kontrak rumit, bukan mengulang kode. Beri komentar khusus pada lock order, query setelah lock, dan invariant slot.
- Validasi input di boundary API, tangani error terpusat, mapping error stabil; jangan menelan error. Gunakan lint/formatter konsisten.
- Dependency harus nyata, kompatibel, diperlukan, dan tercatat dalam lockfile. Periksa license dan sumber dependency; jangan menyalin kode tanpa izin/atribusi yang sesuai. Jangan mengarang API library atau package.

## 4. Aturan mutlak database, transaksi, ACID

- Database PostgreSQL adalah sumber kebenaran. Kapasitas berasal dari jumlah slot, alokasi berasal dari row allocation. Tidak boleh menambah counter duplikat atau cache sebagai otoritas kuota.
- Pertahankan FK, UNIQUE, CHECK dan partial unique index pada `ARCHITECTURE.md`. Jangan nonaktifkan constraint/trigger, mengganti FK dengan validasi UI, atau menggunakan migration yang melemahkan invariant.
- Satu transaksi memakai satu koneksi. Commit hanya setelah semua perubahan berhasil; rollback pada error dan release koneksi pada finally.
- Atomicity: alokasi/jejak persetujuan atau perubahan kapasitas sukses seluruhnya. Consistency: slot valid, unik, tidak melewati kapasitas. Isolation: lock row per dosen dan pengajuan, query baru sesudah lock. Durability: hanya hasil commit yang dianggap berhasil.
- Approve tidak boleh menciptakan slot; pembuatan/penghapusan slot hanya dalam service kapasitas berotorisasi. Pengurangan kapasitas hanya menghapus slot kosong.
- Gunakan lock order konsisten sesuai arsitektur; jangan mengandalkan in-memory lock, debounce, cek `remaining` frontend, atau pola read-count-then-insert tanpa perlindungan DB.
- Status APPROVED berasal dari row allocation; PENDING/REJECTED sesuai definisi. Jangan membuat kolom status yang menyebabkan sumber kebenaran ganda tanpa revisi desain resmi.
- Tetapkan timeout dan mapping konflik yang benar. Jangan mengembalikan sukses sebelum commit. Jangan melakukan retry tanpa batas; retry tidak boleh memakai slot tambahan.

## 5. Keamanan, privasi dan etika

- Terapkan autentikasi dan RBAC di backend pada semua endpoint yang dilindungi. Validasi kepemilikan pengajuan. Jangan percaya role/studentId dari request client.
- Hash password dengan bcrypt dan work factor yang diuji sesuai lingkungan; jangan log password, hash, token, atau connection string. Login error generik; rate limit login.
- Verifikasi JWT (algoritma, signature, expiry, issuer, audience), secret dari env, TTL 15 menit, cek role aktual. Token hanya dalam memory klien, logout bersihkan token/state. Dokumentasikan keterbatasan revocation.
- Query SQL terparameterisasi; validasi UUID, enum, panjang input dan kapasitas. Render teks sebagai teks; jangan gunakan HTML mentah dari pengguna. Gunakan CORS allowlist bila lintas origin, security headers dan HTTPS saat deployment.
- `.env` di-ignore; `.env.example` hanya placeholder; akun runtime bukan superuser dan tidak punya DDL. Gunakan database test terpisah dari data biasa. Reset fixture hanya pada database uji yang sudah dipastikan.
- Jalankan pemeriksaan dependency dan static analysis yang tersedia (mis. npm audit dan lint/security scan); catat severity, mitigasi dan keterbatasan. Jangan mengklaim tidak ada risiko hanya karena satu scan lulus. Hindari `npm audit fix --force` tanpa review.
- Jangan gunakan identitas mahasiswa/dosen nyata tanpa izin. Manusia bertanggung jawab atas kualitas, integritas, lisensi dan keputusan final.

## 6. Pengujian dan Definition of Done

Tugas boleh dicentang hanya jika:

- Semua acceptance criteria tugas terpenuhi; perubahan benar-benar tersimpan di repository.
- Verifikasi yang relevan benar-benar dijalankan dan lulus; bukti atau output dicatat pada log/`docs/evidence/`.
- Tidak ada error kritis yang diketahui pada bagian tersebut dan regresi yang relevan telah diperiksa.
- Review manusia telah diberikan apabila tugas/gate mewajibkan review. Agent tidak boleh menyetujui gate atas nama manusia.

Uji normal dan negatif. Khusus hard problem, assertion harus memeriksa 1 sukses + 2 QUOTA_FULL, total 5/5, 2 PENDING dan tidak ada duplikasi. Jalankan minimal 20 putaran dengan fixture independen serta tes contention terkontrol, rollback dan constraint langsung. Catat pengujian yang gagal juga. Test yang dilewati karena environment belum siap = belum terverifikasi.

## 7. Human-in-the-Loop dan kontrol risiko

Wajib human review pada baseline dokumen, mekanisme slot/constraint, transaksi approve/kuota, auth/otorisasi, hasil tes concurrency/rollback serta rilis demo. Agent boleh membuat draft, implementasi dan bukti tes, tetapi tidak boleh menandai gate manusia selesai tanpa persetujuan eksplisit.

Risiko yang dipantau: race condition, over-allocation, lost update, transaksi parsial, SQL injection, broken access control, secret leak, dependency rentan, technical debt dan hallucinated code. Gunakan review diff, refactoring terukur, tes regresi dan scan keamanan sebagai mitigasi. Jangan commit kode yang belum dipahami pemilik proyek.

## 8. Aturan tambahan untuk ekspansi fitur (T37+)

- Role aplikasi yang direncanakan adalah STUDENT, KAPRODI, dan LECTURER. Setiap route baru wajib autentikasi, RBAC, ownership/resource authorization di backend; menyembunyikan tombol di UI bukan kontrol akses. Dosen hanya dapat mengakses mahasiswa dengan allocation aktif.
- Pertahankan batas kuota absolut yang disetujui pada T37. Assignment/period baru tidak boleh membuat slot ekstra, mengurangi hitungan, melewati batas, atau mengubah kuota lewat UI. Pengalihan/penutupan memakai transaksi PostgreSQL, lock order deterministik, constraint DB, dan tes concurrency serta rollback.
- Migration baru harus additive dan mempertahankan query/API MVP sampai backfill terverifikasi; jangan drop data/constraint, mengubah status lama, atau mereset DB development. Verifikasi backup, backfill, constraint, dan upgrade dari schema dua migration sebelum mencentang tugas.
- Upload hanya PDF yang tervalidasi berdasarkan bytes/signature, batas ukuran, storage key acak, lokasi privat di luar web root, authorization ulang saat download, dan audit metadata. Jangan percaya MIME/filename client, jangan simpan file publik, jangan log dokumen/token/secret. Uji file palsu, path traversal, file terlalu besar, ownership, dan cleanup setelah kegagalan.
- Pembuatan file dan transaksi PostgreSQL bukan satu transaksi ACID lintas sistem. Gunakan staging/compensation/reconciliation yang aman dan jelaskan setiap kegagalan parsial; jangan menyatakan atomicity lintas storage tanpa bukti.
- Password change memerlukan verifikasi kredensial saat ini dan hash kuat; respons tidak membocorkan akun. Kebijakan invalidasi token/session lama harus dirancang dan diuji. Akun dinonaktifkan tidak boleh login, tetapi FK dan audit/history tetap tersedia.
- Notification recipient ditentukan dari state/relasi server, bukan ID bebas dari client. Simpan status baca per recipient; event yang mencerminkan perubahan domain ditulis di transaksi yang sama atau pola outbox durable.
- Audit log append-only untuk role runtime, dengan aktor/waktu/resource/action dan perubahan yang disanitasi. Catat aksi sensitif dalam transaksi domain yang sama; jangan catat password/hash/token/file bytes. Perubahan retention/export audit memerlukan review.
- Semua search/filter dieksekusi server-side dengan parameterized SQL, validasi, pagination dan scoping role; export harus memakai scope yang sama, menerapkan limit, mencegah spreadsheet formula injection dan mencatat ekspor.
- Tambah dependency PDF/XLSX/storage hanya setelah API, lisensi, maintenance, ukuran bundle, kerentanan, dan kompatibilitas runtime diperiksa; dokumentasikan keputusan. Jangan mengarang hasil scan.
- Revisi, readiness, reassignment, periode, dan penutupan alokasi memakai transisi state eksplisit; tidak boleh menimpa history atau menyamarkan APPROVED/REJECTED. Semua actor, timestamp, alasan, dan version yang relevan dapat ditelusuri.
- Task expansion tetap satu per satu dan human-in-the-loop. Hentikan pekerjaan pada gate dan setelah tiap task untuk meminta konfirmasi; unanswered/timeout/cancelled berarti tidak ada persetujuan.