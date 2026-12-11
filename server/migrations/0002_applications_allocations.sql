-- 0002 — Pengajuan dan alokasi (T06).
--
-- Status bisnis diturunkan dari kolom `decision` + keberadaan baris allocations:
--   REJECTED : applications.decision = 'REJECTED'
--   APPROVED : applications.decision = 'OPEN' dan ada allocation
--   PENDING  : applications.decision = 'OPEN' dan belum ada allocation
--
-- Invariant kapasitas dijaga tanpa counter:
--   * allocations.application_id UNIQUE  -> satu pengajuan maksimal satu alokasi
--   * allocations.student_id UNIQUE      -> satu mahasiswa maksimal satu alokasi
--   * UNIQUE (lecturer_id, slot_no)      -> satu slot maksimal satu alokasi
--   * FK (lecturer_id, slot_no)          -> slot harus benar-benar ada
--   * FK gabungan ke applications        -> mahasiswa/dosen/OPEN harus sama
--   * partial unique index               -> satu pengajuan aktif per mahasiswa

create table applications (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null,
  lecturer_id uuid not null,
  title text not null,
  proposal_summary text not null,
  decision text not null default 'OPEN',
  rejected_by uuid,
  rejected_at timestamptz,
  rejection_reason text,
  created_at timestamptz not null default now(),
  constraint applications_student_fk foreign key (student_id)
    references users (id) on update restrict on delete restrict,
  constraint applications_lecturer_fk foreign key (lecturer_id)
    references lecturers (id) on update restrict on delete restrict,
  constraint applications_rejected_by_fk foreign key (rejected_by)
    references users (id) on update restrict on delete restrict,
  constraint applications_decision_check check (decision in ('OPEN', 'REJECTED')),
  constraint applications_title_length_check
    check (char_length(btrim(title)) between 5 and 200),
  constraint applications_summary_length_check
    check (char_length(btrim(proposal_summary)) between 20 and 5000),
  -- Metadata penolakan wajib lengkap tepat ketika REJECTED; OPEN tidak boleh
  -- menyimpan sisa metadata penolakan.
  constraint applications_rejection_metadata_check check (
    (
      decision = 'OPEN'
      and rejected_by is null
      and rejected_at is null
      and rejection_reason is null
    )
    or (
      decision = 'REJECTED'
      and rejected_by is not null
      and rejected_at is not null
      and rejection_reason is not null
      and char_length(btrim(rejection_reason)) between 3 and 500
    )
  ),
  -- Target FK gabungan dari allocations: identitas + decision harus konsisten.
  constraint applications_identity_decision_unique
    unique (id, student_id, lecturer_id, decision)
);

-- BR-02: satu pengajuan aktif (OPEN mencakup PENDING dan APPROVED) per mahasiswa.
create unique index applications_one_open_per_student
  on applications (student_id)
  where decision = 'OPEN';

create index applications_lecturer_decision_idx
  on applications (lecturer_id, decision);

create index applications_created_at_idx
  on applications (created_at desc);

create table allocations (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null,
  student_id uuid not null,
  lecturer_id uuid not null,
  slot_no integer not null,
  application_decision text not null default 'OPEN',
  approved_by uuid not null,
  approved_at timestamptz not null default now(),
  constraint allocations_application_id_unique unique (application_id),
  constraint allocations_student_id_unique unique (student_id),
  constraint allocations_slot_unique unique (lecturer_id, slot_no),
  constraint allocations_slot_no_check check (slot_no > 0),
  constraint allocations_application_decision_check check (application_decision = 'OPEN'),
  constraint allocations_application_fk foreign key (application_id)
    references applications (id) on update restrict on delete restrict,
  constraint allocations_student_fk foreign key (student_id)
    references users (id) on update restrict on delete restrict,
  constraint allocations_lecturer_fk foreign key (lecturer_id)
    references lecturers (id) on update restrict on delete restrict,
  constraint allocations_approved_by_fk foreign key (approved_by)
    references users (id) on update restrict on delete restrict,
  -- Slot yang ditempati harus ada; FK ini juga mencegah penghapusan slot terisi.
  constraint allocations_slot_fk foreign key (lecturer_id, slot_no)
    references lecturer_slots (lecturer_id, slot_no)
    on update restrict on delete restrict,
  -- Alokasi harus menunjuk pengajuan OPEN dengan mahasiswa dan dosen yang sama,
  -- sehingga pengajuan REJECTED tidak mungkin memiliki alokasi.
  constraint allocations_application_consistency_fk
    foreign key (application_id, student_id, lecturer_id, application_decision)
    references applications (id, student_id, lecturer_id, decision)
    on update restrict on delete restrict
);

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'aksara_app') then
    execute 'grant select, insert, update, delete on applications, allocations to aksara_app';
  end if;
end
$$;
