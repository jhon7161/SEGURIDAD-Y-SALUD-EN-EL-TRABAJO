import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { tenantApi } from '../../api/tenantApi';
import { useAppSelector } from '../../../app/hooks';
import { useMatrixFullscreen } from '../../../components/MatrixFullscreen';
import { years, readYear } from './prevention';
import './AreaResults.css';
type Row = {
  area_id: string | null;
  area: string;
  site: string | null;
  assessments: number;
  evaluated: number;
  residual: number;
  reduced: number;
  increased: number;
  unchanged: number;
  controls: number;
  verified: number;
  waiting: number;
  overdue: number;
};
const api = tenantApi.injectEndpoints({
  endpoints: (b) => ({
    riskAreaResults: b.query<
      { year: number; items: Row[] },
      { tenant: string; year: number }
    >({
      query: ({ year }) => '/v1/tenant/sst/risk-area-results/' + year,
      keepUnusedDataFor: 0,
      providesTags: ['RiskMatrix', 'Areas', 'TenantSites'],
    }),
  }),
});
const metrics: [string, (r: Row) => number][] = [
  ['Registros', (r) => r.assessments],
  ['Sin valorar', (r) => r.assessments - r.evaluated],
  ['NR aumentó', (r) => r.increased],
  ['Vencidos', (r) => r.overdue],
  ['Por verificar', (r) => r.waiting],
];
const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
export function AreaResults() {
  const [params, setParams] = useSearchParams();
  const tenant = useAppSelector((s) => s.auth.context?.tenant_id) ?? '';
  const year = readYear(params.toString());
  const q = api.useRiskAreaResultsQuery(
    { tenant, year },
    { skip: !tenant, refetchOnMountOrArgChange: true },
  );
  const full = useMatrixFullscreen();
  const [term, search] = useState('');
  const [filter, pick] = useState(0);
  const rows = (q.currentData?.items ?? []).filter((r) =>
    normalize(r.area + ' ' + (r.site ?? '')).includes(normalize(term)),
  );
  const visible = rows.filter((r) => !filter || metrics[filter][1](r) > 0);
  return (
    <section className="sst-area-results" data-expanded={full.expanded}>
      <header>
        <h2>Resultados por área</h2>
        <select
          aria-label="Año de resultados"
          value={year}
          onChange={(e) => {
            const next = new URLSearchParams(params);
            next.set('year', e.target.value);
            setParams(next);
            pick(0);
          }}
        >
          {years.map((y) => (
            <option key={y}>{y}</option>
          ))}
        </select>
        <Link to={'/app/sst/riesgos?seccion=seguimiento&year=' + year}>
          Seguimiento por tarea
        </Link>
        {full.button}
      </header>
      {q.isError ? (
        <p role="alert">
          No se pudieron consultar las áreas.{' '}
          <button onClick={() => q.refetch()}>Reintentar</button>
        </p>
      ) : !q.currentData ? (
        <p role="status">Consultando resultados…</p>
      ) : (
        <>
          <p>
            Incluye registros del año y abiertos de años anteriores. El nivel de
            riesgo (NR) compara la primera y la última valoración de {year}. Los
            controles muestran su estado actual.
          </p>
          <input
            type="search"
            aria-label="Buscar área o sede"
            placeholder="Buscar área o sede"
            value={term}
            onChange={(e) => search(e.target.value)}
          />
          <div className="area-metrics">
            {metrics.map(([name, count], i) => (
              <button
                key={name}
                aria-pressed={i === filter}
                onClick={() => pick(filter === i ? 0 : i)}
              >
                {name}
                <strong>{rows.reduce((sum, r) => sum + count(r), 0)}</strong>
              </button>
            ))}
          </div>
          {!visible.length ? (
            <p role="status">
              {q.currentData.items.length
                ? 'Sin coincidencias para estos filtros.'
                : 'No hay áreas ni registros disponibles.'}
            </p>
          ) : (
            <div
              className="area-scroll"
              tabIndex={0}
              role="region"
              aria-label="Matriz por área"
            >
              <table>
                <thead>
                  <tr>
                    {[
                      'Área y sede',
                      'Valorados',
                      'Con residual',
                      'NR bajó',
                      'NR igual',
                      'NR subió',
                      'Sin comparar',
                      'Verificados / controles',
                      'Vencidos',
                      'Por verificar',
                    ].map((h) => (
                      <th scope="col" key={h}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visible.map((r) => (
                    <tr key={r.area_id ?? 'none'}>
                      <th scope="row">
                        {r.area_id ? (
                          <Link
                            to={
                              '/app/sst/riesgos?seccion=gtc45&area=' +
                              r.area_id +
                              '&anteriores=1&year=' +
                              year
                            }
                          >
                            {r.area}
                          </Link>
                        ) : (
                          r.area
                        )}
                        <small>{r.site}</small>
                      </th>
                      <td>
                        {r.assessments ? (
                          <>
                            {Math.round((100 * r.evaluated) / r.assessments)} %
                            <small>
                              {r.evaluated} de {r.assessments}
                            </small>
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>{r.residual}</td>
                      <td>{r.reduced}</td>
                      <td>{r.unchanged}</td>
                      <td data-alert={!!r.increased}>{r.increased}</td>
                      <td>
                        {r.residual - r.reduced - r.unchanged - r.increased}
                      </td>
                      <td>
                        {r.controls ? r.verified + ' / ' + r.controls : '—'}
                      </td>
                      <td data-alert={!!r.overdue}>{r.overdue}</td>
                      <td>{r.waiting}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <small>
            Selecciona el área para abrir la GTC 45. Un control pendiente de
            verificación también puede estar vencido.
          </small>
        </>
      )}
    </section>
  );
}
