import { useMemo } from 'react';
import { formatIndicator } from './indicatorData';
import { buildIndicatorMonthSnapshot } from './indicatorMonthly';
import { useSstIndicatorData } from './useSstIndicatorData';

const MONTH_LABELS = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function displayValue(value: number | string) {
  return typeof value === 'number' ? value.toLocaleString('es-CO') : value;
}

export function IndicatorConsolidatedMatrix({ year }: { year: number }) {
  const data = useSstIndicatorData(year);

  const rows = useMemo(
    () =>
      MONTH_LABELS.map((label, index) => {
        const month = `${year}-${pad2(index + 1)}`;
        const snapshot = buildIndicatorMonthSnapshot(data, month);
        return {
          month,
          label,
          snapshot,
        };
      }),
    [data, year],
  );

  const totals = {
    workers: data.workers,
    accidents: data.atEvents.length,
    elCases: data.newElEvents.length,
    commonDays: data.commonIncapacityDays,
    workDays: data.workIncapacityDays,
    scheduledDays: data.scheduledDays,
    frequency: formatIndicator(data.frequency),
    severity: formatIndicator(data.severity),
    absenteeism: formatIndicator(data.absenteeism),
  };

  return (
    <section
      className="indicator-consolidated"
      aria-labelledby="indicator-consolidated-title"
    >
      <div className="form-section-heading">
        <h5 id="indicator-consolidated-title">Matriz consolidada por mes</h5>
        <p>
          Una sola tabla para revisar el mes: <strong>AT</strong> son los
          accidentes de trabajo reportados en 3.2.1; <strong>EL</strong> son
          los casos nuevos de enfermedad laboral de 3.2.2;{' '}
          <strong>Incapacidad común (EPS)</strong> e{' '}
          <strong>Incapacidad laboral (ARL)</strong> se expresan en días del
          cuadro de turnos.
        </p>
      </div>
      {data.isLoading && (
        <p className="table-secondary">Cargando matriz consolidada…</p>
      )}
      <div className="table-wrap" tabIndex={0}>
        <div className="indicator-consolidated__scroll">
          <table
            className="data-table indicator-consolidated__table"
            aria-label={`Matriz consolidada mensual de accidentalidad, enfermedad laboral y ausentismo del año ${year}`}
          >
            <thead>
              <tr>
                <th>Mes</th>
                <th className="table-number">Trabajadores</th>
                <th className="table-number">AT</th>
                <th className="table-number">EL</th>
                <th className="table-number">Incapacidad común (EPS)</th>
                <th className="table-number">Incapacidad laboral (ARL)</th>
                <th className="table-number">Días programados</th>
                <th className="table-number">Frecuencia</th>
                <th className="table-number">Severidad</th>
                <th className="table-number">Ausentismo</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ month, label, snapshot }) => {
                const hasHours = snapshot.hasHours;
                return (
                  <tr key={month}>
                    <td>
                      <strong>{label}</strong>
                    </td>
                    <td className="table-number">
                      {hasHours
                        ? displayValue(snapshot.workers)
                        : '—'}
                    </td>
                    <td className="table-number">
                      {displayValue(snapshot.atEvents)}
                    </td>
                    <td className="table-number">
                      {displayValue(snapshot.newElEvents)}
                    </td>
                    <td className="table-number">
                      {hasHours
                        ? displayValue(snapshot.commonIncapacityDays)
                        : '—'}
                    </td>
                    <td className="table-number">
                      {hasHours
                        ? displayValue(snapshot.workIncapacityDays)
                        : '—'}
                    </td>
                    <td className="table-number">
                      {hasHours
                        ? displayValue(snapshot.scheduledDays)
                        : '—'}
                    </td>
                    <td className="table-number">
                      {snapshot.frequency != null
                        ? formatIndicator(snapshot.frequency)
                        : '—'}
                    </td>
                    <td className="table-number">
                      {snapshot.severity != null
                        ? formatIndicator(snapshot.severity)
                        : '—'}
                    </td>
                    <td className="table-number">
                      {snapshot.absenteeism != null
                        ? formatIndicator(snapshot.absenteeism)
                        : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <td>
                  <strong>Total {year}</strong>
                </td>
                <td className="table-number">
                  {displayValue(totals.workers)}
                </td>
                <td className="table-number">
                  {displayValue(totals.accidents)}
                </td>
                <td className="table-number">
                  {displayValue(totals.elCases)}
                </td>
                <td className="table-number">
                  {displayValue(totals.commonDays)}
                </td>
                <td className="table-number">
                  {displayValue(totals.workDays)}
                </td>
                <td className="table-number">
                  {displayValue(totals.scheduledDays)}
                </td>
                <td className="table-number">{totals.frequency}</td>
                <td className="table-number">{totals.severity}</td>
                <td className="table-number">{totals.absenteeism}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </section>
  );
}
