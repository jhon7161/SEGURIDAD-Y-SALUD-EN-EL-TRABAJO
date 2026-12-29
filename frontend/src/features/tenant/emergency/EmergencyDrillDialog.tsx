import { useEffect, useState } from 'react';
import { FullScreenView } from '../../../components/FullScreenView';
import { queryErrorMessage } from '../../../lib/api';
import {
  useCreateEmergencyDrillMutation,
  useUpdateEmergencyDrillMutation,
  type EmergencyBrigade,
  type EmergencyDrill,
  type EmergencyDrillStatus,
  type EmergencyDrillType,
  type EmergencyPlan,
} from '../../api/tenantApi';

interface SiteOption {
  id: string;
  name: string;
}

interface EmergencyDrillDialogProps {
  open: boolean;
  drill: EmergencyDrill | null;
  initialType?: EmergencyDrillType;
  sites: SiteOption[];
  proposal?: { year: number; title: string; scenario: string };
  plans: Pick<EmergencyPlan, 'id' | 'site_id' | 'title' | 'version'>[];
  brigades: Pick<EmergencyBrigade, 'id' | 'site_id' | 'name' | 'plan_id'>[];
  onClose: () => void;
  onSaved: (message: string) => void;
}

function nowLocalDateTime(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 16);
}

