import { currentYear as colombiaCurrentYear } from '../../lib/year';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { Alert } from '../../components/Alert';
import { queryErrorMessage } from '../../lib/api';
import {
  useGetSstAuditOverviewQuery,
  type SstAuditOverviewItem,
  type SstAuditResult,
} from '../api/tenantApi';
import {
  auditResultClass,
  auditResultLabel,
  auditSeverityLabel,
  formatDate,
  statusLabelEs,
} from './sst/standardUi';
import { SST_IMPLEMENTATION_PATH } from './sst/standardGuidance.generated';

const RESULT_OPTIONS: Array<{ value: SstAuditResult; label: string }> = [
  { value: 'conforme', label: 'Conforme' },
  {
    value: 'conforme_con_observaciones',
    label: 'Conforme con observaciones',
  },
  { value: 'no_conforme', label: 'No conforme' },
  { value: 'no_aplica', label: 'No aplica' },
];

function currentYear(): number {
  return colombiaCurrentYear;
}

function recordStatusLabel(item: SstAuditOverviewItem): string {
  if (!item.record_status) return 'Sin registro';
  switch (item.record_status) {
    case 'complete':
      return 'Completo';
    case 'verified':
      return 'Verificado';
    case 'in_progress':
      return 'En progreso';
    default:
      return 'Borrador';
  }
}

