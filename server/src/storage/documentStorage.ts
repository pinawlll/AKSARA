import { resolve } from 'node:path';

import { env } from '../config/env.js';
import { LocalStorageAdapter } from './adapter.js';

/**
 * Instance storage dokumen bersama untuk runtime dan test.
 *
 * `STORAGE_PATH` harus menunjuk direktori privat di luar web root. Path
 * di-resolve terhadap cwd proses (root workspace/server saat `npm run dev`).
 */
export const documentStorage = new LocalStorageAdapter(resolve(env.STORAGE_PATH));
