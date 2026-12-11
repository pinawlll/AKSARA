import { env } from '../config/env.js';
import { migrate } from './migrate.js';

// Default: database development. `--test` memakai database test terpisah;
// migration tidak pernah menebak target dan tidak pernah me-reset data.
const useTestDatabase = process.argv.includes('--test');
const label = useTestDatabase ? 'test' : 'development';
const connectionString = useTestDatabase
  ? env.TEST_DATABASE_URL_MIGRATION
  : env.DATABASE_URL_MIGRATION;

try {
  const result = await migrate(connectionString, {
    onApplied: (version) => console.log(`APPLIED ${version}`),
    onSkipped: (version) => console.log(`SKIP    ${version} (sudah diterapkan)`),
  });

  console.log(
    `\nDatabase ${label}: ${result.applied.length} migration baru, ` +
      `${result.skipped.length} sudah diterapkan.`,
  );
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Migration database ${label} gagal: ${message}`);
  process.exitCode = 1;
}
