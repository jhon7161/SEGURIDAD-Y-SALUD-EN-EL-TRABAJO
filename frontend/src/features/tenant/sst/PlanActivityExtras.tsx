import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import type {
  SstEcosystemReevaluation,
  SstEcosystemReschedule,
} from '../../api/tenantApi';
import { OpenFileButton } from '../OpenFileButton';
import { planSourceLabel } from './planOrigin';
import { useStandardEvidenceUpload } from './useStandardEvidenceUpload';
import './PlanActivityExtras.css';

export function PlanSourceTag({ source }: { source?: string }) {
  const label = planSourceLabel(source);
  if (!label) return null;
  return (
    <span className="badge badge--none plan-source-tag">Origen: {label}</span>
  );
}

export function PlanReevaluationStatus({
  reevaluation,
  year,
}: {
  reevaluation: SstEcosystemReevaluation;
  year: number;
}) {
  const labels: Record<SstEcosystemReevaluation['status'], string> = {
    planned: 'Programada',
    in_progress: 'En curso',
    completed: 'Cerrada',
    verified: 'Verificada',
    cancelled: 'Cancelada',
  };
  const closed =
    reevaluation.status === 'completed' || reevaluation.status === 'verified';
  return (
    <div className="plan-activity-extras plan-activity-extras--status">
      <span
        className={
          'badge ' +
          (closed
            ? 'badge--active'
            : reevaluation.status === 'cancelled'
              ? 'badge--inactive'
              : 'badge--pending')
        }
      >
        Reevaluación · {labels[reevaluation.status] ?? reevaluation.status}
      </span>
      {reevaluation.effectiveness && (
        <span className="table-secondary">
          {' '}
          · Eficacia: {reevaluation.effectiveness}
        </span>
      )}
      {reevaluation.follow_up && closed && (
        <p className="table-secondary">Seguimiento: {reevaluation.follow_up}</p>
      )}
      <div className="row-actions">
        <Link
          to={
            '/app/sst?' +
            new URLSearchParams({
              seccion: 'estandares',
              estandar: '7.1.1',
              tab: 'registro',
              year: String(year),
              accionEficacia: reevaluation.action_id,
            })
          }
        >
          Ver acción de reevaluación
        </Link>
        {reevaluation.evidence_path && (
          <OpenFileButton
            bucket="sst-evidence"
            path={reevaluation.evidence_path}
            label="Ver evidencia de reevaluación"
          />
        )}
      </div>
    </div>
  );
}

export function PlanCancelControl({
  cancelled,
  reason,
  cancelSource,
  readOnly,
  onCancel,
  onReactivate,
}: {
  cancelled: boolean;
  reason?: string;
  cancelSource?: 'user' | 'origin';
  readOnly: boolean;
  onCancel: (reason: string) => void;
  onReactivate: () => void;
}) {
  const [text, setText] = useState('');
  if (cancelled) {
    return (
      <div className="plan-activity-cancelled" role="status">
        <strong>
          Actividad cancelada
          {cancelSource === 'origin' ? ' desde el origen' : ''}
        </strong>
        <p>{reason || 'Sin motivo registrado.'}</p>
        {!readOnly && (
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={onReactivate}
          >
            Reactivar actividad
          </button>
        )}
      </div>
    );
  }
  if (readOnly) return null;
  return (
    <details className="plan-activity-extras">
      <summary>Cancelar actividad</summary>
      <div className="plan-activity-extras__body">
        <label className="field">
          <span>Motivo de la cancelación *</span>
          <textarea
            className="input"
            rows={2}
            maxLength={500}
            value={text}
            placeholder="Explica por qué no se ejecutará la actividad."
            onChange={(event) => setText(event.target.value)}
          />
        </label>
        <button
          type="button"
          className="button button--ghost button--small"
          disabled={text.trim().length < 3}
          onClick={() => {
            onCancel(text.trim());
            setText('');
          }}
        >
          Confirmar cancelación
        </button>
      </div>
    </details>
  );
}

const MONTHS = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

function monthsLabel(months: number[]) {
  if (!months.length) return 'Sin meses';
  return months.map((month) => MONTHS[month - 1] ?? month).join(', ');
}

function sameMonths(a: number[], b: number[]) {
  return JSON.stringify([...a].sort((x, y) => x - y)) ===
    JSON.stringify([...b].sort((x, y) => x - y));
}

