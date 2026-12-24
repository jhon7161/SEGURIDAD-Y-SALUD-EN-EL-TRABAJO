import { useEffect, useMemo, useState } from 'react';
import { useAppSelector } from '../../app/hooks';
import { queryErrorMessage } from '../../lib/api';
import { Alert } from '../../components/Alert';
import { FullScreenView } from '../../components/FullScreenView';
import {
  useCreateSelectionInterviewMutation,
  useGetEmployeesQuery,
  useGetTenantUsersQuery,
  useUpdateSelectionInterviewMutation,
  type Application,
  type SelectionInterview,
  type SelectionInterviewPlatform,
  type SelectionInterviewStatus,
} from '../api/tenantApi';

interface InterviewDialogProps {
  open: boolean;
  application: Application | null;
  interview?: SelectionInterview | null;
  onClose: () => void;
  onSaved: () => void;
}

const PLATFORM_LABELS: Record<SelectionInterviewPlatform, string> = {
  google_meet: 'Google Meet',
  zoom: 'Zoom',
  teams: 'Microsoft Teams',
  whatsapp: 'WhatsApp',
  telefono: 'Llamada telefónica',
  presencial: 'Presencial',
  otra: 'Otra plataforma',
};

const PLATFORM_PLACEHOLDERS: Record<SelectionInterviewPlatform, string> = {
  google_meet: 'https://meet.google.com/abc-defg-hij',
  zoom: 'https://zoom.us/j/123456789',
  teams: 'https://teams.microsoft.com/l/meetup-join/...',
  whatsapp: 'https://wa.me/573001112233',
  telefono: '',
  presencial: '',
  otra: 'https://...',
};

const TYPE_LABELS: Record<string, string> = {
  entrevista: 'Entrevista',
  tecnica: 'Prueba técnica',
  psicologica: 'Entrevista psicológica',
  panel: 'Panel de entrevistas',
  visita: 'Visita a instalaciones',
  prueba: 'Prueba práctica',
  otra: 'Otra etapa',
};

const STATUS_LABELS: Record<SelectionInterviewStatus, string> = {
  scheduled: 'Agendada',
  completed: 'Realizada',
  canceled: 'Cancelada',
  no_show: 'No asistió',
};

