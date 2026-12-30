import { currentYear } from '../../../lib/year';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../components/Alert';
import { queryErrorMessage } from '../../../lib/api';
import {
  useGetWorkerOccupationalHealthQuery,
  type WorkerSveRecord,
} from '../../api/tenantApi';
import { OpenFileButton } from '../OpenFileButton';
import './WorkerOccupationalHealth.css';

const PROGRAM_LABELS: Record<string, string> = {
  visual: 'SVE Visual',
  cardiovascular: 'SVE Cardiovascular',
  osteomuscular: 'SVE Osteomuscular',
  psicosocial: 'SVE Psicosocial',
  auditivo: 'SVE Auditivo',
  respiratorio: 'SVE Respiratorio',
  biologico: 'SVE Biológico',
  quimico: 'SVE Químico',
  dermatologico: 'SVE Dermatológico',
  radiaciones: 'SVE Radiaciones ionizantes',
};

const EXAM_TYPE_LABELS: Record<string, string> = {
  ingreso: 'Ingreso',
  periodico: 'Periódico',
  retiro: 'Retiro',
  cambio_rol: 'Cambio de rol',
  reincorporacion: 'Reincorporación',
  post_incapacidad: 'Post-incapacidad',
  seguimiento: 'Seguimiento',
  ocupacional: 'Ocupacional',
  otro: 'Otro',
};

const EXAM_STATUS_LABELS: Record<string, string> = {
  pending: 'Pendiente',
  scheduled: 'Programado',
  performed: 'Realizado',
  pending_result: 'Pendiente de resultado',
  finished: 'Finalizado',
  cancelled: 'Cancelado',
};

const CONCEPT_LABELS: Record<string, string> = {
  apto: 'Apto',
  apto_con_restricciones: 'Apto con restricciones',
  no_apto: 'No apto',
  aplazado: 'Aplazado',
  pendiente: 'Pendiente',
};

const RECOMMENDATION_STATUS_LABELS: Record<string, string> = {
  active: 'Activa',
  expired: 'Vencida',
  closed: 'Cerrada',
  cancelled: 'Cancelada',
};

const SVE_STATUS_LABELS: Record<string, string> = {
  planned: 'Por incluir',
  in_progress: 'En seguimiento',
  completed: 'Evaluado',
  verified: 'Cerrado',
  cancelled: 'Retirado',
};

const FREQUENCY_LABELS: Record<string, string> = {
  continua: 'Continua',
  frecuente: 'Frecuente',
  ocasional: 'Ocasional',
  esporadica: 'Esporádica',
};

