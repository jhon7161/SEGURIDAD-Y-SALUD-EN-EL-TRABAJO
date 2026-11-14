import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../components/Alert';
import { useGetSstYearHoursQuery } from '../../api/tenantApi';
import { formatIndicator, monthLabel } from './indicatorData';
import { useSstIndicatorData } from './useSstIndicatorData';

const INDICATORS = [
  {
    code: '3.3.1',
    title: 'Frecuencia de accidentalidad',
    source: 'Investigaciones AT + autoevaluación',
    kind: 'Automático',
    description:
      'Fórmula: (número de AT / número de trabajadores) × 100. Toma los AT de 3.2.1 y el número de trabajadores de la autoevaluación.',
  },
  {
    code: '3.3.2',
    title: 'Severidad de accidentalidad',
    source: 'Investigaciones AT + autoevaluación',
    kind: 'Automático',
    description:
      'Fórmula: (días perdidos por AT / número de trabajadores) × 100. Los días perdidos se toman de las investigaciones de 3.2.1 y 3.2.2.',
  },
  {
    code: '3.3.3',
    title: 'Mortalidad por accidente de trabajo',
    source: 'Investigaciones AT + autoevaluación',
    kind: 'Automático',
    description:
      'Fórmula: (AT mortales / total de AT) × 100. La condición de mortalidad se registra en la severidad del evento.',
  },
  {
    code: '3.3.4',
    title: 'Prevalencia de enfermedad laboral',
    source: 'Investigaciones EL + autoevaluación',
    kind: 'Automático',
    description:
      'Fórmula: (casos existentes de EL / número de trabajadores) × 100. Incluye casos de años anteriores que siguen activos.',
  },
  {
    code: '3.3.5',
    title: 'Incidencia de enfermedad laboral',
    source: 'Investigaciones EL + autoevaluación',
    kind: 'Automático',
    description:
      'Fórmula: (casos nuevos de EL / número de trabajadores) × 100. Solo cuenta los diagnósticos del periodo.',
  },
  {
    code: '3.3.6',
    title: 'Ausentismo por causa médica',
    source: 'Cuadro de turnos · incapacidad común',
    kind: 'Automático',
    description:
      'Fórmula: (días de incapacidad común / días programados) × 100. Toma los días de incapacidad de origen común (EPS) y los días programados del cuadro de turnos.',
  },
];

function percent(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return Math.round((numerator / denominator) * 10000) / 100;
}

function countLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function TenantSstMeasurementsPage() {
  const year = new Date().getFullYear();
  const indicators = useSstIndicatorData(year);
  const { data, isLoading } = useGetSstYearHoursQuery({ year });
  const months = useMemo(
    () =>
      [...(data?.months ?? [])]
        .filter(
          (item) =>
            item.scheduled_days > 0 ||
            item.common_incapacity_days > 0 ||
            item.work_incapacity_days > 0,
        )
        .sort((a, b) => a.month.localeCompare(b.month)),
    [data?.months],
  );

  const totals = useMemo(
    () => ({
      scheduledDays: months.reduce(
        (total, item) => total + item.scheduled_days,
        0,
      ),
      common: months.reduce(
        (total, item) => total + item.common_incapacity_days,
        0,
      ),
      work: months.reduce(
        (total, item) => total + item.work_incapacity_days,
        0,
      ),
      absences: months.reduce((total, item) => total + item.absences, 0),
    }),
    [months],
  );

  const resultByCode = useMemo<Record<string, string>>(
    () => ({
      '3.3.1': formatIndicator(indicators.frequency),
      '3.3.2': formatIndicator(indicators.severity),
      '3.3.3': formatIndicator(indicators.mortality),
      '3.3.4': formatIndicator(indicators.prevalence),
      '3.3.5': formatIndicator(indicators.incidence),
      '3.3.6': formatIndicator(
        percent(totals.common, totals.scheduledDays),
      ),
    }),
    [
      indicators.frequency,
      indicators.incidence,
      indicators.mortality,
      indicators.prevalence,
      indicators.severity,
      totals.common,
      totals.scheduledDays,
    ],
  );

  const detailByCode = useMemo<Record<string, string>>(
    () => ({
      '3.3.1': `${countLabel(indicators.atEvents.length, 'AT', 'AT')} / ${indicators.workers} trabajadores`,
      '3.3.2': `${indicators.lostDays} días perdidos / ${indicators.workers} trabajadores`,
      '3.3.3': `${countLabel(indicators.fatalAtEvents.length, 'AT mortal', 'AT mortales')} / ${countLabel(indicators.atEvents.length, 'AT', 'AT')}`,
      '3.3.4': `${countLabel(indicators.prevalentElEvents.length, 'caso existente', 'casos existentes')} / ${indicators.workers} trabajadores`,
      '3.3.5': `${countLabel(indicators.newElEvents.length, 'caso nuevo', 'casos nuevos')} / ${indicators.workers} trabajadores`,
      '3.3.6': `${totals.common} días de incapacidad / ${totals.scheduledDays} días programados`,
    }),
    [
      indicators.atEvents.length,
      indicators.fatalAtEvents.length,
      indicators.lostDays,
      indicators.newElEvents.length,
      indicators.prevalentElEvents.length,
      indicators.workers,
      totals.common,
      totals.scheduledDays,
    ],
  );

  return (
    <section className="panel panel--module">
      <div className="module-heading">
        <div>
          <span className="module-chip">SST · Indicadores 3.3</span>
          <h2>Indicadores 3.3: accidentalidad y ausentismo</h2>
          <p>
            Resultados calculados con las fórmulas del artículo 30 de la
            Resolución 0312 de 2019. Los eventos se toman de las investigaciones
            AT/EL y el número de trabajadores de la autoevaluación vigente.
          </p>
        </div>
        <div className="row-actions">
          <Link to="/app/turnos" className="button button--ghost button--small">
            Abrir cuadro de turnos
          </Link>
          <Link
            to="/app/sst/cumplimiento/autoevaluacion"
            className="button button--ghost button--small"
          >
            Ver autoevaluación
          </Link>
          <Link
            to="/app/sst/cumplimiento/estandares/6.1.1?tab=registro"
            className="button button--primary button--small"
          >
            Abrir indicadores 6.1.1
          </Link>
        </div>
      </div>

      <div className="stats-grid" style={{ padding: '16px' }}>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Trabajadores (denominador)</span>
          <strong className="stat-value">{indicators.workers}</strong>
          <span className="table-secondary">
            {indicators.workerSourceLabel}
          </span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Frecuencia de accidentalidad</span>
          <strong className="stat-value">
            {formatIndicator(indicators.frequency)}
          </strong>
          <span className="table-secondary">
            {countLabel(indicators.atEvents.length, 'AT', 'AT')} en {year}
          </span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Severidad de accidentalidad</span>
          <strong className="stat-value">
            {formatIndicator(indicators.severity)}
          </strong>
          <span className="table-secondary">
            {indicators.lostDays} días perdidos
          </span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Mortalidad por AT</span>
          <strong className="stat-value">
            {formatIndicator(indicators.mortality)}
          </strong>
          <span className="table-secondary">
            {countLabel(
              indicators.fatalAtEvents.length,
              'AT mortal',
              'AT mortales',
            )}
          </span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Prevalencia de EL</span>
          <strong className="stat-value">
            {formatIndicator(indicators.prevalence)}
          </strong>
          <span className="table-secondary">
            {countLabel(
              indicators.prevalentElEvents.length,
              'caso existente',
              'casos existentes',
            )}
          </span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Incidencia de EL</span>
          <strong className="stat-value">
            {formatIndicator(indicators.incidence)}
          </strong>
          <span className="table-secondary">
            {countLabel(
              indicators.newElEvents.length,
              'caso nuevo',
              'casos nuevos',
            )}
          </span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Ausentismo común</span>
          <strong className="stat-value">
            {formatIndicator(percent(totals.common, totals.scheduledDays))}
          </strong>
          <span className="table-secondary">
            {totals.common} de {totals.scheduledDays} días programados
          </span>
        </article>
      </div>

      <div className="form-section" style={{ margin: '0 16px 16px' }}>
        <Alert tone="info" title="Origen de los datos">
          Los cinco indicadores de accidentalidad y enfermedad laboral se
          calculan automáticamente con las investigaciones de{' '}
          <strong>3.2.1</strong> y <strong>3.2.2</strong>. El número de
          trabajadores se toma de la autoevaluación y, si falta, del máximo del
          cuadro de turnos. <strong>3.3.6</strong> usa las incapacidades de
          origen común (EPS) y los días programados del cuadro de turnos. Las
          incapacidades de origen laboral (ARL) no se suman al ausentismo común.
        </Alert>
      </div>

      <div className="table-wrap" tabIndex={0}>
        <table className="data-table data-table--wide">
          <thead>
            <tr>
              <th>Indicador</th>
              <th>Resultado {year}</th>
              <th>Datos usados</th>
              <th>Fuente principal</th>
              <th>Fórmula y modo</th>
              <th>Abrir</th>
            </tr>
          </thead>
          <tbody>
            {INDICATORS.map((indicator) => (
              <tr key={indicator.code}>
                <td>
                  <div className="table-primary">{indicator.title}</div>
                  <div className="table-secondary">{indicator.code}</div>
                </td>
                <td>
                  <strong className="sst-measurement-table__result">
                    {resultByCode[indicator.code]}
                  </strong>
                </td>
                <td>{detailByCode[indicator.code]}</td>
                <td>{indicator.source}</td>
                <td>
                  <div>{indicator.description}</div>
                  <span className="badge badge--self-compliant">
                    {indicator.kind}
                  </span>
                </td>
                <td>
                  <Link
                    to={`/app/sst/cumplimiento/estandares/${indicator.code}?tab=registro`}
                    className="button button--ghost button--small"
                  >
                    Ver estándar
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="form-section" style={{ margin: '16px' }}>
        <div className="form-section-heading">
          <div>
            <span className="module-chip">Cuadro de turnos</span>
            <h3>Incapacidades y días programados por mes</h3>
            <p>
              Datos tomados de los turnos y de las novedades aprobadas. La
              columna de origen común es la que alimenta el ausentismo de 3.3.6.
            </p>
          </div>
        </div>
        {isLoading && <p className="table-secondary">Cargando turnos…</p>}
        {!isLoading && months.length === 0 && (
          <Alert tone="warning">
            No hay turnos ni incapacidades cargadas para {year}. Carga el cuadro
            de turnos o registra las filas manualmente en 3.3.6.
          </Alert>
        )}
        {months.length > 0 && (
          <div className="table-wrap" tabIndex={0}>
            <table className="data-table data-table--wide">
              <thead>
                <tr>
                  <th>Mes</th>
                  <th>Trabajadores</th>
                  <th>Días programados</th>
                  <th>Incapacidad común</th>
                  <th>Incapacidad laboral</th>
                  <th>Ausentismo común</th>
                </tr>
              </thead>
              <tbody>
                {months.map((item) => (
                  <tr key={item.month}>
                    <td>{monthLabel(item.month)}</td>
                    <td>{item.workers}</td>
                    <td>{item.scheduled_days}</td>
                    <td>{item.common_incapacity_days}</td>
                    <td>{item.work_incapacity_days}</td>
                    <td>
                      {percent(
                        item.common_incapacity_days,
                        item.scheduled_days,
                      ).toFixed(2)}{' '}
                      %
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
