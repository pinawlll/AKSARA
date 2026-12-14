import type { ApplicationStatus } from '../../types/application';

const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  PENDING: 'Menunggu',
  REVISION: 'Perlu Revisi',
  APPROVED: 'Disetujui',
  REJECTED: 'Ditolak',
};

export function applicationStatusLabel(status: ApplicationStatus): string {
  return APPLICATION_STATUS_LABELS[status];
}
