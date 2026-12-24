import { promptAction } from '../../lib/confirm';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { queryErrorMessage } from '../../lib/api';
import { FullScreenView } from '../../components/FullScreenView';
import { Alert } from '../../components/Alert';
import { HireCandidateDialog } from './HireCandidateDialog';
import { InterviewDialog } from './InterviewDialog';
import { SelectionStagesDialog } from './SelectionStagesDialog';
import type { SelectionStageType } from '../api/tenantApi';
import {
  useGetRequisitionsQuery,
  useCreateRequisitionMutation,
  useApproveRequisitionMutation,
  useRejectRequisitionMutation,
  useGetVacanciesQuery,
  useCreateVacancyMutation,
  usePublishVacancyMutation,
  useUnpublishVacancyMutation,
  useGetApplicationsQuery,
  useGetSelectionInterviewsQuery,
  useGetEmployeesQuery,
  useLazyGetResumeUrlQuery,
  useGetTenantSitesQuery,
  useGetAreasQuery,
  useGetPositionsQuery,
  useGetJobProfilesQuery,
  useGetPlantNeedsQuery,
  useAddStageMutation,
  useDecideApplicationMutation,
  type Application,
} from '../api/tenantApi';
const APPLICATION_STATUS_LABELS: Record<string, string> = {
  received: 'Recibida',
  screening: 'Filtro',
  interview: 'Entrevista',
  tests: 'Pruebas',
  references: 'Referencias',
  selected: 'Seleccionado',
  rejected: 'Rechazado',
  hired: 'Contratado',
};

const INTERVIEW_PLATFORM_LABELS: Record<string, string> = {
  google_meet: 'Google Meet',
  zoom: 'Zoom',
  teams: 'Teams',
  whatsapp: 'WhatsApp',
  telefono: 'Teléfono',
  presencial: 'Presencial',
  otra: 'Otra',
};

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
}

function requiredStageFromError(error: unknown): SelectionStageType | null {
  if (!error || typeof error !== 'object' || !('data' in error)) return null;
  const data = (error as { data?: unknown }).data;
  if (!data || typeof data !== 'object' || !('error' in data)) return null;
  const apiError = (data as { error?: { details?: unknown } }).error;
  const details = apiError?.details;
  if (!details || typeof details !== 'object') return null;
  const stageType = (details as { stage_type?: unknown }).stage_type;
  if (
    typeof stageType === 'string' &&
    ['screening', 'interview', 'tests', 'references', 'offer'].includes(
      stageType,
    )
  ) {
    return stageType as SelectionStageType;
  }
  return null;
}

