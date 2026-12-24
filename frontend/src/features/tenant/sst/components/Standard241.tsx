import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert } from '../../../../components/Alert';
import { confirmAction } from '../../../../lib/confirm';
import { queryErrorMessage } from '../../../../lib/api';
import { formatDateOnly, formatDateTime } from '../../../../lib/format';
import { OpenFileButton } from '../../OpenFileButton';
import type { StandardComponentProps } from '../standardComponentTypes';
import { StandardRecordMeta } from '../StandardRecordMeta';
import { useStandardEvidenceUpload } from '../useStandardEvidenceUpload';
import { useStandardRecordForm } from '../useStandardRecordForm';
import { useReportStandardDirty } from '../StandardDirtyContext';
import {
  ANNUAL_PLAN_FOLLOW_UP_META,
  ANNUAL_PLAN_MONTHS,
  ANNUAL_PLAN_MONTH_STATE_META,
  ANNUAL_PLAN_STATUS_OPTIONS,
  activityMonthLabel,
  annualPlanStats,
  buildAnnualPlanPayload,
  downloadAnnualPlanCsv,
  loadAnnualPlan,
  monthSummary,
  newAnnualPlanActivity,
  nextAnnualPlanMonthState,
  suggestedAnnualPlan,
  totalPlanBudget,
  validateCompletePlan,
  type AnnualPlanActivity,
  type AnnualPlanFollowUp,
  type AnnualPlanMeta,
  type AnnualPlanMonthState,
  type AnnualPlanStatus,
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
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickActivity, setQuickActivity] = useState('');
  const [quickResponsible, setQuickResponsible] = useState(meta.responsible);
  const [quickObjectiveId, setQuickObjectiveId] = useState('');
  const [quickObjective, setQuickObjective] = useState('');
  const [quickBudget, setQuickBudget] = useState(0);
  const [quickStatus, setQuickStatus] = useState<AnnualPlanStatus>('Pendiente');
  const [quickMonths, setQuickMonths] = useState<
    Record<string, AnnualPlanMonthState>
  >({});
  const [quickError, setQuickError] = useState<string | null>(null);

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

  function updateActivity(
    id: string,
    patch: Partial<AnnualPlanActivity>,
  ) {
    if (!canEdit) return;
    setActivities((current) =>
      current.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
    setDirty(true);
    setNotice(null);
  }

  function cycleActivityMonth(id: string, monthKey: string) {
    if (!canEdit) return;
    setActivities((current) =>
      current.map((item) => {
        if (item.id !== id) return item;
        const months = { ...item.months };
        const nextState = nextAnnualPlanMonthState(months[monthKey] ?? '');
        if (nextState) months[monthKey] = nextState;
        else delete months[monthKey];
        return { ...item, months };
      }),
    );
    setDirty(true);
    setNotice(null);
  }

  function toggleQuickAdd() {
    if (quickAddOpen) {
      setQuickAddOpen(false);
      setQuickError(null);
      return;
    }
    setQuickActivity('');
    setQuickResponsible(meta.responsible);
    setQuickObjectiveId('');
    setQuickObjective('');
    setQuickBudget(0);
    setQuickStatus('Pendiente');
    setQuickMonths({});
    setQuickError(null);
    setQuickAddOpen(true);
  }

  function toggleQuickMonth(monthKey: string) {
    setQuickMonths((current) => {
      const months = { ...current };
      const nextState = nextAnnualPlanMonthState(months[monthKey] ?? '');
      if (nextState) months[monthKey] = nextState;
      else delete months[monthKey];
      return months;
    });
  }

  function updateQuickObjective(value: string) {
    if (value === '__custom__') {
      setQuickObjectiveId('__custom__');
      return;
    }
    setQuickObjectiveId(value);
    setQuickObjective('');
  }

  function addQuickActivity(event: React.FormEvent) {
    event.preventDefault();
    if (!canEdit) return;
    setQuickError(null);
    const activityText = quickActivity.trim();
    const responsibleText = quickResponsible.trim();
    if (activityText.length < 3) {
      setQuickError('Escribe la actividad del plan (mínimo 3 caracteres).');
      return;
    }
    if (responsibleText.length < 2) {
      setQuickError('Escribe el responsable de la actividad.');
      return;
    }
    if (!ANNUAL_PLAN_MONTHS.some((month) => quickMonths[month.key])) {
      setQuickError('Marca al menos un mes del cronograma anual.');
      return;
    }
    const selectedObjective =
      quickObjectiveId && quickObjectiveId !== '__custom__'
        ? (planning.objectives.find(
            (objective) => objective.id === quickObjectiveId,
          ) ?? null)
        : null;
    const objectiveText = selectedObjective
      ? `${selectedObjective.objective}${selectedObjective.target ? ` · Meta: ${selectedObjective.target}` : ''}`
      : quickObjective.trim();
    const next: AnnualPlanActivity = {
      ...newAnnualPlanActivity(),
      activity: activityText,
      objective: objectiveText,
      objective_id: selectedObjective?.id ?? '',
      responsible: responsibleText,
      budget: quickBudget || 0,
      status: quickStatus,
      months: { ...quickMonths },
    };
    setActivities((current) => [...current, next]);
    setDirty(true);
    setQuickAddOpen(false);
    setNotice(
      'Actividad agregada a la matriz. Guarda el plan para conservar los cambios.',
    );
  }

  function openNewActivityFullScreen() {
    setQuickAddOpen(false);
    openNewActivity();
  }

  function closeGapDialogAndOpenPlan() {
    setGapDialogKey((current) => current + 1);
    setGapDialogOpen(true);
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

        {/* Matriz superior: administra el plan de trabajo directamente. */}
        <section
          className="annual-plan-matrix"
          aria-labelledby="annual-plan-matrix-title"
        >
          <div className="annual-plan-matrix__head">
            <div>
              <h4 id="annual-plan-matrix-title">
                Matriz del Plan Anual de Trabajo
              </h4>
              <p className="table-secondary">
                Edita directamente cada actividad, su responsable, el cronograma
                mes a mes, el seguimiento, la evidencia, el presupuesto y el
                estado. Abre <strong>Editar</strong> para fechas, objetivo 2.2.1 y
                PDF.
              </p>
            </div>
            <div
              className="annual-plan-summary"
              aria-label="Resumen del Plan Anual de Trabajo"
            >
              <span>
                <strong>{stats.total}</strong> actividades
              </span>
              <span>
                <strong>{stats.completed}</strong> cumplidas
              </span>
              <span>
                <strong>{stats.inProgress}</strong> en ejecución
              </span>
              <span>
                <strong>{stats.delayed}</strong> atrasadas
              </span>
              <span>
                <strong>{stats.followUpCoverage} %</strong> seguimiento
              </span>
              <span>
                <strong>{CURRENCY.format(meta.budget || stats.budget)}</strong>{' '}
                aprobado
              </span>
            </div>
          </div>

          <div className="annual-plan-matrix__toolbar">
            <div className="row-actions">
              {canEdit && (
                <button
                  type="button"
                  className="button button--primary button--small"
                  aria-expanded={quickAddOpen}
                  aria-controls="annual-plan-quick-form"
                  onClick={toggleQuickAdd}
                >
                  <span aria-hidden="true">+ </span>
                  Agregar actividad
                </button>
              )}
              {canEdit && (
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() => void loadSuggestedPlan()}
                >
                  Cargar plan sugerido
                </button>
              )}
              <button
                type="button"
                className="button button--ghost button--small"
                disabled={
                  !canEdit ||
                  planning.gaps.length === 0 ||
                  planning.objectives.length === 0
                }
                onClick={closeGapDialogAndOpenPlan}
              >
                Generar desde brechas
              </button>
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={() => downloadAnnualPlanCsv(meta, activities)}
              >
                Exportar CSV
              </button>
            </div>
            <div className="row-actions">
              {dirty && (
                <span className="annual-plan-matrix__dirty">
                  Cambios sin guardar
                </span>
              )}
              <span className="table-secondary annual-plan-matrix__count">
                {filteredActivities.length} de {activities.length} actividades
              </span>
            </div>
          </div>

          <div className="annual-plan-toolbar annual-plan-matrix__filters">
            <label className="field field--compact">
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
              {stats.followUpCoverage} % con seguimiento
            </span>
          </div>

          {canEdit && quickAddOpen && (
            <form
              id="annual-plan-quick-form"
              className="annual-plan-quick-form"
              onSubmit={addQuickActivity}
            >
              {quickError && (
                <Alert tone="error" onClose={() => setQuickError(null)}>
                  {quickError}
                </Alert>
              )}
              <div className="annual-plan-quick-form__row">
                <label className="field">
                  <span>Actividad *</span>
                  <input
                    className="input"
                    value={quickActivity}
                    maxLength={240}
                    autoFocus
                    placeholder="Ej.: Ejecutar el programa anual de capacitación"
                    onChange={(event) => setQuickActivity(event.target.value)}
                  />
                </label>
                <label className="field">
                  <span>Responsable *</span>
                  <input
                    className="input"
                    value={quickResponsible}
                    maxLength={160}
                    placeholder="Ej.: Responsable SST"
                    onChange={(event) =>
                      setQuickResponsible(event.target.value)
                    }
                  />
                </label>
                <label className="field">
                  <span>Presupuesto (COP)</span>
                  <input
                    className="input"
                    type="number"
                    min={0}
                    step={1000}
                    value={quickBudget || ''}
                    placeholder="0"
                    onChange={(event) =>
                      setQuickBudget(Number(event.target.value) || 0)
                    }
                  />
                </label>
                <label className="field">
                  <span>Estado</span>
                  <select
                    className="input"
                    value={quickStatus}
                    onChange={(event) =>
                      setQuickStatus(event.target.value as AnnualPlanStatus)
                    }
                  >
                    {ANNUAL_PLAN_STATUS_OPTIONS.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="annual-plan-quick-form__row annual-plan-quick-form__row--objective">
                <label className="field">
                  <span>Objetivo del SG-SST (2.2.1)</span>
                  <select
                    className="input"
                    value={quickObjectiveId}
                    onChange={(event) =>
                      updateQuickObjective(event.target.value)
                    }
                  >
                    <option value="">Sin vincular por ahora</option>
                    {planning.objectives.map((objective) => (
                      <option key={objective.id} value={objective.id}>
                        {objective.objective}
                        {objective.target ? ` · Meta ${objective.target}` : ''}
                      </option>
                    ))}
                    <option value="__custom__">Otro / objetivo libre</option>
                  </select>
                </label>
                {quickObjectiveId === '__custom__' && (
                  <label className="field">
                    <span>Objetivo o meta escrita</span>
                    <input
                      className="input"
                      value={quickObjective}
                      maxLength={1200}
                      placeholder="Ej.: Cubrir al menos el 80 % de los trabajadores"
                      onChange={(event) =>
                        setQuickObjective(event.target.value)
                      }
                    />
                  </label>
                )}
              </div>
              <div className="annual-plan-quick-form__months">
                <span className="annual-plan-quick-form__label">
                  Cronograma mensual *
                </span>
                <div className="annual-plan-quick-form__month-grid">
                  {ANNUAL_PLAN_MONTHS.map((month) => {
                    const state = quickMonths[month.key] ?? '';
                    const metaState = state
                      ? ANNUAL_PLAN_MONTH_STATE_META[state]
                      : null;
                    return (
                      <button
                        key={month.key}
                        type="button"
                        className={`annual-plan-quick-form__month${metaState ? ` ${metaState.className}` : ''}`}
                        onClick={() => toggleQuickMonth(month.key)}
                        aria-label={`${month.label}: ${metaState?.label ?? 'sin programar'}`}
                        title={`${month.label}: ${metaState?.label ?? 'sin programar'}`}
                      >
                        <strong>{month.short}</strong>
                        <span>{metaState?.label ?? 'Sin programar'}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="annual-plan-quick-form__actions">
                <button
                  type="submit"
                  className="button button--primary button--small"
                >
                  Agregar a la matriz
                </button>
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={toggleQuickAdd}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={openNewActivityFullScreen}
                >
                  Abrir ficha completa
                </button>
              </div>
            </form>
          )}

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
                      onClick={toggleQuickAdd}
                    >
                      Agregar actividad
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
              <table className="data-table data-table--wide annual-plan-table annual-plan-matrix__table">
                <colgroup>
                  <col style={{ width: '24%' }} />
                  <col style={{ width: '11%' }} />
                  <col style={{ width: '18%' }} />
                  <col style={{ width: '14%' }} />
                  <col style={{ width: '12%' }} />
                  <col style={{ width: '12%' }} />
                  {canEdit && <col style={{ width: '9%' }} />}
                </colgroup>
                <thead>
                  <tr>
                    <th>Actividad</th>
                    <th>Responsable</th>
                    <th>Cronograma</th>
                    <th>Seguimiento</th>
                    <th>Evidencia</th>
                    <th>Presupuesto / Estado</th>
                    {canEdit && <th>Acciones</th>}
                  </tr>
                </thead>
                <tbody>
                  {filteredActivities.length === 0 && (
                    <tr>
                      <td colSpan={canEdit ? 7 : 6}>
                        <span className="table-secondary">
                          No hay actividades que coincidan con los filtros.
                        </span>
                      </td>
                    </tr>
                  )}
                  {filteredActivities.map((activity) => {
                    const rowNumber =
                      activities.findIndex((item) => item.id === activity.id) +
                      1;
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
                          <div className="annual-plan-cell-stack">
                            <input
                              className="annual-plan-cell-input annual-plan-cell-input--title"
                              value={activity.activity}
                              disabled={!canEdit}
                              maxLength={240}
                              placeholder="Actividad"
                              aria-label={`Actividad ${rowNumber}`}
                              onChange={(event) =>
                                updateActivity(activity.id, {
                                  activity: event.target.value,
                                })
                              }
                            />
                            <input
                              className="annual-plan-cell-input"
                              value={activity.objective}
                              disabled={!canEdit}
                              maxLength={1200}
                              placeholder="Objetivo o meta"
                              aria-label={`Objetivo ${rowNumber}`}
                              onChange={(event) =>
                                updateActivity(activity.id, {
                                  objective: event.target.value,
                                })
                              }
                            />
                            {(activity.objective_id ||
                              activity.source_item_id ||
                              activity.process) && (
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
                                {activity.process && (
                                  <span className="table-secondary">
                                    {activity.process}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </td>
                        <td>
                          <div className="annual-plan-cell-stack">
                            <input
                              className="annual-plan-cell-input"
                              value={activity.responsible}
                              disabled={!canEdit}
                              maxLength={160}
                              placeholder="Sin responsable"
                              aria-label={`Responsable ${rowNumber}`}
                              onChange={(event) =>
                                updateActivity(activity.id, {
                                  responsible: event.target.value,
                                })
                              }
                            />
                            {(activity.start_date || activity.end_date) && (
                              <span className="table-secondary">
                                {formatDateOnly(activity.start_date)} —{' '}
                                {formatDateOnly(activity.end_date)}
                              </span>
                            )}
                          </div>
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
                                <button
                                  key={month.key}
                                  type="button"
                                  disabled={!canEdit}
                                  className={`annual-plan-month-cell${metaState ? ` ${metaState.className}` : ''}`}
                                  title={`${month.label}: ${metaState?.label ?? 'sin programar'}`}
                                  aria-label={`Cronograma ${month.label} de la actividad ${rowNumber}: ${metaState?.label ?? 'sin programar'}`}
                                  onClick={() =>
                                    cycleActivityMonth(activity.id, month.key)
                                  }
                                >
                                  {month.short.slice(0, 1)}
                                </button>
                              );
                            })}
                          </div>
                          <span
                            className="table-secondary annual-plan-months-label"
                            title={activityMonthLabel(activity)}
                          >
                            {activityMonthLabel(activity) || 'Sin cronograma'}
                          </span>
                        </td>
                        <td>
                          <div className="annual-plan-cell-stack">
                            <select
                              className="annual-plan-cell-select"
                              value={activity.follow_up}
                              disabled={!canEdit}
                              aria-label={`Seguimiento ${rowNumber}`}
                              onChange={(event) =>
                                updateActivity(activity.id, {
                                  follow_up: event.target
                                    .value as AnnualPlanFollowUp,
                                })
                              }
                            >
                              {Object.entries(ANNUAL_PLAN_FOLLOW_UP_META).map(
                                ([value, metaState]) => (
                                  <option key={value} value={value}>
                                    {metaState.label}
                                  </option>
                                ),
                              )}
                            </select>
                            <input
                              className="annual-plan-cell-input"
                              type="date"
                              value={activity.follow_up_date}
                              disabled={!canEdit}
                              aria-label={`Fecha de seguimiento ${rowNumber}`}
                              onChange={(event) =>
                                updateActivity(activity.id, {
                                  follow_up_date: event.target.value,
                                })
                              }
                            />
                            {activity.follow_up_notes && (
                              <span className="table-secondary">
                                {activity.follow_up_notes.slice(0, 110)}
                              </span>
                            )}
                          </div>
                        </td>
                        <td>
                          <div className="annual-plan-cell-stack">
                            <input
                              className="annual-plan-cell-input"
                              value={activity.evidence}
                              disabled={!canEdit}
                              maxLength={240}
                              placeholder="Descripción"
                              aria-label={`Evidencia ${rowNumber}`}
                              onChange={(event) =>
                                updateActivity(activity.id, {
                                  evidence: event.target.value,
                                })
                              }
                            />
                            {activity.evidence_path ? (
                              <OpenFileButton
                                bucket="sst-evidence"
                                path={activity.evidence_path}
                                label={activity.evidence_name || 'Abrir PDF'}
                              />
                            ) : (
                              <span className="table-secondary">
                                Sin PDF · súbelo en Editar
                              </span>
                            )}
                          </div>
                        </td>
                        <td>
                          <div className="annual-plan-cell-stack">
                            <input
                              className="annual-plan-cell-input annual-plan-cell-input--number"
                              type="number"
                              min={0}
                              step={1000}
                              value={activity.budget || ''}
                              disabled={!canEdit}
                              placeholder="0"
                              aria-label={`Presupuesto ${rowNumber}`}
                              onChange={(event) =>
                                updateActivity(activity.id, {
                                  budget: Number(event.target.value) || 0,
                                })
                              }
                            />
                            <select
                              className="annual-plan-cell-select"
                              value={activity.status}
                              disabled={!canEdit}
                              aria-label={`Estado ${rowNumber}`}
                              onChange={(event) =>
                                updateActivity(activity.id, {
                                  status: event.target
                                    .value as AnnualPlanStatus,
                                })
                              }
                            >
                              {ANNUAL_PLAN_STATUS_OPTIONS.map((status) => (
                                <option key={status} value={status}>
                                  {status}
                                </option>
                              ))}
                            </select>
                          </div>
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
                    <td colSpan={5}>
                      <strong>Total del plan</strong>{' '}
                      <span className="table-secondary">
                        {stats.total} actividad(es) · {stats.followUpCoverage} %
                        con seguimiento
                      </span>
                    </td>
                    <td>
                      <strong>{CURRENCY.format(stats.budget)}</strong>
                    </td>
                    {canEdit && <td />}
                  </tr>
                </tfoot>
              </table>
            </div>
          )}

          <div className="annual-plan-alignment" role="status">
            <span>
              <strong>{stats.linkedToObjective}</strong> de {stats.total}{' '}
              actividades vinculadas a objetivos 2.2.1
            </span>
            <span>
              <strong>{stats.fromEvaluation}</strong> originadas en la
              evaluación inicial 2.3.1
            </span>
            <span>
              <strong>
                {Math.max(planning.gaps.length - stats.coveredGaps, 0)}
              </strong>{' '}
              brechas sin actividad en el plan
            </span>
            <span>
              <strong>{stats.withObjective}</strong> con objetivo o meta escrita
            </span>
          </div>
        </section>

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
              onChange={(event) =>
                updateMeta('responsible', event.target.value)
              }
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
              onChange={(event) =>
                updateMeta('approved_by', event.target.value)
              }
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
            <span className="table-secondary">
              Usa <strong>Generar desde brechas</strong> arriba de la matriz
              para convertir los hallazgos en actividades.
            </span>
          </div>
        </div>

        <SstPlanningChain
          steps={planning.steps}
          warning={planning.warning}
          loading={planning.isLoading}
          compact
        />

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
                  {form.saving || savingPlan ? 'Guardando…' : 'Guardar avance'}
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
