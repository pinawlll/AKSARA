# REQUIREMENTS.md — Aksara

**Proyek:** Aksara — Sistem Informasi Pengelolaan Kuota dan Bimbingan Tugas Akhir Berbasis Web  
**Tagline:** Awali Karya, Wujudkan Gelar.  
**Tema 5:** Kuota & Bimbingan Tugas Akhir (Thesis Guidance System)  
**Status:** MVP T01–T36 selesai; kebijakan ekspansi disetujui pada gate T37, tetapi implementasi T38–T57 belum dimulai dan menunggu konfirmasi pemilik proyek.

## 1. Tujuan dan konteks

Aksara membantu mahasiswa mengajukan judul/proposal dan memilih dosen pembimbing, serta membantu Kaprodi memvalidasi pengajuan dan mengatur kuota bimbingan. Sistem harus menjaga integritas alokasi walaupun beberapa pengguna melakukan permintaan secara bersamaan.

Acuan tugas: *Final Project*, slide 2–4, 9–12; *OpenCode – Praktikum Terstruktur*, slide 5–12. Ketentuan wajib dosen adalah klien Mahasiswa dan Kaprodi, REST API validasi alokasi, database relasional dengan constraint ketat, arsitektur 3-tier, empat dokumen Markdown di root repository, serta demonstrasi 30% Hard Problem. Proyek dikerjakan individu. Rincian alur dan pilihan teknologi berikut merupakan keputusan desain awal proyek, bukan ketentuan eksplisit dosen.

## 2. Aktor dan batas akses

| Aktor | Kebutuhan | Batas akses |
|---|---|---|
| Mahasiswa | Melihat dosen dan ketersediaan, mengajukan judul/proposal, memilih dosen, memantau status | Hanya data pengajuan dan alokasi sendiri; tidak boleh mengubah kuota atau menyetujui pengajuan |
| Kaprodi | Mengelola data dosen dan kuota, memeriksa pengajuan, menyetujui/menolak, memantau alokasi | Akses administrasi pengajuan dan kuota pada lingkup aplikasi |
| Dosen pembimbing | Memiliki profil/bidang keahlian, menerima alokasi, mengelola bimbingan dan progres | Akun role `LECTURER` hanya melihat mahasiswa bimbingannya; perluasan menunggu T37 |

## 3. Ruang lingkup MVP

- Login dan logout Mahasiswa/Kaprodi dengan otorisasi berbasis peran.
- Dashboard sesuai peran; daftar dosen dengan kapasitas, jumlah teralokasi dan sisa kuota.
- Pengajuan judul dan ringkasan proposal dalam bentuk teks serta satu pilihan dosen.
- Peninjauan, persetujuan dan penolakan pengajuan oleh Kaprodi.
- Pengaturan kapasitas dosen, pemantauan daftar mahasiswa teralokasi, riwayat pengajuan dan jejak keputusan dasar.
- Pengujian integritas kuota, rollback, akses dan concurrency.

MVP telah selesai menurut TASKS T01–T36. Fitur ekspansi yang kini diminta pemilik proyek dicatat pada Bagian 10; kebijakan gate T37 sudah disetujui, tetapi implementasi tetap menunggu konfirmasi eksplisit sebelum T38. Chat, integrasi SIAKAD, notifikasi eksternal, registrasi publik, multi-program studi, dan fitur lain yang tidak tercantum pada Bagian 10 tetap di luar cakupan. Akun demo dibuat melalui seed; tidak ada registrasi publik.

## 4. Functional Requirements

