import { env } from '../config/env.js';
import { seed } from './seed.js';

// Default: database development tanpa reset. `--test` memakai database test.
// `--reset` hanya diterima pada database test (dijaga juga di dalam seed()).
const useTestDatabase = process.argv.includes('--test');
const reset = process.argv.includes('--reset');
const label = useTestDatabase ? 'test' : 'development';
const connectionString = useTestDatabase
  ? env.TEST_DATABASE_URL_MIGRATION
  : env.DATABASE_URL_MIGRATION;

try {
  const result = await seed(connectionString, { reset });
  console.log(
    `Seed database ${label} selesai${reset ? ' (reset)' : ''}: ` +
      `${result.users} pengguna, ${result.lecturers} dosen, ` +
      `${result.lecturerSlots} slot, ${result.applications} pengajuan, ` +
      `${result.allocations} alokasi.`,
  );
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Seed database ${label} gagal: ${message}`);
  process.exitCode = 1;
}
