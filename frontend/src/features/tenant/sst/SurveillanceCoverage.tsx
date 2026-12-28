import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { useMatrixFullscreen } from '../../../components/MatrixFullscreen';
import { tenantApi } from '../../api/tenantApi';
import { years, readYear } from './prevention';
import './AreaResults.css';

type Execution = {
  status: 'planned' | 'executed';
  date: string | null;
  outcome: 'pending' | 'effective' | 'ineffective' | 'inconclusive' | null;
};
const outcomes = {
  effective: 'Eficaz',
  ineffective: 'No eficaz',
  inconclusive: 'Sin conclusión',
  pending: 'Eficacia pendiente',
};
function linked(t: Task): Execution[] {
  return Object.values(t.follow_up ?? {});
}
const executed = (item: Execution) => item.status === 'executed';
const pendingReview = (item: Execution) =>
  executed(item) && (!item.outcome || item.outcome === 'pending');
const needsReview = (item: Execution) =>
  executed(item) &&
  (item.outcome === 'ineffective' || item.outcome === 'inconclusive');
function executionText(item?: Execution) {
  if (!item) return 'Sin vínculo';
  if (!executed(item)) return 'Programada';
  return ['Ejecutada', item.date, outcomes[item.outcome ?? 'pending']]
    .filter(Boolean)
    .join(' · ');
}
function ratio(n: number, d: number) {
  return d
    ? Math.round((100 * n) / d) + ' % (' + n + ' de ' + d + ')'
    : 'Sin base';
}
function PlanSummary({ tasks }: { tasks: Task[] }) {
  const actions = tasks.flatMap(linked);
  const completed = actions.filter(executed);
  const evaluated = completed.filter(
    (i) => i.outcome === 'effective' || i.outcome === 'ineffective',
  );
  return (
    <section aria-label="Resultados de los planes" className="form-section">
      <strong>Planes vinculados · {tasks.length} tareas visibles</strong>
      <div className="row-actions">
        <span>Ejecución · {ratio(completed.length, actions.length)}</span>
        <span>
          Eficacia ·{' '}
          {ratio(
            evaluated.filter((i) => i.outcome === 'effective').length,
            evaluated.length,
          )}
        </span>
        <span>Por evaluar · {completed.filter(pendingReview).length}</span>
        <span>Por revisar · {completed.filter(needsReview).length}</span>
      </div>
      <small>
        Se cuentan actividades y capacitaciones guardadas desde esta matriz. La
        eficacia solo incluye resultados concluyentes. Una ejecución no confirma
        el cierre de la brecha.
      </small>
    </section>
  );
}
export type Task = {
  follow_up?: Partial<Record<'plan' | 'training', Execution>> | null;
  id: string;
  site_id: string;
  area_id: string;
  position_id: string | null;
  staff: number | null;
  profiled: number | null;
  unreviewed: number | null;
  enrolled: number | null;
  restricted: number | null;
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
  environmental_alerts?: Record<
    string,
    { warnings: number; exceeded: number; last_alert: string }
  >;
};
export const api = tenantApi.injectEndpoints({
  endpoints: (b) => ({
    surveillanceCoverage: b.query<
      { items: Task[]; labels: Record<string, string> },
      { tenant: string; year: number }
    >({
      query: ({ year }) => '/v1/tenant/sst/surveillance-coverage/' + year,
      keepUnusedDataFor: 0,
      providesTags: [
        'RiskMatrix',
        'SstEcosystem',
        'Sgsst',
        'Employees',
        'Sociodemographic',
        'SstManagement',
        'EmoRecommendations',
        'EmoExams',
        'HygieneMeasurements',
        'Areas',
        'Positions',
        'TenantSites',
      ],
    }),
  }),
});
const hasAlert = (t: Task) =>
  Object.keys(t.environmental_alerts ?? {}).length > 0;