| ID | Kebutuhan | Kriteria penerimaan |
|---|---|---|
| FR-01 | Login dan logout | Kredensial valid menghasilkan autentikasi; salah menghasilkan 401; logout menghapus sesi/token dari klien sesuai desain autentikasi. |
| FR-02 | Otorisasi peran | Mahasiswa tidak dapat menggunakan endpoint Kaprodi (403); pengajuan milik mahasiswa lain tidak dapat diakses. |
| FR-03 | Daftar dosen dan kuota | Tampilkan nama dosen, kapasitas total, teralokasi, sisa dan status tersedia/penuh, berdasarkan database. |
| FR-04 | Pengajuan TA | Mahasiswa mengisi judul, ringkasan proposal dan memilih satu dosen valid; server mencatat PENDING. Pengajuan ganda yang masih aktif ditolak (409). |
| FR-05 | Riwayat mahasiswa | Mahasiswa melihat pengajuan sendiri, pilihan dosen, status PENDING/APPROVED/REJECTED dan alasan jika ditolak. |
| FR-06 | Kelola dosen | Kaprodi menambah/mengubah nama dan identitas dosen; identitas dosen unik. Dosen tidak dihapus pada MVP agar riwayat tetap utuh. |
| FR-07 | Kelola kuota | Kaprodi dapat menetapkan kapasitas berupa bilangan bulat nonnegatif. Penurunan kapasitas di bawah jumlah alokasi aktif ditolak (409). |
| FR-08 | Peninjauan | Kaprodi melihat daftar/detail pengajuan, status, identitas mahasiswa dan kuota terbaru dosen. |
| FR-09 | Persetujuan | Kaprodi menyetujui PENDING; alokasi mahasiswa dan pemakaian satu slot terjadi dalam transaksi atomik. Jika penuh, server mengembalikan 409 QUOTA_FULL, pengajuan tetap PENDING. |
| FR-10 | Penolakan | Kaprodi menolak PENDING dengan alasan wajib. Tidak mengurangi kuota. Mahasiswa boleh mengajukan kembali setelah penolakan. |
| FR-11 | Pemantauan | Kaprodi melihat kapasitas dan daftar mahasiswa teralokasi per dosen. |
| FR-12 | Jejak keputusan | Identitas Kaprodi dan waktu persetujuan/penolakan tercatat bersama perubahan terkait; tidak boleh ada jejak persetujuan berhasil bila transaksi gagal. |
| FR-13 | Penanganan permintaan berulang | Permintaan approve yang diulang untuk pengajuan yang sudah APPROVED mengembalikan 409 APPLICATION_NOT_PENDING tanpa memakai slot tambahan. |

## 5. Non-Functional Requirements

| ID | Kebutuhan | Kriteria penerimaan |
|---|---|---|
| NFR-01 | Integritas dan concurrency | Jumlah alokasi ter-commit tidak pernah melebihi kapasitas, termasuk request simultan, retry dan perubahan kapasitas bersamaan. |
| NFR-02 | ACID | Perubahan satu proses keputusan/kuota berhasil seluruhnya atau rollback seluruhnya. Tidak ada alokasi atau catatan keputusan parsial. |
| NFR-03 | Keamanan | Password di-hash, input divalidasi server, SQL terparameterisasi, autentikasi dan otorisasi di backend, secret tidak masuk repository. |
| NFR-04 | Arsitektur | Presentation, business logic (MVC REST API), dan relational database dipisahkan; frontend tidak mengakses database langsung. |
| NFR-05 | Usability | UI responsif, navigasi jelas per peran, label status konsisten, loading/empty/error state, konfirmasi keputusan, dan pesan kuota penuh yang mudah dipahami. |
| NFR-06 | Maintainability | KISS, DRY, high cohesion, low coupling, struktur modular, penamaan konsisten, lint dan pengujian yang dapat diulang. |
| NFR-07 | Testability | Unit/integration/API/E2E dan uji concurrency menggunakan PostgreSQL nyata dengan data uji terisolasi; hasil dapat direproduksi. |
| NFR-08 | Reliability | Konflik bisnis dikembalikan dengan 409; kegagalan tak terduga tidak membocorkan detail database. Tidak ada request menggantung tanpa batas. |
| NFR-09 | Data privacy | Tidak menampilkan password/hash/token atau data pengajuan pihak lain kepada mahasiswa. Gunakan data fiktif untuk demo. |

