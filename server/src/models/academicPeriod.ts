export const ACADEMIC_PERIOD_STATUSES = ['ACTIVE', 'CLOSED'] as const;
export type AcademicPeriodStatus = (typeof ACADEMIC_PERIOD_STATUSES)[number];

export interface AcademicPeriod {
  readonly id: string;
  readonly code: string;
  readonly label: string;
  readonly startsOn: string | null;
  readonly endsOn: string | null;
  readonly status: AcademicPeriodStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
}
