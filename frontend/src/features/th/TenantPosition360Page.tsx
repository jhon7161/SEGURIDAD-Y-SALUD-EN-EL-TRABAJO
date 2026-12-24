import { Link, useParams } from 'react-router-dom';
import { Alert } from '../../components/Alert';
import { OpenFileButton } from '../tenant/OpenFileButton';
import { useGetPosition360Query } from '../api/tenantApi';

const EMPLOYMENT_LABELS: Record<string, string> = {
  active: 'Activo',
  on_leave: 'Incapacidad / licencia',
  suspended: 'Suspendido',
  terminated: 'Retirado',
  inactive: 'Inactivo',
};

const CONTROL_TYPE_LABELS: Record<string, string> = {
  eliminacion: 'Eliminación',
  sustitucion: 'Sustitución',
  ingenieria: 'Ingeniería',
  administrativo: 'Administrativo',
  epp: 'EPP',
};

const CONTROL_STATUS_LABELS: Record<string, string> = {
  pendiente: 'Pendiente',
  en_ejecucion: 'En ejecución',
  verificado: 'Verificado',
  cerrado: 'Cerrado',
};

export function TenantPosition360Page({
  positionId,
}: {
  positionId?: string;
} = {}) {
  const { id: routeId = '' } = useParams();
  const id = positionId ?? routeId;
  const { data, isLoading, isError } = useGetPosition360Query(id, {
    skip: !id,
  });

  if (isLoading) {
    return (
      <section className="panel panel--module">
        <div className="table-loading">
          <span className="spinner" aria-hidden="true" /> Cargando ficha del
          cargo…
        </div>
      </section>
    );
  }

  if (isError || !data) {
    return (
      <section className="panel panel--module">
        <div style={{ padding: 16 }}>
          <Alert tone="error">
            No se pudo cargar la ficha integral del cargo. Verifica que exista y
            que tengas acceso a la empresa.
          </Alert>
          <Link
            to="/app/estructura?seccion=estructura"
            className="button button--ghost button--small"
          >
            Volver a cargos y planta
          </Link>
        </div>
      </section>
    );
  }

  const { position, summary } = data;

  return (
    <section className="panel panel--module">
      <div className="panel-header">
        <div>
          <span className="module-chip">Talento humano · Cargo 360</span>
          <h2>{position.name}</h2>
          <p>
            {position.code ? `Código ${position.code} · ` : ''}
            Riesgo {position.risk_level ?? 'sin definir'} · Perfil:{' '}
            {position.job_profile_name ?? 'sin perfil de cargo'}
          </p>
        </div>
        <div className="row-actions">
          <Link
            to="/app/estructura?seccion=estructura"
            className="button button--ghost button--small"
          >
            Volver a cargos
          </Link>
          <Link
            to="/app/sst/riesgos"
            className="button button--ghost button--small"
          >
            Abrir GTC 45
          </Link>
          <Link
            to="/app/sst/operacion/epp"
            className="button button--ghost button--small"
          >
            Abrir EPP
          </Link>
          <Link
            to="/app/sst/salud?seccion=profesiograma"
            className="button button--ghost button--small"
          >
            Abrir profesiograma
          </Link>
        </div>
      </div>

      <div className="stats-grid" style={{ padding: '0 16px 16px' }}>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Colaboradores</span>
          <strong className="stat-value">{summary.employees}</strong>
          <span className="stat-hint">
            {summary.sites} sede(s) · {summary.areas} área(s)
          </span>
        </article>
        <article className="stat-card stat-card--accent">
          <span className="stat-label">Peligros valorados</span>
          <strong className="stat-value">{summary.risks}</strong>
          <span className="stat-hint">
            {summary.high_risks} de riesgo importante o intolerable
          </span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Controles</span>
          <strong className="stat-value">
            {summary.implemented_controls}/{summary.controls}
          </strong>
          <span className="stat-hint">En ejecución, verificados o cerrados</span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">EPP requerido</span>
          <strong className="stat-value">{summary.epp_items}</strong>
          <span className="stat-hint">Elementos en la matriz del cargo</span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">EMO vigente</span>
          <strong className="stat-value">
            {summary.emo_current}/{summary.emo_total}
          </strong>
          <span className="stat-hint">Colaboradores con concepto apto</span>
        </article>
      </div>

      <div className="form-section">
        <div className="form-section-heading">
          <h3>Colaboradores en el cargo</h3>
          <p>Personas activas o con novedades, su sede, área y estado de EMO.</p>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Colaborador</th>
                <th>Sede / área</th>
                <th>Estado</th>
                <th>EMO</th>
                <th>Requisitos pendientes</th>
              </tr>
            </thead>
            <tbody>
              {data.employees.map((employee) => (
                <tr key={employee.id}>
                  <td>
                    <div className="table-primary">{employee.employee_name}</div>
                    <div className="table-secondary">
                      {employee.document_number}
                    </div>
                  </td>
                  <td>
                    <div>{employee.site_name}</div>
                    <div className="table-secondary">
                      {employee.area_name ?? 'Sin área'}
                    </div>
                  </td>
                  <td>
                    {EMPLOYMENT_LABELS[employee.employment_status] ??
                      employee.employment_status}
                  </td>
                  <td>
                    <span
                      className={
                        employee.emo_current
                          ? 'badge badge--self-compliant'
                          : 'badge badge--self-pending'
                      }
                    >
                      {employee.emo_current ? 'Vigente' : 'Pendiente'}
                    </span>
                  </td>
                  <td>{employee.pending_requirements}</td>
                </tr>
              ))}
              {data.employees.length === 0 && (
                <tr>
                  <td colSpan={5} className="table-empty">
                    No hay colaboradores asociados a este cargo.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="form-section">
        <div className="form-section-heading">
          <h3>Perfil de cargo y requisitos documentales</h3>
          <p>
            Perfil asociado, descripción y documentos que debe cumplir el
            trabajador.
          </p>
        </div>
        {data.job_profile ? (
          <>
            <div className="row-actions" style={{ marginBottom: 10 }}>
              <strong>{data.job_profile.name ?? 'Perfil sin nombre'}</strong>
              {data.job_profile.pdf_path && (
                <OpenFileButton
                  bucket="job-profiles"
                  path={data.job_profile.pdf_path}
                  label="Abrir PDF del perfil"
                />
              )}
            </div>
            <p className="table-secondary">
              {data.job_profile.description ?? 'Sin descripción adicional.'}
            </p>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Requisito</th>
                    <th>Tipo</th>
                    <th>Obligatorio</th>
                  </tr>
                </thead>
                <tbody>
                  {data.job_profile.requirements.map((requirement) => (
                    <tr key={requirement.id}>
                      <td>
                        <div className="table-primary">{requirement.name}</div>
                        <div className="table-secondary">
                          {requirement.description ?? 'Sin descripción'}
                        </div>
                      </td>
                      <td>{requirement.kind}</td>
                      <td>{requirement.is_required ? 'Sí' : 'No'}</td>
                    </tr>
                  ))}
                  {data.job_profile.requirements.length === 0 && (
                    <tr>
                      <td colSpan={3} className="table-empty">
                        El perfil no tiene requisitos documentales.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <p className="table-secondary">
            Este cargo no tiene perfil de cargo asociado.
          </p>
        )}
      </div>

      <div className="form-section">
        <div className="form-section-heading">
          <h3>Peligros, riesgos y controles</h3>
          <p>
            Valoración GTC 45 del cargo y jerarquía de controles implementados.
          </p>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Peligro</th>
                <th>Factor</th>
                <th>Riesgo</th>
                <th>Tarea / proceso</th>
                <th>Controles</th>
              </tr>
            </thead>
            <tbody>
              {data.risks.map((risk) => (
                <tr key={risk.id}>
                  <td>
                    <div className="table-primary">{risk.hazard_name}</div>
                    <div className="table-secondary">{risk.hazard_code}</div>
                  </td>
                  <td>{risk.factor}</td>
                  <td>
                    <strong>{risk.risk_level}</strong>
                    <div className="table-secondary">
                      Puntaje {risk.risk_score}
                    </div>
                  </td>
                  <td>
                    <div>{risk.task}</div>
                    <div className="table-secondary">
                      {risk.process ?? 'Sin proceso'} ·{' '}
                      {risk.area_name ?? 'Sin área'}
                    </div>
                  </td>
                  <td>
                    {risk.implemented_controls}/{risk.controls_count}{' '}
                    implementados
                  </td>
                </tr>
              ))}
              {data.risks.length === 0 && (
                <tr>
                  <td colSpan={5} className="table-empty">
                    No hay peligros valorados para este cargo.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="table-wrap" style={{ marginTop: 12 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Control</th>
                <th>Tipo / jerarquía</th>
                <th>Responsable</th>
                <th>Vence</th>
                <th>Estado</th>
                <th>Evidencia</th>
              </tr>
            </thead>
            <tbody>
              {data.controls.map((control) => (
                <tr key={control.id}>
                  <td>
                    <div className="table-primary">{control.description}</div>
                    <div className="table-secondary">{control.hazard_name}</div>
                  </td>
                  <td>
                    {CONTROL_TYPE_LABELS[control.control_type] ??
                      control.control_type}{' '}
                    · {control.hierarchy_order}
                  </td>
                  <td>{control.responsible ?? 'Sin asignar'}</td>
                  <td>{control.due_date ?? 'Sin fecha'}</td>
                  <td>
                    {CONTROL_STATUS_LABELS[control.status] ?? control.status}
                  </td>
                  <td>
                    {control.evidence_path ? (
                      <OpenFileButton
                        bucket="sst-evidence"
                        path={control.evidence_path}
                        label="Abrir"
                      />
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))}
              {data.controls.length === 0 && (
                <tr>
                  <td colSpan={6} className="table-empty">
                    No hay controles registrados para los peligros del cargo.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="form-section">
        <div className="form-section-heading">
          <h3>EPP requerido</h3>
          <p>Elementos definidos en la matriz de EPP para este cargo.</p>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>EPP</th>
                <th>Categoría</th>
                <th>Cantidad</th>
                <th>Reposición</th>
                <th>Serial / inspección</th>
              </tr>
            </thead>
            <tbody>
              {data.epp.map((item) => (
                <tr key={item.id}>
                  <td>
                    <div className="table-primary">{item.name}</div>
                    <div className="table-secondary">{item.code}</div>
                  </td>
                  <td>{item.category}</td>
                  <td>{item.quantity}</td>
                  <td>
                    {item.replacement_frequency_days
                      ? `${item.replacement_frequency_days} días`
                      : 'No definida'}
                  </td>
                  <td>
                    {item.requires_serial ? 'Serial' : 'Sin serial'} ·{' '}
                    {item.requires_inspection ? 'Inspección' : 'Sin inspección'}
                  </td>
                </tr>
              ))}
              {data.epp.length === 0 && (
                <tr>
                  <td colSpan={5} className="table-empty">
                    El cargo no tiene matriz de EPP configurada.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="form-section">
        <div className="form-section-heading">
          <h3>Profesiograma y EMO</h3>
          <p>
            Exámenes y paraclínicos definidos para el cargo, con su
            periodicidad.
          </p>
        </div>
        {data.profesiogram ? (
          <>
            <p className="table-secondary">
              Versión {data.profesiogram.version} · Vigente desde{' '}
              {data.profesiogram.effective_from}
              {data.profesiogram.effective_to
                ? ` hasta ${data.profesiogram.effective_to}`
                : ''}
            </p>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Examen</th>
                    <th>Frecuencia</th>
                    <th>Paraclínicos</th>
                  </tr>
                </thead>
                <tbody>
                  {data.profesiogram.exams.map((exam) => (
                    <tr key={exam.id}>
                      <td>{exam.exam_type}</td>
                      <td>
                        {exam.frequency_months
                          ? `${exam.frequency_months} meses`
                          : 'No definida'}
                      </td>
                      <td>
                        {exam.paraclinicals.length === 0
                          ? 'Sin paraclínicos'
                          : exam.paraclinicals
                              .map((item) => item.name)
                              .join(', ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <p className="table-secondary">
            El cargo no tiene profesiograma vigente.
          </p>
        )}
      </div>

      <div className="form-section">
        <div className="form-section-heading">
          <h3>Estándares relacionados</h3>
          <p>
            Estándares que se soportan con la información de este cargo,
            peligros, controles, EMO y EPP.
          </p>
        </div>
        <div className="standards-picker" style={{ maxHeight: 'none' }}>
          {data.standards.map((standard) => (
            <div key={standard.code} className="standards-picker-item">
              <span>
                <strong>{standard.code}</strong> · {standard.title}
              </span>
              {standard.action_path && (
                <Link
                  to={standard.action_path}
                  className="button button--ghost button--small"
                  style={{ marginLeft: 'auto' }}
                >
                  {standard.action_label ?? 'Abrir'}
                </Link>
              )}
            </div>
          ))}
          {data.standards.length === 0 && (
            <span className="table-secondary">
              No hay estándares parametrizados.
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
