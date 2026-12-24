import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { queryErrorMessage } from '../../../lib/api';
import {
  tenantApi,
  useGetTenantSitesQuery,
  useGetAllRiskControlsQuery,
} from '../../api/tenantApi';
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
type Response = {
  cycle: null | { status: string; worker_count: number; risk_level: string };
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
      providesTags: ['RiskMatrix'],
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
      invalidatesTags: ['RiskMatrix'],
    }),
  }),
});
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
  fenomenos_naturales: 'Fenómenos naturales',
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
export function AnnualReviews() {
  const [params, setParams] = useSearchParams();
  const current = Number(
    new Date().toLocaleDateString('es-CO', {
      timeZone: 'America/Bogota',
      year: 'numeric',
    }),
  );
  const value = Number(params.get('year'));
  const year =
    Number.isInteger(value) && value >= 2020 && value <= 2100 ? value : current;
  const context = useAppSelector((s) => s.auth.context);
  const tenant = context?.tenant_id ?? '';
  const manage = Boolean(
    context?.permissions.includes('sst.manage') && !context.read_only,
  );
  return (
    <section className="ar">
      <header>
        <h2>Normas y prevención</h2>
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
        key={tenant + year}
        tenant={tenant}
        year={year}
        manage={manage}
      />
    </section>
  );
}
function Register({
  tenant,
  year,
  manage,
}: {
  tenant: string;
  year: number;
  manage: boolean;
}) {
  const [kind, choose] = useState<Section>('legal');
  const [expanded, expand] = useState('');
  const detail = api.useAnnualReviewsQuery(
    { year, tenant, entry: expanded },
    { skip: !expanded },
  );
  const [search, filter] = useState('');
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
  const { data: sites } = useGetTenantSitesQuery(undefined, {
    skip: kind !== 'threat',
  });
  const { data: controls } = useGetAllRiskControlsQuery(undefined, {
    skip: kind !== 'residual',
  });
  if (isError)
    return (
      <p role="alert">
        No se pudo cargar la vigencia.{' '}
        <button onClick={() => void refetch()}>Reintentar</button>
      </p>
    );
  if (!result) return <p role="status">Consultando la vigencia…</p>;
  const { history, cycle } = result;
  const entries = history.filter((r) => r.data.kind === kind);
  const open =
    manage &&
    (kind === 'hazard' ||
      cycle?.status === 'draft' ||
      cycle?.status === 'active');
  const data = editing?.data;
  const today = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Bogota',
  }).format(new Date());
  const overdue = entries.filter(
    (r) => !r.data.verified && r.data.due && String(r.data.due) < today,
  ).length;
  const matched = entries.filter(({ data: d }) =>
    [d.title, d.responsible, d.standard, d.article, d.siteName, d.action]
      .join(' ')
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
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
        maxLength={name === 'name' ? 150 : name === 'standard' ? 100 : 500}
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
      ? fields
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
            {cycle.worker_count} trabajadores · Riesgo {cycle.risk_level} ·{' '}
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
        <Link to={`/app/sst/riesgos?year=${year}`}>
          Abrir matriz de peligros →
        </Link>
      </div>
      <nav aria-label="Registros de prevención">
        {(Object.keys(sections) as Section[]).map((k) => (
          <button
            key={k}
            aria-pressed={kind === k}
            disabled={saving}
            onClick={() => {
              choose(k);
              expand('');
              edit(undefined);
              notify('');
              fail('');
              filter('');
            }}
          >
            {sections[k]}
          </button>
        ))}
      </nav>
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
        <header>
          <strong>
            {entries.length} registros ·{' '}
            {entries.filter((r) => !r.data.verified).length} por verificar ·{' '}
            {overdue} vencidos
          </strong>
          <input
            aria-label="Buscar registros"
            type="search"
            placeholder="Buscar por título o responsable"
            value={search}
            onChange={(e) => filter(e.target.value)}
          />
        </header>
      )}
      {message && <p role="status">{message}</p>}
      {open && editing === undefined && (
        <button
          className="ar-add"
          onClick={() => {
            edit(null);
            notify('');
          }}
        >
          + {kind === 'hazard' ? 'Agregar peligro' : 'Nuevo registro'}
        </button>
      )}
      {open && editing !== undefined && (
        <form key={editing?.id ?? kind} onSubmit={submit}>
          <h3>
            {editing ? 'Nueva revisión' : 'Nuevo registro'} · {sections[kind]}
          </h3>
          {kind === 'hazard' ? (
            <>
              {field('name', 'Peligro')}
              {select('factor', 'Clasificación', factors)}
              {field('description', 'Descripción y controles propuestos')}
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
                  {field(
                    'standard',
                    'Estándares relacionados (opcional)',
                    'text',
                    false,
                  )}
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
                  {select(
                    'site',
                    'Sede',
                    Object.fromEntries(
                      (sites?.items ?? []).map((s) => [s.id, s.name]),
                    ),
                  )}
                  {select('origin', 'Origen', {
                    natural: 'Natural',
                    technical: 'Tecnológica',
                    social: 'Social',
                    health: 'Sanitaria',
                    other: 'Otra',
                  })}
                  {field('people', 'Vulnerabilidad de personas')}
                  {field('resources', 'Vulnerabilidad de recursos')}
                  {field('processes', 'Vulnerabilidad de procesos')}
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
        <article key={row.id}>
          <header>
            <strong>{row.data.title}</strong>
            <span>
              {row.data.verified ? 'Verificado' : 'Por verificar'} · v
              {row.revision}
            </span>
          </header>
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
          {kind === 'legal' && (
            <nav aria-label="Estándares asociados">
              <a
                href={String(row.data.source)}
                target="_blank"
                rel="noreferrer"
              >
                Consultar fuente ↗
              </a>
              {Array.from(
                new Set(
                  String(row.data.standard).match(/\b\d+\.\d+\.\d+\b/g) ?? [],
                ),
              ).map((code) => (
                <Link
                  key={code}
                  to={`/app/sst?seccion=mapa&estandar=${code}&year=${year}`}
                >
                  {code} →
                </Link>
              ))}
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
