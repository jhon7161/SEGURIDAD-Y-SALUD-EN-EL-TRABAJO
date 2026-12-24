import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { Alert } from '../../../components/Alert';
import { FullScreenView } from '../../../components/FullScreenView';
import { queryErrorMessage } from '../../../lib/api';
import { formatDateOnly, formatDateTime } from '../../../lib/format';
import {
  useCreateCommitteeMeetingMutation,
  useCreateConvivenciaCaseMutation,
  useCreateSexualHarassmentReportMutation,
  useCreateUploadUrlMutation,
  useGetConvivenciaOverviewQuery,
  useUpdateCommitteeMeetingMutation,
  useUpdateConvivenciaCaseMutation,
  useUpdateSexualHarassmentReportMutation,
  useUploadCommitteeActMutation,
  type ConvivenciaAct,
  type ConvivenciaCase,
  type ConvivenciaMeeting,
  type ConvivenciaOverviewResponse,
} from '../../api/tenantApi';
import { uploadFileToSignedUrl } from '../files';
import { OpenFileButton } from '../OpenFileButton';
import { ComplianceYearSelect } from '../../compliance/ComplianceChrome';
import { currentCalendarYear } from '../../compliance/complianceUi';

const MEETING_TYPE_LABELS: Record<string, string> = {
  ordinary: 'Ordinaria',
  extraordinary: 'Extraordinaria',
};

const MEETING_STATUS_LABELS: Record<string, string> = {
  scheduled: 'Programada',
  held: 'Realizada',
  cancelled: 'Cancelada',
};

const CASE_TYPE_LABELS: Record<string, string> = {
  acoso_laboral: 'Acoso laboral',
  conflicto: 'Conflicto laboral',
  otro: 'Otro',
};

const CASE_STATUS_LABELS: Record<string, string> = {
  open: 'Abierto',
  in_followup: 'En seguimiento',
  closed: 'Cerrado',
};

const CASE_STATUS_CLASSES: Record<string, string> = {
  open: 'badge badge--comp-pending',
  in_followup: 'badge badge--comp-progress',
  closed: 'badge badge--comp-done',
};

const REPORT_STATUS_LABELS: Record<string, string> = {
  received: 'Recibido',
  in_review: 'En revisión',
  closed: 'Cerrado',
};

const REPORT_STATUS_CLASSES: Record<string, string> = {
  received: 'badge badge--comp-soon',
  in_review: 'badge badge--comp-progress',
  closed: 'badge badge--comp-done',
};

interface MeetingDraft {
  meeting_date: string;
  start_time: string;
  end_time: string;
  place: string;
  meeting_type: 'ordinary' | 'extraordinary';
  agenda: string;
  topics: string;
  conclusions: string;
  status: 'scheduled' | 'held';
  attendee_ids: string[];
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function emptyMeetingDraft(memberIds: string[]): MeetingDraft {
  return {
    meeting_date: todayIso(),
    start_time: '',
    end_time: '',
    place: '',
    meeting_type: 'ordinary',
    agenda: '',
    topics: '',
    conclusions: '',
    status: 'held',
    attendee_ids: memberIds,
  };
}

function printAct(act: ConvivenciaAct) {
  const popup = window.open('', '_blank', 'width=900,height=700');
  if (!popup) return;
  popup.document.write(
    `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${act.act_number}</title><style>body{font-family:Arial,Helvetica,sans-serif;padding:38px;line-height:1.55;color:#111}pre{white-space:pre-wrap;font-family:inherit;font-size:13px}h1{font-size:18px}</style></head><body><pre>${act.content
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')}</pre></body></html>`,
  );
  popup.document.close();
  popup.focus();
  popup.print();
}

function CommitteeMeetingsPanel({
  overview,
  year,
}: {
  overview: ConvivenciaOverviewResponse;
  year: number;
}) {
  const context = useAppSelector((state) => state.auth.context);
  const readOnly = Boolean(context?.read_only);
  const committee = overview.committee;
  const canManage = Boolean(
    committee &&
      committee.status === 'conformed' &&
      overview.permissions.can_manage &&
      !readOnly,
  );
  const memberIds = useMemo(
    () => overview.members.map((member) => member.employee_id),
    [overview.members],
  );
  const memberNameById = useMemo(
    () => new Map(overview.members.map((member) => [member.employee_id, member.employee_name])),
    [overview.members],
  );

  const [createMeeting, createState] = useCreateCommitteeMeetingMutation();
  const [updateMeeting, updateState] = useUpdateCommitteeMeetingMutation();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ConvivenciaMeeting | null>(null);
  const [draft, setDraft] = useState<MeetingDraft>(() =>
    emptyMeetingDraft(memberIds),
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const openCreate = () => {
    setEditing(null);
    setDraft(emptyMeetingDraft(memberIds));
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (meeting: ConvivenciaMeeting) => {
    setEditing(meeting);
    setDraft({
      meeting_date: meeting.meeting_date.slice(0, 10),
      start_time: meeting.start_time?.slice(0, 5) ?? '',
      end_time: meeting.end_time?.slice(0, 5) ?? '',
      place: meeting.place ?? '',
      meeting_type: meeting.meeting_type ?? 'ordinary',
      agenda: meeting.agenda,
      topics: meeting.topics ?? '',
      conclusions: meeting.conclusions ?? '',
      status: meeting.status === 'scheduled' ? 'scheduled' : 'held',
      attendee_ids:
        meeting.attendee_employee_ids?.length > 0
          ? meeting.attendee_employee_ids
          : memberIds,
    });
    setError(null);
    setModalOpen(true);
  };

  const toggleAttendee = (employeeId: string) => {
    setDraft((prev) => ({
      ...prev,
      attendee_ids: prev.attendee_ids.includes(employeeId)
        ? prev.attendee_ids.filter((id) => id !== employeeId)
        : [...prev.attendee_ids, employeeId],
    }));
  };

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!committee) return;
    setError(null);
    if (draft.agenda.trim().length < 5) {
      setError('Describe el orden del día de la reunión (mínimo 5 caracteres).');
      return;
    }
    const body = {
      meeting_date: draft.meeting_date,
      start_time: draft.start_time || null,
      end_time: draft.end_time || null,
      place: draft.place.trim() || null,
      meeting_type: draft.meeting_type,
      agenda: draft.agenda.trim(),
      topics: draft.topics.trim() || null,
      conclusions: draft.conclusions.trim() || null,
      attendee_employee_ids: draft.attendee_ids,
    };
    try {
      if (editing) {
        await updateMeeting({
          id: committee.id,
          meetingId: editing.id,
          body: { ...body, status: draft.status },
        }).unwrap();
        setNotice(
          draft.status === 'held'
            ? 'Reunión actualizada y acta regenerada.'
            : 'Reunión actualizada.',
        );
      } else {
        await createMeeting({
          id: committee.id,
          body: { ...body, status: draft.status },
        }).unwrap();
        setNotice(
          draft.status === 'held'
            ? 'Reunión registrada y acta generada automáticamente.'
            : 'Reunión programada.',
        );
      }
      setModalOpen(false);
      setEditing(null);
    } catch (submitError) {
      setError(
        queryErrorMessage(submitError, 'No se pudo guardar la reunión.'),
      );
    }
  }

  const saving = createState.isLoading || updateState.isLoading;

  return (
    <section className="panel compliance-panel" aria-labelledby="convivencia-meetings-title">
      <div className="panel-header">
        <div>
          <span className="eyebrow">Reuniones y actas</span>
          <h2 id="convivencia-meetings-title">Reuniones ordinarias y extraordinarias</h2>
          <p>
            La Resolución 3461 de 2025 exige reuniones mensuales del Comité de
            Convivencia Laboral y actas con asistencia. Las reuniones
            extraordinarias atienden casos urgentes sin reemplazar la reunión
            ordinaria mensual.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            className="button button--secondary button--small"
            onClick={openCreate}
          >
            Registrar reunión
          </button>
        )}
      </div>

