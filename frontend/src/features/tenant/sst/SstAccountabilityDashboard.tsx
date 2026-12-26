import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../components/Alert';
import { formatDateOnly, formatDateTime } from '../../../lib/format';
import {
  useGetSstAccountabilityQuery,
  type SstAccountability,
  type SstAccountabilityMonth,
} from '../../api/tenantApi';
import { formatIndicatorByCode, monthLabel } from './indicatorData';
import { areaLabel } from './sstCaseLabels';

const RATING_LABELS: Record<string, string> = {
  aceptable: 'Aceptable',
  moderadamente_aceptable: 'Moderadamente aceptable',
  critico: 'Crítico',
};

const INDICATOR_GOALS = {
  frequency: 5,
  severity: 50,
  mortality: 0,
  prevalence: 2000,
  incidence: 1000,
  absence_rate: 1,
};

function money(value: number): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(value);
}

function number(value: number): string {
  return new Intl.NumberFormat('es-CO', {
    maximumFractionDigits: 2,
  }).format(value);
}

function indicatorValue(value: number | null): string {
  return value === null ? '—' : `${value.toFixed(2)} %`;
}

function complianceTone(value: number): string {
  if (value >= 80) return 'ok';
  if (value >= 60) return 'warn';
  return 'danger';
}

function indicatorTone(value: number, goal: number): string {
  return value <= goal ? 'ok' : 'danger';
}

function monthShort(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number);
  const label = new Intl.DateTimeFormat('es-CO', {
    month: 'short',
  })
    .format(new Date(year, (monthNumber ?? 1) - 1, 1))
    .replace('.', '');
  return `${label} ${String(year).slice(2)}`;
}

