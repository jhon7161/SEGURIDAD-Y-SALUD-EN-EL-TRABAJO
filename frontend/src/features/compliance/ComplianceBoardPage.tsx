import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { Alert } from '../../components/Alert';
import { queryErrorMessage } from '../../lib/api';
import { formatDateOnly } from '../../lib/format';
import {
  useGetComplianceInstancesQuery,
  useGetComplianceSummaryQuery,
} from '../api/tenantApi';
import {
  CompliancePageHeader,
  useComplianceYear,
} from './ComplianceChrome';
import {
  AREA_LABELS,
  AREA_ORDER,
  AREA_SHORT_LABELS,
  STATUS_CLASSES,
  STATUS_LABELS,
  assessmentSummary,
  daysLabel,
  defaultAnnualYear,
  downloadComplianceCsv,
  formatPercent,
  ratingLabel,
} from './complianceUi';

function BoardSkeleton() {
  return (
    <div className="compliance-loading" role="status">
      <span className="spinner" aria-hidden="true" />
      Cargando tablero de cumplimiento…
    </div>
  );
}

export function ComplianceBoardPage({ hideNav = false }: { hideNav?: boolean } = {}) {
  const context = useAppSelector((state) => state.auth.context);
  const [year, setYear] = useComplianceYear(defaultAnnualYear);
  const summaryQuery = useGetComplianceSummaryQuery({ year });
  const instancesQuery = useGetComplianceInstancesQuery({ year, limit: 1000 });

  const data = summaryQuery.data;
  const items = instancesQuery.data?.items ?? [];
  const byArea = useMemo(
    () =>
      [...(data?.byArea ?? [])].sort(
        (a, b) =>
          AREA_ORDER.indexOf(a.area) - AREA_ORDER.indexOf(b.area),
      ),
    [data?.byArea],
  );
  const isLoading = summaryQuery.isLoading;
  const error = summaryQuery.isError
    ? queryErrorMessage(summaryQuery.error, 'No se pudo cargar el tablero de cumplimiento.')
    : null;

  const counts = data?.counts;
  const previous = data?.previousYear;
  const delta = previous
    ? counts
      ? (Math.round(counts.completion_pct * 10) -
          Math.round(previous.counts.completion_pct * 10)) /
        10
      : 0
    : null;

  function exportCsv() {
    downloadComplianceCsv(
      `cumplimiento-${year}.csv`,
      items.length > 0 ? items : data?.upcoming ?? [],
    );
  }

  return (
    <section className="compliance-page" aria-labelledby="compliance-board-title">
      <CompliancePageHeader
        title={`Cumplimiento anual ${year}`}
        description="Radar de obligaciones legales, seguimiento por área, evidencia y preparación del cierre de la vigencia."
        year={year}
        onYearChange={setYear}
        showNav={!hideNav}
        actions={
          <>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={exportCsv}
              disabled={items.length === 0 && (data?.upcoming.length ?? 0) === 0}
            >
              Exportar CSV
            </button>
            <Link
              to={`/app/cumplimiento?seccion=calendario&year=${year}`}
              className="button button--primary button--small"
            >
              Abrir calendario
            </Link>
          </>
        }
      />

      <div id="compliance-board-title" className="sr-only">
        Tablero de cumplimiento anual {year}
      </div>

      {context?.read_only && (
        <Alert tone="info" title="Modo solo lectura">
          La empresa está en modo de solo lectura. Puedes consultar el tablero,
          pero no actualizar obligaciones ni cerrar la vigencia.
        </Alert>
      )}

      {error && (
        <Alert tone="error" title="No se pudo cargar el tablero">
          <p>{error}</p>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => {
              void summaryQuery.refetch();
              void instancesQuery.refetch();
            }}
          >
            Reintentar
          </button>
        </Alert>
      )}

      {isLoading ? (
        <BoardSkeleton />
      ) : !data || !counts ? (
        !error && (
          <div className="empty-state">
            <span className="empty-icon" aria-hidden="true">
              ◫
            </span>
            <h3>Sin información para {year}</h3>
            <p>
              Cuando la vigencia se materialice, aquí verás las obligaciones,
              vencimientos y el avance por área.
            </p>
            <Link
              to={`/app/cumplimiento?seccion=calendario&year=${year}`}
              className="button button--secondary"
            >
              Revisar el calendario
            </Link>
          </div>
        )
      ) : (
        <>
          <section
            className="compliance-kpis"
            aria-label={`Indicadores principales de cumplimiento ${year}`}
          >
            <article className="compliance-kpi compliance-kpi--danger">
              <span className="compliance-kpi__label">Vencidas</span>
              <strong>{counts.overdue}</strong>
              <p>
                {counts.overdue > 0
                  ? 'Obligaciones abiertas con fecha anterior a hoy.'
                  : 'No tienes obligaciones vencidas en la vigencia.'}
              </p>
              <Link
                to={`/app/cumplimiento?seccion=calendario&year=${year}&status=overdue&view=list`}
                className="compliance-kpi__link"
              >
                Revisar vencidas
              </Link>
            </article>

            <article className="compliance-kpi compliance-kpi--warn">
              <span className="compliance-kpi__label">En los próximos 15 días</span>
              <strong>{counts.due_soon}</strong>
              <p>
                {counts.due_soon > 0
                  ? 'Obligaciones que requieren preparación inmediata.'
                  : 'Sin vencimientos inminentes en los próximos 15 días.'}
              </p>
              <Link
                to={`/app/cumplimiento?seccion=calendario&year=${year}&status=due_soon&view=list`}
                className="compliance-kpi__link"
              >
                Preparar evidencias
              </Link>
            </article>

            <article className="compliance-kpi compliance-kpi--ok">
              <span className="compliance-kpi__label">Cumplidas</span>
              <strong>
                {counts.done}
                <small> / {Math.max(0, counts.total - counts.not_applicable)}</small>
              </strong>
              <div
                className="compliance-progress"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(counts.completion_pct)}
                aria-label="Porcentaje de cumplimiento de la vigencia"
              >
                <span style={{ width: `${Math.min(100, counts.completion_pct)}%` }} />
              </div>
              <p>
                {formatPercent(counts.completion_pct)} de avance ·{' '}
                {counts.not_applicable} no aplica
              </p>
            </article>

            <article className="compliance-kpi compliance-kpi--assessment">
              <span className="compliance-kpi__label">Autoevaluación</span>
              <strong>
                {data.selfAssessment
                  ? formatPercent(data.selfAssessment.compliance_pct)
                  : '—'}
              </strong>
              <p>
                {data.selfAssessment
                  ? `${ratingLabel(data.selfAssessment.rating)} · estándares mínimos`
                  : 'Sin autoevaluación registrada para la vigencia.'}
              </p>
              <Link
                to={`/app/sst?seccion=mapa&year=${year}`}
                className="compliance-kpi__link"
              >
                Abrir Mapa PHVA
              </Link>
            </article>
          </section>

          <div className="compliance-two-col">
            <section className="panel compliance-panel" aria-labelledby="compliance-area-title">
              <div className="panel-header">
                <div>
                  <h2 id="compliance-area-title">Avance por área</h2>
                  <p>Distribución de obligaciones y pendientes de la vigencia.</p>
                </div>
                <span className="count-pill">{counts.total} obligaciones</span>
              </div>

              {byArea.length === 0 ? (
                <div className="empty-state empty-state--compact">
                  <h3>Aún no hay obligaciones materializadas</h3>
                  <p>
                    Ingresa al calendario para activar la vigencia {year}.
                  </p>
                </div>
              ) : (
                <ul className="compliance-area-list">
                  {byArea.map((area) => (
                    <li key={area.area}>
                      <div className="compliance-area-row__head">
                        <div>
                          <strong>{AREA_LABELS[area.area] ?? area.area}</strong>
                          <span className="table-secondary">
                            {area.done} de{' '}
                            {Math.max(0, area.total - area.not_applicable)}{' '}
                            cumplidas · {formatPercent(area.completion_pct)}
                          </span>
                        </div>
                        <div className="compliance-area-row__badges">
                          {area.overdue > 0 && (
                            <span className={STATUS_CLASSES.overdue}>
                              {area.overdue} vencida{area.overdue === 1 ? '' : 's'}
                            </span>
                          )}
                          {area.due_soon > 0 && (
                            <span className={STATUS_CLASSES.due_soon}>
                              {area.due_soon} por vencer
                            </span>
                          )}
                          <Link
                            to={`/app/cumplimiento?seccion=calendario&year=${year}&area=${area.area}&view=list`}
                            className="compliance-inline-link"
                          >
                            Ver obligaciones
                          </Link>
                        </div>
                      </div>
                      <div
                        className="compliance-progress compliance-progress--thin"
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(area.completion_pct)}
                        aria-label={`Avance de ${AREA_LABELS[area.area] ?? area.area}`}
                      >
                        <span
                          style={{
                            width: `${Math.min(100, area.completion_pct)}%`,
                          }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <aside className="compliance-side-stack" aria-label="Comparación y cierre">
              <section className="panel compliance-panel" aria-labelledby="compliance-compare-title">
                <div className="panel-header">
                  <div>
                    <h2 id="compliance-compare-title">Comparativo de vigencias</h2>
                    <p>
                      {previous
                        ? `La vigencia ${previous.year} se conserva para comparar el avance.`
                        : 'No hay una vigencia anterior disponible para comparar.'}
                    </p>
                  </div>
                </div>
                {previous ? (
                  <div className="compliance-compare">
                    <div className="compliance-compare__col">
                      <span className="table-secondary">{previous.year}</span>
                      <strong>
                        {formatPercent(previous.counts.completion_pct)}
                      </strong>
                      <span className="table-secondary">
                        {previous.counts.done} cumplidas ·{' '}
                        {previous.counts.overdue} vencidas
                      </span>
                    </div>
                    <div className="compliance-compare__divider" aria-hidden="true">
                      →
                    </div>
                    <div className="compliance-compare__col compliance-compare__col--current">
                      <span className="table-secondary">{year}</span>
                      <strong>{formatPercent(counts.completion_pct)}</strong>
                      <span className="table-secondary">
                        {counts.done} cumplidas · {counts.overdue} vencidas
                      </span>
                    </div>
                    {delta !== null && (
                      <p className="compliance-compare__delta">
                        {delta > 0
                          ? `+${formatPercent(delta)} frente a ${previous.year}`
                          : delta < 0
                            ? `${formatPercent(delta)} frente a ${previous.year}`
                            : `Sin variación frente a ${previous.year}`}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="table-secondary">
                    A partir de 2027 podrás comparar este tablero con 2026.
                  </p>
                )}
              </section>

              <section className="panel compliance-panel" aria-labelledby="compliance-alerts-title">
                <div className="panel-header">
                  <div>
                    <h2 id="compliance-alerts-title">Alertas y cierre</h2>
                    <p>Recordatorios internos y estado de la vigencia.</p>
                  </div>
                </div>
                <ul className="compliance-alert-list">
                  <li>
                    <span className={STATUS_CLASSES.overdue} aria-hidden="true">●</span>
                    <div>
                      <strong>Recordatorio preventivo</strong>
                      <span>
                        Los responsables reciben avisos 15 días antes del
                        vencimiento y alertas cuando la obligación vence.
                      </span>
                    </div>
                  </li>
                  <li>
                    <span className={STATUS_CLASSES.done} aria-hidden="true">●</span>
                    <div>
                      <strong>
                        {data.closure?.status === 'closed'
                          ? `Vigencia ${year} cerrada`
                          : `Cierre ${year} disponible`}
                      </strong>
                      <span>
                        {data.closure?.status === 'closed'
                          ? `Cerrada${data.closure.closed_at ? ` el ${formatDateOnly(data.closure.closed_at)}` : ''}.`
                          : counts.open > 0
                            ? `Hay ${counts.open} obligación(es) abiertas antes de cerrar.`
                            : 'Todas las obligaciones están resueltas. Puedes preparar el cierre anual.'}
                      </span>
                    </div>
                  </li>
                </ul>
                <Link
                  to={`/app/cumplimiento?seccion=cierre&year=${year}`}
                  className="button button--ghost button--small"
                >
                  Ir al cierre anual
                </Link>
              </section>
            </aside>
          </div>

          <section className="panel compliance-panel" aria-labelledby="compliance-upcoming-title">
            <div className="panel-header">
              <div>
                <h2 id="compliance-upcoming-title">Próximos vencimientos</h2>
                <p>
                  Obligaciones abiertas con fecha dentro de los próximos 30
                  días o ya vencidas.
                </p>
              </div>
              <Link
                to={`/app/cumplimiento?seccion=calendario&year=${year}&view=list`}
                className="button button--ghost button--small"
              >
                Ver todas
              </Link>
            </div>

            {data.upcoming.length === 0 ? (
              <div className="empty-state empty-state--compact">
                <h3>Sin vencimientos próximos</h3>
                <p>
                  No hay obligaciones abiertas que venzan en los próximos 30
                  días. Revisa el calendario completo para planificar el resto
                  de la vigencia.
                </p>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table compliance-table">
                  <thead>
                    <tr>
                      <th>Obligación</th>
                      <th>Área</th>
                      <th>Vence</th>
                      <th>Estado</th>
                      <th>Responsable</th>
                      <th>Evidencias</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.upcoming.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <Link
                            to={`/app/cumplimiento?obligacion=${item.id}`}
                            className="table-primary compliance-item-link"
                          >
                            {item.title}
                          </Link>
                          {item.legal_norm && (
                            <div className="table-secondary">{item.legal_norm}</div>
                          )}
                        </td>
                        <td>{AREA_SHORT_LABELS[item.area] ?? item.area}</td>
                        <td>
                          <div>{formatDateOnly(item.due_date)}</div>
                          <div className="table-secondary">{daysLabel(item)}</div>
                        </td>
                        <td>
                          <span className={STATUS_CLASSES[item.effective_status]}>
                            {STATUS_LABELS[item.effective_status]}
                          </span>
                        </td>
                        <td>{item.responsible_name ?? 'Sin asignar'}</td>
                        <td className="table-number">{item.evidence_count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <p className="compliance-footnote">
            {assessmentSummary(data.selfAssessment)} ·{' '}
            {AREA_ORDER.length} áreas monitoreadas · Los estados se calculan en
            el servidor con la fecha de hoy.
          </p>
        </>
      )}
    </section>
  );
}
