import { RecordViews } from '../RecordViews';
import { useState } from 'react';
import { useAppSelector } from '../../../app/hooks';
import { Alert } from '../../../components/Alert';
import { queryErrorMessage } from '../../../lib/api';
import {
  useCreateSstAuditMutation,
  useUpdateSstAuditMutation,
  type SstAuditResult,
  type SstAuditSeverity,
  type SstStandardWorkspaceResponse,
} from '../../api/tenantApi';
import {
  auditResultClass,
  auditResultLabel,
  auditSeverityLabel,
  auditStatusLabel,
  formatDate,
  formatDateTime,
  todayIso,
} from './standardUi';

interface StandardAuditPanelProps {
  workspace: SstStandardWorkspaceResponse;
  canAudit: boolean;
  onChanged: () => void;
}

const RESULT_OPTIONS: Array<{ value: SstAuditResult; label: string }> = [
  { value: 'conforme', label: 'Conforme' },
  {
    value: 'conforme_con_observaciones',
    label: 'Conforme con observaciones',
  },
  { value: 'no_conforme', label: 'No conforme' },
  { value: 'no_aplica', label: 'No aplica' },
];

const SEVERITY_OPTIONS: Array<{
  value: SstAuditSeverity;
  label: string;
}> = [
  { value: 'baja', label: 'Baja' },
  { value: 'media', label: 'Media' },
  { value: 'alta', label: 'Alta' },
  { value: 'critica', label: 'Crítica' },
];

