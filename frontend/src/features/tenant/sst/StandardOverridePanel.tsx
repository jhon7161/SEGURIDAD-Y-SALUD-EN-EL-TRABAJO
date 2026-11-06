import { useState } from 'react';
import { queryErrorMessage } from '../../../lib/api';
import { Alert } from '../../../components/Alert';
import {
  useOverrideSstStandardStatusMutation,
  type SstStandardWorkspaceResponse,
  type SstStandardWorkspaceStatus,
} from '../../api/tenantApi';
import { formatDateTime, statusLabelEs } from './standardUi';

interface StandardOverridePanelProps {
  workspace: SstStandardWorkspaceResponse;
  canManage: boolean;
  onChanged: () => void;
}

const STATUS_OPTIONS: Array<{
  value: Exclude<SstStandardWorkspaceStatus, 'pending'>;
  label: string;
}> = [
  { value: 'compliant', label: 'Cumple' },
  { value: 'partial', label: 'Parcial' },
  { value: 'non_compliant', label: 'No cumple' },
  { value: 'not_applicable', label: 'No aplica' },
];

export function StandardOverridePanel({
  workspace,
  canManage,
  onChanged,
}: StandardOverridePanelProps) {
  const [status, setStatus] = useState<'' | Exclude<SstStandardWorkspaceStatus, 'pending'>>(
    '',
  );
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [override, overrideState] = useOverrideSstStandardStatusMutation();
  const canEdit = canManage && workspace.can_edit;
  const record = workspace.record;

  async function submit(nextStatus: SstStandardWorkspaceStatus | null) {
    setError(null);
    setNotice(null);
    if (reason.trim().length < 10) {
      setError('Escribe una justificación de al menos 10 caracteres.');
      return;
    }
    try {
      await override({
        code: workspace.standard.code,
        year: workspace.year,
        body: { status: nextStatus, reason: reason.trim() },
      }).unwrap();
      setStatus('');
      setReason('');
      setNotice(
        nextStatus
          ? 'Ajuste manual guardado con justificación y auditoría.'
          : 'Ajuste manual revocado. El estado vuelve a la evidencia registrada.',
      );
      onChanged();
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo guardar el ajuste manual.'));
    }
  }

  return (
    <section className="form-section standard-panel" aria-labelledby="standard-override-title">
      <div className="form-section-heading">
        <h3 id="standard-override-title">Ajuste manual auditado</h3>
        <p>
          Solo para interpretaciones jurídicas documentadas. No reemplaza la
          evidencia: el ajuste, el motivo y el usuario quedan en el paquete
          Ministerio.
        </p>
      </div>

      {record?.manual_override && record.override_status && (
        <Alert tone="warning" title="Ajuste manual vigente">
          Estado ajustado a{' '}
          <strong>
            {statusLabelEs(record.override_status)}
          </strong>
          . Motivo:{' '}
          {record.override_reason ?? 'Sin motivo registrado'} ({formatDateTime(record.override_at)}).
          {canEdit && (
            <div className="row-actions" style={{ marginTop: 10 }}>
              <button
                type="button"
                className="button button--ghost button--small"
                disabled={overrideState.isLoading || reason.trim().length < 10}
                onClick={() => void submit(null)}
              >
                Revocar ajuste
              </button>
            </div>
          )}
        </Alert>
      )}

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

      {canEdit ? (
        <div className="standard-override-form">
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Estado ajustado</span>
              <select
                className="input"
                value={status}
                onChange={(event) =>
                  setStatus(
                    event.target.value as
                      | ''
                      | Exclude<SstStandardWorkspaceStatus, 'pending'>,
                  )
                }
              >
                <option value="">Selecciona un estado</option>
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Justificación *</span>
              <textarea
                className="input"
                rows={2}
                minLength={10}
                maxLength={1000}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Explica la interpretación jurídica o la razón del ajuste."
              />
            </label>
          </div>
          <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="button button--primary button--small"
              disabled={overrideState.isLoading || !status}
              onClick={() => void submit(status || null)}
            >
              {overrideState.isLoading ? 'Guardando…' : 'Guardar ajuste'}
            </button>
          </div>
        </div>
      ) : (
        <Alert tone="info">
          {workspace.assessment_finalized
            ? 'La autoevaluación está finalizada; el ajuste manual quedó bloqueado.'
            : 'Necesitas el permiso sst.manage para ajustar el estado.'}
        </Alert>
      )}
    </section>
  );
}
