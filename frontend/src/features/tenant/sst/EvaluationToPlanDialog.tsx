import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { SstSelfAssessmentItem } from '../../api/tenantApi';
import { Alert } from '../../../components/Alert';
import { FullScreenView } from '../../../components/FullScreenView';
import type { AnnualPlanActivity } from './annualPlan';
import {
  buildActivitiesFromGaps,
  planningHref,
  type PolicyObjective,
} from './planning';

const STATUS_LABEL: Record<string, string> = {
  partial: 'Parcial',
  non_compliant: 'No cumple',
  pending: 'Pendiente',
  compliant: 'Cumple',
  not_applicable: 'No aplica',
};

const STATUS_CLASS: Record<string, string> = {
  partial: 'badge badge--self-partial',
  non_compliant: 'badge badge--self-non-compliant',
  pending: 'badge badge--self-pending',
  compliant: 'badge badge--self-compliant',
  not_applicable: 'badge badge--self-na',
};

interface EvaluationToPlanDialogProps {
  open: boolean;
  year: number;
  gaps: SstSelfAssessmentItem[];
  objectives: PolicyObjective[];
  existingActivities: AnnualPlanActivity[];
  defaultResponsible: string;
  onClose: () => void;
  onConfirm: (activities: AnnualPlanActivity[]) => Promise<string | null>;
}

