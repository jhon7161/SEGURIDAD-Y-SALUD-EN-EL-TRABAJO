import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FullScreenView } from '../../../components/FullScreenView';
import { DOMAIN_STATUS_META } from './sstDomains';
import {
  useSstDashboardAttention,
  type DashboardAlertItem,
  type DashboardAlertSeverity,
  type DashboardRiskItem,
} from './useSstDashboardAttention';

const MAX_VISIBLE_ALERTS = 8;

function attentionHref(
  code: string,
  year: number,
  section: string,
): string {
  const params = new URLSearchParams({
    year: String(year),
    tab: 'registro',
    section,
  });
  return `/app/sst?seccion=estandares&estandar=${code}&${params.toString()}`;
}

const SEVERITY_META: Record<
  DashboardAlertSeverity,
  { label: string; className: string }
> = {
  overdue: { label: 'Vencido', className: 'badge--self-non-compliant' },
  soon: { label: 'Próximo', className: 'badge--self-partial' },
  pending: { label: 'Pendiente', className: 'badge--self-pending' },
};

const SEVERITY_FILTERS: Array<{
  value: DashboardAlertSeverity | 'all';
  label: string;
  modifier: string;
}> = [
  { value: 'all', label: 'Todas', modifier: 'all' },
  { value: 'overdue', label: 'Vencidas', modifier: 'overdue' },
  { value: 'soon', label: 'Próximas', modifier: 'soon' },
  { value: 'pending', label: 'Pendientes', modifier: 'pending' },
];

const RISK_LEVEL_LABELS: Record<string, string> = {
  aceptable: 'Aceptable',
  tolerable: 'Tolerable',
  moderado: 'Moderado',
  importante: 'Importante',
  intolerable: 'Intolerable',
};

function riskMeta(risk: DashboardRiskItem): {
  label: string;
  className: string;
} {
  const level = RISK_LEVEL_LABELS[risk.level.toLowerCase()] ?? risk.level;
  if (risk.totalControls === 0) {
    return { label: `${level} · Sin controles`, className: 'badge--none' };
  }
  if (risk.pendingControls > 0) {
    return {
      label: `${level} · ${risk.pendingControls}/${risk.totalControls} pendientes`,
      className: 'badge--self-partial',
    };
  }
  return {
    label: `${level} · ${risk.totalControls} verificado(s)`,
    className: 'badge--self-compliant',
  };
}

function alertDateLabel(alert: DashboardAlertItem): string | null {
  if (!alert.dueDate) return null;
  return alert.severity === 'overdue'
    ? `Venció el ${alert.dueDate}`
    : `Fecha límite ${alert.dueDate}`;
}

