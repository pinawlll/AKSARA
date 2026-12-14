-- 0017 — Tambah resource_type USER untuk audit akun mahasiswa (T48).
--
-- Migration 0010 membatasi resource_type hanya APPLICATION/ALLOCATION/DOCUMENT/LETTER.
-- T48 menambah audit untuk STUDENT_ACCOUNT_UPDATED dengan resource_type USER.
-- Migration 0011 hilang dari disk saat reset sehingga constraint belum diperluas.

alter table audit_events drop constraint audit_resource_type_check;
alter table audit_events add constraint audit_resource_type_check check (
  resource_type in ('APPLICATION', 'ALLOCATION', 'DOCUMENT', 'LETTER', 'USER')
);
