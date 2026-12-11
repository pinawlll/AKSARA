import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Client } from 'pg';

/**
 * Direktori default migration. File harus bernama `NNNN_nama.sql` dengan nomor
 * urut 4 digit; file dijalankan sekali sesuai urutan nama.
 */
export const defaultMigrationsDir = fileURLToPath(new URL('../../migrations/', import.meta.url));

const MIGRATION_FILE_PATTERN = /^\d{4}_[a-z0-9_]+\.sql$/;

/** Kunci advisory agar dua proses migration tidak berjalan bersamaan. Nilainya tetap. */
const MIGRATION_LOCK_KEY = 4_195_407n;

export interface MigrationFile {
  readonly version: string;
  readonly checksum: string;
  readonly sql: string;
}

export interface MigrationResult {
  readonly applied: readonly string[];
  readonly skipped: readonly string[];
}

export interface MigrateOptions {
  readonly dir?: string;
  readonly onApplied?: (version: string) => void;
  readonly onSkipped?: (version: string) => void;
}

async function loadMigrations(dir: string): Promise<MigrationFile[]> {
  const entries = await readdir(dir);
  const versions = entries.filter((name) => MIGRATION_FILE_PATTERN.test(name)).sort();

  if (versions.length === 0) {
    throw new Error(`Tidak ada file migration pada ${dir}.`);
  }

  return Promise.all(
    versions.map(async (version) => {
      const sql = await readFile(join(dir, version), 'utf8');
      const checksum = createHash('sha256').update(sql).digest('hex');
      return { version, checksum, sql };
    }),
  );
}

/**
 * Menerapkan migration yang belum tercatat pada `schema_migrations`.
 *
 * Setiap migration berjalan dalam transaksi sendiri sehingga kegagalan tidak
 * meninggalkan schema setengah jadi. Checksum mencegah file migration yang
 * sudah diterapkan diubah diam-diam (positif: migration terapan immutable).
 */
export async function migrate(
  connectionString: string,
  options: MigrateOptions = {},
): Promise<MigrationResult> {
  const dir = options.dir ?? defaultMigrationsDir;
  const files = await loadMigrations(dir);

  const client = new Client({
    connectionString,
    connectionTimeoutMillis: 5000,
    statement_timeout: 30_000,
  });

  await client.connect();

  const applied: string[] = [];
  const skipped: string[] = [];

  try {
    await client.query('select pg_advisory_lock($1)', [MIGRATION_LOCK_KEY]);

    await client.query(`
      create table if not exists schema_migrations (
        version text primary key,
        checksum text not null,
        applied_at timestamptz not null default now()
      )
    `);

    const existing = await client.query<{ version: string; checksum: string }>(
      'select version, checksum from schema_migrations',
    );
    const appliedChecksums = new Map(existing.rows.map((row) => [row.version, row.checksum]));

    for (const file of files) {
      const previousChecksum = appliedChecksums.get(file.version);

      if (previousChecksum !== undefined) {
        if (previousChecksum !== file.checksum) {
          throw new Error(
            `Migration ${file.version} sudah diterapkan tetapi isinya berubah. ` +
              'Buat migration baru; jangan mengubah migration yang sudah terapan.',
          );
        }
        skipped.push(file.version);
        options.onSkipped?.(file.version);
        continue;
      }

      await client.query('begin');
      try {
        await client.query(file.sql);
        await client.query('insert into schema_migrations (version, checksum) values ($1, $2)', [
          file.version,
          file.checksum,
        ]);
        await client.query('commit');
      } catch (error) {
        await client.query('rollback');
        const reason = error instanceof Error ? error.message : String(error);
        throw new Error(`Migration ${file.version} gagal: ${reason}`, { cause: error });
      }

      applied.push(file.version);
      options.onApplied?.(file.version);
    }
  } finally {
    // Session advisory lock otomatis lepas saat koneksi ditutup; unlock eksplisit
    // hanya kosmetik dan tidak boleh menutupi error sebelumnya.
    await client
      .query('select pg_advisory_unlock($1)', [MIGRATION_LOCK_KEY])
      .catch(() => undefined);
    await client.end();
  }

  return { applied, skipped };
}
