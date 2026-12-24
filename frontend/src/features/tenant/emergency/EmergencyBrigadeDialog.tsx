import { useEffect, useState } from 'react';
import { FullScreenView } from '../../../components/FullScreenView';
import { queryErrorMessage } from '../../../lib/api';
import {
  useCreateEmergencyBrigadeMutation,
  useUpdateEmergencyBrigadeMutation,
  type EmergencyBrigade,
  type EmergencyBrigadeStatus,
  type EmergencyBrigadeType,
  type EmergencyPlan,
} from '../../api/tenantApi';

interface SiteOption {
  id: string;
  name: string;
}

interface EmergencyBrigadeDialogProps {
  open: boolean;
  brigade: EmergencyBrigade | null;
  sites: SiteOption[];
  plans: EmergencyPlan[];
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function EmergencyBrigadeDialog({
  open,
  brigade,
  sites,
  plans,
  onClose,
  onSaved,
}: EmergencyBrigadeDialogProps) {
  const [createBrigade, { isLoading: creating }] =
    useCreateEmergencyBrigadeMutation();
  const [updateBrigade, { isLoading: updating }] =
    useUpdateEmergencyBrigadeMutation();
  const [siteId, setSiteId] = useState('');
  const [planId, setPlanId] = useState('');
  const [name, setName] = useState('');
  const [brigadeType, setBrigadeType] =
    useState<EmergencyBrigadeType>('mixta');
  const [status, setStatus] = useState<EmergencyBrigadeStatus>('draft');
  const [formedAt, setFormedAt] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSiteId(brigade?.site_id ?? sites[0]?.id ?? '');
    setPlanId(brigade?.plan_id ?? '');
    setName(brigade?.name ?? 'Brigada de emergencias');
    setBrigadeType(brigade?.brigade_type ?? 'mixta');
    setStatus(brigade?.status ?? 'draft');
    setFormedAt(brigade?.formed_at ?? '');
    setNotes(brigade?.notes ?? '');
  }, [open, brigade, sites]);

  const sitePlans = plans.filter((plan) => plan.site_id === siteId);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const body = {
      site_id: siteId,
      plan_id: planId || null,
      name: name.trim(),
      brigade_type: brigadeType,
      status,
      formed_at: formedAt || null,
      notes: notes.trim() || null,
    };
    try {
      if (brigade) {
        await updateBrigade({ id: brigade.id, body }).unwrap();
        onSaved('Brigada actualizada.');
      } else {
        await createBrigade(body).unwrap();
        onSaved('Brigada creada. Ahora puedes agregar su conformación jerárquica.');
      }
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo guardar la brigada.'));
    }
  }

  return (
    <FullScreenView
      open={open}
      title={brigade ? 'Editar brigada' : 'Nueva brigada'}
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
              onChange={(event) => {
                setSiteId(event.target.value);
                setPlanId('');
              }}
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
            <span>Plan de emergencias</span>
            <select
              className="input"
              value={planId}
              onChange={(event) => setPlanId(event.target.value)}
            >
              <option value="">Sin plan asociado</option>
              {sitePlans.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.title} · v{plan.version}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Nombre de la brigada</span>
            <input
              className="input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
            />
          </label>
          <label className="field">
            <span>Tipo</span>
            <select
              className="input"
              value={brigadeType}
              onChange={(event) =>
                setBrigadeType(event.target.value as EmergencyBrigadeType)
              }
            >
              <option value="evacuacion">Evacuación</option>
              <option value="primeros_auxilios">Primeros auxilios</option>
              <option value="contra_incendios">Contra incendios</option>
              <option value="comunicaciones">Comunicaciones</option>
              <option value="rescate">Rescate</option>
              <option value="mixta">Mixta</option>
              <option value="otra">Otra</option>
            </select>
          </label>
          <label className="field">
            <span>Estado</span>
            <select
              className="input"
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as EmergencyBrigadeStatus)
              }
            >
              <option value="draft">Borrador</option>
              <option value="active">Activa</option>
              <option value="inactive">Inactiva</option>
            </select>
          </label>
          <label className="field">
            <span>Fecha de conformación</span>
            <input
              className="input"
              type="date"
              value={formedAt}
              onChange={(event) => setFormedAt(event.target.value)}
            />
          </label>
        </div>
        <label className="field">
          <span>Notas</span>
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
            {creating || updating ? 'Guardando…' : 'Guardar brigada'}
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
