import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../../components/Alert';
import { formatDateTime } from '../../../../lib/format';
import {
  useGetSstPolicyAcknowledgementsQuery,
  useGetSstPolicyStateQuery,
} from '../../../api/tenantApi';
import { StandardFieldInput } from '../StandardFieldInput';
import { StandardSupportPanels } from '../StandardSupportPanels';
import type { StandardComponentProps } from '../standardComponentTypes';
import { missingRequiredFields } from '../standardUi';
import { useStandardRecordForm } from '../useStandardRecordForm';

export function Standard211Policy({
  workspace,
  canManage,
  onChanged,
}: StandardComponentProps) {
  const form = useStandardRecordForm(workspace, onChanged);
  const { data: policyState, refetch: refetchPolicy } =
    useGetSstPolicyStateQuery();
  const { data: acknowledgements, refetch: refetchAcknowledgements } =
    useGetSstPolicyAcknowledgementsQuery();
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);

  const fields = workspace.standard.field_schema;
  const canEdit = canManage && workspace.can_edit;
  const missing = missingRequiredFields(fields, form.payload);
  const policy = policyState?.policy;
  const summary = policyState?.summary;

  async function publish() {
    setError(null);
    setNotice(null);
    if (missing.length > 0) {
      setError(
        `Completa los campos obligatorios antes de publicar: ${missing.join(', ')}.`,
      );
      return;
    }
    setPublishing(true);
    try {
      const now = new Date().toISOString();
      await form.saveRecord({
        payload: {
          ...form.payload,
          published_at: now,
          policy_version: now.slice(0, 10),
        },
        status: 'complete',
      });
      await Promise.all([refetchPolicy(), refetchAcknowledgements()]);
      setNotice(
        'Política publicada para divulgación. Los trabajadores ya pueden verla y aceptarla desde la app.',
      );
    } catch {
      // El hook conserva el mensaje del API.
    } finally {
      setPublishing(false);
    }
  }

  return (
    <>
      <section
        className="form-section standard-panel"
        aria-labelledby="standard-211-title"
      >
        <div className="form-section-heading">
          <h3 id="standard-211-title">Política del SG-SST</h3>
          <p>
            Edita la política y publícala para que los trabajadores la lean y
            acepten dentro de la aplicación. El acuse queda registrado con
            usuario y fecha.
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
        {form.error && (
          <Alert tone="error" onClose={() => form.setError(null)}>
            {form.error}
          </Alert>
        )}
        {!canEdit && (
          <Alert tone="info">
            Necesitas el permiso sst.manage para editar o publicar la política.
          </Alert>
        )}

        <div className="policy-publication">
          <div>
            <span className="stat-label">Estado</span>
            <strong>
              {policy?.published_at ? 'Publicada' : 'Sin publicar'}
            </strong>
            <span className="table-secondary">
              {policy?.published_at
                ? `Versión ${policy.version} · ${formatDateTime(policy.published_at)}`
                : 'Publica la política para habilitar el acuse en la app.'}
            </span>
          </div>
          <div>
            <span className="stat-label">Acuses</span>
            <strong>{summary?.acknowledged ?? 0}</strong>
            <span className="table-secondary">
              de {summary?.eligible ?? 0} trabajadores con cuenta
            </span>
          </div>
          <div>
            <span className="stat-label">Pendientes</span>
            <strong>{summary?.pending ?? 0}</strong>
            <span className="table-secondary">por aceptar</span>
          </div>
          <div>
            <span className="stat-label">Mi acuse</span>
            <strong>
              {policyState?.my_acknowledged_at ? 'Registrado' : 'Pendiente'}
            </strong>
            <span className="table-secondary">
              {policyState?.my_acknowledged_at
                ? formatDateTime(policyState.my_acknowledged_at)
                : 'Aún no has aceptado esta versión.'}
            </span>
          </div>
        </div>

        <div className="row-actions" style={{ marginBottom: 12 }}>
          {canEdit && (
            <button
              type="button"
              className="button button--primary button--small"
              disabled={publishing || form.saving}
              onClick={() => void publish()}
            >
              {publishing ? 'Publicando…' : 'Publicar para divulgación'}
            </button>
          )}
          <Link
            to="/app/sst/direccion/politica"
            className="button button--ghost button--small"
          >
            Abrir vista del trabajador
          </Link>
        </div>

        <div className="form-grid form-grid--two standard-fields-grid">
          {fields.map((field) => (
            <StandardFieldInput
              key={field.key}
              field={field}
              value={form.payload[field.key]}
              disabled={!canEdit}
              onChange={(value) => form.setField(field.key, value)}
            />
          ))}
        </div>

        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Resumen para el paquete Ministerio</span>
            <textarea
              className="input input--policy"
              rows={8}
              value={form.summary}
              disabled={!canEdit}
              onChange={(event) => form.setSummary(event.target.value)}
            />
          </label>
          <label className="field">
            <span>Fecha compromiso</span>
            <input
              className="input"
              type="date"
              value={form.dueDate}
              disabled={!canEdit}
              onChange={(event) => form.setDueDate(event.target.value)}
            />
          </label>
        </div>

        <div className="form-section-heading" style={{ marginTop: 18 }}>
          <h4>Acuses de recibo</h4>
          <p>
            Trabajadores que ya leyeron y aceptaron la política publicada.
          </p>
        </div>
        <div className="table-wrap" tabIndex={0}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Trabajador / usuario</th>
                <th>Documento</th>
                <th>Versión</th>
                <th>Fecha de acuse</th>
              </tr>
            </thead>
            <tbody>
              {(acknowledgements?.items ?? []).length === 0 && (
                <tr>
                  <td colSpan={4} className="table-empty">
                    Aún no hay acuses registrados.
                  </td>
                </tr>
              )}
              {(acknowledgements?.items ?? []).map((item) => (
                <tr key={item.id}>
                  <td>
                    <div className="table-primary">
                      {item.employee_name ?? item.user_name ?? 'Usuario'}
                    </div>
                    <div className="table-secondary">
                      {item.user_email ?? ''}
                    </div>
                  </td>
                  <td>{item.document_number ?? '—'}</td>
                  <td>{item.policy_version}</td>
                  <td>{formatDateTime(item.acknowledged_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <StandardSupportPanels
        workspace={workspace}
        canManage={canManage}
        onChanged={onChanged}
      />
    </>
  );
}