export function TenantRecruitmentPage() {
  const context = useAppSelector((state) => state.auth.context);
  const { data: reqs } = useGetRequisitionsQuery();
  const { data: vacs } = useGetVacanciesQuery();
  const { data: apps } = useGetApplicationsQuery();
  const { data: interviewsData } = useGetSelectionInterviewsQuery();
  const { data: emps } = useGetEmployeesQuery({});
  void emps;
  const { data: sitesData } = useGetTenantSitesQuery();
  const { data: areasData } = useGetAreasQuery();
  const { data: positionsData } = useGetPositionsQuery();
  const { data: profilesData } = useGetJobProfilesQuery();
  const { data: needsData } = useGetPlantNeedsQuery();

  const [createReq] = useCreateRequisitionMutation();
  const [approveReq] = useApproveRequisitionMutation();
  const [rejectReq] = useRejectRequisitionMutation();
  const [createVac] = useCreateVacancyMutation();
  const [publishVac] = usePublishVacancyMutation();
  const [unpublishVac] = useUnpublishVacancyMutation();
  const [addStage] = useAddStageMutation();
  const [decide] = useDecideApplicationMutation();
  const [getResumeUrl] = useLazyGetResumeUrlQuery();
  void addStage;

  const [reqOpen, setReqOpen] = useState(false);
  const [vacOpen, setVacOpen] = useState(false);
  const [reqForm, setReqForm] = useState({
    title: '',
    site_id: '',
    area_id: '',
    position_id: '',
    job_profile_id: '',
    positions_requested: '1',
    need_type: 'vacante',
    requested_date: '',
    justification: '',
    salary_min: '',
    salary_max: '',
  });
  const [vacTitle, setVacTitle] = useState('');
  const [vacSlug, setVacSlug] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [interviewApplication, setInterviewApplication] =
    useState<Application | null>(null);
  const [interviewOpen, setInterviewOpen] = useState(false);
  const [stagesApplication, setStagesApplication] =
    useState<Application | null>(null);
  const [stagesOpen, setStagesOpen] = useState(false);
  const [stagesInitialType, setStagesInitialType] =
    useState<SelectionStageType>('screening');
  const [hireOpen, setHireOpen] = useState(false);
  const [hireApplication, setHireApplication] = useState<Application | null>(
    null,
  );

  const canCreate = (context?.permissions.includes('recruitment.create') ?? false) && !context?.read_only;
  const canUpdate = (context?.permissions.includes('recruitment.update') ?? false) && !context?.read_only;
  const canHire =
    ((context?.permissions.includes('hiring.legal') ?? false) ||
      (context?.roles.includes('company_admin') ?? false)) &&
    !context?.read_only;
  const vacancyTitle = (id: string) =>
    vacs?.items.find((v) => v.id === id)?.title ?? id;
  const reqAreas = (areasData?.items ?? []).filter(
    (area) => !reqForm.site_id || area.site_id === reqForm.site_id,
  );
  const reqNeed = (needsData?.items ?? []).find(
    (need) =>
      need.area_id === reqForm.area_id && need.position_id === reqForm.position_id,
  );
  const applicationItems = apps?.items ?? [];
  const interviewItems = interviewsData?.items ?? [];
  const selectionMetrics = {
    active: applicationItems.length,
    inInterview: applicationItems.filter((item) => item.status === 'interview')
      .length,
    selected: applicationItems.filter((item) => item.status === 'selected')
      .length,
    scheduled: interviewItems.filter((item) => item.status === 'scheduled')
      .length,
    completed: interviewItems.filter((item) => item.status === 'completed')
      .length,
  };

  async function handleCreateReq(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!reqForm.site_id || !reqForm.area_id || !reqForm.position_id) {
      setError('Selecciona sede, área y cargo para la requisición.');
      return;
    }
    try {
      await createReq({
        title: reqForm.title,
        site_id: reqForm.site_id,
        area_id: reqForm.area_id,
        position_id: reqForm.position_id,
        job_profile_id: reqForm.job_profile_id || null,
        positions_requested: Number(reqForm.positions_requested) || 1,
        need_type: reqForm.need_type,
        requested_date: reqForm.requested_date || null,
        justification: reqForm.justification || null,
        salary_min: reqForm.salary_min ? Number(reqForm.salary_min) : null,
        salary_max: reqForm.salary_max ? Number(reqForm.salary_max) : null,
      }).unwrap();
      setReqForm({
        title: '',
        site_id: '',
        area_id: '',
        position_id: '',
        job_profile_id: '',
        positions_requested: '1',
        need_type: 'vacante',
        requested_date: '',
        justification: '',
        salary_min: '',
        salary_max: '',
      });
      setReqOpen(false);
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo crear la requisición.'));
    }
  }

  async function handleCreateVac(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await createVac({ title: vacTitle, slug: vacSlug }).unwrap();
      setVacTitle('');
      setVacSlug('');
      setVacOpen(false);
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo crear la vacante.'));
    }
  }

  function openHire(application: Application) {
    setHireApplication(application);
    setHireOpen(true);
  }

  function openStages(
    application: Application,
    type: SelectionStageType = 'screening',
  ) {
    setStagesApplication(application);
    setStagesInitialType(type);
    setStagesOpen(true);
  }

  return (
    <section className="panel panel--module" aria-labelledby="recruitment-title">
      <div className="panel-header">
        <div>
          <span className="module-chip">TH · Selección</span>
          <h2 id="recruitment-title">Reclutamiento</h2>
          <p>Gestiona requisiciones, vacantes, postulaciones y selección.</p>
        </div>
        <div className="page-actions">
          <Link
            to="/app/reclutamiento?seccion=metricas"
            className="button button--ghost button--small"
          >
            Métricas de selección
          </Link>
          <Link
            to="/app/reclutamiento?seccion=entrevistas"
            className="button button--ghost button--small"
          >
            Agenda de entrevistas
          </Link>
          <button className="button button--primary button--small" onClick={() => setReqOpen(true)} disabled={!canCreate}>Nueva requisición</button>
          <button className="button button--ghost button--small" onClick={() => setVacOpen(true)} disabled={!canCreate}>Nueva vacante</button>
        </div>
      </div>

      {error && <Alert tone="error" onClose={() => setError(null)}>{error}</Alert>}

      <div className="stats-grid" style={{ padding: '0 16px 16px' }}>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Postulaciones activas</span>
          <strong className="stat-value">{selectionMetrics.active}</strong>
        </article>
        <article className="stat-card stat-card--accent">
          <span className="stat-label">En entrevista</span>
          <strong className="stat-value">{selectionMetrics.inInterview}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Entrevistas agendadas</span>
          <strong className="stat-value">{selectionMetrics.scheduled}</strong>
          <span className="stat-hint">
            {selectionMetrics.completed} realizadas
          </span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Seleccionados</span>
          <strong className="stat-value">{selectionMetrics.selected}</strong>
        </article>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead><tr><th>Requisición</th><th>Sede / Área / Cargo</th><th>Personas</th><th>Déficit</th><th>Estado</th><th>Acciones</th></tr></thead>
          <tbody>
            {(reqs?.items ?? []).map((r) => (
              <tr key={r.id}>
                <td>{r.title}</td>
                <td>
                  <div className="table-primary">{r.area_name ?? '—'}</div>
                  <div className="table-secondary">
                    {r.site_name ?? '—'} · {r.position_name ?? '—'}
                  </div>
                </td>
                <td>{r.positions_requested}</td>
                <td>{r.deficit}</td>
                <td>{r.status}</td>
                <td className="table-actions">
                  {canUpdate && r.status === 'draft' && (
                    <>
                      <button className="button button--ghost button--small" onClick={async () => { try { await approveReq(r.id).unwrap(); } catch (err) { setError(queryErrorMessage(err, 'No se pudo aprobar.')); } }}>Aprobar</button>
                      <button className="button button--ghost button--small" onClick={async () => { try { await rejectReq(r.id).unwrap(); } catch (err) { setError(queryErrorMessage(err, 'No se pudo rechazar.')); } }}>Rechazar</button>
                    </>
                  )}
                </td>
              </tr>
            ))}
            {(reqs?.items ?? []).length === 0 && <tr><td colSpan={6} className="table-empty">Sin requisiciones.</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="table-wrap" style={{ marginTop: '1.5rem' }}>
        <table className="data-table">
          <thead><tr><th>Vacantes</th><th>Estado</th><th>Acciones</th></tr></thead>
          <tbody>
            {(vacs?.items ?? []).map((v) => (
              <tr key={v.id}>
                <td>{v.title} ({v.slug})</td>
                <td>{v.status}</td>
                <td className="table-actions">
                  {canUpdate && v.status === 'draft' && <button className="button button--primary button--small" onClick={async () => { try { await publishVac(v.id).unwrap(); } catch (err) { setError(queryErrorMessage(err, 'No se pudo publicar.')); } }}>Publicar</button>}
                  {canUpdate && v.status === 'published' && <button className="button button--ghost button--small" onClick={async () => { try { await unpublishVac(v.id).unwrap(); } catch (err) { setError(queryErrorMessage(err, 'No se pudo despublicar.')); } }}>Despublicar</button>}
                </td>
              </tr>
            ))}
            {(vacs?.items ?? []).length === 0 && <tr><td colSpan={3} className="table-empty">Sin vacantes.</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="table-wrap" style={{ marginTop: '1.5rem' }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Postulaciones</th>
              <th>Estado</th>
              <th>Candidato</th>
              <th>Contexto</th>
              <th>Próxima entrevista</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {(apps?.items ?? []).map((a) => (
              <tr key={a.id}>
                <td>{a.vacancy_title ?? vacancyTitle(a.vacancy_id)}</td>
                <td>
                  <span className="badge badge--none">
                    {APPLICATION_STATUS_LABELS[a.status] ?? a.status}
                  </span>
                </td>
                <td>
                  <div>{a.full_name}</div>
                  <div className="table-secondary">{a.email}</div>
                </td>
                <td>
                  <div>
                    {[a.site_name, a.area_name, a.position_name]
                      .filter(Boolean)
                      .join(' · ') || 'Sin contexto'}
                  </div>
                  <div className="table-secondary">
                    Riesgo: {a.position_risk_level ?? 'sin definir'} · Peligros:{' '}
                    {a.position_risk_count ?? 0} · Perfil:{' '}
                    {a.job_profile_name ?? 'sin perfil'}
                  </div>
                </td>
                <td>
                  {a.next_interview_at ? (
                    <>
                      <div>{formatDateTime(a.next_interview_at)}</div>
                      <div className="table-secondary">
                        {INTERVIEW_PLATFORM_LABELS[
                          a.next_interview_platform ?? ''
                        ] ?? a.next_interview_platform ?? 'Reunión'}
                      </div>
                      {a.next_interview_url && (
                        <a
                          href={a.next_interview_url}
                          target="_blank"
                          rel="noreferrer"
                          className="table-secondary"
                        >
                          Abrir enlace
                        </a>
                      )}
                    </>
                  ) : (
                    <span className="table-secondary">Sin agendar</span>
                  )}
                </td>
                <td className="table-actions">
                  <div className="row-actions">
                    <button className="button button--ghost button--small" onClick={async () => {
                      try { const r = await getResumeUrl(a.id).unwrap(); window.open(r.signed_url, '_blank'); } catch { /* no cv */ }
                    }}>Ver CV</button>
                    {canUpdate && !['selected','rejected','hired'].includes(a.status) && (
                      <>
                        <button className="button button--ghost button--small" onClick={async () => {
                          try {
                            const result = await decide({ applicationId: a.id, decision: 'advance' }).unwrap();
                            if (result.status === 'screening') {
                              openStages(a, 'screening');
                            } else if (result.status === 'interview') {
                              setInterviewApplication(a);
                              setInterviewOpen(true);
                            } else if (result.status === 'tests') {
                              openStages(a, 'tests');
                            } else if (result.status === 'references') {
                              openStages(a, 'references');
                            }
                          } catch (err) {
                            const requiredStage = requiredStageFromError(err);
                            if (requiredStage) openStages(a, requiredStage);
                            setError(queryErrorMessage(err, 'No se pudo avanzar.'));
                          }
                        }}>Avanzar</button>
                        <button className="button button--ghost button--small" onClick={async () => {
                          const reason = await promptAction({
                            title: 'Rechazar postulación',
                            message: 'Indica el motivo del rechazo. Es opcional.',
                            inputLabel: 'Motivo',
                            inputPlaceholder: 'Ej. No cumple el perfil del cargo',
                            confirmLabel: 'Rechazar',
                            tone: 'danger',
                          });
                          if (reason === null) return;
                          try { await decide({ applicationId: a.id, decision: 'reject', reason: reason || null }).unwrap(); } catch (err) { setError(queryErrorMessage(err, 'No se pudo rechazar.')); }
                        }}>Rechazar</button>
                      </>
                    )}
                    {canUpdate && a.status === 'interview' && (
                      <button
                        className="button button--primary button--small"
                        onClick={() => {
                          setInterviewApplication(a);
                          setInterviewOpen(true);
                        }}
                      >
                        Agendar entrevista
                      </button>
                    )}
                    {canUpdate && (
                      <button
                        className="button button--ghost button--small"
                        onClick={() => openStages(a)}
                      >
                        Etapas
                      </button>
                    )}
                    <Link
                      to={`/app/reclutamiento?seccion=entrevistas&application_id=${a.id}`}
                      className="button button--ghost button--small"
                    >
                      Agenda
                    </Link>
                    {a.status === 'selected' && (
                      <>
                        <span className="badge badge--active">
                          Seleccionado
                        </span>
                        {canHire ? (
                          <button
                            type="button"
                            className="button button--primary button--small"
                            onClick={() => openHire(a)}
                          >
                            Contratar
                          </button>
                        ) : (
                          <span className="table-secondary">
                            La contratación la realiza Jurídica con el contrato
                            firmado.
                          </span>
                        )}
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {(apps?.items ?? []).length === 0 && <tr><td colSpan={6} className="table-empty">Sin postulaciones.</td></tr>}
          </tbody>
        </table>
      </div>

      <FullScreenView open={reqOpen} title="Nueva requisición" eyebrow="TH · Solicitud de personal" onClose={() => setReqOpen(false)} wide>
        <form className="form-section" onSubmit={handleCreateReq}>
          <div className="form-grid form-grid--two">
            <label className="field"><span>Sede *</span>
              <select className="input" value={reqForm.site_id} onChange={(e) => setReqForm({ ...reqForm, site_id: e.target.value, area_id: '' })} required>
                <option value="">Selecciona…</option>
                {(sitesData?.items ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
            <label className="field"><span>Área *</span>
              <select className="input" value={reqForm.area_id} onChange={(e) => setReqForm({ ...reqForm, area_id: e.target.value })} required disabled={!reqForm.site_id}>
                <option value="">{reqForm.site_id ? 'Selecciona…' : 'Primero elige la sede'}</option>
                {reqAreas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </label>
            <label className="field"><span>Cargo *</span>
              <select className="input" value={reqForm.position_id} onChange={(e) => setReqForm({ ...reqForm, position_id: e.target.value })} required>
                <option value="">Selecciona…</option>
                {(positionsData?.items ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            <label className="field"><span>Perfil de cargo</span>
              <select className="input" value={reqForm.job_profile_id} onChange={(e) => setReqForm({ ...reqForm, job_profile_id: e.target.value })}>
                <option value="">Sin perfil</option>
                {(profilesData ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            <label className="field"><span>Título de la requisición *</span>
              <input className="input" value={reqForm.title} onChange={(e) => setReqForm({ ...reqForm, title: e.target.value })} required />
            </label>
            <label className="field"><span>Cantidad de personas *</span>
              <input className="input" type="number" min="1" value={reqForm.positions_requested} onChange={(e) => setReqForm({ ...reqForm, positions_requested: e.target.value })} required />
            </label>
            <label className="field"><span>Tipo de necesidad</span>
              <select className="input" value={reqForm.need_type} onChange={(e) => setReqForm({ ...reqForm, need_type: e.target.value })}>
                <option value="vacante">Vacante existente</option>
                <option value="reemplazo">Reemplazo</option>
                <option value="ampliacion">Ampliación de planta</option>
                <option value="cargo_nuevo">Cargo nuevo</option>
              </select>
            </label>
            <label className="field"><span>Fecha estimada de ingreso</span>
              <input className="input" type="date" value={reqForm.requested_date} onChange={(e) => setReqForm({ ...reqForm, requested_date: e.target.value })} />
            </label>
            <label className="field"><span>Salario mínimo (COP)</span>
              <input className="input" type="number" min="0" value={reqForm.salary_min} onChange={(e) => setReqForm({ ...reqForm, salary_min: e.target.value })} />
            </label>
            <label className="field"><span>Salario máximo (COP)</span>
              <input className="input" type="number" min="0" value={reqForm.salary_max} onChange={(e) => setReqForm({ ...reqForm, salary_max: e.target.value })} />
            </label>
            <label className="field field--span-2"><span>Justificación</span>
              <textarea className="input textarea" rows={3} value={reqForm.justification} onChange={(e) => setReqForm({ ...reqForm, justification: e.target.value })} />
            </label>
          </div>
          {reqNeed && (
            <Alert tone="info">
              Planta del área/cargo: <strong>{reqNeed.required_count}</strong> requeridos ·{' '}
              <strong>{reqNeed.current_count}</strong> vinculados ·{' '}
              <strong>{reqNeed.deficit}</strong> déficit.
            </Alert>
          )}
          <div className="form-actions">
            <button type="button" className="button button--ghost" onClick={() => setReqOpen(false)}>Cancelar</button>
            <button type="submit" className="button button--primary">Crear requisición</button>
          </div>
        </form>
      </FullScreenView>

      <FullScreenView open={vacOpen} title="Nueva vacante" onClose={() => setVacOpen(false)}>
        <form className="form-section" onSubmit={handleCreateVac}>
          <label className="field"><span>Título</span>
            <input className="input" value={vacTitle} onChange={(e) => setVacTitle(e.target.value)} required />
          </label>
          <label className="field"><span>Slug</span>
            <input className="input" value={vacSlug} onChange={(e) => setVacSlug(e.target.value)} required />
          </label>
          <div className="form-actions">
            <button type="button" className="button button--ghost" onClick={() => setVacOpen(false)}>Cancelar</button>
            <button type="submit" className="button button--primary">Crear</button>
          </div>
        </form>
      </FullScreenView>

      <HireCandidateDialog
        open={hireOpen}
        application={hireApplication}
        onClose={() => {
          setHireOpen(false);
          setHireApplication(null);
        }}
        onHired={() => {
          setHireOpen(false);
          setHireApplication(null);
        }}
      />

      <InterviewDialog
        open={interviewOpen}
        application={interviewApplication}
        onClose={() => {
          setInterviewOpen(false);
          setInterviewApplication(null);
        }}
        onSaved={() => {
          setInterviewOpen(false);
          setInterviewApplication(null);
        }}
      />

      <SelectionStagesDialog
        open={stagesOpen}
        application={stagesApplication}
        initialType={stagesInitialType}
        onClose={() => {
          setStagesOpen(false);
          setStagesApplication(null);
        }}
      />
    </section>
  );
}