const pendingEnrollment = (t: Task) =>
  t.enrolled != null && t.confirmed != null && t.enrolled < t.confirmed;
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
  ['Exposición por revisar', (t) => (t.unreviewed ?? 0) > 0],
  [
    'Perfil por revisar',
    (t) => t.staff != null && t.profiled != null && t.profiled < t.staff,
  ],
  ['SVE sin registro', pendingEnrollment],
  ['Con alerta ambiental', hasAlert],
  [
    'Alerta y registro SVE pendiente',
    (t) => hasAlert(t) && pendingEnrollment(t),
  ],
  ['Actividades por ejecutar', (t) => linked(t).some((i) => !executed(i))],
  ['Eficacia pendiente', (t) => linked(t).some(pendingReview)],
  ['Revisar eficacia', (t) => linked(t).some(needsReview)],
];
export function coverageGaps(task: Task) {
  return metrics
    .slice(1, 9)
    .filter(([, test]) => test(task))
    .map(([name]) => name);
}
export function TaskCoverage({ task, year }: { task: Task; year: number }) {
  const missing = (value: number | null) =>
    task.confirmed == null || value == null
      ? 'Restringido'
      : String(Math.max(0, task.confirmed - value));
  return (
    <div className="table-secondary">
      <Link
        to={
          '/app/sst/salud?' +
          new URLSearchParams({
            seccion: 'sve',
            vista: 'cobertura',
            year: String(year),
            valoracion: task.id,
          })
        }
      >
        Ver cobertura de esta tarea
      </Link>
      <div>Exposición confirmada · {task.confirmed ?? 'Restringido'}</div>
      {task.confirmed != null && task.confirmed > 0 && (
        <div>
          Sin EMO registrado · {missing(task.examined)}
          <br />
          Sin registro SVE · {missing(task.enrolled)}
        </div>
      )}
      <small>
        {coverageGaps(task)
          .filter(
            (name) => !['EMO sin registro', 'SVE sin registro'].includes(name),
          )
          .join(' · ')}
      </small>
    </div>
  );
}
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
  for (const key of ['site', 'area', 'position', 'valoracion'])
    back.delete(key);
  if (program) back.set('program', program);
  const scoped = ['site', 'area', 'position', 'valoracion'].some((k) =>
    params.has(k),
  );
  const rows = (q.currentData?.items ?? []).filter(
    (t) =>
      (!params.get('valoracion') || params.get('valoracion') === t.id) &&
      (!params.get('site') || params.get('site') === t.site_id) &&
      (!params.get('area') || params.get('area') === t.area_id) &&
      (!params.get('position') || params.get('position') === t.position_id) &&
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
        {scoped && (
          <button
            className="button button--ghost"
            onClick={() => {
              const next = new URLSearchParams(params);
              for (const k of ['site', 'area', 'position', 'valoracion'])
                next.delete(k);
              setParams(next);
              show(40);
              pick(0);
            }}
          >
            {params.has('valoracion')
              ? 'Ver todas las tareas'
              : 'Quitar filtros del perfil'}
          </button>
        )}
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
                (i === 3 && rows.some((t) => t.examined == null)) ||
                ([5, 6, 7, 9].includes(i) &&
                  (!ctx?.permissions.includes('sst.medical.read') ||
                    !ctx.permissions.includes('employee.read') ||
                    rows.some((t) => t.confirmed == null))) ||
                ((i === 2 || i === 3) &&
                  (!ctx?.permissions.includes('employee.read') ||
                    rows.some((t) => t.confirmed == null)));
              return (
                <button
                  key={name}
                  type="button"
                  disabled={
                    restricted ||
                    ([8, 9].includes(i) &&
                      rows.some((t) => !t.environmental_alerts))
                  }
                  aria-pressed={i === filter}
                  onClick={() => {
                    pick(i === filter ? 0 : i);
                    show(40);
                  }}
                >
                  {name}
                  <strong>
                    {restricted ||
                    ([8, 9].includes(i) &&
                      rows.some((t) => !t.environmental_alerts))
                      ? '—'
                      : rows.filter(test).length}
                  </strong>
                </button>
              );
            })}
          </div>
          <p>
            La plantilla del cargo es actual. El perfil indica quiénes tenían
            fecha de finalización al guardar. Por revisar cuenta a quienes
            ocupan el cargo sin decisión de exposición para esta tarea. El cargo
            por sí solo no confirma exposición.
          </p>
          <p>
            Cada fila corresponde a una tarea activa valorada en {year}. Una
            persona puede aparecer en varias tareas. Se usa su última decisión
            registrada de exposición del año. Las alertas corresponden al área y
            factor durante la vigencia. No confirman exposición individual ni
            indican si la alerta sigue abierta.
          </p>
          <p>
            El porcentaje indica cuántas personas con exposición confirmada
            tienen al menos un examen ocupacional realizado en el año. No
            acredita el cumplimiento de un examen específico ni de su
            periodicidad.
          </p>
          <PlanSummary tasks={visible} />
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
                        'Plan de trabajo',
                        'Capacitación',
                        'Sede y área',
                        'Cargo',
                        'Programas',
                        'Plantilla actual',
                        'Perfiles finalizados',
                        'Por revisar',
                        'Expuestos declarados',
                        'Confirmados',
                        'Con EMO',
                        'Con registro SVE',
                        'Con restricción vigente',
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
                          {ctx &&
                            !ctx.read_only &&
                            [
                              'sst.manage',
                              'sst.read',
                              'sst.medical.read',
                            ].every((p) => ctx.permissions.includes(p)) &&
                            (coverageGaps(t).length > 0 ||
                              linked(t).length > 0) && (
                              <div className="row-actions">
                                {['plan', 'capacitacion']
                                  .filter(
                                    (step) =>
                                      coverageGaps(t).length > 0 ||
                                      t.follow_up?.[
                                        step === 'plan' ? 'plan' : 'training'
                                      ],
                                  )
                                  .map((step) => (
                                    <Link
                                      key={step}
                                      to={
                                        '/app/sst?' +
                                        new URLSearchParams({
                                          seccion: 'diseno',
                                          paso: step,
                                          year: String(year),
                                          brechaSVE: t.id,
                                        })
                                      }
                                    >
                                      {step === 'plan'
                                        ? t.follow_up?.plan
                                          ? 'Ver actividad'
                                          : 'Proponer actividad'
                                        : t.follow_up?.training
                                          ? 'Ver capacitación'
                                          : 'Proponer capacitación'}
                                    </Link>
                                  ))}
                              </div>
                            )}
                        </th>
                        <td>{executionText(t.follow_up?.plan)}</td>
                        <td>{executionText(t.follow_up?.training)}</td>
                        <td>
                          {t.site}
                          <small>{t.area}</small>
                        </td>
                        <td>{t.position || 'Sin cargo'}</td>
                        <td>
                          {t.programs.length
                            ? t.programs.map((key) => {
                                const programInfo = programs.find(
                                  (p) => p.key === key,
                                );
                                return (
                                  <div key={key}>
                                    {programInfo ? (
                                      <Link
                                        to={
                                          '?' +
                                          new URLSearchParams({
                                            seccion: 'sve',
                                            year: String(year),
                                            program: key,
                                          })
                                        }
                                      >
                                        {programInfo.short}
                                      </Link>
                                    ) : (
                                      key
                                    )}
                                    {programInfo &&
                                      ctx?.permissions.includes(
                                        'sst.medical.read',
                                      ) && (
                                        <small>
                                          <Link
                                            to={
                                              '?' +
                                              new URLSearchParams({
                                                seccion: 'sve',
                                                vista: 'seguimiento',
                                                year: String(year),
                                                program: key,
                                              })
                                            }
                                          >
                                            Seguimiento EMO del programa
                                          </Link>
                                        </small>
                                      )}
                                  </div>
                                );
                              })
                            : 'Sin asignar'}
                        </td>
                        <td>
                          {t.staff ?? '—'}
                          {t.staff != null && t.position_id && (
                            <small>
                              <Link
                                to={
                                  '/app/sst/salud?' +
                                  new URLSearchParams({
                                    seccion: 'sociodemografico',
                                    year: String(year),
                                    site: t.site_id,
                                    area: t.area_id,
                                    position: t.position_id,
                                  })
                                }
                              >
                                Ver perfiles
                              </Link>
                            </small>
                          )}
                        </td>
                        <td data-alert={metrics[6][1](t)}>
                          {t.staff && t.profiled != null
                            ? t.profiled + ' de ' + t.staff
                            : '—'}
                        </td>
                        <td data-alert={metrics[5][1](t)}>
                          {t.unreviewed ?? '—'}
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
                        <td data-alert={metrics[7][1](t)}>
                          {t.enrolled != null && t.confirmed ? (
                            <>
                              {t.enrolled} de {t.confirmed}
                              {pendingEnrollment(t) && (
                                <small>
                                  Pendientes · {t.confirmed - t.enrolled}
                                </small>
                              )}
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td>{t.restricted ?? '—'}</td>
                        <td data-alert={metrics[4][1](t) || hasAlert(t)}>
                          {Object.keys(t.factors).length
                            ? Object.entries(t.factors).map(([code, count]) => {
                                const alert = t.environmental_alerts?.[code];
                                return (
                                  <div key={code}>
                                    {q.currentData?.labels[code] ?? code} ·{' '}
                                    {count}
                                    {alert && (
                                      <>
                                        <small>
                                          {alert.exceeded} fuera de límite ·{' '}
                                          {alert.warnings} en advertencia
                                        </small>
                                        <small>
                                          Última alerta ·{' '}
                                          {alert.last_alert.slice(0, 10)}
                                        </small>
                                      </>
                                    )}
                                  </div>
                                );
                              })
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
                El registro SVE cuenta a los expuestos confirmados con al menos
                un programa vinculado en el año. Las restricciones son actuales
                y solo se muestran con acceso médico de toda la empresa. El
                guion indica falta de base o acceso. Los programas y factores
                provienen de la ficha anual activa del tablero maestro. Las
                mediciones se cuentan por área y factor. Selecciona el peligro
                para abrir la GTC 45.
              </small>
            </>
          )}
        </>
      )}
    </section>
  );
}
