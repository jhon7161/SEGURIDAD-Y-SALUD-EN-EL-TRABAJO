import { useEffect, useState } from 'react';
import { queryErrorMessage } from '../../lib/api';
import { Alert } from '../../components/Alert';
import { FullScreenView } from '../../components/FullScreenView';
import { OpenFileButton } from './OpenFileButton';
import { DiscAssessmentDialog } from './DiscAssessmentDialog';
import {
  useAddStageMutation,
  useCreateUploadUrlMutation,
  useGetApplicationStagesQuery,
  useUpdateSelectionStageMutation,
  type Application,
  type SelectionStage,
  type SelectionStageType,
} from '../api/tenantApi';

interface SelectionStagesDialogProps {
  open: boolean;
  application: Application | null;
  initialType?: SelectionStageType;
  onClose: () => void;
}

const TYPE_LABELS: Record<SelectionStageType, string> = {
  screening: 'Filtro inicial',
  interview: 'Entrevista',
  tests: 'Prueba técnica',
  references: 'Verificación de referencias',
  offer: 'Propuesta / oferta',
  selected: 'Selección',
  other: 'Otra etapa',
};

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pendiente',
  passed: 'Aprobada',
  failed: 'No aprobada',
};

const STATUS_CLASSES: Record<string, string> = {
  pending: 'badge badge--self-pending',
  passed: 'badge badge--self-compliant',
  failed: 'badge badge--self-non-compliant',
};

const STAGE_ORDER: Record<SelectionStageType, number> = {
  screening: 1,
  interview: 2,
  tests: 3,
  references: 4,
  offer: 5,
  selected: 6,
  other: 7,
};

interface StageForm {
  stage_type: SelectionStageType;
  stage_name: string;
  status: 'pending' | 'passed' | 'failed';
  score: string;
  scheduled_at: string;
  completed_at: string;
  notes: string;
  reference_name: string;
  reference_company: string;
  reference_phone: string;
  reference_relationship: string;
  salary: string;
  start_date: string;
}

function emptyForm(type: SelectionStageType = 'screening'): StageForm {
  return {
    stage_type: type,
    stage_name: TYPE_LABELS[type],
    status: 'pending',
    score: '',
    scheduled_at: '',
    completed_at: '',
    notes: '',
    reference_name: '',
    reference_company: '',
    reference_phone: '',
    reference_relationship: '',
    salary: '',
    start_date: '',
  };
}

