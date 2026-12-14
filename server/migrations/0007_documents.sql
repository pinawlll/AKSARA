-- 0007 — Metadata dokumen privat (T42).
--
-- Infrastruktur penyimpanan dokumen di balik adapter storage lokal privat.
-- Berkas TIDAK disimpan di database dan TIDAK berada di web root: hanya metadata
-- dan `storage_key` acak yang tercatat. Validasi bytes/hash dilakukan di service.
--
-- `status` merepresentasikan state kompensasi lintas sistem (filesystem tidak
-- se-ACID dengan PostgreSQL):
--   STAGED  — metadata dibuat, berkas sedang dipindahkan dari staging.
--   ACTIVE  — berkas sudah berada di lokasi final dan siap diunduh.
--   FAILED  — kompensasi dijalankan; berkas tidak boleh disajikan.
-- Kegagalan di tengah transaksi dibersihkan oleh service (compensation), dan
-- `reconcileDocuments()` menangani record/file yang tersisa setelah crash.

create table documents (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null,
  original_filename text not null,
  mime_type text not null,
  size_bytes integer not null,
  sha256 text not null,
  storage_key text not null,
  status text not null default 'STAGED',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint documents_owner_fk foreign key (owner_user_id)
    references users (id) on update restrict on delete restrict,
  constraint documents_storage_key_unique unique (storage_key),
  constraint documents_status_check
    check (status in ('STAGED', 'ACTIVE', 'FAILED')),
  constraint documents_size_check
    check (size_bytes > 0 and size_bytes <= 10485760),
  constraint documents_sha256_check
    check (sha256 ~ '^[0-9a-f]{64}$'),
  constraint documents_filename_not_blank check (btrim(original_filename) <> ''),
  constraint documents_mime_not_blank check (btrim(mime_type) <> '')
);

create index documents_owner_idx on documents (owner_user_id);

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'aksara_app') then
    execute 'grant select, insert, update, delete on documents to aksara_app';
  end if;
end
$$;
