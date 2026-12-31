import { evidenceStatus } from './evidenceStatus';
import { confirmAction } from '../../../lib/confirm';
import { useRef, useState } from 'react';
import { queryErrorMessage } from '../../../lib/api';
import { Alert } from '../../../components/Alert';
import { OpenFileButton } from '../OpenFileButton';
import {
  useVerifySstEvidenceFileMutation,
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
  /** Dentro de una vista de pantalla completa: sin título repetido. */
  embedded?: boolean;
}

interface EvidenceForm {
  title: string;
  entity_name: string;
  signed_date: string;
  expires_at: string;
  notes: string;
  file: File | null;
}

function emptyEvidence(): EvidenceForm {
  return {
    title: '',
    entity_name: '',
    signed_date: '',
    expires_at: '',
    notes: '',
    file: null,
  };
}

export function StandardEvidencePanel({
  workspace,
  canManage,
  onChanged,
  embedded = false,
}: StandardEvidencePanelProps) {
  const [form, setForm] = useState<EvidenceForm>(emptyEvidence);
  const [error, setError] = useState<string | null>(null);
  const [verify, check] = useVerifySstEvidenceFileMutation();
  const [notice, setNotice] = useState<string | null>(null);
  const [createEvidence] = useCreateSstStandardEvidenceMutation();
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const uploaded = useRef<{ file: File; path: string } | null>(null);
  const [deleteEvidence, deleteState] = useDeleteSstStandardEvidenceMutation();
  const { uploadPdf } = useStandardEvidenceUpload();
  const eligible = workspace.evidence.filter(item => evidenceStatus(item).eligible && item.year === workspace.year).length;
  const canEdit = canManage && workspace.can_edit;
  const guidance = STANDARD_GUIDANCE.find(
    (item) => item.code === workspace.standard.code,
  );
  const evidenceExamples = guidance?.evidence ?? [];
  const proofHint: Record<string, string> = {
    '1.1.1': 'El PDF por sí solo no acredita la designación. Revisa la asignación, la licencia y el curso del responsable.',
    '1.1.2': 'Registra la fecha de firma y asigna responsabilidades al responsable SST, la gerencia y todos los trabajadores.',
    '2.1.1': 'La fecha de firma debe coincidir con la fecha de la última política publicada con firmante en esta vigencia.',
    '3.1.5': 'Registra la entidad que custodia las historias y la fecha de firma del soporte.',
  };
  const primaryExample = evidenceExamples[0];

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting.current || !canEdit) return;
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
    if (form.expires_at && form.signed_date && form.expires_at < form.signed_date) {
      setError('El vencimiento no puede ser anterior a la firma.');
      return;
    }
    submitting.current = true;
    setSaving(true);
    try {
      // Si falla la vinculación, reintentar con el PDF ya subido.
      const path = uploaded.current?.file === form.file
        ? uploaded.current.path
        : await uploadPdf(form.file);
      uploaded.current = { file: form.file, path };
      await createEvidence({
        year: workspace.year,
        standard_code: workspace.standard.code,
        title: form.title.trim(),
        entity_name: form.entity_name.trim() || null,
        file_path: path,
        file_name: form.file.name,
        signed_date: form.signed_date || null,
        expires_at: form.expires_at || null,
        notes: form.notes.trim() || null,
      }).unwrap();
      uploaded.current = null;
      if (fileInput.current) fileInput.current.value = '';
      setForm(emptyEvidence());
      setNotice(`Evidencia vinculada al estándar en la vigencia ${workspace.year}.`);
      onChanged();
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo cargar la evidencia.'));
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!await confirmAction('¿Eliminar esta evidencia del expediente del estándar?')) {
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
    <section
      className="form-section standard-panel standard-evidence-panel"
      aria-labelledby={embedded ? undefined : 'standard-evidence-title'}
      aria-label={
        embedded
          ? `Evidencias específicas del estándar ${workspace.standard.code}`
          : undefined
      }
    >
      <div className="form-section-heading">
        <div>
          {!embedded && (
            <h3 id="standard-evidence-title">
              Evidencias específicas del estándar {workspace.standard.code}
            </h3>
          )}
          <p>
            Carga únicamente los documentos que demuestran este criterio. No
            adjuntes una política genérica si el estándar pide otro soporte.
          </p>
        </div>
        <span
          className={`badge ${eligible > 0 ? 'badge--self-compliant' : 'badge--none'}`}
        >
          {eligible} de {workspace.evidence.length} soportes válidos para {workspace.year}
        </span>
      </div>

      {evidenceExamples.length > 0 && (
        <div className="standard-evidence-examples">
          <span className="table-secondary">
            Soportes que el auditor espera para este estándar (clic para usar como título):
          </span>
          <div>
            {evidenceExamples.map((example) => (
              <button
                key={example}
                type="button"
                className={`standard-evidence-example${form.title === example ? ' standard-evidence-example--active' : ''}`}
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

      {proofHint[workspace.standard.code] && (
        <p className="table-secondary">{proofHint[workspace.standard.code]}</p>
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
                disabled={saving}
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
                disabled={saving}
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
                disabled={saving}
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
              <span>Vence el (opcional)</span>
              <input
                disabled={saving}
                className="input"
                type="date"
                value={form.expires_at}
                min={form.signed_date || undefined}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    expires_at: event.target.value,
                  }))
                }
              />
              <span className="form-note">
                El PDF se registra en {workspace.year}. La fecha de firma no cambia la vigencia seleccionada.
              </span>
            </label>
            <label className="field">
              <span>PDF firmado *</span>
              <input
                disabled={saving}
                className="input"
                type="file"
                ref={fileInput}
                accept="application/pdf"
                onChange={(event) => {
                  const file = event.target.files?.[0] ?? null;
                  uploaded.current = null;
                  setForm((current) => ({ ...current, file }));
                }}
              />
              {form.file && (
                <span className="form-note">
                  Seleccionado: <strong>{form.file.name}</strong> (
                  {Math.max(1, Math.round(form.file.size / 1024))} KB)
                </span>
              )}
            </label>
          </div>
          <label className="field">
            <span>Notas de la evidencia</span>
            <textarea
              disabled={saving}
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
              disabled={saving}
            >
              {saving ? 'Cargando…' : 'Cargar evidencia'}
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
              <th>Vigencia</th>
              <th>Cargada</th>
              <th>Archivo</th>
              {canEdit && <th>Acciones</th>}
            </tr>
          </thead>
          <tbody>
            {workspace.evidence.length === 0 && (
              <tr>
                <td colSpan={canEdit ? 7 : 6} className="table-empty">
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
                <td>{formatDate(item.signed_date)}<div className="table-secondary">Vigencia {item.year ?? workspace.year}</div></td>
                <td>
                  <span className={`badge eco-badge eco-badge--${evidenceStatus(item).tone}`}>
                    {evidenceStatus(item).label}
                  </span>
                  <div className="table-secondary">
                    {item.expires_at
                      ? `Vence ${formatDate(item.expires_at)}`
                      : 'Sin vencimiento'}
                  </div>
                </td>
                <td>{formatDateTime(item.created_at)}</td>
                <td>
                  <OpenFileButton
                    bucket="sst-evidence"
                    path={item.file_path}
                    label="Abrir PDF"
                  />
                  <button type="button" className="button button--ghost button--small"
                    disabled={check.isLoading} onClick={() => void verify(item.id)}>
                    {check.originalArgs === item.id && check.isLoading ? 'Verificando…' : 'Verificar archivo'}
                  </button>
                  {check.originalArgs === item.id && (
                    <div role="status">
                      {check.isError ? queryErrorMessage(check.error, 'No se pudo verificar el archivo.')
                        : check.data ? `PDF disponible · ${check.data.bytes.toLocaleString('es-CO')} bytes` : null}
                    </div>
                  )}
                </td>
                {canEdit && (
                  <td>
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      disabled={saving || deleteState.isLoading}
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
