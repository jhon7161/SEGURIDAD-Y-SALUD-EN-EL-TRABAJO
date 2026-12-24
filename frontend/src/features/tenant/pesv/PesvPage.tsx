import { Link, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { Alert } from '../../../components/Alert';
import { queryErrorMessage } from '../../../lib/api';
import {
  useGetPesvOverviewQuery,
  type PesvAlert,
  type PesvOverviewResponse,
} from '../../api/tenantApi';
import {
  ComplianceYearSelect,
  useComplianceYear,
} from '../../compliance/ComplianceChrome';
import { defaultAnnualYear } from '../../compliance/complianceUi';
import { PesvPlanTab } from './PesvPlanTab';
import { PesvDriversTab } from './PesvDriversTab';
import { PesvVehiclesTab } from './PesvVehiclesTab';
import {
  PesvDocumentsTab,
  PesvInspectionsTab,
  PesvMaintenanceTab,
} from './PesvFleetRecordsTabs';
import {
  PesvIncidentsTab,
  PesvRoutesTab,
  PesvTrainingsTab,
  PesvTripsTab,
} from './PesvOperationsTabs';
import {
  DOCUMENT_TYPE_LABELS,
  daysText,
  formatDateShort,
} from './pesvUi';

const PESV_TABS = [
  { id: 'dashboard', label: 'Tablero' },
  { id: 'plan', label: 'Plan PESV' },
  { id: 'drivers', label: 'Conductores' },
  { id: 'vehicles', label: 'Vehículos' },
  { id: 'documents', label: 'Documentos' },
  { id: 'maintenance', label: 'Mantenimiento' },
  { id: 'inspections', label: 'Inspecciones' },
  { id: 'routes', label: 'Rutas' },
  { id: 'trips', label: 'Viajes' },
  { id: 'trainings', label: 'Capacitación' },
  { id: 'incidents', label: 'Siniestros' },
] as const;

type PesvTab = (typeof PESV_TABS)[number]['id'];

function isPesvTab(value: string | null): value is PesvTab {
  return PESV_TABS.some((tab) => tab.id === value);
}

function alertTone(severity: PesvAlert['severity']): string {
  if (severity === 'overdue') return 'badge badge--comp-overdue';
  if (severity === 'warning') return 'badge badge--comp-soon';
  return 'badge badge--comp-pending';
}

function PesvDashboardTab({
  year,
  onNavigate,
}: {
  year: number;
  onNavigate: (tab: PesvTab) => void;
}) {
  const overview = useGetPesvOverviewQuery({ year });
  const data: PesvOverviewResponse | undefined = overview.data;

  if (overview.isLoading) {
    return (
      <div className="compliance-loading" role="status">
        <span className="spinner" aria-hidden="true" />
        Cargando tablero PESV…
      </div>
    );
  }
  if (overview.isError || !data) {
    return (
      <Alert tone="error" title="No se pudo cargar el tablero PESV">
        <p>
          {queryErrorMessage(
            overview.error,
            'Verifica la conexión con la API e intenta de nuevo.',
          )}
        </p>
        <button
          type="button"
          className="button button--ghost button--small"
          onClick={() => void overview.refetch()}
        >
          Reintentar
        </button>
      </Alert>
    );
  }

  const { counts } = data;
  const driversOk = Math.max(
    0,
    counts.drivers.active -
      counts.drivers.license_expired -
      counts.drivers.license_warning -
      counts.drivers.license_missing -
      counts.drivers.medical_expired -
      counts.drivers.medical_warning,
  );
  const docsAttention = counts.documents.warning + counts.documents.expired;
  const maintAttention =
    counts.maintenance.overdue +
    counts.maintenance.warning +
    counts.maintenance.odometer_due;

  return (
    <div className="pesv-dashboard">
      {!data.plan && (
        <Alert tone="info" title={`Sin plan PESV para ${year}`}>
          Aún no hay un plan aprobado para esta vigencia. Créalo para centralizar
          actividades, presupuesto y evidencias.
          <button
            type="button"
            className="link-button"
            onClick={() => onNavigate('plan')}
          >
            Ir al Plan PESV
          </button>
        </Alert>
      )}

      <section className="compliance-kpis" aria-label="Indicadores PESV">
        <article className="compliance-kpi compliance-kpi--assessment">
          <span className="compliance-kpi__label">Avance del plan</span>
          <strong>{data.plan_progress.pct}%</strong>
          <div
            className="compliance-progress"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={data.plan_progress.pct}
            aria-label="Avance de actividades del Plan PESV"
          >
            <span style={{ width: `${data.plan_progress.pct}%` }} />
          </div>
          <p>
            {data.plan_progress.done} de {data.plan_progress.total} actividades
            cumplidas · {data.plan?.status ?? 'Sin plan'}
          </p>
          <button
            type="button"
            className="compliance-kpi__link link-button"
            onClick={() => onNavigate('plan')}
          >
            Revisar plan
          </button>
        </article>

        <article className="compliance-kpi compliance-kpi--ok">
          <span className="compliance-kpi__label">Conductores habilitados</span>
          <strong>
            {driversOk}
            <small> / {counts.drivers.active}</small>
          </strong>
          <p>
            {counts.drivers.license_expired} con licencia vencida ·{' '}
            {counts.drivers.license_warning} por vencer ·{' '}
            {counts.drivers.medical_expired + counts.drivers.medical_warning} con
            EMO pendiente
          </p>
          <button
            type="button"
            className="compliance-kpi__link link-button"
            onClick={() => onNavigate('drivers')}
          >
            Gestionar conductores
          </button>
        </article>

        <article className="compliance-kpi">
          <span className="compliance-kpi__label">Vehículos operativos</span>
          <strong>
            {counts.vehicles.active}
            <small> / {counts.vehicles.total}</small>
          </strong>
          <p>
            {counts.vehicles.maintenance} en mantenimiento ·{' '}
            {counts.vehicles.out_of_service} fuera de servicio
          </p>
          <button
            type="button"
            className="compliance-kpi__link link-button"
            onClick={() => onNavigate('vehicles')}
          >
            Ver flota
          </button>
        </article>

        <article
          className={`compliance-kpi ${
            docsAttention > 0 ? 'compliance-kpi--danger' : 'compliance-kpi--ok'
          }`}
        >
          <span className="compliance-kpi__label">Documentos vehiculares</span>
          <strong>{docsAttention}</strong>
          <p>
            {counts.documents.expired} vencidos · {counts.documents.warning} por
            vencer · {counts.documents.valid} vigentes
          </p>
          <button
            type="button"
            className="compliance-kpi__link link-button"
            onClick={() => onNavigate('documents')}
          >
            Renovar documentos
          </button>
        </article>

        <article
          className={`compliance-kpi ${
            maintAttention > 0 ? 'compliance-kpi--warn' : 'compliance-kpi--ok'
          }`}
        >
          <span className="compliance-kpi__label">Mantenimientos</span>
          <strong>{maintAttention}</strong>
          <p>
            {counts.maintenance.overdue} vencidos · {counts.maintenance.warning}{' '}
            próximos · {counts.maintenance.odometer_due} por kilometraje
          </p>
          <button
            type="button"
            className="compliance-kpi__link link-button"
            onClick={() => onNavigate('maintenance')}
          >
            Programar mantenimiento
          </button>
        </article>

        <article className="compliance-kpi compliance-kpi--assessment">
          <span className="compliance-kpi__label">Rutas y operación</span>
          <strong>
            {counts.routes.approved}
            <small> / {counts.routes.total} rutas</small>
          </strong>
          <p>
            {counts.trips.planned} viajes programados ·{' '}
            {counts.incidents.open} siniestros abiertos ·{' '}
            {counts.trainings.warning + counts.trainings.expired} capacitaciones
            por renovar
          </p>
          <button
            type="button"
            className="compliance-kpi__link link-button"
            onClick={() => onNavigate('routes')}
          >
            Revisar rutas
          </button>
        </article>
      </section>

      <div className="compliance-two-col">
        <section
          className="panel compliance-panel"
          aria-labelledby="pesv-alerts-title"
        >
          <div className="panel-header">
            <div>
              <span className="eyebrow">Alertas PESV</span>
              <h2 id="pesv-alerts-title">Pendientes de seguridad vial</h2>
              <p>
                El servidor calcula vencimientos de licencias, documentos,
                mantenimientos, plan, rutas y capacitaciones.
              </p>
            </div>
            <span className="count-pill">{data.alerts.length} alertas</span>
          </div>
          {data.alerts.length === 0 ? (
            <Alert tone="success">
              Sin alertas PESV pendientes para {year}. La documentación y el plan
              están al día.
            </Alert>
          ) : (
            <ul className="pesv-alert-list">
              {data.alerts.slice(0, 20).map((alert, index) => (
                <li key={`${alert.category}-${alert.title}-${index}`}>
                  <div className="pesv-alert-list__head">
                    <span className={alertTone(alert.severity)}>
                      {alert.severity === 'overdue'
                        ? 'Vencido'
                        : alert.severity === 'warning'
                          ? 'Atención'
                          : 'Info'}
                    </span>
                    <span className="chip">{alert.category}</span>
                    {alert.due_date && (
                      <span className="table-secondary">
                        {formatDateShort(alert.due_date)}
                      </span>
                    )}
                  </div>
                  <strong>{alert.title}</strong>
                  <p>{alert.detail}</p>
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => onNavigate(alert.tab as PesvTab)}
                  >
                    Ir al módulo
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="compliance-side-stack">
          <section
            className="panel compliance-panel"
            aria-labelledby="pesv-next-docs-title"
          >
            <div className="panel-header">
              <div>
                <h2 id="pesv-next-docs-title">Documentos por vencer</h2>
                <p>SOAT, tecnomecánica y seguros de la flota.</p>
              </div>
            </div>
            {data.upcoming_documents.length === 0 ? (
              <p className="table-secondary">
                Sin documentos próximos a vencer.
              </p>
            ) : (
              <ul className="pesv-mini-list">
                {data.upcoming_documents.map((doc) => (
                  <li key={doc.id}>
                    <div>
                      <strong>
                        {doc.vehicle_plate} ·{' '}
                        {DOCUMENT_TYPE_LABELS[doc.document_type] ??
                          doc.document_type}
                      </strong>
                      <span className="table-secondary">
                        Vence {formatDateShort(doc.expiry_date)} ·{' '}
                        {daysText(doc.days_remaining)}
                      </span>
                    </div>
                    <span
                      className={`badge ${
                        doc.status === 'expired'
                          ? 'badge--comp-overdue'
                          : 'badge--comp-soon'
                      }`}
                    >
                      {doc.status === 'expired' ? 'Vencido' : 'Por vencer'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section
            className="panel compliance-panel"
            aria-labelledby="pesv-next-maint-title"
          >
            <div className="panel-header">
              <div>
                <h2 id="pesv-next-maint-title">Mantenimientos y actividades</h2>
                <p>Próximos servicios y actividades del plan.</p>
              </div>
            </div>
            {data.upcoming_maintenance.length > 0 && (
              <ul className="pesv-mini-list">
                {data.upcoming_maintenance.map((item) => (
                  <li key={item.id}>
                    <div>
                      <strong>
                        {item.vehicle_plate} · {item.maintenance_type}
                      </strong>
                      <span className="table-secondary">
                        Próximo: {formatDateShort(item.next_date)} ·{' '}
                        {daysText(item.next_days_remaining)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <div className="pesv-panel-actions">
              <button
                type="button"
                className="button button--primary button--small"
                onClick={() => onNavigate('plan')}
              >
                Abrir Plan PESV
              </button>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

function PesvModulePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [year, setYear] = useComplianceYear(defaultAnnualYear);
  const tabParam = searchParams.get('tab');
  const tab: PesvTab = isPesvTab(tabParam) ? tabParam : 'dashboard';
  const context = useAppSelector((state) => state.auth.context);
  const permissions = context?.permissions ?? [];
  const canManage =
    !context?.read_only &&
    (permissions.includes('pesv.manage') || permissions.includes('sst.manage'));
  const canSeeCompliance = permissions.includes('compliance.read');

  function setTab(next: PesvTab) {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('tab', next);
    setSearchParams(nextParams, { replace: true });
  }

  return (
    <section
      className="compliance-page pesv-module"
      aria-labelledby="pesv-page-title"
    >
      <header className="page-heading page-heading--row compliance-heading">
        <div>
          <span className="module-chip">PESV · Seguridad vial</span>
          <h1 id="pesv-page-title">
            Plan Estratégico de Seguridad Vial {year}
          </h1>
          <p>
            Administra el plan, conductores y licencias, vehículos, documentos,
            mantenimientos, inspecciones, rutas, viajes, capacitaciones y
            siniestros viales, articulado con el SG-SST.
          </p>
        </div>
        <div className="row-actions compliance-heading__actions">
          {canSeeCompliance && (
            <Link
              to={`/app/cumplimiento?year=${year}`}
              className="button button--ghost button--small"
            >
              Cumplimiento anual
            </Link>
          )}
          <Link
            to="/app/sst?seccion=estandares&estandar=2.4.1&tab=registro"
            className="button button--ghost button--small"
          >
            Estándar 2.4.1
          </Link>
          <ComplianceYearSelect year={year} onChange={setYear} />
        </div>
      </header>

      <Alert tone="info" title="Marco normativo PESV">
        Ley 1503 de 2011 · Decreto 1252 de 2021 · Resolución 40595 de 2022
        (metodología PESV) · Resolución 0312 de 2019. El plan y sus actividades
        alimentan los estándares 2.4.1, 2.7.1 y 6.1.1.
      </Alert>

      {context?.read_only && (
        <Alert tone="info">
          Modo solo lectura: puedes consultar toda la información del PESV, pero
          no guardar cambios.
        </Alert>
      )}
      {!context?.read_only && !canManage && (
        <Alert tone="info" title="Solo lectura">
          Para administrar el PESV necesitas el permiso <code>pesv.manage</code>{' '}
          o <code>sst.manage</code>.
        </Alert>
      )}

      <nav className="pesv-tabs" aria-label="Secciones PESV">
        {PESV_TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`pesv-tab${tab === item.id ? ' pesv-tab--active' : ''}`}
            aria-current={tab === item.id ? 'page' : undefined}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {tab === 'dashboard' && (
        <PesvDashboardTab year={year} onNavigate={setTab} />
      )}
      {tab === 'plan' && <PesvPlanTab year={year} canManage={canManage} />}
      {tab === 'drivers' && <PesvDriversTab canManage={canManage} />}
      {tab === 'vehicles' && <PesvVehiclesTab canManage={canManage} />}
      {tab === 'documents' && <PesvDocumentsTab canManage={canManage} />}
      {tab === 'maintenance' && <PesvMaintenanceTab canManage={canManage} />}
      {tab === 'inspections' && <PesvInspectionsTab canManage={canManage} />}
      {tab === 'routes' && <PesvRoutesTab canManage={canManage} />}
      {tab === 'trips' && <PesvTripsTab canManage={canManage} />}
      {tab === 'trainings' && <PesvTrainingsTab canManage={canManage} />}
      {tab === 'incidents' && <PesvIncidentsTab canManage={canManage} />}
    </section>
  );
}

export function PesvPage() {
  const context = useAppSelector((state) => state.auth.context);
  const enabled = context?.enabled_features?.includes('pesv') ?? false;

  if (!enabled) {
    return (
      <section className="panel panel--module">
        <div className="empty-state">
          <span className="empty-icon" aria-hidden="true">
            🔒
          </span>
          <h2>Módulo PESV no habilitado</h2>
          <p>
            El módulo del Plan Estratégico de Seguridad Vial solo está disponible
            para las empresas habilitadas por el superadministrador de la
            plataforma. Solicita su activación para tu empresa.
          </p>
          <Link to="/app" className="button button--ghost button--small">
            Volver al inicio
          </Link>
        </div>
      </section>
    );
  }

  return <PesvModulePage />;
}
