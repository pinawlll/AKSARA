-- 9999 — Reset test database (T57 cleanup).
-- Dijalankan sebelum `npm run test` pada CI untuk menjamin DB bersih.
--
-- Usage: psql -h $PGHOST -U $PGUSER -d postgres -f scripts/reset-test-db.sql
-- atau lewat migrate-cli dengan flag --reset-test

-- DROP DATABASE hanya bisa dijalankan dari database lain atau superusar
-- Untuk keamanan, gunakan skrip di bawah ini lewat psql direktori:

-- cat scripts/reset-test-db.sql | psql -h $PGHOST -U $PGUSER postgres

-- Drop tabel domain saja (cekula) untuk reset cepat:
do $$
declare
  r record;
  tables text[];
begin
  tables := ARRAY[
    'sempro_sidang_verification',
    'bimbingan_logbooks',
    'notifications',
    'audit_events',
    'application_documents',
    'applications',
    'allocations',
    'documents',
    'revision_requests',
    'application_events',
    'lecturer_accounts',
    'lecturer_profiles',
    'lecturer_slots',
    'lecturers',
    'users',
    'academic_periods'
  ];
  foreach r in array tables loop
    execute format('drop table if exists public.%I cascade', r);
  end loop;
  -- Reset sequence serial
  execute 'alter sequence if exists users_id_seq restart with 1';
  execute 'alter sequence if exists lecturers_id_seq restart with 1';
  execute 'alter sequence if exists applications_id_seq restart with 1';
  execute 'alter sequence if exists audit_events_id_seq restart with 1';
end
$$;