export function EmergencyDrillDialog({
  open,
  drill,
  initialType = 'simulacro',
  proposal,
  sites,
  plans,
  brigades,
  onClose,
  onSaved,
}: EmergencyDrillDialogProps) {
  const [createDrill, { isLoading: creating }] =
    useCreateEmergencyDrillMutation();
  const [updateDrill, { isLoading: updating }] =
    useUpdateEmergencyDrillMutation();
  const [siteId, setSiteId] = useState('');
  const [planId, setPlanId] = useState('');
  const [brigadeId, setBrigadeId] = useState('');
  const [drillType, setDrillType] =
    useState<EmergencyDrillType>('simulacro');
  const [title, setTitle] = useState('');
  const [scheduledDate, setScheduledDate] = useState('');
  const [executedAt, setExecutedAt] = useState('');
  const [status, setStatus] = useState<EmergencyDrillStatus>('planned');
  const [scenario, setScenario] = useState('');
  const [participants, setParticipants] = useState('');
  const [expectedParticipants, setExpectedParticipants] = useState('');
  const [responseTime, setResponseTime] = useState('');
  const [evacuationTime, setEvacuationTime] = useState('');
  const [objective, setObjective] = useState('');
  const [findings, setFindings] = useState('');
  const [actions, setActions] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    // oxlint-disable-next-line react/set-state-in-effect
    setError(null);
    setSiteId(drill?.site_id ?? sites[0]?.id ?? '');
    setPlanId(drill?.plan_id ?? '');
    setBrigadeId(drill?.brigade_id ?? '');
    const type = drill?.drill_type ?? initialType;
    setDrillType(type);
    setTitle(drill?.title ?? proposal?.title ?? '');
    setScheduledDate(drill?.scheduled_date ?? '');
    setExecutedAt(
      drill?.executed_at?.slice(0, 16) ??
        (type === 'emergencia_real' ? nowLocalDateTime() : ''),
    );
    setStatus(
      drill?.status ?? (type === 'emergencia_real' ? 'executed' : 'planned'),
    );
    setScenario(drill?.scenario ?? proposal?.scenario ?? '');
    setParticipants(
      drill?.participants_count !== null && drill?.participants_count !== undefined
        ? String(drill.participants_count)
        : '',
    );
    setExpectedParticipants(
      drill?.expected_participants !== null &&
        drill?.expected_participants !== undefined
        ? String(drill.expected_participants)
        : '',
    );
    setResponseTime(
      drill?.response_time_seconds !== null &&
        drill?.response_time_seconds !== undefined
        ? String(drill.response_time_seconds)
        : '',
    );
    setEvacuationTime(
      drill?.evacuation_time_seconds !== null &&
        drill?.evacuation_time_seconds !== undefined
        ? String(drill.evacuation_time_seconds)
        : '',
    );
    setObjective(drill?.objective ?? '');
    setFindings(drill?.findings ?? '');
    setActions(drill?.actions ?? '');
    setNotes(drill?.notes ?? '');
  }, [open, drill, sites, initialType, proposal]);

  const sitePlans = plans.filter((plan) => plan.site_id === siteId);
  const siteBrigades = brigades.filter((brigade) => brigade.site_id === siteId &&
    (!proposal || !planId || !brigade.plan_id || brigade.plan_id === planId));

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (proposal && !scheduledDate.startsWith(proposal.year + '-')) {
      setError('Selecciona una fecha de la vigencia ' + proposal.year + '.');
      return;
    }
    const body = {
      site_id: siteId,
      plan_id: planId || null,
      brigade_id: brigadeId || null,
      drill_type: drillType,
      title: title.trim(),
      scheduled_date: scheduledDate || null,
      executed_at: executedAt || null,
      status,
      scenario: scenario.trim() || null,
      participants_count: participants === '' ? null : Number(participants),
      objective: objective.trim() || null,
      response_time_seconds: responseTime === '' ? null : Number(responseTime),
      evacuation_time_seconds:
        evacuationTime === '' ? null : Number(evacuationTime),
      expected_participants:
        expectedParticipants === '' ? null : Number(expectedParticipants),
      findings: findings.trim() || null,
      actions: actions.trim() || null,
      notes: notes.trim() || null,
    };
    try {
      if (drill) {
        await updateDrill({ id: drill.id, body }).unwrap();
        onSaved(
          drillType === 'emergencia_real'
            ? 'Emergencia real actualizada.'
            : 'Simulacro actualizado.',
        );
      } else {
        await createDrill(body).unwrap();
        onSaved(
          drillType === 'emergencia_real'
            ? 'Emergencia real registrada.'
            : 'Simulacro registrado.',
        );
      }
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo guardar el registro.'));
    }
  }

  const isReal =
    drill?.drill_type === 'emergencia_real' ||
    (!drill && initialType === 'emergencia_real');

  return (
    <FullScreenView
      open={open}
      title={
        drill
          ? 'Editar simulacro o emergencia'
          : isReal
            ? 'Registrar emergencia real'
            : 'Registrar simulacro'
      }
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
                setBrigadeId('');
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
            <span>Tipo</span>
            <select
              className="input"
              disabled={!!proposal}
              value={drillType}
              onChange={(event) =>
                setDrillType(event.target.value as EmergencyDrillType)
              }
            >
              <option value="simulacro">Simulacro</option>
              <option value="emergencia_real">Emergencia real</option>
            </select>
          </label>
          <label className="field">
            <span>Estado</span>
            <select
              className="input"
              disabled={!!proposal}
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as EmergencyDrillStatus)
              }
            >
              <option value="planned">Programado</option>
              <option value="executed">Ejecutado</option>
              <option value="cancelled">Cancelado</option>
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
            <span>Plan asociado</span>
            <select
              className="input"
              value={planId}
              onChange={(event) => {
                setPlanId(event.target.value);
                if (proposal) setBrigadeId('');
              }}
            >
              <option value="">Sin plan</option>
              {sitePlans.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.title} · v{plan.version}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Brigada participante</span>
            <select
              className="input"
              value={brigadeId}
              onChange={(event) => setBrigadeId(event.target.value)}
            >
              <option value="">Sin brigada</option>
              {siteBrigades.map((brigade) => (
                <option key={brigade.id} value={brigade.id}>
                  {brigade.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Fecha programada</span>
            <input
              className="input"
              type="date"
              required={!!proposal}
              min={proposal ? proposal.year + '-01-01' : undefined}
              max={proposal ? proposal.year + '-12-31' : undefined}
              value={scheduledDate}
              onChange={(event) => setScheduledDate(event.target.value)}
            />
          </label>
          <label className="field">
            <span>Fecha y hora de ejecución</span>
            <input
              className="input"
              type="datetime-local"
              disabled={!!proposal}
              value={executedAt}
              onChange={(event) => setExecutedAt(event.target.value)}
            />
          </label>
          <label className="field">
            <span>Participantes</span>
            <input
              className="input"
              type="number"
              min={0}
              value={participants}
              onChange={(event) => setParticipants(event.target.value)}
            />
          </label>
          <label className="field">
            <span>Participantes esperados</span>
            <input
              className="input"
              type="number"
              min={0}
              value={expectedParticipants}
              onChange={(event) => setExpectedParticipants(event.target.value)}
            />
          </label>
          <label className="field">
            <span>Tiempo de respuesta (segundos)</span>
            <input
              className="input"
              type="number"
              min={0}
              max={86400}
              value={responseTime}
              onChange={(event) => setResponseTime(event.target.value)}
            />
          </label>
          <label className="field">
            <span>Tiempo de evacuación (segundos)</span>
            <input
              className="input"
              type="number"
              min={0}
              max={86400}
              value={evacuationTime}
              onChange={(event) => setEvacuationTime(event.target.value)}
            />
          </label>
        </div>
        <label className="field">
          <span>Objetivo del simulacro</span>
          <textarea
            className="input textarea"
            value={objective}
            onChange={(event) => setObjective(event.target.value)}
            maxLength={4000}
            placeholder="Ej.: Evacuar el área de urgencias en menos de 4 minutos."
          />
        </label>
        <label className="field">
          <span>Escenario</span>
          <textarea
            className="input textarea"
            value={scenario}
            onChange={(event) => setScenario(event.target.value)}
            maxLength={4000}
          />
        </label>
        <label className="field">
          <span>Hallazgos</span>
          <textarea
            className="input textarea"
            value={findings}
            onChange={(event) => setFindings(event.target.value)}
            maxLength={8000}
          />
        </label>
        <label className="field">
          <span>Acciones de mejora</span>
          <textarea
            className="input textarea"
            value={actions}
            onChange={(event) => setActions(event.target.value)}
            maxLength={8000}
          />
        </label>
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
            {creating || updating ? 'Guardando…' : 'Guardar registro'}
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
