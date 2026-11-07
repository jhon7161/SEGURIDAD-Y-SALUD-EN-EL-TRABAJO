import { useState } from 'react';
import { queryErrorMessage } from '../../../lib/api';
import { Alert } from '../../../components/Alert';
import { OpenFileButton } from '../OpenFileButton';
import {
  useCreateSstStandardEvidenceMutation,
  useDeleteSstStandardEvidenceMutation,
  type SstStandardWorkspaceResponse,
} from '../../api/tenantApi';
import { STANDARD_GUIDANCE } from './standardGuidance.generated';
import { formatDate, formatDateTime } from './standardUi';
import { useStandardEvidenceUpload } from './useStandardEvidenceUpload';

interface StandardEvidencePanelProps {
  workspace: SstStandardWorkspaceResponse;
  canManage: boolean;
  onChanged: () => void;
}

interface EvidenceForm {
  title: string;
  entity_name: string;
  signed_date: string;
  notes: string;
  file: File | null;
}

function emptyEvidence(): EvidenceForm {
  return {
    title: '',
    entity_name: '',
    signed_date: '',
    notes: '',
    file: null,
  };
}

export function StandardEvidencePanel({
  workspace,
  canManage,
  onChanged,
}: StandardEvidencePanelProps) {
  const [form, setForm] = useState<EvidenceForm>(emptyEvidence);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [createEvidence, createState] = useCreateSstStandardEvidenceMutation();
  const [deleteEvidence, deleteState] = useDeleteSstStandardEvidenceMutation();
  const { uploadPdf } = useStandardEvidenceUpload();
  const canEdit = canManage && workspace.can_edit;
  const guidance = STANDARD_GUIDANCE.find(
    (item) => item.code === workspace.standard.code,
  );
  const evidenceExamples = guidance?.evidence ?? [];
  const primaryExample = evidenceExamples[0];

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (!form.file) {
      setError('Selecciona el PDF firmado que soporta este estándar.');
      return;
    }
    if (form.title.trim().length < 3) {
      setError('Escribe un título descriptivo para la evidencia.');
      return;
    }
    try {
      const path = await uploadPdf(form.file);
      await createEvidence({
        standard_code: workspace.standard.code,
        title: form.title.trim(),
        entity_name: form.entity_name.trim() || null,
        file_path: path,
        file_name: form.file.name,
        signed_date: form.signed_date || null,
        notes: form.notes.trim() || null,
      }).unwrap();
      setForm(emptyEvidence());
      setNotice('Evidencia firmada cargada y vinculada al estándar.');
      onChanged();
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo cargar la evidencia.'));
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm('¿Eliminar esta evidencia del expediente del estándar?')) {
      return;
    }
    setError(null);
    setNotice(null);
    try {
      await deleteEvidence(id).unwrap();
      setNotice('Evidencia eliminada del expediente.');
      onChanged();
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo eliminar la evidencia.'));
    }
  }

  return (
    <section className="form-section standard-panel" aria-labelledby="standard-evidence-title">
      <div className="form-section-heading">
        <h3 id="standard-evidence-title">
          Evidencias específicas del estándar {workspace.standard.code}
        </h3>
        <p>
          Carga únicamente los documentos que demuestran este criterio. No
          adjuntes una política genérica si el estándar pide otro soporte.
        </p>
      </div>

      {evidenceExamples.length > 0 && (
        <div className="standard-evidence-examples">
          <span className="table-secondary">
            Soportes que el auditor espera para este estándar:
          </span>
          <div>
            {evidenceExamples.map((example) => (
              <button
                key={example}
                type="button"
                className="standard-evidence-example"
                disabled={!canEdit}
                onClick={() =>
                  setForm((current) => ({ ...current, title: example }))
                }
              >
                {example}
              </button>
            ))}
          </div>
        </div>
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
        <form onSubmit={handleSubmit} className="standard-evidence-form">
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Título de la evidencia *</span>
              <input
                className="input"
                value={form.title}
                maxLength={240}
                onChange={(event) =>
                  setForm((current) => ({ ...current, title: event.target.value }))
                }
                placeholder={
                  primaryExample
                    ? `Ej.: ${primaryExample}`
                    : 'Ej.: acta, certificado o soporte firmado'
                }
              />
            </label>
            <label className="field">
              <span>Entidad, IPS o persona que firma</span>
              <input
                className="input"
                value={form.entity_name}
                maxLength={200}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    entity_name: event.target.value,
                  }))
                }
                placeholder="Ej.: ARL, IPS, representante legal o responsable"
              />
            </label>
            <label className="field">
              <span>Fecha de firma</span>
              <input
                className="input"
                type="date"
                value={form.signed_date}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    signed_date: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>PDF firmado *</span>
              <input
                className="input"
                type="file"
                accept="application/pdf"
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    file: event.target.files?.[0] ?? null,
                  }))
                }
              />
            </label>
          </div>
          <label className="field">
            <span>Notas de la evidencia</span>
            <textarea
              className="input"
              rows={2}
              maxLength={3000}
              value={form.notes}
              onChange={(event) =>
                setForm((current) => ({ ...current, notes: event.target.value }))
              }
              placeholder="Qué demuestra, vigencia, número de acta o radicado."
            />
          </label>
          <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
            <button
              type="submit"
              className="button button--primary button--small"
              disabled={createState.isLoading}
            >
              {createState.isLoading ? 'Cargando…' : 'Cargar evidencia'}
            </button>
          </div>
        </form>
      ) : (
        <Alert tone="info">
          {workspace.assessment_finalized
            ? 'La autoevaluación está finalizada: las evidencias quedaron en solo lectura.'
            : 'Necesitas el permiso sst.manage para cargar evidencias.'}
        </Alert>
      )}

      <div className="table-wrap" tabIndex={0}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Evidencia</th>
              <th>Entidad</th>
              <th>Firmada</th>
              <th>Cargada</th>
              <th>Archivo</th>
              {canEdit && <th>Acciones</th>}
            </tr>
          </thead>
          <tbody>
            {workspace.evidence.length === 0 && (
              <tr>
                <td colSpan={canEdit ? 6 : 5} className="table-empty">
                  Aún no hay evidencias firmadas para este estándar.
                </td>
              </tr>
            )}
            {workspace.evidence.map((item) => (
              <tr key={item.id}>
                <td>
                  <div className="table-primary">{item.title}</div>
                  <div className="table-secondary">{item.notes ?? 'Sin notas'}</div>
                </td>
                <td>{item.entity_name ?? '—'}</td>
                <td>{formatDate(item.signed_date)}</td>
                <td>{formatDateTime(item.created_at)}</td>
                <td>
                  <OpenFileButton
                    bucket="sst-evidence"
                    path={item.file_path}
                    label="Abrir PDF"
                  />
                </td>
                {canEdit && (
                  <td>
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      disabled={deleteState.isLoading}
                      onClick={() => void handleDelete(item.id)}
                    >
                      Eliminar
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
