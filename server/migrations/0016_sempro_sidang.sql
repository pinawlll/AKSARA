-- 0016 — Persetujuan kesiapan Sempro dan Sidang (T55).
--
-- Satu baris per alokasi. Mahasiswa mengajukan kesiapan; dosen pembimbing
-- menilai READY / NOT_READY per tahap. Sidang mensyaratkan Sempro READY
-- (ditegakkan di service layer).

create table sempro_sidang_verification (
  id uuid primary key default gen_random_uuid(),
  allocation_id uuid not null unique references allocations (id) on delete cascade,
  student_id uuid not null references users (id) on delete cascade,
  lecturer_id uuid not null references lecturers (id) on delete cascade,
  sempro_status text not null default 'PENDING'
    check (sempro_status in ('PENDING', 'READY', 'NOT_READY')),
  sidang_status text not null default 'PENDING'
    check (sidang_status in ('PENDING', 'READY', 'NOT_READY')),
  sempro_notes text,
  sidang_notes text,
  sempro_reviewed_by uuid references users (id) on delete set null,
  sidang_reviewed_by uuid references users (id) on delete set null,
  sempro_reviewed_at timestamptz,
  sidang_reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index sempro_sidang_lecturer_idx on sempro_sidang_verification (lecturer_id);
create index sempro_sidang_student_idx on sempro_sidang_verification (student_id);

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'aksara_app') then
    execute 'grant select, insert, update on sempro_sidang_verification to aksara_app';
  end if;
end
$$;
