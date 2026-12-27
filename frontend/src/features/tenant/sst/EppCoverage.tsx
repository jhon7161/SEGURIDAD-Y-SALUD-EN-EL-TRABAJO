import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { useMatrixFullscreen } from '../../../components/MatrixFullscreen';
import { tenantApi } from '../../api/tenantApi';
import { years, readYear } from './prevention';
import './AreaResults.css';

type Row = {
  assessment: string;
  task: string;
  site: string;
  area: string;
  position: string;
  hazard: string;
  equipment: string | null;
  epp_id: string | null;
  quantity: number | null;
  is_required: boolean | null;
  replacement_frequency_days: number | null;
  is_special: boolean | null;
  available: number | null;
  exposed: number;
  delivered: number;
  due: number;
  review: number;
  cutoff: string;
};
const api = tenantApi.injectEndpoints({
  endpoints: (b) => ({
    eppCoverage: b.query<{ items: Row[] }, { year: number; tenant: string }>({
      query: ({ year }) => '/v1/tenant/sst/epp-coverage/' + year,
      keepUnusedDataFor: 0,
      providesTags: [
        'EppOverview',
        'EppDeliveries',
        'EppReturns',
        'RiskMatrix',
        'Employees',
        'Areas',
        'TenantSites',
        'Positions',
      ],
    }),
  }),
});
const metrics: [string, (r: Row) => boolean][] = [
  ['Todas las filas', () => true],
  ['Sin EPP vinculado', (r) => !r.epp_id],
  ['Faltan entregas', (r) => !!r.is_required && r.exposed > r.delivered],
  ['Reposición', (r) => r.due > 0],
  ['Revisar entrega', (r) => r.review > 0],
  ['Sin existencias', (r) => r.available === 0],
];
const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
export function EppCoverage() {
  const ctx = useAppSelector((s) => s.auth.context);
  const tenant = ctx?.tenant_id ?? '';
  const allowed =
    ctx?.permissions.includes('employee.read') &&
    ctx.permissions.includes('sst.read');
  const [params, setParams] = useSearchParams();
  const year = readYear(params.toString());
  const q = api.useEppCoverageQuery(
    { year, tenant },
    { skip: !tenant || !allowed, refetchOnMountOrArgChange: true },
  );
  const full = useMatrixFullscreen();
  const [term, search] = useState('');
  const [filter, pick] = useState(0);
  const [limit, show] = useState(40);
  const rows = (q.currentData?.items ?? []).filter((r) =>
    norm(
      [r.site, r.area, r.position, r.hazard, r.task, r.equipment].join(' '),
    ).includes(norm(term)),
  );
  const visible = rows.filter(metrics[filter][1]);
  const tab = (name: string) =>
    '?' +
    new URLSearchParams({
      ...Object.fromEntries(params),
      tab: name,
      year: String(year),
    });
  return (
    <section className="sst-area-results" data-expanded={full.expanded}>
      <header>
        <h2>EPP · Cobertura y reposiciones</h2>
        <select
          aria-label="Vigencia de EPP"
          value={year}
          onChange={(e) => {
            const next = new URLSearchParams(params);
            next.set('year', e.target.value);
            setParams(next);
            pick(0);
            show(40);
          }}
        >
          {years.map((y) => (
            <option key={y}>{y}</option>
          ))}
        </select>
        <Link to={tab('matrix')}>Matriz por cargo</Link>
        <Link to={tab('inventory')}>Inventario</Link>
        <Link to={tab('deliveries')}>Entregas</Link>
        {ctx?.permissions.includes('sst.manage') && !ctx.read_only && (
          <Link to={tab('deliver')}>Entregar EPP</Link>
        )}
        {full.button}
      </header>
      {!allowed ? (
        <p role="status">Se requiere acceso de lectura a SST y trabajadores.</p>
      ) : q.isError ? (
        <p role="alert">
          No se pudo consultar la cobertura.{' '}
          <button onClick={() => q.refetch()}>Reintentar</button>
        </p>
      ) : !q.currentData ? (
        <p role="status">Consultando exposición y entregas…</p>
      ) : (
        <>
          <p>
            Cada fila combina una tarea con un EPP de la matriz actual del
            cargo. Se usa la última confirmación individual de exposición de{' '}
            {year}. Una persona o una existencia puede aparecer en varias filas.
          </p>
          <input
            type="search"
            placeholder="Sede, área, cargo, peligro, tarea o EPP"
            aria-label="Buscar cobertura de EPP"
            value={term}
            onChange={(e) => {
              search(e.target.value);
              show(40);
            }}
          />
          <div className="area-metrics">
            {metrics.map(([name, test], i) => (
              <button
                type="button"
                key={name}
                aria-pressed={i === filter}
                onClick={() => {
                  pick(i === filter ? 0 : i);
                  show(40);
                }}
              >
                {name}
                <strong>{rows.filter(test).length}</strong>
              </button>
            ))}
          </div>
          {!visible.length ? (
            <p role="status">
              {q.currentData.items.length
                ? 'Sin coincidencias para estos filtros.'
                : 'No hay exposiciones individuales confirmadas con área y cargo en esta vigencia.'}
            </p>
          ) : (
            <>
              <strong>
                Entregas completadas hasta {visible[0].cutoff} ·{' '}
                {visible.length} filas
              </strong>
              <div
                className="area-scroll"
                tabIndex={0}
                role="region"
                aria-label="Cobertura de EPP"
              >
                <table>
                  <thead>
                    <tr>
                      {[
                        'EPP por persona',
                        'Sede y área',
                        'Cargo',
                        'Peligro y tarea',
                        'Con entrega',
                        'Sin entrega',
                        'Reposición por fecha',
                        'Revisar entrega',
                        'Disponible hoy',
                      ].map((h) => (
                        <th scope="col" key={h}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {visible.slice(0, limit).map((r) => (
                      <tr key={r.assessment + ':' + r.epp_id}>
                        <th scope="row">
                          {r.equipment ?? (
                            <Link to={tab('matrix')}>Revisar matriz</Link>
                          )}
                          {r.epp_id && (
                            <small>
                              {r.quantity} ·{' '}
                              {r.is_required ? 'Obligatorio' : 'Opcional'} ·{' '}
                              {r.replacement_frequency_days
                                ? r.replacement_frequency_days + ' días'
                                : 'Sin frecuencia'}
                            </small>
                          )}
                        </th>
                        <td>
                          {r.site}
                          <small>{r.area}</small>
                        </td>
                        <td>{r.position}</td>
                        <td>
                          {r.hazard}
                          <small>{r.task}</small>
                        </td>
                        <td>
                          {r.epp_id && r.exposed ? (
                            <>
                              {Math.round((100 * r.delivered) / r.exposed)} %
                              <small>
                                {r.delivered} de {r.exposed}
                              </small>
                            </>
                          ) : (
                            <small>{r.exposed} expuestos</small>
                          )}
                        </td>
                        <td data-alert={metrics[2][1](r)}>
                          {r.epp_id ? r.exposed - r.delivered : '—'}
                        </td>
                        <td data-alert={r.due > 0}>{r.epp_id ? r.due : '—'}</td>
                        <td data-alert={r.review > 0}>
                          {r.epp_id ? r.review : '—'}
                        </td>
                        <td data-alert={r.available === 0}>
                          {r.available ?? '—'}
                          {r.epp_id && (
                            <small>
                              {r.is_special
                                ? 'Seriales disponibles'
                                : 'Lote general'}
                            </small>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {visible.length > limit && (
                <button onClick={() => show(limit + 40)}>Ver más filas</button>
              )}
            </>
          )}
          <small>
            La cobertura cuenta personas con entrega registrada en la misma
            sede, área y cargo, incluso si corresponde reponer el elemento.
            Revisa devoluciones posteriores y cantidades inferiores a la matriz.
            El inventario actual descuenta reservas del lote general y muestra
            los equipos especiales disponibles sin asignar.
          </small>
        </>
      )}
    </section>
  );
}
