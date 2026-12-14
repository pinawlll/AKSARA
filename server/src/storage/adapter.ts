import { randomUUID } from 'node:crypto';
import { mkdir, writeFile, readFile, unlink, stat, rename } from 'node:fs/promises';
import { join } from 'node:path';

import { ApiError } from '../errors/ApiError.js';

/**
 * Storage privat untuk dokumen.
 *
 * Berkas TIDAK boleh berada di web root dan TIDAK boleh disajikan statis oleh
 * Express. `storageKey` selalu dihasilkan server sebagai UUID; nilainya juga
 * divalidasi ulang sebelum dipakai membentuk path agar data DB yang rusak atau
 * dimanipulasi tidak dapat membaca/menulis di luar direktori privat
 * (path traversal).
 */
export interface StorageAdapter {
  uploadStaging(buffer: Buffer): Promise<string>;
  finalizeStaging(key: string): Promise<void>;
  download(key: string): Promise<Buffer>;
  remove(key: string): Promise<void>;
  exists(key: string): Promise<boolean>;
  cleanupStaging(key: string): Promise<void>;
}

const STORAGE_KEY_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function isValidStorageKey(key: string): boolean {
  return STORAGE_KEY_PATTERN.test(key);
}

function assertValidStorageKey(key: string): void {
  if (!isValidStorageKey(key)) {
    throw new ApiError(400, 'INVALID_STORAGE_KEY', 'Kunci penyimpanan dokumen tidak valid.');
  }
}

export class LocalStorageAdapter implements StorageAdapter {
  constructor(private readonly basePath: string) {}

  private finalPath(key: string): string {
    assertValidStorageKey(key);
    return join(this.basePath, key);
  }

  private stagingPath(key: string): string {
    assertValidStorageKey(key);
    return join(this.basePath, `.staging_${key}`);
  }

  async uploadStaging(buffer: Buffer): Promise<string> {
    const key = randomUUID();
    await mkdir(this.basePath, { recursive: true });
    await writeFile(this.stagingPath(key), buffer);
    return key;
  }

  async finalizeStaging(key: string): Promise<void> {
    await rename(this.stagingPath(key), this.finalPath(key));
  }

  async download(key: string): Promise<Buffer> {
    try {
      return await readFile(this.finalPath(key));
    } catch (error) {
      if (isErrno(error, 'ENOENT')) {
        throw new ApiError(404, 'FILE_NOT_FOUND', 'Berkas fisik tidak ditemukan.');
      }
      throw error;
    }
  }

  async remove(key: string): Promise<void> {
    try {
      await unlink(this.finalPath(key));
    } catch (error) {
      if (!isErrno(error, 'ENOENT')) throw error;
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      await stat(this.finalPath(key));
      return true;
    } catch {
      return false;
    }
  }

  async cleanupStaging(key: string): Promise<void> {
    try {
      await unlink(this.stagingPath(key));
    } catch (error) {
      if (!isErrno(error, 'ENOENT')) throw error;
    }
  }
}

function isErrno(error: unknown, code: string): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === code
  );
}
