import { createApp } from './app.js';
import { env } from './config/env.js';

const SHUTDOWN_TIMEOUT_MS = 10_000;

const app = createApp();
const server = app.listen(env.PORT, () => {
  console.log(`AKSARA API siap di http://localhost:${env.PORT}/api/v1`);
});

let shuttingDown = false;

function shutdown(signal: string): void {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;
  console.log(`Menerima ${signal}, menutup server...`);

  // Jangan biarkan request menggantung tanpa batas (NFR-08).
  const forceExit = setTimeout(() => {
    console.error('Penutupan server melewati batas waktu.');
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  forceExit.unref();

  server.close((error) => {
    if (error) {
      console.error('Gagal menutup server:', error.message);
      process.exit(1);
    }
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