export function TenantSstAuditPage() {
  const context = useAppSelector((state) => state.auth.context);
  const [year, setYear] = useState(currentYear);
  const [search, setSearch] = useState('');
  const [resultFilter, setResultFilter] = useState<'all' | SstAuditResult | 'pending'>(
    'all',
  );
  const { data, isLoading, isError, error } = useGetSstAuditOverviewQuery({ year });
  const canAudit =
    (context?.permissions.includes('sst.audit') ?? false) &&
    !context?.read_only;
  const items = useMemo(() => data?.items ?? [], [data?.items]);
  const summary = data?.summary;

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return items.filter((item) => {
      if (resultFilter === 'pending' && item.audit_count > 0) return false;
      if (
        resultFilter !== 'all' &&
        resultFilter !== 'pending' &&
        item.latest_result !== resultFilter
      ) {
        return false;
      }
      if (!term) return true;
      return (
        item.code.includes(term) ||
        item.title.toLowerCase().includes(term) ||
        (item.group_name ?? '').toLowerCase().includes(term) ||
        (item.latest_recommendation ?? '').toLowerCase().includes(term)
      );
    });
  }, [items, resultFilter, search]);

  if (isLoading) {
    return (
      <section className="panel panel--module">
        <div className="panel-header">
          <div>
            <span className="module-chip">SST · Auditoría Ministerio</span>
            <h2>Panel de auditoría</h2>
            <p>Cargando estándares, evidencias y recomendaciones…</p>
          </div>
        </div>
        <div className="table-loading">Cargando auditoría…</div>
      </section>
    );
  }

  if (isError || !data || !summary) {
    return (
      <section className="panel panel--module">
        <div style={{ padding: 24 }}>
          <Alert tone="error" title="No se pudo cargar el panel de auditoría">
            {queryErrorMessage(error)}
          </Alert>
        </div>
      </section>
    );
  }

  return (
    <section className="panel panel--module">
      <div className="panel-header">
        <div>
          <span className="module-chip">SST · Auditoría Ministerio</span>
          <h2>Panel de auditoría del SG-SST</h2>
          <p>
            Revisa el estado de los {summary.total} estándares aplicables, la
            evidencia disponible y las recomendaciones del auditor. El perfil de
            auditor puede evaluar cada estándar sin modificar la operación de la
            empresa.
          </p>
        </div>
        <div className="row-actions">
          <select
            className="input input--compact"
            value={year}
            onChange={(event) => setYear(Number(event.target.value))}
            aria-label="Año de auditoría"
          >
            {Array.from({ length: 6 }, (_, index) => currentYear() - index).map(
              (value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ),
            )}
          </select>
          <Link
            to="/app/sst?seccion=mapa"
            className="button button--ghost button--small"
          >
            Mapa PHVA
          </Link>
        </div>
      </div>

      <div className="standard-workspace-body">
        {canAudit ? (
          <Alert tone="info" title="Perfil de auditor del Ministerio">
            Puedes consultar toda la evidencia y registrar hallazgos y
            recomendaciones. No puedes modificar colaboradores, nómina, turnos,
            contratos ni la evidencia operativa de la empresa.
          </Alert>
        ) : (
          <Alert tone="info" title="Vista de consulta">
            Aquí puedes revisar las evaluaciones y recomendaciones del auditor.
            Solo el perfil de auditor del Ministerio puede registrar nuevas
            evaluaciones.
          </Alert>
        )}

        <div className="stats-grid standard-workspace-stats">
          <div className="stat-card stat-card--accent">
            <span className="stat-label">Estándares evaluados</span>
            <span className="stat-value">
              {summary.audited}
              <small>/{summary.total}</small>
            </span>
            <span className="stat-hint">
              {summary.pending} pendientes de auditoría
            </span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Conformes</span>
            <span className="stat-value">{summary.conformes}</span>
            <span className="stat-hint">
              {summary.observations} con observaciones
            </span>
          </div>
          <div className="stat-card">
            <span className="stat-label">No conformes</span>
            <span className="stat-value">{summary.no_conformes}</span>
            <span className="stat-hint">Requieren plan de acción</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Recomendaciones abiertas</span>
            <span className="stat-value">{summary.open_recommendations}</span>
            <span className="stat-hint">Con seguimiento pendiente</span>
          </div>
        </div>

        <section className="standard-audit-path" aria-labelledby="audit-path-title">
          <div className="form-section-heading">
            <h3 id="audit-path-title">Ruta general para implementar el SG-SST</h3>
            <p>
              Sirve para cualquier empresa; el alcance y la profundidad cambian
              según la actividad económica, el riesgo y el número de
              trabajadores.
            </p>
          </div>
          <ol>
            {SST_IMPLEMENTATION_PATH.map((step) => (
              <li key={step.title}>
                <strong>{step.title}</strong>
                <p>{step.description}</p>
              </li>
            ))}
          </ol>
        </section>

        <div className="standard-risk-filters">
          <input
            className="input"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar estándar, grupo o recomendación"
            aria-label="Buscar estándar para auditar"
          />
          <select
            className="input input--compact"
            value={resultFilter}
            onChange={(event) =>
              setResultFilter(
                event.target.value as 'all' | SstAuditResult | 'pending',
              )
            }
            aria-label="Filtrar por resultado de auditoría"
          >
            <option value="all">Todos los resultados</option>
            <option value="pending">Sin evaluar</option>
            {RESULT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <span className="self-assessment-filter-count">
            {filtered.length} de {items.length}
          </span>
        </div>

        <div className="table-wrap" tabIndex={0}>
          <table className="data-table data-table--wide">
            <thead>
              <tr>
                <th>Código</th>
                <th>Estándar</th>
                <th>Estado empresa</th>
                <th>Evidencias</th>
                <th>Auditoría</th>
                <th>Recomendación</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="table-empty">
                    No hay estándares con esos filtros.
                  </td>
                </tr>
              )}
              {filtered.map((item) => (
                <tr key={item.code}>
                  <td className="table-primary">{item.code}</td>
                  <td>
                    <div className="table-primary">{item.title}</div>
                    <div className="table-secondary">
                      {item.group_name ?? 'Sin grupo'} · {item.cycle}
                    </div>
                  </td>
                  <td>
                    <span className="badge badge--none">
                      {statusLabelEs(item.assessment_status)}
                    </span>
                    <div className="table-secondary">
                      {recordStatusLabel(item)}
                    </div>
                  </td>
                  <td className="table-number">{item.evidence_count}</td>
                  <td>
                    {item.latest_result ? (
                      <>
                        <span className={auditResultClass(item.latest_result)}>
                          {auditResultLabel(item.latest_result)}
                        </span>
                        <div className="table-secondary">
                          {auditSeverityLabel(item.latest_severity)} ·{' '}
                          {formatDate(item.latest_audit_date)}
                        </div>
                      </>
                    ) : (
                      <span className="badge badge--self-pending">
                        Sin evaluar
                      </span>
                    )}
                  </td>
                  <td>
                    {item.latest_recommendation ? (
                      <>
                        <div className="table-secondary">
                          {item.latest_recommendation}
                        </div>
                        {item.latest_due_date && (
                          <span className="table-secondary">
                            Compromiso: {formatDate(item.latest_due_date)}
                          </span>
                        )}
                      </>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="table-actions">
                    <div className="row-actions">
                      <Link
                        className="button button--primary button--small"
                        to={`/app/sst?seccion=estandares&estandar=${item.code}&tab=auditoria&year=${year}`}
                      >
                        {canAudit ? 'Evaluar' : 'Ver auditoría'}
                      </Link>
                      <Link
                        className="button button--ghost button--small"
                        to={`/app/sst?seccion=estandares&estandar=${item.code}&year=${year}`}
                      >
                        Ver guía
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
