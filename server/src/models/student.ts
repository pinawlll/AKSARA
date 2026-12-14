export interface StudentAccountItem {
  readonly id: string;
  readonly identifier: string;
  readonly name: string;
  readonly role: 'STUDENT';
  readonly isActive: boolean;
  readonly createdAt: string;
}

export interface StudentAccountListMeta {
  readonly page: number;
  readonly limit: number;
  readonly total: number;
  readonly totalPages: number;
}

export interface StudentAccountListPage {
  readonly data: readonly StudentAccountItem[];
  readonly meta: StudentAccountListMeta;
}
