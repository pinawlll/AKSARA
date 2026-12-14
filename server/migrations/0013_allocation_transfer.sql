-- 0013 — Audit log untuk pengalihan dosen pembimbing (T49).
--
-- Menambah action ALLOCATION_TRANSFERRED pada constraint existing.

alter table audit_events drop constraint audit_action_check;
alter table audit_events add constraint audit_action_check check (
  action in (
    'APPLICATION_SUBMITTED',
    'APPLICATION_APPROVED',
    'APPLICATION_REJECTED',
    'REVISION_REQUESTED',
    'REVISION_RESUBMITTED',
    'DOCUMENT_UPLOADED',
    'LETTER_DOWNLOADED',
    'STUDENT_ACCOUNT_UPDATED',
    'ALLOCATION_TRANSFERRED'
  )
);