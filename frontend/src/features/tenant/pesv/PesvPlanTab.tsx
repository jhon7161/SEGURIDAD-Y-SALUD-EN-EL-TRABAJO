import { useEffect, useState } from 'react';
import { Alert } from '../../../components/Alert';
import { FullScreenView } from '../../../components/FullScreenView';
import { queryErrorMessage } from '../../../lib/api';
import { confirmAction } from '../../../lib/confirm';
import {
  useCreatePesvActivityMutation,
  useDeletePesvActivityMutation,
  useGetPesvPlanQuery,
  useSavePesvPlanMutation,
  useUpdatePesvActivityMutation,
  type PesvPlan,
  type PesvPlanActivity,
} from '../../api/tenantApi';
import { OpenFileButton } from '../OpenFileButton';
import {
  ACTIVITY_COMPONENT_LABELS,
  ACTIVITY_STATUS_LABELS,
  PLAN_STATUS_LABELS,
  formatCurrency,
  formatDateShort,
  usePesvUpload,
} from './pesvUi';

interface PlanForm {
  title: string;
  status: PesvPlan['status'];
  responsible_name: string;
  leader_name: string;
  budget_cop: string;
  start_date: string;
  end_date: string;
  approved_at: string;
  approval_act_number: string;
  methodology: string;
  scope: string;
  policy: string;
  objectives: string;
  notes: string;
}

function emptyPlanForm(year: number): PlanForm {
  return {
    title: `Plan Estratégico de Seguridad Vial ${year}`,
    status: 'draft',
    responsible_name: '',
    leader_name: '',
    budget_cop: '0',
    start_date: `${year}-01-01`,
    end_date: `${year}-12-31`,
    approved_at: '',
    approval_act_number: '',
    methodology: 'Resolución 40595 de 2022',
    scope: '',
    policy: '',
    objectives: '',
    notes: '',
  };
}

function planToForm(plan: PesvPlan): PlanForm {
  return {
    title: plan.title,
    status: plan.status,
    responsible_name: plan.responsible_name ?? '',
    leader_name: plan.leader_name ?? '',
    budget_cop: String(plan.budget_cop ?? 0),
    start_date: plan.start_date ?? '',
    end_date: plan.end_date ?? '',
    approved_at: plan.approved_at ?? '',
    approval_act_number: plan.approval_act_number ?? '',
    methodology: plan.methodology ?? '',
    scope: plan.scope ?? '',
    policy: plan.policy ?? '',
    objectives: plan.objectives ?? '',
    notes: plan.notes ?? '',
  };
}

interface ActivityForm {
  component: PesvPlanActivity['component'];
  title: string;
  description: string;
  responsible_name: string;
  due_date: string;
  budget_cop: string;
  status: PesvPlanActivity['status'];
  progress: string;
  notes: string;
  file: File | null;
}

function emptyActivityForm(year: number): ActivityForm {
  return {
    component: 'implementacion',
    title: '',
    description: '',
    responsible_name: '',
    due_date: `${year}-06-30`,
    budget_cop: '0',
    status: 'pending',
    progress: '0',
    notes: '',
    file: null,
  };
}

