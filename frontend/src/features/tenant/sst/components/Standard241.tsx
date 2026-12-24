import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert } from '../../../../components/Alert';
import { confirmAction } from '../../../../lib/confirm';
import { queryErrorMessage } from '../../../../lib/api';
import { formatDateOnly, formatDateTime } from '../../../../lib/format';
import { OpenFileButton } from '../../OpenFileButton';
import type { StandardComponentProps } from '../standardComponentTypes';
import { StandardRecordMeta } from '../StandardRecordMeta';
import { StandardSupportPanels } from '../StandardSupportPanels';
import { useStandardEvidenceUpload } from '../useStandardEvidenceUpload';
import { useStandardRecordForm } from '../useStandardRecordForm';
import { useReportStandardDirty } from '../StandardDirtyContext';
import {
  ANNUAL_PLAN_FOLLOW_UP_META,
  ANNUAL_PLAN_MONTHS,
  ANNUAL_PLAN_MONTH_STATE_META,
  ANNUAL_PLAN_STATUS_CLASS,
  ANNUAL_PLAN_STATUS_OPTIONS,
  activityMonthLabel,
  annualPlanStats,
  buildAnnualPlanPayload,
  downloadAnnualPlanCsv,
  loadAnnualPlan,
  monthSummary,
  suggestedAnnualPlan,
  totalPlanBudget,
  validateCompletePlan,
  type AnnualPlanActivity,
  type AnnualPlanMeta,
} from '../annualPlan';
import { AnnualPlanActivityView } from '../AnnualPlanActivityView';
import { EvaluationToPlanDialog } from '../EvaluationToPlanDialog';
import { SstPlanningChain } from '../SstPlanningChain';
import { mergePlanActivities } from '../planning';
import { useSstPlanningContext } from '../useSstPlanningContext';

const CURRENCY = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

function activitySearchText(activity: AnnualPlanActivity): string {
  return [
    activity.activity,
    activity.objective,
    activity.process,
    activity.responsible,
    activity.evidence,
  ]
    .join(' ')
    .toLowerCase();
}

