/**
 * Reset test database.
 * Usage: npx tsx scripts/reset-db.ts --test
 */
import { config } from 'dotenv';
config({ path: '../.env' });
import pg from 'pg';

const url = process.env.TEST_DATABASE_URL_MIGRATION;
if (!url) {
  console.error('TESS_DATABASE_URL_MIGRATION tidak di-set.');
  process.exit(1);
}

const dbName = new URL(url).pathname.slice(1).toLowerCase();
if (!dbName.endsWith('_test')) {
  console.error(`DB harus berakhiran _test: ${dbName}`);
  process.exit(1);
}

const Tables = [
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
  'academic_periods',
  'schema_migrations',
];

const client = new pg.Client({ connectionString: url });
await client.connect();
console.log('Truncating domain tables...');
await client.query('begin');
try {
  for (const t of Tables) {
    await client.query(`drop table if exists public.${t} cascade`);
  }
  await client.query('commit');
  console.log('Done.');
} catch (e) {
  await client.query('rollback');
  console.error('Error:', e);
  process.exit(1);
}
await client.end();