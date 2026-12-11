import { defineConfig } from 'vitest/config';

/**
 * Test integrasi memakai satu database PostgreSQL test bersama. File test
 * dijalankan berurutan agar reset fixture (TRUNCATE) tidak bertabrakan dengan
 * transaksi file lain; setiap kasus tetap memakai transaksi + rollback sendiri.
 */
export default defineConfig({
  test: {
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 60_000,
  },
});
