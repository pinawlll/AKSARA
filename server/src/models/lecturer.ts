export interface LecturerQuotaSnapshot {
  readonly id: string;
  readonly lecturerCode: string;
  readonly name: string;
  readonly capacity: number;
  readonly allocated: number;
}

export interface LecturerQuota extends LecturerQuotaSnapshot {
  readonly remaining: number;
}
