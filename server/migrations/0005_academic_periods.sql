-- 0005 — Manajemen periode akademik (T40).
-- Tabel periode akademik akademik; satu periode aktif; backfill data lama ke LEGACY.
-- LEGACY adalah periode idempotent; tidak dapat diaktifkan/ditutup.

create table academic_periods (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label text not null,
  starts_on date,
  ends_on date,
  status text not null default 'CLOSED',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint academic_periods_status_check check (status in ('ACTIVE','CLOSED')),
  constraint academic_periods_dates_check check (
    (status = 'ACTIVE' and starts_on is not null and ends_on is not null)
    or (status = 'CLOSED' and starts_on is not null and ends_on is not null)
    or (status = 'CLOSED' and starts_on is null and ends_on is null)
  )
);

-- Insert periode LEGACY (tidak boleh diubah/dihapus oleh role runtime)
do $$
begin
  insert into academic_periods (id, code, label, status)
  values ('00000000-0000-4000-8000-000000000999', 'LEGACY', 'Periode sebelum manajemen periode akademik resmi', 'CLOSED')
  on conflict (id) do nothing;
end
$$;

-- Partial unique index: hanya boleh satu periode dengan status ACTIVE
create unique index academic_periods_one_active on academic_periods (status) where status='ACTIVE';

-- Tambahkan period_id ke applications
alter table applications add column period_id uuid not null default '00000000-0000-4000-8000-000000000999';

-- FK ke academic_periods
alter table applications add constraint applications_period_fk
  foreign key (period_id) references academic_periods(id) on update restrict on delete restrict;

-- Index untuk query periode
create index applications_period_idx on applications (period_id);

-- Grant aksara_app
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'aksara_app') then
    execute 'grant select, insert, update, delete on academic_periods to aksara_app';
  end if;
end
$$;