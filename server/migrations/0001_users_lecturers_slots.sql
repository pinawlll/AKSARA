-- 0001 — Pengguna, dosen, dan slot kapasitas dosen (T05).
--
-- Kapasitas dosen TIDAK disimpan sebagai kolom: kapasitas = COUNT(lecturer_slots).
-- Setiap baris lecturer_slots adalah satu unit kapasitas yang nantinya dapat
-- ditempati satu alokasi (lihat migration 0002).

create table users (
  id uuid primary key default gen_random_uuid(),
  identifier text not null,
  name text not null,
  password_hash text not null,
  role text not null,
  created_at timestamptz not null default now(),
  constraint users_identifier_unique unique (identifier),
  constraint users_role_check check (role in ('STUDENT', 'KAPRODI')),
  constraint users_identifier_not_blank check (btrim(identifier) <> ''),
  constraint users_name_not_blank check (btrim(name) <> ''),
  constraint users_password_hash_not_blank check (password_hash <> '')
);

create table lecturers (
  id uuid primary key default gen_random_uuid(),
  lecturer_code text not null,
  name text not null,
  created_at timestamptz not null default now(),
  constraint lecturers_lecturer_code_unique unique (lecturer_code),
  constraint lecturers_lecturer_code_not_blank check (btrim(lecturer_code) <> ''),
  constraint lecturers_name_not_blank check (btrim(name) <> '')
);

create table lecturer_slots (
  lecturer_id uuid not null,
  slot_no integer not null,
  created_at timestamptz not null default now(),
  constraint lecturer_slots_pkey primary key (lecturer_id, slot_no),
  constraint lecturer_slots_slot_no_check check (slot_no > 0),
  constraint lecturer_slots_lecturer_fk foreign key (lecturer_id)
    references lecturers (id) on update restrict on delete restrict
);

-- Role runtime (DML) terpisah dari role migrasi (DDL). Grant dibuat di sini agar
-- database dev/test yang dibuat pada T03 langsung dapat dipakai server.
-- DO block menjaga migration tetap dapat dijalankan bila role runtime tidak ada.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'aksara_app') then
    execute 'grant select, insert, update, delete on users, lecturers, lecturer_slots to aksara_app';
    execute 'alter default privileges in schema public '
      'grant select, insert, update, delete on tables to aksara_app';
  end if;
end
$$;
