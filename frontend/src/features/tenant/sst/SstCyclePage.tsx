import { RecordViews } from '../RecordViews';
import { ProgressDial } from '../../../components/ProgressDial';
import { SstDomainIcon } from './SstDomainIcon';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { Alert } from '../../../components/Alert';
import { confirmAction } from '../../../lib/confirm';
import { queryErrorMessage } from '../../../lib/api';
import {
  useCloseSstEcosystemCycleMutation,
  useGetSstEcosystemOverviewQuery,
  type SstEcosystemItem,
  type SstEcosystemSummary,
  type SstEcosystemVerifiedStatus,
} from '../../api/tenantApi';
import { SstDashboardAttentionView } from './SstDashboardAttentionView';
import { formatDate, formatDateTime } from './standardUi';

function defaultCycleYear(): number {
  const now = new Date();
  const month = now.getMonth();
  return month === 10 || month === 11
    ? now.getFullYear() + 1
    : now.getFullYear();
}

function statusLabel(status: string): string {
  if (status === 'active') return 'Ciclo activo';
  if (status === 'closed') return 'Ciclo cerrado';
  if (status === 'closing') return 'En cierre';
  return 'Borrador';
}

function statusClass(status: string): string {
  if (status === 'active') return 'badge--self-compliant';
  if (status === 'closed') return 'badge--none';
  if (status === 'closing') return 'badge--self-partial';
  return 'badge--pending';
}

function setLabel(set: string): string {
  if (set === 'small_7') return 'Plan de 7 estándares';
  if (set === 'medium_21') return 'Plan de 21 estándares';
  return 'Plan de 60 estándares';
}

function verifiedTone(status: SstEcosystemVerifiedStatus): string {
  if (status === 'verified' || status === 'not_applicable') return 'success';
  if (status === 'declared_only') return 'warning';
  if (status === 'in_progress') return 'info';
  if (status === 'non_compliant') return 'error';
  return 'neutral';
}

function PhaseBars({ summary }: { summary: SstEcosystemSummary }) {
  return (
    <section className="eco-kpi-grid" aria-label="Indicadores de la vigencia">
      <article className="stat-card stat-card--module eco-kpi eco-kpi--primary">
        <span className="stat-label">Puntaje verificado con evidencia</span>
        <ProgressDial value={summary.verifiedPct} />
        <span className="stat-hint">
          {summary.verifiedRatingLabel} · {summary.verifiedCount} estándar(es)
          verificados con evidencia vigente o registro automático
        </span>
      </article>
      <article className="stat-card stat-card--module eco-kpi">
        <span className="stat-label">Puntaje declarado</span>
        <ProgressDial value={summary.declaredPct} />
        <span className="stat-hint">
          {summary.declaredRatingLabel} · autoevaluación 0312 configurada
        </span>
      </article>
      <article className="stat-card stat-card--module eco-kpi">
        <span className="kpi-symbol">
          <SstDomainIcon name="compliance" size={22} />
        </span>
        <span className="stat-label">Estándares verificados</span>
        <strong className="stat-value">
          {summary.verifiedCount}
          <small> / {summary.totalStandards}</small>
        </strong>
        <span className="stat-hint">
          {summary.declaredOnlyCount} declarados sin evidencia ·{' '}
          {summary.inProgressCount} en progreso · {summary.pendingCount}{' '}
          pendientes
        </span>
      </article>
      <article className="stat-card stat-card--module eco-kpi">
        <span className="kpi-symbol">
          <SstDomainIcon name="operations" size={22} />
        </span>
        <span className="stat-label">Evidencias del ciclo</span>
        <strong className="stat-value">{summary.evidenceValid}</strong>
        <span className="stat-hint">
          {summary.evidenceExpiring} por vencer · {summary.evidenceExpired}{' '}
          vencidas · {summary.missingEvidenceCount} estándar(es) sin evidencia
          vigente
        </span>
      </article>
      <article className="stat-card stat-card--module eco-kpi">
        <span className="kpi-symbol">
          <SstDomainIcon name="improvement" size={22} />
        </span>
        <span className="stat-label">Acciones abiertas</span>
        <strong className="stat-value">{summary.openActions}</strong>
        <span className="stat-hint">
          {summary.overdueActions} vencida(s) · {summary.closedActions}{' '}
          cerrada(s) · matriz única de acciones
        </span>
      </article>
      <article className="stat-card stat-card--module eco-kpi">
        <span className="stat-label">Plan de trabajo</span>
        <ProgressDial value={summary.planCompliancePct} />
        <span className="stat-hint">
          {summary.planActivities} actividad(es) · {summary.planThisMonth}{' '}
          programadas este mes · capacitación {summary.trainingCompliancePct}%
        </span>
      </article>
    </section>
  );
}