function formatDate(value: string | null | undefined) {
  if (!value) return 'Sin fecha';
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function sveStatusClass(status: string) {
  if (status === 'verified' || status === 'completed') return 'badge badge--active';
  if (status === 'cancelled') return 'badge badge--inactive';
  return 'badge badge--pending';
}

function programLabel(record: WorkerSveRecord) {
  const label = PROGRAM_LABELS[record.program] ?? record.program;
  return record.record_kind === 'psychosocial_battery'
    ? `${label} · Batería`
    : label;
}

function sveRecordUrl(record: WorkerSveRecord, employeeId: string) {
  const params = new URLSearchParams({
    seccion: 'sve',
    empleado: employeeId,
    seguimiento: record.id,
    year: String(record.sve_year ?? currentYear),
  });
  if (record.program && record.program !== 'visual') {
    params.set('program', record.program);
  }
  return `/app/sst/salud?${params.toString()}`;
}

export function WorkerOccupationalHealth({ employeeId }: { employeeId: string }) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<'year' | 'history' | 'current' | 'upcoming'>(
    'year',
  );
  const [year, setYear] = useState(currentYear);
  const [page, setPage] = useState(1);
  const query = useGetWorkerOccupationalHealthQuery(
    { employeeId, year, view, page, pageSize: 20 },
    { skip: !open, refetchOnMountOrArgChange: true },
  );
  const data = query.currentData;
  const activeRecommendations = (
    data?.views?.current.active ??
    data?.recommendations ??
    []
  ).filter((item) => item.status === 'active');
  const history = data?.views?.history;
  const displayExams =
    view === 'history'
      ? (history?.exams.items ?? data?.exams ?? [])
      : view === 'current'
        ? []
        : view === 'upcoming'
          ? (data?.views?.upcoming.exams ?? [])
          : (data?.exams ?? []);
  const displaySve =
    view === 'history'
      ? (history?.sve.items ?? data?.sve.records ?? [])
      : view === 'current'
        ? []
        : view === 'upcoming'
          ? (data?.views?.upcoming.sve ?? [])
          : (data?.sve.records ?? []);
  const displayExposures =
    view === 'history'
      ? (history?.exposures.items ?? data?.exposure.confirmed ?? [])
      : (data?.exposure.confirmed ?? []);
  const yearOptions = Array.from({ length: 6 }, (_, index) => year - index);

  return (
    <details
      className="card worker-health"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="worker-health__summary">
        SST · Salud ocupacional individual · EMO · SVE · exposición
      </summary>
      {open && (
        <section
          className="worker-health__body"
          aria-label="Resumen ocupacional individual"
        >
          {query.isLoading && (
            <p className="table-secondary" role="status">
              Consultando historia ocupacional del colaborador…
            </p>
          )}
          {query.isError && (
            <Alert tone="error" title="No se pudo cargar la salud ocupacional">
              {queryErrorMessage(
                query.error,
                'Revisa la conexión e inténtalo de nuevo.',
              )}
              <div className="row-actions" style={{ marginTop: 8 }}>
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() => void query.refetch()}
                >
                  Reintentar
                </button>
              </div>
            </Alert>
          )}
          {data && (
            <>
              <div className="worker-health__head">
                <div>
                  <strong>{data.employee.name}</strong>
                  <span className="table-secondary">
                    {' '}
                    · {data.employee.document_number || 'Sin documento'} ·{' '}
                    {data.employee.position_name || 'Sin cargo'} ·{' '}
                    {data.employee.area_name || 'Sin área'} ·{' '}
                    {data.employee.site_name || 'Sin sede'}
                  </span>
                </div>
                <div className="row-actions">
                  <Link
                    className="button button--ghost button--small"
                    to={`/app/sst/salud?seccion=sve&year=${data.year}&empleado=${employeeId}`}
                  >
                    Abrir SVE del colaborador
                  </Link>
                  <Link
                    className="button button--ghost button--small"
                    to="/app/sst/salud?seccion=emo"
                  >
                    Abrir EMO
                  </Link>
                </div>
              </div>

              <div className="worker-health__stats">
                <article className="stat-card">
                  <span className="stat-label">Último EMO</span>
                  <strong className="stat-value worker-health__value">
                    {formatDate(data.summary.latest_exam_date)}
                  </strong>
                  <span className="stat-hint">
                    {data.summary.latest_exam_concept
                      ? (CONCEPT_LABELS[data.summary.latest_exam_concept] ??
                        data.summary.latest_exam_concept)
                      : 'Sin concepto registrado'}
                    {data.summary.latest_exam_status
                      ? ` · ${EXAM_STATUS_LABELS[data.summary.latest_exam_status] ?? data.summary.latest_exam_status}`
                      : ''}
                  </span>
                </article>
                <article className="stat-card">
                  <span className="stat-label">Próximo EMO</span>
                  <strong className="stat-value worker-health__value">
                    {formatDate(data.summary.next_exam_date)}
                  </strong>
                  <span className="stat-hint">
                    {data.summary.pending_exams} programado(s) ·{' '}
                    {data.summary.performed_exams} realizado(s) de{' '}
                    {data.summary.total_exams}
                  </span>
                </article>
                <article className="stat-card">
                  <span className="stat-label">Restricciones y recomendaciones</span>
                  <strong className="stat-value">
                    {data.summary.active_restrictions}
                    <small> / {data.summary.active_recommendations}</small>
                  </strong>
                  <span className="stat-hint">
                    Restricciones activas / recomendaciones activas
                  </span>
                </article>
                <article className="stat-card">
                  <span className="stat-label">Programas SVE activos</span>
                  <strong className="stat-value">{data.summary.sve_active}</strong>
                  <span className="stat-hint">
                    {data.summary.sve_programs.length
                      ? data.summary.sve_programs
                          .map((key) => PROGRAM_LABELS[key] ?? key)
                          .join(' · ')
                      : 'Sin programa SVE activo'}
                    {data.summary.sve_due > 0
                      ? ` · ${data.summary.sve_due} vencido(s)`
                      : ''}
                  </span>
                </article>
                <article className="stat-card">
                  <span className="stat-label">Exposición confirmada</span>
                  <strong className="stat-value">
                    {data.summary.confirmed_exposures}
                  </strong>
                  <span className="stat-hint">
                    Tareas con exposición confirmada en el perfil
                  </span>
                </article>
              </div>

              {data.summary.gaps.length > 0 && (
                <Alert tone="warning" title="Brechas de seguimiento individual">
                  <ul className="worker-health__gaps">
                    {data.summary.gaps.map((gap) => (
                      <li key={gap}>{gap}</li>
                    ))}
                  </ul>
                </Alert>
              )}

              <nav
                className="worker-health__views"
                aria-label="Vistas de salud ocupacional"
              >
                {(
                  [
                    ['year', 'Vigencia'],
                    ['history', 'Historial'],
                    ['current', 'Estado actual'],
                    ['upcoming', 'Próximos vencimientos'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={`button button--small ${
                      view === key ? 'button--primary' : 'button--ghost'
                    }`}
                    aria-pressed={view === key}
                    onClick={() => {
                      setView(key);
                      setPage(1);
                    }}
                  >
                    {label}
                  </button>
                ))}
                <label className="field">
                  <span>Vigencia</span>
                  <select
                    className="input"
                    value={year}
                    onChange={(event) => {
                      setYear(Number(event.target.value));
                      setPage(1);
                    }}
                  >
                    {yearOptions.map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </label>
              </nav>

              {view === 'history' && history && (
                <div className="row-actions">
                  <button
                    type="button"
                    className="button button--ghost button--small"
                    disabled={page <= 1}
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                  >
                    Anterior
                  </button>
                  <span className="table-secondary">
                    Página {page} · {history.exams.total} EMO ·{' '}
                    {history.sve.total} SVE · {history.exposures.total}{' '}
                    exposiciones
                  </span>
                  <button
                    type="button"
                    className="button button--ghost button--small"
                    disabled={
                      !history.exams.has_more &&
                      !history.sve.has_more &&
                      !history.exposures.has_more
                    }
                    onClick={() => setPage((current) => current + 1)}
                  >
                    Siguiente
                  </button>
                </div>
              )}

              {view !== 'current' && (
              <section aria-label="EMO del colaborador">
                <h3>Exámenes médicos ocupacionales</h3>
                {displayExams.length === 0 ? (
                  <p className="table-secondary">
                    Sin exámenes médicos ocupacionales registrados.
                  </p>
                ) : (
                  <div className="table-wrap" tabIndex={0}>
                    <table className="data-table worker-health__table">
                      <thead>
                        <tr>
                          <th>Fecha</th>
                          <th>Tipo / estado</th>
                          <th>Concepto y hallazgo</th>
                          <th>Próximo examen</th>
                          <th>Documentos</th>
                        </tr>
                      </thead>
                      <tbody>
                        {displayExams.map((exam) => (
                          <tr key={exam.id}>
                            <td>
                              {formatDate(
                                exam.performed_date ?? exam.scheduled_date,
                              )}
                              {exam.provider_name && (
                                <div className="table-secondary">
                                  {exam.provider_name}
                                </div>
                              )}
                            </td>
                            <td>
                              {EXAM_TYPE_LABELS[exam.exam_type] ??
                                exam.exam_type}
                              <div className="table-secondary">
                                {EXAM_STATUS_LABELS[exam.status] ??
                                  exam.status}
                              </div>
                            </td>
                            <td>
                              {exam.concept ? (
                                <strong>
                                  {CONCEPT_LABELS[exam.concept] ??
                                    exam.concept}
                                </strong>
                              ) : (
                                <span className="table-secondary">
                                  Sin concepto
                                </span>
                              )}
                              {exam.result_summary && (
                                <div className="table-secondary">
                                  {exam.result_summary}
                                </div>
                              )}
                              {exam.paraclinicals.length > 0 && (
                                <ul className="worker-health__paraclinicals">
                                  {exam.paraclinicals.map((item) => (
                                    <li key={item.name}>
                                      {item.name}:{' '}
                                      {item.result ?? 'Sin resultado'}
                                      {item.abnormal && (
                                        <span className="badge badge--blocked">
                                          Alterado
                                        </span>
                                      )}
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </td>
                            <td>{formatDate(exam.next_exam_date)}</td>
                            <td>
                              <div className="row-actions">
                                {exam.document_path && (
                                  <OpenFileButton
                                    bucket="employee-documents"
                                    path={exam.document_path}
                                    label="Ver EMO"
                                  />
                                )}
                                {exam.recommendations_document_path && (
                                  <OpenFileButton
                                    bucket="employee-documents"
                                    path={exam.recommendations_document_path}
                                    label="Ver recomendaciones"
                                  />
                                )}
                                {!exam.document_path &&
                                  !exam.recommendations_document_path && (
                                    <span className="table-secondary">
                                      Sin PDF
                                    </span>
                                  )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
              )}

              <section aria-label="Recomendaciones y restricciones del colaborador">
                <h3>Restricciones y recomendaciones vigentes</h3>
                {activeRecommendations.length === 0 ? (
                  <p className="table-secondary">
                    Sin restricciones ni recomendaciones activas.
                  </p>
                ) : (
                  <ul className="worker-health__list">
                    {activeRecommendations.map((item) => (
                      <li key={item.id}>
                        <span
                          className={
                            item.kind === 'restriction'
                              ? 'badge badge--blocked'
                              : 'badge badge--pending'
                          }
                        >
                          {item.kind === 'restriction'
                            ? 'Restricción'
                            : 'Recomendación'}
                        </span>{' '}
                        <strong>{item.description}</strong>
                        <span className="table-secondary">
                          {' '}
                          · {formatDate(item.start_date)} —{' '}
                          {item.is_permanent
                            ? 'Permanente'
                            : formatDate(item.end_date)}
                          {item.max_risk_level
                            ? ` · Riesgo máximo ${item.max_risk_level}`
                            : ''}
                          {item.notes ? ` · ${item.notes}` : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                {data.recommendations.some(
                  (item) => item.status !== 'active',
                ) && (
                  <details>
                    <summary>
                      Historial de recomendaciones (
                      {
                        data.recommendations.filter(
                          (item) => item.status !== 'active',
                        ).length
                      }
                      )
                    </summary>
                    <ul className="worker-health__list">
                      {data.recommendations
                        .filter((item) => item.status !== 'active')
                        .map((item) => (
                          <li key={item.id}>
                            <span className="badge badge--inactive">
                              {RECOMMENDATION_STATUS_LABELS[item.status] ??
                                item.status}
                            </span>{' '}
                            {item.description}{' '}
                            <span className="table-secondary">
                              · {formatDate(item.start_date)} —{' '}
                              {item.is_permanent
                                ? 'Permanente'
                                : formatDate(item.end_date)}
                            </span>
                          </li>
                        ))}
                    </ul>
                  </details>
                )}
              </section>

              {view !== 'current' && (
              <section aria-label="Programas de vigilancia epidemiológica del colaborador">
                <h3>Programas SVE y seguimiento</h3>
                {displaySve.length === 0 ? (
                  <p className="table-secondary">
                    Sin registros en programas de vigilancia epidemiológica.{' '}
                    <Link
                      to={`/app/sst/salud?seccion=sve&year=${data.year}&empleado=${employeeId}`}
                    >
                      Revisar candidatos en SVE
                    </Link>
                  </p>
                ) : (
                  <ul className="worker-health__sve-list">
                    {displaySve.map((record) => {
                      const due =
                        record.due_date ??
                        record.next_evaluation_date ??
                        record.next_application_date;
                      const overdue =
                        ['planned', 'in_progress'].includes(record.status) &&
                        Boolean(due) &&
                        due! < data.today;
                      return (
                        <li key={record.id}>
                          <div className="worker-health__sve-head">
                            <strong>{programLabel(record)}</strong>
                            <span className={sveStatusClass(record.status)}>
                              {SVE_STATUS_LABELS[record.status] ??
                                record.status}
                            </span>
                            {record.sve_year && (
                              <span className="badge badge--none">
                                {record.sve_year}
                              </span>
                            )}
                            {overdue && (
                              <span className="badge badge--blocked">
                                Seguimiento vencido
                              </span>
                            )}
                            <Link
                              className="worker-health__sve-link"
                              to={sveRecordUrl(record, employeeId)}
                            >
                              Ver en SVE
                            </Link>
                          </div>
                          {record.inclusion_criteria && (
                            <p className="table-secondary">
                              Criterio: {record.inclusion_criteria}
                            </p>
                          )}
                          <p className="table-secondary">
                            Última evaluación:{' '}
                            {formatDate(
                              record.last_evaluation_date ??
                                record.application_date,
                            )}{' '}
                            · Próxima:{' '}
                            {formatDate(
                              due ?? record.next_application_date,
                            )}
                          </p>
                          {record.findings && (
                            <p>Hallazgos: {record.findings}</p>
                          )}
                          {record.restrictions && (
                            <p>Restricciones: {record.restrictions}</p>
                          )}
                          {record.risk_level && (
                            <p className="table-secondary">
                              Nivel de riesgo: {record.risk_level}
                              {record.coverage
                                ? ` · Cobertura ${record.coverage}`
                                : ''}
                            </p>
                          )}
                          {record.evidence_path && (
                            <OpenFileButton
                              bucket="sst-evidence"
                              path={record.evidence_path}
                              label="Ver evidencia SVE"
                            />
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
              )}

              {view !== 'current' && view !== 'upcoming' && (
              <section aria-label="Exposición confirmada del colaborador">
                <h3>Exposición confirmada</h3>
                {displayExposures.length === 0 ? (
                  <p className="table-secondary">
                    Sin tareas con exposición confirmada en el perfil de
                    exposición.
                  </p>
                ) : (
                  <ul className="worker-health__list">
                    {displayExposures.map((item) => (
                      <li key={item.assessment_id}>
                        <strong>{item.hazard}</strong> · {item.task}
                        <span className="table-secondary">
                          {' '}
                          · {item.factor}
                          {item.frequency
                            ? ` · ${FREQUENCY_LABELS[item.frequency] ?? item.frequency}`
                            : ''}
                          {item.minutes ? ` ${item.minutes} min/día` : ''}
                          {item.exposure_route
                            ? ` · Vía ${item.exposure_route}`
                            : ''}
                          {item.risk_score != null
                            ? ` · NR ${item.risk_score}`
                            : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              )}
            </>
          )}
        </section>
      )}
    </details>
  );
}