## 6. Aturan bisnis (Business Rules)

- BR-01: Kuota adalah kapasitas maksimal mahasiswa yang telah **disetujui**, bukan jumlah pengajuan PENDING. PENDING tidak mencadangkan slot.
- BR-02: Satu mahasiswa memiliki maksimal satu pengajuan aktif (PENDING atau APPROVED) dan satu alokasi. Riwayat REJECTED boleh lebih dari satu.
- BR-03: Satu pengajuan memilih satu dosen; alokasi harus sama dengan mahasiswa dan dosen pada pengajuan tersebut.
- BR-04: Hanya Kaprodi berhak approve/reject dan mengubah kapasitas. Mahasiswa hanya dapat membuat pengajuan dan membaca miliknya.
- BR-05: PENDING dapat menjadi APPROVED atau REJECTED. APPROVED dan REJECTED terminal dalam MVP. Jika persetujuan gagal karena penuh, status tetap PENDING; Kaprodi dapat mencoba kembali jika kapasitas bertambah atau menolak dengan alasan.
- BR-06: Kapasitas tidak boleh negatif; jumlah teralokasi tidak pernah lebih besar dari kapasitas. Pengurangan kapasitas hanya menghapus slot kosong.
- BR-07: Data kuota UI bersifat informatif dan dapat usang. Server/database tetap memutuskan berdasarkan data aktual pada transaksi. Pengajuan PENDING boleh diterima walau dosen penuh, dengan peringatan UI; persetujuan tetap dilarang jika penuh.
- BR-08: Validasi frontend tidak menggantikan validasi backend/database; double-click prevention hanya bantuan UX.
- BR-09: Pengajuan yang telah ditolak tidak memakai slot. Pengajuan ulang dibuat sebagai record baru.
- BR-10: Tidak ada penghapusan/pemindahan alokasi yang sudah disetujui pada MVP.
- BR-11: Judul 5–200 karakter, ringkasan proposal 20–5000 karakter, alasan penolakan 3–500 karakter setelah trim; kapasitas 0–1000 per dosen sebagai batas operasional MVP (bukan ketentuan dosen).

## 7. Alur pengguna

### Mahasiswa

Login → Dashboard → Lihat daftar dosen/kuota → Isi judul dan ringkasan proposal → Pilih dosen → Kirim pengajuan → Status PENDING → Pantau keputusan. Jika REJECTED, lihat alasan dan boleh mengajukan ulang. Jika APPROVED, lihat dosen yang telah dialokasikan.

### Kaprodi

Login → Dashboard → Kelola dosen/kuota atau buka daftar pengajuan → Periksa proposal dan kapasitas → Approve atau Reject → Sistem memvalidasi transaksi → Tampilkan hasil dan muat ulang data kuota.

```mermaid
stateDiagram-v2
    [*] --> PENDING: Submit
    PENDING --> APPROVED: Approve berhasil (commit)
    PENDING --> REJECTED: Reject dengan alasan
    PENDING --> PENDING: Approve gagal (kuota penuh/rollback)
    APPROVED --> [*]
    REJECTED --> [*]
```

## 8. The 30% Hard Problem — skenario wajib dosen

Dosen A memiliki kuota maksimal 5, telah memiliki 4 mahasiswa. Tiga mahasiswa berbeda mengajukan pada waktu bersamaan. Karena rancangan MVP menggunakan persetujuan Kaprodi, pengujian dilakukan pada dua tahap: tiga submission simultan boleh menghasilkan tiga PENDING, lalu tiga request approve yang sah dijalankan bersamaan pada pengajuan tersebut. Ketiganya memenuhi syarat lainnya dan menggunakan koneksi/transaksi database terpisah.

Hasil yang wajib:

