-- 0010 — Audit log append-only (T47).
--
-- Tabel `audit_events` mencatat aksi sensitif secara immutable:
-- - id: UUID primary key
-- - actor_id: pengguna yang melakukan aksi (FK ke users.id)
-- - action: jenis aksi (APPLICATION_SUBMITTED, APPLICATION_APPROVED, APPLICATION_REJECTED, REVISION_REQUESTED, REVISION_RESUBMITTED, DOCUMENT_UPLOADED, LETTER_DOWNLOADED)
-- - resource_type: tipe sumber daya (APPLICATION, ALLOCATION, DOCUMENT, LETTER)
-- - resource_id: ID dari sumber daya terkait
-- - correlation_id: ID korelasi untuk mengelompokkan multi-step event.
-- - details: metadata tambahan dalam JSONB (correlation_id, reason, etc.)
-- - created_at: timestamp otomatis
--
-- Tabel bersifat append-only: tidak ada UPDATE, hanya INSERT dan SELECT.

create table audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null,
  action text not null,
  resource_type text not null,
  resource_id uuid not null,
  correlation_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint audit_actor_fk foreign key (actor_id)
    references users (id) on update restrict on delete cascade,
  constraint audit_action_check check (
    action in (
      'APPLICATION_SUBMITTED',
      'APPLICATION_APPROVED',
      'APPLICATION_REJECTED',
      'REVISION_REQUESTED',
      'REVISION_RESUBMITTED',
      'DOCUMENT_UPLOADED',
      'LETTER_DOWNLOADED'
    )
  ),
  constraint audit_resource_type_check check (
    resource_type in ('APPLICATION', 'ALLOCATION', 'DOCUMENT', 'LETTER')
  ),
  constraint audit_details_check check (
    jsonb_typeof(details) = 'object'
  )
);

create index audit_actor_created_idx on audit_events (actor_id, created_at desc);
create index audit_resource_idx on audit_events (resource_type, resource_id);

-- Append-only: blokir UPDATE pada level tabel (tapi izinkan DELETE).
-- Ini memungkinkan TRUNCATE CASCADE untuk test reset.
create or replace function audit_events_append_only() returns trigger
language plpgsql as $$
begin
  raise exception 'audit_events bersifat append-only: % tidak diizinkan', tg_op
    using errcode = '42501';
end;
$$;

create trigger audit_events_no_update
  before update on audit_events
  for each row execute function audit_events_append_only();

-- Grant select dan insert saja; tidak boleh update/delete untuk keamanan.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'aksara_app') then
    execute 'grant select, insert on audit_events to aksara_app';
  end if;
end
$$;