import { MasterPicker } from '../sst/MasterBoard';
import { scenarios } from '../sst/prevention';
import { useEffect, useState } from 'react';
import { FullScreenView } from '../../../components/FullScreenView';
import { queryErrorMessage } from '../../../lib/api';
import {
  useCreateEmergencyPlanMutation,
  useUpdateEmergencyPlanMutation,
  type EmergencyPlan,
  type EmergencyPlanStatus,
} from '../../api/tenantApi';

interface SiteOption {
  id: string;
  name: string;
}

interface EmergencyPlanDialogProps {
  open: boolean;
  plan: EmergencyPlan | null;
  sites: SiteOption[];
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function EmergencyPlanDialog({
  open,
  plan,
  sites,
  onClose,
  onSaved,
}: EmergencyPlanDialogProps) {
  const [createPlan, { isLoading: creating }] =
    useCreateEmergencyPlanMutation();
  const [updatePlan, { isLoading: updating }] =
    useUpdateEmergencyPlanMutation();
  const [siteId, setSiteId] = useState('');
  const [title, setTitle] = useState('Plan de emergencias');
  const [version, setVersion] = useState('1.0');
  const [status, setStatus] = useState<EmergencyPlanStatus>('draft');
  const [effectiveDate, setEffectiveDate] = useState('');
  const [reviewDate, setReviewDate] = useState('');
  const [scope, setScope] = useState('');
  const [objectives, setObjectives] = useState('');
  const [responsibilities, setResponsibilities] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSiteId(plan?.site_id ?? sites[0]?.id ?? '');
    setTitle(plan?.title ?? 'Plan de emergencias');
    setVersion(plan?.version ?? '1.0');
    setStatus(plan?.status ?? 'draft');
    setEffectiveDate(plan?.effective_date ?? '');
    setReviewDate(plan?.review_date ?? '');
    setScope(plan?.scope ?? '');
    setObjectives(plan?.objectives ?? '');
    setResponsibilities(plan?.responsibilities ?? '');
    setNotes(plan?.notes ?? '');
  }, [open, plan, sites]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const body = {
      site_id: siteId,
      title: title.trim(),
      version: version.trim(),
      status,
      scope: scope.trim() || null,
      objectives: objectives.trim() || null,
      responsibilities: responsibilities.trim() || null,
      effective_date: effectiveDate || null,
      review_date: reviewDate || null,
      notes: notes.trim() || null,
    };
    try {
      if (plan) {
        await updatePlan({ id: plan.id, body }).unwrap();
        onSaved('Plan de emergencias actualizado.');
      } else {
        await createPlan(body).unwrap();
        onSaved('Plan de emergencias creado.');
      }
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo guardar el plan.'));
    }
  }

  return (
    <FullScreenView
      open={open}
      title={plan ? 'Editar plan de emergencias' : 'Nuevo plan de emergencias'}
      eyebrow="SST · Emergencias"
      wide
      onClose={onClose}
    >
      <form className="form" onSubmit={handleSubmit}>
        <div className="form-grid form-grid--three">
          <label className="field">
            <span>Sede</span>
            <select
              className="input"
              value={siteId}
              onChange={(event) => setSiteId(event.target.value)}
              required
            >
              <option value="">Selecciona…</option>
              {sites.map((site) => (
                <option key={site.id} value={site.id}>
                  {site.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Título</span>
            <input
              className="input"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
            />
          </label>
          <label className="field">
            <span>Versión</span>
            <input
              className="input"
              value={version}
              onChange={(event) => setVersion(event.target.value)}
              required
            />
          </label>
          <label className="field">
            <span>Estado</span>
            <select
              className="input"
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as EmergencyPlanStatus)
              }
            >
              <option value="draft">Borrador</option>
              <option value="approved">Aprobado</option>
              <option value="active">Vigente</option>
              <option value="archived">Archivado</option>
            </select>
          </label>
          <label className="field">
            <span>Vigencia desde</span>
            <input
              className="input"
              type="date"
              value={effectiveDate}
              onChange={(event) => setEffectiveDate(event.target.value)}
            />
          </label>
          <label className="field">
            <span>Próxima revisión</span>
            <input
              className="input"
              type="date"
              value={reviewDate}
              onChange={(event) => setReviewDate(event.target.value)}
            />
          </label>
        </div>
        <label className="field">
          <span>Alcance</span>
          <textarea
            className="input textarea"
            value={scope}
            onChange={(event) => setScope(event.target.value)}
            maxLength={4000}
          />
        </label>
        <label className="field">
          <span>Objetivos</span>
          <textarea
            className="input textarea"
            value={objectives}
            onChange={(event) => setObjectives(event.target.value)}
            maxLength={4000}
          />
        </label>
        <MasterPicker
          mode="plan"
          apply={(item) => {
            const marker = '[' + item.code + ']';
            if (responsibilities.includes(marker))
              return 'Esta amenaza ya figura en el plan. Edita sus acciones en el formulario.';
            const next = [
              responsibilities,
              marker + ' ' + item.title + ' · Responsable por definir',
              item.steps,
            ]
              .filter(Boolean)
              .join('\n');
            if (next.length > 8000)
              return 'No hay espacio para la ficha completa. Resume las acciones antes de añadir otra amenaza.';
            setResponsibilities(next);
            return 'Acciones cargadas. Ajusta responsables, recursos y procedimientos para esta sede antes de guardar.';
          }}
        />
        <label className="field">
          <span>
            Responsabilidades y acciones por amenaza · {responsibilities.length}
            /8000
          </span>
          <textarea
            className="input textarea"
            rows={9}
            value={responsibilities}
            onChange={(event) => setResponsibilities(event.target.value)}
            maxLength={8000}
          />
        </label>
        <label className="field">
          <span>Amenazas de la sede · guía opcional</span>
          <select
            className="input"
            value=""
            onChange={(e) => {
              const entry = scenarios.find(([name]) => name === e.target.value);
              if (entry)
                setNotes((previous) =>
                  [previous, entry.join(' — ')].filter(Boolean).join('\n'),
                );
            }}
          >
            <option value="">Añadir una medida propuesta a las notas…</option>
            {scenarios.map(([name, measure]) => (
              <option
                key={name}
                value={name}
                disabled={
                  notes.includes(name + ' — ') ||
                  notes.length + name.length + measure.length + 4 > 2000
                }
              >
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Notas · {notes.length}/2000</span>
          <small>
            Incluye amenazas propias, vulnerabilidad, recursos y responsables.
            Las propuestas requieren validación.
          </small>
          <textarea
            className="input textarea"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            maxLength={2000}
          />
        </label>
        {error && (
          <p className="alert alert--error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button
            type="submit"
            className="button button--primary"
            disabled={creating || updating}
          >
            {creating || updating ? 'Guardando…' : 'Guardar plan'}
          </button>
          <button
            type="button"
            className="button button--ghost"
            onClick={onClose}
          >
            Cancelar
          </button>
        </div>
      </form>
    </FullScreenView>
  );
}
