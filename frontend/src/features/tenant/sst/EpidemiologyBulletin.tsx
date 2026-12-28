import { reviewLabel } from './ExecutionReview';
import { Link, useSearchParams } from 'react-router-dom';
import { compareMonth } from './bulletinComparison';
import { useGetSstEcosystemOverviewQuery } from '../../api/tenantApi';
import { useState } from 'react';
import { useGetSstYearHoursQuery } from '../../api/tenantApi';
import { percentage } from './indicatorData';
import type { IndicatorMonthSnapshot } from './indicatorMonthly';
import type { SstIndicatorData } from './useSstIndicatorData';
import { years } from './prevention';

const number = new Intl.NumberFormat('es-CO', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const rate = (n: number | null) => (n == null ? '—' : number.format(n) + ' %');
const delta = (n: number | null) =>
  n == null ? '—' : (n > 0 ? '+' : '') + number.format(n) + ' pp';
function bar(n: number | null, max: number, color: string) {
  return (
    <>
      {rate(n)}
      {n != null && (
        <div
          aria-hidden="true"
          style={{
            background: '#e1e9f1',
            height: 6,
            borderRadius: 6,
            marginTop: 5,
          }}
        >
          <div
            style={{
              background: color,
              width: (100 * n) / max + '%',
              height: '100%',
              borderRadius: 6,
            }}
          />
        </div>
      )}
    </>
  );
}

export function EpidemiologyBulletin({
  data,
  rows,
}: {
  data: SstIndicatorData;
  rows: IndicatorMonthSnapshot[];
}) {
  const { year } = data;
  const [params, setParams] = useSearchParams();
  const ref = Number(params.get('referencia'));
  const base =
    Number.isInteger(ref) && ref >= 2019 && ref < year ? ref : year - 1;
  function choose(y: number) {
    const next = new URLSearchParams(params);
    next.set('referencia', String(y));
    setParams(next);
  }
  const [alertsOnly, filter] = useState(false);
  const previous = useGetSstYearHoursQuery({ year: base });
  const overview = useGetSstEcosystemOverviewQuery({ year });
  const months = rows.map((r) =>
    compareMonth(data, r, base, previous.currentData?.months),
  );
  function links(month: string, active: boolean) {
    const source = month + '-' + base;
    const info = overview.currentData;
    if (!active && !info) return null;
    if (overview.isError) return <p>No se pudo consultar el plan.</p>;
    if (!info) return <p>Consultando planes…</p>;
    return ['plan', 'capacitacion'].map((step) => {
      const training = step === 'capacitacion';
      const item = (training ? info.design.training : info.design.plan).find(
        (x) => x.id === (training ? 'training-' : 'plan-') + 'epi-' + source,
      );
      if (!item && !active) return null;
      const label = training ? 'Capacitación' : 'Acción preventiva';
      return (
        <div key={step}>
          {info.cycle.status === 'closed' && !item ? (
            label + ' · Ciclo cerrado'
          ) : (
            <Link
              to={
                '/app/sst?' +
                new URLSearchParams({
                  seccion: 'diseno',
                  paso: step,
                  year: String(year),
                  alertaBoletin: source,
                })
              }
            >
              {label}
              {item
                ? item.status === 'executed'
                  ? ' · Ejecutada · Eficacia ' + reviewLabel(item.execution_review)
                  : ' · Programada'
                : ''}
            </Link>
          )}
        </div>
      );
    });
  }
  const common = months.filter((m) => m.change != null);
  const sum = (fn: (m: (typeof months)[number]) => number) =>
    common.reduce((s, m) => s + fn(m), 0);
  const now = common.length
    ? percentage(
        sum((m) => m.r.totalIncapacityDays),
        sum((m) => m.r.scheduledDays),
      )
    : null;
  const then = common.length
    ? percentage(
        sum((m) => m.oldDays),
        sum((m) => m.oldScheduled),
      )
    : null;
  const flagged = months.filter((m) => m.warnings.length);
  const peak = Math.max(
    1,
    ...months.flatMap((m) => [m.r.absenteeism ?? 0, m.before ?? 0]),
  );
  return (
    <section aria-label="Boletín epidemiológico">
      <div className="measure-tools">
        <h3>Boletín epidemiológico · {year}</h3>
        <label>
          Comparar con{' '}
          <select
            aria-label="Vigencia de referencia"
            value={base}
            onChange={(e) => {
              choose(Number(e.target.value));
              filter(false);
            }}
          >
            {[...new Set([year - 1, ...years.filter((y) => y < year)])].map(
              (y) => (
                <option key={y}>{y}</option>
              ),
            )}
          </select>
        </label>
      </div>
      {previous.isError ? (
        <p role="alert">
          No se pudo consultar {base}.{' '}
          <button onClick={() => void previous.refetch()}>Reintentar</button>
        </p>
      ) : previous.isFetching || !previous.currentData ? (
        <p role="status">Preparando comparación…</p>
      ) : (
        <>
          <div className="measure-cards">
            <article>
              <small>
                Ausentismo · {year} frente a {base}
              </small>
              <strong>
                {rate(now)} / {rate(then)}
              </strong>
              <span>{common.length} de 12 meses comparables</span>
            </article>
            <article>
              <small>Variación en puntos porcentuales</small>
              <strong>
                {delta(
                  now != null && then != null
                    ? Math.round((now - then) * 100) / 100
                    : null,
                )}
              </strong>
              <span>
                {common.length
                  ? 'Días de incapacidad sobre días programados'
                  : 'Sin meses con base común'}
              </span>
            </article>
            <article>
              <small>Meses con aumentos registrados</small>
              <strong>{flagged.length}</strong>
              <button
                type="button"
                className="button button--ghost button--small"
                aria-pressed={alertsOnly}
                onClick={() => filter(!alertsOnly)}
              >
                {alertsOnly ? 'Ver los 12 meses' : 'Ver solo aumentos'}
              </button>
            </article>
          </div>
          <p>
            Las barras usan la misma escala. El guion indica que faltan días
            programados para calcular el porcentaje. Los conteos de accidentes
            (AT) y enfermedades laborales (EL) corresponden a investigaciones
            registradas, incluso en meses sin turnos. Revisa la cobertura de
            datos antes de interpretar los aumentos.
          </p>
          <div className="measure-scroll" tabIndex={0}>
            <table aria-label="Tendencia epidemiológica mensual">
              <thead>
                <tr>
                  {[
                    'Mes',
                    'Ausentismo ' + year,
                    'Ausentismo ' + base,
                    'Cambio (pp)',
                    'AT ' + year + ' / ' + base,
                    'EL nuevas ' + year + ' / ' + base,
                    'Señales para revisar',
                  ].map((x) => (
                    <th scope="col" key={x}>
                      {x}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(alertsOnly ? flagged : months).map(
                  ({ r, before, change, oldAt, oldEl, warnings }) => (
                    <tr key={r.month} id={'epi-' + r.month}>
                      <th scope="row">{r.label}</th>
                      <td>{bar(r.absenteeism, peak, '#007b78')}</td>
                      <td>{bar(before, peak, '#6753be')}</td>
                      <td>{delta(change)}</td>
                      <td>
                        {r.atEvents} / {oldAt}
                      </td>
                      <td>
                        {r.newElEvents} / {oldEl}
                      </td>
                      <td>
                        {warnings.length ? (
                          <>
                            <strong>{warnings.join(' · ')}</strong>
                          </>
                        ) : (
                          '—'
                        )}
                        {links(r.month, !!warnings.length)}
                      </td>
                    </tr>
                  ),
                )}
                {alertsOnly && !flagged.length && (
                  <tr>
                    <td colSpan={7}>Sin aumentos en los datos disponibles.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
