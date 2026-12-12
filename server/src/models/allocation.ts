export interface AllocationListItem {
  readonly id: string;
  readonly applicationId: string;
  readonly studentId: string;
  readonly studentIdentifier: string;
  readonly studentName: string;
  readonly lecturerId: string;
  readonly lecturerCode: string;
  readonly lecturerName: string;
  readonly title: string;
  readonly slotNo: number;
  readonly approvedBy: string;
  readonly approverName: string;
  readonly approvedAt: string;
}

export interface AllocationListPage {
  readonly data: readonly AllocationListItem[];
  readonly meta: {
    readonly page: number;
    readonly limit: number;
    readonly total: number;
    readonly totalPages: number;
  };
}
