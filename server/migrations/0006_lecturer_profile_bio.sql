-- 0006 — Profil dosen: bio (T41).
--
-- Menambah kolom `bio` ke lecturer_profiles. Profil dosen (bidang keahlian
-- `expertise` sudah ada sejak 0003) menjadi lengkap dan dapat dikelola oleh
-- Kaprodi serta ditampilkan ke Mahasiswa dari data backend.

alter table lecturer_profiles
  add column bio text;
