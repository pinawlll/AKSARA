export interface LecturerQuotaSnapshot {
  readonly id: string;
  readonly lecturerCode: string;
  readonly name: string;
  readonly capacity: number;
  readonly allocated: number;
  readonly expertise: readonly string[];
  readonly bio: string | null;
}

export interface LecturerQuota extends LecturerQuotaSnapshot {
  readonly remaining: number;
}

export interface LecturerListInput {
  readonly search?: string | undefined;
  readonly expertise?: string | undefined;
  readonly page?: number | undefined;
  readonly limit?: number | undefined;
}

export interface LecturerListMeta {
  readonly page: number;
  readonly limit: number;
  readonly total: number;
  readonly totalPages: number;
}

export interface LecturerListPage {
  readonly data: readonly LecturerQuota[];
  readonly meta: LecturerListMeta;
}
