import { config as loadDotenv } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

// `.env` berada di root repository, satu tingkat di atas folder server/.
// dotenv tidak melempar error bila file tidak ada; pada test/CI nilai dapat
// berasal dari environment proses.
loadDotenv({ path: fileURLToPath(new URL('../../../.env', import.meta.url)), quiet: true });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.string().url(),
  DATABASE_URL_MIGRATION: z.string().url(),
  TEST_DATABASE_URL: z.string().url(),
  TEST_DATABASE_URL_MIGRATION: z.string().url(),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  // Secret harus acak kuat (>= 32 karakter); jangan pernah mencetak nilainya.
  JWT_SECRET: z.string().min(32),
  JWT_ISSUER: z.string().min(1).default('aksara'),
  JWT_AUDIENCE: z.string().min(1).default('aksara-web'),
  JWT_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(900),
  // Path direktori privat untuk penyimpanan dokumen. Harus di luar public web root.
  STORAGE_PATH: z.string().default('document'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // Jangan pernah mencetak nilai mentah: pesan error hanya menyebut nama field
  // agar password pada DATABASE_URL tidak bocor ke log.
  const fields = [...new Set(parsed.error.issues.map((issue) => issue.path.join('.')))].join(', ');
  throw new Error(
    `Konfigurasi environment tidak valid pada: ${fields}. ` +
      'Periksa .env terhadap .env.example (lihat README).',
  );
}

export const env = parsed.data;

/** Daftar origin yang diizinkan CORS, dipisahkan koma pada `CORS_ORIGIN`. */
export const corsOrigins = env.CORS_ORIGIN.split(',')
  .map((origin) => origin.trim())
  .filter((origin) => origin.length > 0);
