import { useExitFollowUpQuery } from './exitFollowUpApi';
import { useAppSelector } from '../../app/hooks';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { queryErrorMessage } from '../../lib/api';
import { formatDateTime } from '../../lib/format';
import {
  tenantApi,
  useGetNotificationsQuery,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  type EmployeeNotification,
} from '../api/tenantApi';

const api = tenantApi.injectEndpoints({
  endpoints: (b) => ({
    mySstDeadlines: b.query<
      {
        items: {
          id: string;
          title: string;
          kind:
            | 'plan'
            | 'training'
            | 'committee'
            | 'inspection'
            | 'emergency'
            | 'improvement';
          days: number;
          due: string;
          year: number;
        }[];
      },
      { tenant: string; user: string }
    >({
      query: () => '/v1/tenant/sst/my-deadlines',
      providesTags: ['SstManagement'],
      keepUnusedDataFor: 0,
    }),
  }),
});
export function NotificationsPanel() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading, isFetching, refetch } = useGetNotificationsQuery(
    undefined,
    {
      // Se actualiza sola: cada minuto con el panel abierto, cada hora si está
      // cerrado, y al recuperar foco o conexión.
      pollingInterval: open ? 60 * 1000 : 60 * 60 * 1000,
      refetchOnFocus: true,
      refetchOnReconnect: true,
    },
  );
  const ctx = useAppSelector((s) => s.auth.context);
  const enabled =
    !!ctx?.tenant_id && !!ctx.user_id && ctx.permissions.includes('sst.read');
  const canFollow = enabled && ctx.permissions.includes('sst.manage') && ctx.permissions.includes('employee.read');
  const exits = useExitFollowUpQuery(
    { tenant: ctx?.tenant_id ?? '', user: ctx?.user_id ?? '' },
    { skip: !open || !canFollow, refetchOnMountOrArgChange: true },
  );
  const [exitLimit, setExitLimit] = useState(5);
  const pending = exits.currentData?.items ?? [];
  const examLabels: Record<string, string> = {
    missing: 'Sin registro visible', pending: 'Pendiente',
    scheduled: 'Programado', pending_result: 'Resultado pendiente',
  };
  function openExit(id: string, medical: boolean, date: string) {
    const params = new URLSearchParams(
      medical ? { seccion: 'emo' } : { tab: 'returns' },
    );
    params.set('egreso', id);
    if (/^\d{4}/.test(date)) params.set('year', date.slice(0, 4));
    navigate(
      `${medical ? '/app/sst/salud' : '/app/sst/operacion/epp'}?${params.toString()}`,
    );
    setOpen(false);
  }
  const deadlines = api.useMySstDeadlinesQuery(
    { tenant: ctx?.tenant_id ?? '', user: ctx?.user_id ?? '' },
    {
      skip: !enabled,
      pollingInterval: open ? 60000 : 3600000,
      refetchOnFocus: true,
      refetchOnReconnect: true,
    },
  );
  const refresh = deadlines.refetch;
  useEffect(() => {
    if (open && enabled) void refresh();
  }, [open, enabled, refresh]);
  const tasks =
    enabled && !deadlines.isError ? (deadlines.currentData?.items ?? []) : [];
  const [markRead] = useMarkNotificationReadMutation();
  const [markAllRead, { isLoading: markingAll }] =
    useMarkAllNotificationsReadMutation();

  useEffect(() => {
    if (open) void refetch();
  }, [open, refetch]);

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
      return;
    }
    if (
      notification.entity_type === 'compliance_instance' ||
      notification.kind.startsWith('compliance.')
    ) {
      if (
        notification.entity_type === 'compliance_instance' &&
        notification.entity_id
      ) {
        navigate(`/app/cumplimiento?obligacion=${notification.entity_id}`);
      } else if (notification.entity_type === 'sexual_harassment_report') {
        navigate('/app/comites?seccion=convivencia&vista=gestion&canal=1');
      } else {
        navigate('/app/cumplimiento');
      }
      setOpen(false);
      return;
    }
    if (notification.entity_type === 'sexual_harassment_report') {
      navigate('/app/comites?seccion=convivencia&vista=gestion&canal=1');
      setOpen(false);
      return;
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
        {tasks.length > 0 && (
          <span
            className="notifications-count"
            aria-label={tasks.length + ' acciones SST pendientes'}
          >
            SST {tasks.length}
          </span>
        )}
        {unread > 0 && (
          <span
            className="notifications-count"
            aria-label={`${unread} sin leer`}
          >
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          className="notifications-panel"
          id="notifications-list"
          style={{ maxHeight: '75dvh', overflowY: 'auto' }}
        >
          <div className="notifications-head">
            <strong>Notificaciones</strong>
            <div className="row-actions">
              {isFetching && !isLoading && (
                <span className="table-secondary" role="status">
                  Actualizando…
                </span>
              )}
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

          {enabled && deadlines.isError && (
            <button type="button" onClick={() => void refresh()}>
              Reintentar avisos SST
            </button>
          )}
          {canFollow && (
            <section aria-label="Egresos pendientes">
              <strong>Egresos pendientes</strong>
              {exits.isError ? (
                <p role="alert">No se pudieron consultar los egresos. <button type="button" onClick={() => exits.refetch()}>Reintentar</button></p>
              ) : !exits.currentData ? <p role="status">Consultando egresos…</p> : (
                <>
                  <span> · {pending.length}</span>
                  <ul className="notifications-items">
                    {pending.slice(0, exitLimit).map(worker => (
                      <li key={worker.id}>
                        <span id={`exit-${worker.id}`}><strong>{worker.name}</strong> · {worker.date}</span>
                        {(worker.units > 0 || worker.clearance_pending) && (
                          <button type="button" className="notification-item" aria-describedby={`exit-${worker.id}`} onClick={() => openExit(worker.id, false, worker.date)}>
                            {worker.units > 0 ? 'Devolver EPP · ' + worker.units + ' ud.' : 'Revisar paz y salvo SST'}
                          </button>
                        )}
                        {ctx?.permissions.includes('sst.medical.read') && worker.exam && examLabels[worker.exam] && (
                          <button type="button" className="notification-item" aria-describedby={`exit-${worker.id}`} onClick={() => openExit(worker.id, true, worker.date)}>
                            Examen de egreso · {examLabels[worker.exam]}
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                  {pending.length > exitLimit && <button type="button" onClick={() => setExitLimit(n => n + 10)}>Ver más egresos</button>}
                </>
              )}
            </section>
          )}
          {tasks.length > 0 && (
            <section aria-label="Mis vencimientos SST">
              <strong>Mis acciones SST · {tasks.length}</strong>
              <p className="table-secondary">
                Vencidas o con plazo en los próximos 30 días. Marcar mensajes
                como leídos no cierra acciones.
              </p>
              <ul className="notifications-items">
                {tasks.map((t) => (
                  <li key={t.kind + '-' + t.id}>
                    <button
                      className="notification-item"
                      type="button"
                      onClick={() => {
                        navigate(
                          '/app/sst?' +
                            new URLSearchParams(
                              t.kind === 'plan' || t.kind === 'training'
                                ? {
                                    seccion: 'diseno',
                                    paso:
                                      t.kind === 'plan'
                                        ? 'plan'
                                        : 'capacitacion',
                                    year: String(t.year),
                                    aviso: t.id,
                                  }
                                : {
                                    seccion: 'estandares',
                                    estandar: '7.1.1',
                                    tab: 'registro',
                                    year: String(t.year),
                                    accionTablero: t.id,
                                  },
                            ),
                        );
                        setOpen(false);
                      }}
                    >
                      <span className="notification-title">
                        {{
                          plan: 'Plan anual',
                          training: 'Capacitación',
                          inspection: 'Inspección',
                          committee: 'Comité',
                          emergency: 'Simulacro',
                          improvement: 'Mejora',
                        }[t.kind] ?? 'Mejora'}{' '}
                        · {t.title}
                      </span>
                      <span className="notification-date">
                        {(t.kind === 'plan' || t.kind === 'training') &&
                          'Cierre estimado · '}
                        {t.days < 0
                          ? 'Vencida'
                          : t.days === 0
                            ? 'Vence hoy'
                            : t.days === 1
                              ? 'Vence mañana'
                              : 'Vence en ' + t.days + ' días'}{' '}
                        · {t.due}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {isLoading ? (
            <div className="notifications-empty">
              <span className="spinner" aria-hidden="true" />
              Cargando…
            </div>
          ) : notifications.length === 0 ? (
            <p className="notifications-empty">No tienes mensajes por ahora.</p>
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
