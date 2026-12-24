import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../components/Alert';
import { FullScreenView } from '../../../components/FullScreenView';
import { OpenFileButton } from '../OpenFileButton';
import {
  ANNUAL_PLAN_FOLLOW_UP_META,
  ANNUAL_PLAN_MONTHS,
  ANNUAL_PLAN_MONTH_STATE_META,
  ANNUAL_PLAN_STATUS_OPTIONS,
  newAnnualPlanActivity,
  type AnnualPlanActivity,
  type AnnualPlanFollowUp,
  type AnnualPlanMonthState,
  type AnnualPlanStatus,
} from './annualPlan';
import type { PolicyObjective } from './planning';

interface AnnualPlanActivityViewProps {
  open: boolean;
  activity: AnnualPlanActivity | null;
  objectives: PolicyObjective[];
  canEdit: boolean;
  onClose: () => void;
  onSave: (
    activity: AnnualPlanActivity,
    evidenceFile: File | null,
  ) => Promise<string | null>;
}

function nextMonthState(state: AnnualPlanMonthState): AnnualPlanMonthState {
  if (!state) return 'planned';
  if (state === 'planned') return 'done';
  if (state === 'done') return 'missed';
  return '';
}

export function AnnualPlanActivityView({
  open,
  activity,
  objectives,
  canEdit,
  onClose,
  onSave,
}: AnnualPlanActivityViewProps) {
  const [draft, setDraft] = useState<AnnualPlanActivity>(
    () => activity ?? newAnnualPlanActivity(),
  );
  const [customObjective, setCustomObjective] = useState(() => {
    if (!activity || !activity.objective.trim()) return false;
    if (!activity.objective_id) return true;
    return !objectives.some(
      (objective) => objective.id === activity.objective_id,
    );
  });
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const selectedObjective =
    objectives.find((objective) => objective.id === draft.objective_id) ?? null;

  function update<K extends keyof AnnualPlanActivity>(
    key: K,
    value: AnnualPlanActivity[K],
  ) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function toggleMonth(monthKey: string) {
    setDraft((current) => ({
      ...current,
      months: {
        ...current.months,
        [monthKey]: nextMonthState(current.months[monthKey] ?? ''),
      },
    }));
  }

  function updateObjective(value: string) {
    if (value === '__custom__') {
      setCustomObjective(true);
      update('objective_id', '');
      return;
    }
    const objective = objectives.find((item) => item.id === value);
    if (!objective) {
      setCustomObjective(true);
      update('objective_id', '');
      return;
    }
    setCustomObjective(false);
    update('objective_id', objective.id);
    update(
      'objective',
      `${objective.objective}${objective.target ? ` · Meta: ${objective.target}` : ''}`,
    );
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!canEdit) return;
    if (draft.activity.trim().length < 3) {
      setError('Escribe la actividad del plan (mínimo 3 caracteres).');
      return;
    }
    if (draft.responsible.trim().length < 2) {
      setError('Escribe el responsable de la actividad.');
      return;
    }
    if (
      draft.start_date &&
      draft.end_date &&
      draft.end_date < draft.start_date
    ) {
      setError('La fecha fin no puede ser anterior a la fecha de inicio.');
      return;
    }
    if (!ANNUAL_PLAN_MONTHS.some((month) => draft.months[month.key])) {
      setError('Marca al menos un mes del cronograma anual.');
      return;
    }
    setSaving(true);
    const message = await onSave(
      {
        ...draft,
        activity: draft.activity.trim(),
        objective: draft.objective.trim(),
        process: draft.process.trim(),
        responsible: draft.responsible.trim(),
        follow_up_notes: draft.follow_up_notes.trim(),
        evidence: draft.evidence.trim(),
      },
      evidenceFile,
    );
    setSaving(false);
    if (message) {
      setError(message);
      return;
    }
    onClose();
  }

  return (
    <FullScreenView
      open={open}
      title={activity ? 'Editar actividad del plan anual' : 'Nueva actividad del plan anual'}
      eyebrow="SST · Plan Anual de Trabajo · 2.4.1"
      onClose={onClose}
      wide
    >
      <form className="form-section annual-plan-editor" onSubmit={handleSubmit}>
        <div className="form-section-heading">
          <div>
            <h3>Actividad, responsable y cronograma</h3>
            <p>
              Define qué se hará, quién responde y en qué meses del año se
              ejecutará. El seguimiento y la evidencia quedan asociados a esta
              actividad.
            </p>
          </div>
        </div>

        {error && (
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        )}
        {!canEdit && (
          <Alert tone="info">
            El plan está en solo lectura. Necesitas el permiso sst.manage para
            editarlo.
          </Alert>
        )}

        <div className="form-grid form-grid--two">
          <label className="field field--full">
            <span>Actividad *</span>
            <input
              className="input"
              value={draft.activity}
              disabled={!canEdit || saving}
              maxLength={240}
              placeholder="Ej.: Ejecutar el programa anual de capacitación"
              onChange={(event) => update('activity', event.target.value)}
            />
          </label>
          <label className="field field--full">
            <span>Objetivo del SG-SST (2.2.1)</span>
            <select
              className="input"
              value={
                selectedObjective
                  ? selectedObjective.id
                  : customObjective
                    ? '__custom__'
                    : ''
              }
              disabled={!canEdit || saving}
              onChange={(event) => updateObjective(event.target.value)}
            >
              <option value="">Selecciona el objetivo que contribuye</option>
              {objectives.map((objective) => (
                <option key={objective.id} value={objective.id}>
                  {objective.objective}
                  {objective.target ? ` · Meta ${objective.target}` : ''}
                </option>
              ))}
              <option value="__custom__">Otro / objetivo libre</option>
            </select>
            {objectives.length === 0 && (
              <span className="table-secondary">
                No hay objetivos definidos en 2.2.1.{' '}
                <Link to="/app/sst?seccion=estandares&estandar=2.2.1&tab=registro">
                  Crear objetivos
                </Link>
              </span>
            )}
            {selectedObjective && (
              <span className="table-secondary annual-plan-objective-hint">
                Indicador: {selectedObjective.indicator || 'Sin definir'} ·
                Meta: {selectedObjective.target || 'Sin definir'} · Responsable:{' '}
                {selectedObjective.responsible || 'Sin definir'}
              </span>
            )}
          </label>
          {(customObjective || objectives.length === 0) && (
            <label className="field field--full">
              <span>Objetivo o meta escrita</span>
              <textarea
                className="input"
                rows={2}
                value={draft.objective}
                disabled={!canEdit || saving}
                maxLength={1200}
                placeholder="Ej.: Cubrir al menos el 80 % de los trabajadores durante el año."
                onChange={(event) => update('objective', event.target.value)}
              />
            </label>
          )}
          <label className="field">
            <span>Proceso, área o sede</span>
            <input
              className="input"
              value={draft.process}
              disabled={!canEdit || saving}
              maxLength={160}
              placeholder="Ej.: Gestión Humana · Sede principal"
              onChange={(event) => update('process', event.target.value)}
            />
          </label>
          <label className="field">
            <span>Responsable *</span>
            <input
              className="input"
              value={draft.responsible}
              disabled={!canEdit || saving}
              maxLength={160}
              placeholder="Ej.: Responsable SST o Talento Humano"
              onChange={(event) => update('responsible', event.target.value)}
            />
          </label>
          <label className="field">
            <span>Fecha de inicio</span>
            <input
              className="input"
              type="date"
              value={draft.start_date}
              disabled={!canEdit || saving}
              onChange={(event) => update('start_date', event.target.value)}
            />
          </label>
          <label className="field">
            <span>Fecha de fin</span>
            <input
              className="input"
              type="date"
              value={draft.end_date}
              disabled={!canEdit || saving}
              onChange={(event) => update('end_date', event.target.value)}
            />
          </label>
          <label className="field">
            <span>Presupuesto asignado (COP)</span>
            <input
              className="input"
              type="number"
              min={0}
              step={1000}
              value={draft.budget || ''}
              disabled={!canEdit || saving}
              onChange={(event) =>
                update('budget', Number(event.target.value) || 0)
              }
            />
          </label>
          <label className="field">
            <span>Estado de la actividad</span>
            <select
              className="input"
              value={draft.status}
              disabled={!canEdit || saving}
              onChange={(event) =>
                update('status', event.target.value as AnnualPlanStatus)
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

        {draft.source_item_id && (
          <Alert tone="info">
            Actividad originada en la evaluación inicial 2.3.1 · estándar{' '}
            <strong>{draft.source_standard_code}</strong>. Conserva esta
            trazabilidad para demostrar que el plan responde a las brechas
            priorizadas.
          </Alert>
        )}

        <div className="annual-plan-editor__section">
          <div className="annual-plan-editor__section-head">
            <div>
              <h4>Cronograma mensual</h4>
              <p className="table-secondary">
                Haz clic en cada mes para cambiar entre planificado, ejecutado y
                no ejecutado.
              </p>
            </div>
            <div className="annual-plan-legend">
              {Object.entries(ANNUAL_PLAN_MONTH_STATE_META).map(
                ([state, meta]) => (
                  <span key={state} className="annual-plan-legend__item">
                    <i className={`annual-plan-month-cell ${meta.className}`} />
                    {meta.label}
                  </span>
                ),
              )}
            </div>
          </div>
          <div className="annual-plan-month-picker">
            {ANNUAL_PLAN_MONTHS.map((month) => {
              const state = draft.months[month.key] ?? '';
              const meta = state
                ? ANNUAL_PLAN_MONTH_STATE_META[state]
                : null;
              return (
                <button
                  key={month.key}
                  type="button"
                  disabled={!canEdit || saving}
                  className={`annual-plan-month-picker__item${meta ? ` ${meta.className}` : ''}`}
                  onClick={() => toggleMonth(month.key)}
                  aria-label={`${month.label}: ${meta?.label ?? 'sin programar'}`}
                  title={`${month.label}: ${meta?.label ?? 'sin programar'}`}
                >
                  <strong>{month.short}</strong>
                  <span>{meta?.label ?? 'Sin programar'}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="annual-plan-editor__section">
          <div className="annual-plan-editor__section-head">
            <div>
              <h4>Seguimiento</h4>
              <p className="table-secondary">
                Registra si el seguimiento se realizó, la fecha y las
                observaciones. Esto permite demostrar el control mensual del
                plan.
              </p>
            </div>
          </div>
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>¿Se realizó el seguimiento?</span>
              <select
                className="input"
                value={draft.follow_up}
                disabled={!canEdit || saving}
                onChange={(event) =>
                  update('follow_up', event.target.value as AnnualPlanFollowUp)
                }
              >
                {Object.entries(ANNUAL_PLAN_FOLLOW_UP_META).map(
                  ([value, meta]) => (
                    <option key={value} value={value}>
                      {meta.label}
                    </option>
                  ),
                )}
              </select>
            </label>
            <label className="field">
              <span>Fecha del seguimiento</span>
              <input
                className="input"
                type="date"
                value={draft.follow_up_date}
                disabled={!canEdit || saving}
                onChange={(event) =>
                  update('follow_up_date', event.target.value)
                }
              />
            </label>
            <label className="field field--full">
              <span>Observaciones del seguimiento</span>
              <textarea
                className="input"
                rows={3}
                value={draft.follow_up_notes}
                disabled={!canEdit || saving}
                maxLength={2000}
                placeholder="Avances, compromisos, causas de atraso y próximos pasos."
                onChange={(event) =>
                  update('follow_up_notes', event.target.value)
                }
              />
            </label>
          </div>
        </div>

        <div className="annual-plan-editor__section">
          <div className="annual-plan-editor__section-head">
            <div>
              <h4>Evidencia de la actividad</h4>
              <p className="table-secondary">
                Describe el soporte y adjunta el PDF firmado o el registro que
                demuestra la ejecución.
              </p>
            </div>
          </div>
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Descripción de la evidencia</span>
              <input
                className="input"
                value={draft.evidence}
                disabled={!canEdit || saving}
                maxLength={240}
                placeholder="Ej.: Acta, lista de asistencia, certificado o informe."
                onChange={(event) => update('evidence', event.target.value)}
              />
            </label>
            <label className="field">
              <span>PDF de evidencia</span>
              <input
                className="input"
                type="file"
                accept="application/pdf"
                disabled={!canEdit || saving}
                onChange={(event) =>
                  setEvidenceFile(event.target.files?.[0] ?? null)
                }
              />
            </label>
            {draft.evidence_path && (
              <div className="field field--full">
                <span>Evidencia cargada</span>
                <div className="annual-plan-evidence-current">
                  <span>
                    {draft.evidence_name || 'Evidencia de la actividad'}
                  </span>
                  <div className="row-actions">
                    <OpenFileButton
                      bucket="sst-evidence"
                      path={draft.evidence_path}
                      label="Abrir PDF"
                    />
                    {canEdit && (
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        disabled={saving}
                        onClick={() =>
                          setDraft((current) => ({
                            ...current,
                            evidence_path: '',
                            evidence_name: '',
                          }))
                        }
                      >
                        Quitar referencia
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
            {evidenceFile && (
              <div className="field field--full">
                <span>Nuevo archivo seleccionado</span>
                <span className="table-secondary">{evidenceFile.name}</span>
              </div>
            )}
          </div>
        </div>

        <div className="form-actions">
          <button
            type="button"
            className="button button--ghost"
            onClick={onClose}
            disabled={saving}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="button button--primary"
            data-standard-save="primary"
            disabled={!canEdit || saving}
          >
            {saving ? 'Guardando actividad…' : 'Guardar actividad'}
          </button>
        </div>
      </form>
    </FullScreenView>
  );
}