export function EvaluationToPlanDialog({
  open,
  year,
  gaps,
  objectives,
  existingActivities,
  defaultResponsible,
  onClose,
  onConfirm,
}: EvaluationToPlanDialogProps) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [objectiveId, setObjectiveId] = useState('');
  const [responsible, setResponsible] = useState(defaultResponsible);
  const [startDate, setStartDate] = useState(`${year}-01-01`);
  const [endDate, setEndDate] = useState(`${year}-12-31`);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const existingIds = useMemo(
    () =>
      new Set(
        existingActivities
          .map((activity) => activity.source_item_id)
          .filter(Boolean),
      ),
    [existingActivities],
  );

  // Al abrir, selecciona las brechas que aún no tienen actividad en el plan.
  useEffect(() => {
    if (!open) return;
    // oxlint-disable-next-line react/set-state-in-effect
    setSelectedIds(
      new Set(
        gaps.filter((gap) => !existingIds.has(gap.id)).map((gap) => gap.id),
      ),
    );
    setObjectiveId(objectives[0]?.id ?? '');
    setResponsible(defaultResponsible);
    setStartDate(`${year}-01-01`);
    setEndDate(`${year}-12-31`);
    setError(null);
  }, [
    defaultResponsible,
    existingIds,
    gaps,
    objectives,
    open,
    year,
  ]);

  const selectedGaps = useMemo(
    () => gaps.filter((gap) => selectedIds.has(gap.id)),
    [gaps, selectedIds],
  );
  const selectedObjective =
    objectives.find((objective) => objective.id === objectiveId) ?? null;

  function toggleGap(id: string) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleSubmit() {
    setError(null);
    if (!selectedObjective) {
      setError(
        'Selecciona el objetivo del SG-SST al que contribuyen las actividades. Si no existe, créalo primero en 2.2.1.',
      );
      return;
    }
    if (selectedGaps.length === 0) {
      setError('Selecciona al menos una brecha para convertir en actividad.');
      return;
    }
    if (endDate < startDate) {
      setError('La fecha de cierre no puede ser anterior a la fecha de inicio.');
      return;
    }
    const activities = buildActivitiesFromGaps(selectedGaps, {
      year,
      objective: selectedObjective,
      responsible,
      startDate,
      endDate,
      existingActivities,
    });
    if (activities.length === 0) {
      setError('Las brechas seleccionadas ya tienen actividad en el plan anual.');
      return;
    }
    setSaving(true);
    const message = await onConfirm(activities);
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
      title="Convertir brechas en plan anual"
      eyebrow="SST · Evaluación inicial 2.3.1 → Plan Anual 2.4.1"
      onClose={onClose}
      wide
    >
      <div className="form-section evaluation-to-plan">
        <div className="form-section-heading">
          <h3>De la línea base al plan de trabajo</h3>
          <p>
            El artículo 2.2.4.6.16 del Decreto 1072 exige usar la evaluación
            inicial para identificar prioridades y establecer o actualizar el
            plan anual. Cada actividad quedará vinculada a una brecha y a un
            objetivo del SG-SST.
          </p>
        </div>

        {error && (
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        )}
        {objectives.length === 0 && (
          <Alert tone="warning">
            Primero define los objetivos del SG-SST en el estándar 2.2.1. El
            plan debe permitir alcanzar cada objetivo de la política.{' '}
            <Link to={planningHref('2.2.1', year)}>Abrir objetivos</Link>
          </Alert>
        )}
        {gaps.length === 0 && (
          <Alert tone="info">
            No hay brechas parciales o no conformes en la evaluación inicial.
            Puedes completar el plan con actividades de mantenimiento o revisar
            los estándares pendientes de evaluar.
          </Alert>
        )}

        <div className="form-grid form-grid--two evaluation-to-plan__defaults">
          <label className="field field--full">
            <span>Objetivo del SG-SST al que contribuyen las actividades *</span>
            <select
              className="input"
              value={objectiveId}
              disabled={saving || objectives.length === 0}
              onChange={(event) => setObjectiveId(event.target.value)}
            >
              <option value="">Selecciona un objetivo</option>
              {objectives.map((objective) => (
                <option key={objective.id} value={objective.id}>
                  {objective.objective}
                  {objective.target ? ` · Meta ${objective.target}` : ''}
                </option>
              ))}
            </select>
          </label>
          {selectedObjective && (
            <p className="table-secondary field--full">
              Indicador: {selectedObjective.indicator || 'Sin definir'} · Meta:{' '}
              {selectedObjective.target || 'Sin definir'} · Responsable:{' '}
              {selectedObjective.responsible || 'Sin definir'}
            </p>
          )}
          <label className="field">
            <span>Responsable por defecto</span>
            <input
              className="input"
              value={responsible}
              disabled={saving}
              maxLength={160}
              onChange={(event) => setResponsible(event.target.value)}
              placeholder="Responsable SST"
            />
          </label>
          <label className="field">
            <span>Fecha de inicio</span>
            <input
              className="input"
              type="date"
              value={startDate}
              disabled={saving}
              onChange={(event) => setStartDate(event.target.value)}
            />
          </label>
          <label className="field">
            <span>Fecha de cierre</span>
            <input
              className="input"
              type="date"
              value={endDate}
              disabled={saving}
              onChange={(event) => setEndDate(event.target.value)}
            />
          </label>
        </div>

        <div className="evaluation-to-plan__list-head">
          <div>
            <h4>Brechas priorizadas</h4>
            <p className="table-secondary">
              Se ordenan por peso del estándar. Las que ya están en el plan se
              muestran como referencia y no se duplican.
            </p>
          </div>
          <span className="badge badge--sst">
            {selectedGaps.length} de {gaps.length} seleccionadas
          </span>
        </div>

        <div className="evaluation-to-plan__list">
          {gaps.map((gap) => {
            const alreadyInPlan = existingIds.has(gap.id);
            const checked = selectedIds.has(gap.id);
            return (
              <label
                key={gap.id}
                className={`evaluation-to-plan__item${
                  alreadyInPlan ? ' evaluation-to-plan__item--done' : ''
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={saving || alreadyInPlan}
                  onChange={() => toggleGap(gap.id)}
                />
                <span className="evaluation-to-plan__item-body">
                  <span className="evaluation-to-plan__item-title">
                    <span className="badge badge--sst">{gap.code}</span>
                    <strong>{gap.title}</strong>
                    <span className={STATUS_CLASS[gap.status]}>
                      {STATUS_LABEL[gap.status] ?? gap.status}
                    </span>
                    {alreadyInPlan && (
                      <span className="badge badge--self-compliant">
                        Ya en el plan
                      </span>
                    )}
                  </span>
                  <span className="table-secondary">
                    {gap.group_name} · peso {gap.weight}% ·{' '}
                    {gap.responsible || 'Sin responsable asignado'} ·{' '}
                    {gap.due_date || 'Sin fecha compromiso'}
                  </span>
                  {gap.notes && (
                    <span className="table-secondary">
                      Observación: {gap.notes}
                    </span>
                  )}
                </span>
              </label>
            );
          })}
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
            type="button"
            className="button button--primary"
            disabled={
              saving ||
              objectives.length === 0 ||
              selectedGaps.length === 0 ||
              gaps.length === 0
            }
            onClick={() => void handleSubmit()}
          >
            {saving
              ? 'Agregando al plan…'
              : `Agregar ${selectedGaps.length} actividad(es) al plan`}
          </button>
        </div>
      </div>
    </FullScreenView>
  );
}
