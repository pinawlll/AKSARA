import { describe, expect, it } from 'vitest';

import { ApiError } from '../../src/errors/ApiError.js';
import type { PublicUser } from '../../src/models/user.js';
import { assertCanAccessApplication, canAccessApplication } from '../../src/services/ownership.js';

const studentA: PublicUser = {
  id: '00000000-0000-4000-8000-0000000000a1',
  identifier: '2210001',
  name: 'Mahasiswa A',
  role: 'STUDENT',
};

const studentB: PublicUser = {
  id: '00000000-0000-4000-8000-0000000000b2',
  identifier: '2210002',
  name: 'Mahasiswa B',
  role: 'STUDENT',
};

const kaprodi: PublicUser = {
  id: '00000000-0000-4000-8000-0000000000c3',
  identifier: 'kaprodi',
  name: 'Kaprodi',
  role: 'KAPRODI',
};

const applicationA = { studentId: studentA.id };

describe('ownership pengajuan', () => {
  it('mahasiswa dapat mengakses pengajuannya sendiri', () => {
    expect(canAccessApplication(studentA, applicationA)).toBe(true);
    expect(() => assertCanAccessApplication(studentA, applicationA)).not.toThrow();
  });

  it('mahasiswa tidak dapat mengakses pengajuan mahasiswa lain (404, tanpa bocor)', () => {
    expect(canAccessApplication(studentB, applicationA)).toBe(false);

    let caught: unknown;
    try {
      assertCanAccessApplication(studentB, applicationA);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ApiError);
    expect(caught).toMatchObject({ statusCode: 404, code: 'NOT_FOUND' });
  });

  it('Kaprodi dapat mengakses pengajuan mahasiswa mana pun', () => {
    expect(canAccessApplication(kaprodi, applicationA)).toBe(true);
    expect(() => assertCanAccessApplication(kaprodi, applicationA)).not.toThrow();
  });
});