function AttentionTable({
  items,
  year,
}: {
  items: SstEcosystemItem[];
  year: number;
}) {
  if (items.length === 0) {
    return (
      <div className="eco-empty eco-empty--success">
        <strong>Todo verificado con evidencia vigente</strong>
        <p>
          Los estándares aplicables están verificados. Mantén las evidencias al
          día y prepara el cierre del ciclo.
        </p>
      </div>
    );
  }
  return (
    <div className="table-wrap" tabIndex={0}>
      <table className="data-table eco-attention-table">
        <thead>
          <tr>
            <th>Estándar</th>
            <th>Estado verificado</th>
            <th>Evidencias</th>
            <th>Acciones</th>
            <th aria-label="Abrir" />
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.code}>
              <td>
                <div className="table-primary">
                  <span className="eco-code">{item.code}</span> {item.title}
                </div>
                <div className="table-secondary">
                  {item.cycleLabel} · peso {item.weight} ·{' '}
                  {item.periodicityType || 'Sin periodicidad'}
                </div>
              </td>
              <td>
                <span
                  className={`badge eco-badge eco-badge--${verifiedTone(item.verifiedStatus)}`}
                >
                  {item.verifiedLabel}
                </span>
                <div className="table-secondary">
                  Declarado:{' '}
                  {item.declaredStatus === 'compliant'
                    ? 'Cumple'
                    : item.declaredStatus === 'partial'
                      ? 'Parcial'
                      : item.declaredStatus === 'non_compliant'
                        ? 'No cumple'
                        : 'Pendiente'}
                </div>
              </td>
              <td>
                <div className="table-primary">
                  {item.evidenceValid + item.evidenceExpiring > 0
                    ? `${item.evidenceValid + item.evidenceExpiring} vigente(s)`
                    : 'Sin evidencia vigente'}
                </div>
                <div className="table-secondary">
                  {item.evidenceExpired > 0
                    ? `${item.evidenceExpired} vencida(s)`
                    : item.hasAutoEvidence
                      ? 'Registro automático de la operación'
                      : 'Sin registro automático'}
                </div>
              </td>
              <td>
                <div className="table-primary">
                  {item.openActions} abierta(s)
                </div>
                <div className="table-secondary">
                  {item.overdueActions > 0
                    ? `${item.overdueActions} vencida(s)`
                    : 'Sin vencidas'}
                </div>
              </td>
              <td>
                <Link
                  to={`/app/sst?seccion=estandares&estandar=${item.code}&year=${year}&tab=conexiones`}
                  className="button button--ghost button--small"
                >
                  Abrir
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SstCyclePage() {
  const context = useAppSelector((state) => state.auth.context);
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedYear = Number(searchParams.get('year'));
  const year =
    Number.isInteger(requestedYear) &&
    requestedYear >= 2020 &&
    requestedYear <= 2100
      ? requestedYear
      : defaultCycleYear();
  const {
    currentData: data,
    isFetching,
    isError,
    error,
    refetch,
  } = useGetSstEcosystemOverviewQuery({ year });
  const [closeCycle, closeState] = useCloseSstEcosystemCycleMutation();
  const [closeNotice, setCloseNotice] = useState<{
    closedYear: number;
    nextYear: number;
  } | null>(null);
  const [closeError, setCloseError] = useState<string | null>(null);
  const [attentionOpen, setAttentionOpen] = useState(false);
  const canManage =
    (context?.permissions.includes('sst.manage') ?? false) &&
    !context?.read_only;

  if (isFetching && !data) {
    return (
      <section className="panel panel--module eco-page">
        <div className="table-loading" role="status">
          Cargando el ciclo SG-SST…
        </div>
      </section>
    );
  }

  if (isError || !data) {
    return (
      <section className="panel panel--module eco-page">
        <Alert tone="error" title="No se pudo cargar el ciclo SG-SST">
          {queryErrorMessage(error, 'Revisa la conexión e inténtalo de nuevo.')}
          <div className="row-actions" style={{ marginTop: 10 }}>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => void refetch()}
            >
              Reintentar
            </button>
          </div>
        </Alert>
      </section>
    );
  }

  const { cycle, design, summary, phases, designProgress, closureInfo } = data;
  const years = Array.from(
    new Set([...data.availableYears, year].map(Number)),
  ).sort((a, b) => b - a);

  function changeYear(nextYear: number) {
    const next = new URLSearchParams(searchParams);
    next.set('year', String(nextYear));
    setSearchParams(next, { replace: true });
    setCloseNotice(null);
    setCloseError(null);
  }

  async function handleClose() {
    setCloseError(null);
    const ok = await confirmAction({
      message: `¿Cerrar el ciclo SG-SST ${year}? Se guardará la foto del cierre y las brechas abiertas pasarán como plan inicial del ciclo ${year + 1}.`,
      confirmLabel: `Cerrar ciclo ${year}`,
    });
    if (!ok) return;
    try {
      const result = await closeCycle({ year }).unwrap();
      setCloseNotice({
        closedYear: result.closedYear ?? year,
        nextYear: result.nextYear ?? year + 1,
      });
    } catch (closeFailure) {
      setCloseError(
        queryErrorMessage(closeFailure, 'No se pudo cerrar el ciclo SG-SST.'),
      );
    }
  }

  return (
    <div className="eco-page">
      <header className="panel panel--module eco-hero">
        <div className="eco-hero__copy">
          <span className="module-chip">Gestión de seguridad y salud</span>
          <h1>Ciclo SG-SST {year}</h1>
          <p>
            Compara la autoevaluación con las evidencias y revisa qué falta para
            el cierre.
          </p>
          <div className="row-actions eco-hero__badges">
            <span className={`badge ${statusClass(cycle.status)}`}>
              {statusLabel(cycle.status)}
            </span>
            <span className="badge badge--none">
              {setLabel(cycle.standard_set)}
            </span>
            <span className="badge badge--none">
              Riesgo {design.context.risk_level}
            </span>
            <span className="badge badge--none">
              {design.context.worker_count} trabajadores
            </span>
            {cycle.published_at && (
              <span className="table-secondary">
                Publicado {formatDate(cycle.published_at.slice(0, 10))}
              </span>
            )}
          </div>
        </div>
        <div className="eco-hero__actions">
          <label className="field field--compact eco-year-select">
            <span>Año del ciclo</span>
            <select
              className="input input--compact"
              value={year}
              onChange={(event) => changeYear(Number(event.target.value))}
              aria-label="Año del ciclo SG-SST"
            >
              {years.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <Link
            to={`/app/sst?seccion=diseno&year=${year}`}
            className="button button--primary button--small"
          >
            {cycle.status === 'draft'
              ? 'Diseñar SG-SST'
              : canManage
                ? 'Editar diseño'
                : 'Ver diseño'}
          </Link>
          <Link
            to={`/app/sst?seccion=mapa&year=${year}`}
            className="button button--ghost button--small"
          >
            Mapa de estándares
          </Link>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => setAttentionOpen(true)}
            title="Abrir alertas y vencimientos del SG-SST"
          >
            Alertas y vencimientos
          </button>
        </div>
      </header>

      <SstDashboardAttentionView
        open={attentionOpen}
        year={year}
        onClose={() => setAttentionOpen(false)}
      />

      {closeNotice && (
        <Alert tone="success" title={`Ciclo ${closeNotice.closedYear} cerrado`}>
          La foto del cierre y las brechas abiertas quedaron guardadas.{' '}
          <Link
            to={`/app/sst?seccion=ciclo&year=${closeNotice.nextYear}`}
            className="compliance-inline-link"
          >
            Abrir ciclo {closeNotice.nextYear}
          </Link>
        </Alert>
      )}
      {closeError && (
        <Alert tone="error" title="No se pudo cerrar el ciclo">
          {closeError}
        </Alert>
      )}

      {data.alerts.length > 0 && (
        <div className="eco-alert-list">
          {data.alerts.map((alert) => (
            <Alert key={alert.id} tone={alert.tone} title={alert.title}>
              {alert.detail}
              {alert.link && (
                <>
                  {' '}
                  <Link to={alert.link} className="compliance-inline-link">
                    {alert.linkLabel ?? 'Abrir'}
                  </Link>
                </>
              )}
            </Alert>
          ))}
        </div>
      )}

      <nav className="cycle-index" aria-label="Ir a una sección del ciclo">
        {[
          ['eco-phases-title', 'Avance PHVA'],
          ['eco-design-title', 'Diseño y tareas'],
          [
            'eco-attention-title',
            'Por verificar (' + data.attention.length + ')',
          ],
          ['eco-closure-title', 'Cierre anual'],
        ].map(([id, title]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              const heading = document.getElementById(id);
              heading?.focus({ preventScroll: true });
              heading?.scrollIntoView({ block: 'start' });
            }}
          >
            {title} <span aria-hidden="true">↓</span>
          </button>
        ))}
      </nav>
      <PhaseBars summary={summary} />

      <section
        className="form-section eco-section"
        aria-labelledby="eco-phases-title"
      >
        <div className="form-section-heading">
          <div>
            <h2 tabIndex={-1} id="eco-phases-title">
              Avance por ciclo PHVA
            </h2>
            <p>
              Cada fase reúne los estándares aplicables y solo los verificados
              con evidencia vigente o registro automático suman al puntaje
              verificado.
            </p>
          </div>
          <span className="badge badge--none">
            {summary.totalStandards} estándares · {summary.totalWeight}% peso
          </span>
        </div>
        <RecordViews
          title="Avance PHVA"
          grid="eco-phase-grid"
          columns={['Fase', 'Avance', 'Verificación']}
        >
          {(matrix) =>
            phases.map((phase) => {
              const cellFase = (
                <div className="eco-phase-card__head">
                  <strong>{phase.label}</strong>
                  <span>{phase.pct}%</span>
                </div>
              );
              const cellAvance = (
                <div
                  className="eco-progress"
                  role="progressbar"
                  aria-label={`Avance verificado de ${phase.label}`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(phase.pct)}
                >
                  <span style={{ width: `${Math.min(100, phase.pct)}%` }} />
                </div>
              );
              const cellVerificacion = (
                <p className="table-secondary">
                  {phase.verified} de {phase.total} estándares verificados ·
                  peso {phase.verifiedWeight}/{phase.weight}
                </p>
              );
              return matrix ? (
                <tr key={phase.key}>
                  <td>{cellFase}</td>
                  <td>{cellAvance}</td>
                  <td>{cellVerificacion}</td>
                </tr>
              ) : (
                <article key={phase.key} className="eco-phase-card">
                  {cellFase}
                  {cellAvance}
                  {cellVerificacion}
                </article>
              );
            })
          }
        </RecordViews>
      </section>

      <div className="eco-two-col">
        <section
          className="form-section eco-section"
          aria-labelledby="eco-design-title"
        >
          <div className="form-section-heading">
            <div>
              <h2 tabIndex={-1} id="eco-design-title">
                Diseño del SG-SST
              </h2>
              <p>
                El diseño define cómo funciona el sistema este año. Complétalo y
                publícalo para habilitar el seguimiento y el cierre.
              </p>
            </div>
            <span
              className={`badge ${designProgress.pct >= 100 ? 'badge--self-compliant' : 'badge--self-partial'}`}
            >
              {designProgress.pct}% completo
            </span>
          </div>
          <ul className="eco-checklist">
            {designProgress.sections.map((section) => (
              <li
                key={section.key}
                className={section.complete ? 'is-complete' : 'is-pending'}
              >
                <span className="eco-checklist__mark" aria-hidden="true">
                  {section.complete ? '✓' : '○'}
                </span>
                <div>
                  <strong>
                    {section.label}
                    {section.optional ? ' (opcional)' : ''}
                  </strong>
                  <span className="table-secondary">{section.detail}</span>
                </div>
              </li>
            ))}
          </ul>
          <div className="row-actions" style={{ marginTop: 12 }}>
            <Link
              to={`/app/sst?seccion=diseno&year=${year}`}
              className="button button--primary button--small"
            >
              {cycle.status === 'draft'
                ? 'Continuar diseño'
                : 'Ver o editar diseño'}
            </Link>
            <Link
              to={`/app/sst?seccion=estandares&estandar=2.4.1&year=${year}&tab=registro`}
              className="button button--ghost button--small"
            >
              Plan anual detallado (2.4.1)
            </Link>
            <Link
              to={`/app/sst?seccion=estandares&estandar=1.2.1&year=${year}&tab=registro`}
              className="button button--ghost button--small"
            >
              Plan de capacitación (1.2.1)
            </Link>
          </div>
        </section>

        <section
          className="form-section eco-section"
          aria-labelledby="eco-next-title"
        >
          <div className="form-section-heading">
            <div>
              <h2 id="eco-next-title">Siguientes pasos</h2>
              <p>Lo que más impacta el puntaje verificado de este ciclo.</p>
            </div>
          </div>
          {data.nextSteps.length === 0 ? (
            <p className="table-secondary">
              Sin acciones prioritarias pendientes.
            </p>
          ) : (
            <ol className="eco-next-list">
              {data.nextSteps.map((step, index) => (
                <li key={`${step.title}-${index}`}>
                  <div>
                    <strong>{step.title}</strong>
                    <p className="table-secondary">{step.detail}</p>
                  </div>
                  <Link
                    to={step.link}
                    className="button button--ghost button--small"
                  >
                    {step.linkLabel}
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <section
        className="form-section eco-section"
        aria-labelledby="eco-attention-title"
      >
        <div className="form-section-heading">
          <div>
            <h2 tabIndex={-1} id="eco-attention-title">
              Estándares por verificar
            </h2>
            <p>
              Un estándar está verificado cuando la autoevaluación lo declara
              cumple y existe evidencia vigente o un registro automático de la
              operación. El puntaje verificado puede ser menor que el declarado.
            </p>
          </div>
          <Link
            to={`/app/sst?seccion=mapa&year=${year}`}
            className="button button--ghost button--small"
          >
            Ver todos en el mapa
          </Link>
        </div>
        {data.attention.length > 12 && (
          <p className="table-secondary">
            Se muestran 12 de {data.attention.length}. Consulta el resto en el
            mapa de estándares.
          </p>
        )}
        <AttentionTable items={data.attention.slice(0, 12)} year={year} />
      </section>

      <section
        id="cierre"
        className="form-section eco-section eco-closure"
        aria-labelledby="eco-closure-title"
      >
        <div className="form-section-heading">
          <div>
            <h2 tabIndex={-1} id="eco-closure-title">
              Cierre y continuidad
            </h2>
            <p>
              Al cerrar el ciclo se conserva una foto de resultados, evidencias
              y brechas. Las brechas abiertas se trasladan como plan inicial del
              ciclo siguiente.
            </p>
          </div>
          <span
            className={`badge ${cycle.status === 'closed' ? 'badge--none' : 'badge--pending'}`}
          >
            {cycle.status === 'closed'
              ? 'Cerrado'
              : `${closureInfo.gaps.length} brecha(s) abiertas`}
          </span>
        </div>
        {cycle.status === 'closed' ? (
          <div className="eco-closure__done">
            <Alert tone="info" title={`Ciclo ${year} cerrado`}>
              {cycle.closed_at
                ? `Cerrado el ${formatDateTime(cycle.closed_at)}. `
                : ''}
              La información del ciclo queda como histórico y puedes continuar
              con el ciclo {year + 1}.
            </Alert>
            <div className="row-actions" style={{ marginTop: 10 }}>
              <Link
                to={`/app/sst?seccion=ciclo&year=${year + 1}`}
                className="button button--primary button--small"
              >
                Abrir ciclo {year + 1}
              </Link>
              <Link
                to={`/app/sst?seccion=mapa&year=${year}`}
                className="button button--ghost button--small"
              >
                Revisar resultados del ciclo
              </Link>
            </div>
          </div>
        ) : (
          <div className="eco-closure__action">
            <p className="table-secondary">
              {cycle.status === 'draft'
                ? 'Publica el diseño del ciclo para habilitar el cierre anual.'
                : `Al cerrar ${year} se crearán ${closureInfo.gaps.length} actividad(es) de continuidad en el plan ${year + 1} para los estándares aún no verificados.`}
            </p>
            <div className="row-actions">
              {canManage ? (
                <button
                  type="button"
                  className="button button--primary button--small"
                  disabled={!closureInfo.canClose || closeState.isLoading}
                  onClick={() => void handleClose()}
                >
                  {closeState.isLoading
                    ? 'Cerrando ciclo…'
                    : `Cerrar ciclo ${year} y preparar ${year + 1}`}
                </button>
              ) : (
                <span className="table-secondary">
                  Se requiere permiso sst.manage para cerrar el ciclo.
                </span>
              )}
              {cycle.status === 'draft' && (
                <Link
                  to={`/app/sst?seccion=diseno&year=${year}`}
                  className="button button--ghost button--small"
                >
                  Completar diseño
                </Link>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
