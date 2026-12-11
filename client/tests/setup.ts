import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

/**
 * Setelah setiap test: lepas DOM, hapus storage, dan kembalikan global stub.
 * Test T11 juga menegaskan storage tetap kosong setelah login.
 */
afterEach(() => {
  cleanup();
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.unstubAllGlobals();
});
