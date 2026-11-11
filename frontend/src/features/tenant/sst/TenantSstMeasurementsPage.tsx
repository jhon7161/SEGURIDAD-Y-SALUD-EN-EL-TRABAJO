import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../components/Alert';
import { useGetSstYearHoursQuery } from '../../api/tenantApi';

const INDICATORS = [
  {
    code: '3.3.1',
    title: 'Frecuencia de accidentalidad',
    source: 'Cuadro de turnos + 3.2.1',
    kind: 'Automático',
    description:
      'Toma los trabajadores del cuadro de turnos y los AT reportados en 3.2.1, FURAT e investigaciones.',
  },
  {
    code: '3.3.2',
    title: 'Severidad de accidentalidad',
    source: 'Investigaciones AT',
    kind: 'Semiautomático',
    description:
      'Los días perdidos se consolidan desde las investigaciones y el SST confirma el periodo.',
  },
  {
    code: '3.3.3',
    title: 'Mortalidad por accidente de trabajo',
    source: 'Reportes ARL / 3.2.1',
    kind: 'Manual SST',
    description:
      'El SST registra los AT mortales y el total de AT del periodo con soporte de la ARL.',
  },
  {
    code: '3.3.4',
    title: 'Prevalencia de enfermedad laboral',
    source: 'EMO + ARL',
    kind: 'Manual SST',
    description:
      'Se registran los casos existentes de enfermedad laboral y el número de trabajadores.',
  },
  {
    code: '3.3.5',
    title: 'Incidencia de enfermedad laboral',
    source: 'EMO + ARL',
    kind: 'Manual SST',
    description:
      'Se registran los casos nuevos de enfermedad laboral del periodo.',
  },
  {
    code: '3.3.6',
    title: 'Ausentismo por causa médica',
    source: 'Cuadro de turnos · incapacidad común',
    kind: 'Automático',
    description:
      'Toma los días de incapacidad de origen común (EPS) y los días programados del cuadro de turnos.',
  },
];

function monthLabel(month: string): string {
  const [year, value] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('es-CO', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, (value ?? 1) - 1, 1));
}

function percent(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return Math.round((numerator / denominator) * 10000) / 100;
}

export function TenantSstMeasurementsPage() {
  const year = new Date().getFullYear();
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

  return (
    <section className="panel panel--module">
      <div className="module-heading">
        <div>
          <span className="module-chip">SST · Medición</span>
          <h2>Mediciones de los estándares</h2>
          <p>
            Un solo lugar para ver qué datos vienen del cuadro de turnos y cuáles
            debe registrar el SST. Los indicadores se guardan en los estándares
            3.3.1 a 3.3.6.
          </p>
        </div>
        <div className="row-actions">
          <Link to="/app/turnos" className="button button--ghost button--small">
            Abrir cuadro de turnos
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
          <span className="stat-label">Días programados {year}</span>
          <strong className="stat-value">{totals.scheduledDays}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Incapacidad común (EPS)</span>
          <strong className="stat-value">{totals.common}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Incapacidad laboral (ARL)</span>
          <strong className="stat-value">{totals.work}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Ausentismo común</span>
          <strong className="stat-value">
            {percent(totals.common, totals.scheduledDays).toFixed(2)} %
          </strong>
        </article>
      </div>

      <div className="form-section" style={{ margin: '0 16px 16px' }}>
        <Alert tone="info" title="Origen de los datos">
          <strong>3.3.1</strong> y <strong>3.3.6</strong> se alimentan del cuadro
          de turnos y de los reportes de AT/EL. <strong>3.3.2</strong> a{' '}
          <strong>3.3.5</strong> se registran en el estándar por el SST con
          soporte de la ARL, el EMO y las investigaciones. Las incapacidades de
          origen laboral (ARL) no se suman al ausentismo por causa médica común.
        </Alert>
      </div>

      <div className="table-wrap" tabIndex={0}>
        <table className="data-table data-table--wide">
          <thead>
            <tr>
              <th>Indicador</th>
              <th>Fuente principal</th>
              <th>Modo</th>
              <th>Qué toma del cuadro de turnos</th>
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
                <td>{indicator.source}</td>
                <td>
                  <span
                    className={
                      indicator.kind === 'Automático'
                        ? 'badge badge--self-compliant'
                        : indicator.kind === 'Semiautomático'
                          ? 'badge badge--self-partial'
                          : 'badge badge--self-pending'
                    }
                  >
                    {indicator.kind}
                  </span>
                </td>
                <td>{indicator.description}</td>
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
