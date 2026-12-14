export type NotificationType =
  | 'APPLICATION_SUBMITTED'
  | 'REVISION_REQUESTED'
  | 'DOCUMENT_RESUBMITTED'
  | 'APPLICATION_APPROVED'
  | 'APPLICATION_REJECTED'
  | 'ADVISORY';

export interface NotificationItem {
  readonly id: string;
  readonly type: NotificationType;
  readonly title: string;
  readonly message: string;
  readonly referenceId: string | null;
  readonly isRead: boolean;
  readonly createdAt: string;
}

export interface NotificationListMeta {
  readonly page: number;
  readonly limit: number;
  readonly total: number;
  readonly totalPages: number;
  readonly unreadCount: number;
}

export interface NotificationListPage {
  readonly data: readonly NotificationItem[];
  readonly meta: NotificationListMeta;
}
