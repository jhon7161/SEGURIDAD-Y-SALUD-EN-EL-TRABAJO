import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import { queryErrorMessage } from '../../../../lib/api';
import {
  useGetSstSelfAssessmentQuery,
  useSaveSstStandardRecordMutation,
  useUpdateSstSelfAssessmentItemMutation,
  type SstSelfAssessmentCycle,
  type SstSelfAssessmentItem,
  type SstSelfAssessmentItemStatus,
} from '../../../api/tenantApi';
import { EvaluationToPlanDialog } from '../EvaluationToPlanDialog';
import { InitialEvaluationTwoYearPanel } from './InitialEvaluationTwoYearPanel';
import { SelfAssessmentOfficialForm } from '../SelfAssessmentOfficialForm';
import { SstPlanningChain } from '../SstPlanningChain';
import type { StandardComponentProps } from '../standardComponentTypes';
import { useStandardRecordForm } from '../useStandardRecordForm';
import { useReportStandardDirty } from '../StandardDirtyContext';
import {
  buildAnnualPlanPayload,
  type AnnualPlanActivity,
} from '../annualPlan';
import { mergePlanActivities, PLANNING_CODES } from '../planning';
import { useSstPlanningContext } from '../useSstPlanningContext';

const PLANNING_STEP_CODES = new Set<string>(PLANNING_CODES);

const CYCLE_ORDER: SstSelfAssessmentCycle[] = [
  'planear',
  'hacer',
  'verificar',
  'actuar',
];

const CYCLE_META: Record<
  SstSelfAssessmentCycle,
  { label: string; description: string }
> = {
  planear: {
    label: 'I. Planear',
    description: 'Recursos, capacitación, política, objetivos y planificación.',
  },
  hacer: {
    label: 'II. Hacer',
    description: 'Salud, peligros, controles, emergencias y ejecución.',
  },
  verificar: {
    label: 'III. Verificar',
    description: 'Indicadores, auditoría y revisión de resultados.',
  },
  actuar: {
    label: 'IV. Actuar',
    description: 'Acciones preventivas, correctivas y mejora continua.',
  },
};

const STATUS_OPTIONS: Array<{
  value: Exclude<SstSelfAssessmentItemStatus, 'pending'>;
  label: string;
  tone: string;
}> = [
  { value: 'compliant', label: 'Cumple', tone: 'ok' },
  { value: 'partial', label: 'Parcial', tone: 'warn' },
  { value: 'non_compliant', label: 'No cumple', tone: 'danger' },
  { value: 'not_applicable', label: 'No aplica', tone: 'na' },
];

const STATUS_LABELS: Record<SstSelfAssessmentItemStatus, string> = {
  pending: 'Pendiente',
  compliant: 'Cumple',
  partial: 'Parcial',
  non_compliant: 'No cumple',
  not_applicable: 'No aplica',
};

const STATUS_CLASSES: Record<SstSelfAssessmentItemStatus, string> = {
  pending: 'badge--self-pending',
  compliant: 'badge--self-compliant',
  partial: 'badge--self-partial',
  non_compliant: 'badge--self-non-compliant',
  not_applicable: 'badge--self-na',
};

const EVALUATOR_ROLES = [
  { value: 'sst', label: 'Responsable SST' },
  { value: 'gerencia', label: 'Gerencia' },
  { value: 'arl', label: 'ARL' },
  { value: 'consultor', label: 'Consultor externo' },
];

interface EvaluationMeta {
  evaluator_role: string;
  evaluator_name: string;
  evaluation_date: string;
  notes: string;
}

