# REQUIREMENTS.md — Aksara

**Proyek:** Aksara — Sistem Informasi Pengelolaan Kuota dan Bimbingan Tugas Akhir Berbasis Web  
**Tagline:** Awali Karya, Wujudkan Gelar.  
**Tema 5:** Kuota & Bimbingan Tugas Akhir (Thesis Guidance System)  
**Status:** Baseline perencanaan, belum diimplementasikan

## 1. Tujuan dan konteks

Aksara membantu mahasiswa mengajukan judul/proposal dan memilih dosen pembimbing, serta membantu Kaprodi memvalidasi pengajuan dan mengatur kuota bimbingan. Sistem harus menjaga integritas alokasi walaupun beberapa pengguna melakukan permintaan secara bersamaan.

Acuan tugas: *Final Project*, slide 2–4, 9–12; *OpenCode – Praktikum Terstruktur*, slide 5–12. Ketentuan wajib dosen adalah klien Mahasiswa dan Kaprodi, REST API validasi alokasi, database relasional dengan constraint ketat, arsitektur 3-tier, empat dokumen Markdown di root repository, serta demonstrasi 30% Hard Problem. Proyek dikerjakan individu. Rincian alur dan pilihan teknologi berikut merupakan keputusan desain awal proyek, bukan ketentuan eksplisit dosen.

## 2. Aktor dan batas akses

| Aktor | Kebutuhan | Batas akses |
|---|---|---|
| Mahasiswa | Melihat dosen dan ketersediaan, mengajukan judul/proposal, memilih dosen, memantau status | Hanya data pengajuan dan alokasi sendiri; tidak boleh mengubah kuota atau menyetujui pengajuan |
| Kaprodi | Mengelola data dosen dan kuota, memeriksa pengajuan, menyetujui/menolak, memantau alokasi | Akses administrasi pengajuan dan kuota pada lingkup aplikasi |
| Dosen pembimbing | Entitas yang memiliki kuota dan menerima alokasi mahasiswa | Bukan akun pengguna pada MVP; tidak memiliki dashboard tersendiri |

## 3. Ruang lingkup MVP

- Login dan logout Mahasiswa/Kaprodi dengan otorisasi berbasis peran.
- Dashboard sesuai peran; daftar dosen dengan kapasitas, jumlah teralokasi dan sisa kuota.
- Pengajuan judul dan ringkasan proposal dalam bentuk teks serta satu pilihan dosen.
- Peninjauan, persetujuan dan penolakan pengajuan oleh Kaprodi.
- Pengaturan kapasitas dosen, pemantauan daftar mahasiswa teralokasi, riwayat pengajuan dan jejak keputusan dasar.
- Pengujian integritas kuota, rollback, akses dan concurrency.

Di luar MVP: unggah berkas proposal, jadwal pertemuan, chat, log konsultasi rutin, dua dosen pembimbing per mahasiswa, pergantian/pembatalan alokasi yang telah disetujui, integrasi SIAKAD, notifikasi eksternal, registrasi publik dan multi-program studi. Fitur tersebut tidak diwajibkan secara eksplisit pada PPT; jangan menambahkannya tanpa persetujuan pemilik proyek. Akun demo dibuat melalui seed atau mekanisme administratif lokal.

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

**Ketentuan perubahan:** keputusan desain MVP di atas boleh disesuaikan hanya setelah pemilik proyek menyetujui perubahan; seluruh dokumen terdampak dan tes harus diperbarui bersama. Batas kuota absolut dan syarat wajib dosen tidak boleh dilemahkan.