export function StandardAuditPanel({
  workspace,
  canAudit,
  onChanged,
}: StandardAuditPanelProps) {
  const context = useAppSelector((state) => state.auth.context);
  const [createAudit, createState] = useCreateSstAuditMutation();
  const [updateAudit, updateState] = useUpdateSstAuditMutation();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [form, setForm] = useState({
    audit_date: todayIso(),
    result: 'conforme' as SstAuditResult,
    severity: 'media' as SstAuditSeverity,
    findings: '',
    recommendation: '',
    due_date: '',
    auditor_entity: 'Ministerio del Trabajo',
  });

  const audits = workspace.audits ?? [];
  const editable = canAudit && !context?.read_only;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (form.findings.trim().length < 10) {
      setError('Describe los hallazgos con al menos 10 caracteres.');
      return;
    }
    if (form.recommendation.trim().length < 10) {
      setError('Escribe una recomendación con al menos 10 caracteres.');
      return;
    }
    try {
      await createAudit({
        standard_code: workspace.standard.code,
        year: workspace.year,
        audit_date: form.audit_date || undefined,
        result: form.result,
        severity: form.severity,
        findings: form.findings.trim(),
        recommendation: form.recommendation.trim(),
        due_date: form.due_date || null,
        auditor_entity: form.auditor_entity.trim() || 'Ministerio del Trabajo',
      }).unwrap();
      setNotice(
        'Evaluación de auditoría registrada y visible para la empresa.',
      );
      setForm((current) => ({
        ...current,
        findings: '',
        recommendation: '',
        due_date: '',
      }));
      onChanged();
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo registrar la auditoría.'));
    }
  }

  async function closeAudit(id: string) {
    setError(null);
    setNotice(null);
    try {
      await updateAudit({ id, body: { status: 'closed' } }).unwrap();
      setNotice('Recomendación cerrada. El historial conserva la evaluación.');
      onChanged();
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo cerrar la recomendación.'));
    }
  }

  return (
    <section
      className="form-section standard-panel"
      aria-labelledby="standard-audit-title"
    >
      <div className="form-section-heading">
        <h3 id="standard-audit-title">Evaluación del auditor del Ministerio</h3>
        <p>
          El auditor externo deja su concepto, hallazgos y recomendaciones. La
          empresa puede consultarlos, pero no modificarlos. Cada evaluación
          conserva auditor, fecha y trazabilidad.
        </p>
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

      {audits.length === 0 ? (
        <div className="empty-state empty-state--compact">
          <h3>Sin evaluaciones de auditoría</h3>
          <p>
            Todavía no hay un concepto del Ministerio para este estándar. La
            empresa puede seguir completando su evidencia.
          </p>
        </div>
      ) : (
        <RecordViews
          title="Auditorías"
          grid="standard-audit-list"
          columns={['Auditoría', 'Hallazgos', 'Acciones']}
        >
          {(matrix) =>
            audits.map((audit) => {
              const cellAuditoria = (
                <div className="standard-audit-card__top">
                  <div>
                    <div className="row-actions">
                      <span className={auditResultClass(audit.result)}>
                        {auditResultLabel(audit.result)}
                      </span>
                      <span className="badge badge--none">
                        {auditSeverityLabel(audit.severity)}
                      </span>
                      <span
                        className={
                          audit.status === 'closed'
                            ? 'badge badge--inactive'
                            : 'badge badge--self-partial'
                        }
                      >
                        {auditStatusLabel(audit.status)}
                      </span>
                    </div>
                    <p className="table-secondary">
                      {audit.auditor_name} · {audit.auditor_entity} ·{' '}
                      {formatDate(audit.audit_date)}
                    </p>
                  </div>
                  {editable &&
                    audit.auditor_user_id === context?.user_id &&
                    audit.status === 'issued' && (
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        disabled={updateState.isLoading}
                        onClick={() => void closeAudit(audit.id)}
                      >
                        Cerrar recomendación
                      </button>
                    )}
                </div>
              );
              const cellHallazgos = (
                <div className="standard-audit-card__body">
                  <div>
                    <span className="stat-label">Hallazgos</span>
                    <p>{audit.findings}</p>
                  </div>
                  <div>
                    <span className="stat-label">Recomendación</span>
                    <p>{audit.recommendation}</p>
                  </div>
                </div>
              );
              const cellAcciones = (
                <div className="row-actions">
                  <span className="table-secondary">
                    Fecha compromiso: {formatDate(audit.due_date)}
                  </span>
                  <span className="table-secondary">
                    Registrada: {formatDateTime(audit.created_at)}
                  </span>
                </div>
              );
              return matrix ? (
                <tr key={audit.id}>
                  <td>{cellAuditoria}</td>
                  <td>{cellHallazgos}</td>
                  <td>{cellAcciones}</td>
                </tr>
              ) : (
                <article key={audit.id} className="standard-audit-card">
                  {cellAuditoria}
                  {cellHallazgos}
                  {cellAcciones}
                </article>
              );
            })
          }
        </RecordViews>
      )}

      {editable ? (
        <form className="standard-audit-form" onSubmit={handleSubmit}>
          <div className="form-section-heading">
            <h4>Nueva evaluación</h4>
            <p>
              Evalúa el estándar con base en la evidencia cargada y los
              criterios de la guía. La recomendación debe ser concreta y
              verificable.
            </p>
          </div>
          <div className="form-grid form-grid--three">
            <label className="field">
              <span>Fecha de auditoría</span>
              <input
                className="input"
                type="date"
                value={form.audit_date}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    audit_date: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Resultado</span>
              <select
                className="input"
                value={form.result}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    result: event.target.value as SstAuditResult,
                  }))
                }
              >
                {RESULT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Severidad</span>
              <select
                className="input"
                value={form.severity}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    severity: event.target.value as SstAuditSeverity,
                  }))
                }
              >
                {SEVERITY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Entidad auditora</span>
              <input
                className="input"
                value={form.auditor_entity}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    auditor_entity: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Fecha compromiso de la empresa</span>
              <input
                className="input"
                type="date"
                value={form.due_date}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    due_date: event.target.value,
                  }))
                }
              />
            </label>
          </div>
          <label className="field">
            <span>Hallazgos *</span>
            <textarea
              className="input"
              rows={3}
              minLength={10}
              maxLength={5000}
              value={form.findings}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  findings: event.target.value,
                }))
              }
              placeholder="Describe qué se encontró, qué evidencia se revisó y por qué cumple o no cumple."
            />
          </label>
          <label className="field">
            <span>Recomendación *</span>
            <textarea
              className="input"
              rows={3}
              minLength={10}
              maxLength={5000}
              value={form.recommendation}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  recommendation: event.target.value,
                }))
              }
              placeholder="Indica una acción concreta, verificable y con fecha para cerrar la brecha."
            />
          </label>
          <div className="standard-form-footer">
            <span className="table-secondary">
              La evaluación quedará incluida en el paquete Ministerio y no podrá
              ser editada por la empresa.
            </span>
            <button
              type="submit"
              className="button button--primary"
              disabled={createState.isLoading}
            >
              {createState.isLoading ? 'Registrando…' : 'Registrar evaluación'}
            </button>
          </div>
        </form>
      ) : (
        <Alert tone="info">
          Solo un usuario con el permiso <code>sst.audit</code> puede registrar
          evaluaciones. La empresa puede consultar los hallazgos y
          recomendaciones en este panel.
        </Alert>
      )}
    </section>
  );
}