      {overview.committee && overview.committee.status !== 'conformed' && (
        <Alert tone="info">
          El comité de {year} está en estado <strong>{overview.committee.status}</strong>.
          Solo se pueden registrar reuniones cuando el comité esté conformado.
          <Link
            to={`/app/comites?seccion=convivencia&vista=comite&year=${year}`}
            className="compliance-inline-link"
          >
            Ir a Comités y elecciones
          </Link>
        </Alert>
      )}
      {notice && (
        <Alert tone="success" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}
      {error && !modalOpen && (
        <Alert tone="error" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <div className="table-wrap">
        <table className="data-table compliance-table">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Tipo y estado</th>
              <th>Orden del día</th>
              <th>Asistentes</th>
              <th>Acta</th>
              {canManage && <th>Acciones</th>}
            </tr>
          </thead>
          <tbody>
            {overview.meetings.map((meeting) => (
              <tr key={meeting.id}>
                <td>
                  <div className="table-primary">
                    {formatDateOnly(meeting.meeting_date)}
                  </div>
                  <div className="table-secondary">
                    {meeting.start_time?.slice(0, 5) ?? 'Sin hora'}
                    {meeting.end_time ? ` – ${meeting.end_time.slice(0, 5)}` : ''}
                    {meeting.place ? ` · ${meeting.place}` : ''}
                  </div>
                </td>
                <td>
                  <span className="chip">
                    {MEETING_TYPE_LABELS[meeting.meeting_type] ?? 'Ordinaria'}
                  </span>
                  <div className="table-secondary">
                    {MEETING_STATUS_LABELS[meeting.status] ?? meeting.status}
                  </div>
                </td>
                <td>
                  <div className="table-primary">{meeting.agenda}</div>
                  {meeting.conclusions && (
                    <div className="table-secondary">
                      Conclusión: {meeting.conclusions}
                    </div>
                  )}
                </td>
                <td>
                  {meeting.attendees_count} de {meeting.invitees_count}
                  <div className="table-secondary">asistentes</div>
                </td>
                <td>
                  {meeting.act_id && meeting.act_number ? (
                    <a
                      className="button button--ghost button--small"
                      href={`#convivencia-act-${meeting.act_id}`}
                    >
                      {meeting.act_number}
                    </a>
                  ) : (
                    <span className="table-secondary">Sin acta</span>
                  )}
                </td>
                {canManage && (
                  <td>
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      onClick={() => openEdit(meeting)}
                    >
                      Editar
                    </button>
                  </td>
                )}
              </tr>
            ))}
            {overview.meetings.length === 0 && (
              <tr>
                <td colSpan={canManage ? 6 : 5} className="table-empty">
                  Aún no hay reuniones registradas para {year}. Registra la
                  primera reunión para generar su acta.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <FullScreenView
        open={modalOpen}
        title={editing ? 'Editar reunión del comité' : 'Registrar reunión del comité'}
        eyebrow={`Convivencia laboral · ${year}`}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
      >
        <form className="form-section" onSubmit={handleSubmit}>
          <div className="form-section-heading">
            <div>
              <span className="module-chip">Comité de Convivencia Laboral</span>
              <h3>{editing ? 'Actualizar reunión' : 'Nueva reunión'}</h3>
              <p>
                Al marcar la reunión como realizada el sistema genera el acta
                con los asistentes. Puedes editar el contenido o cargar el acta
                firmada en PDF.
              </p>
            </div>
          </div>

          {error && modalOpen && (
            <Alert tone="error" onClose={() => setError(null)}>
              {error}
            </Alert>
          )}

          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Fecha de la reunión *</span>
              <input
                className="input"
                type="date"
                value={draft.meeting_date}
                onChange={(event) =>
                  setDraft((prev) => ({
                    ...prev,
                    meeting_date: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Tipo de reunión *</span>
              <select
                className="input"
                value={draft.meeting_type}
                onChange={(event) =>
                  setDraft((prev) => ({
                    ...prev,
                    meeting_type: event.target.value as MeetingDraft['meeting_type'],
                  }))
                }
              >
                <option value="ordinary">Ordinaria (mensual)</option>
                <option value="extraordinary">Extraordinaria</option>
              </select>
            </label>
            <label className="field">
              <span>Hora de inicio</span>
              <input
                className="input"
                type="time"
                value={draft.start_time}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, start_time: event.target.value }))
                }
              />
            </label>
            <label className="field">
              <span>Hora de fin</span>
              <input
                className="input"
                type="time"
                value={draft.end_time}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, end_time: event.target.value }))
                }
              />
            </label>
            <label className="field">
              <span>Lugar</span>
              <input
                className="input"
                value={draft.place}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, place: event.target.value }))
                }
                placeholder="Sede, sala o enlace virtual"
              />
            </label>
            <label className="field">
              <span>Estado</span>
              <select
                className="input"
                value={draft.status}
                onChange={(event) =>
                  setDraft((prev) => ({
                    ...prev,
                    status: event.target.value as MeetingDraft['status'],
                  }))
                }
              >
                <option value="scheduled">Programada</option>
                <option value="held">Realizada (genera acta)</option>
              </select>
            </label>
            <label className="field" style={{ gridColumn: '1 / -1' }}>
              <span>Orden del día *</span>
              <textarea
                className="input"
                rows={3}
                value={draft.agenda}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, agenda: event.target.value }))
                }
                placeholder="Ej. 1. Verificación de quórum. 2. Seguimiento a casos. 3. Compromisos."
              />
            </label>
            <label className="field" style={{ gridColumn: '1 / -1' }}>
              <span>Temas tratados</span>
              <textarea
                className="input"
                rows={3}
                value={draft.topics}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, topics: event.target.value }))
                }
              />
            </label>
            <label className="field" style={{ gridColumn: '1 / -1' }}>
              <span>Conclusiones y compromisos</span>
              <textarea
                className="input"
                rows={3}
                value={draft.conclusions}
                onChange={(event) =>
                  setDraft((prev) => ({
                    ...prev,
                    conclusions: event.target.value,
                  }))
                }
              />
            </label>
          </div>

          {overview.members.length > 0 && (
            <fieldset className="pesv-fieldset">
              <legend>Asistentes</legend>
              <div className="convivencia-attendees">
                {overview.members.map((member) => (
                  <label key={member.employee_id} className="checkbox-field">
                    <input
                      type="checkbox"
                      checked={draft.attendee_ids.includes(member.employee_id)}
                      onChange={() => toggleAttendee(member.employee_id)}
                    />
                    <span>
                      {member.employee_name}{' '}
                      <small className="table-secondary">
                        ({member.role || member.seat} ·{' '}
                        {member.party === 'employer' ? 'Empleador' : 'Trabajadores'})
                      </small>
                    </span>
                  </label>
                ))}
              </div>
              <p className="form-note">
                {memberNameById.size} integrantes activos del comité.
              </p>
            </fieldset>
          )}

          <div className="compliance-step-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={() => {
                setModalOpen(false);
                setEditing(null);
              }}
            >
              Cancelar
            </button>
            <button type="submit" className="button button--primary" disabled={saving}>
              {saving ? 'Guardando…' : editing ? 'Guardar cambios' : 'Registrar reunión'}
            </button>
          </div>
        </form>
      </FullScreenView>
    </section>
  );
}

