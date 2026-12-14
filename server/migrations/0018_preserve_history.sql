-- 0018 — Pertahankan histori domain saat parent dinonaktifkan/dihapus.
--
-- Versi sebelumnya memakai ON DELETE CASCADE/SET NULL pada histori revisi,
-- audit, notifikasi, bimbingan, dan readiness. Perubahan ini hanya mengganti
-- aksi FK; tidak menghapus atau mengubah row. Account lifecycle harus memakai
-- is_active/penutupan assignment, bukan DELETE.

alter table application_documents
  drop constraint app_docs_application_fk,
  add constraint app_docs_application_fk foreign key (application_id)
    references applications (id) on update restrict on delete restrict;

alter table revision_requests
  drop constraint rev_req_application_fk,
  add constraint rev_req_application_fk foreign key (application_id)
    references applications (id) on update restrict on delete restrict;

alter table application_events
  drop constraint app_events_application_fk,
  add constraint app_events_application_fk foreign key (application_id)
    references applications (id) on update restrict on delete restrict;

alter table notifications
  drop constraint notif_user_fk,
  add constraint notif_user_fk foreign key (user_id)
    references users (id) on update restrict on delete restrict;

alter table audit_events
  drop constraint audit_actor_fk,
  add constraint audit_actor_fk foreign key (actor_id)
    references users (id) on update restrict on delete restrict;

alter table bimbingan_logbooks
  drop constraint logbook_allocation_fk,
  add constraint logbook_allocation_fk foreign key (allocation_id)
    references allocations (id) on update restrict on delete restrict,
  drop constraint logbook_student_fk,
  add constraint logbook_student_fk foreign key (student_id)
    references users (id) on update restrict on delete restrict,
  drop constraint logbook_lecturer_fk,
  add constraint logbook_lecturer_fk foreign key (lecturer_id)
    references lecturers (id) on update restrict on delete restrict,
  drop constraint bimbingan_logbooks_document_id_fkey,
  add constraint logbook_document_fk foreign key (document_id)
    references documents (id) on update restrict on delete restrict;

alter table sempro_sidang_verification
  drop constraint sempro_sidang_verification_allocation_id_fkey,
  add constraint sempro_sidang_allocation_fk foreign key (allocation_id)
    references allocations (id) on update restrict on delete restrict,
  drop constraint sempro_sidang_verification_student_id_fkey,
  add constraint sempro_sidang_student_fk foreign key (student_id)
    references users (id) on update restrict on delete restrict,
  drop constraint sempro_sidang_verification_lecturer_id_fkey,
  add constraint sempro_sidang_lecturer_fk foreign key (lecturer_id)
    references lecturers (id) on update restrict on delete restrict,
  drop constraint sempro_sidang_verification_sempro_reviewed_by_fkey,
  add constraint sempro_sidang_sempro_reviewer_fk foreign key (sempro_reviewed_by)
    references users (id) on update restrict on delete restrict,
  drop constraint sempro_sidang_verification_sidang_reviewed_by_fkey,
  add constraint sempro_sidang_sidang_reviewer_fk foreign key (sidang_reviewed_by)
    references users (id) on update restrict on delete restrict;
