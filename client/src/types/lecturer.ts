export interface LecturerQuota {
  readonly id: string;
  readonly lecturerCode: string;
  readonly name: string;
  readonly capacity: number;
  readonly allocated: number;
  readonly remaining: number;
  readonly expertise: readonly string[];
  readonly bio: string | null;
}