function csvCell(value: string | number | null): string {
  const text = value === null ? '' : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

function exportAccountabilityCsv(data: SstAccountability) {
  const header = [
    'Mes',
    'Trabajadores',
    'Horas programadas',
    'Días programados',
    'AT',
    'Días perdidos',
    'EL nuevas',
    'Incapacidades (días)',
    'Incapacidades comunes',
    'Incapacidades laborales',
    'Ausentismo (%)',
    'Capacitaciones ejecutadas',
    'Entregas EPP',
    'Casos abiertos',
    'Casos cerrados',
  ];
  const lines = data.months.map((month) =>
    [
      month.month,
      month.workers,
      month.hours,
      month.scheduled_days,
      month.at_count,
      month.lost_days,
      month.el_new,
      month.incapacity_days,
      month.common_incapacity_days,
      month.work_incapacity_days,
      month.absence_rate === null ? '' : month.absence_rate.toFixed(2),
      month.trainings_executed,
      month.epp_deliveries,
      month.cases_opened,
      month.cases_closed,
    ]
      .map(csvCell)
      .join(';'),
  );
  const csv = `\uFEFF${[header.map(csvCell).join(';'), ...lines].join('\r\n')}`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `rendicion-cuentas-sst-${data.year}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

interface SstAccountabilityDashboardProps {
  year: number;
  onYearChange: (year: number) => void;
}

export function SstAccountabilityDashboard({
  year,
  onYearChange,
}: SstAccountabilityDashboardProps) {
  const { data, isLoading, isError, refetch } = useGetSstAccountabilityQuery(
    { year },
    {
      refetchOnMountOrArgChange: true,
      refetchOnFocus: true,
      refetchOnReconnect: true,
      pollingInterval: 5 * 60 * 1000,
    },
  );
  const [selectedMonth, setSelectedMonth] = useState('');

  const years = useMemo(
    () => Array.from({ length: 5 }, (_, index) => year - 2 + index),
    [year],
  );

  const monthRows = useMemo(() => data?.months ?? [], [data?.months]);
  const visibleMonths = selectedMonth
    ? monthRows.filter((month) => month.month === selectedMonth)
    : monthRows;
  const selectedMonthRow = selectedMonth
    ? monthRows.find((month) => month.month === selectedMonth)
    : undefined;
  const selectedEvents = selectedMonth
    ? (data?.events ?? []).filter((event) => event.month === selectedMonth)
    : [];
  const selectedAtEvents = selectedEvents.filter(
    (event) => event.type === 'AT',
  );
  const selectedElEvents = selectedEvents.filter(
    (event) => event.type === 'EL',
  );

  const totals = useMemo(() => {
    return monthRows.reduce(
      (acc, month) => ({
        hours: acc.hours + month.hours,
        scheduled_days: acc.scheduled_days + month.scheduled_days,
        at_count: acc.at_count + month.at_count,
        lost_days: acc.lost_days + month.lost_days,
        el_new: acc.el_new + month.el_new,
        incapacity_days: acc.incapacity_days + month.incapacity_days,
        common_incapacity_days:
          acc.common_incapacity_days + month.common_incapacity_days,
        work_incapacity_days:
          acc.work_incapacity_days + month.work_incapacity_days,
        trainings_executed:
          acc.trainings_executed + month.trainings_executed,
        epp_deliveries: acc.epp_deliveries + month.epp_deliveries,
        cases_opened: acc.cases_opened + month.cases_opened,
        cases_closed: acc.cases_closed + month.cases_closed,
      }),
      {
        hours: 0,
        scheduled_days: 0,
        at_count: 0,
        lost_days: 0,
        el_new: 0,
        incapacity_days: 0,
        common_incapacity_days: 0,
        work_incapacity_days: 0,
        trainings_executed: 0,
        epp_deliveries: 0,
        cases_opened: 0,
        cases_closed: 0,
      },
    );
  }, [monthRows]);

  if (isLoading) {
    return (
      <section className="sst-accountability">
        <div className="sst-accountability__loading">
          <strong>Consolidando la rendición de cuentas…</strong>
          <span>
            Reuniendo indicadores, incapacidades, AT/EL, capacitación, EPP,
            presupuesto, casos y demás registros del SG-SST.
          </span>
        </div>
      </section>
    );
  }

  if (isError || !data) {
    return (
      <section className="sst-accountability">
        <Alert tone="error" title="No se pudo consolidar la rendición de cuentas">
          Revisa la conexión con el servidor y vuelve a intentar.{' '}
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => void refetch()}
          >
            Reintentar
          </button>
        </Alert>
      </section>
    );
  }

  const compliance = data.compliance;
  const compliancePct = compliance?.compliance_pct ?? 0;
  const complianceToneClass = compliance
    ? complianceTone(compliancePct)
    : 'neutral';
  const budget = data.budget;
  const cases = data.cases;
  const policy = data.policy;

  return (
    <section className="sst-accountability" aria-labelledby="sst-accountability-title">
      <div className="sst-accountability__header">
        <div>
          <span className="eyebrow">SG-SST · Estándar 2.6.1</span>
          <h3 id="sst-accountability-title">
            Rendición de cuentas consolidada
          </h3>
          <p>
            Resultados del SG-SST mes a mes y por año, construidos con los
            registros de la aplicación. No es una matriz paralela: es el
            tablero de dirección para rendir cuentas ante la alta dirección, el
            COPASST y la autoridad.
          </p>
        </div>
        <div className="sst-accountability__controls">
          <label className="field field--compact">
            <span>Año</span>
            <select
              className="input"
              value={year}
              onChange={(event) => {
                setSelectedMonth('');
                onYearChange(Number(event.target.value));
              }}
            >
              {years.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <label className="field field--compact">
            <span>Mes</span>
            <select
              className="input"
              value={selectedMonth}
              onChange={(event) => setSelectedMonth(event.target.value)}
            >
              <option value="">Todo el año</option>
              {monthRows.map((month) => (
                <option key={month.month} value={month.month}>
                  {monthLabel(month.month)}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="button button--primary button--small"
            onClick={() => exportAccountabilityCsv(data)}
          >
            Exportar CSV
          </button>
        </div>
      </div>

      <div className="sst-accountability__meta">
        <span>
          Generado: <strong>{formatDateTime(data.generated_at)}</strong>
        </span>
        <span>
          Trabajadores: <strong>{number(data.workers.count)}</strong> (
          {data.workers.source})
        </span>
        <span>
          Fuentes: <strong>{data.sources.length} módulos</strong> del SG-SST
        </span>
      </div>

      <div className="sst-accountability-kpis">
        <article className={`sst-kpi sst-kpi--${complianceToneClass}`}>
          <span className="stat-label">Cumplimiento PHVA</span>
          <strong>{compliance ? `${compliancePct.toFixed(1)} %` : '—'}</strong>
          <span>
            {compliance
              ? `${RATING_LABELS[compliance.rating ?? ''] ?? compliance.rating ?? 'Sin calificación'} · ${compliance.compliant}/${compliance.total} estándares`
              : 'Sin autoevaluación del año'}
          </span>
        </article>
        <article className="sst-kpi">
          <span className="stat-label">Trabajadores</span>
          <strong>{number(data.workers.count)}</strong>
          <span>{data.workers.source}</span>
        </article>
        <article className="sst-kpi sst-kpi--danger">
          <span className="stat-label">Accidentes de trabajo</span>
          <strong>{number(data.indicators.at_count)}</strong>
          <span>
            {data.indicators.fatal_at_count} mortal(es) ·{' '}
            {number(data.indicators.lost_days)} día(s) perdido(s)
          </span>
        </article>
        <article className="sst-kpi sst-kpi--warn">
          <span className="stat-label">Enfermedad laboral</span>
          <strong>{number(data.indicators.new_el_count)}</strong>
          <span>
            nuevas · {data.indicators.prevalent_el_count} prevalentes
          </span>
        </article>
        <article className="sst-kpi sst-kpi--warn">
          <span className="stat-label">Incapacidades</span>
          <strong>{number(data.indicators.incapacity_days)}</strong>
          <span>
            días · {data.indicators.pending_incapacities} pendiente(s)
          </span>
        </article>
        <article className="sst-kpi sst-kpi--info">
          <span className="stat-label">Ausentismo por causa médica</span>
          <strong>
            {data.indicators.scheduled_days > 0
              ? indicatorValue(data.indicators.absence_rate)
              : '—'}
          </strong>
          <span>
            {data.indicators.scheduled_days > 0
              ? `${number(
                  data.indicators.common_incapacity_days +
                    data.indicators.work_incapacity_days,
                )} de ${number(
                  data.indicators.scheduled_days,
                )} días programados (EPS + ARL)`
              : 'Sin cuadro de turnos para calcular'}
          </span>
        </article>
        <article
          className={`sst-kpi ${cases.open > 0 ? 'sst-kpi--info' : 'sst-kpi--ok'}`}
        >
          <span className="stat-label">Casos por áreas</span>
          <strong>{number(cases.open)}</strong>
          <span>
            abiertos de {number(cases.total)} · {number(cases.closed)} cerrados
          </span>
        </article>
        <article
          className={`sst-kpi ${
            budget
              ? budget.execution_pct >= 90
                ? 'sst-kpi--ok'
                : 'sst-kpi--warn'
              : ''
          }`}
        >
          <span className="stat-label">Ejecución presupuestal</span>
          <strong>{budget ? `${budget.execution_pct.toFixed(1)} %` : '—'}</strong>
          <span>
            {budget
              ? `${money(budget.executed_total)} de ${money(
                  budget.approved_total,
                )}`
              : 'Sin presupuesto 1.1.3 registrado'}
          </span>
        </article>
      </div>

      <section className="sst-accountability-indicators">
        <div className="form-section-heading">
          <div>
            <h4>Indicadores mínimos de la Resolución 0312</h4>
            <p>
              Resultados del año con la fórmula del artículo 30. La meta es una
              referencia del plan; el valor oficial se calcula con los datos de
              la aplicación.
            </p>
          </div>
          <Link
            to="/app/sst?seccion=estandares&estandar=6.1.1&tab=registro"
            className="button button--ghost button--small"
          >
            Ver definición de indicadores
          </Link>
        </div>
        <div className="sst-accountability-indicators__grid">
          {[
            {
              code: '3.3.1',
              label: 'Frecuencia de accidentalidad',
              value: data.indicators.frequency,
              goal: INDICATOR_GOALS.frequency,
              detail: `${data.indicators.at_count} AT / ${data.workers.count} trabajadores`,
            },
            {
              code: '3.3.2',
              label: 'Severidad de accidentalidad',
              value: data.indicators.severity,
              goal: INDICATOR_GOALS.severity,
              detail: `${data.indicators.lost_days} de incapacidad + ${data.indicators.charged_days} cargados / ${data.workers.count} trabajadores`,
            },
            {
              code: '3.3.3',
              label: 'Mortalidad por AT',
              value: data.indicators.mortality,
              goal: INDICATOR_GOALS.mortality,
              detail: `${data.indicators.fatal_at_count} AT mortales / ${data.indicators.at_count} AT`,
            },
            {
              code: '3.3.4',
              label: 'Prevalencia de EL',
              value: data.indicators.prevalence,
              goal: INDICATOR_GOALS.prevalence,
              detail: `${data.indicators.prevalent_el_count} casos existentes · promedio de ${data.workers.average_count} trabajadores`,
            },
            {
              code: '3.3.5',
              label: 'Incidencia de EL',
              value: data.indicators.incidence,
              goal: INDICATOR_GOALS.incidence,
              detail: `${data.indicators.new_el_count} casos nuevos · promedio de ${data.workers.average_count} trabajadores`,
            },
            {
              code: '3.3.6',
              label: 'Ausentismo por causa médica',
              value: data.indicators.absence_rate,
              goal: INDICATOR_GOALS.absence_rate,
              detail:
                data.indicators.scheduled_days > 0
                  ? `${data.indicators.common_incapacity_days + data.indicators.work_incapacity_days} días (EPS + ARL) / ${data.indicators.scheduled_days} programados`
                  : 'Sin días programados',
            },
          ].map((indicator) => (
            <article key={indicator.label} className="sst-accountability-indicator">
              <div>
                <span className="stat-label">{indicator.label}</span>
                <strong>
                  {formatIndicatorByCode(indicator.code, indicator.value)}
                </strong>
              </div>
              <span
                className={`badge badge--${indicatorTone(
                  indicator.value,
                  indicator.goal,
                )}`}
              >
                Meta ≤ {formatIndicatorByCode(indicator.code, indicator.goal)}
              </span>
              <small>{indicator.detail}</small>
            </article>
          ))}
        </div>
      </section>

      <section className="sst-accountability-monthly">
        <div className="form-section-heading">
          <div>
            <h4>Resultados mes a mes</h4>
            <p>
              {selectedMonth
                ? `Detalle de ${monthLabel(selectedMonth)}.`
                : 'Los 12 meses del año. Selecciona un mes para ver el detalle de eventos y casos.'}
            </p>
            <p className="table-secondary">
              Desliza la tabla horizontalmente para ver todas las columnas.
            </p>
          </div>
          {selectedMonth && (
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => setSelectedMonth('')}
            >
              Ver todo el año
            </button>
          )}
        </div>
        <div className="table-wrap" tabIndex={0}>
          <table className="data-table sst-accountability-table">
            <thead>
              <tr>
                <th>Mes</th>
                <th>Trabajadores</th>
                <th>Horas programadas</th>
                <th>AT</th>
                <th>Días perdidos</th>
                <th>EL nuevas</th>
                <th>Incapacidades (días)</th>
                <th>Ausentismo</th>
                <th>Capacitaciones</th>
                <th>EPP entregados</th>
                <th>Casos abiertos</th>
                <th>Casos cerrados</th>
              </tr>
            </thead>
            <tbody>
              {visibleMonths.map((month) => (
                <AccountabilityMonthRow key={month.month} month={month} />
              ))}
            </tbody>
            {!selectedMonth && (
              <tfoot>
                <tr>
                  <td>Total año</td>
                  <td>{number(data.workers.count)}</td>
                  <td>{number(totals.hours)}</td>
                  <td>{number(totals.at_count)}</td>
                  <td>{number(totals.lost_days)}</td>
                  <td>{number(totals.el_new)}</td>
                  <td>{number(totals.incapacity_days)}</td>
                  <td>
                    {data.indicators.scheduled_days > 0
                      ? indicatorValue(data.indicators.absence_rate)
                      : '—'}
                  </td>
                  <td>{number(totals.trainings_executed)}</td>
                  <td>{number(totals.epp_deliveries)}</td>
                  <td>{number(totals.cases_opened)}</td>
                  <td>{number(totals.cases_closed)}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>

      {selectedMonth && selectedMonthRow && (
        <section className="sst-accountability-month-detail">
          <div className="form-section-heading">
            <div>
              <h4>Detalle de {monthLabel(selectedMonth)}</h4>
              <p>
                Eventos, incapacidades y gestión del mes seleccionado.
              </p>
            </div>
          </div>
          <div className="sst-accountability-month-detail__grid">
            <div>
              <span className="stat-label">Días de incapacidad</span>
              <strong>{number(selectedMonthRow.incapacity_days)}</strong>
              <small>
                {number(selectedMonthRow.common_incapacity_days)} comunes ·{' '}
                {number(selectedMonthRow.work_incapacity_days)} laborales
              </small>
            </div>
            <div>
              <span className="stat-label">Casos abiertos / cerrados</span>
              <strong>
                {number(selectedMonthRow.cases_opened)} /{' '}
                {number(selectedMonthRow.cases_closed)}
              </strong>
              <small>Reportados en el mes</small>
            </div>
            <div>
              <span className="stat-label">Capacitaciones ejecutadas</span>
              <strong>{number(selectedMonthRow.trainings_executed)}</strong>
              <small>Programa 1.2.1</small>
            </div>
            <div>
              <span className="stat-label">EPP entregados</span>
              <strong>{number(selectedMonthRow.epp_items)}</strong>
              <small>{number(selectedMonthRow.epp_deliveries)} entrega(s)</small>
            </div>
          </div>
          <div className="sst-accountability-events">
            <div>
              <h5>Accidentes de trabajo</h5>
              {selectedAtEvents.length === 0 ? (
                <p className="table-secondary">
                  No hay AT reportados en este mes.
                </p>
              ) : (
                <ul>
                  {selectedAtEvents.map((event) => (
                    <li key={event.id}>
                      <strong>{event.title}</strong>
                      <span>
                        {event.worker} · {formatDateOnly(event.date)} ·{' '}
                        {event.lost_days} día(s) perdido(s)
                      </span>
                      {event.diagnosis && <small>{event.diagnosis}</small>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h5>Enfermedad laboral</h5>
              {selectedElEvents.length === 0 ? (
                <p className="table-secondary">
                  No hay EL nuevas reportadas en este mes.
                </p>
              ) : (
                <ul>
                  {selectedElEvents.map((event) => (
                    <li key={event.id}>
                      <strong>{event.title}</strong>
                      <span>
                        {event.worker} · {formatDateOnly(event.date)}
                      </span>
                      {event.diagnosis && <small>{event.diagnosis}</small>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      )}

      <section className="sst-accountability-cases">
        <div className="form-section-heading">
          <div>
            <h4>Casos por áreas</h4>
            <p>
              El canal tipo GLPI permite reportar con foto y remitir el caso
              entre áreas conservando el historial. Ejemplo: SST recibe una
              silla dañada, Mantenimiento evalúa la reparación, Activos fijos
              verifica inventario y Compras compra si no hay disponible.
            </p>
          </div>
          <Link
            to="/app/sst/comunicacion?vista=casos"
            className="button button--primary button--small"
          >
            Abrir bandeja de casos
          </Link>
        </div>
        <div className="sst-accountability-cases__grid">
          {cases.by_area.map((area) => (
            <Link
              key={area.area}
              to={`/app/sst/comunicacion?vista=casos&area=${area.area}`}
              className={`sst-case-area-card sst-case-area-card--${area.area}`}
            >
              <span>{areaLabel(area.area)}</span>
              <strong>{number(area.open)}</strong>
              <small>
                abiertos de {number(area.total)} ·{' '}
                {number(area.participated)} gestionado(s)
              </small>
            </Link>
          ))}
        </div>
        <p className="table-secondary">
          Tiempo promedio de cierre: {number(cases.avg_resolution_days)} día(s).
          Casos resueltos: {number(cases.resolved)}.
        </p>
      </section>

      <section className="sst-accountability-grid">
        <article className="sst-accountability-card">
          <div className="form-section-heading">
            <h4>Presupuesto SST</h4>
          </div>
          {budget ? (
            <div className="sst-accountability-budget">
              <div>
                <span className="stat-label">Aprobado</span>
                <strong>{money(budget.approved_total)}</strong>
              </div>
              <div>
                <span className="stat-label">Ejecutado</span>
                <strong>{money(budget.executed_total)}</strong>
              </div>
              <div>
                <span className="stat-label">Saldo</span>
                <strong>{money(budget.remaining_total)}</strong>
              </div>
              <div>
                <span className="stat-label">Proyección próximo año</span>
                <strong>{money(budget.next_year_projection)}</strong>
              </div>
              <p className="table-secondary">
                {budget.expenses_count} gasto(s) registrados ·{' '}
                {budget.execution_pct.toFixed(1)} % de ejecución.
              </p>
            </div>
          ) : (
            <p className="table-secondary">
              Aún no hay presupuesto del estándar 1.1.3 para este año.
            </p>
          )}
        </article>

        <article className="sst-accountability-card">
          <div className="form-section-heading">
            <h4>Salud, EPP y emergencias</h4>
          </div>
          <dl className="sst-accountability-facts">
            <div>
              <dt>EMO realizados</dt>
              <dd>{number(data.emo.performed)}</dd>
            </div>
            <div>
              <dt>EMO pendientes</dt>
              <dd>{number(data.emo.pending)}</dd>
            </div>
            <div>
              <dt>EMO próximos 30 días</dt>
              <dd>{number(data.emo.due_soon)}</dd>
            </div>
            <div>
              <dt>Entregas EPP</dt>
              <dd>{number(data.epp.deliveries)}</dd>
            </div>
            <div>
              <dt>Ítems EPP</dt>
              <dd>{number(data.epp.items)}</dd>
            </div>
            <div>
              <dt>Mediciones higiene</dt>
              <dd>{number(data.hygiene.measurements)}</dd>
            </div>
            <div>
              <dt>Dosimetrías</dt>
              <dd>{number(data.hygiene.dosimetry)}</dd>
            </div>
            <div>
              <dt>Alertas higiene abiertas</dt>
              <dd>
                {number(data.hygiene.open_alerts)}
                {data.hygiene.critical_alerts > 0 && (
                  <span className="badge badge--danger">
                    {data.hygiene.critical_alerts} crítica(s)
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt>Simulacros ejecutados</dt>
              <dd>
                {number(data.emergency.executed)} /{' '}
                {number(data.emergency.total)}
              </dd>
            </div>
          </dl>
        </article>

        <article className="sst-accountability-card">
          <div className="form-section-heading">
            <h4>Planes, comités y mejora</h4>
          </div>
          <dl className="sst-accountability-facts">
            <div>
              <dt>Plan anual</dt>
              <dd>
                {number(data.management.plan_anual.completed)} /{' '}
                {number(data.management.plan_anual.total)}
              </dd>
            </div>
            <div>
              <dt>Acciones de mejora</dt>
              <dd>
                {number(data.management.improvements.completed)} /{' '}
                {number(data.management.improvements.total)}
              </dd>
            </div>
            <div>
              <dt>Comités conformados</dt>
              <dd>
                {number(data.committees.conformed)} /{' '}
                {number(data.committees.total)}
              </dd>
            </div>
            <div>
              <dt>Capacitaciones ejecutadas</dt>
              <dd>
                {number(data.training.executed)} / {number(data.training.total)}
              </dd>
            </div>
            <div>
              <dt>Fuente de capacitación</dt>
              <dd>{data.training.source}</dd>
            </div>
            <div>
              <dt>Inspecciones</dt>
              <dd>
                {number(
                  data.management.by_type.inspeccion?.completed ?? 0,
                )}{' '}
                / {number(data.management.by_type.inspeccion?.total ?? 0)}
              </dd>
            </div>
            <div>
              <dt>Mantenimientos</dt>
              <dd>
                {number(
                  data.management.by_type.mantenimiento?.completed ?? 0,
                )}{' '}
                / {number(data.management.by_type.mantenimiento?.total ?? 0)}
              </dd>
            </div>
          </dl>
        </article>

        <article className="sst-accountability-card">
          <div className="form-section-heading">
            <h4>Política y divulgación</h4>
          </div>
          {policy ? (
            <div className="sst-accountability-policy">
              <div>
                <span className="stat-label">Versión vigente</span>
                <strong>{policy.version}</strong>
              </div>
              <div>
                <span className="stat-label">Publicada</span>
                <strong>{formatDateTime(policy.published_at)}</strong>
              </div>
              <div>
                <span className="stat-label">Acuses</span>
                <strong>
                  {number(policy.acknowledged)} / {number(policy.eligible)}
                </strong>
              </div>
              <div>
                <span className="stat-label">Pendientes</span>
                <strong>{number(policy.pending)}</strong>
              </div>
              <Link
                to="/app/sst/direccion?seccion=politica"
                className="button button--ghost button--small"
              >
                Ver política y acuses
              </Link>
            </div>
          ) : (
            <p className="table-secondary">
              Aún no hay una política publicada desde el estándar 2.1.1.
            </p>
          )}
        </article>
      </section>

      <details className="sst-accountability-sources">
        <summary>Fuentes y trazabilidad del informe</summary>
        <p>
          Cada cifra se calcula con registros existentes en la aplicación. No se
          crean listas paralelas ni se duplican eventos.
        </p>
        <ul>
          {data.sources.map((source) => (
            <li key={source}>{source}</li>
          ))}
        </ul>
        <p className="table-secondary">
          Para el acta formal, revisa la matriz de rendición de cuentas y guarda
          los compromisos con responsable y fecha.
        </p>
      </details>
    </section>
  );
}

function AccountabilityMonthRow({ month }: { month: SstAccountabilityMonth }) {
  return (
    <tr>
      <td>
        <strong>{monthShort(month.month)}</strong>
      </td>
      <td>{number(month.workers)}</td>
      <td>{number(month.hours)}</td>
      <td>{number(month.at_count)}</td>
      <td>{number(month.lost_days)}</td>
      <td>{number(month.el_new)}</td>
      <td>
        {number(month.incapacity_days)}
        <span className="table-secondary">
          {month.common_incapacity_days} comunes /{' '}
          {month.work_incapacity_days} laborales
        </span>
      </td>
      <td>
        {month.absence_rate === null
          ? '—'
          : `${month.absence_rate.toFixed(2)} %`}
      </td>
      <td>{number(month.trainings_executed)}</td>
      <td>{number(month.epp_items)}</td>
      <td>{number(month.cases_opened)}</td>
      <td>{number(month.cases_closed)}</td>
    </tr>
  );
}