export function SstDashboardAttentionView({
  open,
  year,
  onClose,
}: {
  open: boolean;
  year: number;
  onClose: () => void;
}) {
  const attention = useSstDashboardAttention(year, open);
  const {
    alerts,
    alertCounts,
    plan,
    actions,
    risks,
    audit,
    review,
    isLoading,
    isError,
  } = attention;
  const [severityFilter, setSeverityFilter] = useState<
    DashboardAlertSeverity | 'all'
  >('all');
  const [showAll, setShowAll] = useState(false);

  const filteredAlerts =
    severityFilter === 'all'
      ? alerts
      : alerts.filter((alert) => alert.severity === severityFilter);
  const visibleAlerts = showAll
    ? filteredAlerts
    : filteredAlerts.slice(0, MAX_VISIBLE_ALERTS);
  const activeFilter =
    SEVERITY_FILTERS.find((filter) => filter.value === severityFilter) ??
    SEVERITY_FILTERS[0]!;
  const activeFilterLabel =
    severityFilter === 'all'
      ? `${alerts.length} alerta(s)`
      : `${filteredAlerts.length} de ${alerts.length} · ${activeFilter.label.toLowerCase()}`;
  const reviewMeta = review.status
    ? DOMAIN_STATUS_META[review.status]
    : null;

  function changeFilter(value: DashboardAlertSeverity | 'all') {
    setSeverityFilter(value);
    setShowAll(false);
  }

  return (
    <FullScreenView
      open={open}
      title="Alertas y vencimientos del SG-SST"
      eyebrow="Seguimiento operativo · Decreto 1072 de 2015"
      onClose={onClose}
    >
      <div className="sst-attention-view">
        <div className="sst-attention-toolbar">
          <p className="table-secondary">
            Lo que requiere atención del año {year}: vencimientos, acciones,
            auditoría, revisión y controles pendientes, con enlace al estándar
            fuente. Las alertas se calculan con los datos operativos de los
            módulos del SG-SST y no modifican el filtro mensual de los
            indicadores.
          </p>
          <div className="row-actions">
            <Link
              to={`/app/sst?seccion=ciclo&year=${year}`}
              className="button button--primary button--small"
              onClick={onClose}
            >
              Volver al Ciclo SG-SST
            </Link>
          </div>
        </div>

        {isLoading && (
          <p className="table-secondary" role="status">
            Cargando alertas y seguimiento…
          </p>
        )}
        {!isLoading && isError && (
          <p className="sst-indicator-comparison__error" role="alert">
            Algunas fuentes de alertas no se pudieron cargar. Se muestran los
            datos disponibles; revisa la conexión o tus permisos.
          </p>
        )}

        {!isLoading && (
          <div className="sst-attention-filter-row">
            <span className="sst-attention-filter-label">Severidad</span>
            <div
              className="sst-attention-chips"
              role="group"
              aria-label="Filtrar alertas por severidad"
            >
              {SEVERITY_FILTERS.map((filter) => {
                const count =
                  filter.value === 'all'
                    ? alerts.length
                    : alertCounts[filter.value];
                const active = severityFilter === filter.value;
                return (
                  <button
                    key={filter.value}
                    type="button"
                    className={`sst-attention-chip sst-attention-chip--${filter.modifier}${
                      active ? ' is-active' : ''
                    }`}
                    aria-pressed={active}
                    onClick={() => changeFilter(filter.value)}
                  >
                    {filter.label}
                    <span className="sst-attention-chip__count">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {!isLoading && (
          <div className="sst-attention-grid">
            <article className="sst-attention-card sst-attention-card--alerts">
              <div className="sst-attention-card__head">
                <h3>Bandeja de alertas</h3>
                <span className="badge badge--none">{activeFilterLabel}</span>
              </div>
              {alerts.length === 0 ? (
                <p className="table-secondary">
                  Sin alertas de vencimiento ni pendientes para el periodo
                  consultado.
                </p>
              ) : filteredAlerts.length === 0 ? (
                <p className="table-secondary">
                  No hay alertas con severidad «
                  {activeFilter.label.toLowerCase()}». Selecciona otro filtro
                  para ver el resto.
                </p>
              ) : (
                <ul className="sst-alert-list">
                  {visibleAlerts.map((alert) => {
                    const meta = SEVERITY_META[alert.severity];
                    const dateLabel = alertDateLabel(alert);
                    return (
                      <li
                        key={alert.id}
                        className={`sst-alert-item sst-alert-item--${alert.severity}`}
                      >
                        <div className="sst-alert-item__meta">
                          <span className={`badge ${meta.className}`}>
                            {meta.label}
                          </span>
                          <span className="table-secondary">
                            {alert.category}
                          </span>
                          {dateLabel && (
                            <span className="sst-alert-item__date">
                              {dateLabel}
                            </span>
                          )}
                        </div>
                        <strong>{alert.title}</strong>
                        <p>{alert.detail}</p>
                        <Link
                          to={attentionHref(
                            alert.standardCode,
                            year,
                            alert.sectionKey,
                          )}
                          className="sst-standard-link"
                          title={`Abrir estándar ${alert.standardCode}: ${alert.title}`}
                        >
                          Abrir estándar {alert.standardCode}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
              {filteredAlerts.length > MAX_VISIBLE_ALERTS && (
                <div className="sst-attention-card__foot-row">
                  <span className="table-secondary">
                    Mostrando {visibleAlerts.length} de {filteredAlerts.length}{' '}
                    alertas.
                  </span>
                  <button
                    type="button"
                    className="button button--ghost button--small"
                    aria-expanded={showAll}
                    onClick={() => setShowAll((current) => !current)}
                  >
                    {showAll
                      ? 'Mostrar menos'
                      : `Ver todas (${filteredAlerts.length})`}
                  </button>
                </div>
              )}
              {alerts.length > 0 &&
                filteredAlerts.length > 0 &&
                filteredAlerts.length <= MAX_VISIBLE_ALERTS &&
                severityFilter !== 'all' && (
                  <p className="table-secondary sst-attention-card__foot">
                    Mostrando {filteredAlerts.length} de {alerts.length}{' '}
                    alertas. Cambia a «Todas» para ver el resto.
                  </p>
                )}
            </article>

            <article className="sst-attention-card">
              <div className="sst-attention-card__head">
                <h3>Plan, acciones, auditoría y revisión</h3>
              </div>
              <div className="sst-attention-stats">
                <div>
                  <span>Plan Anual</span>
                  <strong>{plan.pending}</strong>
                  <small>
                    pendientes de {plan.total} actividades · {plan.overdue}{' '}
                    vencidas · {plan.upcoming} próximas
                  </small>
                </div>
                <div>
                  <span>Acciones</span>
                  <strong>{actions.open}</strong>
                  <small>
                    abiertas · {actions.overdue} vencidas · {actions.completed}{' '}
                    cerradas
                  </small>
                </div>
                <div>
                  <span>Auditoría</span>
                  <strong>{audit.openRecommendations}</strong>
                  <small>
                    recomendaciones abiertas · {audit.noConformes} no conformes
                    · {audit.observations} observaciones · {audit.audited}{' '}
                    estándares auditados
                  </small>
                </div>
                <div>
                  <span>Revisión alta dirección</span>
                  <strong>{reviewMeta ? reviewMeta.label : 'Sin dato'}</strong>
                  <small>
                    Estándar 6.1.3 ·{' '}
                    {review.dueDate
                      ? `compromiso ${review.dueDate}`
                      : 'sin fecha compromiso'}
                    {review.responsible ? ` · ${review.responsible}` : ''}
                  </small>
                </div>
              </div>
              <div className="row-actions sst-attention-card__actions">
                <Link
                  to={attentionHref('2.4.1', year, 'alertas-plan')}
                  className="button button--ghost button--small"
                >
                  Plan Anual 2.4.1
                </Link>
                <Link
                  to={attentionHref('7.1.1', year, 'alertas-acciones')}
                  className="button button--ghost button--small"
                >
                  Acciones 7.1.1
                </Link>
                <Link
                  to={attentionHref('6.1.2', year, 'alertas-auditoria')}
                  className="button button--ghost button--small"
                >
                  Auditoría 6.1.2
                </Link>
                <Link
                  to={attentionHref('6.1.3', year, 'alertas-revision')}
                  className="button button--ghost button--small"
                >
                  Revisión 6.1.3
                </Link>
              </div>
            </article>

            <article className="sst-attention-card">
              <div className="sst-attention-card__head">
                <h3>Riesgos críticos y controles</h3>
                <span className="badge badge--none">
                  {risks.pendingControls} control(es) pendientes
                </span>
              </div>
              <div className="sst-attention-stats sst-attention-stats--three">
                <div>
                  <span>Riesgos evaluados</span>
                  <strong>{risks.assessments}</strong>
                </div>
                <div>
                  <span>Críticos</span>
                  <strong>{risks.critical}</strong>
                  <small>{risks.criticalPending} con pendientes</small>
                </div>
                <div>
                  <span>Controles verificados</span>
                  <strong>{risks.verifiedControls}</strong>
                  <small>{risks.pendingControls} pendientes</small>
                </div>
              </div>
              {risks.topRisks.length === 0 ? (
                <p className="table-secondary">
                  Sin riesgos críticos identificados en la matriz de riesgos.
                </p>
              ) : (
                <ul className="sst-risk-list">
                  {risks.topRisks.map((risk) => {
                    const meta = riskMeta(risk);
                    return (
                      <li key={risk.id}>
                        <div>
                          <strong>{risk.hazard}</strong>
                          <span className="table-secondary">{risk.task}</span>
                        </div>
                        <span className={`badge ${meta.className}`}>
                          {meta.label}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
              <div className="row-actions sst-attention-card__actions">
                <Link
                  to={attentionHref('4.2.1', year, 'alertas-controles')}
                  className="button button--ghost button--small"
                >
                  Controles 4.2.1
                </Link>
                <Link
                  to={attentionHref('4.1.2', year, 'alertas-matriz-riesgos')}
                  className="button button--ghost button--small"
                >
                  Matriz de riesgos 4.1.2
                </Link>
              </div>
            </article>
          </div>
        )}
      </div>
    </FullScreenView>
  );
}
