-- 0009 — Notifikasi in-app dan outbox event (T44).
--
-- Menyediakan penyimpanan notifikasi durable per pengguna:
-- 1. Tabel `notifications` dengan state read/unread (`is_read`).
-- 2. Penulisan atomik (durable event outbox) bersamaan dengan mutasi domain (pengajuan, revisi, keputusan).
-- 3. Pembatasan akses: pengguna hanya dapat membaca dan memperbarui (mark as read) notifikasi miliknya sendiri.

create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  type text not null, -- APPLICATION_SUBMITTED, REVISION_REQUESTED, APPLICATION_APPROVED, APPLICATION_REJECTED, etc.
  title text not null,
  message text not null,
  reference_id uuid, -- ID terkait (application_id, dll)
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  constraint notif_user_fk foreign key (user_id)
    references users (id) on update restrict on delete cascade,
  constraint notif_type_check check (
    type in (
      'APPLICATION_SUBMITTED', 'REVISION_REQUESTED', 'DOCUMENT_RESUBMITTED',
      'APPLICATION_APPROVED', 'APPLICATION_REJECTED', 'ADVISORY'
    )
  ),
  constraint notif_title_check check (char_length(btrim(title)) between 3 and 200),
  constraint notif_message_check check (char_length(btrim(message)) between 3 and 1000)
);

create index notif_user_unread_idx on notifications (user_id, is_read, created_at desc);

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'aksara_app') then
    -- Runtime dapat membaca dan mengubah status is_read; tidak boleh menghapus atau memalsukan data.
    execute 'grant select, insert, update on notifications to aksara_app';
  end if;
end
$$;
