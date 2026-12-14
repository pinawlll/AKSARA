export type ReadinessStatus = 'PENDING' | 'READY' | 'NOT_READY';

export interface SemproSidangVerificationItem {
  readonly id: string;
  readonly allocationId: string;
  readonly studentId: string;
  readonly lecturerId: string;
  readonly semproStatus: ReadinessStatus;
  readonly sidangStatus: ReadinessStatus;
  readonly semproNotes: string | null;
  readonly sidangNotes: string | null;
  readonly semproReviewedBy: string | null;
  readonly sidangReviewedBy: string | null;
  readonly semproReviewedAt: string | null;
  readonly sidangReviewedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}
