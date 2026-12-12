import { execSync } from 'node:child_process';
import { config as loadDotenv } from 'dotenv';
import { fileURLToPath } from 'node:url';

loadDotenv({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });

const repoRoot = fileURLToPath(new URL('..', import.meta.url));

/**
 * E2E selalu mulai dari fixture seed yang bersih pada database test.
 *
 * Reset ditolak oleh seed() bila nama database tidak berakhiran `_test`, jadi
 * database development tidak mungkin terhapus.
 */
export default function globalSetup(): void {
  const env = { ...process.env, NODE_ENV: 'test' };
  execSync('npm run db:migrate:test --workspace server', {
    cwd: repoRoot,
    stdio: 'inherit',
    env,
  });
  execSync('npm run db:reset:test --workspace server', {
    cwd: repoRoot,
    stdio: 'inherit',
    env,
  });
}
