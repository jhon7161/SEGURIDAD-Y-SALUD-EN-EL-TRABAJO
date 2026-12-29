import { DeadlineAccount } from '../sst/DeadlineAccount';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { useMatrixFullscreen } from '../../../components/MatrixFullscreen';
import { tenantApi } from '../../api/tenantApi';
import { years, readYear } from '../sst/prevention';
import { EmergencyDrillDialog } from './EmergencyDrillDialog';
import '../sst/AreaResults.css';

const dimensions = ['people', 'resources', 'processes'] as const;
export type Dimension = (typeof dimensions)[number];
type Level = 'Alta' | 'Media' | 'Baja';
export type Threat = Partial<
  Record<`${Dimension}Level`, Level | null> &
    Record<`${Dimension}Measure`, string | null>
> & {
  drillId?: string | null;
  id: string;
  title: string;
  origin: string;
  score: number | null;
  people: string;
  resources: string;
  processes: string;
  response: string;
  action: string;
  responsible: string;
  due: string;
  verified: boolean;
};
export type Site = {
  id: string;
  name: string;
  editable: boolean;
  threats: Threat[];
  plans: { id: string; site_id: string; title: string; version: string }[];
  brigades: {
    id: string;
    site_id: string;
    name: string;
    plan_id: string | null;
  }[];
  members: number;
  executed: number;
  results?: {
    id: string;
    title: string;
    date: string;
    participants: number | null;
    findings: string | null;
    actions: string | null;
    objective?: string | null;
    response?: number | null;
    evacuation?: number | null;
    expected?: number | null;
    actionId: string | null;
    status: string | null;
    due: string | null;
    responsible: string | null;
    effectiveness: string | null;
  }[];
  planned: number;
  active: number;
  maintenance: number;
  inspections?: {
    id: string;
    name: string;
    code: string | null;
    status: string;
    event?: string;
    improvements?: {
      id: string;
      event: string;
      title: string;
      start: string | null;
      due: string | null;
      responsible: string | null;
      overdue: boolean;
      effectiveness: string | null;
      status: 'planned' | 'in_progress' | 'completed' | 'verified';
    }[];
    last: string | null;
    next: string | null;
    result: 'ok' | 'critical' | 'with_findings' | 'not_applicable' | null;
    overdue: boolean;
  }[];
};
const origins: Record<string, string> = {
  natural: 'Natural',
  technical: 'Tecnológica',
  social: 'Social',
  health: 'Sanitaria',
  other: 'Otra',
};
const api = tenantApi.injectEndpoints({
  endpoints: (b) => ({
    drillImprovement: b.mutation<
      { id: string; created: boolean },
      {
        year: number;
        site: string;
        id: string;
        due: string;
        notify_user_id?: string;
        responsible: string;
        action: string;
      }
    >({
      query: ({ year, ...body }) => ({
        url: '/v1/tenant/sst/emergency-readiness/' + year + '/actions',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['SstManagement'],
    }),
    emergencyReadiness: b.query<
      { items: Site[] },
      { tenant: string; year: number }
    >({
      query: ({ year }) => '/v1/tenant/sst/emergency-readiness/' + year,
      keepUnusedDataFor: 0,
      providesTags: [
        'EmergencyPlan',
        'SstEquipment',
        'SstManagement',
        'RiskMatrix',
        'TenantSites',
      ],
    }),
  }),
});
export const useReadiness = api.useEmergencyReadinessQuery;
function linkedDrill(site: Site, t: Threat) {
  return site.results?.find((d) => d.id === t.drillId);
}
function coverage(site: Site) {
  const total = site.threats.length;
  const linked = site.threats.filter((t) => linkedDrill(site, t)).length;
  return total
    ? linked +
        ' de ' +
        total +
        ' (' +
        Math.round((100 * linked) / total) +
        ' %)'
    : 'Sin amenazas';
}
function followUp(s: Site) {
  const eligible = (s.results ?? []).filter(
    (d) => d.findings?.trim() || d.actions?.trim(),
  );
  return {
    total: eligible.length,
    linked: eligible.filter((d) => d.actionId).length,
  };
}
function drillScenario(t: Threat) {
  const notes = [
    'Amenaza · ' + t.title,
    'Personas · ' + t.people,
    'Recursos · ' + t.resources,
    'Procesos · ' + t.processes,
    'Respuesta · ' + t.response,
    'Acción prevista · ' + t.action,
  ];
  const names = {
    people: 'personas',
    resources: 'recursos',
    processes: 'procesos',
  };
  const measures = dimensions.flatMap((k) =>
    t[`${k}Measure`]
      ? ['Medida para ' + names[k] + ' · ' + t[`${k}Measure`]]
      : [],
  );
  const full = [...notes, ...measures].join('\n');
  if (full.length <= 4000) return full;
  // The six descriptions share the space left by the complete measures.
  const warning =
    'Resumen abreviado. Consulta la valoración completa de la amenaza.';
  const suffix = [...measures, warning].join('\n');
  const limit = Math.floor(
    (4000 - suffix.length - notes.length) / notes.length,
  );
  return [
    ...notes.map((line) =>
      line.length > limit ? line.slice(0, limit - 1) + '…' : line,
    ),
    suffix,
  ].join('\n');
}
const priorityOrder = ['Alta', 'Sin valorar', 'Media', 'Baja'] as const;
function priority(t: Threat) {
  const levels = dimensions.map((k) => t[`${k}Level`]);
  if (levels.some((l) => !l)) return 'Sin valorar';
  return levels.includes('Alta')
    ? 'Alta'
    : levels.includes('Media')
      ? 'Media'
      : 'Baja';
}
function LevelBadge({ level }: { level: Level | 'Sin valorar' }) {
  const colors = {
    Alta: ['#ffe4e6', '#881337'],
    Media: ['#fff1c2', '#784500'],
    Baja: ['#d1fae5', '#064e3b'],
    'Sin valorar': ['#e2e8f0', '#334155'],
  };
  const [background, color] = colors[level];
  return (
    <span
      style={{
        background,
        color,
        padding: '3px 9px',
        borderRadius: 12,
        fontWeight: 700,
        whiteSpace: 'nowrap',
      }}
    >
      {level}
    </span>
  );
}
function VulnerabilityMatrix({
  site,
  year,
  manage,
}: {
  site: Site;
  year: number;
  manage: boolean;
}) {
  const rows = [...site.threats].sort(
    (a, b) =>
      priorityOrder.indexOf(priority(a)) - priorityOrder.indexOf(priority(b)) ||
      (b.score ?? 0) - (a.score ?? 0),
  );
  return (
    <section>
      <h4>Vulnerabilidad por amenaza</h4>
      <p>
        Prioridad interna según la dimensión más alta. En caso de empate se
        ordena por P × C. Las valoraciones incompletas se muestran después de
        las altas.
      </p>
      <div
        className="area-scroll"
        role="region"
        aria-label={'Vulnerabilidad de ' + site.name}
        tabIndex={0}
      >
        <table>
          <thead>
            <tr>
              {[
                'Amenaza',
                'Prioridad',
                'Personas',
                'Recursos',
                'Procesos',
                'Responsable y plazo',
              ].map((title) => (
                <th key={title} scope="col">
                  {title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.id}>
                <th scope="row">
                  {t.title} · P × C {t.score ?? '—'}
                </th>
                <td>
                  <LevelBadge level={priority(t)} />
                </td>
                {dimensions.map((k) => (
                  <td key={k}>
                    <LevelBadge level={t[`${k}Level`] || 'Sin valorar'} />
                    <small>{t[`${k}Measure`] || 'Medida pendiente'}</small>
                    {manage && site.editable && t[`${k}Level`] === 'Alta' && (
                      <div className="row-actions">
                        {['plan', 'capacitacion'].map((step) => (
                          <Link
                            key={step}
                            to={
                              '/app/sst?' +
                              new URLSearchParams({
                                seccion: 'diseno',
                                paso: step,
                                year: String(year),
                                amenaza: t.id,
                                dimension: k,
                              })
                            }
                          >
                            {step === 'plan'
                              ? 'Proponer intervención'
                              : 'Preparar capacitación'}
                          </Link>
                        ))}
                      </div>
                    )}
                  </td>
                ))}
                <td>
                  {t.responsible || 'Sin responsable'}
                  <small>{t.due || 'Reprogramar'}</small>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
const cards: [string, (s: Site) => boolean][] = [
  ['Sedes', () => true],
  ['Vulnerabilidad alta', (s) => s.threats.some((t) => priority(t) === 'Alta')],
  [
    'Vulnerabilidad por valorar',
    (s) => s.threats.some((t) => priority(t) === 'Sin valorar'),
  ],
  ['Sin amenazas registradas', (s) => !s.threats.length],
  ['Sin plan activo', (s) => !s.plans.length],
  ['Sin brigadistas', (s) => !s.members],
  ['Simulacros sin acción', (s) => followUp(s).total > followUp(s).linked],
  ['Sin simulacro ejecutado', (s) => !s.executed],
  ['Inspecciones vencidas', (s) => !!s.inspections?.some((e) => e.overdue)],
  ['Sin inspección', (s) => !!s.inspections?.some((e) => !e.last)],
  [
    'Con hallazgos',
    (s) =>
      !!s.inspections?.some(
        (e) => e.result === 'critical' || e.result === 'with_findings',
      ),
  ],
  [
    'Acciones vencidas',
    (s) => !!s.inspections?.some((e) => e.improvements?.some((a) => a.overdue)),
  ],
  [
    'Amenazas sin simulacro vinculado',
    (s) => s.threats.some((t) => !linkedDrill(s, t)),
  ],
  ['Sin equipos activos', (s) => !s.active],
];
const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
export function EmergencyReadiness() {
  const ctx = useAppSelector((s) => s.auth.context);
  const tenant = ctx?.tenant_id ?? '';
  const manage = ctx?.permissions.includes('sst.manage') && !ctx.read_only;
  const [params, setParams] = useSearchParams();
  const year = readYear(params.toString());
  const q = api.useEmergencyReadinessQuery(
    { tenant, year },
    { skip: !tenant, refetchOnMountOrArgChange: true },
  );
  const [createAction, creating] = api.useDrillImprovementMutation();
  const [term, search] = useState('');
  const [filter, pick] = useState(0);
  const [notice, notify] = useState('');
  const full = useMatrixFullscreen();
  const [draft, edit] = useState<{
    site: Site;
    sites: Site[];
    proposal: { title: string; year: number; scenario: string };
  }>();
  const rows = (q.currentData?.items ?? []).filter((s) =>
    norm([s.name, ...s.threats.map((t) => t.title)].join(' ')).includes(
      norm(term),
    ),
  );
  const visible = rows.filter(cards[filter][1]);
  function prepare(site: Site, t: Threat) {
    notify('');
    edit({
      site,
      sites: [site],
      proposal: {
        year,
        title: ('Simulacro · ' + t.title).slice(0, 200),
        scenario: drillScenario(t),
      },
    });
  }
  const threats =
    '?' +
    new URLSearchParams({
      ...Object.fromEntries(params),
      seccion: 'threat',
      year: String(year),
    });
  if (draft)
    return (
      <EmergencyDrillDialog
        open
        drill={null}
        proposal={draft.proposal}
        sites={draft.sites}
        plans={draft.site.plans}
        brigades={draft.site.brigades}
        onClose={() => edit(undefined)}
        onSaved={() => {
          notify('Simulacro programado en ' + draft.site.name + '.');
          edit(undefined);
        }}
      />
    );
  return (
    <section className="sst-area-results" data-expanded={full.expanded}>
      <header>
        <h2>Preparación por sede</h2>
        <select
          aria-label="Año de emergencias"
          value={year}
          onChange={(e) => {
            const next = new URLSearchParams(params);
            next.set('year', e.target.value);
            setParams(next);
            pick(0);
            notify('');
          }}
        >
          {years.map((y) => (
            <option key={y}>{y}</option>
          ))}
        </select>
        <Link to={threats}>Gestionar amenazas</Link>
        {full.button}
      </header>
      {notice && <p role="status">{notice}</p>}
      {q.isError ? (
        <p role="alert">
          No se pudo cargar la matriz.{' '}
          <button onClick={() => q.refetch()}>Reintentar</button>
        </p>
      ) : !q.currentData ? (
        <p role="status">Consultando sedes…</p>
      ) : (
        <>
          <p>
            Amenazas y simulacros de {year}. Los planes, brigadas y equipos
            muestran su estado actual. Un simulacro ejecutado en la sede puede
            cubrir solo algunas amenazas. La cobertura cuenta amenazas con un
            simulacro de referencia ejecutado en la sede durante el año.
            Registra el vínculo al revisar la amenaza.
          </p>
          <input
            type="search"
            aria-label="Buscar sede o amenaza"
            placeholder="Buscar sede o amenaza"
            value={term}
            onChange={(e) => search(e.target.value)}
          />
          <div className="area-metrics">
            {cards.map(([name, test], i) => (
              <button
                key={name}
                aria-pressed={filter === i}
                onClick={() => pick(filter === i ? 0 : i)}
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
                : 'No hay sedes disponibles.'}
            </p>
          ) : (
            <>
              <div
                className="area-scroll"
                role="region"
                aria-label="Matriz de emergencias"
                tabIndex={0}
              >
                <table>
                  <thead>
                    <tr>
                      {[
                        'Sede',
                        'Amenazas',
                        'Con simulacro vinculado',
                        'Planes activos',
                        'Brigadas activas',
                        'Integrantes únicos',
                        'Programados',
                        'Ejecutados',
                        'Simulacros con seguimiento',
                        'Equipos activos',
                        'En mantenimiento',
                        'Sin inspección',
                        'Vencidas',
                        'Con hallazgos',
                      ].map((h) => (
                        <th key={h} scope="col">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((s) => (
                      <tr key={s.id}>
                        <th scope="row">{s.name}</th>
                        <td data-alert={!s.threats.length}>
                          <a href={'#sede-' + s.id}>
                            {s.threats.length} amenazas
                          </a>
                        </td>
                        <td
                          data-alert={s.threats.some((t) => !linkedDrill(s, t))}
                        >
                          {coverage(s)}
                        </td>
                        <td data-alert={!s.plans.length}>{s.plans.length}</td>
                        <td>{s.brigades.length}</td>
                        <td data-alert={!s.members}>{s.members}</td>
                        <td>{s.planned}</td>
                        <td data-alert={!s.executed}>{s.executed}</td>
                        <td data-alert={followUp(s).linked < followUp(s).total}>
                          {followUp(s).total
                            ? followUp(s).linked +
                              ' de ' +
                              followUp(s).total +
                              ' · ' +
                              Math.round(
                                (100 * followUp(s).linked) / followUp(s).total,
                              ) +
                              ' %'
                            : '—'}
                        </td>
                        <td data-alert={!s.active}>{s.active}</td>
                        <td>{s.maintenance}</td>
                        {[
                          s.inspections?.filter((e) => !e.last).length,
                          s.inspections?.filter((e) => e.overdue).length,
                          s.inspections?.filter(
                            (e) =>
                              e.result === 'critical' ||
                              e.result === 'with_findings',
                          ).length,
                        ].map((n, i) => (
                          <td key={i} data-alert={!!n}>
                            {n ?? '—'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <small>
                Inventario actual identificado por nombre o categoría,
                independiente del año seleccionado. Se muestra la última
                inspección registrada hasta hoy. Un equipo puede tener hallazgos
                y revisión vencida.
              </small>
              {visible.map((s) => (
                <section
                  key={s.id}
                  id={'sede-' + s.id}
                  style={{ overflowWrap: 'anywhere' }}
                >
                  <h3>{s.name}</h3>
                  {!!s.results?.length && (
                    <details key={tenant + year + s.id}>
                      <summary>
                        Resultados de simulacros · {year} ({s.results.length})
                      </summary>
                      <p>
                        El porcentaje mide cuántos simulacros con hallazgos o
                        propuestas tienen una acción vinculada. La eficacia se
                        verifica por separado.
                      </p>
                      {s.results.map((d) => (
                        <article key={d.id}>
                          <h4>
                            {d.title} · {d.date}
                          </h4>
                          <p>Participantes · {d.participants ?? 'Sin dato'}</p>
                          <p>Objetivo · {d.objective || 'Sin registro'}</p>
                          <p>
                            Tiempos · respuesta{' '}
                            {d.response != null
                              ? d.response + ' s'
                              : 'Sin dato'}{' '}
                            · evacuación{' '}
                            {d.evacuation != null
                              ? d.evacuation + ' s'
                              : 'Sin dato'}
                          </p>
                          <p>
                            Participación ·{' '}
                            {d.participants != null
                              ? d.participants
                              : 'Sin dato'}{' '}
                            de{' '}
                            {d.expected != null
                              ? d.expected
                              : 'Sin esperados'}
                            {d.expected != null &&
                            d.expected > 0 &&
                            d.participants != null
                              ? ' (' +
                                (
                                  (100 * d.participants) /
                                  d.expected
                                ).toLocaleString('es-CO', {
                                  maximumFractionDigits: 1,
                                }) +
                                ' %)'
                              : ''}
                          </p>
                          <p>Hallazgos · {d.findings || 'Sin registro'}</p>
                          <p>Propuesta · {d.actions || 'Sin registro'}</p>
                          {d.actionId ? (
                            <p>
                              {d.responsible || 'Sin responsable'} ·{' '}
                              {d.due || 'Sin plazo'} ·{' '}
                              {(
                                {
                                  planned: 'Abierta',
                                  in_progress: 'En ejecución',
                                  completed: 'Cerrada',
                                  verified: 'Verificada',
                                } as Record<string, string>
                              )[d.status ?? ''] || 'Sin estado'}{' '}
                              · Eficacia · {d.effectiveness || 'Pendiente'}{' '}
                              <Link
                                to={
                                  '/app/sst?' +
                                  new URLSearchParams({
                                    seccion: 'estandares',
                                    estandar: '7.1.1',
                                    tab: 'registro',
                                    year: String(year),
                                    accionSimulacro: d.actionId,
                                  })
                                }
                              >
                                Ver acción del simulacro
                              </Link>
                            </p>
                          ) : (
                            (d.findings?.trim() || d.actions?.trim()) &&
                            (manage && s.editable ? (
                              <details>
                                <summary>Preparar acción de mejora</summary>
                                <form
                                  className="form-grid"
                                  onSubmit={async (ev) => {
                                    ev.preventDefault();
                                    const data = new FormData(ev.currentTarget);
                                    try {
                                      const result = await createAction({
                                        year,
                                        site: s.id,
                                        id: d.id,
                                        action: String(
                                          data.get('action'),
                                        ).trim(),
                                        responsible: String(
                                          data.get('responsible'),
                                        ).trim(),
                                        notify_user_id:
                                          String(
                                            data.get('notify_user_id') || '',
                                          ) || undefined,
                                        due: String(data.get('due')),
                                      }).unwrap();
                                      notify(
                                        result.created
                                          ? 'Acción creada en el plan de mejoramiento.'
                                          : 'Ya existe una acción para este simulacro.',
                                      );
                                    } catch {
                                      notify(
                                        'No se pudo vincular la acción. Revisa los datos y la vigencia.',
                                      );
                                    }
                                  }}
                                >
                                  <label className="field">
                                    Acción propuesta
                                    <textarea
                                      name="action"
                                      required
                                      minLength={3}
                                      maxLength={2000}
                                      defaultValue={
                                        d.actions?.slice(0, 2000) ?? ''
                                      }
                                    />
                                  </label>
                                  <DeadlineAccount />
                                  <label className="field">
                                    Responsable del seguimiento
                                    <input
                                      name="responsible"
                                      required
                                      maxLength={150}
                                    />
                                  </label>
                                  <label className="field">
                                    Fecha límite de mejora
                                    <input
                                      type="date"
                                      name="due"
                                      min={d.date}
                                      required
                                    />
                                  </label>
                                  <button
                                    className="button button--primary"
                                    disabled={creating.isLoading}
                                    type="submit"
                                  >
                                    Crear acción en el plan
                                  </button>
                                </form>
                              </details>
                            ) : (
                              <p>Sin acción vinculada</p>
                            ))
                          )}
                        </article>
                      ))}
                    </details>
                  )}
                  {!!s.inspections?.length && (
                    <details>
                      <summary>
                        Inspecciones de equipos ({s.inspections.length})
                      </summary>
                      <ul>
                        {s.inspections.map((e) => (
                          <li key={e.id}>
                            <strong>
                              {e.code} · {e.name}
                            </strong>{' '}
                            ·{' '}
                            {e.status === 'active'
                              ? 'Activo'
                              : 'En mantenimiento'}
                            <br />
                            {e.last ? (
                              <>
                                Última inspección · {e.last} ·{' '}
                                {e.result
                                  ? {
                                      ok: 'Sin hallazgos',
                                      critical: 'Crítico',
                                      with_findings: 'Con hallazgos',
                                      not_applicable: 'No aplica',
                                    }[e.result]
                                  : 'Sin resultado'}
                                <br />
                                {e.overdue ? (
                                  <strong>Revisión vencida · {e.next}</strong>
                                ) : e.next ? (
                                  'Próxima revisión · ' + e.next
                                ) : (
                                  'Sin próxima fecha'
                                )}
                              </>
                            ) : (
                              'Sin inspección registrada'
                            )}
                            {e.improvements?.map((a) => (
                              <p key={a.id}>
                                <strong>{a.title}</strong> ·{' '}
                                {a.event === e.event
                                  ? 'Última inspección'
                                  : 'Inspección anterior'}{' '}
                                · {a.start}
                                <br />
                                {a.responsible ||
                                  'Sin responsable registrado'}{' '}
                                · {a.overdue ? 'Plazo vencido' : 'Plazo'} ·{' '}
                                {a.due || 'Sin fecha'}
                                <br />
                                {
                                  {
                                    planned: 'Abierta',
                                    in_progress: 'En ejecución',
                                    completed: 'Cerrada',
                                    verified: 'Verificada',
                                  }[a.status]
                                }{' '}
                                · Eficacia · {a.effectiveness || 'Pendiente'}{' '}
                                <Link
                                  to={
                                    '/app/sst?' +
                                    new URLSearchParams({
                                      seccion: 'estandares',
                                      estandar: '7.1.1',
                                      tab: 'registro',
                                      year:
                                        a.start?.slice(0, 4) || String(year),
                                      accionEquipo: a.id,
                                    })
                                  }
                                >
                                  Ver seguimiento
                                </Link>
                              </p>
                            ))}
                            {(e.result === 'critical' ||
                              e.result === 'with_findings') &&
                              !e.improvements?.some(
                                (a) => a.event === e.event,
                              ) && (
                                <p>
                                  Sin acción vinculada visible para la última
                                  inspección.
                                </p>
                              )}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                  <p>
                    Planes ·{' '}
                    {s.plans
                      .map((p) => p.title + ' v' + p.version)
                      .join(', ') || 'Sin plan activo'}
                  </p>
                  <p>
                    Brigadas ·{' '}
                    {s.brigades.map((b) => b.name).join(', ') ||
                      'Sin brigada activa'}
                  </p>
                  {!s.threats.length && (
                    <Link to={threats}>
                      Registrar amenaza desde el catálogo
                    </Link>
                  )}
                  {!!s.threats.length && (
                    <VulnerabilityMatrix
                      site={s}
                      year={year}
                      manage={!!manage}
                    />
                  )}
                  {s.threats.map((t) => (
                    <details
                      key={t.id}
                      style={{
                        padding: '12px 0',
                        borderBottom: '1px solid #ccd6e3',
                      }}
                    >
                      <summary style={{ cursor: 'pointer' }}>
                        <strong>{t.title}</strong> ·{' '}
                        {origins[t.origin] ?? 'Otra'} · P × C {t.score ?? '—'} ·{' '}
                        {t.verified ? 'Verificada' : 'Por verificar'}
                      </summary>
                      {linkedDrill(s, t) ? (
                        <p>
                          Simulacro de referencia · {linkedDrill(s, t)?.title} ·{' '}
                          {linkedDrill(s, t)?.date}
                        </p>
                      ) : (
                        <p>Sin simulacro vinculado en esta vigencia</p>
                      )}
                      <p>Personas · {t.people}</p>
                      <p>Recursos · {t.resources}</p>
                      <p>Procesos · {t.processes}</p>
                      <p>Respuesta · {t.response}</p>
                      <p>Acción · {t.action}</p>
                      <p>
                        {t.responsible} · {t.due}
                      </p>
                      {manage && s.editable && (
                        <button
                          type="button"
                          className="button button--primary button--small"
                          onClick={() => prepare(s, t)}
                        >
                          Programar simulacro
                        </button>
                      )}
                    </details>
                  ))}
                </section>
              ))}
            </>
          )}
        </>
      )}
    </section>
  );
}