| Indikator | Ekspektasi |
|---|---|
| Persetujuan berhasil | Tepat 1 (HTTP 200) |
| Persetujuan gagal | Tepat 2 (HTTP 409, QUOTA_FULL) |
| Alokasi akhir | 5 dari 5; sisa 0 |
| Status | 1 APPROVED baru; 2 tetap PENDING |
| Integritas | Tidak ada alokasi keenam, duplikasi, slot negatif atau keputusan sukses parsial |

Pengujian harus menembak API secara concurrent, bukan tiga klik berurutan pada browser. Tidak ada jaminan mahasiswa mana yang menang; hanya jumlah keberhasilan yang wajib benar. Uji juga pengajuan ganda, approve ganda, kuota nol, penurunan kuota saat approve, rollback paksa, akses tidak sah, dan upaya insert yang melanggar constraint database. Lihat `ARCHITECTURE.md` dan `TASKS.md` untuk mekanisme dan pengujian rinci.

## 9. Deliverables dan Definition of Done proyek

- Repository berisi klien web, REST API, migration, seed, test, instruksi setup, dan keempat file konteks Markdown di root.
- Semua FR/NFR memiliki implementasi dan bukti verifikasi relevan. Tidak ada klaim lulus tanpa hasil aktual.
- Demo end-to-end kedua peran dan demo khusus 30% Hard Problem dengan hasil request serta query database sebelum/sesudah.
- Human review atas keamanan, arsitektur, mekanisme constraint, hasil concurrency/rollback, serta kesiapan presentasi.

**Ketentuan perubahan:** scope dan kebijakan ekspansi Bagian 10 disetujui pada gate T37; persetujuan itu belum mengizinkan implementasi. Minta konfirmasi eksplisit sebelum mulai T38. Setelah itu, perbarui dokumen/API/migration/tes/traceability terkait bersama. Batas kuota absolut dosen, isolasi data per role, integritas ACID, dan syarat wajib dosen tidak boleh dilemahkan.

## 10. Ekspansi fitur disetujui (belum diimplementasikan)

FR-01–FR-13 tetap menjadi kebutuhan MVP yang telah dipenuhi. Requirement berikut menambah fungsi tanpa menggantikan perilaku MVP; status proposal ini bukan klaim implementasi.

### Audit cakupan yang sudah ada (berdasarkan source dan test)

| Kapabilitas | Sudah tersedia pada MVP | Tambahan yang direncanakan (bukan duplikasi) |
|---|---|---|
| Auth/role | Login/logout, JWT, RBAC Mahasiswa dan Kaprodi | Role Dosen, profil, ganti password, admin akun Mahasiswa |
| Pengajuan | Submit teks, status PENDING/APPROVED/REJECTED, alasan penolakan, riwayat dasar | PDF, versioning, revisi, timeline penuh dan notifikasi |
| Dosen/kuota | Direktori nama/kode, CRUD Kaprodi, kuota berbasis slot dan alokasi | profil/keahlian dan pencarian; tidak mengganti query/invariant kuota |
| Kaprodi review | Detail/list, filter status dan pagination API, approve/reject, daftar alokasi serta ringkasan dasar | statistik terdefinisi, pencarian multi-field, filter periode, detail/revisi |
| Audit/riwayat | Metadata keputusan approve/reject | Audit append-only untuk seluruh aksi sensitif; metadata keputusan lama bukan audit log lengkap |
| Tidak ada pada MVP | Profil mahasiswa, upload dokumen, revisi, notifikasi, periode, surat, akun Mahasiswa admin, export, role/dashboard Dosen, jadwal/logbook, BAB I–V, readiness, reassignment | Dibuat sebagai domain/flow baru hanya setelah gate T37 |