function toLocalInput(value: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function formatDate(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
}

const EMPTY_LIST: never[] = [];

export function SelectionStagesDialog({
  open,
  application,
  initialType,
  onClose,
}: SelectionStagesDialogProps) {
  const { data, isFetching } = useGetApplicationStagesQuery(
    application?.id ?? '',
    { skip: !open || !application },
  );
  const [addStage, { isLoading: creating }] = useAddStageMutation();
  const [updateStage, { isLoading: updating }] =
    useUpdateSelectionStageMutation();
  const [createUploadUrl] = useCreateUploadUrlMutation();
  const [editing, setEditing] = useState<SelectionStage | null>(null);
  const [form, setForm] = useState<StageForm>(emptyForm);
  const [autoSelected, setAutoSelected] = useState(false);
  const [discOpen, setDiscOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const stages = data?.items ?? EMPTY_LIST;
  const saving = creating || updating;

  useEffect(() => {
    if (!open) return;
    setEditing(null);
    setForm(emptyForm(initialType ?? 'screening'));
    setAutoSelected(false);
    setDiscOpen(false);
    setFile(null);
    setError(null);
    setNotice(null);
  }, [open, application?.id, initialType]);

  useEffect(() => {
    if (!open || autoSelected || editing || !initialType) return;
    if (
      !['screening', 'interview', 'tests', 'references', 'offer'].includes(
        initialType,
      )
    ) {
      return;
    }
    if (stages.length === 0) return;
    const pending = stages.find(
      (stage) => stage.stage_type === initialType && stage.status === 'pending',
    );
    setAutoSelected(true);
    if (pending) {
      startEdit(pending);
    }
    // startEdit solo actualiza estado y autoSelected evita bucles de sincronización.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, stages, initialType, editing, autoSelected]);

  function startEdit(stage: SelectionStage) {
    setEditing(stage);
    const metadata = stage.metadata ?? {};
    const firstReference = application?.references?.[0];
    setForm({
      stage_type: stage.stage_type,
      stage_name: stage.stage_name,
      status: stage.status,
      score: stage.score === null ? '' : String(stage.score),
      scheduled_at: toLocalInput(stage.scheduled_at),
      completed_at: toLocalInput(stage.completed_at),
      notes: stage.notes ?? '',
      reference_name: String(metadata.reference_name ?? firstReference?.name ?? ''),
      reference_company: String(
        metadata.reference_company ?? firstReference?.company ?? '',
      ),
      reference_phone: String(
        metadata.reference_phone ?? firstReference?.phone ?? '',
      ),
      reference_relationship: String(
        metadata.reference_relationship ?? firstReference?.relationship ?? '',
      ),
      salary: metadata.salary === undefined ? '' : String(metadata.salary),
      start_date: String(metadata.start_date ?? ''),
    });
    setFile(null);
    setError(null);
    setNotice(null);
  }

  async function uploadEvidence(): Promise<{
    path: string | null;
    name: string | null;
  }> {
    if (!file || !application) {
      return {
        path: editing?.evidence_path ?? null,
        name: editing?.evidence_name ?? null,
      };
    }
    const signed = await createUploadUrl({
      purpose: 'recruitment_evidence',
      application_id: application.id,
      file_name: file.name,
      mime_type: file.type as
        | 'application/pdf'
        | 'image/png'
        | 'image/jpeg'
        | 'image/webp',
      size_bytes: file.size,
    }).unwrap();
    const response = await fetch(signed.signed_url, {
      method: 'PUT',
      body: file,
      headers: { 'Content-Type': file.type },
    });
    if (!response.ok) throw new Error('No se pudo subir la evidencia');
    return { path: signed.path, name: file.name };
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!application) return;
    setError(null);
    setNotice(null);
    try {
      const evidence = await uploadEvidence();
      const metadata: Record<string, unknown> = {
        ...(editing?.metadata ?? {}),
      };
      if (form.stage_type === 'references') {
        metadata.reference_name = form.reference_name.trim() || null;
        metadata.reference_company = form.reference_company.trim() || null;
        metadata.reference_phone = form.reference_phone.trim() || null;
        metadata.reference_relationship =
          form.reference_relationship.trim() || null;
      }
      if (form.stage_type === 'offer') {
        metadata.salary = form.salary ? Number(form.salary) : null;
        metadata.start_date = form.start_date || null;
      }
      const body = {
        stage_name: form.stage_name.trim() || TYPE_LABELS[form.stage_type],
        stage_type: form.stage_type,
        stage_order: STAGE_ORDER[form.stage_type] ?? 7,
        status: form.status,
        score: form.score === '' ? null : Number(form.score),
        scheduled_at: form.scheduled_at
          ? new Date(form.scheduled_at).toISOString()
          : null,
        completed_at: form.completed_at
          ? new Date(form.completed_at).toISOString()
          : null,
        evidence_path: evidence.path,
        evidence_name: evidence.name,
        notes: form.notes.trim() || null,
        metadata,
      };
      if (editing) {
        await updateStage({ id: editing.id, body }).unwrap();
        setNotice('Etapa actualizada.');
      } else {
        await addStage({ applicationId: application.id, ...body }).unwrap();
        setNotice('Etapa registrada.');
      }
      setEditing(null);
      setForm(emptyForm());
      setFile(null);
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo guardar la etapa.'));
    }
  }

  return (
    <FullScreenView
      open={open}
      title="Etapas del proceso de selección"
      eyebrow={
        application
          ? `${application.full_name} · ${application.vacancy_title ?? 'Vacante'}`
          : 'Selección'
      }
      onClose={onClose}
      wide
    >
      <div className="form-section">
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

        <div className="form-section-heading">
          <div>
            <h3>Seguimiento por etapas</h3>
            <p>
              Para avanzar, la etapa actual debe estar aprobada. La prueba DISC
              y la lectura del psicólogo quedan como evidencia de la etapa de
              pruebas.
            </p>
          </div>
          <div className="row-actions">
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => setDiscOpen(true)}
              disabled={!application}
            >
              Prueba DISC
            </button>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Etapa</th>
                <th>Estado</th>
                <th>Puntaje</th>
                <th>Fechas</th>
                <th>Evidencia</th>
                <th>Responsable</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {isFetching && (
                <tr>
                  <td colSpan={7} className="table-empty">
                    Cargando etapas…
                  </td>
                </tr>
              )}
              {!isFetching && stages.length === 0 && (
                <tr>
                  <td colSpan={7} className="table-empty">
                    Aún no hay etapas registradas.
                  </td>
                </tr>
              )}
              {stages.map((stage) => (
                <tr key={stage.id}>
                  <td>
                    <div className="table-primary">
                      {TYPE_LABELS[stage.stage_type] ?? stage.stage_name}
                    </div>
                    <div className="table-secondary">{stage.stage_name}</div>
                    {stage.notes && (
                      <div className="table-secondary">{stage.notes}</div>
                    )}
                    {stage.stage_type === 'tests' &&
                      Boolean(stage.metadata.disc_profile_name) && (
                        <div className="table-secondary">
                          DISC: {String(stage.metadata.disc_profile_name)}
                          {stage.metadata.disc_status === 'reviewed'
                            ? ' · lectura psicológica registrada'
                            : ' · pendiente de lectura psicológica'}
                        </div>
                      )}
                  </td>
                  <td>
                    <span className={STATUS_CLASSES[stage.status] ?? 'badge'}>
                      {STATUS_LABELS[stage.status] ?? stage.status}
                    </span>
                  </td>
                  <td>{stage.score === null ? '—' : stage.score}</td>
                  <td>
                    <div>Prog.: {formatDate(stage.scheduled_at)}</div>
                    <div className="table-secondary">
                      Real.: {formatDate(stage.completed_at)}
                    </div>
                  </td>
                  <td>
                    {stage.evidence_path ? (
                      <OpenFileButton
                        bucket="employee-documents"
                        path={stage.evidence_path}
                        label="Abrir"
                      />
                    ) : (
                      <span className="table-secondary">Sin archivo</span>
                    )}
                  </td>
                  <td>{stage.reviewer_name ?? '—'}</td>
                  <td className="table-actions">
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      onClick={() => startEdit(stage)}
                    >
                      Editar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <form className="form-section" onSubmit={handleSubmit}>
          <div className="form-section-heading">
            <h3>{editing ? 'Editar etapa' : 'Registrar nueva etapa'}</h3>
            <p>
              Filtro, pruebas, referencias y propuesta quedan con puntaje,
              evidencia y trazabilidad.
            </p>
          </div>
          <div className="form-grid form-grid--three">
            <label className="field">
              <span>Tipo de etapa</span>
              <select
                className="input"
                value={form.stage_type}
                onChange={(event) => {
                  const type = event.target.value as SelectionStageType;
                  setForm((prev) => ({
                    ...prev,
                    stage_type: type,
                    stage_name: TYPE_LABELS[type],
                  }));
                }}
              >
                <option value="interview" disabled>
                  Entrevista (usar agenda)
                </option>
                <option value="selected" disabled>
                  Selección
                </option>
                {(Object.keys(TYPE_LABELS) as SelectionStageType[])
                  .filter((type) => type !== 'interview' && type !== 'selected')
                  .map((type) => (
                    <option key={type} value={type}>
                      {TYPE_LABELS[type]}
                    </option>
                  ))}
              </select>
            </label>
            <label className="field">
              <span>Nombre de la etapa</span>
              <input
                className="input"
                value={form.stage_name}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    stage_name: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Resultado</span>
              <select
                className="input"
                value={form.status}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    status: event.target.value as StageForm['status'],
                  }))
                }
              >
                <option value="pending">Pendiente</option>
                <option value="passed">Aprobada</option>
                <option value="failed">No aprobada</option>
              </select>
            </label>
            <label className="field">
              <span>Puntaje (0 a 100)</span>
              <input
                className="input"
                type="number"
                min={0}
                max={100}
                value={form.score}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, score: event.target.value }))
                }
              />
            </label>
            <label className="field">
              <span>Fecha programada</span>
              <input
                className="input"
                type="datetime-local"
                value={form.scheduled_at}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    scheduled_at: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Fecha de realización</span>
              <input
                className="input"
                type="datetime-local"
                value={form.completed_at}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    completed_at: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field field--wide">
              <span>Observaciones</span>
              <textarea
                className="input"
                rows={2}
                value={form.notes}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, notes: event.target.value }))
                }
              />
            </label>
            <label className="field field--wide">
              <span>Evidencia (PDF o imagen)</span>
              <input
                className="input"
                type="file"
                accept="application/pdf,image/png,image/jpeg,image/webp"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
              <span className="form-note">
                {editing?.evidence_name
                  ? `Evidencia actual: ${editing.evidence_name}`
                  : 'Adjunta el resultado de la prueba, referencias o soporte de la propuesta.'}
              </span>
            </label>
          </div>

          {form.stage_type === 'references' && (
            <div className="form-grid form-grid--two">
              <div className="reference-suggestions field--span-2">
                <h4>Referencias aportadas por el candidato</h4>
                {application?.references && application.references.length > 0 ? (
                  <>
                    <p className="table-secondary">
                      Úsalas para verificar la información y completar el
                      resultado de la etapa.
                    </p>
                    <div className="reference-suggestion-grid">
                      {application.references.map((reference) => (
                        <div className="reference-suggestion" key={reference.id}>
                          <strong>{reference.name}</strong>
                          <span>
                            {[reference.company, reference.relationship]
                              .filter(Boolean)
                              .join(' · ') || 'Sin empresa o relación'}
                          </span>
                          <span>{reference.phone ?? 'Sin teléfono'}</span>
                          <button
                            type="button"
                            className="link-button"
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                reference_name: reference.name,
                                reference_company: reference.company ?? '',
                                reference_phone: reference.phone ?? '',
                                reference_relationship:
                                  reference.relationship ?? '',
                              }))
                            }
                          >
                            Usar esta referencia
                          </button>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="form-note">
                    El candidato no registró referencias al postularse. Puedes
                    solicitarlas y registrarlas manualmente.
                  </p>
                )}
              </div>
              <label className="field">
                <span>Nombre de la referencia</span>
                <input
                  className="input"
                  value={form.reference_name}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      reference_name: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Empresa</span>
                <input
                  className="input"
                  value={form.reference_company}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      reference_company: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Teléfono</span>
                <input
                  className="input"
                  value={form.reference_phone}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      reference_phone: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="field">
                <span>Relación / cargo</span>
                <input
                  className="input"
                  value={form.reference_relationship}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      reference_relationship: event.target.value,
                    }))
                  }
                />
              </label>
            </div>
          )}

          {form.stage_type === 'offer' && (
            <div className="form-grid form-grid--two">
              <label className="field">
                <span>Salario propuesto (COP)</span>
                <input
                  className="input"
                  type="number"
                  min={0}
                  value={form.salary}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, salary: event.target.value }))
                  }
                />
              </label>
              <label className="field">
                <span>Fecha de ingreso propuesta</span>
                <input
                  className="input"
                  type="date"
                  value={form.start_date}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      start_date: event.target.value,
                    }))
                  }
                />
              </label>
            </div>
          )}

          <div className="form-actions">
            {editing && (
              <button
                type="button"
                className="button button--ghost"
                onClick={() => {
                  setEditing(null);
                  setForm(emptyForm());
                  setFile(null);
                }}
              >
                Cancelar edición
              </button>
            )}
            <button
              type="submit"
              className="button button--primary"
              disabled={saving}
            >
              {saving
                ? 'Guardando…'
                : editing
                  ? 'Guardar etapa'
                  : 'Registrar etapa'}
            </button>
          </div>
        </form>
      </div>
      <DiscAssessmentDialog
        open={discOpen}
        application={application}
        onClose={() => setDiscOpen(false)}
        onSaved={() => setNotice('Prueba DISC actualizada.')}
      />
    </FullScreenView>
  );
}
