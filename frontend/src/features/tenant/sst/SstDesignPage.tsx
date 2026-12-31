import { LegalPlanAction } from './AnnualReviews';
import { DeadlineAccount } from './DeadlineAccount';
import { ExecutionFollowUp } from './ExecutionFollowUp';
import {
  PlanCancelControl,
  PlanEvidenceEditor,
  PlanReevaluationStatus,
  PlanRescheduleEditor,
  PlanSourceTag,
} from './PlanActivityExtras';
import { ExecutionReview } from './ExecutionReview';
import { BulletinSource } from './BulletinPlan';
import { RiskPlanPicker } from './RiskPlanPicker';
import { Subnav } from '../../../components/Subnav';
import { RecordViews } from '../RecordViews';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { Alert } from '../../../components/Alert';
import { queryErrorMessage } from '../../../lib/api';
import { readYear } from './prevention';
import { designChanges } from './designChanges';
import {
  useGetSstEcosystemOverviewQuery,
  useGetTenantSitesQuery,
  usePublishSstEcosystemCycleMutation,
  useSaveSstEcosystemDesignMutation,
  type SstEcosystemDesign,
  type SstEcosystemObjective,
  type SstEcosystemOverview,
  type SstEcosystemPlanItem,
  type SstEcosystemTrainingItem,
} from '../../api/tenantApi';
import {
  SST_ECOSYSTEM_CONNECTION_FLOWS,
  SST_ECOSYSTEM_KEY_DOCUMENTS,
  SST_ECOSYSTEM_RACI_ROLES,
  SST_ECOSYSTEM_RACI_ROWS,
  SST_ECOSYSTEM_SECTOR_PACKAGES,
  SST_ECOSYSTEM_STANDARDS,
  SST_ECOSYSTEM_TRAINING_TEMPLATE,
  SST_ECOSYSTEM_WORK_PLAN_TEMPLATE,
} from './ecosystemCatalog.generated';
import { SstResponsibilitiesByRoleView } from './SstResponsibilitiesByRoleView';

type StepId = 'contexto' | 'direccion' | 'plan' | 'capacitacion' | 'revision';

const STEPS: Array<{ id: StepId; label: string; hint: string }> = [
  {
    id: 'contexto',
    label: 'Contexto y alcance',
    hint: 'Empresa, sedes, riesgo y paquetes',
  },
  {
    id: 'direccion',
    label: 'Dirección y RACI',
    hint: 'Política, objetivos, recursos y responsabilidades',
  },
  {
    id: 'plan',
    label: 'Plan de trabajo',
    hint: 'Actividades, responsables y cronograma',
  },
  {
    id: 'capacitacion',
    label: 'Plan de capacitación',
    hint: 'Temas, población y meses',
  },
  {
    id: 'revision',
    label: 'Revisar y publicar',
    hint: 'Resumen y publicación del ciclo',
  },
];

const MONTHS = [
  { value: 1, label: 'Ene', long: 'Enero' },
  { value: 2, label: 'Feb', long: 'Febrero' },
  { value: 3, label: 'Mar', long: 'Marzo' },
  { value: 4, label: 'Abr', long: 'Abril' },
  { value: 5, label: 'May', long: 'Mayo' },
  { value: 6, label: 'Jun', long: 'Junio' },
  { value: 7, label: 'Jul', long: 'Julio' },
  { value: 8, label: 'Ago', long: 'Agosto' },
  { value: 9, label: 'Sep', long: 'Septiembre' },
  { value: 10, label: 'Oct', long: 'Octubre' },
  { value: 11, label: 'Nov', long: 'Noviembre' },
  { value: 12, label: 'Dic', long: 'Diciembre' },
];

const STANDARD_OPTIONS = [...SST_ECOSYSTEM_STANDARDS].sort((a, b) =>
  a.code.localeCompare(b.code, undefined, { numeric: true }),
);

function cloneDesign(design: SstEcosystemDesign): SstEcosystemDesign {
  return JSON.parse(JSON.stringify(design)) as SstEcosystemDesign;
}

function templatePlan(year: number): SstEcosystemPlanItem[] {
  return SST_ECOSYSTEM_WORK_PLAN_TEMPLATE.map((item) => ({
    id: `${year}-${item.key}`,
    activity: item.activity,
    standards: [...item.standards],
    responsible: item.responsible || 'Coordinación SST',
    resource: item.resource || '',
    months: item.months.length > 0 ? [...item.months] : [1],
    status: 'planned' as const,
    progress: 0,
  }));
}

function templateTraining(year: number): SstEcosystemTrainingItem[] {
  return SST_ECOSYSTEM_TRAINING_TEMPLATE.map((item) => ({
    id: `${year}-${item.key}`,
    topic: item.topic,
    population: item.population,
    standards: [...item.standards],
    facilitator: item.facilitator || 'Por asignar',
    months: item.months.length > 0 ? [...item.months] : [1],
    status: 'planned' as const,
  }));
}

function defaultRaci(): Record<string, Record<string, string>> {
  const raci: Record<string, Record<string, string>> = {};
  for (const row of SST_ECOSYSTEM_RACI_ROWS) {
    raci[row.process] = {};
    for (const role of SST_ECOSYSTEM_RACI_ROLES) {
      raci[row.process]![role.key] = row.assignments[role.key] || '-';
    }
  }
  return raci;
}

function cycleKey({ year, cycle }: SstEcosystemOverview) {
  return `${year}-${cycle.id ?? 'new'}-${cycle.status === 'closed' ? 'closed' : 'open'}`;
}

function prepareDesign(overview: SstEcosystemOverview): SstEcosystemDesign {
  const design = cloneDesign(overview.design);
  if (overview.cycle.status !== 'closed' && design.plan.length === 0) {
    design.plan = templatePlan(overview.year);
  }
  if (overview.cycle.status !== 'closed' && design.training.length === 0) {
    design.training = templateTraining(overview.year);
  }
  if (
    !design.raci ||
    typeof design.raci !== 'object' ||
    Object.keys(design.raci).length === 0
  ) {
    design.raci = defaultRaci();
  }
  return design;
}

function cleanDesignForSave(design: SstEcosystemDesign): SstEcosystemDesign {
  return {
    ...design,
    context: {
      ...design.context,
      sites: design.context.sites.map((item) => item.trim()).filter(Boolean),
      processes: design.context.processes
        .map((item) => item.trim())
        .filter(Boolean),
    },
    direction: {
      ...design.direction,
      objectives: design.direction.objectives.filter(
        (item) => item.title.trim().length > 0,
      ),
    },
    plan: design.plan
      .filter((item) => item.activity.trim().length > 0)
      .map((item) => ({
        ...item,
        activity: item.activity.trim(),
        responsible: item.responsible.trim(),
        resource: item.resource.trim(),
        standards: [...new Set(item.standards)],
        months: [...new Set(item.months)].sort((a, b) => a - b),
        progress: item.status === 'executed' ? 100 : item.progress,
      })),
    training: design.training
      .filter((item) => item.topic.trim().length > 0)
      .map((item) => ({
        ...item,
        topic: item.topic.trim(),
        population: item.population.trim(),
        facilitator: item.facilitator.trim(),
        standards: [...new Set(item.standards)],
        months: [...new Set(item.months)].sort((a, b) => a - b),
      })),
    sector_packages: [...new Set(design.sector_packages)],
  };
}

function StandardsInput({
  value,
  onChange,
  label,
  disabled,
}: {
  value: string[];
  onChange: (codes: string[]) => void;
  label: string;
  disabled?: boolean;
}) {
  const joined = value.join(', ');
  const [text, setText] = useState(joined);
  useEffect(() => {
    setText(joined);
  }, [joined]);

  function commit() {
    const codes = [...new Set(text.match(/\d+\.\d+\.\d+/g) ?? [])].filter(
      (code) => STANDARD_OPTIONS.some((standard) => standard.code === code),
    );
    onChange(codes);
    setText(codes.join(', '));
  }

  return (
    <label className="field">
      <span>Estándares conectados</span>
      <input
        className="input"
        value={text}
        disabled={disabled}
        aria-label={label}
        placeholder="Ej.: 4.1.2, 4.2.6"
        onChange={(event) => setText(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            event.currentTarget.blur();
          }
        }}
      />
    </label>
  );
}

