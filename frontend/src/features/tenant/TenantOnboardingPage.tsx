import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Alert } from '../../components/Alert';
import { OpenFileButton } from './OpenFileButton';
import {
  useGetAreasQuery,
  useGetEmployeeOnboardingQuery,
  useGetOnboardingQuery,
  useGetTenantSitesQuery,
  type OnboardingCheckStatus,
  type OnboardingEmployeeStatus,
} from '../api/tenantApi';

const EMPLOYEE_STATUS_LABELS: Record<OnboardingEmployeeStatus, string> = {
  complete: 'Listo',
  in_progress: 'En proceso',
  pending: 'Pendiente',
};

const EMPLOYEE_STATUS_CLASSES: Record<OnboardingEmployeeStatus, string> = {
  complete: 'badge badge--self-compliant',
  in_progress: 'badge badge--self-partial',
  pending: 'badge badge--self-pending',
};

const CHECK_STATUS_LABELS: Record<OnboardingCheckStatus, string> = {
  complete: 'Completo',
  pending: 'Pendiente',
  warning: 'Requiere atención',
  not_applicable: 'No aplica',
};

const CHECK_STATUS_CLASSES: Record<OnboardingCheckStatus, string> = {
  complete: 'badge badge--self-compliant',
  pending: 'badge badge--self-pending',
  warning: 'badge badge--self-partial',
  not_applicable: 'badge badge--self-na',
};

const CONTRACT_TYPE_LABELS: Record<string, string> = {
  indefinido: 'Indefinido',
  fijo: 'Término fijo',
  obra_labor: 'Obra o labor',
  aprendizaje: 'Aprendizaje',
  prestacion_servicios: 'Prestación de servicios',
  practicante: 'Practicante',
};

const AFFILIATION_LABELS: Record<string, string> = {
  eps: 'EPS',
  arl: 'ARL',
  pension: 'Pensión',
  compensation_fund: 'Caja de compensación',
};

const EPP_STATUS_LABELS: Record<string, string> = {
  borrador: 'Borrador',
  completada: 'Completada',
  anulada: 'Anulada',
};

const STABILITY_STATUS_LABELS: Record<string, string> = {
  reported: 'Reportado',
  under_review: 'En revisión',
  protected: 'Protegido',
  closed: 'Cerrado',
  rejected: 'Rechazado',
};

const EXAM_CONCEPT_LABELS: Record<string, string> = {
  apto: 'Apto',
  apto_con_restricciones: 'Apto con restricciones',
  no_apto: 'No apto',
  aplazado: 'Aplazado',
};

const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  contract: 'Contrato',
  commitment: 'Acta de compromiso',
  occupational_exam: 'Examen ocupacional',
  course: 'Curso',
  vaccine: 'Vacuna',
  other: 'Otro',
  arl: 'ARL',
  eps: 'EPS',
  pension: 'Pensión',
  compensation_fund: 'Caja de compensación',
  induction: 'Inducción',
  certificate: 'Certificado',
  diploma: 'Diploma',
  acta_compromiso: 'Acta de compromiso',
  recommendation: 'Recomendación',
  restriction: 'Restricción',
};

