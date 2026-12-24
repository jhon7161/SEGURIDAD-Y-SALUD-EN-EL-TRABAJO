import { confirmAction } from '../../lib/confirm';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { queryErrorMessage } from '../../lib/api';
import { Alert } from '../../components/Alert';
import { OpenFileButton } from './OpenFileButton';
import { StabilityReportDialog } from './StabilityReportDialog';
import {
  useDeleteStabilityCaseMutation,
  useGetStabilityCasesQuery,
  useGetStabilityTypesQuery,
  useGetTenantSitesQuery,
  type StabilityCase,
  type StabilityCaseStatus,
} from '../api/tenantApi';

const STATUS_LABELS: Record<StabilityCaseStatus, string> = {
  reported: 'Reportado',
  under_review: 'En revisión',
  protected: 'Protegido',
  closed: 'Cerrado',
  rejected: 'Rechazado',
};

const STATUS_CLASSES: Record<StabilityCaseStatus, string> = {
  reported: 'badge badge--self-pending',
  under_review: 'badge badge--self-partial',
  protected: 'badge badge--self-compliant',
  closed: 'badge badge--self-na',
  rejected: 'badge badge--self-non-compliant',
};

export function TenantStabilityPage() {
  const context = useAppSelector((state) => state.auth.context);
  const [searchParams] = useSearchParams();
  const employeeFilter = searchParams.get('employee_id') ?? '';
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [search, setSearch] = useState('');
  const [siteFilter, setSiteFilter] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<StabilityCase | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const { data, isLoading, refetch } = useGetStabilityCasesQuery({
    status: statusFilter || undefined,
    case_type: typeFilter || undefined,
    search: search.trim() || undefined,
    site_id: siteFilter || undefined,
    employee_id: employeeFilter || undefined,
  });
  const { data: typesData } = useGetStabilityTypesQuery();
  const { data: sitesData } = useGetTenantSitesQuery();
  const [deleteCase] = useDeleteStabilityCaseMutation();

  const items = data?.items ?? [];
  const summary = data?.summary;
  const types = typesData?.items ?? [];
  const sites = sitesData?.items ?? [];
  const canManage =
    ((context?.permissions.includes('employee.update') ||
      context?.permissions.includes('sst.manage')) ??
      false) && !context?.read_only;

  function openCreate() {
    setEditing(null);
    setDialogOpen(true);
  }

  function openEdit(item: StabilityCase) {
    setEditing(item);
    setDialogOpen(true);
  }

  async function handleDelete(item: StabilityCase) {
    if (!await confirmAction(`¿Eliminar el caso de ${item.employee_name}?`)) return;
    try {
      await deleteCase(item.id).unwrap();
      setNotice('Caso eliminado.');
      await refetch();
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo eliminar el caso.'));
    }
  }

  return (
    <section className="panel panel--module">
      <div className="panel-header">
        <div>
          <span className="module-chip">Talento humano · Protección laboral</span>
          <h2>Estabilidad laboral reforzada</h2>
          <p>
            Reporta y gestiona embarazo, lactancia, discapacidad, pre-pensión,
            enfermedad laboral y demás situaciones protegidas en Colombia.
          </p>
        </div>
        <div className="row-actions">
          <Link
            to="/app/sst/salud?seccion=sociodemografico"
            className="button button--ghost button--small"
          >
            Perfil sociodemográfico
          </Link>
          {canManage && (
            <button
              type="button"
              className="button button--primary button--small"
              onClick={openCreate}
            >
              Reportar caso
            </button>
          )}
        </div>
      </div>

      {employeeFilter && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="info">
            Viendo los casos de un colaborador específico.{' '}
            <Link to="/app/colaboradores?seccion=estabilidad">Ver todos</Link>
          </Alert>
        </div>
      )}
      {notice && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="success" onClose={() => setNotice(null)}>
            {notice}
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
          <span className="stat-label">Casos activos</span>
          <strong className="stat-value">{summary?.active ?? 0}</strong>
          <span className="stat-hint">{summary?.total ?? 0} en total</span>
        </article>
        <article className="stat-card stat-card--accent">
          <span className="stat-label">Embarazo / lactancia</span>
          <strong className="stat-value">{summary?.pregnancy ?? 0}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Pre-pensionados</span>
          <strong className="stat-value">{summary?.prepension ?? 0}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Discapacidad</span>
          <strong className="stat-value">{summary?.disability ?? 0}</strong>
        </article>
      </div>

      {(summary?.pending_review || summary?.support_pending || summary?.ending_soon) && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="warning">
            {summary?.pending_review ?? 0} por revisar ·{' '}
            {summary?.support_pending ?? 0} sin soporte ·{' '}
            {summary?.ending_soon ?? 0} con protección por vencer.
          </Alert>
        </div>
      )}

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
            <span>Estado</span>
            <select
              className="input"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="">Todos</option>
              {(Object.keys(STATUS_LABELS) as StabilityCaseStatus[]).map(
                (status) => (
                  <option key={status} value={status}>
                    {STATUS_LABELS[status]}
                  </option>
                ),
              )}
            </select>
          </label>
          <label className="field">
            <span>Tipo de situación</span>
            <select
              className="input"
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value)}
            >
              <option value="">Todos</option>
              {types.map((type) => (
                <option key={type.code} value={type.code}>
                  {type.label}
                </option>
              ))}
            </select>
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
        </div>
      </div>

      <div className="form-section">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Colaborador</th>
                <th>Situación</th>
                <th>Estado</th>
                <th>Fechas</th>
                <th>Protección</th>
                <th>Soporte</th>
                <th>Alertas</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr>
                  <td colSpan={8} className="table-empty">
                    Cargando casos…
                  </td>
                </tr>
              )}
              {!isLoading && items.length === 0 && (
                <tr>
                  <td colSpan={8} className="table-empty">
                    No hay casos para los filtros seleccionados.
                  </td>
                </tr>
              )}
              {items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <div className="table-primary">{item.employee_name}</div>
                    <div className="table-secondary">
                      {item.document_number} · {item.position_name ?? 'Sin cargo'}
                    </div>
                    <div className="table-secondary">{item.site_name}</div>
                  </td>
                  <td>
                    <div className="table-primary">{item.case_label}</div>
                    {item.description && (
                      <div className="table-secondary">{item.description}</div>
                    )}
                    {item.disability_type && (
                      <div className="table-secondary">
                        {item.disability_type}
                        {item.disability_percentage !== null
                          ? ` · ${item.disability_percentage}%`
                          : ''}
                      </div>
                    )}
                  </td>
                  <td>
                    <span className={STATUS_CLASSES[item.status]}>
                      {STATUS_LABELS[item.status]}
                    </span>
                  </td>
                  <td>
                    <div>Inicio: {item.start_date}</div>
                    <div className="table-secondary">
                      Fin: {item.expected_end_date ?? 'No definido'}
                    </div>
                  </td>
                  <td>
                    <div>
                      {item.protection_start_date ?? 'Sin inicio'} →{' '}
                      {item.protection_end_date ?? 'Abierta'}
                    </div>
                    {item.pregnancy_due_date && (
                      <div className="table-secondary">
                        Parto: {item.pregnancy_due_date}
                      </div>
                    )}
                    {item.months_to_pension !== null && (
                      <div className="table-secondary">
                        Pensión: {item.months_to_pension} meses
                      </div>
                    )}
                  </td>
                  <td>
                    {item.support_document_path ? (
                      <OpenFileButton
                        bucket="employee-documents"
                        path={item.support_document_path}
                        label="Abrir soporte"
                      />
                    ) : (
                      <span className="table-secondary">
                        {item.requires_support ? 'Pendiente' : 'Opcional'}
                      </span>
                    )}
                  </td>
                  <td>
                    {item.alerts.length === 0 && '—'}
                    {item.alerts.map((alert) => (
                      <span
                        key={alert}
                        className="badge badge--self-partial"
                        style={{ marginRight: 4, marginBottom: 2 }}
                      >
                        {alert}
                      </span>
                    ))}
                  </td>
                  <td className="table-actions">
                    {canManage ? (
                      <div className="row-actions">
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={() => openEdit(item)}
                        >
                          Revisar
                        </button>
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={() => void handleDelete(item)}
                        >
                          Eliminar
                        </button>
                      </div>
                    ) : (
                      <span className="table-secondary">Solo lectura</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <StabilityReportDialog
        open={dialogOpen}
        mode="admin"
        employeeId={editing?.employee_id ?? (employeeFilter || undefined)}
        employeeName={editing?.employee_name}
        editing={editing}
        onClose={() => setDialogOpen(false)}
        onSaved={() => {
          setNotice('Caso guardado.');
          void refetch();
        }}
      />
    </section>
  );
}