function CommitteeActsPanel({
  overview,
}: {
  overview: ConvivenciaOverviewResponse;
}) {
  const context = useAppSelector((state) => state.auth.context);
  const readOnly = Boolean(context?.read_only);
  const committee = overview.committee;
  const canUpload = Boolean(
    committee && overview.permissions.can_manage && !readOnly,
  );
  const [createUploadUrl] = useCreateUploadUrlMutation();
  const [uploadAct, uploadState] = useUploadCommitteeActMutation();
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleUpload(act: ConvivenciaAct, file: File) {
    if (!committee) return;
    if (file.type !== 'application/pdf') {
      setError('El acta firmada debe ser un PDF.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('El acta firmada no puede superar 10 MB.');
      return;
    }
    setError(null);
    setNotice(null);
    setUploadingId(act.id);
    try {
      const upload = await createUploadUrl({
        purpose: 'committee_act',
        committee_id: committee.id,
        file_name: file.name,
        mime_type: 'application/pdf',
        size_bytes: file.size,
      }).unwrap();
      await uploadFileToSignedUrl(upload, file);
      await uploadAct({
        id: committee.id,
        body: {
          file_path: upload.path,
          file_name: file.name,
          act_id: act.id,
        },
      }).unwrap();
      setNotice(`Acta firmada ${act.act_number} cargada correctamente.`);
    } catch (uploadError) {
      setError(
        queryErrorMessage(uploadError, 'No se pudo cargar el acta firmada.'),
      );
    } finally {
      setUploadingId(null);
    }
  }

  return (
    <section className="panel compliance-panel" aria-labelledby="convivencia-acts-title">
      <div className="panel-header">
        <div>
          <span className="eyebrow">Actas</span>
          <h2 id="convivencia-acts-title">Actas de reunión</h2>
          <p>
            Actas generadas por el sistema o cargadas en PDF firmado. Cada acta
            conserva su huella de integridad.
          </p>
        </div>
        <span className="count-pill">{overview.acts.length} actas</span>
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

      {overview.acts.length === 0 ? (
        <div className="empty-state empty-state--compact">
          <h3>Sin actas registradas</h3>
          <p>
            Las actas se generan automáticamente al registrar una reunión como
            realizada.
          </p>
        </div>
      ) : (
        <div className="convivencia-acts-list">
          {overview.acts.map((act) => (
            <article
              key={act.id}
              id={`convivencia-act-${act.id}`}
              className="convivencia-act"
            >
              <div className="convivencia-act__head">
                <div>
                  <span className="eyebrow">
                    {act.act_type === 'reunion' ? 'Acta de reunión' : act.act_type}
                  </span>
                  <h3>
                    {act.act_number} · {act.title}
                  </h3>
                  <p className="table-secondary">
                    {formatDateOnly(act.act_date)} · {formatDateTime(act.created_at)}
                  </p>
                </div>
                <div className="row-actions">
                  <button
                    type="button"
                    className="button button--ghost button--small"
                    onClick={() => printAct(act)}
                  >
                    Imprimir / PDF
                  </button>
                  {act.file_path ? (
                    <OpenFileButton
                      bucket="sst-evidence"
                      path={act.file_path}
                      label="Abrir acta firmada"
                      onError={setError}
                    />
                  ) : (
                    canUpload && (
                      <label className="button button--ghost button--small convivencia-upload-label">
                        {uploadingId === act.id
                          ? 'Cargando acta…'
                          : 'Cargar acta firmada (PDF)'}
                        <input
                          type="file"
                          accept="application/pdf"
                          disabled={uploadState.isLoading || uploadingId !== null}
                          onChange={(event) => {
                            const file = event.target.files?.[0];
                            if (file) void handleUpload(act, file);
                            event.target.value = '';
                          }}
                        />
                      </label>
                    )
                  )}
                </div>
              </div>
              {act.integrity_hash && (
                <div className="committee-evidence-hash">
                  <span className="stat-label">Huella SHA-256</span>
                  <code>{act.integrity_hash}</code>
                </div>
              )}
              <details className="convivencia-act__details">
                <summary>Ver contenido del acta</summary>
                <pre className="committee-act-text">{act.content}</pre>
              </details>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function ConfidentialCasesPanel({
  overview,
}: {
  overview: ConvivenciaOverviewResponse;
}) {
  const context = useAppSelector((state) => state.auth.context);
  const readOnly = Boolean(context?.read_only);
  const canManageCases = !readOnly && overview.access;
  const [createCase, createState] = useCreateConvivenciaCaseMutation();
  const [updateCase, updateState] = useUpdateConvivenciaCaseMutation();
  const [modalOpen, setModalOpen] = useState(false);
  const [caseType, setCaseType] = useState<'acoso_laboral' | 'conflicto' | 'otro'>('conflicto');
  const [openedAt, setOpenedAt] = useState(todayIso());
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (description.trim().length < 5) {
      setError('Describe el caso en al menos 5 caracteres, sin incluir nombres de terceros.');
      return;
    }
    try {
      const created = await createCase({
        case_type: caseType,
        description: description.trim(),
        opened_at: openedAt || undefined,
      }).unwrap();
      setNotice(`Caso ${created.case_code} registrado de forma confidencial.`);
      setDescription('');
      setCaseType('conflicto');
      setOpenedAt(todayIso());
      setModalOpen(false);
    } catch (createError) {
      setError(
        queryErrorMessage(createError, 'No se pudo registrar el caso confidencial.'),
      );
    }
  }

  async function handleStatus(item: ConvivenciaCase, status: ConvivenciaCase['status']) {
    setError(null);
    setNotice(null);
    setUpdatingId(item.id);
    try {
      await updateCase({ id: item.id, body: { status } }).unwrap();
      setNotice(`Caso ${item.case_code}: estado actualizado.`);
    } catch (updateError) {
      setError(queryErrorMessage(updateError, 'No se pudo actualizar el caso.'));
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <section className="panel compliance-panel" aria-labelledby="convivencia-cases-title">
      <div className="panel-header">
        <div>
          <span className="eyebrow">🔒 Casos confidenciales</span>
          <h2 id="convivencia-cases-title">Casos del Comité de Convivencia Laboral</h2>
          <p>
            Los casos se identifican con un código, no con nombres. Solo son
            visibles para integrantes autorizados del comité y líderes con
            permiso. No se incluyen nombres en notificaciones, buscador ni
            tablero.
          </p>
        </div>
        {canManageCases && (
          <button
            type="button"
            className="button button--secondary button--small"
            onClick={() => {
              setError(null);
              setModalOpen(true);
            }}
          >
            Registrar caso confidencial
          </button>
        )}
      </div>

      {notice && (
        <Alert tone="success" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}
      {error && !modalOpen && (
        <Alert tone="error" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {overview.cases.length === 0 ? (
        <div className="empty-state empty-state--compact">
          <h3>Sin casos registrados</h3>
          <p>
            Los casos que reciba el comité se registran aquí con su código
            confidencial y seguimiento de estado.
          </p>
        </div>
      ) : (
        <ul className="convivencia-cases-list">
          {overview.cases.map((item) => (
            <li key={item.id}>
              <div className="convivencia-case__head">
                <div>
                  <span className="convivencia-case__code">{item.case_code}</span>
                  <span className="chip">{CASE_TYPE_LABELS[item.case_type] ?? item.case_type}</span>
                  <span className={CASE_STATUS_CLASSES[item.status]}>
                    {CASE_STATUS_LABELS[item.status] ?? item.status}
                  </span>
                </div>
                <span className="table-secondary">
                  Apertura: {formatDateOnly(item.opened_at)}
                  {item.closed_at ? ` · Cierre: ${formatDateOnly(item.closed_at)}` : ''}
                </span>
              </div>
              <p className="convivencia-case__description">{item.description}</p>
              {canManageCases && (
                <label className="field field--compact convivencia-case__status">
                  <span>Actualizar estado</span>
                  <select
                    className="input input--compact"
                    value={item.status}
                    disabled={updateState.isLoading && updatingId === item.id}
                    onChange={(event) =>
                      void handleStatus(
                        item,
                        event.target.value as ConvivenciaCase['status'],
                      )
                    }
                  >
                    <option value="open">Abierto</option>
                    <option value="in_followup">En seguimiento</option>
                    <option value="closed">Cerrado</option>
                  </select>
                </label>
              )}
            </li>
          ))}
        </ul>
      )}

      <FullScreenView
        open={modalOpen}
        title="Registrar caso confidencial"
        eyebrow="Comité de Convivencia Laboral · Caso reservado"
        onClose={() => setModalOpen(false)}
      >
        <form className="form-section" onSubmit={handleCreate}>
          <Alert tone="info" title="Manejo confidencial">
            El sistema asigna un código como CCL-2026-001. No escribas nombres
            de trabajadores en la descripción ni en las notificaciones. El caso
            solo será visible para los integrantes autorizados del comité.
          </Alert>
          {error && modalOpen && (
            <Alert tone="error" onClose={() => setError(null)}>
              {error}
            </Alert>
          )}
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Tipo de caso *</span>
              <select
                className="input"
                value={caseType}
                onChange={(event) =>
                  setCaseType(
                    event.target.value as 'acoso_laboral' | 'conflicto' | 'otro',
                  )
                }
              >
                <option value="conflicto">Conflicto laboral</option>
                <option value="acoso_laboral">Acoso laboral</option>
                <option value="otro">Otro</option>
              </select>
            </label>
            <label className="field">
              <span>Fecha de apertura</span>
              <input
                className="input"
                type="date"
                value={openedAt}
                onChange={(event) => setOpenedAt(event.target.value)}
              />
            </label>
            <label className="field" style={{ gridColumn: '1 / -1' }}>
              <span>Descripción confidencial *</span>
              <textarea
                className="input"
                rows={5}
                value={description}
                maxLength={8000}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Describe los hechos, fechas y contexto sin incluir nombres de terceros."
              />
            </label>
          </div>
          <p className="form-note">
            Para reportes de acoso sexual usa el canal confidencial independiente;
            no se tramitan por el Comité de Convivencia Laboral.
          </p>
          <div className="compliance-step-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={() => setModalOpen(false)}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="button button--primary"
              disabled={createState.isLoading}
            >
              {createState.isLoading ? 'Registrando…' : 'Registrar caso confidencial'}
            </button>
          </div>
        </form>
      </FullScreenView>
    </section>
  );
}

function HarassmentReportsPanel({
  overview,
}: {
  overview: ConvivenciaOverviewResponse;
}) {
  const [updateReport, updateState] = useUpdateSexualHarassmentReportMutation();
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  async function handleStatus(
    id: string,
    code: string,
    status: 'received' | 'in_review' | 'closed',
  ) {
    setError(null);
    setNotice(null);
    setUpdatingId(id);
    try {
      await updateReport({ id, body: { status } }).unwrap();
      setNotice(`Reporte ${code}: estado actualizado.`);
    } catch (updateError) {
      setError(
        queryErrorMessage(updateError, 'No se pudo actualizar el reporte.'),
      );
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <section
      id="canal-acoso-reportes"
      className="panel compliance-panel convivencia-harassment-panel"
      aria-labelledby="convivencia-harassment-title"
    >
      <div className="panel-header">
        <div>
          <span className="eyebrow">Canal reservado · Alta dirección / TH</span>
          <h2 id="convivencia-harassment-title">Reportes de acoso sexual recibidos</h2>
          <p>
            Este canal es independiente del Comité de Convivencia Laboral. Solo
            es visible para roles con el permiso <code>compliance.close</code>.
          </p>
        </div>
        <span className="count-pill">{overview.harassment_reports.length} reportes</span>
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

      {overview.harassment_reports.length === 0 ? (
        <div className="empty-state empty-state--compact">
          <h3>Sin reportes recibidos</h3>
          <p>
            Los reportes que ingresen por el canal confidencial aparecerán aquí
            sin nombres en las notificaciones.
          </p>
        </div>
      ) : (
        <ul className="convivencia-cases-list">
          {overview.harassment_reports.map((report) => (
            <li key={report.id}>
              <div className="convivencia-case__head">
                <div>
                  <span className="convivencia-case__code">{report.report_code}</span>
                  <span className={REPORT_STATUS_CLASSES[report.status]}>
                    {REPORT_STATUS_LABELS[report.status] ?? report.status}
                  </span>
                </div>
                <span className="table-secondary">
                  Recibido: {formatDateTime(report.created_at)}
                </span>
              </div>
              <p className="convivencia-case__description">{report.description}</p>
              {report.contact_preference && (
                <p className="table-secondary">
                  Preferencia de contacto: {report.contact_preference}
                </p>
              )}
              <label className="field field--compact convivencia-case__status">
                <span>Estado del reporte</span>
                <select
                  className="input input--compact"
                  value={report.status}
                  disabled={updateState.isLoading && updatingId === report.id}
                  onChange={(event) =>
                    void handleStatus(
                      report.id,
                      report.report_code,
                      event.target.value as 'received' | 'in_review' | 'closed',
                    )
                  }
                >
                  <option value="received">Recibido</option>
                  <option value="in_review">En revisión</option>
                  <option value="closed">Cerrado</option>
                </select>
              </label>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ChannelReportForm({
  open,
  onClose,
  onSubmitted,
}: {
  open: boolean;
  onClose: () => void;
  onSubmitted: (receipt: {
    report_code: string;
    status: string;
    created_at: string;
    message: string;
  }) => void;
}) {
  const [description, setDescription] = useState('');
  const [contactPreference, setContactPreference] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitReport, submitState] = useCreateSexualHarassmentReportMutation();

  useEffect(() => {
    if (open) {
      setDescription('');
      setContactPreference('');
      setError(null);
    }
  }, [open]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (description.trim().length < 10) {
      setError('Describe la situación en al menos 10 caracteres.');
      return;
    }
    try {
      const receipt = await submitReport({
        description: description.trim(),
        contact_preference: contactPreference.trim() || null,
      }).unwrap();
      onSubmitted(receipt);
      onClose();
    } catch (submitError) {
      setError(
        queryErrorMessage(
          submitError,
          'No se pudo radicar el reporte confidencial.',
        ),
      );
    }
  }

  return (
    <FullScreenView
      open={open}
      title="Radicar reporte confidencial de acoso sexual"
      eyebrow="Canal reservado · No es el Comité de Convivencia Laboral"
      onClose={onClose}
    >
      <form className="form-section" onSubmit={handleSubmit}>
        <Alert tone="info" title="Confidencialidad del canal">
          Este canal es distinto del Comité de Convivencia Laboral. El reporte
          se notifica únicamente a la alta dirección o Talento Humano con
          permiso de cierre, sin nombres ni contenido en la notificación. No
          incluyas nombres de terceros si no es necesario; el sistema asigna un
          código de radicación (CAS-AAAA-NNN).
        </Alert>
        {error && (
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        )}
        <label className="field">
          <span>Descripción de los hechos *</span>
          <textarea
            className="input"
            rows={6}
            value={description}
            maxLength={8000}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Describe qué ocurrió, cuándo y en qué contexto, sin nombres de terceros si es posible."
            disabled={submitState.isLoading}
          />
        </label>
        <label className="field">
          <span>Preferencia de contacto (opcional)</span>
          <input
            className="input"
            value={contactPreference}
            maxLength={300}
            onChange={(event) => setContactPreference(event.target.value)}
            placeholder="Ej. Correo alterno, número o “sin datos de contacto”."
            disabled={submitState.isLoading}
          />
          <span className="form-note">
            No registres datos de contacto si prefieres mantener el anonimato.
          </span>
        </label>
        <div className="compliance-step-actions">
          <button
            type="button"
            className="button button--ghost"
            onClick={onClose}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="button button--primary"
            disabled={submitState.isLoading}
          >
            {submitState.isLoading
              ? 'Radicando reporte…'
              : 'Radicar reporte confidencial'}
          </button>
        </div>
      </form>
    </FullScreenView>
  );
}

export function ConvivenciaPage() {
  const context = useAppSelector((state) => state.auth.context);
  const [searchParams, setSearchParams] = useSearchParams();
  const rawYear = Number(searchParams.get('year'));
  const year =
    Number.isInteger(rawYear) && rawYear >= 2020 && rawYear <= 2100
      ? rawYear
      : currentCalendarYear();
  const focusChannel = searchParams.get('canal') === '1';

  const overviewQuery = useGetConvivenciaOverviewQuery({ year });
  const data = overviewQuery.data;
  const [channelOpen, setChannelOpen] = useState(false);
  const [receipt, setReceipt] = useState<{
    report_code: string;
    status: string;
    created_at: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (focusChannel) {
      const target = document.getElementById('canal-acoso');
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [focusChannel, data?.access]);

  function changeYear(nextYear: number) {
    const next = new URLSearchParams(searchParams);
    next.set('year', String(nextYear));
    setSearchParams(next, { replace: true });
  }

  const error = overviewQuery.isError
    ? queryErrorMessage(
        overviewQuery.error,
        'No se pudo cargar el módulo de convivencia laboral.',
      )
    : null;
  const canReadCompliance = context?.permissions.includes('compliance.read') ?? false;
  const canSeeCommittee = Boolean(data?.access);
  const stats = data?.stats;

  return (
    <section className="compliance-page convivencia-page" aria-labelledby="convivencia-page-title">
      <header className="page-heading page-heading--row compliance-heading">
        <div>
          <span className="module-chip">SST · Convivencia laboral</span>
          <h1 id="convivencia-page-title">Comité de Convivencia Laboral</h1>
          <p>
            Reuniones mensuales y extraordinarias, actas, casos confidenciales
            y canal reservado para reportes de acoso sexual, conforme a la
            Resolución 3461 de 2025 y la normativa laboral vigente.
          </p>
        </div>
        <div className="row-actions compliance-heading__actions">
          {canReadCompliance && (
            <Link
              to={`/app/cumplimiento?year=${year}`}
              className="button button--ghost button--small"
            >
              Cumplimiento anual
            </Link>
          )}
          <Link
            to={`/app/comites?seccion=convivencia&vista=comite&year=${year}`}
            className="button button--ghost button--small"
          >
            Comités y elecciones
          </Link>
          <ComplianceYearSelect year={year} onChange={changeYear} />
          <button
            type="button"
            className="button button--secondary button--small"
            onClick={() => setChannelOpen(true)}
          >
            Radicar reporte confidencial
          </button>
        </div>
      </header>

      {context?.read_only && (
        <Alert tone="info">
          Modo solo lectura: puedes consultar la información autorizada y el
          canal confidencial, pero no guardar cambios.
        </Alert>
      )}

      {receipt && (
        <Alert
          tone="success"
          title={`Reporte confidencial radicado: ${receipt.report_code}`}
          onClose={() => setReceipt(null)}
        >
          {receipt.message}
        </Alert>
      )}

      <section
        id="canal-acoso"
        className="panel compliance-panel compliance-channel-panel"
        aria-labelledby="convivencia-channel-title"
      >
        <div className="compliance-channel-panel__copy">
          <span className="eyebrow">Canal independiente y reservado</span>
          <h2 id="convivencia-channel-title">
            Canal confidencial de acoso sexual
          </h2>
          <p>
            Este canal no hace parte del Comité de Convivencia Laboral. Recibe
            reportes de acoso sexual de forma reservada y los dirige a la alta
            dirección o Talento Humano autorizado. Las notificaciones no
            exponen nombres ni el contenido del reporte.
          </p>
          <ul>
            <li>No se notifica al Comité de Convivencia Laboral.</li>
            <li>El reporte recibe un código confidencial CAS-AAAA-NNN.</li>
            <li>Puedes reportar sin dejar datos de contacto.</li>
          </ul>
        </div>
        <button
          type="button"
          className="button button--primary"
          onClick={() => setChannelOpen(true)}
        >
          Radicar reporte confidencial
        </button>
      </section>

      {error && (
        <Alert tone="error" title="No se pudo cargar convivencia laboral">
          <p>{error}</p>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => void overviewQuery.refetch()}
          >
            Reintentar
          </button>
        </Alert>
      )}

      {overviewQuery.isLoading ? (
        <div className="compliance-loading" role="status">
          <span className="spinner" aria-hidden="true" />
          Cargando convivencia laboral…
        </div>
      ) : data ? (
        <>
          {!canSeeCommittee && (
            <section className="panel compliance-panel" aria-labelledby="convivencia-restricted-title">
              <div className="empty-state empty-state--compact">
                <span className="empty-icon" aria-hidden="true">
                  🔒
                </span>
                <h2 id="convivencia-restricted-title">
                  Información del comité reservada
                </h2>
                <p>
                  Las reuniones, actas y casos confidenciales solo son
                  accesibles para integrantes autorizados del Comité de
                  Convivencia Laboral y líderes con el permiso{' '}
                  <code>convivencia.case.read</code>. El canal de acoso sexual
                  sigue disponible para ti.
                </p>
              </div>
            </section>
          )}

          {canSeeCommittee && (
            <>
              <section className="compliance-kpis" aria-label="Resumen de convivencia laboral">
                <article className="compliance-kpi compliance-kpi--assessment">
                  <span className="compliance-kpi__label">Reuniones ordinarias</span>
                  <strong>
                    {stats?.held_ordinary_meetings ?? 0}
                    <small> / {stats?.expected_meetings ?? 12}</small>
                  </strong>
                  <div
                    className="compliance-progress"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={stats?.ordinary_compliance_pct ?? 0}
                    aria-label="Cumplimiento de reuniones ordinarias mensuales"
                  >
                    <span
                      style={{
                        width: `${Math.min(100, stats?.ordinary_compliance_pct ?? 0)}%`,
                      }}
                    />
                  </div>
                  <p>
                    {stats?.ordinary_compliance_pct ?? 0}% de la periodicidad
                    mensual esperada.
                  </p>
                </article>
                <article className="compliance-kpi compliance-kpi--ok">
                  <span className="compliance-kpi__label">Actas generadas</span>
                  <strong>{stats?.meetings_with_act ?? 0}</strong>
                  <p>
                    Reuniones realizadas con acta y huella de integridad.
                  </p>
                </article>
                <article className="compliance-kpi compliance-kpi--warn">
                  <span className="compliance-kpi__label">Casos abiertos</span>
                  <strong>{stats?.open_cases ?? 0}</strong>
                  <p>
                    Conteo de casos confidenciales sin exponer nombres.
                  </p>
                </article>
                <article className="compliance-kpi">
                  <span className="compliance-kpi__label">Reuniones extraordinarias</span>
                  <strong>
                    {Math.max(
                      0,
                      (stats?.held_meetings ?? 0) -
                        (stats?.held_ordinary_meetings ?? 0),
                    )}
                  </strong>
                  <p>Atención de situaciones urgentes del comité.</p>
                </article>
              </section>

              <section className="panel compliance-panel" aria-labelledby="convivencia-committee-title">
                <div className="panel-header">
                  <div>
                    <span className="eyebrow">Comité de Convivencia Laboral</span>
                    <h2 id="convivencia-committee-title">
                      {data.committee
                        ? data.committee.year === year
                          ? `Comité de Convivencia Laboral ${year}`
                          : `Comité de Convivencia Laboral (periodo ${data.committee.year})`
                        : `Sin comité conformado para ${year}`}
                    </h2>
                    {data.committee ? (
                      <p>
                        Periodo {formatDateOnly(data.committee.period_start)} a{' '}
                        {formatDateOnly(data.committee.period_end)} · estado{' '}
                        <strong>{data.committee.status}</strong> ·{' '}
                        {data.committee.worker_count} trabajadores.
                        {data.committee.legal_basis
                          ? ` ${data.committee.legal_basis}.`
                          : ''}
                      </p>
                    ) : (
                      <p>
                        Para gestionar reuniones, actas y casos de {year} debes
                        crear y conformar el comité de convivencia en Comités y
                        elecciones. El comité de 2026 se conserva para consulta.
                      </p>
                    )}
                  </div>
                  <Link
                    to={`/app/comites?seccion=convivencia&vista=comite&year=${year}`}
                    className="button button--ghost button--small"
                  >
                    Gestionar comité
                  </Link>
                </div>
                {data.committee?.status !== 'conformed' && data.committee && (
                  <Alert tone="warning">
                    El comité aún no está conformado ({data.committee.status}).
                    Completa elecciones y conformación para registrar reuniones
                    y actas.
                  </Alert>
                )}
                {data.members.length > 0 && (
                  <div className="table-wrap">
                    <table className="data-table compliance-table">
                      <thead>
                        <tr>
                          <th>Integrante</th>
                          <th>Parte</th>
                          <th>Asiento</th>
                          <th>Rol</th>
                          <th>Cargo</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.members.map((member) => (
                          <tr key={`${member.employee_id}-${member.seat}-${member.party}`}>
                            <td>
                              <div className="table-primary">{member.employee_name}</div>
                              <div className="table-secondary">
                                {member.document_number ?? '—'}
                              </div>
                            </td>
                            <td>
                              {member.party === 'employer'
                                ? 'Empleador'
                                : member.party === 'worker'
                                  ? 'Trabajadores'
                                  : member.party}
                            </td>
                            <td>
                              {member.seat === 'principal'
                                ? 'Principal'
                                : member.seat === 'alternate'
                                  ? 'Suplente'
                                  : member.seat}
                            </td>
                            <td>{member.role || 'Integrante'}</td>
                            <td>{member.position_name ?? '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {data.committee ? (
                <>
                  <CommitteeMeetingsPanel overview={data} year={year} />
                  <CommitteeActsPanel overview={data} />
                </>
              ) : null}

              <ConfidentialCasesPanel overview={data} />
            </>
          )}

          {data.permissions.can_view_harassment_reports && (
            <HarassmentReportsPanel overview={data} />
          )}

          <p className="compliance-footnote">
            Año consultado: {year} · Los casos de convivencia son confidenciales
            y no se incluyen en notificaciones, buscadores ni tableros.
          </p>
        </>
      ) : null}

      <ChannelReportForm
        open={channelOpen}
        onClose={() => setChannelOpen(false)}
        onSubmitted={(submitted) => setReceipt(submitted)}
      />
    </section>
  );
}