| ID | Kebutuhan tambahan | Kriteria penerimaan yang diusulkan |
|---|---|---|
| FR-14 | Profil Mahasiswa | Mahasiswa dapat mengubah nama; NIM/identifier dan role immutable; tidak menambah PII lain tanpa kebutuhan disetujui. Kaprodi melihat profil sesuai kewenangan; perubahan tervalidasi dan tercatat. |
| FR-15 | Kata sandi | Pengguna terautentikasi mengganti kata sandi dengan verifikasi kata sandi lama; hash tidak pernah dikirim/log; token lama ditangani sesuai kebijakan revokasi yang disetujui. |
| FR-16 | Profil dosen, keahlian, pencarian | Kaprodi mengelola profil/keahlian; Mahasiswa mencari/filter dosen dari data backend; kuota yang tampil tetap berasal dari query database aktual. |
| FR-17 | Proposal PDF | Mahasiswa mengunggah PDF maksimal 10 MB melalui endpoint terotorisasi; berkas tervalidasi, disimpan privat, dan metadata/pemilik/hash/version tercatat. Storage lokal privat di luar web root melalui adapter telah dipilih. |
| FR-18 | Revisi dan riwayat pengajuan | Kaprodi atau Dosen dapat meminta revisi dengan catatan; Mahasiswa mengirim versi baru; setiap versi, transisi status, aktor, waktu, dan alasan tetap dapat dilihat. Status final APPROVED/REJECTED tidak dapat diedit melalui jalur revisi biasa. |
| FR-19 | Tracking dan notifikasi | Mahasiswa melihat timeline status serta notifikasi in-app saja untuk pengajuan, revisi, keputusan, dan peristiwa bimbingan yang relevan; status baca tersimpan per pengguna. Kanal eksternal tidak termasuk versi awal. |
| FR-20 | Surat penetapan pembimbing | Mahasiswa yang sudah memiliki alokasi ter-commit dapat mengunduh surat PDF; dokumen hanya dapat diakses pihak berwenang dan mencerminkan data penetapan yang tersimpan. |
| FR-21 | Dashboard statistik Kaprodi | Statistik memakai query server yang teruji, filter periode yang sah, dan definisi hitungan yang sama dengan data detail. |
| FR-22 | Detail, pencarian, dan filter Kaprodi | Kaprodi mencari/filter mahasiswa, pengajuan, dosen, alokasi, status, dan periode dengan validasi, pagination, serta otorisasi backend. Detail/revisi menggunakan API, bukan data mock. |
| FR-23 | Manajemen periode akademik | Hanya satu periode aktif; pengajuan baru hanya pada periode aktif. Pengajuan lama dibackfill ke periode `LEGACY` tanpa mengubah timestamp/status; pengajuan terbuka tetap dapat direview setelah periode ditutup. Periode tidak mereset kuota atau menutup/melepas alokasi. |
| FR-24 | Akun Mahasiswa | Kaprodi membuat/memperbarui/menonaktifkan akun Mahasiswa; akun dan data riwayat tidak dihapus secara cascade; tidak membuka registrasi publik. |
| FR-25 | Export PDF dan Excel | Kaprodi mengekspor laporan sesuai filter dan otorisasi; ekspor memiliki batas data, penanganan formula berbahaya, serta tidak membocorkan hash, token, atau data di luar kewenangan. |
| FR-26 | Audit log | Aksi sensitif mencatat aktor, aksi, resource, waktu, request/correlation ID, dan perubahan yang aman; event tidak dapat diedit oleh role runtime dan tidak menyimpan kredensial/konten dokumen. |
| FR-27 | Pengalihan dosen pembimbing | Kaprodi mengalihkan alokasi dengan alasan wajib tanpa consent wajib; pihak terdampak menerima notifikasi. Target harus memiliki slot; jika penuh transaksi gagal tanpa mengubah alokasi lama. Perubahan dosen dan slot atomik, riwayat lama tersedia, audit tercatat, dan kuota global tetap valid saat request bersamaan. |
| FR-28 | Dashboard Dosen | Role `LECTURER` melihat hanya daftar mahasiswa bimbingannya yang aktif beserta status dan progres; akses langsung ke data di luar alokasi ditolak backend. |
| FR-29 | Jadwal, logbook, dan riwayat bimbingan | Dosen/Mahasiswa melihat dan mengelola jadwal sesuai kewenangan; setiap sesi memiliki waktu, status, catatan, aktor, dan riwayat yang dapat diaudit. |
| FR-30 | Catatan dan dokumen revisi | Dosen mencatat umpan balik serta mengunggah/mengunduh versi dokumen revisi privat; akses dibatasi pada Mahasiswa terkait dan dosen pembimbing aktif/Kaprodi berwenang. |
| FR-31 | Progres BAB I–V | Dosen memperbarui progres tiap bab; Mahasiswa melihat progresnya sendiri; perubahan memiliki waktu/aktor dan tidak mengubah status persetujuan secara implisit. |
| FR-32 | Kesiapan Sempro dan sidang | Dosen memberi rekomendasi kesiapan; Kaprodi membuat keputusan final dengan checklist terpisah untuk Sempro dan sidang yang dikelola Kaprodi. Keputusan tercatat, dapat ditinjau, dan tidak otomatis menyatakan kelulusan. |
| FR-33 | Riwayat bimbingan | Mahasiswa, Dosen terkait, dan Kaprodi berwenang dapat melihat riwayat lengkap sesuai cakupan akses; record historis tidak hilang saat dosen dialihkan atau akun dinonaktifkan. |