export function PesvPlanTab({
  year,
  canManage,
}: {
  year: number;
  canManage: boolean;
}) {
  const planQuery = useGetPesvPlanQuery({ year });
  const [savePlan, saveState] = useSavePesvPlanMutation();
  const [createActivity, createState] = useCreatePesvActivityMutation();
  const [updateActivity, updateState] = useUpdatePesvActivityMutation();
  const [deleteActivity] = useDeletePesvActivityMutation();
  const uploadFile = usePesvUpload();

  const [form, setForm] = useState<PlanForm>(() => emptyPlanForm(year));
  const [planFile, setPlanFile] = useState<File | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activityOpen, setActivityOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<PesvPlanActivity | null>(null);
  const [activityForm, setActivityForm] = useState<ActivityForm>(() => emptyActivityForm(year));
  const [activityError, setActivityError] = useState<string | null>(null);

  useEffect(() => {
    const plan = planQuery.data?.plan;
    setForm(plan ? planToForm(plan) : emptyPlanForm(year));
    setPlanFile(null);
    setNotice(null);
    setError(null);
  }, [year, planQuery.data?.plan?.id, planQuery.data?.plan?.updated_at]);

  async function handleSavePlan(event: React.FormEvent) {
    event.preventDefault();
    setNotice(null);
    setError(null);
    if (form.title.trim().length < 3) {
      setError('Escribe un título de al menos 3 caracteres.');
      return;
    }
    try {
      let evidencePath = planQuery.data?.plan?.evidence_path ?? null;
      let evidenceName = planQuery.data?.plan?.evidence_name ?? null;
      if (planFile) {
        const uploaded = await uploadFile(planFile);
        evidencePath = uploaded.path;
        evidenceName = uploaded.name;
      }
      await savePlan({
        year,
        title: form.title.trim(),
        status: form.status,
        responsible_name: form.responsible_name.trim() || null,
        leader_name: form.leader_name.trim() || null,
        budget_cop: Number(form.budget_cop) || 0,
        start_date: form.start_date || null,
        end_date: form.end_date || null,
        approved_at: form.approved_at || null,
        approval_act_number: form.approval_act_number.trim() || null,
        methodology: form.methodology.trim() || null,
        scope: form.scope.trim() || null,
        policy: form.policy.trim() || null,
        objectives: form.objectives.trim() || null,
        notes: form.notes.trim() || null,
        evidence_path: evidencePath,
        evidence_name: evidenceName,
      }).unwrap();
      setPlanFile(null);
      setNotice('Plan PESV guardado. El registro de gestión SST y el calendario quedan sincronizados.');
    } catch (saveError) {
      setError(queryErrorMessage(saveError, 'No se pudo guardar el Plan PESV.'));
    }
  }

  function openCreateActivity() {
    setEditingActivity(null);
    setActivityForm(emptyActivityForm(year));
    setActivityError(null);
    setActivityOpen(true);
  }

  function openEditActivity(activity: PesvPlanActivity) {
    setEditingActivity(activity);
    setActivityForm({
      component: activity.component,
      title: activity.title,
      description: activity.description ?? '',
      responsible_name: activity.responsible_name ?? '',
      due_date: activity.due_date ?? '',
      budget_cop: String(activity.budget_cop ?? 0),
      status: activity.status,
      progress: String(activity.progress ?? 0),
      notes: activity.notes ?? '',
      file: null,
    });
    setActivityError(null);
    setActivityOpen(true);
  }

  async function handleActivitySubmit(event: React.FormEvent) {
    event.preventDefault();
    setActivityError(null);
    if (activityForm.title.trim().length < 3) {
      setActivityError('Escribe un título de al menos 3 caracteres.');
      return;
    }
    try {
      let evidencePath = editingActivity?.evidence_path ?? null;
      let evidenceName = editingActivity?.evidence_name ?? null;
      if (activityForm.file) {
        const uploaded = await uploadFile(activityForm.file);
        evidencePath = uploaded.path;
        evidenceName = uploaded.name;
      }
      const body = {
        component: activityForm.component,
        title: activityForm.title.trim(),
        description: activityForm.description.trim() || null,
        responsible_name: activityForm.responsible_name.trim() || null,
        due_date: activityForm.due_date || null,
        budget_cop: Number(activityForm.budget_cop) || 0,
        status: activityForm.status,
        progress:
          activityForm.status === 'done'
            ? 100
            : Math.min(100, Math.max(0, Number(activityForm.progress) || 0)),
        evidence_path: evidencePath,
        evidence_name: evidenceName,
        notes: activityForm.notes.trim() || null,
      };
      if (editingActivity) {
        await updateActivity({ id: editingActivity.id, body }).unwrap();
        setNotice('Actividad del Plan PESV actualizada.');
      } else {
        await createActivity({ ...body, year }).unwrap();
        setNotice('Actividad agregada al Plan PESV.');
      }
      setActivityOpen(false);
      setEditingActivity(null);
    } catch (submitError) {
      setActivityError(
        queryErrorMessage(submitError, 'No se pudo guardar la actividad del plan.'),
      );
    }
  }

  async function handleDeleteActivity(activity: PesvPlanActivity) {
    if (!(await confirmAction(`¿Eliminar la actividad "${activity.title}" del Plan PESV?`))) {
      return;
    }
    setError(null);
    try {
      await deleteActivity(activity.id).unwrap();
      setNotice('Actividad eliminada del Plan PESV.');
    } catch (deleteError) {
      setError(queryErrorMessage(deleteError, 'No se pudo eliminar la actividad.'));
    }
  }

  const plan = planQuery.data?.plan ?? null;
  const activities = planQuery.data?.activities ?? [];
  const progress = planQuery.data?.progress ?? { total: 0, done: 0, in_progress: 0, pending: 0, pct: 0 };
  const saving = saveState.isLoading;
  const saveActivityLoading = createState.isLoading || updateState.isLoading;

  if (planQuery.isLoading) {
    return (
      <div className="compliance-loading" role="status">
        <span className="spinner" aria-hidden="true" />
        Cargando Plan PESV…
      </div>
    );
  }
  if (planQuery.isError) {
    return (
      <Alert tone="error" title="No se pudo cargar el Plan PESV">
        <p>{queryErrorMessage(planQuery.error, 'Intenta nuevamente.')}</p>
        <button
          type="button"
          className="button button--ghost button--small"
          onClick={() => void planQuery.refetch()}
        >
          Reintentar
        </button>
      </Alert>
    );
  }

  return (
    <div className="pesv-tab-stack">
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
      {!canManage && (
        <Alert tone="info">
          Modo consulta: necesitas <code>pesv.manage</code> o{' '}
          <code>sst.manage</code> para modificar el plan.
        </Alert>
      )}

      <form className="panel compliance-panel pesv-form" onSubmit={handleSavePlan}>
        <div className="panel-header">
          <div>
            <span className="eyebrow">Plan Estratégico de Seguridad Vial</span>
            <h2>Plan y alcance de la vigencia {year}</h2>
            <p>
              El plan aprobado se refleja automáticamente en el registro
              condicional PESV de gestión SST y en los estándares 2.4.1, 2.7.1 y
              6.1.1.
            </p>
          </div>
          <span className={`badge ${plan ? 'badge--comp-done' : 'badge--comp-pending'}`}>
            {plan ? PLAN_STATUS_LABELS[plan.status] ?? plan.status : 'Sin guardar'}
          </span>
        </div>

        <fieldset className="pesv-fieldset" disabled={!canManage || saving}>
          <legend>1. Identificación y responsables</legend>
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Título del plan *</span>
              <input
                className="input"
                value={form.title}
                maxLength={240}
                onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
              />
            </label>
            <label className="field">
              <span>Estado</span>
              <select
                className="input"
                value={form.status}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    status: event.target.value as PlanForm['status'],
                  }))
                }
              >
                {(Object.keys(PLAN_STATUS_LABELS) as Array<PesvPlan['status']>).map((value) => (
                  <option key={value} value={value}>
                    {PLAN_STATUS_LABELS[value]}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Responsable PESV</span>
              <input
                className="input"
                value={form.responsible_name}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, responsible_name: event.target.value }))
                }
                placeholder="Ej. Coordinación SST"
              />
            </label>
            <label className="field">
              <span>Líder o aprobador</span>
              <input
                className="input"
                value={form.leader_name}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, leader_name: event.target.value }))
                }
                placeholder="Ej. Gerencia General"
              />
            </label>
            <label className="field">
              <span>Presupuesto PESV (COP)</span>
              <input
                className="input"
                type="number"
                min={0}
                value={form.budget_cop}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, budget_cop: event.target.value }))
                }
              />
            </label>
            <label className="field">
              <span>Metodología</span>
              <input
                className="input"
                value={form.methodology}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, methodology: event.target.value }))
                }
                placeholder="Resolución 40595 de 2022"
              />
            </label>
            <label className="field">
              <span>Inicio de vigencia</span>
              <input
                className="input"
                type="date"
                value={form.start_date}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, start_date: event.target.value }))
                }
              />
            </label>
            <label className="field">
              <span>Fin de vigencia</span>
              <input
                className="input"
                type="date"
                value={form.end_date}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, end_date: event.target.value }))
                }
              />
            </label>
            <label className="field">
              <span>Fecha de aprobación</span>
              <input
                className="input"
                type="date"
                value={form.approved_at}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, approved_at: event.target.value }))
                }
              />
            </label>
            <label className="field">
              <span>Número de acta o aprobación</span>
              <input
                className="input"
                value={form.approval_act_number}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    approval_act_number: event.target.value,
                  }))
                }
                placeholder="Ej. ACTA-PESV-2026-01"
              />
            </label>
          </div>
        </fieldset>

        <fieldset className="pesv-fieldset" disabled={!canManage || saving}>
          <legend>2. Diagnóstico, política y objetivos</legend>
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Alcance</span>
              <textarea
                className="input"
                rows={3}
                value={form.scope}
                onChange={(event) => setForm((prev) => ({ ...prev, scope: event.target.value }))}
                placeholder="Sedes, vehículos, conductores, rutas y actores cubiertos."
              />
            </label>
            <label className="field">
              <span>Política de seguridad vial</span>
              <textarea
                className="input"
                rows={3}
                value={form.policy}
                onChange={(event) => setForm((prev) => ({ ...prev, policy: event.target.value }))}
                placeholder="Compromiso de la alta dirección con la movilidad segura."
              />
            </label>
            <label className="field" style={{ gridColumn: '1 / -1' }}>
              <span>Objetivos y metas</span>
              <textarea
                className="input"
                rows={3}
                value={form.objectives}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, objectives: event.target.value }))
                }
                placeholder="Objetivos medibles de siniestralidad, capacitación, documentación y cultura vial."
              />
            </label>
            <label className="field" style={{ gridColumn: '1 / -1' }}>
              <span>Observaciones del plan</span>
              <textarea
                className="input"
                rows={2}
                value={form.notes}
                onChange={(event) => setForm((prev) => ({ ...prev, notes: event.target.value }))}
              />
            </label>
          </div>
        </fieldset>

        <fieldset className="pesv-fieldset" disabled={!canManage || saving}>
          <legend>3. Evidencia del plan</legend>
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>PESV aprobado o acta (PDF, imagen · máx. 10 MB)</span>
              <input
                className="input"
                type="file"
                accept="application/pdf,image/png,image/jpeg,image/webp"
                onChange={(event) => setPlanFile(event.target.files?.[0] ?? null)}
              />
              <span className="form-note">
                {plan?.evidence_name
                  ? `Evidencia actual: ${plan.evidence_name}. Subir otro archivo la reemplaza.`
                  : 'Adjunta el documento aprobado del PESV o su acta de aprobación.'}
              </span>
            </label>
            {plan?.evidence_path && (
              <div className="field">
                <span>Evidencia registrada</span>
                <OpenFileButton
                  bucket="sst-evidence"
                  path={plan.evidence_path}
                  label="Abrir evidencia"
                  onError={setError}
                />
              </div>
            )}
          </div>
        </fieldset>

        <div className="compliance-step-actions">
          <span className="table-secondary">
            {plan
              ? `Plan creado el ${formatDateShort(plan.created_at)} · Presupuesto ${formatCurrency(plan.budget_cop)}`
              : `El plan de ${year} se creará al guardar.`}
          </span>
          <button
            type="submit"
            className="button button--primary"
            disabled={!canManage || saving}
          >
            {saving ? 'Guardando plan…' : 'Guardar plan PESV'}
          </button>
        </div>
      </form>

      <section className="panel compliance-panel" aria-labelledby="pesv-plan-activities-title">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Actividades del plan</span>
            <h2 id="pesv-plan-activities-title">Cronograma y presupuesto</h2>
            <p>
              {progress.done} de {progress.total} actividades cumplidas ·{' '}
              {progress.in_progress} en progreso · {progress.pending} pendientes.
            </p>
          </div>
          {canManage && (
            <button
              type="button"
              className="button button--primary button--small"
              onClick={openCreateActivity}
            >
              Nueva actividad
            </button>
          )}
        </div>
        <div className="pesv-inline-progress">
          <div
            className="compliance-progress"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress.pct}
            aria-label="Avance de actividades del plan"
          >
            <span style={{ width: `${progress.pct}%` }} />
          </div>
          <strong>{progress.pct}%</strong>
        </div>
        {activities.length === 0 ? (
          <div className="empty-state empty-state--compact">
            <h3>Sin actividades registradas</h3>
            <p>Agrega las actividades de diagnóstico, planeación, implementación y seguimiento.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table compliance-table pesv-table">
              <thead>
                <tr>
                  <th>Actividad</th>
                  <th>Componente</th>
                  <th>Responsable</th>
                  <th>Vence</th>
                  <th>Presupuesto</th>
                  <th>Estado / avance</th>
                  <th>Evidencia</th>
                  {canManage && <th>Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {activities.map((activity) => (
                  <tr key={activity.id}>
                    <td>
                      <div className="table-primary">{activity.title}</div>
                      {activity.description && (
                        <div className="table-secondary">{activity.description}</div>
                      )}
                    </td>
                    <td>{ACTIVITY_COMPONENT_LABELS[activity.component] ?? activity.component}</td>
                    <td>{activity.responsible_name ?? 'Sin asignar'}</td>
                    <td>{formatDateShort(activity.due_date)}</td>
                    <td>{formatCurrency(activity.budget_cop)}</td>
                    <td>
                      <span className={`badge ${activity.status === 'done' ? 'badge--comp-done' : activity.status === 'in_progress' ? 'badge--comp-progress' : 'badge--comp-pending'}`}>
                        {ACTIVITY_STATUS_LABELS[activity.status] ?? activity.status}
                      </span>
                      <div className="table-secondary">{activity.progress}%</div>
                    </td>
                    <td>
                      {activity.evidence_path ? (
                        <OpenFileButton
                          bucket="sst-evidence"
                          path={activity.evidence_path}
                          label="Abrir"
                          onError={setError}
                        />
                      ) : (
                        <span className="table-secondary">Sin soporte</span>
                      )}
                    </td>
                    {canManage && (
                      <td>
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
                            onClick={() => void handleDeleteActivity(activity)}
                          >
                            Eliminar
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <FullScreenView
        open={activityOpen}
        title={editingActivity ? 'Editar actividad PESV' : 'Nueva actividad PESV'}
        eyebrow={`Plan PESV · ${year}`}
        onClose={() => {
          setActivityOpen(false);
          setEditingActivity(null);
        }}
      >
        <form className="form-section" onSubmit={handleActivitySubmit}>
          {activityError && (
            <Alert tone="error" onClose={() => setActivityError(null)}>
              {activityError}
            </Alert>
          )}
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Componente metodológico</span>
              <select
                className="input"
                value={activityForm.component}
                onChange={(event) =>
                  setActivityForm((prev) => ({
                    ...prev,
                    component: event.target.value as ActivityForm['component'],
                  }))
                }
              >
                {Object.entries(ACTIVITY_COMPONENT_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Estado</span>
              <select
                className="input"
                value={activityForm.status}
                onChange={(event) =>
                  setActivityForm((prev) => ({
                    ...prev,
                    status: event.target.value as ActivityForm['status'],
                    progress:
                      event.target.value === 'done'
                        ? '100'
                        : prev.progress,
                  }))
                }
              >
                {Object.entries(ACTIVITY_STATUS_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field" style={{ gridColumn: '1 / -1' }}>
              <span>Título de la actividad *</span>
              <input
                className="input"
                value={activityForm.title}
                maxLength={240}
                onChange={(event) =>
                  setActivityForm((prev) => ({ ...prev, title: event.target.value }))
                }
                placeholder="Ej. Capacitación en manejo defensivo"
              />
            </label>
            <label className="field" style={{ gridColumn: '1 / -1' }}>
              <span>Descripción</span>
              <textarea
                className="input"
                rows={3}
                value={activityForm.description}
                onChange={(event) =>
                  setActivityForm((prev) => ({ ...prev, description: event.target.value }))
                }
              />
            </label>
            <label className="field">
              <span>Responsable</span>
              <input
                className="input"
                value={activityForm.responsible_name}
                onChange={(event) =>
                  setActivityForm((prev) => ({
                    ...prev,
                    responsible_name: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Fecha objetivo</span>
              <input
                className="input"
                type="date"
                value={activityForm.due_date}
                onChange={(event) =>
                  setActivityForm((prev) => ({ ...prev, due_date: event.target.value }))
                }
              />
            </label>
            <label className="field">
              <span>Presupuesto (COP)</span>
              <input
                className="input"
                type="number"
                min={0}
                value={activityForm.budget_cop}
                onChange={(event) =>
                  setActivityForm((prev) => ({ ...prev, budget_cop: event.target.value }))
                }
              />
            </label>
            <label className="field">
              <span>Avance (%)</span>
              <input
                className="input"
                type="number"
                min={0}
                max={100}
                value={activityForm.progress}
                disabled={activityForm.status === 'done'}
                onChange={(event) =>
                  setActivityForm((prev) => ({ ...prev, progress: event.target.value }))
                }
              />
            </label>
            <label className="field" style={{ gridColumn: '1 / -1' }}>
              <span>Evidencia (PDF o imagen · máx. 10 MB)</span>
              <input
                className="input"
                type="file"
                accept="application/pdf,image/png,image/jpeg,image/webp"
                onChange={(event) =>
                  setActivityForm((prev) => ({
                    ...prev,
                    file: event.target.files?.[0] ?? null,
                  }))
                }
              />
              {editingActivity?.evidence_name && (
                <span className="form-note">Actual: {editingActivity.evidence_name}</span>
              )}
            </label>
            <label className="field" style={{ gridColumn: '1 / -1' }}>
              <span>Notas</span>
              <textarea
                className="input"
                rows={2}
                value={activityForm.notes}
                onChange={(event) =>
                  setActivityForm((prev) => ({ ...prev, notes: event.target.value }))
                }
              />
            </label>
          </div>
          <div className="compliance-step-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={() => {
                setActivityOpen(false);
                setEditingActivity(null);
              }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="button button--primary"
              disabled={saveActivityLoading}
            >
              {saveActivityLoading
                ? 'Guardando…'
                : editingActivity
                  ? 'Guardar actividad'
                  : 'Agregar actividad'}
            </button>
          </div>
        </form>
      </FullScreenView>
    </div>
  );
}
