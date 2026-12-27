import { ControlAssignment } from './ControlAssignment';
import { Fragment, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { areaResultsApi as api, type Row } from './areaResultsApi';
import { useAppSelector } from '../../../app/hooks';
import { useMatrixFullscreen } from '../../../components/MatrixFullscreen';
import { years, readYear } from './prevention';
import './AreaResults.css';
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
  const [selected, select] = useState<string>();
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
            select(undefined);
          }}
        >
          {years.map((y) => (
            <option key={y}>{y}</option>
          ))}
        </select>
        <Link to={'/app/sst/riesgos?seccion=seguimiento&year=' + year}>
          Seguimiento por tarea
        </Link>
        <Link to={'/app/sst/riesgos?seccion=seguimiento&vista=eficacia&year=' + year}>Eficacia de controles</Link>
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
            onChange={(e) => {
              search(e.target.value);
              select(undefined);
            }}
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
                    <Fragment key={r.area_id ?? 'none'}>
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
                          {r.controls > 0 && (
                            <button
                              type="button"
                              className="button button--ghost button--small"
                              aria-expanded={
                                selected === (r.area_id ?? 'unassigned')
                              }
                              onClick={() =>
                                select(
                                  selected === (r.area_id ?? 'unassigned')
                                    ? undefined
                                    : (r.area_id ?? 'unassigned'),
                                )
                              }
                            >
                              Pendientes
                            </button>
                          )}
                        </th>
                        <td>
                          {r.assessments ? (
                            <>
                              {Math.round((100 * r.evaluated) / r.assessments)}{' '}
                              %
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
                      {selected === (r.area_id ?? 'unassigned') && (
                        <tr>
                          <td colSpan={10}>
                            <PendingList
                              tenant={tenant}
                              year={year}
                              area={selected}
                              name={r.area}
                              close={() => select(undefined)}
                            />
                          </td>
                        </tr>
                      )}
                    </Fragment>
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
function PendingList({
  tenant,
  year,
  area,
  name,
  close,
}: {
  tenant: string;
  year: number;
  area: string;
  name: string;
  close: () => void;
}) {
  const context = useAppSelector((s) => s.auth.context);
  const manage =
    context?.permissions.includes('sst.manage') && !context.read_only;
  const q = api.useAreaPendingQuery({ tenant, year, area });
  const [term, search] = useState('');
  const [kind, choose] = useState('all');
  const items = q.currentData?.items ?? [];
  const filtered = items.filter(
    (c) =>
      normalize([c.task, c.description, c.responsible].join(' ')).includes(
        normalize(term),
      ) &&
      (kind === 'all' ||
        (kind === 'late' && c.overdue) ||
        (kind === 'verify' && c.status === 'implementado') ||
        (kind === 'missing' && (!c.responsible?.trim() || !c.due_date))),
  );
  return (
    <section className="area-pending" aria-label={'Pendientes de ' + name}>
      <header>
        <strong>{name} · Controles pendientes</strong>
        <button className="button button--ghost button--small" onClick={close}>
          Cerrar detalle
        </button>
      </header>
      {q.isError ? (
        <p role="alert">
          No se pudo cargar el detalle.{' '}
          <button onClick={() => q.refetch()}>Reintentar</button>
        </p>
      ) : !q.currentData ? (
        <p role="status">Consultando controles…</p>
      ) : !items.length ? (
        <p>Sin controles pendientes.</p>
      ) : (
        <>
          <header>
            <input
              type="search"
              aria-label="Buscar responsable, tarea o control"
              placeholder="Responsable, tarea o control"
              value={term}
              onChange={(e) => search(e.target.value)}
            />
            <select
              aria-label="Filtrar pendientes"
              value={kind}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="all">Todos los pendientes</option>
              <option value="late">Vencidos</option>
              <option value="verify">Por verificar</option>
              <option value="missing">Sin responsable o fecha</option>
            </select>
            <small role="status">
              {filtered.length} de {items.length} controles
            </small>
          </header>
          {filtered.map((c) => (
            <article key={c.id}>
              <small>{c.task}</small>
              <strong>{c.description}</strong>
              <p>
                {c.responsible?.trim() || 'Sin responsable'} ·{' '}
                {c.due_date?.split('-').reverse().join('/') || 'Sin fecha'}
              </p>
              <div>
                {c.overdue && <b>Vencido · </b>}
                {c.status === 'implementado'
                  ? 'Por verificar'
                  : c.status.replaceAll('_', ' ')}
              </div>
              {manage && <ControlAssignment control={c} />}
              {manage && area !== 'unassigned' && (
                <Link to={'/app/sst/inspecciones?' + new URLSearchParams({
                  type: 'areas', year: String(year), areaControl: area, control: c.id,
                })}>
                  Inspeccionar control
                </Link>
              )}
              {manage &&
                (['plan', 'capacitacion'] as const).map((paso) => (
                  <Link
                    key={paso}
                    to={
                      '/app/sst?' +
                      new URLSearchParams({
                        seccion: 'diseno',
                        paso,
                        year: String(year),
                        areaControl: area,
                        control: c.id,
                      })
                    }
                  >
                    {paso === 'plan'
                      ? 'Ver en el plan anual'
                      : 'Ver en el plan de capacitación'}
                  </Link>
                ))}
            </article>
          ))}
        </>
      )}
    </section>
  );
}