### Keputusan yang disetujui pada gate T37

Pemilik proyek menyetujui kebijakan berikut pada review T37. Persetujuan ini menuntaskan perencanaan/gate T37 saja; implementasi fitur T38–T57 belum dimulai dan tetap memerlukan konfirmasi terpisah.

1. Kuota dosen tetap global untuk seluruh bimbingan aktif dan tidak direset oleh periode akademik. Slot hanya dilepas setelah Kaprodi menutup assignment secara formal setelah sidang final atau termination/withdrawal dengan alasan; history dipertahankan dan pelepasan slot berlangsung atomik.
2. Hanya ada satu periode aktif. Pengajuan baru hanya dapat dibuat pada periode aktif. Pengajuan lama dibackfill ke `LEGACY` tanpa mengubah timestamp/status; pengajuan terbuka tetap dapat direview setelah periode ditutup. Periode tutup tidak menutup atau melepas alokasi.
3. Profil Mahasiswa minimal: nama dapat diedit Mahasiswa; NIM/identifier dan role immutable; jangan menambah PII lain tanpa kebutuhan yang disetujui.
4. PDF: storage lokal privat di luar web root melalui adapter, maksimum 10 MB, tidak ada auto-delete, retensi mengikuti arsip akademik dan backup privat. Pemindaian malware wajib sebelum deployment publik.
5. Notifikasi versi awal hanya in-app; tidak ada email/SMS/notifikasi eksternal.
6. Satu akun per profil Dosen. Kaprodi membuat akun; password sementara sekali pakai wajib diganti saat login pertama. Penonaktifan tidak menghapus histori.
7. Dosen dan Kaprodi dapat meminta revisi dengan catatan; Mahasiswa mengirim versi baru. Dosen memberi rekomendasi kesiapan; Kaprodi membuat keputusan final memakai checklist Sempro dan sidang yang terpisah dan dikelola Kaprodi.
8. Kaprodi dapat mengalihkan Dosen dengan alasan wajib tanpa consent wajib; semua pihak terdampak diberi notifikasi. Dosen target harus memiliki slot; jika penuh transaksi batal dan allocation lama tidak berubah.

Keputusan ini harus diterapkan melalui migration additive dan tes setelah pengguna memberi konfirmasi untuk memulai T38. Batas kuota absolut, ACID, role/ownership, dan constraint database tetap tidak boleh dilemahkan.
