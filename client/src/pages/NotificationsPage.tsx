import { toast } from '../components/Toast';
import { Breadcrumb, Button, Panel, StatusBadge } from '../components/ui';
import { useAuth } from '../features/auth/AuthContext';
import { dashboardPathForRole } from '../features/auth/roles';
import { useApiSimple } from '../hooks/useApi';
import {
  ApiClientError,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationItem,
} from '../services/api';

export function NotificationsPage() {
  const { user, token } = useAuth();
  const homePath = user ? dashboardPathForRole(user.role) : '/login';

  const {
    data: items,
    isLoading,
    error,
    refetch,
  } = useApiSimple<NotificationItem[]>(async () => {
    if (token === null) return [];
    return fetchNotifications(token);
  }, []);

  const unreadCount = items.filter((item) => !item.isRead).length;

  async function handleMarkRead(id: string): Promise<void> {
    if (token === null) return;
    try {
      await markNotificationRead(token, id);
      await refetch();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Gagal memperbarui notifikasi.', 'error');
    }
  }

  async function handleMarkAllRead(): Promise<void> {
    if (token === null) return;
    try {
      await markAllNotificationsRead(token);
      toast('Semua notifikasi ditandai sudah dibaca.');
      await refetch();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Gagal memperbarui notifikasi.', 'error');
    }
  }

  return (
    <section className="page-section" aria-label="Notifikasi">
      <Breadcrumb items={[{ label: 'Beranda', to: homePath }, { label: 'Notifikasi' }]} />
      <header className="page-header">
        <h1 className="page-title">Notifikasi</h1>
        <p className="page-lead">
          Pembaruan status pengajuan, catatan revisi, dan aktivitas bimbingan Anda.
        </p>
      </header>

      <div className="page-actions" style={{ justifyContent: 'space-between' }}>
        <span className="form__hint">Belum dibaca: {unreadCount}</span>
        <Button
          variant="ghost"
          disabled={unreadCount === 0}
          onClick={() => void handleMarkAllRead()}
        >
          Tandai Semua Dibaca
        </Button>
      </div>

      {isLoading ? (
        <p className="loading-note">Memuat notifikasi…</p>
      ) : error ? (
        <p className="error-note" role="alert">
          {error}
        </p>
      ) : (
        <Panel>
          {items.length === 0 ? (
            <p className="panel__placeholder">Belum ada notifikasi.</p>
          ) : (
            <ul className="data-list">
              {items.map((item) => (
                <li key={item.id}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '0.75rem',
                    }}
                  >
                    <strong>{item.title}</strong>
                    <StatusBadge status={item.isRead ? 'APPROVED' : 'PENDING'} />
                  </div>
                  <p>{item.body}</p>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '0.75rem',
                    }}
                  >
                    <span className="form__hint">
                      {new Date(item.createdAt).toLocaleString('id-ID')}
                    </span>
                    {!item.isRead ? (
                      <Button variant="ghost" onClick={() => void handleMarkRead(item.id)}>
                        Tandai Dibaca
                      </Button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}
    </section>
  );
}