export function PlanEvidenceEditor({
  path,
  name,
  readOnly,
  onChange,
}: {
  path?: string | null;
  name?: string | null;
  readOnly: boolean;
  onChange: (value: { path: string | null; name: string | null }) => void;
}) {
  const { uploadPdf } = useStandardEvidenceUpload();
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const generatedId = useId();
  const inputId = `plan-evidence-${generatedId}`;

  async function upload() {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const uploaded = await uploadPdf(file);
      onChange({ path: uploaded, name: file.name });
      setFile(null);
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : 'No se pudo subir la evidencia.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="plan-activity-extras">
      <summary>
        {path ? 'Evidencia adjunta' : 'Adjuntar evidencia'}
      </summary>
      <div className="plan-activity-extras__body">
        {path ? (
          <div className="plan-activity-extras__file">
            <span>{name || 'Evidencia de la actividad'}</span>
            <div className="row-actions">
              <OpenFileButton
                bucket="sst-evidence"
                path={path}
                label="Abrir evidencia"
              />
              {!readOnly && (
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() => onChange({ path: null, name: null })}
                >
                  Quitar
                </button>
              )}
            </div>
          </div>
        ) : (
          <p className="table-secondary">Sin evidencia adjunta.</p>
        )}
        {!readOnly && (
          <div className="plan-activity-extras__upload">
            <label className="field" htmlFor={inputId}>
              <span>PDF de evidencia</span>
              <input
                id={inputId}
                className="input"
                type="file"
                accept="application/pdf"
                disabled={busy}
                onChange={(event) => {
                  setFile(event.target.files?.[0] ?? null);
                  setError('');
                }}
              />
            </label>
            <button
              type="button"
              className="button button--primary button--small"
              disabled={!file || busy}
              onClick={() => void upload()}
            >
              {busy ? 'Subiendo…' : 'Subir evidencia'}
            </button>
          </div>
        )}
        {error && (
          <p className="alert alert--error" role="alert">
            {error}
          </p>
        )}
      </div>
    </details>
  );
}

export function PlanRescheduleEditor({
  months,
  reschedules,
  readOnly,
  onApply,
}: {
  months: number[];
  reschedules?: SstEcosystemReschedule[];
  readOnly: boolean;
  onApply: (months: number[], reason: string) => void;
}) {
  const [selected, setSelected] = useState<number[]>(months);
  const [reason, setReason] = useState('');
  const [open, setOpen] = useState(false);
  const history = reschedules ?? [];

  function toggle(month: number) {
    setSelected((current) =>
      current.includes(month)
        ? current.filter((item) => item !== month)
        : [...current, month].sort((a, b) => a - b),
    );
  }

  const changed = !sameMonths(selected, months);
  const valid = changed && reason.trim().length >= 3;

  return (
    <details
      className="plan-activity-extras"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>
        Reprogramar{history.length ? ` (${history.length})` : ''}
      </summary>
      <div className="plan-activity-extras__body">
        {!readOnly && (
          <>
            <p className="table-secondary">
              Actual: {monthsLabel(months)}
            </p>
            <div className="plan-activity-extras__months">
              {MONTHS.map((label, index) => {
                const month = index + 1;
                const active = selected.includes(month);
                return (
                  <button
                    key={month}
                    type="button"
                    className={
                      'button button--small ' +
                      (active ? 'button--primary' : 'button--ghost')
                    }
                    aria-pressed={active}
                    onClick={() => toggle(month)}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <label className="field">
              <span>Motivo de la reprogramación *</span>
              <textarea
                className="input"
                rows={2}
                maxLength={500}
                value={reason}
                placeholder="Explica por qué se cambia el cronograma."
                onChange={(event) => setReason(event.target.value)}
              />
            </label>
            <button
              type="button"
              className="button button--primary button--small"
              disabled={!valid}
              onClick={() => {
                onApply([...selected].sort((a, b) => a - b), reason.trim());
                setReason('');
                setSelected([...selected].sort((a, b) => a - b));
                setOpen(false);
              }}
            >
              Aplicar reprogramación
            </button>
          </>
        )}
        {history.length ? (
          <ul className="plan-activity-extras__history">
            {history.map((entry, index) => (
              <li key={entry.at + index}>
                <strong>{entry.at.slice(0, 10)}</strong> ·{' '}
                {monthsLabel(entry.previous)} → {monthsLabel(entry.months)} ·{' '}
                {entry.reason}
              </li>
            ))}
          </ul>
        ) : (
          <p className="table-secondary">Sin reprogramaciones.</p>
        )}
      </div>
    </details>
  );
}
