-- 0014 — Logbook & Riwayat Bimbingan (T52).

create table bimbingan_logbooks (
  id uuid primary key default gen_random_uuid(),
  allocation_id uuid not null,
  student_id uuid not null,
  lecturer_id uuid not null,
  bimbingan_date date not null default current_date,
  progress_stage text not null default 'BAB_1',
  topic text not null,
  notes text,
  feedback text,
  status text not null default 'SUBMITTED',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint logbook_allocation_fk foreign key (allocation_id)
    references allocations (id) on delete cascade,
  constraint logbook_student_fk foreign key (student_id)
    references users (id) on delete cascade,
  constraint logbook_lecturer_fk foreign key (lecturer_id)
    references lecturers (id) on delete cascade,
  constraint logbook_stage_check check (
    progress_stage in ('BAB_1', 'BAB_2', 'BAB_3', 'BAB_4', 'BAB_5', 'SEMPRO', 'SIDANG')
  ),
  constraint logbook_status_check check (
    status in ('SUBMITTED', 'APPROVED', 'REJECTED')
  )
);

create index logbook_allocation_created_idx on bimbingan_logbooks (allocation_id, created_at desc);

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'aksara_app') then
    execute 'grant select, insert, update, delete on bimbingan_logbooks to aksara_app';
  end if;
end
$$;