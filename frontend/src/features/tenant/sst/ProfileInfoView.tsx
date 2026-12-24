import { useState } from 'react';
import { Alert } from '../../../components/Alert';
import { FullScreenView } from '../../../components/FullScreenView';
import { OpenFileButton } from '../OpenFileButton';
import {
  newProfileInfoRow,
  type ProfileCustomColumn,
  type ProfileInfoRow,
} from './profileInfo';

interface ProfileInfoViewProps {
  open: boolean;
  row: ProfileInfoRow | null;
  canEdit: boolean;
  customColumns: ProfileCustomColumn[];
  onClose: () => void;
  onSave: (
    row: ProfileInfoRow,
    evidenceFile: File | null,
  ) => Promise<string | null>;
}

export function ProfileInfoView({
  open,
  row,
  canEdit,
  customColumns,
  onClose,
  onSave,
}: ProfileInfoViewProps) {
  const [draft, setDraft] = useState<ProfileInfoRow>(
    () => row ?? newProfileInfoRow(),
  );
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function update<K extends keyof ProfileInfoRow>(
    key: K,
    value: ProfileInfoRow[K],
  ) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function updateCustom(columnId: string, value: string) {
    setDraft((current) => ({
      ...current,
      custom: { ...current.custom, [columnId]: value },
    }));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!canEdit) return;
    if (draft.position.trim().length < 2) {
      setError('Escribe el cargo del perfil (mínimo 2 caracteres).');
      return;
    }
    setSaving(true);
    const message = await onSave(
      {
        ...draft,
        position: draft.position.trim(),
        tasks: draft.tasks.trim(),
        environment: draft.environment.trim(),
        risks: draft.risks.trim(),
        epp: draft.epp.trim(),
        restrictions: draft.restrictions.trim(),
        doctor: draft.doctor.trim(),
        evidence: draft.evidence.trim(),
      },
      evidenceFile,
    );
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
      title={
        !canEdit
          ? 'Perfil de cargo'
          : row
            ? 'Editar perfil de cargo'
            : 'Nuevo perfil de cargo'
      }
      eyebrow="SST · Información al médico de los perfiles de cargo · 3.1.3"
      onClose={onClose}
      wide
    >
      <form className="form-section profile-info-editor" onSubmit={handleSubmit}>
        <div className="form-section-heading">
          <div>
            <h3>Datos que recibe el médico ocupacional</h3>
            <p>
              Describe el cargo, las tareas, el medio donde se ejecuta la labor,
              los riesgos, los EPP y las restricciones o recomendaciones. Esta
              información se envía al médico o IPS para la evaluación
              ocupacional.
            </p>
          </div>
        </div>

        {error && (
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        )}
        {!canEdit && (
          <Alert tone="info">
            El perfil está en solo lectura. Necesitas el permiso sst.manage para
            editarlo.
          </Alert>
        )}

        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Cargo *</span>
            <input
              className="input"
              value={draft.position}
              disabled={!canEdit || saving}
              maxLength={180}
              placeholder="Ej.: Auxiliar administrativo"
              onChange={(event) => update('position', event.target.value)}
            />
          </label>
          <label className="field">
            <span>Médico o IPS que recibe</span>
            <input
              className="input"
              value={draft.doctor}
              disabled={!canEdit || saving}
              maxLength={180}
              placeholder="Ej.: IPS ocupacional / Dr. Pérez"
              onChange={(event) => update('doctor', event.target.value)}
            />
          </label>
          <label className="field field--full">
            <span>Tareas del cargo</span>
            <textarea
              className="input"
              rows={2}
              value={draft.tasks}
              disabled={!canEdit || saving}
              maxLength={1500}
              placeholder="Ej.: Digitación, atención presencial, archivo y reportes."
              onChange={(event) => update('tasks', event.target.value)}
            />
          </label>
          <label className="field field--full">
            <span>Medio donde se desarrolla la labor</span>
            <textarea
              className="input"
              rows={2}
              value={draft.environment}
              disabled={!canEdit || saving}
              maxLength={1000}
              placeholder="Ej.: Oficina con pantalla, silla ergonómica y atención al público."
              onChange={(event) => update('environment', event.target.value)}
            />
          </label>
          <label className="field field--full">
            <span>Riesgos del cargo</span>
            <textarea
              className="input"
              rows={2}
              value={draft.risks}
              disabled={!canEdit || saving}
              maxLength={1500}
              placeholder="Ej.: Ergonómico; visual; psicosocial. Separa cada riesgo con punto y coma."
              onChange={(event) => update('risks', event.target.value)}
            />
          </label>
          <label className="field field--full">
            <span>EPP requerido</span>
            <textarea
              className="input"
              rows={2}
              value={draft.epp}
              disabled={!canEdit || saving}
              maxLength={1000}
              placeholder="Ej.: Guantes; respirador; overol. Separa cada EPP con punto y coma."
              onChange={(event) => update('epp', event.target.value)}
            />
          </label>
          <label className="field field--full">
            <span>Restricciones o recomendaciones</span>
            <textarea
              className="input"
              rows={2}
              value={draft.restrictions}
              disabled={!canEdit || saving}
              maxLength={1200}
              placeholder="Ej.: Pausas activas; uso permanente de EPP; evitar levantamiento manual de cargas."
              onChange={(event) => update('restrictions', event.target.value)}
            />
          </label>
          <label className="field">
            <span>Fecha de envío al médico</span>
            <input
              className="input"
              type="date"
              value={draft.sent_date}
              disabled={!canEdit || saving}
              onChange={(event) => update('sent_date', event.target.value)}
            />
          </label>
          <label className="field">
            <span>Descripción de la evidencia</span>
            <input
              className="input"
              value={draft.evidence}
              disabled={!canEdit || saving}
              maxLength={240}
              placeholder="Ej.: Correo de envío, acuse de recibido o acta."
              onChange={(event) => update('evidence', event.target.value)}
            />
          </label>
          <label className="field">
            <span>PDF de evidencia</span>
            <input
              className="input"
              type="file"
              accept="application/pdf"
              disabled={!canEdit || saving}
              onChange={(event) =>
                setEvidenceFile(event.target.files?.[0] ?? null)
              }
            />
          </label>
          {draft.evidence_path && (
            <div className="field">
              <span>Evidencia cargada</span>
              <div className="annual-plan-evidence-current">
                <span>{draft.evidence_name || 'Evidencia del perfil'}</span>
                <div className="row-actions">
                  <OpenFileButton
                    bucket="sst-evidence"
                    path={draft.evidence_path}
                    label="Abrir PDF"
                  />
                  {canEdit && (
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      disabled={saving}
                      onClick={() =>
                        setDraft((current) => ({
                          ...current,
                          evidence_path: '',
                          evidence_name: '',
                        }))
                      }
                    >
                      Quitar referencia
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
          {evidenceFile && (
            <div className="field field--full">
              <span>Nuevo archivo seleccionado</span>
              <span className="table-secondary">{evidenceFile.name}</span>
            </div>
          )}
        </div>

        {customColumns.length > 0 && (
          <div className="annual-plan-editor__section">
            <div className="annual-plan-editor__section-head">
              <div>
                <h4>Campos adicionales de la tabla</h4>
                <p>
                  Columnas creadas para esta empresa. Se guardan en el mismo
                  registro del estándar.
                </p>
              </div>
            </div>
            <div className="form-grid form-grid--two">
              {customColumns.map((column) => (
                <label className="field" key={column.id}>
                  <span>{column.label}</span>
                  <input
                    className="input"
                    value={draft.custom[column.id] ?? ''}
                    disabled={!canEdit || saving}
                    maxLength={500}
                    onChange={(event) =>
                      updateCustom(column.id, event.target.value)
                    }
                  />
                </label>
              ))}
            </div>
          </div>
        )}

        <div className="form-actions">
          <button
            type="button"
            className="button button--ghost"
            onClick={onClose}
            disabled={saving}
          >
            {canEdit ? 'Cancelar' : 'Cerrar'}
          </button>
          {canEdit && (
            <button
              type="submit"
              className="button button--primary"
              data-standard-save="primary"
              disabled={saving}
            >
              {saving ? 'Guardando perfil…' : 'Guardar perfil'}
            </button>
          )}
        </div>
      </form>
    </FullScreenView>
  );
}
