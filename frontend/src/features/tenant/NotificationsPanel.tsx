import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { queryErrorMessage } from '../../lib/api';
import { formatDateTime } from '../../lib/format';
import {
  useGetNotificationsQuery,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  type EmployeeNotification,
} from '../api/tenantApi';

export function NotificationsPanel() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading, isFetching, refetch } = useGetNotificationsQuery(
    undefined,
    {
      // Por defecto se consulta cada hora mientras la sesión siga abierta.
      // El usuario puede actualizar manualmente cuando lo necesite.
      pollingInterval: 60 * 60 * 1000,
    },
  );
  const [markRead] = useMarkNotificationReadMutation();
  const [markAllRead, { isLoading: markingAll }] =
    useMarkAllNotificationsReadMutation();

  const notifications = data?.items ?? [];
  const unread = data?.unread_count ?? 0;

  async function openNotification(notification: EmployeeNotification) {
    setError(null);
    if (!notification.read_at) {
      try {
        await markRead(notification.id).unwrap();
      } catch (markError) {
        setError(
          queryErrorMessage(
            markError,
            'No se pudo marcar la notificación como leída.',
          ),
        );
      }
    }

    if (notification.entity_type === 'employee_request') {
      navigate('/app/novedades');
      setOpen(false);
      return;
    }
    if (
      notification.entity_type === 'job_profile' ||
      notification.kind.startsWith('job_profile.')
    ) {
      navigate('/app/mi-perfil');
      setOpen(false);
    }
  }

  async function handleMarkAll() {
    setError(null);
    try {
      await markAllRead().unwrap();
    } catch (markError) {
      setError(
        queryErrorMessage(
          markError,
          'No se pudieron marcar las notificaciones como leídas.',
        ),
      );
    }
  }

  return (
    <div className="notifications">
      <button
        type="button"
        className="notifications-toggle"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        aria-controls="notifications-list"
      >
        <span className="notifications-bell" aria-hidden="true">
          ✉
        </span>
        <span>Notificaciones</span>
        {unread > 0 && (
          <span className="notifications-count" aria-label={`${unread} sin leer`}>
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="notifications-panel" id="notifications-list">
          <div className="notifications-head">
            <strong>Notificaciones</strong>
            <div className="row-actions">
              <button
                type="button"
                className="link-button"
                onClick={() => void refetch()}
                disabled={isFetching}
              >
                {isFetching ? 'Actualizando…' : 'Actualizar'}
              </button>
              {unread > 0 && (
                <button
                  type="button"
                  className="link-button"
                  onClick={() => void handleMarkAll()}
                  disabled={markingAll}
                >
                  {markingAll ? 'Marcando…' : 'Marcar todas'}
                </button>
              )}
            </div>
          </div>

          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}

          {isLoading ? (
            <div className="notifications-empty">
              <span className="spinner" aria-hidden="true" />
              Cargando…
            </div>
          ) : notifications.length === 0 ? (
            <p className="notifications-empty">
              No tienes notificaciones por ahora.
            </p>
          ) : (
            <ul className="notifications-items">
              {notifications.map((notification) => (
                <li key={notification.id}>
                  <button
                    type="button"
                    className={`notification-item${
                      notification.read_at ? '' : ' notification-item--unread'
                    }`}
                    onClick={() => void openNotification(notification)}
                  >
                    <span className="notification-title">
                      {notification.title}
                    </span>
                    {notification.message && (
                      <span className="notification-message">
                        {notification.message}
                      </span>
                    )}
                    <span className="notification-date">
                      {formatDateTime(notification.created_at)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