function defaultSchedule(): string {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(10, 0, 0, 0);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function toLocalInput(value: string | null | undefined): string {
  if (!value) return defaultSchedule();
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return defaultSchedule();
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function formatSchedule(value: string | null | undefined): string {
  if (!value) return 'Sin agendar';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function InterviewDialog({
  open,
  application,
  interview,
  onClose,
  onSaved,
}: InterviewDialogProps) {
  const { data: usersData } = useGetTenantUsersQuery(undefined, { skip: !open });
  const { data: employeesData } = useGetEmployeesQuery({}, { skip: !open });
  const [createInterview, { isLoading: creating }] =
    useCreateSelectionInterviewMutation();
  const [updateInterview, { isLoading: updating }] =
    useUpdateSelectionInterviewMutation();
  const [interviewType, setInterviewType] = useState('entrevista');
  const [platform, setPlatform] =
    useState<SelectionInterviewPlatform>('google_meet');
  const [meetingUrl, setMeetingUrl] = useState('');
  const [meetingCode, setMeetingCode] = useState('');
  const [meetingPassword, setMeetingPassword] = useState('');
  const [location, setLocation] = useState('');
  const [scheduledAt, setScheduledAt] = useState(defaultSchedule);
  const [duration, setDuration] = useState('45');
  const [interviewerRef, setInterviewerRef] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<SelectionInterviewStatus>('scheduled');
  const [candidateConfirmed, setCandidateConfirmed] = useState(false);
  const [score, setScore] = useState('');
  const [recommendation, setRecommendation] = useState('');
  const [strengths, setStrengths] = useState('');
  const [concerns, setConcerns] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const saving = creating || updating;

  const context = useMemo<Application | null>(
    () =>
      application ??
    (interview
      ? {
          id: interview.application_id,
          status: interview.application_status,
          applied_at: interview.created_at,
          full_name: interview.candidate_name,
          email: interview.candidate_email,
          phone: interview.candidate_phone,
          vacancy_id: interview.vacancy_id,
          vacancy_title: interview.vacancy_title,
          company_name: interview.company_name,
          document_type: interview.document_type,
          document_number: interview.document_number,
          first_name: null,
          last_name: null,
          site_id: interview.site_id,
          site_name: interview.site_name,
          area_id: interview.area_id,
          area_name: interview.area_name,
          position_id: interview.position_id,
          position_name: interview.position_name,
          position_risk_level: interview.position_risk_level,
          position_risk_count: interview.position_risk_count,
          job_profile_id: interview.job_profile_id,
          job_profile_name: interview.job_profile_name,
        }
      : null),
    [application, interview],
  );

  const users = (usersData?.items ?? []).filter(
    (user) => user.status === 'active' && Boolean(user.user_id),
  );
  const employees = (employeesData?.items ?? []).filter(
    (employee) =>
      employee.employment_status !== 'terminated' &&
      employee.employment_status !== 'inactive',
  );

  const authContext = useAppSelector((state) => state.auth.context);
  const session = useAppSelector((state) => state.auth.session);
  const currentUserId = authContext?.user_id ?? session?.user.id ?? '';
  const currentUserName =
    users.find((user) => user.user_id === currentUserId)?.full_name ||
    (typeof session?.user.user_metadata?.full_name === 'string'
      ? session.user.user_metadata.full_name
      : '') ||
    session?.user.email ||
    'Yo';
  const currentInterviewerValue = currentUserId
    ? `user:${currentUserId}`
    : '';
  const otherUsers = users.filter((user) => user.user_id !== currentUserId);
  const missingInterviewerOption =
    interview?.interviewer_employee_id &&
    !employees.some(
      (employee) => employee.id === interview.interviewer_employee_id,
    )
      ? {
          value: `employee:${interview.interviewer_employee_id}`,
          label:
            interview.interviewer_employee_name ?? 'Colaborador asignado',
        }
      : interview?.interviewer_user_id &&
          !users.some((user) => user.user_id === interview.interviewer_user_id)
        ? {
            value: `user:${interview.interviewer_user_id}`,
            label: interview.interviewer_user_name ?? 'Usuario asignado',
          }
        : null;

  useEffect(() => {
    if (!open) return;
    if (interview) {
      setInterviewType(interview.interview_type);
      setPlatform(interview.platform);
      setMeetingUrl(interview.meeting_url ?? '');
      setMeetingCode(interview.meeting_code ?? '');
      setMeetingPassword(interview.meeting_password ?? '');
      setLocation(interview.location ?? '');
      setScheduledAt(toLocalInput(interview.scheduled_at));
      setDuration(String(interview.duration_minutes));
      setInterviewerRef(
        interview.interviewer_employee_id
          ? `employee:${interview.interviewer_employee_id}`
          : interview.interviewer_user_id
            ? `user:${interview.interviewer_user_id}`
            : currentInterviewerValue,
      );
      setNotes(interview.notes ?? '');
      setStatus(interview.status);
      setCandidateConfirmed(interview.candidate_confirmed);
      setScore(interview.score === null ? '' : String(interview.score));
      setRecommendation(interview.recommendation ?? '');
      setStrengths(interview.strengths ?? '');
      setConcerns(interview.concerns ?? '');
      setFeedback(interview.feedback ?? '');
    } else {
      setInterviewType('entrevista');
      setPlatform('google_meet');
      setMeetingUrl('');
      setMeetingCode('');
      setMeetingPassword('');
      setLocation('');
      setScheduledAt(defaultSchedule());
      setDuration('45');
      setInterviewerRef(currentInterviewerValue);
      setNotes('');
      setStatus('scheduled');
      setCandidateConfirmed(false);
      setScore('');
      setRecommendation('');
      setStrengths('');
      setConcerns('');
      setFeedback('');
    }
    setError(null);
    setNotice(null);
  }, [open, interview, currentInterviewerValue]);

  const invitationText = useMemo(() => {
    if (!context) return '';
    const candidate = context.full_name.split(' ')[0] ?? context.full_name;
    const date = formatSchedule(
      scheduledAt ? new Date(scheduledAt).toISOString() : null,
    );
    const link = meetingUrl.trim();
    return `Hola ${candidate}, tu entrevista para ${context.vacancy_title ?? 'la vacante'} quedó agendada para ${date} (${duration} minutos). ${
      link ? `Ingresa aquí: ${link}. ` : ''
    }${meetingCode ? `Código: ${meetingCode}. ` : ''}${
      location ? `Lugar: ${location}. ` : ''
    }`;
  }, [context, scheduledAt, duration, meetingUrl, meetingCode, location]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (!context) {
      setError('Selecciona una postulación.');
      return;
    }
    if (!scheduledAt) {
      setError('Indica la fecha y hora de la entrevista.');
      return;
    }
    if (platform === 'presencial' && !location.trim()) {
      setError('Indica la dirección o lugar de la entrevista presencial.');
      return;
    }
    if (
      platform !== 'presencial' &&
      !meetingUrl.trim() &&
      !meetingCode.trim()
    ) {
      setError('Agrega el enlace o código de la reunión.');
      return;
    }
    const [interviewerKind, interviewerId] = interviewerRef.split(':', 2);
    const body = {
      interview_type: interviewType,
      platform,
      meeting_url: meetingUrl.trim() || null,
      meeting_code: meetingCode.trim() || null,
      meeting_password: meetingPassword.trim() || null,
      location: location.trim() || null,
      scheduled_at: new Date(scheduledAt).toISOString(),
      duration_minutes: Number(duration) || 45,
      interviewer_user_id:
        interviewerKind === 'user' ? interviewerId : null,
      interviewer_employee_id:
        interviewerKind === 'employee' ? interviewerId : null,
      notes: notes.trim() || null,
    };
    try {
      if (interview) {
        await updateInterview({
          id: interview.id,
          body: {
            ...body,
            status,
            candidate_confirmed: candidateConfirmed,
            score: score === '' ? null : Number(score),
            recommendation:
              recommendation === ''
                ? null
                : (recommendation as 'advance' | 'hold' | 'reject'),
            strengths: strengths.trim() || null,
            concerns: concerns.trim() || null,
            feedback: feedback.trim() || null,
          },
        }).unwrap();
        setNotice('Entrevista actualizada.');
      } else {
        await createInterview({ applicationId: context.id, body }).unwrap();
        setNotice('Entrevista agendada y postulación actualizada.');
      }
      onSaved();
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo guardar la entrevista.'));
    }
  }

  async function copyInvitation() {
    try {
      await navigator.clipboard.writeText(invitationText);
      setNotice('Invitación copiada al portapapeles.');
    } catch {
      setError('No se pudo copiar la invitación.');
    }
  }

  function whatsappUrl() {
    const phone = (context?.phone ?? '').replace(/\D/g, '');
    if (!phone) return null;
    return `https://wa.me/${phone}?text=${encodeURIComponent(invitationText)}`;
  }

  return (
    <FullScreenView
      open={open}
      title={interview ? 'Editar entrevista' : 'Agendar entrevista'}
      eyebrow={
        context
          ? `${context.full_name} · ${context.vacancy_title ?? 'Vacante'}`
          : 'Proceso de selección'
      }
      onClose={onClose}
      wide
    >
      <form className="form-section" onSubmit={handleSubmit}>
        {context && (
          <div className="interview-context">
            <div>
              <span className="eyebrow">Contexto de la vacante</span>
              <strong>{context.vacancy_title ?? 'Sin vacante'}</strong>
              <p className="table-secondary">
                {[context.site_name, context.area_name, context.position_name]
                  .filter(Boolean)
                  .join(' · ') || 'Sin sede, área o cargo asociado'}
              </p>
            </div>
            <div className="interview-context-meta">
              <span>Empresa: {context.company_name ?? 'Empresa'}</span>
              <span>
                Perfil: {context.job_profile_name ?? 'Sin perfil de cargo'}
              </span>
              <span>
                Riesgo del cargo: {context.position_risk_level ?? 'Sin definir'}
              </span>
              <span>
                Peligros valorados: {context.position_risk_count ?? 0}
              </span>
              <span>
                Documento: {context.document_number ?? 'Sin documento'}
              </span>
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

        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Tipo de entrevista</span>
            <select
              className="input"
              value={interviewType}
              onChange={(event) => setInterviewType(event.target.value)}
            >
              {Object.entries(TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Plataforma / red de reunión</span>
            <select
              className="input"
              value={platform}
              onChange={(event) =>
                setPlatform(event.target.value as SelectionInterviewPlatform)
              }
            >
              {Object.entries(PLATFORM_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Fecha y hora *</span>
            <input
              className="input"
              type="datetime-local"
              value={scheduledAt}
              onChange={(event) => setScheduledAt(event.target.value)}
            />
          </label>
          <label className="field">
            <span>Duración (minutos)</span>
            <input
              className="input"
              type="number"
              min={15}
              max={480}
              value={duration}
              onChange={(event) => setDuration(event.target.value)}
            />
          </label>
          {platform === 'presencial' ? (
            <label className="field field--wide">
              <span>Dirección o lugar *</span>
              <input
                className="input"
                value={location}
                onChange={(event) => setLocation(event.target.value)}
                placeholder="Sede, sala, dirección…"
              />
            </label>
          ) : (
            <>
              <label className="field field--wide">
                <span>Enlace de la reunión</span>
                <input
                  className="input"
                  value={meetingUrl}
                  onChange={(event) => setMeetingUrl(event.target.value)}
                  placeholder={PLATFORM_PLACEHOLDERS[platform]}
                />
              </label>
              <label className="field">
                <span>Código / ID de reunión</span>
                <input
                  className="input"
                  value={meetingCode}
                  onChange={(event) => setMeetingCode(event.target.value)}
                />
              </label>
              <label className="field">
                <span>Contraseña</span>
                <input
                  className="input"
                  value={meetingPassword}
                  onChange={(event) => setMeetingPassword(event.target.value)}
                />
              </label>
            </>
          )}
          <label className="field field--wide">
            <span>Entrevistador</span>
            <select
              className="input"
              value={interviewerRef}
              onChange={(event) => setInterviewerRef(event.target.value)}
            >
              {currentUserId ? (
                <option value={currentInterviewerValue}>
                  Yo · {currentUserName}
                </option>
              ) : (
                <option value="">Sin asignar</option>
              )}
              {missingInterviewerOption && (
                <option value={missingInterviewerOption.value}>
                  {missingInterviewerOption.label}
                </option>
              )}
              {otherUsers.length > 0 && (
                <optgroup label="Otros usuarios de la empresa">
                  {otherUsers.map((user) => (
                    <option
                      key={user.membership_id}
                      value={`user:${user.user_id}`}
                    >
                      {user.full_name} · {user.email}
                    </option>
                  ))}
                </optgroup>
              )}
              {employees.length > 0 && (
                <optgroup label="Colaboradores">
                  {employees.map((employee) => (
                    <option key={employee.id} value={`employee:${employee.id}`}>
                      {employee.first_name} {employee.last_name ?? ''} ·{' '}
                      {employee.document_number}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
            <span className="field-hint">
              Por defecto la realiza quien agenda la entrevista. Cámbialo solo
              si la hará otra persona.
            </span>
          </label>
          <label className="field field--wide">
            <span>Notas para el entrevistador</span>
            <textarea
              className="input"
              rows={2}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </label>
        </div>

        <div className="row-actions" style={{ marginBottom: 12 }}>
          {meetingUrl && (
            <a
              className="button button--ghost button--small"
              href={meetingUrl}
              target="_blank"
              rel="noreferrer"
            >
              Abrir reunión
            </a>
          )}
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => void copyInvitation()}
          >
            Copiar invitación
          </button>
          {whatsappUrl() && (
            <a
              className="button button--ghost button--small"
              href={whatsappUrl()!}
              target="_blank"
              rel="noreferrer"
            >
              Enviar por WhatsApp
            </a>
          )}
        </div>

        {interview && (
          <div className="form-section">
            <div className="form-section-heading">
              <h3>Resultado de la entrevista</h3>
              <p>
                Registra la evaluación para sustentar la decisión y el
                historial del candidato.
              </p>
            </div>
            <div className="form-grid form-grid--two">
              <label className="field">
                <span>Estado</span>
                <select
                  className="input"
                  value={status}
                  onChange={(event) =>
                    setStatus(event.target.value as SelectionInterviewStatus)
                  }
                >
                  {(Object.keys(STATUS_LABELS) as SelectionInterviewStatus[]).map(
                    (value) => (
                      <option key={value} value={value}>
                        {STATUS_LABELS[value]}
                      </option>
                    ),
                  )}
                </select>
              </label>
              <label className="field">
                <span>Puntaje (0 a 100)</span>
                <input
                  className="input"
                  type="number"
                  min={0}
                  max={100}
                  value={score}
                  onChange={(event) => setScore(event.target.value)}
                />
              </label>
              <label className="field">
                <span>Recomendación</span>
                <select
                  className="input"
                  value={recommendation}
                  onChange={(event) => setRecommendation(event.target.value)}
                >
                  <option value="">Sin recomendación</option>
                  <option value="advance">Avanzar</option>
                  <option value="hold">Mantener en proceso</option>
                  <option value="reject">Rechazar</option>
                </select>
              </label>
              <label className="field field--checkbox">
                <span>El candidato confirmó asistencia</span>
                <input
                  type="checkbox"
                  checked={candidateConfirmed}
                  onChange={(event) =>
                    setCandidateConfirmed(event.target.checked)
                  }
                />
              </label>
              <label className="field">
                <span>Fortalezas</span>
                <textarea
                  className="input"
                  rows={2}
                  value={strengths}
                  onChange={(event) => setStrengths(event.target.value)}
                />
              </label>
              <label className="field">
                <span>Aspectos por validar</span>
                <textarea
                  className="input"
                  rows={2}
                  value={concerns}
                  onChange={(event) => setConcerns(event.target.value)}
                />
              </label>
              <label className="field field--wide">
                <span>Retroalimentación</span>
                <textarea
                  className="input"
                  rows={3}
                  value={feedback}
                  onChange={(event) => setFeedback(event.target.value)}
                />
              </label>
            </div>
          </div>
        )}

        <div className="form-actions">
          <button type="button" className="button button--ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="button button--primary" disabled={saving}>
            {saving
              ? 'Guardando…'
              : interview
                ? 'Guardar entrevista'
                : 'Agendar entrevista'}
          </button>
        </div>
      </form>
    </FullScreenView>
  );
}
