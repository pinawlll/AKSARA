-- 0015 — Lampiran dokumen revisi bimbingan (T53).

alter table bimbingan_logbooks
  add column document_id uuid references documents (id) on delete set null;

create index logbook_document_idx on bimbingan_logbooks (document_id);