function todayLocal(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function readMeta(payload: Record<string, unknown>): EvaluationMeta {
  const stored =
    payload.initial_evaluation &&
    typeof payload.initial_evaluation === 'object'
      ? (payload.initial_evaluation as Record<string, unknown>)
      : {};
  return {
    evaluator_role:
      typeof stored.evaluator_role === 'string'
        ? stored.evaluator_role
        : 'sst',
    evaluator_name:
      typeof stored.evaluator_name === 'string' ? stored.evaluator_name : '',
    evaluation_date:
      typeof stored.evaluation_date === 'string' && stored.evaluation_date
        ? stored.evaluation_date
        : todayLocal(),
    notes: typeof stored.notes === 'string' ? stored.notes : '',
  };
}

function roleLabel(value: string): string {
  return (
    EVALUATOR_ROLES.find((role) => role.value === value)?.label ??
    'Responsable SST'
  );
}

function ratingLabel(value: string | null | undefined): string {
  if (value === 'critico') return 'Crítico';
  if (value === 'moderadamente_aceptable') return 'Moderadamente aceptable';
  if (value === 'aceptable') return 'Aceptable';
  return 'Sin calificar';
}

function InitialEvaluationItem({
  item,
  canEdit,
  saving,
  onStatus,
  onNotes,
}: {
  item: SstSelfAssessmentItem;
  canEdit: boolean;
  saving: boolean;
  onStatus: (
    item: SstSelfAssessmentItem,
    status: Exclude<SstSelfAssessmentItemStatus, 'pending'>,
  ) => void;
  onNotes: (item: SstSelfAssessmentItem, notes: string) => void;
}) {
  const notesKey = `${item.id}-${item.notes ?? ''}`;
  return (
    <article
      className={`initial-evaluation__item initial-evaluation__item--${item.status}`}
    >
      <header>
        <div className="initial-evaluation__item-title">
          <span className="badge badge--sst">{item.code}</span>
          <div>
            <strong>{item.title}</strong>
            <p className="table-secondary">
              {item.group_name} · peso {item.weight}%
              {item.source === 'auto' ? ' · evidencia automática' : ''}
            </p>
          </div>
        </div>
        <span className={`badge ${STATUS_CLASSES[item.status]}`}>
          {saving ? 'Guardando…' : STATUS_LABELS[item.status]}
        </span>
      </header>
      <p className="table-secondary">
        {item.verification_criteria || item.description}
      </p>
      {item.auto_detail?.summary && (
        <p className="table-secondary">
          <strong>Evidencia del sistema:</strong> {item.auto_detail.summary}
        </p>
      )}
      <div
        className="initial-evaluation__status"
        role="group"
        aria-label={`Resultado de ${item.code}`}
      >
        {STATUS_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            className={`button button--small ${
              item.status === option.value
                ? `button--status-${option.tone}`
                : 'button--ghost'
            }`}
            aria-pressed={item.status === option.value}
            disabled={!canEdit || saving}
            onClick={() => onStatus(item, option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
      <div className="initial-evaluation__item-footer">
        <label className="field">
          <span>Observaciones o evidencia</span>
          <textarea
            key={notesKey}
            className="input"
            rows={2}
            defaultValue={item.notes ?? ''}
            disabled={!canEdit || saving}
            onBlur={(event) => {
              const next = event.target.value.trim();
              if (next !== (item.notes ?? '')) onNotes(item, next);
            }}
            placeholder="Describe la evidencia revisada o la brecha encontrada."
          />
        </label>
        {item.action_path && !PLANNING_STEP_CODES.has(item.code) && (
          <Link
            to={item.action_path}
            className="button button--ghost button--small"
          >
            {item.action_label ?? `Abrir ${item.code}`}
          </Link>
        )}
      </div>
    </article>
  );
}

export function Standard231({
  workspace,
  canManage,
  onChanged,
}: StandardComponentProps) {
  const form = useStandardRecordForm(workspace, onChanged);
  const planning = useSstPlanningContext(workspace.year);
  const { currentData: data, isLoading, isError, error } = useGetSstSelfAssessmentQuery({
    year: workspace.year,
  });
  const [updateItem] = useUpdateSstSelfAssessmentItemMutation();
  const [savePlan] = useSaveSstStandardRecordMutation();
  const [planDialogOpen, setPlanDialogOpen] = useState(false);
  const [planDialogKey, setPlanDialogKey] = useState(0);
  const [planNotice, setPlanNotice] = useState<string | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);
  const [savingPlan, setSavingPlan] = useState(false);
  const [items, setItems] = useState<SstSelfAssessmentItem[]>([]);
  const [activeCycle, setActiveCycle] =
    useState<SstSelfAssessmentCycle>('planear');
  const [statusFilter, setStatusFilter] = useState<
    'all' | SstSelfAssessmentItemStatus
  >('all');
  const [search, setSearch] = useState('');
  const [savingItemId, setSavingItemId] = useState<string | null>(null);
  const [savingMeta, setSavingMeta] = useState(false);
  const [metaDirty, setMetaDirty] = useState(false);
  useReportStandardDirty('meta:2.3.1', metaDirty);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [officialOpen, setOfficialOpen] = useState(false);
  const canEdit = canManage && workspace.can_edit;
  const meta = useMemo(() => readMeta(form.payload), [form.payload]);
  const gaps = planning.gaps;
  const planActivities = planning.plan.activities;
  const coveredGapIds = useMemo(
    () =>
      new Set(
        planActivities
          .map((activity) => activity.source_item_id)
          .filter(Boolean),
      ),
    [planActivities],
  );
  const planCanEdit = Boolean(canManage && planning.planWorkspace?.can_edit);

  useEffect(() => {
    setItems(data?.items ?? []);
  }, [data?.items]);

  const cycleStats = useMemo(
    () =>
      CYCLE_ORDER.map((cycle) => {
        const cycleItems = items.filter((item) => item.cycle === cycle);
        return {
          cycle,
          total: cycleItems.length,
          evaluated: cycleItems.filter((item) => item.status !== 'pending')
            .length,
        };
      }),
    [items],
  );

  const filteredItems = useMemo(() => {
    const term = search.trim().toLowerCase();
    return items.filter((item) => {
      if (item.cycle !== activeCycle) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!term) return true;
      return (
        item.code.toLowerCase().includes(term) ||
        item.title.toLowerCase().includes(term) ||
        item.group_name.toLowerCase().includes(term)
      );
    });
  }, [activeCycle, items, search, statusFilter]);

  const summary = data?.summary;
  const evaluated = summary?.evaluated ?? items.filter(
    (item) => item.status !== 'pending',
  ).length;
  const total = summary?.total ?? items.length;
  const progress = total > 0 ? Math.round((evaluated / total) * 100) : 0;

  function updateMeta(patch: Partial<EvaluationMeta>) {
    const next = { ...meta, ...patch };
    form.setField('initial_evaluation', next);
    setMetaDirty(true);
    setNotice(null);
  }

  async function saveMeta(complete: boolean) {
    setErrorMessage(null);
    setNotice(null);
    if (!meta.evaluator_name.trim()) {
      setErrorMessage('Registra el nombre de la persona que realiza la evaluación.');
      return;
    }
    const remaining = items.filter(item => item.code !== '2.3.1');
    const pending = remaining.filter(item => item.status === 'pending');
    if (complete && (!meta.evaluation_date.startsWith(workspace.year + '-') || meta.evaluation_date > todayLocal())) {
      setErrorMessage('Registra una fecha de esta vigencia que no sea futura.');
      return;
    }
    if (complete && (!remaining.length || pending.length || isError)) {
      setErrorMessage(
        pending.length ? `Quedan ${pending.length} estándares por evaluar. Revisa ${pending.slice(0, 5).map(item => item.code).join(', ')}.` : 'Carga los estándares aplicables para completar la evaluación.',
      );
      return;
    }
    setSavingMeta(true);
    try {
      await form.saveRecord({
        payload: {
          ...form.payload,
          initial_evaluation: {
            ...meta,
            completed_at: complete ? new Date().toISOString() : null,
          },
        },
        status: complete ? 'complete' : 'in_progress',
        summary: complete
          ? `Evaluación inicial ${workspace.year} completa · ${roleLabel(meta.evaluator_role)}.`
          : `Evaluación inicial ${workspace.year} en curso · ${evaluated}/${total} estándares evaluados.`,
      });
      setMetaDirty(false);
      setNotice(
        complete
          ? 'Evaluación inicial marcada como completa.'
          : 'Datos de la evaluación inicial guardados.',
      );
      onChanged();
    } catch {
      // El hook conserva el mensaje del API.
    } finally {
      setSavingMeta(false);
    }
  }

  async function handleStatus(
    item: SstSelfAssessmentItem,
    status: Exclude<SstSelfAssessmentItemStatus, 'pending'>,
  ) {
    setErrorMessage(null);
    const previous = items;
    setItems((current) =>
      current.map((entry) =>
        entry.id === item.id ? { ...entry, status } : entry,
      ),
    );
    setSavingItemId(item.id);
    try {
      await updateItem({
        id: item.id,
        body: { status, notes: item.notes },
      }).unwrap();
    } catch (updateError) {
      setItems(previous);
      setErrorMessage(
        queryErrorMessage(
          updateError,
          'No se pudo guardar el resultado de la evaluación.',
        ),
      );
    } finally {
      setSavingItemId(null);
    }
  }

  async function handleNotes(item: SstSelfAssessmentItem, notes: string) {
    setErrorMessage(null);
    setItems((current) =>
      current.map((entry) =>
        entry.id === item.id ? { ...entry, notes } : entry,
      ),
    );
    setSavingItemId(item.id);
    try {
      await updateItem({
        id: item.id,
        body: { status: item.status, notes: notes || null },
      }).unwrap();
      setNotice('Observación guardada y trazada en la evaluación.');
    } catch (updateError) {
      setErrorMessage(
        queryErrorMessage(
          updateError,
          'No se pudo guardar la observación de la evaluación.',
        ),
      );
    } finally {
      setSavingItemId(null);
    }
  }

  async function handleGeneratePlan(
    generated: AnnualPlanActivity[],
  ): Promise<string | null> {
    setPlanError(null);
    setPlanNotice(null);
    if (!planning.planWorkspace) {
      return 'No se pudo cargar el Plan Anual de Trabajo.';
    }
    if (!planCanEdit) {
      return 'El Plan Anual de Trabajo está en solo lectura o no tienes permiso para editarlo.';
    }
    setSavingPlan(true);
    try {
      const existing = planning.plan.activities;
      const nextActivities = mergePlanActivities(existing, generated);
      const nextMeta = {
        ...planning.plan.meta,
        year: planning.plan.meta.year || workspace.year,
        responsible:
          planning.plan.meta.responsible || meta.evaluator_name || 'Responsable SST',
      };
      const payload = buildAnnualPlanPayload(
        planning.planWorkspace.record?.payload ?? {},
        nextMeta,
        nextActivities,
      );
      await savePlan({
        code: '2.4.1',
        year: workspace.year,
        body: {
          payload,
          status: 'in_progress',
          summary: `Plan anual actualizado con ${generated.length} actividad(es) desde la evaluación inicial 2.3.1.`,
        },
      }).unwrap();
      setPlanNotice(
        `Se agregaron ${generated.length} actividad(es) al Plan Anual de Trabajo desde la evaluación inicial.`,
      );
      onChanged();
      return null;
    } catch (planSaveError) {
      const message = queryErrorMessage(
        planSaveError,
        'No se pudo actualizar el Plan Anual de Trabajo.',
      );
      setPlanError(message);
      return message;
    } finally {
      setSavingPlan(false);
    }
  }

  return (
    <>
      <section
        className="form-section standard-panel initial-evaluation"
        aria-labelledby="initial-evaluation-title"
      >
        <div className="form-section-heading">
          <span className="module-chip">SST · Planear</span>
          <h3 id="initial-evaluation-title">Evaluación inicial del SG-SST</h3>
          <p>
            Evaluación guiada por los cuatro ciclos PHVA, con el mismo enfoque
            del formato oficial del Ministerio. Puede realizarla el responsable
            SST, la gerencia, la ARL o un consultor externo. Cada resultado y
            observación queda trazado en la autoevaluación y alimenta el Plan
            Anual de Trabajo.
          </p>
        </div>

        <SstPlanningChain
          steps={planning.steps}
          warning={planning.warning}
          loading={planning.isLoading}
          compact
        />

        <details className="policy-legal-checklist">
          <summary>Contenido mínimo de la evaluación inicial (art. 2.2.4.6.16)</summary>
          <ul className="standard-doc-checklist">
            <li>Normatividad vigente en riesgos laborales y estándares mínimos aplicables.</li>
            <li>Identificación de peligros, evaluación y valoración de riesgos.</li>
            <li>Amenazas y evaluación de las medidas implementadas para controlarlas.</li>
            <li>Efectividad de las medidas de control, incluidos los reportes de los trabajadores.</li>
            <li>Cumplimiento del programa anual de capacitación, inducción y reinducción.</li>
            <li>Evaluación de los puestos de trabajo y de los programas de vigilancia epidemiológica.</li>
            <li>Descripción sociodemográfica y caracterización de las condiciones de salud.</li>
            <li>Registro y seguimiento de los indicadores del año inmediatamente anterior.</li>
            <li>
              Línea base con el análisis de accidentalidad y enfermedad laboral
              de los dos últimos años.
            </li>
          </ul>
        </details>

        <InitialEvaluationTwoYearPanel year={workspace.year} />

        {notice && (
          <Alert tone="success" onClose={() => setNotice(null)}>
            {notice}
          </Alert>
        )}
        {errorMessage && (
          <Alert tone="error" onClose={() => setErrorMessage(null)}>
            {errorMessage}
          </Alert>
        )}
        {form.error && (
          <Alert tone="error" onClose={() => form.setError(null)}>
            {form.error}
          </Alert>
        )}
        {isError && (
          <Alert tone="error">
            {queryErrorMessage(
              error,
              'No se pudo cargar la evaluación inicial del SG-SST.',
            )}
          </Alert>
        )}
        {!canEdit && (
          <Alert tone="info">
            La autoevaluación está finalizada o no tienes el permiso sst.manage:
            la evaluación quedó en solo lectura.
          </Alert>
        )}

        <div className="initial-evaluation__meta">
          <div className="form-grid form-grid--three">
            <label className="field">
              <span>Rol de quien evalúa</span>
              <select
                className="input"
                value={meta.evaluator_role}
                disabled={!canEdit || savingMeta}
                onChange={(event) =>
                  updateMeta({ evaluator_role: event.target.value })
                }
              >
                {EVALUATOR_ROLES.map((role) => (
                  <option key={role.value} value={role.value}>
                    {role.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Nombre del evaluador</span>
              <input
                className="input"
                type="text"
                value={meta.evaluator_name}
                disabled={!canEdit || savingMeta}
                onChange={(event) =>
                  updateMeta({ evaluator_name: event.target.value })
                }
                placeholder="Ej.: Diana Rojas"
              />
            </label>
            <label className="field">
              <span>Fecha de evaluación</span>
              <input
                className="input"
                type="date"
                value={meta.evaluation_date}
                disabled={!canEdit || savingMeta}
                onChange={(event) =>
                  updateMeta({ evaluation_date: event.target.value })
                }
              />
            </label>
            <label className="field initial-evaluation__notes">
              <span>Alcance y observaciones generales</span>
              <textarea
                className="input"
                rows={2}
                value={meta.notes}
                disabled={!canEdit || savingMeta}
                onChange={(event) => updateMeta({ notes: event.target.value })}
                placeholder="Sedes, procesos o criterios revisados durante la evaluación."
              />
            </label>
          </div>
          <div className="row-actions">
            <button
              type="button"
              className="button button--ghost"
              disabled={!canEdit || savingMeta || !metaDirty}
              data-standard-save="primary"
              onClick={() => void saveMeta(false)}
            >
              {savingMeta ? 'Guardando…' : 'Guardar datos'}
            </button>
            <button
              type="button"
              className="button button--primary"
              disabled={!canEdit || savingMeta || isLoading}
              data-standard-save="complete"
              onClick={() => void saveMeta(true)}
            >
              Marcar evaluación completa
            </button>
            <button
              type="button"
              className="button button--ghost"
              disabled={!data}
              onClick={() => setOfficialOpen(true)}
            >
              Ver formato oficial 0312
            </button>
          </div>
        </div>

        <div className="initial-evaluation__summary">
          <div>
            <span className="stat-label">Estándares evaluados</span>
            <strong>
              {evaluated}/{total}
            </strong>
          </div>
          <div>
            <span className="stat-label">Avance</span>
            <strong>{progress}%</strong>
          </div>
          <div>
            <span className="stat-label">Cumplimiento</span>
            <strong>
              {summary ? `${summary.compliance_pct.toFixed(2)}%` : '—'}
            </strong>
          </div>
          <div>
            <span className="stat-label">Calificación</span>
            <strong>{ratingLabel(summary?.rating)}</strong>
          </div>
          <div>
            <span className="stat-label">Pendientes</span>
            <strong>{summary?.pending ?? 0}</strong>
          </div>
        </div>
        <div
          className="initial-evaluation__progress"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          aria-label="Avance de la evaluación inicial"
        >
          <span style={{ width: `${progress}%` }} />
        </div>

        <section
          className="initial-evaluation__plan-bridge"
          aria-labelledby="initial-evaluation-plan-title"
        >
          <div className="initial-evaluation__plan-bridge-head">
            <div>
              <span className="eyebrow">Línea base para el plan</span>
              <h4 id="initial-evaluation-plan-title">
                De la evaluación inicial al Plan Anual de Trabajo
              </h4>
              <p>
                El artículo 2.2.4.6.16 exige identificar prioridades para
                establecer o actualizar el plan anual. Convierte las brechas
                parciales o no conformes en actividades del plan 2.4.1.
              </p>
            </div>
            <div className="row-actions">
              <button
                type="button"
                className="button button--primary button--small"
                disabled={
                  savingPlan ||
                  !planCanEdit ||
                  gaps.length === 0 ||
                  planning.objectives.length === 0
                }
                onClick={() => {
                  setPlanDialogKey((current) => current + 1);
                  setPlanDialogOpen(true);
                }}
              >
                {savingPlan ? 'Actualizando plan…' : 'Convertir brechas en plan'}
              </button>
            </div>
          </div>

          <div className="initial-evaluation__plan-metrics">
            <div>
              <span className="stat-label">Brechas priorizadas</span>
              <strong>{gaps.length}</strong>
              <span className="table-secondary">
                parciales o no conformes
              </span>
            </div>
            <div>
              <span className="stat-label">Ya en el plan</span>
              <strong>{coveredGapIds.size}</strong>
              <span className="table-secondary">
                actividades vinculadas
              </span>
            </div>
            <div>
              <span className="stat-label">Pendientes de convertir</span>
              <strong>{Math.max(gaps.length - coveredGapIds.size, 0)}</strong>
              <span className="table-secondary">brechas sin actividad</span>
            </div>
            <div>
              <span className="stat-label">Objetivos disponibles</span>
              <strong>{planning.objectives.length}</strong>
              <span className="table-secondary">en el estándar 2.2.1</span>
            </div>
          </div>

          {planning.objectives.length === 0 && (
            <Alert tone="warning">
              Primero define los objetivos del SG-SST. El plan debe responder a
              los objetivos de la política.
            </Alert>
          )}
          {!planCanEdit && (
            <Alert tone="info">
              El Plan Anual de Trabajo está en solo lectura o no tienes permiso
              para editarlo. Puedes revisar la evaluación, pero la generación de
              actividades está deshabilitada.
            </Alert>
          )}
          {planNotice && (
            <Alert tone="success" onClose={() => setPlanNotice(null)}>
              {planNotice}
            </Alert>
          )}
          {planError && (
            <Alert tone="error" onClose={() => setPlanError(null)}>
              {planError}
            </Alert>
          )}
        </section>

        <div
          className="tab-row initial-evaluation__cycles"
          role="tablist"
          aria-label="Ciclos PHVA de la evaluación inicial"
        >
          {cycleStats.map(({ cycle, total: cycleTotal, evaluated: cycleDone }) => (
            <button
              key={cycle}
              type="button"
              role="tab"
              aria-selected={activeCycle === cycle}
              className={`tab${activeCycle === cycle ? ' tab--active' : ''}`}
              onClick={() => setActiveCycle(cycle)}
            >
              {CYCLE_META[cycle].label}
              <span className="tab-count">
                {cycleDone}/{cycleTotal}
              </span>
            </button>
          ))}
        </div>
        <p className="table-secondary initial-evaluation__cycle-detail">
          {CYCLE_META[activeCycle].description}
        </p>

        <div className="initial-evaluation__filters">
          <label className="field">
            <span>Buscar estándar</span>
            <input
              className="input"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Código, título o grupo"
            />
          </label>
          <label className="field">
            <span>Filtrar por resultado</span>
            <select
              className="input"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(
                  event.target.value as 'all' | SstSelfAssessmentItemStatus,
                )
              }
            >
              <option value="all">Todos</option>
              <option value="pending">Pendientes</option>
              <option value="compliant">Cumple</option>
              <option value="partial">Parcial</option>
              <option value="non_compliant">No cumple</option>
              <option value="not_applicable">No aplica</option>
            </select>
          </label>
        </div>

        {isLoading && (
          <p className="table-secondary">Cargando estándares de la evaluación…</p>
        )}
        {!isLoading && filteredItems.length === 0 && (
          <Alert tone="info">
            No hay estándares que coincidan con el ciclo y el filtro
            seleccionados.
          </Alert>
        )}
        <div className="initial-evaluation__items">
          {filteredItems.map((item) => (
            <InitialEvaluationItem
              key={item.id}
              item={item}
              canEdit={canEdit}
              saving={savingItemId === item.id}
              onStatus={(entry, status) => void handleStatus(entry, status)}
              onNotes={(entry, notes) => void handleNotes(entry, notes)}
            />
          ))}
        </div>

        <p className="table-secondary">
          La evaluación se guarda automáticamente al seleccionar cada resultado.
          Usa <strong>Guardar datos</strong> para conservar el rol, el nombre y
          las observaciones generales del evaluador.
        </p>
      </section>

      <EvaluationToPlanDialog
        key={planDialogKey}
        open={planDialogOpen}
        year={workspace.year}
        gaps={gaps}
        objectives={planning.objectives}
        existingActivities={planning.plan.activities}
        defaultResponsible={meta.evaluator_name || 'Responsable SST'}
        onClose={() => setPlanDialogOpen(false)}
        onConfirm={handleGeneratePlan}
      />

      {data && (
        <SelfAssessmentOfficialForm
          open={officialOpen}
          onClose={() => setOfficialOpen(false)}
          data={data}
        />
      )}
    </>
  );
}
