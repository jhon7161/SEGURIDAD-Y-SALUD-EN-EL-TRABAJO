import { useReadiness } from '../emergency/EmergencyReadiness';
import {
  findReviewAction,
  reviewClosed,
  ReviewAction,
  useExecutionActions,
} from './ExecutionFollowUp';
import { SST_DOMAINS } from './sstDomains';
import type { SstEcosystemPlanItem } from '../../api/tenantApi';
import { SST_ECOSYSTEM_SECTOR_PACKAGES } from './ecosystemCatalog.generated';
import { MasterPicker } from './MasterBoard';
import { EventCounts, useEventIndex } from './EventCounts';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { queryErrorMessage } from '../../../lib/api';
import {
  tenantApi,
  useGetSstLegalEngineQuery,
  useGetTenantSitesQuery,
  useGetAllRiskControlsQuery,
} from '../../api/tenantApi';
import {
  SST_LEGAL_CATALOG,
  SST_LEGAL_CATALOG_REVIEWED_AT,
  SST_LEGAL_CATALOG_NORMS,
  legalNormUrl,
  type SstLegalCatalogItem,
} from './sstLegalCatalog';
import { LegacyRedirect } from '../../../components/ModuleTabs';
import './annual-reviews.css';

const sections = {
  legal: 'Matriz legal',
  threat: 'Amenazas',
  residual: 'Riesgo residual',
  hazard: 'Peligro propio',
};
type Section = keyof typeof sections;
type Review = {
  id: string;
  revision: number;
  recorded_at: string;
  author_id: string;
  data: Record<string, string | number | boolean> & {
    kind: Section;
    title: string;
    verified: boolean;
  };
};
type Standard = { code: string; title: string };
const outcomes = {
  pending: 'Pendiente de evaluar',
  effective: 'Eficaz',
  ineffective: 'No eficaz',
  inconclusive: 'Sin conclusión',
};
type PlanSummary = Pick<
  SstEcosystemPlanItem,
  | 'status'
  | 'activity'
  | 'responsible'
  | 'progress'
  | 'cancel_reason'
  | 'cancel_source'
  | 'source'
