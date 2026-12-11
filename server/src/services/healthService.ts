export interface HealthStatus {
  readonly status: 'ok';
}

/**
 * Status layanan. Sengaja tidak menyertakan detail konfigurasi atau versi
 * dependency agar endpoint publik tidak membocorkan informasi internal.
 */
export function getHealthStatus(): HealthStatus {
  return { status: 'ok' };
}