function formatDate(value: string | null | undefined) {
  if (!value) return '—';
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function ProgressBar({ pct }: { pct: number }) {
  return (
    <div className="progress-track" style={{ minWidth: 120 }}>
      <span
        className="progress-fill"
        style={{
          width: `${Math.max(0, Math.min(100, pct))}%`,
          background:
            pct === 100
              ? 'linear-gradient(90deg, #34d399, #10b981)'
              : undefined,
        }}
      />
    </div>
  );
}

export function TenantOnboardingPage() {
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [siteFilter, setSiteFilter] = useState('');
  const [areaFilter, setAreaFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    OnboardingEmployeeStatus | ''
  >('');
  const [selectedId, setSelectedId] = useState<string | null>(
    searchParams.get('employee'),
  );

  const { data, isLoading, isError } = useGetOnboardingQuery({
    search: search.trim() || undefined,
    site_id: siteFilter || undefined,
    area_id: areaFilter || undefined,
    status: statusFilter || undefined,
  });
  const { data: sitesData } = useGetTenantSitesQuery();
  const { data: areasData } = useGetAreasQuery();
  const { data: detail, isLoading: detailLoading } =
    useGetEmployeeOnboardingQuery(selectedId ?? '', { skip: !selectedId });

  const items = data?.items ?? [];
  const summary = data?.summary;
  const sites = sitesData?.items ?? [];
  const areas = areasData?.items ?? [];

  return (
    <section className="panel panel--module">
      <div className="panel-header">
        <div>
          <span className="module-chip">Talento humano · Vinculación</span>
          <h2>Vinculación del colaborador</h2>
          <p>
            Controla contrato, afiliaciones, documentos, perfil sociodemográfico,
            tallas, EMO, EPP, estabilidad laboral y comités en una sola etapa.
            Haz clic en un colaborador para gestionar sus pendientes.
          </p>
        </div>
        <div className="row-actions">
          <Link to="/app/colaboradores" className="button button--ghost button--small">
            Colaboradores
          </Link>
          <Link to="/app/reclutamiento" className="button button--ghost button--small">
            Reclutamiento
          </Link>
          <Link to="/app/sst/cumplimiento/estandares" className="button button--ghost button--small">
            Estándares SST
          </Link>
        </div>
      </div>

      {isError && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error">
            No se pudo cargar la vinculación. Verifica tus permisos de
            colaboradores.
          </Alert>
        </div>
      )}

      <div className="stats-grid" style={{ padding: '0 16px 16px' }}>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Colaboradores activos</span>
          <strong className="stat-value">{summary?.employees ?? 0}</strong>
          <span className="stat-hint">En proceso de vinculación</span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Listos</span>
          <strong className="stat-value">{summary?.complete ?? 0}</strong>
          <span className="stat-hint">Checklist completo</span>
        </article>
        <article className="stat-card stat-card--accent">
          <span className="stat-label">En proceso</span>
          <strong className="stat-value">{summary?.in_progress ?? 0}</strong>
          <span className="stat-hint">Con avance parcial</span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Pendientes</span>
          <strong className="stat-value">{summary?.pending ?? 0}</strong>
          <span className="stat-hint">Sin checks completados</span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Avance promedio</span>
          <strong className="stat-value">{summary?.average_pct ?? 0}%</strong>
          <span className="stat-hint">Sobre checks obligatorios</span>
        </article>
      </div>

      <div className="form-section">
        <div className="form-grid form-grid--three">
          <label className="field">
            <span>Buscar</span>
            <input
              className="input"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Nombre o documento"
            />
          </label>
          <label className="field">
            <span>Sede</span>
            <select
              className="input"
              value={siteFilter}
              onChange={(event) => setSiteFilter(event.target.value)}
            >
              <option value="">Todas las sedes</option>
              {sites.map((site) => (
                <option key={site.id} value={site.id}>
                  {site.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Área</span>
            <select
              className="input"
              value={areaFilter}
              onChange={(event) => setAreaFilter(event.target.value)}
            >
              <option value="">Todas las áreas</option>
              {areas.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Estado</span>
            <select
              className="input"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(
                  event.target.value as OnboardingEmployeeStatus | '',
                )
              }
            >
              <option value="">Todos</option>
              <option value="pending">Pendientes</option>
              <option value="in_progress">En proceso</option>
              <option value="complete">Listos</option>
            </select>
          </label>
        </div>
      </div>

      <div className="form-section">
        <div className="form-section-heading">
          <h3>Colaboradores en vinculación</h3>
          <p>
            Selecciona una fila para ver el detalle, los soportes y el enlace
            directo al módulo donde se resuelve cada pendiente.
          </p>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Colaborador</th>
                <th>Cargo / sede</th>
                <th>Ingreso</th>
                <th>Avance</th>
                <th>Pendientes</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr>
                  <td colSpan={5} className="table-empty">
                    Cargando vinculación…
                  </td>
                </tr>
              )}
              {!isLoading && items.length === 0 && (
                <tr>
                  <td colSpan={5} className="table-empty">
                    No hay colaboradores activos para los filtros seleccionados.
                  </td>
                </tr>
              )}
              {items.map((item) => (
                <tr
                  key={item.employee.id}
                  onClick={() => setSelectedId(item.employee.id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      setSelectedId(item.employee.id);
                    }
                  }}
                  tabIndex={0}
                  title="Ver detalle de vinculación"
                  style={{
                    cursor: 'pointer',
                    background:
                      selectedId === item.employee.id
                        ? 'rgba(201, 162, 39, 0.08)'
                        : undefined,
                  }}
                >
                  <td>
                    <div className="table-primary">
                      {item.employee.employee_name}
                    </div>
                    <div className="table-secondary">
                      {item.employee.document_number}
                    </div>
                  </td>
                  <td>
                    <div>{item.employee.position_name ?? 'Sin cargo'}</div>
                    <div className="table-secondary">
                      {item.employee.site_name}
                      {item.employee.area_name
                        ? ` · ${item.employee.area_name}`
                        : ''}
                    </div>
                  </td>
                  <td>{formatDate(item.employee.hire_date)}</td>
                  <td>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <ProgressBar pct={item.summary.pct} />
                      <strong>{item.summary.pct}%</strong>
                    </div>
                    <div className="table-secondary">
                      {item.summary.completed}/{item.summary.required_total}{' '}
                      checks
                    </div>
                  </td>
                  <td>
                    <span
                      className={EMPLOYEE_STATUS_CLASSES[item.summary.status]}
                    >
                      {EMPLOYEE_STATUS_LABELS[item.summary.status]}
                    </span>
                    {item.summary.missing.length > 0 && (
                      <div
                        className="table-secondary"
                        style={{ marginTop: 4 }}
                      >
                        {item.summary.missing.slice(0, 2).join(' · ')}
                        {item.summary.missing.length > 2
                          ? ` +${item.summary.missing.length - 2}`
                          : ''}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {selectedId && (
        <div className="form-section" id="onboarding-detalle">
          <div className="form-section-heading">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <div>
                <h3>Checklist de vinculación</h3>
                <p>
                  {detail
                    ? `${detail.employee.employee_name} · ${
                        detail.employee.position_name ?? 'Sin cargo'
                      }`
                    : 'Cargando detalle…'}
                </p>
              </div>
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={() => setSelectedId(null)}
              >
                Cerrar detalle
              </button>
            </div>
          </div>

          {detailLoading && (
            <p className="table-secondary">Cargando detalle y soportes…</p>
          )}

          {detail && (
            <>
              <div className="profile-progress" style={{ marginBottom: 14 }}>
                <div className="profile-progress-top">
                  <span>Avance de vinculación</span>
                  <strong>{detail.summary.pct}%</strong>
                </div>
                <ProgressBar pct={detail.summary.pct} />
                <p>
                  {detail.summary.completed} de{' '}
                  {detail.summary.required_total} checks obligatorios ·{' '}
                  {detail.summary.pending} pendientes y{' '}
                  {detail.summary.warnings} por atender.
                </p>
              </div>

              <div className="requirement-list">
                {detail.checks.map((check) => (
                  <div className="requirement-row" key={check.key}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="requirement-title">
                        <span className={CHECK_STATUS_CLASSES[check.status]}>
                          {CHECK_STATUS_LABELS[check.status]}
                        </span>
                        <strong>{check.label}</strong>
                        {!check.required && (
                          <span className="chip">Informativo</span>
                        )}
                      </div>
                      <p className="table-secondary">{check.description}</p>
                      <p style={{ marginTop: 4 }}>{check.detail}</p>
                    </div>
                    <Link
                      to={check.action_path}
                      className="button button--ghost button--small"
                    >
                      {check.action_label}
                    </Link>
                  </div>
                ))}
              </div>

              <div className="form-section-heading" style={{ marginTop: 22 }}>
                <h3>Soportes y registros vinculados</h3>
                <p>
                  Documentos, afiliaciones, EMO, entregas de EPP, estabilidad y
                  comités que alimentan el checklist.
                </p>
              </div>

              <div className="form-grid form-grid--three">
                <div>
                  <h4>Contrato</h4>
                  {detail.related.contracts.length === 0 && (
                    <p className="table-secondary">Sin contratos registrados.</p>
                  )}
                  {detail.related.contracts.map((contract) => (
                    <div key={contract.id} style={{ marginBottom: 8 }}>
                      <div className="table-primary">
                        {contract.contract_number ?? 'Contrato'} ·{' '}
                        {CONTRACT_TYPE_LABELS[contract.contract_type] ??
                          contract.contract_type}
                      </div>
                      <div className="table-secondary">
                        {formatDate(contract.start_date)}
                        {contract.end_date
                          ? ` a ${formatDate(contract.end_date)}`
                          : ''}{' '}
                        · {contract.status}
                      </div>
                      {contract.document_path && (
                        <OpenFileButton
                          bucket="employee-documents"
                          path={contract.document_path}
                          label="Abrir contrato"
                        />
                      )}
                    </div>
                  ))}
                </div>

                <div>
                  <h4>Documentos de vinculación</h4>
                  {detail.related.compliance_documents.length === 0 && (
                    <p className="table-secondary">
                      Sin documentos de vinculación.
                    </p>
                  )}
                  {detail.related.compliance_documents.map((document) => (
                    <div key={document.id} style={{ marginBottom: 8 }}>
                      <div className="table-primary">
                        {document.title}
                      </div>
                      <div className="table-secondary">
                        {DOCUMENT_TYPE_LABELS[document.document_type] ??
                          document.document_type}{' '}
                        · {document.status}
                        {document.expires_at
                          ? ` · vence ${formatDate(document.expires_at)}`
                          : ''}
                      </div>
                      {document.file_path ? (
                        <OpenFileButton
                          bucket="employee-documents"
                          path={document.file_path}
                          label="Abrir soporte"
                        />
                      ) : (
                        <span className="badge badge--self-pending">
                          Sin archivo
                        </span>
                      )}
                    </div>
                  ))}
                </div>

                <div>
                  <h4>Afiliaciones</h4>
                  {detail.related.affiliations.length === 0 && (
                    <p className="table-secondary">Sin afiliaciones.</p>
                  )}
                  {detail.related.affiliations.map((affiliation) => (
                    <div key={affiliation.id} style={{ marginBottom: 8 }}>
                      <div className="table-primary">
                        {AFFILIATION_LABELS[affiliation.entity_type] ??
                          affiliation.entity_type}
                        {affiliation.entity_name
                          ? ` · ${affiliation.entity_name}`
                          : ''}
                      </div>
                      <div className="table-secondary">
                        {affiliation.status}
                        {affiliation.start_date
                          ? ` · desde ${formatDate(affiliation.start_date)}`
                          : ''}
                      </div>
                    </div>
                  ))}
                </div>

                <div>
                  <h4>Examen médico ocupacional</h4>
                  {!detail.related.occupational_exam && (
                    <p className="table-secondary">Sin EMO finalizado.</p>
                  )}
                  {detail.related.occupational_exam && (
                    <div>
                      <div className="table-primary">
                        {detail.related.occupational_exam.exam_type} ·{' '}
                        {detail.related.occupational_exam.concept
                          ? (EXAM_CONCEPT_LABELS[
                              detail.related.occupational_exam.concept
                            ] ?? detail.related.occupational_exam.concept)
                          : 'Sin concepto'}
                      </div>
                      <div className="table-secondary">
                        Realizado{' '}
                        {formatDate(
                          detail.related.occupational_exam.performed_date,
                        )}
                        {detail.related.occupational_exam.next_exam_date
                          ? ` · próximo ${formatDate(
                              detail.related.occupational_exam.next_exam_date,
                            )}`
                          : ''}
                      </div>
                      {detail.related.occupational_exam.document_path && (
                        <OpenFileButton
                          bucket="sst-evidence"
                          path={detail.related.occupational_exam.document_path}
                          label="Abrir EMO"
                        />
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <h4>Entregas de EPP</h4>
                  {detail.related.epp_deliveries.length === 0 && (
                    <p className="table-secondary">Sin entregas de EPP.</p>
                  )}
                  {detail.related.epp_deliveries.map((delivery) => (
                    <div key={delivery.id} style={{ marginBottom: 8 }}>
                      <div className="table-primary">
                        {EPP_STATUS_LABELS[delivery.status] ?? delivery.status}
                      </div>
                      <div className="table-secondary">
                        {formatDate(delivery.delivered_at)} · {delivery.items}{' '}
                        elemento(s)
                      </div>
                    </div>
                  ))}
                </div>

                <div>
                  <h4>Estabilidad laboral</h4>
                  {detail.related.stability_cases.length === 0 && (
                    <p className="table-secondary">Sin casos reportados.</p>
                  )}
                  {detail.related.stability_cases.map((stabilityCase) => (
                    <div key={stabilityCase.id} style={{ marginBottom: 8 }}>
                      <div className="table-primary">
                        {stabilityCase.title ?? stabilityCase.case_type}
                      </div>
                      <div className="table-secondary">
                        {STABILITY_STATUS_LABELS[stabilityCase.status] ??
                          stabilityCase.status}{' '}
                        · desde {formatDate(stabilityCase.start_date)}
                      </div>
                      {stabilityCase.support_document_path && (
                        <OpenFileButton
                          bucket="employee-documents"
                          path={stabilityCase.support_document_path}
                          label="Abrir soporte"
                        />
                      )}
                    </div>
                  ))}
                </div>

                <div>
                  <h4>Comités</h4>
                  {detail.related.committees.length === 0 && (
                    <p className="table-secondary">
                      Sin participación en comités conformados.
                    </p>
                  )}
                  {detail.related.committees.map((committee) => (
                    <div key={committee.committee_id} style={{ marginBottom: 8 }}>
                      <div className="table-primary">
                        {committee.type} {committee.year}
                      </div>
                      <div className="table-secondary">{committee.status}</div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
