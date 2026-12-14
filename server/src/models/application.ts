export type ApplicationStatus = 'PENDING' | 'REVISION' | 'APPROVED' | 'REJECTED';

export interface ApplicationListItem {
  readonly id: string;
  readonly studentId: string;
  readonly studentIdentifier: string;
  readonly studentName: string;
  readonly lecturerId: string;
  readonly lecturerCode: string;
  readonly lecturerName: string;
  readonly title: string;
  readonly proposalSummary: string;
  readonly status: ApplicationStatus;
  readonly rejectionReason: string | null;
  readonly rejectedAt: string | null;
  readonly createdAt: string;
}

export interface ApplicationListMeta {
  readonly page: number;
  readonly limit: number;
  readonly total: number;
  readonly totalPages: number;
}

export interface ApplicationListPage {
  readonly data: readonly ApplicationListItem[];
  readonly meta: ApplicationListMeta;
}

export interface ApprovedApplication {
  readonly id: string;
  readonly status: 'APPROVED';
  readonly approvedBy: string;
  readonly approvedAt: string;
}

export interface RejectedApplication {
  readonly id: string;
  readonly status: 'REJECTED';
  readonly rejectionReason: string;
  readonly rejectedBy: string;
  readonly rejectedAt: string;
}

export interface SubmittedApplication {
  readonly id: string;
  readonly studentId: string;
  readonly lecturerId: string;
  readonly title: string;
  readonly proposalSummary: string;
  readonly status: 'PENDING';
  readonly createdAt: string;
}
