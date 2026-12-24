import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { Alert } from '../../components/Alert';
import { InterviewDialog } from './InterviewDialog';
import { InterviewResultDialog } from './InterviewResultDialog';
import {
  useGetApplicationsQuery,
  useGetSelectionInterviewsQuery,
  type SelectionInterview,
  type SelectionInterviewPlatform,
  type SelectionInterviewStatus,
} from '../api/tenantApi';

const PLATFORM_LABELS: Record<SelectionInterviewPlatform, string> = {
  google_meet: 'Google Meet',
  zoom: 'Zoom',
  teams: 'Teams',
  whatsapp: 'WhatsApp',
  telefono: 'Teléfono',
  presencial: 'Presencial',
  otra: 'Otra',
};

const STATUS_LABELS: Record<SelectionInterviewStatus, string> = {
  scheduled: 'Agendada',
  completed: 'Realizada',
  canceled: 'Cancelada',
  no_show: 'No asistió',
};

const STATUS_CLASSES: Record<SelectionInterviewStatus, string> = {
  scheduled: 'badge badge--self-pending',
  completed: 'badge badge--self-compliant',
  canceled: 'badge badge--self-na',
  no_show: 'badge badge--self-non-compliant',
};

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function whatsappLink(interview: SelectionInterview): string | null {
  const phone = (interview.candidate_phone ?? '').replace(/\D/g, '');
  if (!phone) return null;
  const text = `Hola ${interview.candidate_name.split(' ')[0]}, te recordamos tu entrevista para ${interview.vacancy_title} el ${formatDate(interview.scheduled_at)}.${
    interview.meeting_url ? ` Enlace: ${interview.meeting_url}.` : ''
  }`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

const EMPTY_LIST: never[] = [];

export function TenantRecruitmentInterviewsPage() {
  const context = useAppSelector((state) => state.auth.context);
  const [searchParams] = useSearchParams();
  const initialApplication = searchParams.get('application_id') ?? '';
  const applicationFilter = searchParams.get('application_id') ?? '';
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [upcomingOnly, setUpcomingOnly] = useState(true);
  const [selectedApplicationId, setSelectedApplicationId] =
    useState(initialApplication);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<SelectionInterview | null>(null);
  const [resultInterview, setResultInterview] =
    useState<SelectionInterview | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading, refetch } = useGetSelectionInterviewsQuery({
    status: statusFilter || undefined,
    search: search.trim() || undefined,
    upcoming:
      upcomingOnly && (!statusFilter || statusFilter === 'scheduled')
        ? true
        : undefined,
    application_id: applicationFilter || undefined,
  });
  const { data: applicationsData, refetch: refetchApplications } =
    useGetApplicationsQuery();
  const items = data?.items ?? EMPTY_LIST;
  const applications = applicationsData?.items ?? [];
  const selectedApplication =
    applications.find((application) => application.id === selectedApplicationId) ??
    null;
  const canManage =
    (context?.permissions.includes('recruitment.update') ?? false) &&
    !context?.read_only;

  const summary = useMemo(() => {
    const scheduled = items.filter((item) => item.status === 'scheduled').length;
    const completed = items.filter((item) => item.status === 'completed').length;
    const canceled = items.filter((item) =>
      ['canceled', 'no_show'].includes(item.status),
    ).length;
    const confirmed = items.filter((item) => item.candidate_confirmed).length;
    return { scheduled, completed, canceled, confirmed };
  }, [items]);

  function openCreate() {
    if (!selectedApplication) {
      setError('Selecciona una postulación para agendar la entrevista.');
      return;
    }
    setEditing(null);
    setDialogOpen(true);
  }

  function openEdit(interview: SelectionInterview) {
    setEditing(interview);
    setDialogOpen(true);
  }

  return (
    <section className="panel panel--module">
      <div className="panel-header">
        <div>
          <span className="module-chip">TH · Selección</span>
          <h2>Agenda de entrevistas</h2>
          <p>
            Agenda entrevistas con enlace de Google Meet, Zoom, Teams o
            WhatsApp, asigna entrevistador y registra el resultado.
          </p>
        </div>
        <div className="row-actions">
          <Link
            to="/app/reclutamiento"
            className="button button--ghost button--small"
          >
            Volver a reclutamiento
          </Link>
        </div>
      </div>

      {notice && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="success" onClose={() => setNotice(null)}>
            {notice}
          </Alert>
        </div>
      )}
      {applicationFilter && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="info">
            Viendo las entrevistas de una postulación específica.{' '}
            <Link to="/app/reclutamiento?seccion=entrevistas">Ver todas</Link>
          </Alert>
        </div>
      )}
      {error && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        </div>
      )}

      <div className="stats-grid" style={{ padding: '0 16px 16px' }}>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Agendadas</span>
          <strong className="stat-value">{summary.scheduled}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Realizadas</span>
          <strong className="stat-value">{summary.completed}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Confirmadas</span>
          <strong className="stat-value">{summary.confirmed}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Canceladas / no asistió</span>
          <strong className="stat-value">{summary.canceled}</strong>
        </article>
      </div>

      <div className="form-section">
        {canManage && (
          <div className="form-grid form-grid--three" style={{ marginBottom: 12 }}>
            <label className="field">
              <span>Postulación para agendar</span>
              <select
                className="input"
                value={selectedApplicationId}
                onChange={(event) =>
                  setSelectedApplicationId(event.target.value)
                }
              >
                <option value="">Selecciona candidato / vacante</option>
                {applications.map((application) => (
                  <option key={application.id} value={application.id}>
                    {application.full_name} ·{' '}
                    {application.vacancy_title ?? application.vacancy_id}
                  </option>
                ))}
              </select>
            </label>
            <div className="field" style={{ justifyContent: 'flex-end' }}>
              <span>&nbsp;</span>
              <button
                type="button"
                className="button button--primary"
                onClick={openCreate}
              >
                Agendar entrevista
              </button>
            </div>
          </div>
        )}
        <div className="form-grid form-grid--three">
          <label className="field">
            <span>Buscar</span>
            <input
              className="input"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Candidato, documento o vacante"
            />
          </label>
          <label className="field">
            <span>Estado</span>
            <select
              className="input"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="">Todos</option>
              {(Object.keys(STATUS_LABELS) as SelectionInterviewStatus[]).map(
                (status) => (
                  <option key={status} value={status}>
                    {STATUS_LABELS[status]}
                  </option>
                ),
              )}
            </select>
          </label>
          <label className="field field--checkbox">
            <span>Mostrar solo próximas</span>
            <input
              type="checkbox"
              checked={upcomingOnly}
              onChange={(event) => setUpcomingOnly(event.target.checked)}
            />
          </label>
        </div>
      </div>

      <div className="form-section">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Fecha / hora</th>
                <th>Candidato</th>
                <th>Vacante / contexto</th>
                <th>Plataforma</th>
                <th>Entrevistador</th>
                <th>Estado</th>
                <th>Resultado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr>
                  <td colSpan={8} className="table-empty">
                    Cargando agenda…
                  </td>
                </tr>
              )}
              {!isLoading && items.length === 0 && (
                <tr>
                  <td colSpan={8} className="table-empty">
                    No hay entrevistas para los filtros seleccionados.
                  </td>
                </tr>
              )}
              {items.map((item) => {
                const wa = whatsappLink(item);
                return (
                  <tr key={item.id}>
                    <td>
                      <div className="table-primary">
                        {formatDate(item.scheduled_at)}
                      </div>
                      <div className="table-secondary">
                        {item.duration_minutes} min
                      </div>
                    </td>
                    <td>
                      <div className="table-primary">{item.candidate_name}</div>
                      <div className="table-secondary">
                        {item.document_number}
                      </div>
                      <div className="table-secondary">
                        {item.candidate_phone ?? item.candidate_email}
                      </div>
                    </td>
                    <td>
                      <div>{item.vacancy_title}</div>
                      <div className="table-secondary">
                        {[item.company_name, item.site_name, item.area_name, item.position_name]
                          .filter(Boolean)
                          .join(' · ') || 'Sin contexto de sede/cargo'}
                      </div>
                      <div className="table-secondary">
                        Riesgo: {item.position_risk_level ?? 'sin definir'} ·
                        peligros: {item.position_risk_count ?? 0} · Perfil:{' '}
                        {item.job_profile_name ?? 'sin perfil'}
                      </div>
                    </td>
                    <td>
                      <div>{PLATFORM_LABELS[item.platform] ?? item.platform}</div>
                      {item.meeting_url && (
                        <a
                          href={item.meeting_url}
                          target="_blank"
                          rel="noreferrer"
                          className="table-secondary"
                        >
                          Abrir enlace
                        </a>
                      )}
                      {item.location && (
                        <div className="table-secondary">{item.location}</div>
                      )}
                    </td>
                    <td>
                      {item.interviewer_user_name ??
                        item.interviewer_employee_name ??
                        'Sin asignar'}
                    </td>
                    <td>
                      <span className={STATUS_CLASSES[item.status]}>
                        {STATUS_LABELS[item.status]}
                      </span>
                      {item.candidate_confirmed && (
                        <div className="table-secondary">Confirmada</div>
                      )}
                    </td>
                    <td>
                      {item.score !== null && <div>Puntaje: {item.score}</div>}
                      {item.recommendation && (
                        <div className="table-secondary">
                          {item.recommendation === 'advance'
                            ? 'Avanzar'
                            : item.recommendation === 'hold'
                              ? 'Mantener'
                              : 'Rechazar'}
                        </div>
                      )}
                      {item.feedback && (
                        <div className="table-secondary">{item.feedback}</div>
                      )}
                    </td>
                    <td className="table-actions">
                      <div className="row-actions">
                        {item.meeting_url && (
                          <a
                            href={item.meeting_url}
                            target="_blank"
                            rel="noreferrer"
                            className="button button--ghost button--small"
                          >
                            Unirse
                          </a>
                        )}
                        {wa && (
                          <a
                            href={wa}
                            target="_blank"
                            rel="noreferrer"
                            className="button button--ghost button--small"
                          >
                            WhatsApp
                          </a>
                        )}
                        {canManage && (
                          <>
                            {item.status === 'scheduled' && (
                              <button
                                type="button"
                                className="button button--primary button--small"
                                onClick={() => setResultInterview(item)}
                              >
                                Marcar realizada
                              </button>
                            )}
                            <button
                              type="button"
                              className="button button--ghost button--small"
                              onClick={() => openEdit(item)}
                            >
                              Editar
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <InterviewDialog
        open={dialogOpen}
        application={
          editing
            ? applications.find(
                (application) => application.id === editing.application_id,
              ) ?? null
            : selectedApplication
        }
        interview={editing}
        onClose={() => setDialogOpen(false)}
        onSaved={() => {
          setNotice(editing ? 'Entrevista actualizada.' : 'Entrevista agendada.');
          setDialogOpen(false);
          setEditing(null);
          void refetch();
          void refetchApplications();
        }}
      />
      <InterviewResultDialog
        open={Boolean(resultInterview)}
        interview={resultInterview}
        onClose={() => setResultInterview(null)}
        onSaved={() => {
          setNotice('Entrevista marcada como realizada.');
          setResultInterview(null);
          void refetch();
          void refetchApplications();
        }}
      />
    </section>
  );
}
