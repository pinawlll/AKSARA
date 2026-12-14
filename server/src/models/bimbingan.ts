export interface BimbinganLogbookItem {
  readonly id: string;
  readonly allocationId: string;
  readonly studentId: string;
  readonly lecturerId: string;
  readonly bimbinganDate: string;
  readonly progressStage: string;
  readonly topic: string;
  readonly notes: string | null;
  readonly feedback: string | null;
  readonly status: 'SUBMITTED' | 'APPROVED' | 'REJECTED';
  readonly documentId: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}
