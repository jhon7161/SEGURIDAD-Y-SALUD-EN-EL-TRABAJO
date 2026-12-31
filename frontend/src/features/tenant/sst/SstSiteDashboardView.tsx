import { colombiaDay } from '../../../lib/year';
import { Link } from 'react-router-dom';
import { Alert } from '../../../components/Alert';
import { FullScreenView } from '../../../components/FullScreenView';
import { formatDateOnly } from '../../../lib/format';
import {
  useGetEmoExamsQuery,
  useGetSstCasesQuery,
  useGetSstCriticalActivitiesQuery,
  useGetSstEquipmentQuery,
  useGetSstManagementRecordsQuery,
  type SstTenantActivitySite,
} from '../../api/tenantApi';

interface SstSiteDashboardViewProps {
  year: number;
  site: SstTenantActivitySite;
  onClose: () => void;
}

const RISK_LABELS: Record<string, string> = {
  I: 'Riesgo I',
  II: 'Riesgo II',
  III: 'Riesgo III',
  IV: 'Riesgo IV',
  V: 'Riesgo V',
};

function shortDate(value: string | null | undefined): string {
  if (!value) return 'Sin fecha';
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function SstSiteDashboardView({
  site,
  year,
  onClose,
}: SstSiteDashboardViewProps) {
  const today = colombiaDay();
  const management = useGetSstManagementRecordsQuery({ site_id: site.id, year });
  const cases = useGetSstCasesQuery({ year });
  const equipment = useGetSstEquipmentQuery({ site_id: site.id });
  const exams = useGetEmoExamsQuery();
  const critical = useGetSstCriticalActivitiesQuery();

  const openActions = (management.currentData?.items ?? []).filter(
    (record) =>
      record.status === 'planned' || record.status === 'in_progress',
  );
  const overdueActions = openActions.filter(
    (record) =>
      record.due_date && record.due_date < today,
  );
  const siteCases = (cases.currentData?.items ?? []).filter(
    (item) => item.site_id === site.id,
  );
  const openCases = siteCases.filter((item) =>
    ['open', 'in_progress', 'waiting'].includes(item.status),
  );
  const siteEquipment = equipment.data?.items ?? [];
  const siteExams = (exams.data?.items ?? []).filter(
    (item) => item.site_id === site.id,
  );
  const pendingExams = siteExams.filter(
    (item) => !['finished', 'cancelled'].includes(item.status),
  );
  const siteCritical = (critical.data?.registered ?? []).filter(
    (item) => item.site_id === site.id && item.is_active,
  );
  const isLoading =
    (!management.currentData && management.isLoading) ||
    (!cases.currentData && cases.isLoading) ||
    (!equipment.data && equipment.isLoading) ||
    (!exams.data && exams.isLoading) ||
    (!critical.data && critical.isLoading);

  return (
    <FullScreenView
      open
      wide
      title={`SG-SST de ${site.name}`}
      eyebrow="SST · Operación por sede"
      onClose={onClose}
    >
      <div className="site-dashboard">
        <section className="site-dashboard__hero">
          <div>
            <span className="eyebrow">
              {site.is_main ? 'Sede principal' : 'Sede'} · {site.code}
            </span>
            <h3>{site.name}</h3>
            <p className="table-secondary">
              {site.activity_description ??
                'Hereda la actividad económica de la empresa'}
            </p>
          </div>
          <div className="site-dashboard__meta">
            <div>
              <span className="stat-label">Riesgo</span>
              <strong>
                {RISK_LABELS[site.effective_risk ?? ''] ??
                  site.effective_risk ??
                  'Sin definir'}
              </strong>
            </div>
            <div>
              <span className="stat-label">Trabajadores</span>
              <strong>{site.worker_count}</strong>
            </div>
            <div>
              <span className="stat-label">Actividad</span>
              <strong>{site.activity_code ?? 'Hereda empresa'}</strong>
            </div>
          </div>
        </section>

        {isLoading && (
          <p className="table-secondary">Cargando la operación de la sede…</p>
        )}

        <div className="stats-grid site-dashboard__stats">
          <article className="stat-card stat-card--module">
            <span className="stat-label">Actividades críticas</span>
            <strong className="stat-value">{siteCritical.length}</strong>
            <span className="stat-hint">Activas en esta sede</span>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Acciones abiertas · {year}</span>
            <strong className="stat-value">{openActions.length}</strong>
            <span className="stat-hint">
              {overdueActions.length} vencida(s)
            </span>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Casos abiertos · {year}</span>
            <strong className="stat-value">{openCases.length}</strong>
            <span className="stat-hint">{siteCases.length} en total</span>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Equipos</span>
            <strong className="stat-value">{siteEquipment.length}</strong>
            <span className="stat-hint">
              {
                siteEquipment.filter(
                  (item) => item.next_maintenance_at,
                ).length
              }{' '}
              con mantenimiento programado
            </span>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">EMO pendientes</span>
            <strong className="stat-value">{pendingExams.length}</strong>
            <span className="stat-hint">{siteExams.length} en la sede</span>
          </article>
        </div>

        <div className="site-dashboard__grid">
          <section className="site-dashboard__block">
            <div className="site-dashboard__block-head">
              <div>
                <h4>Actividades críticas</h4>
                <p className="table-secondary">
                  Mediciones y controles propios de la sede.
                </p>
              </div>
              <Link
                to="/app/sst/direccion?seccion=actividad-economica"
                className="button button--ghost button--small"
              >
                Configurar
              </Link>
            </div>
            {siteCritical.length === 0 ? (
              <p className="site-dashboard__empty">
                No hay actividades críticas registradas para esta sede.
              </p>
            ) : (
              <ul className="site-dashboard__list">
                {siteCritical.map((item) => (
                  <li key={item.id}>
                    <strong>{item.name}</strong>
                    <span>
                      {item.measurement_type ?? 'Sin medición definida'} ·{' '}
                      {item.frequency}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="site-dashboard__block">
            <div className="site-dashboard__block-head">
              <div>
                <h4>Acciones abiertas</h4>
                <p className="table-secondary">
                  Planes de mejora, inspecciones y mantenimientos.
                </p>
              </div>
              <Link
                to={`/app/sst/mejora?year=${year}`}
                className="button button--ghost button--small"
              >
                Abrir plan
              </Link>
            </div>
            {openActions.length === 0 ? (
              <p className="site-dashboard__empty">
                No hay acciones abiertas en esta sede.
              </p>
            ) : (
              <ul className="site-dashboard__list">
                {openActions.slice(0, 6).map((record) => (
                  <li key={record.id}>
                    <strong>{record.title}</strong>
                    <span>
                      {record.status === 'planned' ? 'Abierta' : 'En ejecución'} ·
                      Compromiso {formatDateOnly(record.due_date)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="site-dashboard__block">
            <div className="site-dashboard__block-head">
              <div>
                <h4>Casos por áreas</h4>
                <p className="table-secondary">
                  Reportes y solicitudes asociadas a la sede.
                </p>
              </div>
              <Link
                to={`/app/sst/comunicacion?site=${site.id}&vista=casos&year=${year}`}
                className="button button--ghost button--small"
              >
                Ver casos
              </Link>
            </div>
            {siteCases.length === 0 ? (
              <p className="site-dashboard__empty">
                No hay casos registrados para esta sede.
              </p>
            ) : (
              <ul className="site-dashboard__list">
                {siteCases.slice(0, 6).map((item) => (
                  <li key={item.id}>
                    <strong>
                      {item.case_number} · {item.title}
                    </strong>
                    <span>
                      {item.status} · {item.priority}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="site-dashboard__block">
            <div className="site-dashboard__block-head">
              <div>
                <h4>Equipos e inspecciones</h4>
                <p className="table-secondary">
                  Activos de la sede y próximos mantenimientos.
                </p>
              </div>
              <Link
                to={`/app/sst?seccion=estandares&estandar=4.2.4&tab=registro&year=${year}`}
                className="button button--ghost button--small"
              >
                Abrir 4.2.4
              </Link>
            </div>
            {siteEquipment.length === 0 ? (
              <p className="site-dashboard__empty">
                No hay equipos registrados para esta sede.
              </p>
            ) : (
              <ul className="site-dashboard__list">
                {siteEquipment.slice(0, 6).map((item) => (
                  <li key={item.id}>
                    <strong>
                      {item.name}
                      {item.code ? ` · ${item.code}` : ''}
                    </strong>
                    <span>
                      {item.status} · Próximo mantenimiento:{' '}
                      {formatDateOnly(item.next_maintenance_at)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="site-dashboard__block">
            <div className="site-dashboard__block-head">
              <div>
                <h4>EMO de la sede</h4>
                <p className="table-secondary">
                  Exámenes médicos ocupacionales de sus trabajadores.
                </p>
              </div>
              <Link
                to={`/app/sst/salud?seccion=emo&site=${site.id}`}
                className="button button--ghost button--small"
              >
                Abrir EMO
              </Link>
            </div>
            {siteExams.length === 0 ? (
              <p className="site-dashboard__empty">
                No hay exámenes médicos registrados para esta sede.
              </p>
            ) : (
              <ul className="site-dashboard__list">
                {siteExams.slice(0, 6).map((item) => (
                  <li key={item.id}>
                    <strong>
                      {item.employee_name} · {item.exam_type}
                    </strong>
                    <span>
                      {item.status} · {shortDate(item.scheduled_date)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <Alert tone="info">
          Los estándares, la autoevaluación 0312 y el paquete Ministerio se
          consolidan a nivel empresa. Esta vista muestra la operación propia de
          la sede: actividades críticas, acciones, casos, equipos y EMO.
        </Alert>

        <div className="site-dashboard__links">
          <Link
            to={`/app/sst?seccion=mapa&year=${year}`}
            className="button button--ghost button--small"
          >
            Volver al Mapa PHVA
          </Link>
        </div>
      </div>
    </FullScreenView>
  );
}