function MonthsPicker({
  value,
  onChange,
  label,
  disabled,
}: {
  value: number[];
  onChange: (months: number[]) => void;
  label: string;
  disabled?: boolean;
}) {
  function toggle(month: number) {
    const next = value.includes(month)
      ? value.filter((item) => item !== month)
      : [...value, month].sort((a, b) => a - b);
    onChange(next);
  }
  return (
    <div className="field eco-months-field">
      <span>{label}</span>
      <div className="eco-months" role="group" aria-label={label}>
        {MONTHS.map((month) => {
          const active = value.includes(month.value);
          return (
            <button
              key={month.value}
              type="button"
              className={`eco-month${active ? ' eco-month--active' : ''}`}
              aria-pressed={active}
              aria-label={month.long}
              disabled={disabled}
              onClick={() => toggle(month.value)}
            >
              {month.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function StepCheck({ complete, label }: { complete: boolean; label: string }) {
  return (
    <span
      className={`eco-step-check${complete ? ' is-complete' : ''}`}
      aria-label={complete ? `${label}: completo` : `${label}: pendiente`}
    >
      {complete ? '✓' : '○'}
    </span>
  );
}

export function SstDesignPage() {
  const context = useAppSelector((state) => state.auth.context);
  const [searchParams, setSearchParams] = useSearchParams();
  const year = readYear(searchParams.toString());
  const { currentData: data, isLoading, isError, error, refetch } =
    useGetSstEcosystemOverviewQuery({ year });
  const [saveDesign, saveState] = useSaveSstEcosystemDesignMutation();
  const [publishCycle, publishState] = usePublishSstEcosystemCycleMutation();
  const { data: sitesData } = useGetTenantSitesQuery();
  const siteOptions = sitesData?.items ?? [];

  const step =
    STEPS.find((item) => item.id === searchParams.get('paso'))?.id ??
    'contexto';
  function setStep(id: StepId) {
    const next = new URLSearchParams(searchParams);
    next.set('paso', id);
    setSearchParams(next);
  }
  const [responsibilitiesOpen, setResponsibilitiesOpen] = useState(false);
  const [design, setDesign] = useState<SstEcosystemDesign | null>(null);
  const [dirty, setDirty] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const initializedKey = useRef<string | null>(null);
  const savedDesign = useRef<SstEcosystemOverview | null>(null);
  const noticeRef = useRef<HTMLDivElement | null>(null);

  const canManage =
    (context?.permissions.includes('sst.manage') ?? false) &&
    !context?.read_only;
  const readOnly =
    !canManage || !data || data.cycle.status === 'closed' || data.cycle.status === 'closing';

  useEffect(() => {
    if (!data || data.year !== year) return;
    const key = cycleKey(data);
    if (initializedKey.current === key) return;
    initializedKey.current = key;
    savedDesign.current = data;
    setDesign(prepareDesign(data));
    setDirty(false);
    setSaveError(null);
    setNotice(null);
  }, [data, year]);

  const currentDesign = design;
  const noticeItem = searchParams.get('aviso');
  useEffect(() => {
    if (!noticeItem || !design || dirty) return;
    const frame = requestAnimationFrame(() => document.getElementById('aviso-' + noticeItem)?.scrollIntoView({block:'center'}));
    return () => cancelAnimationFrame(frame);
  }, [noticeItem, design, dirty, step]);

  const completion = useMemo(() => {
    if (!currentDesign) {
      return {
        contexto: false,
        direccion: false,
        plan: false,
        capacitacion: false,
        revision: false,
      };
    }
    return {
      contexto:
        Boolean(
          currentDesign.context.scope.trim() ||
          currentDesign.context.sites.length ||
          currentDesign.context.processes.length,
        ) && currentDesign.context.worker_count > 0,
      direccion:
        Boolean(currentDesign.direction.policy.trim()) &&
        currentDesign.direction.objectives.length > 0,
      plan: currentDesign.plan.some((item) => item.activity.trim().length > 0),
      capacitacion: currentDesign.training.some(
        (item) => item.topic.trim().length > 0,
      ),
      revision:
        Boolean(currentDesign.direction.policy.trim()) &&
        currentDesign.direction.objectives.length > 0 &&
        currentDesign.plan.some((item) => item.activity.trim().length > 0) &&
        currentDesign.training.some((item) => item.topic.trim().length > 0),
    };
  }, [currentDesign]);

  function mutate(updater: (draft: SstEcosystemDesign) => SstEcosystemDesign) {
    setDesign((current) => (current ? updater(current) : current));
    setDirty(true);
    setNotice(null);
    setSaveError(null);
  }

  function changeYear(nextYear: number) {
    const next = new URLSearchParams(searchParams);
    next.set('seccion', 'diseno');
    next.set('year', String(nextYear));
    next.delete('requisito');
    setSearchParams(next, { replace: true });
    initializedKey.current = null;
  }

  async function persistDesign(draft: SstEcosystemDesign) {
    const base = savedDesign.current;
    if (!base || base.year !== year) throw new Error('La vigencia cambió. Recarga el diseño.');
    const saved = await saveDesign({
      year,
      body: designChanges(base, cleanDesignForSave(draft)),
    }).unwrap();
    if (savedDesign.current === base) {
      // La primera escritura asigna el id. Al refrescar ese mismo ciclo,
      // conserva la confirmación y cualquier edición posterior al guardado.
      initializedKey.current = cycleKey(saved);
      savedDesign.current = saved;
      setDesign(cloneDesign(saved.design));
    }
  }

  async function handleSave(silent = false): Promise<boolean> {
    if (!currentDesign || readOnly) return false;
    setSaveError(null);
    setNotice(null);
    try {
      await persistDesign(currentDesign);
      setDirty(false);
      if (!silent) {
        setNotice(
          data?.cycle.status === 'active'
            ? 'Diseño guardado en el ciclo activo.'
            : 'Diseño guardado. El ciclo queda en borrador hasta que lo publiques.',
        );
      }
      return true;
    } catch (failure) {
      setSaveError(
        queryErrorMessage(failure, 'No se pudo guardar el diseño del ciclo.'),
      );
      return false;
    }
  }

  async function handlePublish() {
    if (!currentDesign || readOnly) return;
    setSaveError(null);
    setNotice(null);
    try {
      await persistDesign(currentDesign);
      const published = await publishCycle({ year }).unwrap();
      if (savedDesign.current?.year === year) savedDesign.current = published;
      setDirty(false);
      setNotice(
        'Ciclo publicado. El diseño queda activo y ya puedes hacer seguimiento y cerrar el año.',
      );
    } catch (failure) {
      setSaveError(
        queryErrorMessage(
          failure,
          'No se pudo publicar el ciclo. Revisa que el diseño esté completo.',
        ),
      );
    }
  }

  function scrollToNotice() {
    window.requestAnimationFrame(() => {
      noticeRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    });
  }

  if (isLoading || (!data && !isError)) {
    return (
      <section className="panel panel--module eco-page">
        <div className="table-loading" role="status">
          Cargando el diseño del SG-SST…
        </div>
      </section>
    );
  }

  if (isError || !data || !currentDesign) {
    return (
      <section className="panel panel--module eco-page">
        <Alert tone="error" title="No se pudo cargar el diseño del ciclo">
          {queryErrorMessage(error, 'Revisa la conexión e inténtalo de nuevo.')}
          <div className="row-actions" style={{ marginTop: 10 }}>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => void refetch()}
            >
              Reintentar
            </button>
          </div>
        </Alert>
      </section>
    );
  }

  const cycle = data.cycle;
  const years = Array.from(
    new Set([...data.availableYears, year].map(Number)),
  ).sort((a, b) => b - a);
  const busy = saveState.isLoading || publishState.isLoading;
  const planActive = currentDesign.plan.filter(
    (item) => item.status !== 'cancelled',
  );
  const trainingActive = currentDesign.training.filter(
    (item) => item.status !== 'cancelled',
  );
  const planCancelled = currentDesign.plan.length - planActive.length;
  const trainingCancelled =
    currentDesign.training.length - trainingActive.length;
  const planExecuted = planActive.filter(
    (item) => item.status === 'executed',
  ).length;
  const trainingExecuted = trainingActive.filter(
    (item) => item.status === 'executed',
  ).length;

  return (
    <div className="eco-page eco-design-page" inert={busy} aria-busy={busy}>
      <header className="panel panel--module eco-hero">
        <div className="eco-hero__copy">
          <span className="module-chip">SST · Diseño del SG-SST</span>
          <h1>Diseñar SG-SST {year}</h1>
          <p>
            Diseña el sistema del año: alcance, política, objetivos,
            responsables, plan de trabajo y capacitación. Al publicarlo, los
            estándares quedan conectados a la operación y a la verificación con
            evidencia.
          </p>
          <div className="row-actions eco-hero__badges">
            <span
              className={`badge ${
                cycle.status === 'closed'
                  ? 'badge--none'
                  : cycle.status === 'active'
                    ? 'badge--self-compliant'
                    : 'badge--pending'
              }`}
            >
              {cycle.status === 'closed'
                ? 'Ciclo cerrado'
                : cycle.status === 'active'
                  ? 'Ciclo publicado'
                  : 'Borrador'}
            </span>
            {dirty && (
              <span className="badge badge--self-partial">
                Cambios sin guardar
              </span>
            )}
            <label className="field field--compact eco-year-select">
              <span>Año</span>
              <select
                className="input input--compact"
                value={year}
                aria-label="Año del diseño SG-SST"
                onChange={(event) => changeYear(Number(event.target.value))}
              >
                {years.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
        <div className="eco-hero__actions">
          {!readOnly && (
            <>
              <button
                type="button"
                className="button button--ghost button--small"
                disabled={busy}
                onClick={() => {
                  void handleSave().then((ok) => {
                    if (ok) scrollToNotice();
                  });
                }}
              >
                {saveState.isLoading ? 'Guardando…' : 'Guardar borrador'}
              </button>
              <button
                type="button"
                className="button button--primary button--small"
                disabled={busy}
                onClick={() => {
                  void handlePublish().then(scrollToNotice);
                }}
              >
                {publishState.isLoading ? 'Publicando…' : 'Publicar ciclo'}
              </button>
            </>
          )}
        </div>
      </header>

      {readOnly && (
        <Alert tone="info">
          {cycle.status === 'closing'
            ? 'Este ciclo está en proceso de cierre y ya no admite cambios.'
            : cycle.status === 'closed'
            ? 'Este ciclo está cerrado y se conserva como histórico. Para hacer cambios, abre o crea el ciclo del siguiente año.'
            : 'Tienes acceso de solo lectura al diseño. Se requiere el permiso sst.manage para editarlo o publicarlo.'}
        </Alert>
      )}

      <div ref={noticeRef}>
        {notice && (
          <Alert tone="success" title="Listo">
            {notice}{' '}
          </Alert>
        )}
        {saveError && (
          <Alert tone="error" title="Revisa el diseño">
            {saveError}
          </Alert>
        )}
      </div>

      {step !== 'capacitacion' && (
        <Subnav>
          <nav className="eco-stepper" aria-label="Pasos del diseño del SG-SST">
            {STEPS.map((item, index) => {
              if (item.id === 'capacitacion') return null;
              const complete = completion[item.id];
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`eco-step${step === item.id ? ' eco-step--active' : ''}`}
                  aria-current={step === item.id ? 'step' : undefined}
                  onClick={() => setStep(item.id)}
                >
                  <span className="eco-step__number">
                    {index === 4 ? 4 : index + 1}
                  </span>
                  <span className="eco-step__copy">
                    <strong>
                      {item.label}{' '}
                      <StepCheck complete={complete} label={item.label} />
                    </strong>
                    <small>{item.hint}</small>
                  </span>
                </button>
              );
            })}
          </nav>
        </Subnav>
      )}

      {step === 'contexto' && (
        <section
          className="panel panel--module eco-section"
          aria-labelledby="eco-step-contexto"
        >
          <div className="panel-header">
            <div>
              <span className="module-chip">Paso 1 · Contexto</span>
              <h2 id="eco-step-contexto">Contexto y alcance del SG-SST</h2>
              <p>
                Define qué cubre el sistema este año. El tamaño de la empresa y
                el riesgo orientan los estándares aplicables y los paquetes
                sectoriales.
              </p>
            </div>
          </div>

          <div className="eco-form-grid">
            <label className="field eco-field--wide">
              <span>Alcance del SG-SST *</span>
              <textarea
                className="input textarea"
                rows={4}
                disabled={readOnly}
                value={currentDesign.context.scope}
                placeholder="Describe sedes, procesos, tipos de trabajadores y actividad que cubre el SG-SST."
                onChange={(event) =>
                  mutate((draft) => ({
                    ...draft,
                    context: { ...draft.context, scope: event.target.value },
                  }))
                }
              />
              <span className="field-hint">
                Ej.: Clínica con sedes en Bogotá y Soacha: consulta externa,
                laboratorio, imágenes diagnósticas y procesos administrativos.
              </span>
            </label>

            <label className="field">
              <span>Número de trabajadores *</span>
              <input
                className="input"
                type="number"
                min={0}
                disabled={readOnly}
                value={currentDesign.context.worker_count}
                onChange={(event) =>
                  mutate((draft) => ({
                    ...draft,
                    context: {
                      ...draft.context,
                      worker_count: Math.max(
                        0,
                        Number(event.target.value) || 0,
                      ),
                    },
                  }))
                }
              />
            </label>

            <label className="field">
              <span>Clase de riesgo más alta *</span>
              <select
                className="input"
                disabled={readOnly}
                value={currentDesign.context.risk_level}
                onChange={(event) =>
                  mutate((draft) => ({
                    ...draft,
                    context: {
                      ...draft.context,
                      risk_level: event.target
                        .value as SstEcosystemDesign['context']['risk_level'],
                    },
                  }))
                }
              >
                {['I', 'II', 'III', 'IV', 'V'].map((level) => (
                  <option key={level} value={level}>
                    Riesgo {level}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Plan de estándares aplicables</span>
              <select
                className="input"
                disabled={readOnly}
                value={currentDesign.context.standard_set}
                onChange={(event) =>
                  mutate((draft) => ({
                    ...draft,
                    context: {
                      ...draft.context,
                      standard_set: event.target
                        .value as SstEcosystemDesign['context']['standard_set'],
                    },
                  }))
                }
              >
                <option value="small_7">
                  7 estándares · hasta 10 trabajadores
                </option>
                <option value="medium_21">
                  21 estándares · 11 a 50 trabajadores
                </option>
                <option value="large_60">
                  60 estándares · más de 50 o riesgo IV-V
                </option>
              </select>
              <span className="field-hint">
                La selección orienta el diseño; la autoevaluación 0312 conserva
                el conjunto aplicable configuraado para la empresa.
              </span>
            </label>

            <label className="field">
              <span>Responsable del diseño</span>
              <input
                className="input"
                disabled={readOnly}
                value={currentDesign.context.responsible_name}
                placeholder="Nombre o rol del responsable SST"
                onChange={(event) =>
                  mutate((draft) => ({
                    ...draft,
                    context: {
                      ...draft.context,
                      responsible_name: event.target.value,
                    },
                  }))
                }
              />
            </label>

            <label className="field">
              <span>Sedes cubiertas (una por línea)</span>
              <textarea
                className="input textarea"
                rows={3}
                disabled={readOnly}
                value={currentDesign.context.sites.join('\n')}
                onChange={(event) =>
                  mutate((draft) => ({
                    ...draft,
                    context: {
                      ...draft.context,
                      sites: event.target.value
                        .split('\n')
                        .map((item) => item.trim())
                        .filter(Boolean),
                    },
                  }))
                }
              />
            </label>

            <label className="field">
              <span>Procesos o áreas (uno por línea)</span>
              <textarea
                className="input textarea"
                rows={4}
                disabled={readOnly}
                value={currentDesign.context.processes.join('\n')}
                onChange={(event) =>
                  mutate((draft) => ({
                    ...draft,
                    context: {
                      ...draft.context,
                      processes: event.target.value
                        .split('\n')
                        .map((item) => item.trim())
                        .filter(Boolean),
                    },
                  }))
                }
              />
            </label>

            <label className="field eco-field--wide">
              <span>Notas del alcance</span>
              <textarea
                className="input textarea"
                rows={2}
                disabled={readOnly}
                value={currentDesign.context.notes}
                onChange={(event) =>
                  mutate((draft) => ({
                    ...draft,
                    context: { ...draft.context, notes: event.target.value },
                  }))
                }
              />
            </label>
          </div>

          <div className="eco-subsection">
            <div className="eco-subsection__head">
              <div>
                <h3>Paquetes sectoriales aplicables</h3>
                <p className="table-secondary">
                  Obligaciones complementarias según la actividad. No suman
                  puntaje en la Resolución 0312, pero conectan estándares y
                  evidencias exigibles.
                </p>
              </div>
              <span className="badge badge--none">
                {currentDesign.sector_packages.length} seleccionado(s)
              </span>
            </div>
            <div className="eco-package-grid">
              {SST_ECOSYSTEM_SECTOR_PACKAGES.map((pkg) => {
                const checked = currentDesign.sector_packages.includes(pkg.id);
                const linked = pkg.standards
                  .map((code) =>
                    STANDARD_OPTIONS.find((item) => item.code === code),
                  )
                  .filter(Boolean);
                return (
                  <label
                    key={pkg.id}
                    className={`eco-package${checked ? ' eco-package--active' : ''}`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={readOnly}
                      onChange={(event) =>
                        mutate((draft) => ({
                          ...draft,
                          sector_packages: event.target.checked
                            ? [...new Set([...draft.sector_packages, pkg.id])]
                            : draft.sector_packages.filter(
                                (item) => item !== pkg.id,
                              ),
                        }))
                      }
                    />
                    <div>
                      <strong>{pkg.name}</strong>
                      <span className="table-secondary">
                        {pkg.triggeredWhen}
                      </span>
                      <small>
                        {pkg.norm}
                        {linked.length > 0
                          ? ` · Conecta con ${pkg.standards.join(', ')}`
                          : ''}
                      </small>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {step === 'direccion' && (
        <>
          <section
            className="panel panel--module eco-section"
            aria-labelledby="eco-step-direccion"
          >
            <div className="panel-header">
              <div>
                <span className="module-chip">Paso 2 · Dirección</span>
                <h2 id="eco-step-direccion">Política, objetivos y recursos</h2>
                <p>
                  La alta dirección define el rumbo del SG-SST. Todo lo que
                  registres aquí queda conectado con los estándares 2.1.1,
                  2.2.1, 1.1.3 y 2.4.1.
                </p>
              </div>
            </div>

            <div className="eco-form-grid">
              <label className="field eco-field--wide">
                <span>Política de Seguridad y Salud en el Trabajo *</span>
                <textarea
                  className="input textarea"
                  rows={5}
                  disabled={readOnly}
                  value={currentDesign.direction.policy}
                  placeholder="Compromisos de la alta dirección con la protección de la seguridad y salud de los trabajadores."
                  onChange={(event) =>
                    mutate((draft) => ({
                      ...draft,
                      direction: {
                        ...draft.direction,
                        policy: event.target.value,
                      },
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Fecha de la política</span>
                <input
                  className="input"
                  type="date"
                  disabled={readOnly}
                  value={currentDesign.direction.policy_date}
                  onChange={(event) =>
                    mutate((draft) => ({
                      ...draft,
                      direction: {
                        ...draft.direction,
                        policy_date: event.target.value,
                      },
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Responsable del SG-SST</span>
                <input
                  className="input"
                  disabled={readOnly}
                  value={currentDesign.direction.responsible_name}
                  placeholder="Nombre o rol"
                  onChange={(event) =>
                    mutate((draft) => ({
                      ...draft,
                      direction: {
                        ...draft.direction,
                        responsible_name: event.target.value,
                      },
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Presupuesto aprobado (COP)</span>
                <input
                  className="input"
                  type="number"
                  min={0}
                  disabled={readOnly}
                  value={currentDesign.direction.budget_cop}
                  onChange={(event) =>
                    mutate((draft) => ({
                      ...draft,
                      direction: {
                        ...draft.direction,
                        budget_cop: Math.max(
                          0,
                          Number(event.target.value) || 0,
                        ),
                      },
                    }))
                  }
                />
              </label>
              <label className="field eco-field--wide">
                <span>Recursos y notas de aprobación</span>
                <textarea
                  className="input textarea"
                  rows={2}
                  disabled={readOnly}
                  value={currentDesign.direction.resources_notes}
                  placeholder="Personas, recursos técnicos, tiempos y aprobación de la gerencia."
                  onChange={(event) =>
                    mutate((draft) => ({
                      ...draft,
                      direction: {
                        ...draft.direction,
                        resources_notes: event.target.value,
                      },
                    }))
                  }
                />
              </label>
            </div>

            <div className="eco-subsection">
              <div className="eco-subsection__head">
                <div>
                  <h3>Objetivos medibles del SG-SST</h3>
                  <p className="table-secondary">
                    Cada objetivo debe tener indicador, meta, responsable y
                    fecha. Alimentan el plan de trabajo y los indicadores.
                  </p>
                </div>
                {!readOnly && (
                  <button
                    type="button"
                    className="button button--ghost button--small"
                    onClick={() =>
                      mutate((draft) => ({
                        ...draft,
                        direction: {
                          ...draft.direction,
                          objectives: [
                            ...draft.direction.objectives,
                            {
                              id: `obj-${Date.now()}`,
                              title: '',
                              indicator: '',
                              target: '',
                              responsible: '',
                              due_date: '',
                            },
                          ],
                        },
                      }))
                    }
                  >
                    + Agregar objetivo
                  </button>
                )}
              </div>
              {currentDesign.direction.objectives.length === 0 ? (
                <p className="table-secondary">
                  Aún no hay objetivos. Agrega al menos uno medible.
                </p>
              ) : (
                <RecordViews
                  title={`Objetivos ${year}`}
                  grid="eco-edit-list"
                  columns={[
                    'Registro',
                    'Objetivo',
                    'Indicador',
                    'Meta',
                    'Responsable',
                    'Fecha',
                  ]}
                >
                  {(matrix) =>
                    currentDesign.direction.objectives.map(
                      (objective, index) => {
                        const cellRegistro = (
                          <div className="eco-edit-item__head">
                            <strong>Objetivo {index + 1}</strong>
                            {!readOnly && (
                              <button
                                type="button"
                                className="button button--ghost button--small"
                                aria-label={`Eliminar objetivo ${index + 1}`}
                                onClick={() =>
                                  mutate((draft) => ({
                                    ...draft,
                                    direction: {
                                      ...draft.direction,
                                      objectives:
                                        draft.direction.objectives.filter(
                                          (item) => item.id !== objective.id,
                                        ),
                                    },
                                  }))
                                }
                              >
                                Eliminar
                              </button>
                            )}
                          </div>
                        );
                        const cellObjetivo = (
                          <label className="field eco-field--wide">
                            <span>Objetivo *</span>
                            <input
                              className="input"
                              disabled={readOnly}
                              value={objective.title}
                              placeholder="Ej.: Reducir la accidentalidad laboral"
                              onChange={(event) =>
                                mutate((draft) => ({
                                  ...draft,
                                  direction: {
                                    ...draft.direction,
                                    objectives: draft.direction.objectives.map(
                                      (item): SstEcosystemObjective =>
                                        item.id === objective.id
                                          ? {
                                              ...item,
                                              title: event.target.value,
                                            }
                                          : item,
                                    ),
                                  },
                                }))
                              }
                            />
                          </label>
                        );
                        const cellIndicador = (
                          <label className="field">
                            <span>Indicador</span>
                            <input
                              className="input"
                              disabled={readOnly}
                              value={objective.indicator}
                              onChange={(event) =>
                                mutate((draft) => ({
                                  ...draft,
                                  direction: {
                                    ...draft.direction,
                                    objectives: draft.direction.objectives.map(
                                      (item): SstEcosystemObjective =>
                                        item.id === objective.id
                                          ? {
                                              ...item,
                                              indicator: event.target.value,
                                            }
                                          : item,
                                    ),
                                  },
                                }))
                              }
                            />
                          </label>
                        );
                        const cellMeta = (
                          <label className="field">
                            <span>Meta</span>
                            <input
                              className="input"
                              disabled={readOnly}
                              value={objective.target}
                              onChange={(event) =>
                                mutate((draft) => ({
                                  ...draft,
                                  direction: {
                                    ...draft.direction,
                                    objectives: draft.direction.objectives.map(
                                      (item): SstEcosystemObjective =>
                                        item.id === objective.id
                                          ? {
                                              ...item,
                                              target: event.target.value,
                                            }
                                          : item,
                                    ),
                                  },
                                }))
                              }
                            />
                          </label>
                        );
                        const cellResponsable = (
                          <label className="field">
                            <span>Responsable</span>
                            <input
                              className="input"
                              disabled={readOnly}
                              value={objective.responsible}
                              onChange={(event) =>
                                mutate((draft) => ({
                                  ...draft,
                                  direction: {
                                    ...draft.direction,
                                    objectives: draft.direction.objectives.map(
                                      (item): SstEcosystemObjective =>
                                        item.id === objective.id
                                          ? {
                                              ...item,
                                              responsible: event.target.value,
                                            }
                                          : item,
                                    ),
                                  },
                                }))
                              }
                            />
                          </label>
                        );
                        const cellFecha = (
                          <label className="field">
                            <span>Fecha</span>
                            <input
                              className="input"
                              type="date"
                              disabled={readOnly}
                              value={objective.due_date}
                              onChange={(event) =>
                                mutate((draft) => ({
                                  ...draft,
                                  direction: {
                                    ...draft.direction,
                                    objectives: draft.direction.objectives.map(
                                      (item): SstEcosystemObjective =>
                                        item.id === objective.id
                                          ? {
                                              ...item,
                                              due_date: event.target.value,
                                            }
                                          : item,
                                    ),
                                  },
                                }))
                              }
                            />
                          </label>
                        );
                        return matrix ? (
                          <tr key={objective.id}>
                            <td>{cellRegistro}</td>
                            <td>{cellObjetivo}</td>
                            <td>{cellIndicador}</td>
                            <td>{cellMeta}</td>
                            <td>{cellResponsable}</td>
                            <td>{cellFecha}</td>
                          </tr>
                        ) : (
                          <article key={objective.id} className="eco-edit-item">
                            {cellRegistro}
                            <div className="eco-form-grid">
                              {cellObjetivo}
                              {cellIndicador}
                              {cellMeta}
                              {cellResponsable}
                              {cellFecha}
                            </div>
                          </article>
                        );
                      },
                    )
                  }
                </RecordViews>
              )}
            </div>
          </section>

          <section
            className="panel panel--module eco-section"
            aria-labelledby="eco-raci-title"
          >
            <div className="panel-header">
              <div>
                <span className="module-chip">Paso 2 · RACI</span>
                <h2 id="eco-raci-title">Matriz de responsabilidades</h2>
                <p>
                  R ejecuta, A aprueba y A/R asume ambas funciones. C se consulta e I se informa.
                  El empleador conserva la responsabilidad legal del SG-SST.
                </p>
              </div>
              <div className="row-actions">
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() => setResponsibilitiesOpen(true)}
                  title="Ver responsabilidades según el perfil conforme al Capítulo 6 del Decreto 1072 de 2015"
                >
                  Responsabilidades por perfil (Cap. 6)
                </button>
              </div>
            </div>
            <div className="table-wrap" tabIndex={0}>
              <table className="data-table eco-raci-table">
                <thead>
                  <tr>
                    <th scope="col">Proceso</th>
                    {SST_ECOSYSTEM_RACI_ROLES.map((role) => (
                      <th key={role.key} scope="col">
                        {role.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {SST_ECOSYSTEM_RACI_ROWS.map((row) => {
                    const current =
                      currentDesign.raci[row.process] ?? row.assignments;
                    return (
                      <tr key={row.process}>
                        <th scope="row">{row.process}</th>
                        {SST_ECOSYSTEM_RACI_ROLES.map((role) => {
                          const value = current[role.key] ?? '-';
                          return (
                            <td key={role.key}>
                              <select
                                className="input input--compact eco-raci-select"
                                aria-label={`${row.process} · ${role.label}`}
                                disabled={readOnly}
                                value={value}
                                onChange={(event) =>
                                  mutate((draft) => ({
                                    ...draft,
                                    raci: {
                                      ...draft.raci,
                                      [row.process]: {
                                        ...(draft.raci[row.process] ?? {}),
                                        [role.key]: event.target.value,
                                      },
                                    },
                                  }))
                                }
                              >
                                <option value="R">R</option>
                                <option value="A">A</option>
                                <option value="A/R">A/R</option>
                                <option value="C">C</option>
                                <option value="I">I</option>
                                <option value="-">—</option>
                              </select>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {step === 'plan' && (
        <section
          className="panel panel--module eco-section"
          aria-labelledby="eco-step-plan"
        >
          <div className="panel-header">
            <div>
              <span className="module-chip">Paso 3 · Plan de trabajo</span>
              <h2 id="eco-step-plan">Plan de trabajo anual {year}</h2>
              <p>
                Convierte objetivos y brechas en actividades concretas con
                responsables, recursos y meses. Los estándares conectados se
                nutren de estas actividades.
              </p>
            </div>
            {!readOnly && (
              <div className="row-actions">
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() =>
                    mutate((draft) => ({
                      ...draft,
                      plan: [
                        ...draft.plan,
                        {
                          id: `plan-${Date.now()}`,
                          activity: '',
                          standards: [],
                          responsible:
                            draft.direction.responsible_name ||
                            draft.context.responsible_name ||
                            'Coordinación SST',
                          resource: '',
                          months: [],
                          status: 'planned',
                          progress: 0,
                        },
                      ],
                    }))
                  }
                >
                  + Nueva actividad
                </button>
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() =>
                    mutate((draft) => ({
                      ...draft,
                      plan:
                        draft.plan.length === 0 ||
                        draft.plan.every((item) => !item.activity.trim())
                          ? templatePlan(year)
                          : [
                              ...draft.plan,
                              ...templatePlan(year).filter(
                                (suggestion) =>
                                  !draft.plan.some(
                                    (item) =>
                                      item.activity === suggestion.activity,
                                  ),
                              ),
                            ],
                    }))
                  }
                >
                  Cargar plantilla sugerida
                </button>
              </div>
            )}
          </div>

          <ExecutionFollowUp key={year} year={year} kind="plan" design={currentDesign} readOnly={readOnly} dirty={dirty || saveState.isLoading} />
          {!readOnly && (
            <RiskPlanPicker
              training={false}
              year={year}
              design={currentDesign}
              mutate={mutate}
            />
          )}
          <div className="eco-plan-summary">
            <span className="badge badge--none">
              {planActive.length} actividad(es)
            </span>
            <span className="badge badge--self-compliant">
              {planExecuted} ejecutada(s)
            </span>
            {planCancelled > 0 && (
              <span className="badge badge--inactive">
                {planCancelled} cancelada(s)
              </span>
            )}
            <span className="table-secondary">
              Las actividades marcadas como ejecutadas suman al cumplimiento del
              plan.
            </span>
          </div>

          {searchParams.get('requisito') && context?.tenant_id && (
            <LegalPlanAction year={year} tenant={context.tenant_id} entry={searchParams.get('requisito')!}
              plan={currentDesign.plan} disabled={readOnly || saveState.isLoading || publishState.isLoading}
              add={(item) => mutate(draft => draft.plan.some(p => p.id === item.id) || draft.plan.length >= 5000
                ? draft : { ...draft, plan: [...draft.plan, item] })} />
          )}
          <RecordViews
            title={`Plan de trabajo ${year}`}
            grid="eco-edit-list"
            columns={[
              'Actividad y estado',
              'Actividad',
              'Estándares',
              'Responsable',
              'Meta / recurso',
              'Meses programados',
            ]}
          >
            {(matrix) =>
              currentDesign.plan.map((item, index) => {
                const locked = readOnly || item.status === 'cancelled';
                const cellActividadyestado = (
                  <div className="eco-edit-item__head">
                    <div>
                      <strong>Actividad {index + 1}</strong>
                      <PlanSourceTag source={item.source} />
                      {item.id.startsWith('legal-') && <Link to={'/app/sst?seccion=diseno&paso=plan&year='+year+'&requisito='+encodeURIComponent(item.id.slice(6))}>Consultar requisito legal</Link>}
                      {item.status === 'executed' && (
                        <ExecutionReview year={year} disabled={locked} value={item.execution_review}
                          change={(execution_review) => mutate(d => ({ ...d, plan: d.plan.map(x => x.id === item.id ? { ...x, execution_review } : x) }))} />
                      )}
                      {item.reevaluation && (
                        <PlanReevaluationStatus reevaluation={item.reevaluation} year={year} />
                      )}
                      <span id={'aviso-' + item.id}>{noticeItem === item.id && <strong className="badge badge--pending">Desde mis avisos</strong>}</span>
                      <BulletinSource id={item.id} />
                      {item.id.startsWith('plan-atel-') && (
                        <div>
                          <Link to={'/app/sst/eventos?eventoAtel=' + encodeURIComponent(item.id.slice('plan-atel-'.length))}>
                            Ver investigación AT/EL
                          </Link>
                        </div>
                      )}
                      {item.id.startsWith('plan-inspection-') && (
                        <div>
                          <Link to={'/app/sst?' + new URLSearchParams({
                            seccion: 'estandares', estandar: '7.1.1', tab: 'registro',
                            year: String(year), accionInspeccion: item.id.slice('plan-inspection-'.length),
                          })}>
                            Ver hallazgo de inspección
                          </Link>
                        </div>
                      )}
                      {item.standards.length > 0 && (
                        <span className="table-secondary">
                          {' '}
                          · {item.standards.join(', ')}
                        </span>
                      )}
                      <PlanEvidenceEditor
                        path={item.evidence_path}
                        name={item.evidence_name}
                        readOnly={locked}
                        onChange={({ path, name }) =>
                          mutate((draft) => ({
                            ...draft,
                            plan: draft.plan.map((row) =>
                              row.id === item.id
                                ? {
                                    ...row,
                                    evidence_path: path,
                                    evidence_name: name,
                                  }
                                : row,
                            ),
                          }))
                        }
                      />
                      <PlanRescheduleEditor
                        key={item.months.join('-')}
                        months={item.months}
                        reschedules={item.reschedules}
                        readOnly={locked}
                        onApply={(months, reason) =>
                          mutate((draft) => ({
                            ...draft,
                            plan: draft.plan.map((row) =>
                              row.id === item.id
                                ? {
                                    ...row,
                                    months,
                                    reschedules: [
                                      ...(row.reschedules ?? []),
                                      {
                                        at: new Date().toISOString(),
                                        previous: row.months,
                                        months,
                                        reason,
                                      },
                                    ],
                                  }
                                : row,
                            ),
                          }))
                        }
                      />
                      <PlanCancelControl
                        cancelled={item.status === 'cancelled'}
                        reason={item.cancel_reason}
                        cancelSource={item.cancel_source}
                        readOnly={readOnly}
                        onCancel={(reason) =>
                          mutate((draft) => ({
                            ...draft,
                            plan: draft.plan.map((row) =>
                              row.id === item.id
                                ? {
                                    ...row,
                                    status: 'cancelled',
                                    cancel_reason: reason,
                                    cancelled_at: new Date().toISOString(),
                                    cancel_source: 'user',
                                    execution_review: undefined,
                                    reevaluation: undefined,
                                  }
                                : row,
                            ),
                          }))
                        }
                        onReactivate={() =>
                          mutate((draft) => ({
                            ...draft,
                            plan: draft.plan.map((row) =>
                              row.id === item.id
                                ? {
                                    ...row,
                                    status: 'planned',
                                    progress: 0,
                                    cancel_reason: undefined,
                                    cancelled_at: undefined,
                                    cancel_source: undefined,
                                    execution_review: undefined,
                                    reevaluation: undefined,
                                  }
                                : row,
                            ),
                          }))
                        }
                      />
                    </div>
                    <div className="row-actions">
                      <label className="eco-inline-field">
                        <span>Estado</span>
                        <select
                          className="input input--compact"
                          disabled={locked}
                          aria-label={`Estado de la actividad ${index + 1}`}
                          value={item.status}
                          onChange={(event) => {
                            const status = event.target.value as
                              'planned' | 'executed';
                            mutate((draft) => ({
                              ...draft,
                              plan: draft.plan.map((planItem) =>
                                planItem.id === item.id
                                  ? {
                                      ...planItem,
                                      status,
                                      cancel_reason: undefined,
                                      cancelled_at: undefined,
                                      cancel_source: undefined,
                                      execution_review: undefined,
                                      reevaluation: undefined,
                                      progress:
                                        status === 'executed'
                                          ? 100
                                          : Math.min(planItem.progress, 99),
                                    }
                                  : planItem,
                              ),
                            }));
                          }}
                        >
                          <option value="planned">Programada</option>
                          <option value="executed">Ejecutada</option>
                          <option value="cancelled" disabled>
                            Cancelada
                          </option>
                        </select>
                      </label>
                      {!readOnly && (
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          aria-label={`Eliminar actividad ${index + 1}`}
                          onClick={() =>
                            mutate((draft) => ({
                              ...draft,
                              plan: draft.plan.filter(
                                (planItem) => planItem.id !== item.id,
                              ),
                            }))
                          }
                        >
                          Eliminar
                        </button>
                      )}
                    </div>
                  </div>
                );
                const cellActividad = (
                  <label className="field eco-field--wide">
                    <span>Actividad *</span>
                    <input
                      className="input"
                      disabled={locked}
                      value={item.activity}
                      placeholder="Ej.: Actualizar la matriz de peligros con participación"
                      onChange={(event) =>
                        mutate((draft) => ({
                          ...draft,
                          plan: draft.plan.map(
                            (planItem): SstEcosystemPlanItem =>
                              planItem.id === item.id
                                ? { ...planItem, activity: event.target.value }
                                : planItem,
                          ),
                        }))
                      }
                    />
                  </label>
                );
                const cellEstandares = (
                  <StandardsInput
                    value={item.standards}
                    label={`Estándares de la actividad ${index + 1}`}
                    disabled={locked}
                    onChange={(standards) =>
                      mutate((draft) => ({
                        ...draft,
                        plan: draft.plan.map(
                          (planItem): SstEcosystemPlanItem =>
                            planItem.id === item.id
                              ? { ...planItem, standards }
                              : planItem,
                        ),
                      }))
                    }
                  />
                );
                const cellResponsable = (
                  <><label className="field">
                    <span>Responsable</span>
                    <input
                      className="input"
                      disabled={locked}
                      value={item.responsible}
                      onChange={(event) =>
                        mutate((draft) => ({
                          ...draft,
                          plan: draft.plan.map(
                            (planItem): SstEcosystemPlanItem =>
                              planItem.id === item.id
                                ? {
                                    ...planItem,
                                    responsible: event.target.value,
                                  }
                                : planItem,
                          ),
                        }))
                      }
                    />
                  </label>
                  <DeadlineAccount disabled={locked} value={item.notify_user_id}
                    change={notify_user_id => mutate(d => ({...d, plan:d.plan.map(x => x.id === item.id ? {...x, notify_user_id} : x)}))} />
                  <label className="field">
                    <span>Alcance (sede)</span>
                    <select
                      className="input"
                      disabled={locked}
                      value={item.site_id ?? ''}
                      onChange={(event) =>
                        mutate((draft) => ({
                          ...draft,
                          plan: draft.plan.map(
                            (planItem): SstEcosystemPlanItem =>
                              planItem.id === item.id
                                ? {
                                    ...planItem,
                                    site_id: event.target.value || null,
                                  }
                                : planItem,
                          ),
                        }))
                      }
                    >
                      <option value="">Empresa (todas las sedes)</option>
                      {siteOptions.map((site) => (
                        <option key={site.id} value={site.id}>
                          {site.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  </>
                );
                const cellMetarecurso = (
                  <label className="field">
                    <span>Meta / recurso</span>
                    <input
                      className="input"
                      disabled={locked}
                      value={item.resource}
                      onChange={(event) =>
                        mutate((draft) => ({
                          ...draft,
                          plan: draft.plan.map(
                            (planItem): SstEcosystemPlanItem =>
                              planItem.id === item.id
                                ? { ...planItem, resource: event.target.value }
                                : planItem,
                          ),
                        }))
                      }
                    />
                  </label>
                );
                const cellMesesprogramados = (
                  <div className="eco-field--wide">
                    <MonthsPicker
                      label="Meses programados"
                      value={item.months}
                      disabled={locked}
                      onChange={(months) =>
                        mutate((draft) => ({
                          ...draft,
                          plan: draft.plan.map(
                            (planItem): SstEcosystemPlanItem =>
                              planItem.id === item.id
                                ? { ...planItem, months }
                                : planItem,
                          ),
                        }))
                      }
                    />
                  </div>
                );
                return matrix ? (
                  <tr
                    key={item.id}
                    className={
                      item.status === 'cancelled'
                        ? 'eco-status-cancelled'
                        : undefined
                    }
                  >
                    <td>{cellActividadyestado}</td>
                    <td>{cellActividad}</td>
                    <td>{cellEstandares}</td>
                    <td>{cellResponsable}</td>
                    <td>{cellMetarecurso}</td>
                    <td>{cellMesesprogramados}</td>
                  </tr>
                ) : (
                  <article
                    key={item.id}
                    className={
                      'eco-edit-item' +
                      (item.status === 'cancelled'
                        ? ' eco-status-cancelled'
                        : '')
                    }
                  >
                    {cellActividadyestado}
                    <div className="eco-form-grid">
                      {cellActividad}
                      {cellEstandares}
                      {cellResponsable}
                      {cellMetarecurso}
                      {cellMesesprogramados}
                    </div>
                  </article>
                );
              })
            }
          </RecordViews>
        </section>
      )}

      {step === 'capacitacion' && (
        <section
          className="panel panel--module eco-section"
          aria-labelledby="eco-step-training"
        >
          <div className="panel-header">
            <div>
              <span className="module-chip">Paso 4 · Capacitación</span>
              <h2 id="eco-step-training">Plan de capacitación {year}</h2>
              <p>
                Programa los temas según los peligros, exámenes, eventos y
                estándares. Cada tema queda conectado con los estándares que
                fortalece.
              </p>
            </div>
            {!readOnly && (
              <div className="row-actions">
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() =>
                    mutate((draft) => ({
                      ...draft,
                      training: [
                        ...draft.training,
                        {
                          id: `training-${Date.now()}`,
                          topic: '',
                          population: '',
                          standards: [],
                          facilitator: '',
                          months: [],
                          status: 'planned',
                        },
                      ],
                    }))
                  }
                >
                  + Nuevo tema
                </button>
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() =>
                    mutate((draft) => ({
                      ...draft,
                      training:
                        draft.training.length === 0 ||
                        draft.training.every((item) => !item.topic.trim())
                          ? templateTraining(year)
                          : [
                              ...draft.training,
                              ...templateTraining(year).filter(
                                (suggestion) =>
                                  !draft.training.some(
                                    (item) => item.topic === suggestion.topic,
                                  ),
                              ),
                            ],
                    }))
                  }
                >
                  Cargar plantilla sugerida
                </button>
              </div>
            )}
          </div>

          <ExecutionFollowUp key={year} year={year} kind="training" design={currentDesign} readOnly={readOnly} dirty={dirty || saveState.isLoading} />
          {!readOnly && (
            <RiskPlanPicker
              training={true}
              year={year}
              design={currentDesign}
              mutate={mutate}
            />
          )}
          <div className="eco-plan-summary">
            <span className="badge badge--none">
              {trainingActive.length} tema(s)
            </span>
            <span className="badge badge--self-compliant">
              {trainingExecuted} ejecutado(s)
            </span>
            {trainingCancelled > 0 && (
              <span className="badge badge--inactive">
                {trainingCancelled} cancelado(s)
              </span>
            )}
          </div>

          <RecordViews
            title={`Plan de capacitación ${year}`}
            grid="eco-edit-list"
            columns={[
              'Registro y estado',
              'Tema',
              'Población objetivo',
              'Estándares',
              'Facilitador',
              'Meses programados',
            ]}
          >
            {(matrix) =>
              currentDesign.training.map((item, index) => {
                const locked = readOnly || item.status === 'cancelled';
                const cellRegistroyestado = (
                  <div className="eco-edit-item__head">
                    <div>
                      <strong>Tema {index + 1}</strong>
                      <PlanSourceTag source={item.source} />
                      {item.status === 'executed' && (
                        <ExecutionReview year={year} disabled={locked} value={item.execution_review}
                          change={(execution_review) => mutate(d => ({ ...d, training: d.training.map(x => x.id === item.id ? { ...x, execution_review } : x) }))} />
                      )}
                      {item.reevaluation && (
                        <PlanReevaluationStatus reevaluation={item.reevaluation} year={year} />
                      )}
                      <span id={'aviso-' + item.id}>{noticeItem === item.id && <strong className="badge badge--pending">Desde mis avisos</strong>}</span>
                      <BulletinSource id={item.id} />
                      {item.id.startsWith('training-atel-') && (
                        <div>
                          <Link to={'/app/sst/eventos?eventoAtel=' + encodeURIComponent(item.id.slice('training-atel-'.length))}>
                            Ver investigación AT/EL
                          </Link>
                        </div>
                      )}
                      {item.standards.length > 0 && (
                        <span className="table-secondary">
                          {' '}
                          · {item.standards.join(', ')}
                        </span>
                      )}
                      <PlanEvidenceEditor
                        path={item.evidence_path}
                        name={item.evidence_name}
                        readOnly={locked}
                        onChange={({ path, name }) =>
                          mutate((draft) => ({
                            ...draft,
                            training: draft.training.map((row) =>
                              row.id === item.id
                                ? {
                                    ...row,
                                    evidence_path: path,
                                    evidence_name: name,
                                  }
                                : row,
                            ),
                          }))
                        }
                      />
                      <PlanRescheduleEditor
                        key={item.months.join('-')}
                        months={item.months}
                        reschedules={item.reschedules}
                        readOnly={locked}
                        onApply={(months, reason) =>
                          mutate((draft) => ({
                            ...draft,
                            training: draft.training.map((row) =>
                              row.id === item.id
                                ? {
                                    ...row,
                                    months,
                                    reschedules: [
                                      ...(row.reschedules ?? []),
                                      {
                                        at: new Date().toISOString(),
                                        previous: row.months,
                                        months,
                                        reason,
                                      },
                                    ],
                                  }
                                : row,
                            ),
                          }))
                        }
                      />
                      <PlanCancelControl
                        cancelled={item.status === 'cancelled'}
                        reason={item.cancel_reason}
                        cancelSource={item.cancel_source}
                        readOnly={readOnly}
                        onCancel={(reason) =>
                          mutate((draft) => ({
                            ...draft,
                            training: draft.training.map((row) =>
                              row.id === item.id
                                ? {
                                    ...row,
                                    status: 'cancelled',
                                    cancel_reason: reason,
                                    cancelled_at: new Date().toISOString(),
                                    cancel_source: 'user',
                                    execution_review: undefined,
                                    reevaluation: undefined,
                                  }
                                : row,
                            ),
                          }))
                        }
                        onReactivate={() =>
                          mutate((draft) => ({
                            ...draft,
                            training: draft.training.map((row) =>
                              row.id === item.id
                                ? {
                                    ...row,
                                    status: 'planned',
                                    cancel_reason: undefined,
                                    cancelled_at: undefined,
                                    cancel_source: undefined,
                                    execution_review: undefined,
                                    reevaluation: undefined,
                                  }
                                : row,
                            ),
                          }))
                        }
                      />
                    </div>
                    <div className="row-actions">
                      <label className="eco-inline-field">
                        <span>Estado</span>
                        <select
                          className="input input--compact"
                          disabled={locked}
                          aria-label={`Estado del tema ${index + 1}`}
                          value={item.status}
                          onChange={(event) => {
                            const status = event.target.value as
                              'planned' | 'executed';
                            mutate((draft) => ({
                              ...draft,
                              training: draft.training.map((trainingItem) =>
                                trainingItem.id === item.id
                                  ? {
                                      ...trainingItem,
                                      status,
                                      cancel_reason: undefined,
                                      cancelled_at: undefined,
                                      cancel_source: undefined,
                                      execution_review: undefined,
                                      reevaluation: undefined,
                                    }
                                  : trainingItem,
                              ),
                            }));
                          }}
                        >
                          <option value="planned">Programado</option>
                          <option value="executed">Ejecutado</option>
                          <option value="cancelled" disabled>
                            Cancelado
                          </option>
                        </select>
                      </label>
                      {!readOnly && (
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          aria-label={`Eliminar tema ${index + 1}`}
                          onClick={() =>
                            mutate((draft) => ({
                              ...draft,
                              training: draft.training.filter(
                                (trainingItem) => trainingItem.id !== item.id,
                              ),
                            }))
                          }
                        >
                          Eliminar
                        </button>
                      )}
                    </div>
                  </div>
                );
                const cellTema = (
                  <label className="field eco-field--wide">
                    <span>Tema *</span>
                    <input
                      className="input"
                      disabled={locked}
                      value={item.topic}
                      placeholder="Ej.: Uso y cuidado de EPP"
                      onChange={(event) =>
                        mutate((draft) => ({
                          ...draft,
                          training: draft.training.map(
                            (trainingItem): SstEcosystemTrainingItem =>
                              trainingItem.id === item.id
                                ? { ...trainingItem, topic: event.target.value }
                                : trainingItem,
                          ),
                        }))
                      }
                    />
                  </label>
                );
                const cellPoblacionobjetivo = (
                  <label className="field">
                    <span>Población objetivo</span>
                    <input
                      className="input"
                      disabled={locked}
                      value={item.population}
                      placeholder="Ej.: Todos, brigada, COPASST"
                      onChange={(event) =>
                        mutate((draft) => ({
                          ...draft,
                          training: draft.training.map(
                            (trainingItem): SstEcosystemTrainingItem =>
                              trainingItem.id === item.id
                                ? {
                                    ...trainingItem,
                                    population: event.target.value,
                                  }
                                : trainingItem,
                          ),
                        }))
                      }
                    />
                  </label>
                );
                const cellEstandares = (
                  <StandardsInput
                    value={item.standards}
                    label={`Estándares del tema ${index + 1}`}
                    disabled={locked}
                    onChange={(standards) =>
                      mutate((draft) => ({
                        ...draft,
                        training: draft.training.map(
                          (trainingItem): SstEcosystemTrainingItem =>
                            trainingItem.id === item.id
                              ? { ...trainingItem, standards }
                              : trainingItem,
                        ),
                      }))
                    }
                  />
                );
                const cellFacilitador = (
                  <><label className="field">
                    <span>Facilitador</span>
                    <input
                      className="input"
                      disabled={locked}
                      value={item.facilitator}
                      placeholder="Por asignar"
                      onChange={(event) =>
                        mutate((draft) => ({
                          ...draft,
                          training: draft.training.map(
                            (trainingItem): SstEcosystemTrainingItem =>
                              trainingItem.id === item.id
                                ? {
                                    ...trainingItem,
                                    facilitator: event.target.value,
                                  }
                                : trainingItem,
                          ),
                        }))
                      }
                    />
                  </label>
                  <DeadlineAccount disabled={locked} value={item.notify_user_id}
                    change={notify_user_id => mutate(d => ({...d, training:d.training.map(x => x.id === item.id ? {...x, notify_user_id} : x)}))} />
                  <label className="field">
                    <span>Alcance (sede)</span>
                    <select
                      className="input"
                      disabled={locked}
                      value={item.site_id ?? ''}
                      onChange={(event) =>
                        mutate((draft) => ({
                          ...draft,
                          training: draft.training.map(
                            (trainingItem): SstEcosystemTrainingItem =>
                              trainingItem.id === item.id
                                ? {
                                    ...trainingItem,
                                    site_id: event.target.value || null,
                                  }
                                : trainingItem,
                          ),
                        }))
                      }
                    >
                      <option value="">Empresa (todas las sedes)</option>
                      {siteOptions.map((site) => (
                        <option key={site.id} value={site.id}>
                          {site.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  </>
                );
                const cellMesesprogramados = (
                  <div className="eco-field--wide">
                    <MonthsPicker
                      label="Meses programados"
                      value={item.months}
                      disabled={locked}
                      onChange={(months) =>
                        mutate((draft) => ({
                          ...draft,
                          training: draft.training.map(
                            (trainingItem): SstEcosystemTrainingItem =>
                              trainingItem.id === item.id
                                ? { ...trainingItem, months }
                                : trainingItem,
                          ),
                        }))
                      }
                    />
                  </div>
                );
                return matrix ? (
                  <tr
                    key={item.id}
                    className={
                      item.status === 'cancelled'
                        ? 'eco-status-cancelled'
                        : undefined
                    }
                  >
                    <td>{cellRegistroyestado}</td>
                    <td>{cellTema}</td>
                    <td>{cellPoblacionobjetivo}</td>
                    <td>{cellEstandares}</td>
                    <td>{cellFacilitador}</td>
                    <td>{cellMesesprogramados}</td>
                  </tr>
                ) : (
                  <article
                    key={item.id}
                    className={
                      'eco-edit-item' +
                      (item.status === 'cancelled'
                        ? ' eco-status-cancelled'
                        : '')
                    }
                  >
                    {cellRegistroyestado}
                    <div className="eco-form-grid">
                      {cellTema}
                      {cellPoblacionobjetivo}
                      {cellEstandares}
                      {cellFacilitador}
                      {cellMesesprogramados}
                    </div>
                  </article>
                );
              })
            }
          </RecordViews>
        </section>
      )}

      {step === 'revision' && (
        <section
          className="panel panel--module eco-section"
          aria-labelledby="eco-step-review"
        >
          <div className="panel-header">
            <div>
              <span className="module-chip">Paso 5 · Publicación</span>
              <h2 id="eco-step-review">Revisar y publicar el ciclo {year}</h2>
              <p>
                Al publicar, el ciclo queda activo para seguimiento. Si aún
                faltan secciones obligatorias, el sistemaindicará exactamente
                qué completar.
              </p>
            </div>
          </div>

          <div className="eco-review-grid">
            <article className="eco-review-card">
              <div className="eco-review-card__head">
                <h3>Contexto y alcance</h3>
                <StepCheck complete={completion.contexto} label="Contexto" />
              </div>
              <p>
                {currentDesign.context.scope.trim() ||
                  'Aún no has definido el alcance.'}
              </p>
              <dl className="eco-dl">
                <div>
                  <dt>Trabajadores</dt>
                  <dd>{currentDesign.context.worker_count}</dd>
                </div>
                <div>
                  <dt>Riesgo</dt>
                  <dd>{currentDesign.context.risk_level}</dd>
                </div>
                <div>
                  <dt>Sedes</dt>
                  <dd>{currentDesign.context.sites.length}</dd>
                </div>
                <div>
                  <dt>Procesos</dt>
                  <dd>{currentDesign.context.processes.length}</dd>
                </div>
                <div>
                  <dt>Paquetes sectoriales</dt>
                  <dd>{currentDesign.sector_packages.length}</dd>
                </div>
              </dl>
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={() => setStep('contexto')}
              >
                Editar contexto
              </button>
            </article>

            <article className="eco-review-card">
              <div className="eco-review-card__head">
                <h3>Política y objetivos</h3>
                <StepCheck complete={completion.direccion} label="Dirección" />
              </div>
              <p>
                {currentDesign.direction.policy.trim().slice(0, 220) ||
                  'Aún no has registrado la política.'}
                {currentDesign.direction.policy.trim().length > 220 ? '…' : ''}
              </p>
              <dl className="eco-dl">
                <div>
                  <dt>Objetivos</dt>
                  <dd>{currentDesign.direction.objectives.length}</dd>
                </div>
                <div>
                  <dt>Presupuesto</dt>
                  <dd>
                    {new Intl.NumberFormat('es-CO', {
                      style: 'currency',
                      currency: 'COP',
                      maximumFractionDigits: 0,
                    }).format(currentDesign.direction.budget_cop)}
                  </dd>
                </div>
                <div>
                  <dt>Responsable</dt>
                  <dd>
                    {currentDesign.direction.responsible_name ||
                      currentDesign.context.responsible_name ||
                      'Sin asignar'}
                  </dd>
                </div>
                <div>
                  <dt>Procesos RACI</dt>
                  <dd>{Object.keys(currentDesign.raci).length}</dd>
                </div>
              </dl>
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={() => setStep('direccion')}
              >
                Editar dirección y RACI
              </button>
            </article>

            <article className="eco-review-card">
              <div className="eco-review-card__head">
                <h3>Plan de trabajo</h3>
                <StepCheck complete={completion.plan} label="Plan" />
              </div>
              <p>
                {planActive.length} actividad(es) · {planExecuted}{' '}
                ejecutada(s) ·{' '}
                {
                  planActive.filter((item) => item.months.length > 0).length
                }{' '}
                con cronograma
                {planCancelled > 0 ? ` · ${planCancelled} cancelada(s)` : ''}.
              </p>
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={() => setStep('plan')}
              >
                Editar plan
              </button>
            </article>

            <article className="eco-review-card">
              <div className="eco-review-card__head">
                <h3>Plan de capacitación</h3>
                <StepCheck
                  complete={completion.capacitacion}
                  label="Capacitación"
                />
              </div>
              <p>
                {trainingActive.length} tema(s) · {trainingExecuted}{' '}
                ejecutado(s) ·{' '}
                {
                  new Set(
                    trainingActive.flatMap((item) => item.standards),
                  ).size
                }{' '}
                estándar(es) conectados
                {trainingCancelled > 0
                  ? ` · ${trainingCancelled} cancelado(s)`
                  : ''}
                .
              </p>
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={() => setStep('capacitacion')}
              >
                Editar capacitación
              </button>
            </article>
          </div>

          <div className="eco-subsection">
            <div className="eco-subsection__head">
              <div>
                <h3>Documentos clave del SG-SST</h3>
                <p className="table-secondary">
                  Referencia de los documentos que el sistema mantiene vivos y
                  conectados a la operación.
                </p>
              </div>
            </div>
            <ul className="eco-documents">
              {SST_ECOSYSTEM_KEY_DOCUMENTS.map((doc) => (
                <li key={doc.name}>
                  <strong>{doc.name}</strong>
                  <span className="table-secondary">{doc.standards}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="eco-subsection">
            <div className="eco-subsection__head">
              <div>
                <h3>Flujos conectados del ecosistema</h3>
                <p className="table-secondary">
                  Cada registro guarda su origen y dispara la siguiente tarea.
                  Las acciones de todas las fuentes van a una sola matriz.
                </p>
              </div>
            </div>
            <RecordViews
              title="Conexiones del ciclo"
              grid="eco-flow-grid"
              columns={['Flujo', 'Origen', 'Conexión', 'Detalle']}
            >
              {(matrix) =>
                SST_ECOSYSTEM_CONNECTION_FLOWS.map((flow) => {
                  const cellFlujo = <strong>{flow.name}</strong>;
                  const cellOrigen = (
                    <span className="table-secondary">{flow.trigger}</span>
                  );
                  const cellConexion = (
                    <p className="eco-flow-chain">{flow.chainText}</p>
                  );
                  const cellDetalle = (
                    <p className="table-secondary">{flow.logic}</p>
                  );
                  return matrix ? (
                    <tr key={flow.id}>
                      <td>{cellFlujo}</td>
                      <td>{cellOrigen}</td>
                      <td>{cellConexion}</td>
                      <td>{cellDetalle}</td>
                    </tr>
                  ) : (
                    <article key={flow.id} className="eco-flow-card">
                      {cellFlujo}
                      {cellOrigen}
                      {cellConexion}
                      {cellDetalle}
                    </article>
                  );
                })
              }
            </RecordViews>
          </div>

          {!readOnly && (
            <div className="eco-publish-actions">
              <button
                type="button"
                className="button button--ghost"
                disabled={busy}
                onClick={() => {
                  void handleSave().then((ok) => {
                    if (ok) scrollToNotice();
                  });
                }}
              >
                {saveState.isLoading ? 'Guardando…' : 'Guardar borrador'}
              </button>
              <button
                type="button"
                className="button button--primary"
                disabled={busy}
                onClick={() => {
                  void handlePublish().then(scrollToNotice);
                }}
              >
                {publishState.isLoading ? 'Publicando…' : 'Publicar ciclo'}
              </button>
            </div>
          )}
        </section>
      )}

      <SstResponsibilitiesByRoleView
        open={responsibilitiesOpen}
        year={year}
        onClose={() => setResponsibilitiesOpen(false)}
      />
    </div>
  );
}
