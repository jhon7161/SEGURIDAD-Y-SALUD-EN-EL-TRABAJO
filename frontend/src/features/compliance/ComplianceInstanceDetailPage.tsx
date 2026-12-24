import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { Alert } from '../../components/Alert';
import { queryErrorMessage } from '../../lib/api';
import { confirmAction } from '../../lib/confirm';
import { formatBytes, formatDateOnly, formatDateTime } from '../../lib/format';
import {
  useAddComplianceCommentMutation,
  useAddComplianceEvidenceMutation,
  useCreateUploadUrlMutation,
  useDeleteComplianceInstanceMutation,
  useGetComplianceInstanceQuery,
  useGetEmployeesQuery,
  useGetTenantUsersQuery,
  useUpdateComplianceInstanceMutation,
  type ComplianceInstance,
  type UpdateComplianceInstanceInput,
} from '../api/tenantApi';
import { allowedMime, uploadFileToSignedUrl } from '../tenant/files';
import { OpenFileButton } from '../tenant/OpenFileButton';
import {
  AREA_LABELS,
  AREA_SHORT_LABELS,
  STATUS_CLASSES,
  STATUS_LABELS,
  STORED_STATUS_OPTIONS,
  daysLabel,
} from './complianceUi';

const ACTIVITY_LABELS: Record<string, string> = {
  created: 'Obligación creada',
  status: 'Actualización de estado',
  evidence: 'Evidencia cargada',
  comment: 'Comentario',
  closure: 'Cierre de vigencia',
  alert: 'Alerta automática',
};

const ACTIVITY_ICONS: Record<string, string> = {
  created: '＋',
  status: '↻',
  evidence: '▤',
  comment: '✎',
  closure: '✓',
  alert: '!',
};

const SOURCE_LABELS: Record<string, string> = {
  manual: 'Tarea manual del calendario',
  emo_exam: 'Sincronizado desde EMO / próximo examen',
  post_incapacidad: 'Sincronizado por 30+ días de incapacidad',
  committee_election: 'Sincronizado desde Comités y elecciones',
  management_record: 'Sincronizado desde gestión SST',
  committee_inspection: 'Sincronizado desde inspección del comité',
  emergency_drill: 'Sincronizado desde simulacros',
  epp_inspection: 'Sincronizado desde EPP especial',
  equipment_maintenance: 'Sincronizado desde equipos e instalaciones',
};

function initialForm(instance: ComplianceInstance) {
  return {
    status: instance.status,
    justification: instance.justification ?? '',
    notes: instance.notes ?? '',
    due_date: instance.due_date,
    responsible_name: instance.responsible_name ?? '',
    responsible_user_id: instance.responsible_user_id ?? '',
    responsible_employee_id: instance.responsible_employee_id ?? '',
  };
}

