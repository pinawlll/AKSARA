-- 0008 — Lampiran proposal, revisi, dan tracking riwayat pengajuan (T43).
--
-- Additive. Tidak mengubah decision OPEN/REJECTED, alokasi, atau constraint kuota.
-- Status tampilan turunan: REJECTED / APPROVED / REVISION / PENDING.
-- `REVISION` terjadi bila ada revision request PENDING pada pengajuan OPEN tanpa
-- alokasi. Approve/reject diblokir sampai revisi terselesaikan.

create table application_documents (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null,
  document_id uuid not null,
  version integer not null,
  doc_type text not null default 'PROPOSAL',
  created_by uuid not null,
  created_at timestamptz not null default now(),
  constraint app_docs_application_fk foreign key (application_id)
    references applications (id) on update restrict on delete cascade,
  constraint app_docs_document_fk foreign key (document_id)
    references documents (id) on update restrict on delete restrict,
  constraint app_docs_creator_fk foreign key (created_by)
    references users (id) on update restrict on delete restrict,
  constraint app_docs_type_check check (doc_type in ('PROPOSAL', 'REVISION', 'SUPPORTING')),
  constraint app_docs_version_check check (version > 0),
  constraint app_docs_version_unique unique (application_id, version),
  constraint app_docs_document_unique unique (document_id)
);

create table revision_requests (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null,
  requested_by uuid not null,
  reason text not null,
  status text not null default 'PENDING',
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid,
  constraint rev_req_application_fk foreign key (application_id)
    references applications (id) on update restrict on delete cascade,
  constraint rev_req_requested_by_fk foreign key (requested_by)
    references users (id) on update restrict on delete restrict,
  constraint rev_req_resolved_by_fk foreign key (resolved_by)
    references users (id) on update restrict on delete restrict,
  constraint rev_req_status_check check (status in ('PENDING', 'RESOLVED', 'CANCELLED')),
  constraint rev_req_reason_check check (char_length(btrim(reason)) between 3 and 1000),
  constraint rev_req_resolution_check check (
    (status = 'PENDING' and resolved_at is null and resolved_by is null)
    or (status in ('RESOLVED', 'CANCELLED') and resolved_at is not null and resolved_by is not null)
  )
);

create table application_events (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null,
  actor_id uuid not null,
  event_type text not null,
  details text,
  created_at timestamptz not null default now(),
  constraint app_events_application_fk foreign key (application_id)
    references applications (id) on update restrict on delete cascade,
  constraint app_events_actor_fk foreign key (actor_id)
    references users (id) on update restrict on delete restrict,
  constraint app_events_type_check check (
    event_type in (
      'DOCUMENT_UPLOADED', 'REVISION_REQUESTED', 'DOCUMENT_RESUBMITTED',
      'APPROVED', 'REJECTED', 'REVISION_CANCELLED'
    )
  )
);

create index app_docs_app_idx on application_documents (application_id);
create index rev_req_app_status_idx on revision_requests (application_id, status);
create index app_events_app_idx on application_events (application_id, created_at);

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'aksara_app') then
    -- Versi dan event bersifat append-only: runtime tidak mendapat UPDATE/DELETE.
    execute 'grant select, insert on application_documents, application_events to aksara_app';
    -- Revision request perlu UPDATE untuk resolve/cancel, tetapi tidak DELETE.
    execute 'grant select, insert, update on revision_requests to aksara_app';
  end if;
end
$$;