> & {
  execution_review?: {
    date: string;
    outcome: keyof typeof outcomes;
    note: string;
  } | null;
};
function LegalProgress({ item }: { item: PlanSummary }) {
  const cancelled = item.status === 'cancelled';
  const executed = item.status === 'executed';
  const review = executed ? item.execution_review : null;
  return (
    <section aria-label="Seguimiento del plan anual">
      <strong>
        Plan anual ·{' '}
        {cancelled
          ? 'Cancelada'
          : executed
            ? 'Ejecutada · 100 %'
            : 'Programada · ' + (item.progress ?? 0) + ' %'}
      </strong>
      <p>
        {item.activity} · {item.responsible || 'Sin responsable'}
      </p>
      {cancelled && (
        <p>
          Motivo ·{' '}
          {item.cancel_reason ||
            (item.cancel_source === 'origin'
              ? 'Cancelada desde la matriz legal'
              : 'Sin motivo registrado')}
        </p>
      )}
      {executed && (
        <p>
          Eficacia · {outcomes[review?.outcome ?? 'pending']}
          {review?.date && ' · ' + review.date}
        </p>
      )}
      {review?.note && <p>Concepto · {review.note}</p>}
    </section>
  );
}
type Response = {
  standards?: Standard[];
  cycle: null | {
    status: string;
    standard_set?: 'small_7' | 'medium_21' | 'large_60';
    legal_plan?: Record<string, PlanSummary> | null;
    sector_packages?: string[] | null;
    worker_count: number;
    risk_level: string;
    closed_on?: string | null;
  };
  history: Review[];
};
const url = '/v1/tenant/sst/annual-reviews';
const api = tenantApi.injectEndpoints({
  endpoints: (build) => ({
    annualReviews: build.query<
      Response,
      { year: number; tenant: string; entry?: string }
    >({
      query: ({ year, entry }) => ({ url, params: { year, entry } }),
      keepUnusedDataFor: 0,
      providesTags: ['RiskMatrix', 'SstEcosystem'],
    }),
    saveAnnualReview: build.mutation<
      unknown,
      { hazard: boolean; body: unknown }
    >({
      query: ({ hazard, body }) => ({
        url: hazard ? '/v1/tenant/sst/local-hazards' : url,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['RiskMatrix', 'SstEcosystem'],
    }),
  }),
});
export const useAnnualThreats = api.useAnnualReviewsQuery;
const sources = [
  [
    'Decreto 1072 de 2015 · SG-SST',
    'https://www1.funcionpublica.gov.co/documents/34645357/34703621/Decreto_1072_de_2015.pdf/ba60c71c-ebb0-d606-b91a-3d43037aecd4?t=1618001406633',
  ],
  [
    'Resolución 0312 de 2019 · Estándares mínimos',
    'https://www1.funcionpublica.gov.co/documents/34645357/34703621/Resolucion_0312_de_2019.pdf/3c93008d-dd8e-8b0d-e5ea-ec6699db86e7',
  ],
  [
    'Resolución 3461 de 2025 · Convivencia laboral',
    'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=262916',
  ],
  [
    'Resolución 1843 de 2025 · Evaluaciones médicas',
    'https://sed.narino.gov.co/wp-content/uploads/1843-de-2025.-Examenes-1.pdf',
  ],
];
const factors = {
  biologico: 'Biológico',
  fisico: 'Físico',
  quimico: 'Químico',
  psicosocial: 'Psicosocial',
  biomecanico: 'Biomecánico',
  seguridad: 'Condiciones de seguridad',
};
const labels: Record<string, string> = {
  title: 'Registro',
  source: 'Fuente',
  standard: 'Estándares',
  starts: 'Desde',
  ends: 'Hasta',
  article: 'Artículo',
  impact: 'Impacto',
  scope: 'Aplicabilidad',
  change: 'Cambio',
  action: 'Acción',
  reason: 'Justificación',
  responsible: 'Responsable',
  due: 'Plazo',
  evidence: 'Soporte',
  peopleLevel: 'Nivel de personas',
  resourcesLevel: 'Nivel de recursos',
  processesLevel: 'Nivel de procesos',
  peopleMeasure: 'Medida para personas',
  resourcesMeasure: 'Medida para recursos',
  processesMeasure: 'Medida para procesos',
  people: 'Personas',
  processes: 'Procesos',
  resources: 'Recursos',
  response: 'Respuesta',
  probability: 'Probabilidad',
  consequence: 'Consecuencia',
  siteName: 'Sede',
  origin: 'Origen',
  baseline: 'Riesgo inicial',
  score: 'P × C',
  level: 'Nivel residual',
  controlName: 'Control',
  task: 'Tarea',
  hazard: 'Peligro',
  fromYear: 'Procedencia',
};
const values: Record<string, string> = {
  pending: 'Por revisar',
  applies: 'Aplica',
  excluded: 'No aplica',
  new: 'Nueva',
  amended: 'Modificada',
  repealed: 'Derogada',
  natural: 'Natural',
  technical: 'Tecnológica',
  social: 'Social',
  health: 'Sanitaria',
  other: 'Otra',
};
function codes(value: string) {
  return [...new Set(value.match(/\b\d+\.\d+\.\d+\b/g) ?? [])];
}
export function LegalPlanAction({
  year,
  tenant,
  entry,
  plan,
  add,
  disabled,
}: {
  year: number;
  tenant: string;
  entry: string;
  plan: SstEcosystemPlanItem[];
  add: (item: SstEcosystemPlanItem) => void;
  disabled: boolean;
}) {
  const { currentData, isError, refetch } = api.useAnnualReviewsQuery(
    { year, tenant },
    { refetchOnMountOrArgChange: true },
  );
  if (isError)
    return (
      <p role="alert">
        No se pudo consultar la matriz legal.{' '}
        <button type="button" onClick={() => void refetch()}>
          Reintentar
        </button>
      </p>
    );
  if (!currentData) return <p role="status">Consultando requisito…</p>;
  const row = currentData.history.find(
    (r) => r.id === entry && r.data.kind === 'legal',
  );
  if (!row)
    return <p role="alert">Requisito no disponible en esta vigencia.</p>;
  const d = row.data;
  const id = 'legal-' + row.id;
  const existing = plan.find((p) => p.id === id);
  const index = existing ? plan.findIndex((p) => p.id === id) : -1;
  const standards = codes(String(d.standard)).filter((code) =>
    currentData.standards?.some((s) => s.code === code),
  );
  const date = String(d.due || '');
  const month = Number(date.slice(5, 7));
  const validDate = date.startsWith(year + '-') && month >= 1 && month <= 12;
  const restricted =
    disabled ||
    !['active', 'draft'].includes(currentData.cycle?.status ?? '') ||
    d.scope !== 'applies' ||
    d.verified;
  const tooLong =
    String(d.action).length > 260 ||
    String(d.responsible).length > 200 ||
    standards.length > 24;
  return (
    <section className="eco-edit-item" aria-label="Acción de la matriz legal">
      <h3>
        {d.title} · {d.article}
      </h3>
      <p>
        {d.action} · {d.responsible} · {date || 'Sin fecha'}
      </p>
      <p>
        Estándares del perfil · {standards.join(', ') || 'Sin coincidencias'}
      </p>
      <p>
        Verificación legal · {d.verified ? 'Verificada' : 'Pendiente'} · Soporte
        · {d.evidence || 'Sin referencia'}
      </p>
      {index >= 0 && existing ? (
        existing.status === 'cancelled' ? (
          <p role="status">
            Actividad {index + 1} cancelada en el plan
            {existing.cancel_source === 'origin' ? ' desde la matriz legal' : ''}
            {existing.cancel_reason ? ` · ${existing.cancel_reason}` : ''}.
            Reactívala desde el plan si el requisito vuelve a aplicar.
          </p>
        ) : (
          <p role="status">
            Vinculada a la actividad {index + 1}. Revisa los cambios y guarda el
            plan.
          </p>
        )
      ) : restricted ? (
        <p>
          Solo se pueden incorporar requisitos aplicables y pendientes en un
          ciclo editable.
        </p>
      ) : !validDate ? (
        <p>
          Actualiza el plazo en la matriz para que coincida con la vigencia.
        </p>
      ) : tooLong ? (
        <p>
          Ajusta la acción a 260 caracteres, el responsable a 200 y los
          estándares a 24 antes de incorporar.
        </p>
      ) : plan.length >= 5000 ? (
        <p>El plan alcanzó el límite de 5.000 actividades.</p>
      ) : (
        <button
          type="button"
          className="button button--primary"
          onClick={() =>
            add({
              id,
              activity: String(d.action),
              responsible: String(d.responsible),
              standards,
              months: [month],
              resource: '',
              status: 'planned',
              progress: 0,
              source: 'legal',
              source_ref: row.id,
            })
          }
        >
          Agregar al borrador del plan
        </button>
      )}
    </section>
  );
}
function isPending(row: Review) {
  return (
    !row.data.verified ||
    (row.data.kind === 'legal' && row.data.scope === 'pending')
  );
}
const legalViews = {
  all: 'Todos',
  pending: 'Aplicabilidad pendiente',
  changes: 'Cambios sin verificar',
  starting: 'Inicio en 30 días',
  ending: 'Fin en 30 días',
  ended: 'Periodo terminado',
  late: 'Acciones vencidas',
  evaluating: 'Eficacia pendiente',
  followUp: 'Requieren seguimiento',
  resolved: 'Reevaluaciones cerradas',
} as const;
type LegalView = keyof typeof legalViews;
function legalAlerts(
  row: Review,
  today: string,
  horizon: string,
  item?: PlanSummary,
): LegalView[] {
  const d = row.data;
  const alerts: LegalView[] = ['all'];
  if (d.scope === 'pending') alerts.push('pending');
  if (isPending(row) && ['amended', 'repealed'].includes(String(d.change)))
    alerts.push('changes');
  if (d.scope !== 'excluded') {
    if (String(d.starts) > today && String(d.starts) <= horizon)
      alerts.push('starting');
    if (d.ends && String(d.ends) < today) alerts.push('ended');
    else if (d.ends && String(d.ends) <= horizon) alerts.push('ending');
  }
  if (isPending(row) && d.due && String(d.due) < today) alerts.push('late');
  if (item?.status === 'executed') {
    const outcome = item.execution_review?.outcome ?? 'pending';
    if (outcome === 'pending') alerts.push('evaluating');
    if (outcome === 'ineffective' || outcome === 'inconclusive')
      alerts.push('followUp');
  }
  return alerts;
}
const packageByRequirement: Record<string, string> = {
  'resolucion-4272-2021': 'trabajo_en_alturas',
  'resolucion-0491-2020': 'espacios_confinados',
  'resolucion-40284-2026': 'riesgo_electrico',
  'decreto-1496-2018': 'riesgo_quimico_sga',
  'resolucion-40595-2022': 'seguridad_vial_pesv',
  'resolucion-2764-2022': 'riesgo_psicosocial',
  'resolucion-2413-1979': 'construccion',
  'decreto-1886-2015': 'mineria',
};
const plans = { small_7: 7, medium_21: 21, large_60: 60 };
function LegalStarter({
  cycle,
  start,
  history,
  year,
}: {
  cycle: NonNullable<Response['cycle']>;
  start: (item: SstLegalCatalogItem) => void;
  history: Review[];
  year: number;
}) {
  const [query, setQuery] = useState('');
  const normalize = (s: string) =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  const [mode, setMode] = useState<'all' | 'suggested' | 'sector'>('suggested');
  const { worker_count: count, risk_level: risk, standard_set: plan } = cycle;
  const expected =
    Number.isInteger(count) &&
    count > 0 &&
    ['I', 'II', 'III', 'IV', 'V'].includes(risk)
      ? count > 50 || risk === 'IV' || risk === 'V'
        ? 60
        : count > 10
          ? 21
          : 7
      : null;
  const { currentData: legalEngine } = useGetSstLegalEngineQuery(
    { year },
    { refetchOnMountOrArgChange: true },
  );
  const hasEngine = Boolean(
    legalEngine &&
      Array.isArray(legalEngine.catalog) &&
      Array.isArray(legalEngine.norms),
  );
  const catalogItems: SstLegalCatalogItem[] = hasEngine
    ? legalEngine!.catalog
    : SST_LEGAL_CATALOG;
  const catalogNormsCount = hasEngine
    ? legalEngine!.norms.length
    : SST_LEGAL_CATALOG_NORMS.length;
  const reviewedAt = hasEngine
    ? legalEngine!.reviewedAt
    : SST_LEGAL_CATALOG_REVIEWED_AT;
  const selected = new Set(
    Array.isArray(cycle.sector_packages) ? cycle.sector_packages : [],
  );
  const packages = SST_ECOSYSTEM_SECTOR_PACKAGES.filter((pkg) =>
    selected.has(pkg.id),
  );
  const sector = (item: SstLegalCatalogItem) =>
    packages.find((pkg) => pkg.id === packageByRequirement[item.id]);
  const matchedActivity = (item: SstLegalCatalogItem) =>
    item.applicability?.matchedBy === 'package' ||
    item.applicability?.matchedBy === 'feature';
  const available = catalogItems.filter((item) => item.year <= year);
  const suggested = hasEngine
    ? available
        .filter((item) => item.applicability?.applies !== false)
        .sort(
          (a, b) =>
            Number(matchedActivity(b)) - Number(matchedActivity(a)),
        )
    : available
        .filter((item) => item.base || sector(item))
        .sort((a, b) => Number(!!sector(b)) - Number(!!sector(a)));
  const sectorItems = hasEngine
    ? available.filter(matchedActivity)
    : suggested.filter(sector);
  const unmatched = packages.filter(
    (pkg) =>
      !sectorItems.some((item) =>
        hasEngine
          ? (item.applicability?.reason ?? '').includes(pkg.name)
          : packageByRequirement[item.id] === pkg.id,
      ),
  );
  const choices = { all: catalogItems, suggested, sector: sectorItems };
  const results = choices[mode].filter((item) =>
    normalize(
      [
        item.norm,
        item.article,
        item.requirement,
        item.appliesTo,
        hasEngine ? item.applicability?.reason : sector(item)?.name,
        ...(item.tags ?? []),
      ].join(' '),
    ).includes(normalize(query)),
  );
  return (
    <details>
      <summary>
        Crear desde el catálogo · {catalogNormsCount} normas y guías
      </summary>
      <section aria-label="Perfil de revisión legal">
        <strong>
          Perfil {year} · {count} trabajadores · Riesgo {risk} ·{' '}
          {plan ? plans[plan] : '—'} estándares configurados
        </strong>
        {expected === null ? (
          <p>Completa el tamaño y el riesgo en el diseño anual.</p>
        ) : (
          <p>Referencia general por tamaño y riesgo · {expected} estándares</p>
        )}
        {expected && plan && plans[plan] !== expected && (
          <p role="alert">
            El plan difiere de la referencia general. Revisa el diseño y las
            condiciones especiales antes de cambiarlo.
          </p>
        )}
        <p>
          Actividades del diseño ·{' '}
          {packages.map((pkg) => pkg.name).join(', ') || 'Sin selección'}
        </p>
        {!!unmatched.length && (
          <p>
            Revisión manual sin vínculo directo ·{' '}
            {unmatched.map((pkg) => pkg.name).join(', ')}
          </p>
        )}
        <Link to={'/app/sst?seccion=diseno&year=' + year}>
          Consultar diseño anual
        </Link>
        <p>
          Las sugerencias incluyen la base del catálogo y coincidencias por
          actividad hasta {year}. Confirma la vigencia y la aplicabilidad. El
          catálogo completo también incluye otros años.
        </p>
        <nav className="ar-tabs" aria-label="Alcance del catálogo">
          {(['suggested', 'sector', 'all'] as const).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={key === mode}
              onClick={() => setMode(key)}
            >
              {
                {
                  suggested: 'Sugeridos',
                  sector: 'Por actividad',
                  all: 'Catálogo completo',
                }[key]
              }{' '}
              · {choices[key].length}
            </button>
          ))}
        </nav>
      </section>
      <p>
        Última revisión del catálogo · {reviewedAt}. Confirma en la fuente las
        fechas, el alcance y los cambios para {year}.
      </p>
      <label>
        Buscar en {catalogItems.length} requisitos
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Número, tema o artículo"
        />
      </label>
      <div className="ar-catalog">
        {!results.length && (
          <p>Sin coincidencias. Puedes crear un registro manual.</p>
        )}
        {results.map((item) => {
          const existing = history.find(
            (r) =>
              r.data.kind === 'legal' &&
              normalize(r.data.title) === normalize(item.norm) &&
              normalize(String(r.data.article)) === normalize(item.article),
          );
          return (
            <section key={item.id}>
              <strong>
                {item.norm} · {item.article}
              </strong>
              <p>{item.requirement}</p>
              <p>Ámbito · {item.appliesTo}</p>
              {mode !== 'all' && (
                <p>
                  Motivo ·{' '}
                  {hasEngine
                    ? (item.applicability?.reason ?? 'Sin evaluación')
                    : (sector(item)?.name ?? 'Base del catálogo')}
                </p>
              )}
              <nav>
                <a href={legalNormUrl(item)} target="_blank" rel="noreferrer">
                  Consultar fuente ↗
                </a>
                {existing ? (
                  <span>Ya registrado en {year} · Revisa su historial</span>
                ) : (
                  <button type="button" onClick={() => start(item)}>
                    Usar requisito
                  </button>
                )}
              </nav>
            </section>
          );
        })}
      </div>
    </details>
  );
}

