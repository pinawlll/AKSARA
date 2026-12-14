-- 0004 — Token version untuk invalidasi otentikasi (T39).
--
-- Menambahkan kolom token_version untuk melacak perubahan kata sandi.
-- Token JWT mengandalkan claim ini. Setiap kali kata sandi diubah,
-- token_version bertambah 1, sehingga token lama secara otomatis tidak
-- valid lagi (401 UNAUTHORIZED).

alter table users
  add column token_version integer not null default 0;