export function ComplianceInstanceDetailPage({
  instanceId,
}: {
  instanceId?: string;
} = {}) {
  const { id: routeId = '' } = useParams();
  const id = instanceId ?? routeId;
  const navigate = useNavigate();
  const context = useAppSelector((state) => state.auth.context);
  const permissions = context?.permissions ?? [];
  const readOnly = Boolean(context?.read_only);

  const detailQuery = useGetComplianceInstanceQuery(id, { skip: !id });
  const instance = detailQuery.data?.instance;
  const evidence = detailQuery.data?.evidence ?? [];
  const activities = detailQuery.data?.activities ?? [];

  const canManage =
    permissions.includes('compliance.manage') ||
    permissions.includes('compliance.close');
  const isResponsible = Boolean(
    instance &&
      ((instance.responsible_user_id &&
        instance.responsible_user_id === context?.user_id) ||
        (instance.responsible_employee_id &&
          instance.responsible_employee_id === context?.employee_id)),
  );
  const canEdit = !readOnly && Boolean(instance) && (canManage || isResponsible);

  const usersQuery = useGetTenantUsersQuery(undefined, {
    skip: !canManage || !instance,
  });
  const employeesQuery = useGetEmployeesQuery(
    {},
    { skip: !canManage || !instance },
  );
  const users = (usersQuery.data?.items ?? []).filter(
    (user) => user.status === 'active' && Boolean(user.user_id),
  );
  const employees = (employeesQuery.data?.items ?? []).filter(
    (employee) =>
      employee.employment_status !== 'terminated' &&
      employee.employment_status !== 'inactive',
  );

  const [updateInstance, updateState] = useUpdateComplianceInstanceMutation();
  const [deleteInstance, deleteState] = useDeleteComplianceInstanceMutation();
  const [addEvidence, addEvidenceState] = useAddComplianceEvidenceMutation();
  const [addComment, addCommentState] = useAddComplianceCommentMutation();
  const [createUploadUrl] = useCreateUploadUrlMutation();

  const [form, setForm] = useState(() =>
    instance
      ? initialForm(instance)
      : {
          status: 'pending' as ComplianceInstance['status'],
          justification: '',
          notes: '',
          due_date: '',
          responsible_name: '',
          responsible_user_id: '',
          responsible_employee_id: '',
        },
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [evidenceNotes, setEvidenceNotes] = useState('');
  const [comment, setComment] = useState('');

  useEffect(() => {
    if (!instance) return;
    setForm(initialForm(instance));
  }, [instance?.id, instance?.updated_at]);

  const missingJustification =
    form.status === 'not_applicable' && form.justification.trim().length === 0;
  const saving = updateState.isLoading;
  const uploading = addEvidenceState.isLoading;

  const selectedEmployeeName = useMemo(() => {
    const employee = employees.find(
      (item) => item.id === form.responsible_employee_id,
    );
    if (!employee) return '';
    return `${employee.first_name} ${employee.last_name ?? ''}`.trim();
  }, [employees, form.responsible_employee_id]);

  const selectedUserName = useMemo(() => {
    const user = users.find((item) => item.user_id === form.responsible_user_id);
    return user?.full_name ?? '';
  }, [users, form.responsible_user_id]);

  if (detailQuery.isLoading) {
    return (
      <div className="compliance-loading" role="status">
        <span className="spinner" aria-hidden="true" />
        Cargando obligación…
      </div>
    );
  }

  if (detailQuery.isError || !instance) {
    return (
      <div className="empty-state">
        <span className="empty-icon" aria-hidden="true">
          ⚠
        </span>
        <h2>No se pudo abrir la obligación</h2>
        <p>
          {queryErrorMessage(
            detailQuery.error,
            'La obligación no existe o no tienes acceso a ella.',
          )}
        </p>
        <div className="row-actions">
          <button
            type="button"
            className="button button--primary"
            onClick={() => void detailQuery.refetch()}
          >
            Reintentar
          </button>
          <Link to="/app/cumplimiento?seccion=calendario" className="button button--ghost">
            Volver al calendario
          </Link>
        </div>
      </div>
    );
  }

  const yearQuery = `?year=${instance.year}`;
  const currentInstanceId = instance.id;
  const currentDueDate = instance.due_date;

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setNotice(null);
    setError(null);
    if (missingJustification) {
      setError('Para marcar «No aplica» debes registrar una justificación.');
      return;
    }
    try {
      const body: UpdateComplianceInstanceInput = {
        status: form.status,
        justification: form.justification.trim() || null,
        notes: form.notes.trim() || null,
      };
      if (canManage) {
        body.due_date = form.due_date || currentDueDate;
        body.responsible_name = form.responsible_name.trim() || null;
        body.responsible_user_id = form.responsible_user_id || null;
        body.responsible_employee_id = form.responsible_employee_id || null;
      }
      await updateInstance({ id: currentInstanceId, body }).unwrap();
      setNotice('Avance guardado. El tablero y las alertas quedan actualizados.');
    } catch (saveError) {
      setError(
        queryErrorMessage(saveError, 'No se pudo guardar la obligación.'),
      );
    }
  }

  async function handleEvidenceUpload(event: React.FormEvent) {
    event.preventDefault();
    setNotice(null);
    setError(null);
    if (!evidenceFile) {
      setError('Selecciona un archivo de evidencia (PDF o imagen).');
      return;
    }
    const mime = allowedMime(evidenceFile);
    if (!mime) {
      setError('La evidencia debe ser PDF, PNG, JPG o WEBP.');
      return;
    }
    if (evidenceFile.size > 10 * 1024 * 1024) {
      setError('La evidencia no puede superar 10 MB.');
      return;
    }
    try {
      const upload = await createUploadUrl({
        purpose: 'compliance_evidence',
        instance_id: currentInstanceId,
        file_name: evidenceFile.name,
        mime_type: mime,
        size_bytes: evidenceFile.size,
      }).unwrap();
      await uploadFileToSignedUrl(upload, evidenceFile);
      await addEvidence({
        id: currentInstanceId,
        body: {
          file_path: upload.path,
          file_name: evidenceFile.name,
          mime_type: evidenceFile.type,
          size_bytes: evidenceFile.size,
          notes: evidenceNotes.trim() || null,
        },
      }).unwrap();
      setEvidenceFile(null);
      setEvidenceNotes('');
      setNotice('Evidencia cargada correctamente.');
      const input = document.getElementById(
        'compliance-evidence-file',
      ) as HTMLInputElement | null;
      if (input) input.value = '';
    } catch (uploadError) {
      setError(
        queryErrorMessage(uploadError, 'No se pudo cargar la evidencia.'),
      );
    }
  }

  async function handleDeleteManual() {
    if (!instance || instance.source_type !== 'manual') return;
    if (
      !(await confirmAction(
        `¿Eliminar la tarea manual «${instance.title}»? Esta acción no se puede deshacer.`,
      ))
    ) {
      return;
    }
    setError(null);
    try {
      await deleteInstance(instance.id).unwrap();
      navigate(`/app/cumplimiento?seccion=calendario&year=${instance.year}`);
    } catch (deleteError) {
      setError(
        queryErrorMessage(deleteError, 'No se pudo eliminar la tarea manual.'),
      );
    }
  }

  async function handleComment(event: React.FormEvent) {
    event.preventDefault();
    setNotice(null);
    setError(null);
    if (comment.trim().length === 0) return;
    try {
      await addComment({
        id: currentInstanceId,
        body: { body: comment.trim() },
      }).unwrap();
      setComment('');
      setNotice('Comentario agregado al historial.');
    } catch (commentError) {
      setError(
        queryErrorMessage(commentError, 'No se pudo agregar el comentario.'),
      );
    }
  }

  return (
    <section className="compliance-page compliance-detail-page" aria-labelledby="compliance-detail-title">
      <div className="compliance-detail-top">
        <Link
          to={`/app/cumplimiento?seccion=calendario${yearQuery.replace('?', '&')}`}
          className="button button--ghost button--small"
        >
          ← Volver al calendario
        </Link>
        <Link
          to={`/app/cumplimiento${yearQuery}`}
          className="button button--ghost button--small"
        >
          Ver tablero
        </Link>
        {instance.source_type === 'manual' && canManage && !readOnly && (
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => void handleDeleteManual()}
            disabled={deleteState.isLoading}
          >
            {deleteState.isLoading ? 'Eliminando…' : 'Eliminar tarea'}
          </button>
        )}
      </div>

      <header className="compliance-detail-header">
        <div>
          <div className="compliance-detail-badges">
            <span className="module-chip">{AREA_LABELS[instance.area]}</span>
            {instance.category && (
              <span className="chip">{instance.category}</span>
            )}
            <span className={STATUS_CLASSES[instance.effective_status]}>
              {STATUS_LABELS[instance.effective_status]}
            </span>
            {instance.status !== instance.effective_status && (
              <span className="chip">
                {STORED_STATUS_OPTIONS.find(
                  (option) => option.value === instance.status,
                )?.label ?? instance.status}
              </span>
            )}
          </div>
          <h1 id="compliance-detail-title">{instance.title}</h1>
          <p>
            {instance.legal_norm ?? 'Sin norma asociada'}
            {instance.legal_article ? ` · ${instance.legal_article}` : ''}
          </p>
        </div>
        <div className="compliance-detail-hero">
          <div>
            <span className="stat-label">Vence</span>
            <strong>{formatDateOnly(instance.due_date)}</strong>
            <span className="table-secondary">{daysLabel(instance)}</span>
          </div>
          <div>
            <span className="stat-label">Responsable</span>
            <strong>{instance.responsible_name ?? 'Sin asignar'}</strong>
            <span className="table-secondary">
              {instance.evidence_count} evidencia
              {instance.evidence_count === 1 ? '' : 's'}
            </span>
          </div>
        </div>
      </header>

      {context?.read_only && (
        <Alert tone="info">
          La empresa está en modo solo lectura. Puedes revisar el detalle, pero
          no guardar cambios ni cargar evidencias.
        </Alert>
      )}
      {!context?.read_only && !canEdit && (
        <Alert tone="info" title="Solo lectura">
          Tu rol puede consultar esta obligación, pero solo quien la gestiona o
          su responsable asignado puede actualizarla y cargar evidencias.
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

      <div className="compliance-detail-layout">
        <div className="compliance-detail-main">
          <section className="panel compliance-panel" aria-labelledby="compliance-detail-steps">
            <div className="panel-header">
              <div>
                <h2 id="compliance-detail-steps">Cómo cumplir esta obligación</h2>
                <p>
                  Pasos sugeridos, evidencia esperada y fundamento normativo.
                </p>
              </div>
            </div>

            {instance.description && (
              <p className="compliance-detail-description">{instance.description}</p>
            )}

            {instance.steps.length > 0 ? (
              <ol className="compliance-steps">
                {instance.steps.map((step, index) => (
                  <li key={`${index}-${step}`}>
                    <span className="compliance-steps__number" aria-hidden="true">
                      {index + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="table-secondary">
                Esta obligación no tiene pasos detallados. Usa la descripción y
                la evidencia esperada como guía.
              </p>
            )}

            <dl className="compliance-facts">
              <div>
                <dt>Evidencia esperada</dt>
                <dd>{instance.evidence_hint ?? 'Evidencia documental del cumplimiento.'}</dd>
              </div>
              <div>
                <dt>Fundamento</dt>
                <dd>
                  {instance.legal_norm ?? 'Sin norma registrada'}
                  {instance.legal_article ? ` · ${instance.legal_article}` : ''}
                  {instance.legal_url && (
                    <>
                      {' · '}
                      <a
                        href={instance.legal_url}
                        target="_blank"
                        rel="noreferrer"
                        className="compliance-inline-link"
                      >
                        Consultar norma
                      </a>
                    </>
                  )}
                </dd>
              </div>
              <div>
                <dt>Vencimiento original</dt>
                <dd>{formatDateOnly(instance.original_due_date)}</dd>
              </div>
              {instance.source_key && (
                <div>
                  <dt>Referencia</dt>
                  <dd>
                    {instance.source_key}
                    {instance.source_type === 'standard' && (
                      <>
                        {' · '}
                        <Link
                          to={`/app/sst?seccion=estandares&estandar=${instance.source_key}&tab=registro`}
                          className="compliance-inline-link"
                        >
                          Abrir estándar
                        </Link>
                      </>
                    )}
                  </dd>
                </div>
              )}
            </dl>

            {instance.action_path && (
              <div className="row-actions">
                <Link
                  to={instance.action_path}
                  className="button button--ghost button--small"
                >
                  Ir al módulo relacionado
                </Link>
              </div>
            )}
          </section>

          <section className="panel compliance-panel" aria-labelledby="compliance-detail-evidence">
            <div className="panel-header">
              <div>
                <h2 id="compliance-detail-evidence">Evidencias</h2>
                <p>
                  Soporte documental que demuestra el cumplimiento de la
                  obligación. Cada carga queda registrada en el historial.
                </p>
              </div>
              <span className="count-pill">{evidence.length}</span>
            </div>

            {canEdit && (
              <form className="compliance-upload-form" onSubmit={handleEvidenceUpload}>
                <label className="field">
                  <span>Archivo de evidencia (PDF, PNG, JPG o WEBP · máx. 10 MB)</span>
                  <input
                    id="compliance-evidence-file"
                    className="input"
                    type="file"
                    accept="application/pdf,image/png,image/jpeg,image/webp"
                    onChange={(event) =>
                      setEvidenceFile(event.target.files?.[0] ?? null)
                    }
                    disabled={uploading}
                  />
                </label>
                <label className="field">
                  <span>Nota de la evidencia (opcional)</span>
                  <input
                    className="input"
                    value={evidenceNotes}
                    onChange={(event) => setEvidenceNotes(event.target.value)}
                    placeholder="Ej. Acta firmada, plan aprobado, radicado…"
                    disabled={uploading}
                  />
                </label>
                <button
                  type="submit"
                  className="button button--secondary button--small"
                  disabled={uploading || !evidenceFile}
                >
                  {uploading ? 'Cargando evidencia…' : 'Cargar evidencia'}
                </button>
              </form>
            )}

            {evidence.length === 0 ? (
              <div className="empty-state empty-state--compact">
                <h3>Sin evidencias cargadas</h3>
                <p>
                  {canEdit
                    ? 'Adjunta el primer soporte para respaldar el cumplimiento de esta obligación.'
                    : 'Aún no hay soportes asociados a esta obligación.'}
                </p>
              </div>
            ) : (
              <ul className="compliance-evidence-list">
                {evidence.map((item) => (
                  <li key={item.id}>
                    <div>
                      <strong>{item.file_name}</strong>
                      <span className="table-secondary">
                        {formatDateTime(item.created_at)}
                        {item.size_bytes !== null
                          ? ` · ${formatBytes(item.size_bytes)}`
                          : ''}
                        {item.notes ? ` · ${item.notes}` : ''}
                      </span>
                    </div>
                    <OpenFileButton
                      bucket="sst-evidence"
                      path={item.file_path}
                      label="Abrir"
                      onError={setError}
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel compliance-panel" aria-labelledby="compliance-detail-history">
            <div className="panel-header">
              <div>
                <h2 id="compliance-detail-history">Historial y comentarios</h2>
                <p>
                  Trazabilidad de estados, evidencias, comentarios y alertas.
                </p>
              </div>
            </div>

            {canEdit && (
              <form className="compliance-comment-form" onSubmit={handleComment}>
                <label className="field">
                  <span>Agregar comentario de seguimiento</span>
                  <textarea
                    className="input"
                    rows={2}
                    maxLength={4000}
                    value={comment}
                    onChange={(event) => setComment(event.target.value)}
                    placeholder="Ej. Se solicitó el acta al área responsable…"
                    disabled={addCommentState.isLoading}
                  />
                </label>
                <button
                  type="submit"
                  className="button button--ghost button--small"
                  disabled={addCommentState.isLoading || !comment.trim()}
                >
                  {addCommentState.isLoading ? 'Guardando…' : 'Agregar comentario'}
                </button>
              </form>
            )}

            {activities.length === 0 ? (
              <p className="table-secondary">
                Todavía no hay movimientos registrados.
              </p>
            ) : (
              <ol className="compliance-timeline">
                {activities.map((activity) => (
                  <li key={activity.id}>
                    <span
                      className={`compliance-timeline__icon compliance-timeline__icon--${activity.kind}`}
                      aria-hidden="true"
                    >
                      {ACTIVITY_ICONS[activity.kind] ?? '•'}
                    </span>
                    <div>
                      <div className="compliance-timeline__head">
                        <strong>
                          {ACTIVITY_LABELS[activity.kind] ?? activity.kind}
                        </strong>
                        <span className="table-secondary">
                          {formatDateTime(activity.created_at)}
                          {activity.author_name ? ` · ${activity.author_name}` : ''}
                        </span>
                      </div>
                      {activity.body && <p>{activity.body}</p>}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <aside className="compliance-detail-side">
          <form className="panel compliance-panel compliance-status-form" onSubmit={handleSave}>
            <div className="panel-header">
              <div>
                <h2>Estado y seguimiento</h2>
                <p>
                  {canManage
                    ? 'Actualiza el estado, la fecha límite y el responsable.'
                    : 'Actualiza el avance de tu obligación asignada.'}
                </p>
              </div>
            </div>

            <label className="field">
              <span>Estado</span>
              <select
                className="input"
                value={form.status}
                disabled={!canEdit || saving}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    status: event.target.value as ComplianceInstance['status'],
                  }))
                }
              >
                {STORED_STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              {instance.effective_status === 'overdue' && form.status !== 'done' && form.status !== 'not_applicable' && (
                <span className="field-error">
                  Esta obligación está vencida. Regularízala o justifica su estado.
                </span>
              )}
            </label>

            <label className="field">
              <span>
                Justificación {form.status === 'not_applicable' ? '(obligatoria)' : '(opcional)'}
              </span>
              <textarea
                className="input"
                rows={3}
                maxLength={2000}
                value={form.justification}
                disabled={!canEdit || saving}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    justification: event.target.value,
                  }))
                }
                placeholder="Explica por qué no aplica o justifica una excepción."
              />
              {missingJustification && (
                <span className="field-error">
                  Debes justificar antes de guardar «No aplica».
                </span>
              )}
            </label>

            <label className="field">
              <span>Notas de seguimiento</span>
              <textarea
                className="input"
                rows={3}
                maxLength={4000}
                value={form.notes}
                disabled={!canEdit || saving}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, notes: event.target.value }))
                }
                placeholder="Contexto, acuerdos o próximos pasos."
              />
            </label>

            {canManage && (
              <div className="compliance-management-fields">
                <label className="field">
                  <span>Fecha límite</span>
                  <input
                    className="input"
                    type="date"
                    value={form.due_date}
                    disabled={!canEdit || saving}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        due_date: event.target.value,
                      }))
                    }
                  />
                  <span className="form-note">
                    Original: {formatDateOnly(instance.original_due_date)}
                  </span>
                </label>

                <label className="field">
                  <span>Responsable (nombre visible)</span>
                  <input
                    className="input"
                    value={form.responsible_name}
                    maxLength={240}
                    disabled={!canEdit || saving}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        responsible_name: event.target.value,
                      }))
                    }
                    placeholder="Ej. Coordinación SST"
                  />
                </label>

                <label className="field">
                  <span>Responsable (colaborador)</span>
                  <select
                    className="input"
                    value={form.responsible_employee_id}
                    disabled={!canEdit || saving || employeesQuery.isLoading}
                    onChange={(event) => {
                      const value = event.target.value;
                      const employee = employees.find((item) => item.id === value);
                      setForm((prev) => ({
                        ...prev,
                        responsible_employee_id: value,
                        responsible_name:
                          employee
                            ? `${employee.first_name} ${employee.last_name ?? ''}`.trim()
                            : prev.responsible_name,
                      }));
                    }}
                  >
                    <option value="">Sin colaborador asignado</option>
                    {employees.map((employee) => (
                      <option key={employee.id} value={employee.id}>
                        {employee.first_name} {employee.last_name ?? ''} ·{' '}
                        {employee.document_number}
                      </option>
                    ))}
                  </select>
                  {selectedEmployeeName && (
                    <span className="form-note">
                      Seleccionado: {selectedEmployeeName}
                    </span>
                  )}
                </label>

                <label className="field">
                  <span>Responsable (usuario)</span>
                  <select
                    className="input"
                    value={form.responsible_user_id}
                    disabled={!canEdit || saving || usersQuery.isLoading}
                    onChange={(event) => {
                      const value = event.target.value;
                      const user = users.find((item) => item.user_id === value);
                      setForm((prev) => ({
                        ...prev,
                        responsible_user_id: value,
                        responsible_name:
                          user && !prev.responsible_employee_id
                            ? user.full_name
                            : prev.responsible_name,
                      }));
                    }}
                  >
                    <option value="">Sin usuario asignado</option>
                    {users.map((user) => (
                      <option key={user.membership_id} value={user.user_id ?? ''}>
                        {user.full_name} · {user.email}
                      </option>
                    ))}
                  </select>
                  {selectedUserName && (
                    <span className="form-note">Seleccionado: {selectedUserName}</span>
                  )}
                </label>
              </div>
            )}

            <button
              type="submit"
              className="button button--primary"
              disabled={!canEdit || saving}
            >
              {saving ? 'Guardando…' : 'Guardar avance'}
            </button>
            {instance.completed_at && (
              <p className="table-secondary">
                Completada el {formatDateTime(instance.completed_at)}.
              </p>
            )}
            {!canEdit && (
              <p className="form-note">
                No tienes permisos de edición sobre esta obligación.
              </p>
            )}
          </form>

          <section className="panel compliance-panel compliance-detail-meta" aria-label="Metadatos de la obligación">
            <h2>Ficha de la obligación</h2>
            <dl>
              <div>
                <dt>Vigencia</dt>
                <dd>{instance.year}</dd>
              </div>
              <div>
                <dt>Área</dt>
                <dd>{AREA_SHORT_LABELS[instance.area] ?? instance.area}</dd>
              </div>
              <div>
                <dt>Periodicidad</dt>
                <dd>
                  {instance.period_key
                    ? `Mensual · ${instance.period_key}`
                    : 'Anual'}
                </dd>
              </div>
              <div>
                <dt>Estado efectivo</dt>
                <dd>
                  <span className={STATUS_CLASSES[instance.effective_status]}>
                    {STATUS_LABELS[instance.effective_status]}
                  </span>
                </dd>
              </div>
              <div>
                <dt>Código de plantilla</dt>
                <dd>
                  <code>{instance.template_code}</code>
                </dd>
              </div>
              <div>
                <dt>Origen</dt>
                <dd>{SOURCE_LABELS[instance.source_type] ?? instance.source_type}</dd>
              </div>
              <div>
                <dt>Última actualización</dt>
                <dd>{formatDateTime(instance.updated_at)}</dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>
    </section>
  );
}
