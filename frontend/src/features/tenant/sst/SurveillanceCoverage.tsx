import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { useMatrixFullscreen } from '../../../components/MatrixFullscreen';
import { tenantApi } from '../../api/tenantApi';
import { years, readYear } from './prevention';
import './AreaResults.css';

type Task = {
  id: string;
  site: string;
  area: string;
  position: string | null;
  task: string;
  hazard: string;
  workers_exposed: number | null;
  confirmed: number | null;
  examined: number | null;
  programs: string[];
  factors: Record<string, number>;
};
const api = tenantApi.injectEndpoints({
  endpoints: (b) => ({
    surveillanceCoverage: b.query<
      { items: Task[]; labels: Record<string, string> },
      { tenant: string; year: number }
    >({
      query: ({ year }) => '/v1/tenant/sst/surveillance-coverage/' + year,
      keepUnusedDataFor: 0,
      providesTags: [
        'RiskMatrix',
        'Sgsst',
        'Employees',
        'EmoExams',
        'HygieneMeasurements',
        'Areas',
        'Positions',
        'TenantSites',
      ],
    }),
  }),
});
const metrics: [string, (t: Task) => boolean][] = [
  ['Todas las tareas', () => true],
  ['Sin programa', (t) => !t.programs.length],
  [
    'Sin confirmaciones',
    (t) => t.confirmed === 0 && Number(t.workers_exposed) > 0,
  ],
  [
    'EMO sin registro',
    (t) =>
      t.confirmed != null && t.examined != null && t.examined < t.confirmed,
  ],
  ['Sin medición', (t) => Object.values(t.factors).includes(0)],
];
const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
export function SurveillanceCoverage({
  programs,
}: {
  programs: readonly { key: string; short: string }[];
}) {
  const [params, setParams] = useSearchParams();
  const year = readYear(params.toString());
  const ctx = useAppSelector((s) => s.auth.context);
  const tenant = ctx?.tenant_id ?? '';
  const q = api.useSurveillanceCoverageQuery(
    { tenant, year },
    { skip: !tenant, refetchOnMountOrArgChange: true },
  );
  const full = useMatrixFullscreen();
  const [term, search] = useState('');
  const [program, choose] = useState('');
  const [filter, pick] = useState(0);
  const [limit, show] = useState(40);
  const back = new URLSearchParams(params);
  back.delete('vista');
  if (program) back.set('program', program);
  const rows = (q.currentData?.items ?? []).filter(
    (t) =>
      (!program || t.programs.includes(program)) &&
      normalize(
        [t.site, t.area, t.position, t.task, t.hazard].join(' '),
      ).includes(normalize(term)),
  );
  const visible = rows.filter(metrics[filter][1]);
  return (
    <section className="sst-area-results" data-expanded={full.expanded}>
      <header>
        <h2>Cobertura de vigilancia epidemiológica</h2>
        <select
          aria-label="Año de cobertura"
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
        <Link to={'?' + back}>Volver a programas</Link>
        {full.button}
      </header>
      {q.isError ? (
        <p role="alert">
          No se pudo consultar la cobertura.{' '}
          <button onClick={() => q.refetch()}>Reintentar</button>
        </p>
      ) : !q.currentData ? (
        <p role="status">Consultando cobertura…</p>
      ) : (
        <>
          <header>
            <select
              aria-label="Programa de vigilancia"
              value={program}
              onChange={(e) => {
                choose(e.target.value);
                pick(0);
                show(40);
              }}
            >
              <option value="">Todos los programas</option>
              {programs.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.short}
                </option>
              ))}
            </select>
            <input
              type="search"
              aria-label="Buscar tareas"
              placeholder="Sede, área, cargo, tarea o peligro"
              value={term}
              onChange={(e) => {
                search(e.target.value);
                show(40);
              }}
            />
          </header>
          <div className="area-metrics">
            {metrics.map(([name, test], i) => {
              const restricted =
                (i === 2 || i === 3) &&
                (!ctx?.permissions.includes('employee.read') ||
                  rows.some((t) => t.confirmed == null));
              return (
                <button
                  key={name}
                  type="button"
                  disabled={restricted}
                  aria-pressed={i === filter}
                  onClick={() => {
                    pick(i === filter ? 0 : i);
                    show(40);
                  }}
                >
                  {name}
                  <strong>{restricted ? '—' : rows.filter(test).length}</strong>
                </button>
              );
            })}
          </div>
          <p>
            Cada fila corresponde a una tarea activa valorada en {year}. Una
            persona puede aparecer en varias tareas. Se usa su última decisión
            registrada de exposición del año.
          </p>
          <p>
            El porcentaje indica cuántas personas con exposición confirmada
            tienen al menos un examen ocupacional realizado en el año. No
            acredita el cumplimiento de un examen específico ni de su
            periodicidad.
          </p>
          {!visible.length ? (
            <p role="status">
              {q.currentData.items.length
                ? 'Sin coincidencias para estos filtros.'
                : 'Sin tareas vinculadas a áreas en esta vigencia.'}
            </p>
          ) : (
            <>
              <div
                className="area-scroll"
                role="region"
                tabIndex={0}
                aria-label="Matriz de cobertura"
              >
                <table>
                  <thead>
                    <tr>
                      {[
                        'Peligro y tarea',
                        'Sede y área',
                        'Cargo',
                        'Programas',
                        'Expuestos declarados',
                        'Confirmados',
                        'Con EMO',
                        'Mediciones del área',
                      ].map((h) => (
                        <th key={h} scope="col">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {visible.slice(0, limit).map((t) => (
                      <tr key={t.id}>
                        <th scope="row">
                          <Link
                            to={
                              '/app/sst/riesgos?' +
                              new URLSearchParams({
                                seccion: 'gtc45',
                                year: String(year),
                                anteriores: '1',
                                revisionRiesgo: t.id,
                              })
                            }
                          >
                            {t.hazard}
                          </Link>
                          <small>{t.task}</small>
                        </th>
                        <td>
                          {t.site}
                          <small>{t.area}</small>
                        </td>
                        <td>{t.position || 'Sin cargo'}</td>
                        <td>
                          {t.programs
                            .map(
                              (key) =>
                                programs.find((p) => p.key === key)?.short ??
                                key,
                            )
                            .join(', ') || 'Sin asignar'}
                        </td>
                        <td>{t.workers_exposed ?? '—'}</td>
                        <td>{t.confirmed ?? 'Restringido'}</td>
                        <td data-alert={metrics[3][1](t)}>
                          {t.confirmed == null || t.examined == null ? (
                            'Restringido'
                          ) : t.confirmed ? (
                            <>
                              {Math.round((100 * t.examined) / t.confirmed)} %
                              <small>
                                {t.examined} de {t.confirmed}
                              </small>
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td data-alert={metrics[4][1](t)}>
                          {Object.keys(t.factors).length
                            ? Object.entries(t.factors).map(([code, count]) => (
                                <div key={code}>
                                  {q.currentData?.labels[code] ?? code} ·{' '}
                                  {count}
                                </div>
                              ))
                            : 'Sin factor vinculado'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {visible.length > limit && (
                <button onClick={() => show(limit + 40)}>Ver más tareas</button>
              )}
              <small>
                Los programas y factores provienen de la ficha anual activa del
                tablero maestro. Las mediciones se cuentan por área y factor.
                Selecciona el peligro para abrir la GTC 45.
              </small>
            </>
          )}
        </>
      )}
    </section>
  );
}
