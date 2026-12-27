import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMatrixFullscreen } from '../../../components/MatrixFullscreen';
import { useAppSelector } from '../../../app/hooks';
import { tenantApi } from '../../api/tenantApi';
import { years, readYear } from './prevention';
import './AreaResults.css';

type Control = {
  id: string;
  assessment: string;
  description: string;
  task: string;
  hazard: string | null;
  area: string | null;
  site: string | null;
  responsible: string | null;
  status: string;
  initial_nr: string | null;
  latest_nr: string | null;
  reviewed: boolean;
  effective: number;
  failed: number;
  overdue: number;
  total: number;
};
const api = tenantApi.injectEndpoints({
  endpoints: (b) => ({
    controlEffectiveness: b.query<
      { items: Control[] },
      { year: number; tenant: string }
    >({
      query: ({ year }) =>
        '/v1/tenant/sst/risk-area-results/' + year + '/effectiveness',
      keepUnusedDataFor: 0,
      providesTags: ['RiskMatrix', 'SstManagement', 'Areas', 'TenantSites'],
    }),
  }),
});
const comparable = (c: Control) =>
  c.reviewed && c.initial_nr != null && c.latest_nr != null;
const reduced = (c: Control) =>
  comparable(c) && Number(c.latest_nr) < Number(c.initial_nr);
const intervene = (c: Control) =>
  c.failed > 0 || c.overdue > 0 || (comparable(c) && !reduced(c));
const percent = (n: number, d: number) =>
  d ? Math.round((100 * n) / d) + ' %' : '—';
const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

export function ControlEffectiveness() {
  const [params, setParams] = useSearchParams();
  const year = readYear(params.toString());
  const tenant = useAppSelector((s) => s.auth.context?.tenant_id) ?? '';
  const q = api.useControlEffectivenessQuery(
    { tenant, year },
    { skip: !tenant, refetchOnMountOrArgChange: true },
  );
  const full = useMatrixFullscreen();
  const [term, search] = useState('');
  const [filter, pick] = useState(0);
  const [limit, show] = useState(40);
  const rows = (q.currentData?.items ?? []).filter((c) =>
    normalize(
      [c.site, c.area, c.task, c.hazard, c.description, c.responsible].join(
        ' ',
      ),
    ).includes(normalize(term)),
  );
  const tasks = new Map(rows.filter(comparable).map((c) => [c.assessment, c]));
  const lower = Array.from(tasks.values()).filter(reduced).length;
  const sum = (key: 'effective' | 'overdue' | 'failed') =>
    rows.reduce((n, c) => n + c[key], 0);
  const effective = sum('effective'),
    rated = effective + sum('failed');
  const cards: [string, string | number, string, (c: Control) => boolean][] = [
    ['Todos los controles', rows.length, '', () => true],
    [
      'Tareas con menor NR',
      percent(lower, tasks.size),
      lower + ' de ' + tasks.size + ' comparables',
      reduced,
    ],
    [
      'Acciones eficaces',
      percent(effective, rated),
      effective + ' de ' + rated + ' evaluadas',
      (c) => c.effective > 0,
    ],
    [
      'Acciones vencidas',
      sum('overdue'),
      'Abiertas a hoy',
      (c) => c.overdue > 0,
    ],
    [
      'Requieren revisión',
      rows.filter(intervene).length,
      'Controles',
      intervene,
    ],
    [
      'Sin reevaluar',
      rows.filter((c) => !c.reviewed).length,
      'En la última valoración',
      (c) => !c.reviewed,
    ],
  ];
  const visible = rows.filter(cards[filter][3]);
  return (
    <section className="sst-area-results" data-expanded={full.expanded}>
      <header>
        <h2>Eficacia de controles</h2>
        <select
          aria-label="Año de eficacia"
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
        <Link
          to={'/app/sst/riesgos?seccion=seguimiento&vista=areas&year=' + year}
        >
          Resultados por área
        </Link>
        <Link to={'/app/sst/riesgos?seccion=seguimiento&year=' + year}>
          Seguimiento por tarea
        </Link>
        {full.button}
      </header>
      {q.isError ? (
        <p role="alert">
          No se pudieron consultar los controles.{' '}
          <button onClick={() => q.refetch()}>Reintentar</button>
        </p>
      ) : !q.currentData ? (
        <p role="status">Consultando controles…</p>
      ) : (
        <>
          <input
            type="search"
            aria-label="Buscar controles"
            placeholder="Sede, área, peligro, tarea, control o responsable"
            value={term}
            onChange={(e) => {
              search(e.target.value);
              show(40);
            }}
          />
          <div className="area-metrics">
            {cards.map(([name, value, hint], i) => (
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
                <strong>{value}</strong>
                <span>{hint}</span>
              </button>
            ))}
          </div>
          <p>
            El NR compara la primera y la última valoración de cada tarea en{' '}
            {year}. Solo se incluyen controles presentes en la última
            reevaluación. El cambio se mide por tarea y puede reflejar varios
            controles.
          </p>
          <p>
            Las acciones vinculadas incluyen las abiertas de años anteriores.
            Revisa los controles con acciones vencidas, calificadas como no
            eficaces o con NR igual o mayor.
          </p>
          {!visible.length ? (
            <p role="status">
              {q.currentData.items.length
                ? 'Sin coincidencias para estos filtros.'
                : 'Sin controles para esta vigencia.'}
            </p>
          ) : (
            <>
              <strong>
                {visible.length} controles · {cards[filter][0]}
              </strong>
              <div
                className="area-scroll"
                role="region"
                tabIndex={0}
                aria-label="Matriz de eficacia"
              >
                <table>
                  <thead>
                    <tr>
                      {[
                        'Control y responsable',
                        'Sede y área',
                        'Peligro y tarea',
                        'NR inicial → residual',
                        'Eficaces',
                        'No eficaces',
                        'Sin evaluar',
                        'Vencidas',
                      ].map((h) => (
                        <th key={h} scope="col">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {visible.slice(0, limit).map((c) => (
                      <tr key={c.id}>
                        <th scope="row">
                          <Link
                            to={
                              '/app/sst/riesgos?' +
                              new URLSearchParams({
                                seccion: 'gtc45',
                                year: String(year),
                                anteriores: '1',
                                revisionRiesgo: c.assessment,
                                controlMejora: c.id,
                              })
                            }
                          >
                            {c.description}
                          </Link>
                          <small>
                            {c.responsible || 'Sin responsable'} · {c.status}
                          </small>
                        </th>
                        <td>
                          {c.site}
                          <small>{c.area || 'Sin área'}</small>
                        </td>
                        <td>
                          {c.hazard}
                          <small>{c.task}</small>
                        </td>
                        <td data-alert={comparable(c) && !reduced(c)}>
                          {comparable(c)
                            ? c.initial_nr + ' → ' + c.latest_nr
                            : c.reviewed
                              ? 'Sin puntaje comparable'
                              : 'Sin reevaluar'}
                        </td>
                        <td>{c.effective}</td>
                        <td data-alert={c.failed > 0}>{c.failed}</td>
                        <td>{c.total - c.effective - c.failed}</td>
                        <td data-alert={c.overdue > 0}>{c.overdue}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {visible.length > limit && (
                <button onClick={() => show(limit + 40)}>
                  Ver más controles
                </button>
              )}
              <small>
                Selecciona un control para revisar su tarea en la GTC 45. Una
                acción vencida también puede estar pendiente de evaluación.
              </small>
            </>
          )}
        </>
      )}
    </section>
  );
}
