import { describe, expect, it } from 'vitest';

import { dashboardPathForRole, isUserRole, roleLabel } from '../src/features/auth/roles';
import type { UserRole } from '../src/types/auth';

const lecturerRole = 'LECTURER' as unknown as UserRole;

describe('role Dosen Pembimbing', () => {
  it('recognized, labeled, and never routed to the Mahasiswa dashboard', () => {
    expect(isUserRole('LECTURER')).toBe(true);
    expect(roleLabel(lecturerRole)).toBe('Dosen Pembimbing');
    expect(dashboardPathForRole(lecturerRole)).toBe('/dosen');
  });
});
