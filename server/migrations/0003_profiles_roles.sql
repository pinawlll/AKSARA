-- 0003 — Status akun, profil dosen, dan role lecturer (T38).
--
-- Additive upgrade: users.name/identifier tetap menjadi profil Mahasiswa canonical;
-- jangan membuat salinan profil yang dapat drift. Akun Dosen dipetakan satu-ke-satu
-- ke entitas lecturers. Role pada FK mapping memastikan hanya akun LECTURER yang
-- dapat ditautkan.

alter table users
  add column is_active boolean not null default true;

alter table users
  drop constraint users_role_check,
  add constraint users_role_check
    check (role in ('STUDENT', 'KAPRODI', 'LECTURER')),
  add constraint users_id_role_unique unique (id, role);

create table lecturer_profiles (
  lecturer_id uuid primary key,
  expertise text[] not null default '{}'::text[],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint lecturer_profiles_lecturer_fk foreign key (lecturer_id)
    references lecturers (id) on update restrict on delete restrict
);

-- Backfill aman diulang; lecturer existing tetap memiliki profil tanpa mengubah
-- identifier, kapasitas, slot, pengajuan, alokasi, ataupun password hash.
insert into lecturer_profiles (lecturer_id)
select id from lecturers
on conflict (lecturer_id) do nothing;

create table lecturer_accounts (
  user_id uuid primary key,
  user_role text not null default 'LECTURER',
  lecturer_id uuid not null,
  created_at timestamptz not null default now(),
  constraint lecturer_accounts_role_check check (user_role = 'LECTURER'),
  constraint lecturer_accounts_user_role_fk foreign key (user_id, user_role)
    references users (id, role) on update restrict on delete restrict,
  constraint lecturer_accounts_lecturer_id_unique unique (lecturer_id),
  constraint lecturer_accounts_lecturer_fk foreign key (lecturer_id)
    references lecturers (id) on update restrict on delete restrict
);

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'aksara_app') then
    execute 'grant select, insert, update, delete on lecturer_profiles, lecturer_accounts to aksara_app';
  end if;
end
$$;