export function Standard241({
  workspace,
  canManage,
  onChanged,
}: StandardComponentProps) {
  const form = useStandardRecordForm(workspace, onChanged);
  const planning = useSstPlanningContext(workspace.year);
  const { uploadPdf } = useStandardEvidenceUpload();
  const canEdit = canManage && workspace.can_edit;
  const lastLoaded = useRef<string | null>(null);
  const [meta, setMeta] = useState<AnnualPlanMeta>(
    () => loadAnnualPlan(form.payload, workspace.year).meta,
  );
  const [activities, setActivities] = useState<AnnualPlanActivity[]>(
    () => loadAnnualPlan(form.payload, workspace.year).activities,
  );
  const [dirty, setDirty] = useState(false);
  useReportStandardDirty('plan:2.4.1', dirty);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<AnnualPlanActivity | null>(null);
  const [editorKey, setEditorKey] = useState(0);
  const [search, setSearch] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [followUpFilter, setFollowUpFilter] = useState('');
  const [savingPlan, setSavingPlan] = useState(false);
  const [gapDialogOpen, setGapDialogOpen] = useState(false);
  const [gapDialogKey, setGapDialogKey] = useState(0);

  // El registro que devuelve el API es la fuente de verdad. Solo se recarga
  // cuando llega una versión nueva del servidor; las ediciones locales se
  // conservan mientras el usuario está trabajando.
  // oxlint-disable-next-line react/set-state-in-effect
  useEffect(() => {
    const key = workspace.record?.updated_at ?? 'new';
    if (lastLoaded.current === key) return;
    lastLoaded.current = key;
    const loaded = loadAnnualPlan(
      workspace.record?.payload ?? {},
      workspace.year,
    );
    setMeta(loaded.meta);
    setActivities(loaded.activities);
    setDirty(false);
  }, [workspace.record?.payload, workspace.record?.updated_at, workspace.year]);

  const stats = useMemo(() => annualPlanStats(activities), [activities]);
  const months = useMemo(() => monthSummary(activities), [activities]);
  const filteredActivities = useMemo(() => {
    const term = search.trim().toLowerCase();
    return activities.filter((activity) => {
      if (monthFilter && !activity.months[monthFilter]) return false;
      if (statusFilter && activity.status !== statusFilter) return false;
      if (followUpFilter && activity.follow_up !== followUpFilter) return false;
      if (!term) return true;
      return activitySearchText(activity).includes(term);
    });
  }, [activities, followUpFilter, monthFilter, search, statusFilter]);

  const suggested = useMemo(
    () => suggestedAnnualPlan(meta.year || workspace.year, planning.objectives),
    [meta.year, planning.objectives, workspace.year],
  );

  function updateMeta<K extends keyof AnnualPlanMeta>(
    key: K,
    value: AnnualPlanMeta[K],
  ) {
    setMeta((current) => ({ ...current, [key]: value }));
    setDirty(true);
  }

  function openNewActivity() {
    setEditing(null);
    setEditorKey((current) => current + 1);
    setEditorOpen(true);
  }

  function openEditActivity(activity: AnnualPlanActivity) {
    setEditing(activity);
    setEditorKey((current) => current + 1);
    setEditorOpen(true);
  }

  async function persistPlan(
    nextMeta: AnnualPlanMeta,
    nextActivities: AnnualPlanActivity[],
    complete: boolean,
    successMessage?: string,
  ): Promise<boolean> {
    setError(null);
    setNotice(null);
    if (complete) {
      const validation = validateCompletePlan(nextMeta, nextActivities);
      if (validation.length > 0) {
        setError(validation.join(' '));
        return false;
      }
    }
    const payload = buildAnnualPlanPayload(
      form.payload,
      nextMeta,
      nextActivities,
    );
    setSavingPlan(true);
    try {
      await form.saveRecord({
        payload,
        status: complete ? 'complete' : 'in_progress',
        summary: String(payload.annual_plan_summary ?? ''),
      });
      setMeta(nextMeta);
      setActivities(nextActivities);
      setDirty(false);
      setNotice(
        successMessage ??
          (complete
            ? 'Plan Anual de Trabajo guardado como completo.'
            : 'Avance del plan anual guardado.'),
      );
      return true;
    } catch (err) {
      setError(
        queryErrorMessage(err, 'No se pudo guardar el Plan Anual de Trabajo.'),
      );
      return false;
    } finally {
      setSavingPlan(false);
    }
  }

  async function saveActivity(
    activity: AnnualPlanActivity,
    evidenceFile: File | null,
  ): Promise<string | null> {
    if (!canEdit) {
      return 'No tienes permiso para editar el plan anual.';
    }
    const next = { ...activity };
    if (evidenceFile) {
      try {
        const path = await uploadPdf(evidenceFile);
        next.evidence_path = path;
        next.evidence_name = evidenceFile.name;
      } catch (err) {
        return queryErrorMessage(err, 'No se pudo subir el PDF de la actividad.');
      }
    }
    const exists = activities.some((item) => item.id === next.id);
    const nextActivities = exists
      ? activities.map((item) => (item.id === next.id ? next : item))
      : [...activities, next];
    const saved = await persistPlan(
      meta,
      nextActivities,
      false,
      exists
        ? 'Actividad actualizada en el plan anual.'
        : 'Actividad agregada al plan anual.',
    );
    return saved ? null : (form.error ?? error ?? 'No se pudo guardar la actividad.');
  }

  async function deleteActivity(activity: AnnualPlanActivity) {
    if (!canEdit) return;
    const confirmed = await confirmAction(
      `¿Eliminar del plan anual la actividad "${activity.activity}"?`,
    );
    if (!confirmed) return;
    const next = activities.filter((item) => item.id !== activity.id);
    await persistPlan(
      meta,
      next,
      false,
      'Actividad eliminada del plan anual.',
    );
  }

  async function loadSuggestedPlan() {
    if (!canEdit) return;
    if (activities.length > 0) {
      const confirmed = await confirmAction(
        'El plan actual tiene actividades. ¿Reemplazarlas por el plan sugerido?',
      );
      if (!confirmed) return;
    }
    setActivities(suggested);
    setDirty(true);
    setNotice(
      'Se cargó un plan sugerido de 10 actividades. Revisa responsables, meses, presupuesto y evidencias antes de guardar.',
    );
  }

  async function handleGenerateFromGaps(
    generated: AnnualPlanActivity[],
  ): Promise<string | null> {
    if (!canEdit) {
      return 'No tienes permiso para editar el Plan Anual de Trabajo.';
    }
    const next = mergePlanActivities(activities, generated);
    const saved = await persistPlan(
      meta,
      next,
      false,
      `Se agregaron ${generated.length} actividad(es) al plan desde la evaluación inicial.`,
    );
    return saved
      ? null
      : (form.error ?? error ?? 'No se pudo actualizar el plan anual.');
  }

  function handleSave(complete: boolean) {
    void persistPlan(meta, activities, complete);
  }

  return (
    <>
      <StandardRecordMeta
        form={form}
        canEdit={canEdit}
        showSummary={false}
      />

      <section
        className="form-section standard-panel annual-plan"
        aria-labelledby="annual-plan-title"
      >
        <div className="annual-plan-hero">
          <div>
            <span className="eyebrow">SST · Estándar 2.4.1</span>
            <h3 id="annual-plan-title">
              Plan Anual de Trabajo {meta.year || workspace.year}
            </h3>
            <p>
              Plan de trabajo anual para alcanzar los objetivos del SG-SST
              (art. 2.2.4.6.17). Programa las actividades mes a mes, asigna
              responsables y presupuesto, registra el seguimiento y adjunta la
              evidencia de cada actividad.
            </p>
          </div>
          <div className="row-actions">
            {canEdit && (
              <>
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() => void loadSuggestedPlan()}
                >
                  Cargar plan sugerido
                </button>
                <button
                  type="button"
                  className="button button--primary button--small"
                  onClick={openNewActivity}
                >
                  Nueva actividad
                </button>
              </>
            )}
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => downloadAnnualPlanCsv(meta, activities)}
            >
              Exportar CSV
            </button>
          </div>
        </div>

        <SstPlanningChain
          steps={planning.steps}
          warning={planning.warning}
          loading={planning.isLoading}
          compact
        />

        <div className="annual-plan-context">
          <div className="annual-plan-context__item">
            <span className="stat-label">Política</span>
            <strong>
              {planning.policy?.published_at
                ? `Versión ${planning.policy.version ?? 'vigente'}`
                : planning.policy?.exists
                  ? 'Borrador sin publicar'
                  : 'Sin crear'}
            </strong>
            <span className="table-secondary">
              {planning.policy?.signed_by
                ? `Firmada por ${planning.policy.signed_by}`
                : 'Revisa y publica la política en el paso 1 de la ruta'}
            </span>
          </div>
          <div className="annual-plan-context__item">
            <span className="stat-label">Objetivos del SG-SST</span>
            <strong>{planning.objectives.length} definido(s)</strong>
            <span className="table-secondary">
              {planning.coverage.present}/{planning.coverage.total} mínimos
              legales · {stats.linkedToObjective} actividad(es) vinculada(s)
            </span>
          </div>
          <div className="annual-plan-context__item">
            <span className="stat-label">Evaluación inicial</span>
            <strong>
              {planning.assessment
                ? `${planning.assessment.summary.compliance_pct.toFixed(2)}%`
                : 'Sin evaluar'}
            </strong>
            <span className="table-secondary">
              {planning.gaps.length} brecha(s) · {stats.fromEvaluation}{' '}
              actividad(es) en el plan
            </span>
            <div className="row-actions">
              <button
                type="button"
                className="button button--primary button--small"
                disabled={
                  !canEdit ||
                  planning.gaps.length === 0 ||
                  planning.objectives.length === 0
                }
                onClick={() => {
                  setGapDialogKey((current) => current + 1);
                  setGapDialogOpen(true);
                }}
              >
                Generar desde brechas
              </button>
            </div>
          </div>
        </div>

        {notice && (
          <Alert tone="success" onClose={() => setNotice(null)}>
            {notice}
          </Alert>
        )}
        {error && (
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        )}
        {form.error && (
          <Alert tone="error" onClose={() => form.setError(null)}>
            {form.error}
          </Alert>
        )}
        {!canEdit && (
          <Alert tone="info">
            {workspace.assessment_finalized
              ? 'La autoevaluación está finalizada: el plan anual quedó en solo lectura.'
              : 'Necesitas el permiso sst.manage para editar el Plan Anual de Trabajo.'}
          </Alert>
        )}

        <div className="annual-plan-meta">
          <label className="field">
            <span>Año del plan *</span>
            <input
              className="input"
              type="number"
              min={2000}
              max={2100}
              value={meta.year || ''}
              disabled={!canEdit}
              onChange={(event) =>
                updateMeta('year', Number(event.target.value) || 0)
              }
            />
          </label>
          <label className="field">
            <span>Responsable del plan *</span>
            <input
              className="input"
              value={meta.responsible}
              disabled={!canEdit}
              maxLength={180}
              placeholder="Ej.: Responsable del SG-SST"
              onChange={(event) => updateMeta('responsible', event.target.value)}
            />
          </label>
          <label className="field">
            <span>Aprobado por (empleador) *</span>
            <input
              className="input"
              value={meta.approved_by}
              disabled={!canEdit}
              maxLength={180}
              placeholder="Representante legal o empleador"
              onChange={(event) => updateMeta('approved_by', event.target.value)}
            />
            {planning.policy?.signed_by &&
              !meta.approved_by.trim() &&
              canEdit && (
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() =>
                    updateMeta('approved_by', planning.policy?.signed_by ?? '')
                  }
                >
                  Usar firmante de la política
                </button>
              )}
          </label>
          <label className="field">
            <span>Fecha de aprobación *</span>
            <input
              className="input"
              type="date"
              value={meta.approval_date}
              disabled={!canEdit}
              onChange={(event) =>
                updateMeta('approval_date', event.target.value)
              }
            />
          </label>
          <label className="field">
            <span>Presupuesto anual aprobado (COP)</span>
            <input
              className="input"
              type="number"
              min={0}
              step={1000}
              value={meta.budget || ''}
              disabled={!canEdit}
              placeholder={String(totalPlanBudget(activities) || 0)}
              onChange={(event) =>
                updateMeta('budget', Number(event.target.value) || 0)
              }
            />
          </label>
        </div>

        <div className="stats-grid annual-plan-stats">
          <article className="stat-card stat-card--module">
            <span className="stat-label">Actividades del plan</span>
            <strong className="stat-value">{stats.total}</strong>
            <span className="stat-hint">Cronograma anual</span>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Cumplidas</span>
            <strong className="stat-value">{stats.completed}</strong>
            <span className="stat-hint">
              {stats.total > 0
                ? `${Math.round((stats.completed / stats.total) * 100)} % del plan`
                : 'Sin actividades'}
            </span>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">En ejecución</span>
            <strong className="stat-value">{stats.inProgress}</strong>
            <span className="stat-hint">Actividades activas</span>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Atrasadas</span>
            <strong className="stat-value">{stats.delayed}</strong>
            <span className="stat-hint">Requieren plan de acción</span>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Seguimiento realizado</span>
            <strong className="stat-value">{stats.followUpCoverage} %</strong>
            <span className="stat-hint">
              {stats.followUpDone} de {stats.total} actividades
            </span>
          </article>
          <article className="stat-card stat-card--module">
            <span className="stat-label">Presupuesto programado</span>
            <strong className="stat-value">
              {CURRENCY.format(stats.budget)}
            </strong>
            <span className="stat-hint">
              Aprobado: {CURRENCY.format(meta.budget || stats.budget)}
            </span>
          </article>
        </div>

        <div className="annual-plan-alignment" role="status">
          <span>
            <strong>{stats.linkedToObjective}</strong> de {stats.total}{' '}
            actividades vinculadas a objetivos 2.2.1
          </span>
          <span>
            <strong>{stats.fromEvaluation}</strong> originadas en la evaluación
            inicial 2.3.1
          </span>
          <span>
            <strong>{Math.max(planning.gaps.length - stats.coveredGaps, 0)}</strong>{' '}
            brechas sin actividad en el plan
          </span>
          <span>
            <strong>{stats.withObjective}</strong> con objetivo o meta escrita
          </span>
        </div>

        <details className="policy-legal-checklist annual-plan-legal-checklist">
          <summary>Checklist legal del Plan Anual de Trabajo</summary>
          <ul>
            <li>
              {planning.policy?.published_at ? '✓' : '○'} Política publicada y
              vigente.
            </li>
            <li>
              {planning.coverage.complete ? '✓' : '○'} Objetivos del SG-SST
              definidos y completos en 2.2.1.
            </li>
            <li>
              {(planning.assessment?.summary.evaluated ?? 0) > 0 ? '✓' : '○'}{' '}
              Evaluación inicial documentada como línea base.
            </li>
            <li>
              {stats.total > 0 && stats.withObjective === stats.total
                ? '✓'
                : '○'}{' '}
              Actividades con objetivo o meta, responsable, cronograma y
              presupuesto.
            </li>
            <li>
              {stats.linkedToObjective > 0 ? '✓' : '○'} Al menos una actividad
              vinculada a un objetivo del estándar 2.2.1.
            </li>
            <li>
              {meta.approved_by.trim() ? '✓' : '○'} Plan aprobado por el
              empleador o representante legal.
            </li>
          </ul>
        </details>

        <div className="annual-plan-timeline">
          <div className="annual-plan-section-head">
            <div>
              <h4>Cronograma mensual</h4>
              <p className="table-secondary">
                Cantidad de actividades programadas, ejecutadas y no ejecutadas
                en cada mes.
              </p>
            </div>
            <div className="annual-plan-legend">
              {Object.entries(ANNUAL_PLAN_MONTH_STATE_META).map(
                ([state, metaState]) => (
                  <span key={state} className="annual-plan-legend__item">
                    <i
                      className={`annual-plan-month-cell ${metaState.className}`}
                    />
                    {metaState.label}
                  </span>
                ),
              )}
            </div>
          </div>
          <div className="annual-plan-month-grid">
            {months.map((month) => {
              const monthActivities = activities.filter(
                (activity) =>
                  activity.months[month.key] && activity.activity.trim(),
              );
              return (
                <article
                  key={month.key}
                  className={`annual-plan-month-card${month.total === 0 ? ' annual-plan-month-card--empty' : ''}${monthFilter === month.key ? ' annual-plan-month-card--active' : ''}`}
                >
                  <div className="annual-plan-month-card__head">
                    <button
                      type="button"
                      className="annual-plan-month-card__filter"
                      title={`Ver las actividades de ${month.label}`}
                      onClick={() => setMonthFilter(month.key)}
                    >
                      {month.label}
                    </button>
                    <span className="badge badge--none">{month.total}</span>
                  </div>
                  <span className="annual-plan-month-card__detail">
                    {month.planned} plan · {month.done} ejec · {month.missed} no
                    ejec
                  </span>
                  {monthActivities.length > 0 ? (
                    <ul className="annual-plan-month-card__list">
                      {monthActivities.slice(0, 4).map((activity) => {
                        const state = activity.months[month.key] ?? '';
                        const metaState = state
                          ? ANNUAL_PLAN_MONTH_STATE_META[state]
                          : null;
                        return (
                          <li key={activity.id}>
                            <i
                              className={`annual-plan-month-dot${metaState ? ` ${metaState.className}` : ''}`}
                              aria-hidden="true"
                            />
                            <span>{activity.activity}</span>
                          </li>
                        );
                      })}
                      {monthActivities.length > 4 && (
                        <li className="annual-plan-month-card__more">
                          +{monthActivities.length - 4} actividad(es) más
                        </li>
                      )}
                    </ul>
                  ) : (
                    <p className="annual-plan-month-card__empty">
                      Sin actividades programadas
                    </p>
                  )}
                  <div className="annual-plan-month-card__bar">
                    <span style={{ width: `${month.progress}%` }} />
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        <div className="annual-plan-toolbar">
          <label className="field">
            <span>Buscar actividad</span>
            <input
              className="input"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Actividad, objetivo, responsable o proceso"
            />
          </label>
          <label className="field field--compact">
            <span>Mes</span>
            <select
              className="input"
              value={monthFilter}
              onChange={(event) => setMonthFilter(event.target.value)}
            >
              <option value="">Todos</option>
              {ANNUAL_PLAN_MONTHS.map((month) => (
                <option key={month.key} value={month.key}>
                  {month.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field field--compact">
            <span>Estado</span>
            <select
              className="input"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="">Todos</option>
              {ANNUAL_PLAN_STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </label>
          <label className="field field--compact">
            <span>Seguimiento</span>
            <select
              className="input"
              value={followUpFilter}
              onChange={(event) => setFollowUpFilter(event.target.value)}
            >
              <option value="">Todos</option>
              {Object.entries(ANNUAL_PLAN_FOLLOW_UP_META).map(
                ([value, metaState]) => (
                  <option key={value} value={value}>
                    {metaState.label}
                  </option>
                ),
              )}
            </select>
          </label>
          <span className="table-secondary annual-plan-toolbar__count">
            {filteredActivities.length} de {activities.length} actividades
          </span>
        </div>

        {activities.length === 0 ? (
          <div className="empty-state empty-state--compact annual-plan-empty">
            <h3>Aún no hay actividades en el Plan Anual de Trabajo</h3>
            <p>
              Agrega la primera actividad o carga un plan sugerido con las
              actividades mínimas del año. Después podrás ajustar responsables,
              meses, seguimiento y evidencia.
            </p>
            <div className="row-actions">
              {canEdit && (
                <>
                  <button
                    type="button"
                    className="button button--primary button--small"
                    onClick={openNewActivity}
                  >
                    Nueva actividad
                  </button>
                  <button
                    type="button"
                    className="button button--ghost button--small"
                    onClick={() => void loadSuggestedPlan()}
                  >
                    Cargar plan sugerido
                  </button>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="table-wrap annual-plan-table-wrap" tabIndex={0}>
            <table className="data-table data-table--wide annual-plan-table">
              <thead>
                <tr>
                  <th>Actividad</th>
                  <th>Responsable</th>
                  <th>Cronograma</th>
                  <th>Seguimiento</th>
                  <th>Evidencia</th>
                  <th>Presupuesto</th>
                  <th>Estado</th>
                  {canEdit && <th>Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {filteredActivities.length === 0 && (
                  <tr>
                    <td colSpan={canEdit ? 8 : 7}>
                      <span className="table-secondary">
                        No hay actividades que coincidan con los filtros.
                      </span>
                    </td>
                  </tr>
                )}
                {filteredActivities.map((activity) => {
                  const followUp = ANNUAL_PLAN_FOLLOW_UP_META[activity.follow_up];
                  return (
                    <tr
                      key={activity.id}
                      className={
                        activity.status === 'Atrasada'
                          ? 'annual-plan-row--delayed'
                          : undefined
                      }
                    >
                      <td>
                        <div className="table-primary">{activity.activity}</div>
                        {activity.objective && (
                          <div className="table-secondary">
                            {activity.objective}
                          </div>
                        )}
                        <div className="annual-plan-origin">
                          {activity.objective_id && (
                            <span className="badge badge--self-compliant">
                              Objetivo 2.2.1
                            </span>
                          )}
                          {activity.source_item_id && (
                            <span className="badge badge--self-partial">
                              {activity.source_label ||
                                `Brecha ${activity.source_standard_code}`}
                            </span>
                          )}
                        </div>
                        {activity.process && (
                          <div className="table-secondary">
                            {activity.process}
                          </div>
                        )}
                      </td>
                      <td>
                        <div className="table-primary">
                          {activity.responsible || 'Sin responsable'}
                        </div>
                        {(activity.start_date || activity.end_date) && (
                          <div className="table-secondary">
                            {formatDateOnly(activity.start_date)} —{' '}
                            {formatDateOnly(activity.end_date)}
                          </div>
                        )}
                      </td>
                      <td>
                        <div
                          className="annual-plan-months-mini"
                          aria-label={activityMonthLabel(activity)}
                        >
                          {ANNUAL_PLAN_MONTHS.map((month) => {
                            const state = activity.months[month.key] ?? '';
                            const metaState = state
                              ? ANNUAL_PLAN_MONTH_STATE_META[state]
                              : null;
                            return (
                              <span
                                key={month.key}
                                className={`annual-plan-month-cell${metaState ? ` ${metaState.className}` : ''}`}
                                title={`${month.label}: ${metaState?.label ?? 'sin programar'}`}
                              >
                                {month.short.slice(0, 1)}
                              </span>
                            );
                          })}
                        </div>
                        <div className="table-secondary">
                          {activityMonthLabel(activity) || 'Sin cronograma'}
                        </div>
                      </td>
                      <td>
                        <span className={followUp.className}>
                          {followUp.label}
                        </span>
                        {activity.follow_up_date && (
                          <div className="table-secondary">
                            {formatDateOnly(activity.follow_up_date)}
                          </div>
                        )}
                        {activity.follow_up_notes && (
                          <div className="table-secondary">
                            {activity.follow_up_notes.slice(0, 110)}
                          </div>
                        )}
                      </td>
                      <td>
                        <div className="table-primary">
                          {activity.evidence || 'Sin descripción'}
                        </div>
                        {activity.evidence_path ? (
                          <OpenFileButton
                            bucket="sst-evidence"
                            path={activity.evidence_path}
                            label={activity.evidence_name || 'Abrir PDF'}
                          />
                        ) : (
                          <span className="table-secondary">Sin PDF</span>
                        )}
                      </td>
                      <td>{CURRENCY.format(activity.budget)}</td>
                      <td>
                        <span className={ANNUAL_PLAN_STATUS_CLASS[activity.status]}>
                          {activity.status}
                        </span>
                      </td>
                      {canEdit && (
                        <td className="table-actions">
                          <div className="row-actions">
                            <button
                              type="button"
                              className="button button--ghost button--small"
                              onClick={() => openEditActivity(activity)}
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              className="button button--ghost button--small"
                              onClick={() => void deleteActivity(activity)}
                            >
                              Eliminar
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={canEdit ? 5 : 4}>
                    <strong>Total del plan</strong>
                  </td>
                  <td>
                    <strong>{CURRENCY.format(stats.budget)}</strong>
                  </td>
                  <td colSpan={2}>
                    <span className="table-secondary">
                      {stats.total} actividad(es) · {stats.followUpCoverage} %
                      con seguimiento
                    </span>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        <div className="annual-plan-save-bar">
          <span className="table-secondary">
            {dirty
              ? 'Hay cambios sin guardar en el plan.'
              : `Última actualización: ${formatDateTime(workspace.record?.updated_at) || '—'}`}
          </span>
          <div className="row-actions">
            {canEdit && (
              <>
                <button
                  type="button"
                  className="button button--ghost"
                  disabled={form.saving || savingPlan}
                  data-standard-save="primary"
                  onClick={() => handleSave(false)}
                >
                  {form.saving || savingPlan
                    ? 'Guardando…'
                    : 'Guardar avance'}
                </button>
                <button
                  type="button"
                  className="button button--primary"
                  disabled={form.saving || savingPlan}
                  data-standard-save="complete"
                  onClick={() => handleSave(true)}
                >
                  Guardar como completo
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      <StandardSupportPanels
        workspace={workspace}
        canManage={canManage}
        onChanged={onChanged}
      />

      <AnnualPlanActivityView
        key={`${editorOpen ? 'open' : 'closed'}-${editorKey}`}
        open={editorOpen}
        activity={editing}
        objectives={planning.objectives}
        canEdit={canEdit}
        onClose={() => setEditorOpen(false)}
        onSave={saveActivity}
      />

      <EvaluationToPlanDialog
        key={gapDialogKey}
        open={gapDialogOpen}
        year={workspace.year}
        gaps={planning.gaps}
        objectives={planning.objectives}
        existingActivities={activities}
        defaultResponsible={meta.responsible || 'Responsable SST'}
        onClose={() => setGapDialogOpen(false)}
        onConfirm={handleGenerateFromGaps}
      />
    </>
  );
}