function StandardPicker({
  options,
  initial,
}: {
  options: Standard[];
  initial: string;
}) {
  const [selected, setSelected] = useState(() => codes(initial));
  const [query, search] = useState('');
  const visible = options.filter((s) =>
    (s.code + ' ' + s.title).toLowerCase().includes(query.trim().toLowerCase()),
  );
  const legacy =
    initial &&
    (codes(initial).some((c) => !options.some((s) => s.code === c)) ||
      initial.split(/[,;\s]+/).some((part) => !/^\d+\.\d+\.\d+$/.test(part)));
  const toggle = (code: string) =>
    setSelected((current) =>
      current.includes(code)
        ? current.filter((c) => c !== code)
        : [...current, code],
    );
  return (
    <fieldset className="ar-picker">
      <legend>Estándares relacionados · Opcional</legend>
      <p>
        Selecciona los estándares afectados. El vínculo sirve para seguimiento y
        no otorga puntos.
      </p>
      {legacy && (
        <p role="alert">
          Vínculo anterior «{initial}». Revisa los códigos del perfil actual
          antes de guardar. El historial conserva la versión previa.
        </p>
      )}
      <input name="standard" type="hidden" value={selected.join(', ')} />
      <header>
        <input
          type="search"
          aria-label="Buscar estándar por código o nombre"
          placeholder="Buscar por código o nombre"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <strong aria-live="polite">
          {selected.length} seleccionados · {options.length} en el perfil
        </strong>
      </header>
      {selected.length > 0 && (
        <nav aria-label="Estándares seleccionados">
          {selected.map((code) => (
            <button
              type="button"
              key={code}
              onClick={() => toggle(code)}
              aria-label={'Quitar ' + code}
            >
              {code} ×
            </button>
          ))}
        </nav>
      )}
      <div className="ar-options">
        {visible.map((s) => (
          <label key={s.code}>
            <input
              type="checkbox"
              checked={selected.includes(s.code)}
              onChange={() => toggle(s.code)}
            />
            <span>
              <strong>{s.code}</strong> {s.title}
            </span>
          </label>
        ))}
        {!visible.length && (
          <p>
            {options.length ? 'Sin coincidencias.' : 'Catálogo no disponible.'}
          </p>
        )}
      </div>
    </fieldset>
  );
}
export function AnnualReviews({ kind = 'legal' }: { kind?: Section } = {}) {
  const [params, setParams] = useSearchParams();
  const [current] = useState(() =>
    Number(
      new Date().toLocaleDateString('es-CO', {
        timeZone: 'America/Bogota',
        year: 'numeric',
      }),
    ),
  );
  const value = Number(params.get('year'));
  const year =
    Number.isInteger(value) && value >= 2020 && value <= 2100 ? value : current;
  const context = useAppSelector((s) => s.auth.context);
  const tenant = context?.tenant_id ?? '';
  const manage = Boolean(
    context?.permissions.includes('sst.manage') && !context.read_only,
  );
  const legacy = params.get('tipo');
  if (
    kind === 'legal' &&
    (legacy === 'threat' || legacy === 'residual' || legacy === 'hazard')
  ) {
    return (
      <LegacyRedirect
        to={legacy === 'threat' ? '/app/sst/emergencias' : '/app/sst/riesgos'}
        section={legacy}
        extra={{ tipo: null }}
      />
    );
  }
  return (
    <section className="ar">
      <header>
        <h2>
          <svg
            width="28"
            height="28"
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          >
            <path d="M5 3h10l4 4v14H5zM14 3v5h5M8 13l3 3 5-5" />
          </svg>
          {sections[kind]}
        </h2>
        <label>
          Vigencia{' '}
          <select
            value={year}
            onChange={(e) => {
              const next = new URLSearchParams(params);
              next.set('year', e.target.value);
              setParams(next);
            }}
          >
            {Array.from({ length: 81 }, (_, i) => (
              <option key={i}>{2020 + i}</option>
            ))}
          </select>
        </label>
      </header>
      <Register
        kind={kind}
        key={[
          tenant,
          year,
          kind,
          params.get('codigo'),
          params.get('pendientes'),
        ].join('|')}
        tenant={tenant}
        year={year}
        manage={manage}
      />
    </section>
  );
}
function ThreatSite({
  year,
  tenant,
  initial,
  reference,
  sites,
}: {
  year: number;
  tenant: string;
  initial: string;
  reference: string;
  sites: { id: string; name: string }[];
}) {
  const [site, choose] = useState(initial);
  const query = useReadiness(
    { year, tenant },
    { refetchOnMountOrArgChange: true },
  );
  const drills =
    query.currentData?.items.find((s) => s.id === site)?.results ?? [];
  const saved = initial === site ? reference : '';
  const missing = saved && !drills.some((d) => d.id === saved);
  return (
    <>
      <label>
        Sede
        <select
          required
          name="site"
          value={site}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">Selecciona…</option>
          {sites.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      {query.isError ? (
        <div role="alert">
          No se pudo consultar simulacros.
          <button type="button" onClick={() => void query.refetch()}>
            Reintentar
          </button>
          <input type="hidden" name="drillId" value={saved} />
        </div>
      ) : query.isFetching ? (
        <>
          <p>Consultando simulacros…</p>
          <input type="hidden" name="drillId" value={saved} />
        </>
      ) : (
        <label>
          Simulacro de referencia (opcional)
          <select key={site} name="drillId" defaultValue={saved}>
            <option value="">Sin vínculo</option>
            {missing && (
              <option value={saved}>
                Referencia no disponible · revisa el vínculo
              </option>
            )}
            {drills.map((d) => (
              <option key={d.id} value={d.id}>
                {d.date} · {d.title}
              </option>
            ))}
          </select>
          <small>
            Selecciona solo un simulacro en el que se haya practicado esta
            amenaza.
          </small>
        </label>
      )}
    </>
  );
}
function Register({
  kind,
  tenant,
  year,
  manage,
}: {
  kind: Section;
  tenant: string;
  year: number;
  manage: boolean;
}) {
  const [params, setParams] = useSearchParams();
  const code = params.get('codigo') ?? '';
  const byCode = kind === 'legal' && /^\d+\.\d+\.\d+$/.test(code) ? code : '';
  const pending = kind !== 'hazard' && params.get('pendientes') === '1';
  const clearFilters = () => {
    const next = new URLSearchParams(params);
    next.delete('tipo');
    next.delete('codigo');
    next.delete('pendientes');
    setParams(next);
  };
  const [localDay] = useState(() =>
    new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' }).format(
      new Date(),
    ),
  );
  const [expanded, expand] = useState('');
  const detail = api.useAnnualReviewsQuery(
    { year, tenant, entry: expanded },
    { skip: !expanded },
  );
  const [search, filter] = useState('');
  const [view, setView] = useState<LegalView>('all');
  const [template, setTemplate] = useState<SstLegalCatalogItem>();
  const [editing, edit] = useState<Review | null | undefined>(undefined);
  const [message, notify] = useState('');
  const [error, fail] = useState('');
  const [save, { isLoading: saving }] = api.useSaveAnnualReviewMutation();
  const {
    currentData: result,
    isError,
    refetch,
  } = api.useAnnualReviewsQuery(
    { year, tenant },
    { refetchOnMountOrArgChange: true },
  );
  const followUps = useExecutionActions(
    kind === 'legal' &&
      !!result?.history.some((row) => {
        const item = result.cycle?.legal_plan?.['legal-' + row.id];
        return (
          row.data.kind === 'legal' &&
          item?.status === 'executed' &&
          item.execution_review?.outcome === 'ineffective'
        );
      }),
  );
  const { data: sites } = useGetTenantSitesQuery(undefined, {
    skip: kind !== 'threat',
  });
  const { data: controls } = useGetAllRiskControlsQuery(undefined, {
    skip: kind !== 'residual',
  });
  const events = useEventIndex(
    String(year),
    kind !== 'threat' && kind !== 'residual',
  );
  if (isError)
    return (
      <p role="alert">
        No se pudo cargar la vigencia.{' '}
        <button onClick={() => void refetch()}>Reintentar</button>
      </p>
    );
  if (!result) return <p role="status">Consultando la vigencia…</p>;
  const { history, cycle } = result;
  const entries = history.filter(
    (r) =>
      r.data.kind === kind &&
      (!byCode || codes(String(r.data.standard)).includes(byCode)) &&
      (!pending || isPending(r)),
  );
  const open =
    manage &&
    (kind === 'hazard' ||
      cycle?.status === 'draft' ||
      cycle?.status === 'active');
  const data: Record<string, string | number | boolean> | undefined =
    editing?.data ??
    (editing === null && kind === 'legal' && template
      ? {
          title: template.norm,
          article: template.article,
          source: template.officialUrl?.startsWith('https://')
            ? template.officialUrl
            : '',
          responsible: template.responsible,
        }
      : undefined);
  const today = cycle?.closed_on || localDay;
  const overdue = entries.filter(
    (r) => isPending(r) && r.data.due && String(r.data.due) < today,
  ).length;
  const searched = entries.filter(({ data: d }) =>
    [
      d.title,
      d.responsible,
      d.standard,
      d.article,
      d.siteName,
      d.action,
      d.impact,
      values[String(d.change)],
    ]
      .join(' ')
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  const horizon = new Date(Date.parse(today.slice(0, 10)) + 30 * 86400000)
    .toISOString()
    .slice(0, 10);
  const linkedPlan = (row: Review) => cycle?.legal_plan?.['legal-' + row.id];
  const alerts = new Map<Review, LegalView[]>();
  if (kind === 'legal')
    for (const row of searched) {
      const item = linkedPlan(row);
      const flags = legalAlerts(row, today, horizon, item);
      const review = item?.execution_review;
      if (
        review?.outcome === 'ineffective' &&
        flags.includes('followUp') &&
        reviewClosed(
          findReviewAction(
            followUps.currentData?.items,
            'plan',
            'legal-' + row.id,
            year,
            review.date,
          ),
        )
      ) {
        flags[flags.indexOf('followUp')] = 'resolved';
      }
      alerts.set(row, flags);
    }
  const matched =
    kind === 'legal'
      ? searched.filter((row) => alerts.get(row)?.includes(view))
      : searched;
  const field = (
    name: string,
    label: string,
    type = 'text',
    required = true,
  ) => (
    <label>
      {label}
      <input
        name={name}
        required={required}
        type={type}
        minLength={required ? 2 : undefined}
        maxLength={name === 'name' ? 150 : 500}
        min={type === 'number' ? 1 : undefined}
        max={type === 'number' ? 5 : undefined}
        defaultValue={String(name === 'reason' ? '' : (data?.[name] ?? ''))}
      />
    </label>
  );
  const select = (
    name: string,
    label: string,
    options: Record<string, string>,
  ) => (
    <label>
      {label}
      <select name={name} required defaultValue={String(data?.[name] ?? '')}>
        <option value="">Selecciona…</option>
        {Object.entries(options).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
    </label>
  );
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!open || saving) return;
    fail('');
    notify('');
    const form = new FormData(e.currentTarget);
    const fields = Object.fromEntries(form.entries());
    const control = controls?.items.find((c) => c.id === fields.control);
    const hazard = kind === 'hazard';
    const body = hazard
      ? {
          name: fields.name,
          factor: fields.factor,
          description: [
            'Riesgo',
            'Eliminación',
            'Sustitución',
            'Ingeniería',
            'Administrativo',
            'EPP',
          ]
            .map((k) => k + ': ' + String(fields[k]).trim())
            .join('\n'),
        }
      : {
          year,
          id: editing?.id,
          revision: editing?.revision ?? 0,
          data: {
            ...fields,
            kind,
            verified: form.has('verified'),
            assessment: control?.risk_assessment_id,
            ...(kind === 'legal'
              ? {}
              : {
                  probability: Number(fields.probability),
                  consequence: Number(fields.consequence),
                }),
          },
        };
    try {
      await save({ hazard, body }).unwrap();
      edit(undefined);
      notify(
        hazard
          ? 'Peligro agregado al catálogo de la empresa.'
          : 'Revisión guardada.',
      );
      filter('');
      setView('all');
    } catch (err) {
      fail(
        queryErrorMessage(
          err,
          'No se pudo guardar. Revisa los campos y la vigencia.',
        ),
      );
    }
  }
  return (
    <>
      <div className="ar-info">
        {cycle ? (
          <strong>
            {kind === 'legal'
              ? 'Vigencia ' + year + ' · '
              : cycle.worker_count +
                ' trabajadores · Riesgo ' +
                cycle.risk_level +
                ' · '}
            {cycle.status === 'closed'
              ? 'Ciclo cerrado'
              : cycle.status === 'active'
                ? 'Publicado'
                : cycle.status === 'closing'
                  ? 'En cierre'
                  : 'Borrador'}
          </strong>
        ) : (
          <Link to={`/app/sst?seccion=diseno&year=${year}`}>
            Guarda el diseño del año para iniciar las revisiones
          </Link>
        )}
        {(kind === 'residual' || kind === 'hazard') && (
          <Link to={`/app/sst/riesgos?year=${year}`}>
            Abrir matriz de peligros →
          </Link>
        )}
      </div>

      {(byCode || pending) && (
        <header className="ar-filter">
          <strong>
            {[byCode && 'Estándar ' + byCode, pending && 'Por verificar', year]
              .filter(Boolean)
              .join(' · ')}
          </strong>
          {byCode && (
            <Link
              to={`/app/sst?seccion=estandares&estandar=${byCode}&year=${year}&tab=conexiones`}
            >
              Volver al estándar
            </Link>
          )}
          <button type="button" disabled={saving} onClick={clearFilters}>
            Quitar filtros
          </button>
        </header>
      )}
      {kind === 'legal' && (
        <details>
          <summary>Fuentes de consulta · Colombia</summary>
          <p>
            Comprueba vigencia y aplicabilidad antes de registrar la decisión.
            Estas referencias no modifican el puntaje oficial.
          </p>
          {sources.map(([label, href]) => (
            <p key={href}>
              <a href={href} target="_blank" rel="noreferrer">
                {label} ↗
              </a>
            </p>
          ))}
        </details>
      )}
      {kind === 'hazard' ? (
        <p>
          El catálogo propio está disponible para todas las vigencias de esta
          empresa. Consulta los peligros y crea valoraciones en la matriz.
        </p>
      ) : (
        <header className="ar-stats">
          <div>
            <span>Registros</span>
            <strong>{entries.length}</strong>
          </div>
          <div>
            <span>Por verificar</span>
            <strong>{entries.filter(isPending).length}</strong>
          </div>
          <div>
            <span>{kind === 'legal' ? 'Acciones vencidas' : 'Vencidos'}</span>
            <strong>{overdue}</strong>
          </div>
          <input
            aria-label="Buscar registros"
            type="search"
            placeholder={
              kind === 'legal'
                ? 'Norma, artículo, impacto o responsable'
                : 'Buscar por título o responsable'
            }
            value={search}
            onChange={(e) => filter(e.target.value)}
          />
        </header>
      )}
      {kind === 'legal' && entries.length > 0 && (
        <section aria-label="Seguimiento normativo">
          <h3>Seguimiento normativo · corte {today}</h3>
          <p>
            Fechas registradas por la empresa. Los próximos 30 días llegan hasta
            el {horizon}. Un requisito puede aparecer en varios filtros.
          </p>
          <nav aria-label="Filtrar alertas legales" className="ar-tabs">
            {(Object.keys(legalViews) as LegalView[]).map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={view === key}
                onClick={() => setView(key)}
              >
                {legalViews[key]} ·{' '}
                {
                  searched.filter((row) => alerts.get(row)?.includes(key))
                    .length
                }
              </button>
            ))}
          </nav>
          <p role="status">
            {' '}
            Requisitos · {matched.length} de {entries.length} · Estándares
            vinculados ·{' '}
            {
              new Set(
                matched.flatMap((row) => codes(String(row.data.standard))),
              ).size
            }
          </p>
        </section>
      )}
      {message && <p role="status">{message}</p>}
      {kind === 'legal' && open && cycle && editing === undefined && (
        <LegalStarter
          cycle={cycle}
          history={history}
          year={year}
          start={(item) => {
            setTemplate(item);
            edit(null);
            notify('');
          }}
        />
      )}
      {open && editing === undefined && (
        <button
          className="ar-add"
          onClick={() => {
            setTemplate(undefined);
            edit(null);
            notify('');
          }}
        >
          + {kind === 'hazard' ? 'Agregar peligro' : 'Nuevo registro'}
        </button>
      )}
      {open && editing !== undefined && (
        <form
          id={kind === 'threat' ? 'annual-threat-entry' : undefined}
          key={editing?.id ?? kind}
          onSubmit={submit}
        >
          <h3>
            {editing ? 'Nueva revisión' : 'Nuevo registro'} · {sections[kind]}
          </h3>
          {kind === 'threat' && !editing && (
            <MasterPicker
              mode="threat"
              apply={(item) => {
                const form = document.getElementById(
                  'annual-threat-entry',
                ) as HTMLFormElement | null;
                if (!form) return 'Abre un nuevo registro.';
                const title = form.elements.namedItem(
                  'title',
                ) as HTMLInputElement;
                const response = form.elements.namedItem(
                  'response',
                ) as HTMLInputElement;
                const action = form.elements.namedItem(
                  'action',
                ) as HTMLInputElement;
                const origin = form.elements.namedItem(
                  'origin',
                ) as HTMLSelectElement;
                if (
                  title.value ||
                  response.value ||
                  action.value ||
                  origin.value
                )
                  return 'Revisa los campos ya diligenciados antes de cargar una ficha.';
                if (item.steps.length > 500)
                  return 'Resume la respuesta a 500 caracteres.';
                title.value = item.title;
                origin.value = item.origin || 'other';
                response.value = item.steps.replaceAll('\n', ' ');
                action.value =
                  'Validar recursos y realizar simulacro de ' +
                  item.title.toLowerCase();
                return 'Completa la sede, vulnerabilidad, valoración, responsable y fecha.';
              }}
            />
          )}
          {kind === 'legal' && !editing && template && (
            <p className="ar-filter">
              {template.requirement} ·{' '}
              <a href={legalNormUrl(template)} target="_blank" rel="noreferrer">
                Verificar fuente ↗
              </a>
            </p>
          )}
          {kind === 'hazard' ? (
            <>
              {field('name', 'Peligro')}
              {select('factor', 'Clasificación', factors)}
              {[
                'Riesgo',
                'Eliminación',
                'Sustitución',
                'Ingeniería',
                'Administrativo',
                'EPP',
              ].map((k) => (
                <label key={k}>
                  {k}
                  <input
                    required
                    name={k}
                    minLength={3}
                    maxLength={68}
                    pattern=".*\S.*"
                    placeholder={
                      k === 'Riesgo'
                        ? 'Evento y consecuencia'
                        : 'Medida o justificación si no aplica'
                    }
                  />
                </label>
              ))}
            </>
          ) : (
            <>
              {field(
                'title',
                kind === 'legal'
                  ? 'Norma y número'
                  : kind === 'threat'
                    ? 'Amenaza'
                    : 'Nombre de la evaluación',
              )}
              {kind === 'legal' && (
                <>
                  {field('article', 'Artículo u obligación')}
                  {field('source', 'Fuente oficial HTTPS', 'url')}
                  {select('change', 'Tipo de cambio', {
                    new: 'Nueva',
                    amended: 'Modificada',
                    repealed: 'Derogada',
                  })}
                  {field('starts', 'Vigente desde', 'date')}
                  {field(
                    'ends',
                    'Último día vigente (opcional)',
                    'date',
                    false,
                  )}
                  <StandardPicker
                    options={result.standards ?? []}
                    initial={String(
                      data?.standard ??
                        (result.standards?.some((s) => s.code === byCode)
                          ? byCode
                          : ''),
                    )}
                  />
                  {select('scope', 'Aplicabilidad', {
                    pending: 'Por revisar',
                    applies: 'Aplica',
                    excluded: 'No aplica',
                  })}
                  {field('impact', 'Procesos afectados y efecto del cambio')}
                </>
              )}
              {kind === 'threat' && (
                <>
                  <ThreatSite
                    year={year}
                    tenant={tenant}
                    initial={String(data?.site ?? '')}
                    reference={String(data?.drillId ?? '')}
                    sites={sites?.items ?? []}
                  />
                  {select('origin', 'Origen', {
                    natural: 'Natural',
                    technical: 'Tecnológica',
                    social: 'Social',
                    health: 'Sanitaria',
                    other: 'Otra',
                  })}
                  <h3>Vulnerabilidad por dimensión</h3>
                  <p style={{ gridColumn: '1/-1' }}>
                    Valora cada dimensión con los criterios de tu empresa. La
                    prioridad de revisión corresponde al nivel más alto.
                    Describe la situación y la medida que se debe implementar o
                    mantener.
                  </p>
                  {[
                    ['people', 'personas'],
                    ['resources', 'recursos'],
                    ['processes', 'procesos'],
                  ].map(([key, label]) => (
                    <div
                      key={key}
                      style={{ display: 'grid', gap: 10, minWidth: 0 }}
                    >
                      {field(key, 'Vulnerabilidad de ' + label)}
                      {select(key + 'Level', 'Nivel de ' + label, {
                        Baja: 'Baja',
                        Media: 'Media',
                        Alta: 'Alta',
                      })}
                      {field(key + 'Measure', 'Medida para ' + label)}
                    </div>
                  ))}
                  {field('response', 'Respuesta y recursos disponibles')}
                </>
              )}
              {kind === 'residual' && (
                <>
                  {select(
                    'control',
                    'Control y tarea',
                    Object.fromEntries(
                      (controls?.items ?? [])
                        .filter(
                          (c) => c.evaluation_date.slice(0, 4) <= String(year),
                        )
                        .map((c) => [
                          c.id,
                          [
                            c.site_name,
                            c.hazard_name,
                            c.task,
                            c.description,
                            c.status,
                          ]
                            .filter(Boolean)
                            .join(' · '),
                        ]),
                    ),
                  )}
                  <p>
                    Confirma el estado del control en la matriz antes de
                    verificar su eficacia.
                  </p>
                </>
              )}
              {kind !== 'legal' && (
                <>
                  {field('probability', 'Probabilidad (1–5)', 'number')}
                  {field('consequence', 'Consecuencia (1–5)', 'number')}
                  <p>
                    Escala interna P × C de 1 a 25. Documenta los criterios de
                    la empresa en la justificación.
                  </p>
                </>
              )}
              {field('responsible', 'Responsable')}
              {field('action', 'Acción de seguimiento')}
              {field('due', 'Fecha objetivo', 'date')}
              {field('reason', 'Justificación de esta versión')}
              {field(
                'evidence',
                'Referencia del soporte (sin datos clínicos)',
                'text',
                false,
              )}
              <label>
                <span>
                  <input type="checkbox" name="verified" /> Verifiqué la
                  decisión y su soporte
                </span>
              </label>
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <footer>
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                edit(undefined);
                fail('');
              }}
            >
              Cancelar
            </button>
            <button className="ar-add" disabled={saving}>
              {saving ? 'Guardando…' : 'Guardar'}
            </button>
          </footer>
        </form>
      )}
      {kind !== 'hazard' && !entries.length && (
        <p>Todavía no hay registros de esta categoría para {year}.</p>
      )}
      {entries.length > 0 && !matched.length && (
        <p>Sin coincidencias para este filtro.</p>
      )}
      {matched.map((row) => (
        <article
          key={row.id}
          data-state={
            !isPending(row)
              ? 'verified'
              : row.data.due && String(row.data.due) < today
                ? 'late'
                : 'pending'
          }
        >
          <header>
            <strong>{row.data.title}</strong>
            <span>
              {!isPending(row)
                ? 'Verificado'
                : row.data.due && String(row.data.due) < today
                  ? 'Vencido'
                  : 'Por verificar'}{' '}
              · v{row.revision}
            </span>
          </header>
          {kind === 'legal' && (
            <>
              <strong>
                {values[String(row.data.change)]} · {row.data.article}
              </strong>
              <p>Impacto · {row.data.impact}</p>
              <nav aria-label="Alertas del requisito">
                {alerts
                  .get(row)
                  ?.filter((key) => key !== 'all')
                  .map((key) => (
                    <span key={key}>{legalViews[key]}</span>
                  ))}
              </nav>
            </>
          )}
          {kind === 'threat' && (
            <EventCounts events={events} id={'threat:' + row.id} />
          )}
          {kind === 'residual' && row.data.assessment && (
            <EventCounts events={events} id={'risk:' + row.data.assessment} />
          )}
          {row.data.fromYear && !row.data.due && (
            <strong>
              Trasladado de {row.data.fromYear} · revisar y asignar nueva fecha
            </strong>
          )}
          <p>
            {row.data.action} · {row.data.responsible} ·{' '}
            {row.data.due || 'Reprogramar'}
          </p>
          {kind === 'legal' ? (
            <p>
              {values[String(row.data.scope)]} ·{' '}
              {String(row.data.starts) > today
                ? 'Vigencia futura'
                : row.data.ends && String(row.data.ends) < today
                  ? 'Periodo terminado'
                  : 'Dentro del periodo registrado'}{' '}
              · {row.data.starts} — {row.data.ends || 'Sin fin registrado'}
            </p>
          ) : (
            <p>
              {kind === 'residual'
                ? `Inicial ${row.data.baseline} → Residual ${row.data.score} · ${row.data.level ?? 'Sin nivel configurado'}`
                : `${row.data.siteName} · P × C = ${row.data.score}`}
            </p>
          )}
          {kind === 'legal' && linkedPlan(row) && (
            <>
              <LegalProgress item={linkedPlan(row)!} />
              {linkedPlan(row)?.status === 'executed' &&
                linkedPlan(row)?.execution_review?.outcome ===
                  'ineffective' && (
                  <section aria-label="Reevaluación del requisito">
                    <ReviewAction
                      key={linkedPlan(row)!.execution_review!.date}
                      query={followUps}
                      year={year}
                      kind="plan"
                      id={'legal-' + row.id}
                      date={linkedPlan(row)!.execution_review!.date}
                      name={linkedPlan(row)!.activity}
                      initial={
                        linkedPlan(row)!.responsible ||
                        String(row.data.responsible || '')
                      }
                      readOnly={!open || row.data.scope !== 'applies'}
                    />
                  </section>
                )}
            </>
          )}
          {kind === 'legal' && (
            <nav aria-label="Estándares asociados">
              {SST_DOMAINS.filter((domain) =>
                domain.standards.some((code) =>
                  codes(String(row.data.standard)).includes(code),
                ),
              ).map((domain) => (
                <span key={domain.id}>{domain.title}</span>
              ))}
              {(linkedPlan(row) ||
                (open &&
                  row.data.scope === 'applies' &&
                  !row.data.verified)) && (
                <Link
                  to={
                    '/app/sst?seccion=diseno&paso=plan&year=' +
                    year +
                    '&requisito=' +
                    encodeURIComponent(row.id)
                  }
                >
                  Revisar en plan de trabajo
                </Link>
              )}
              <a
                href={String(row.data.source)}
                target="_blank"
                rel="noreferrer"
              >
                Consultar fuente ↗
              </a>
              {codes(String(row.data.standard)).map((code) =>
                !result.standards?.some((s) => s.code === code) ? (
                  <span key={code}>{code} · Fuera del perfil</span>
                ) : (
                  <Link
                    key={code}
                    to={`/app/sst?seccion=estandares&estandar=${code}&year=${year}&tab=conexiones`}
                  >
                    {code} →
                  </Link>
                ),
              )}
            </nav>
          )}
          <details
            open={expanded === row.id}
            onToggle={(e) => {
              if (e.currentTarget.open) expand(row.id);
              else expand((id) => (id === row.id ? '' : id));
            }}
          >
            <summary>Ver historial y soportes</summary>
            {expanded === row.id &&
              (detail.isError ? (
                <p role="alert">No se pudo cargar el historial.</p>
              ) : !detail.currentData ? (
                <p>Cargando…</p>
              ) : (
                detail.currentData.history.map((h) => (
                  <section key={h.revision}>
                    <h4>
                      v{h.revision} ·{' '}
                      {new Date(h.recorded_at).toLocaleString('es-CO', {
                        timeZone: 'America/Bogota',
                      })}{' '}
                      · {h.data.verified ? 'Verificado' : 'Pendiente'}
                    </h4>
                    <small>Autor · {h.author_id}</small>
                    <dl>
                      {Object.entries(h.data)
                        .filter(([k, v]) => labels[k] && v !== '')
                        .map(([k, v]) => (
                          <div key={k}>
                            <dt>{labels[k]}</dt>
                            <dd>
                              {['scope', 'origin', 'change'].includes(k)
                                ? values[String(v)]
                                : String(v)}
                            </dd>
                          </div>
                        ))}
                    </dl>
                  </section>
                ))
              ))}
          </details>
          {open && editing === undefined && (
            <button
              onClick={() => {
                edit(row);
                notify('');
                window.requestAnimationFrame(() =>
                  document
                    .querySelector<HTMLInputElement>('.ar form input')
                    ?.focus(),
                );
              }}
            >
              Registrar revisión
            </button>
          )}
        </article>
      ))}
    </>
  );
}
