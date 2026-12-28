import { RelocationFollowUp } from './sst/RelocationFollowUp';
import { DestinationReview } from './sst/DestinationReview';
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { queryErrorMessage } from '../../lib/api';
import { FullScreenView } from '../../components/FullScreenView';
import { Alert } from '../../components/Alert';
import {
  useApplyRelocationMutation,
  useCancelRelocationMutation,
  useCreateRelocationMutation,
  useCreateUploadUrlMutation,
  useGetAreasQuery,
  useGetEmployeesQuery,
  useGetPositionsQuery,
  useGetRelocationContextQuery,
  useGetRelocationsQuery,
  useGetTenantSitesQuery,
  type JobRelocation,
} from '../api/tenantApi';

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pendiente',
  applied: 'Aplicada',
  cancelled: 'Cancelada',
};

const STATUS_CLASSES: Record<string, string> = {
  pending: 'badge--pending',
  applied: 'badge--active',
  cancelled: 'badge--inactive',
};

const REASONS = [
  'Restricción médica',
  'Recomendación médica',
  'Reubicación preventiva',
  'Reincorporación con cambio de cargo',
  'Otro',
];

function todayLocal(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function emptyForm() {
  return {
    employee_id: '',
    destination_site_id: '',
    destination_area_id: '',
    destination_position_id: '',
    reason: REASONS[0]!,
    effective_date: todayLocal(),
    compatibility_confirmed: false,
    compatibility_notes: '',
  };
}

function displayRisk(level: string | null | undefined): string {
  return level ? `Riesgo ${level}` : 'Sin riesgo configurado';
}

const EMPTY_LIST: never[] = [];

export function TenantRelocationsPage() {
  const context = useAppSelector((state) => state.auth.context);
  const { state } = useLocation();
  const fromSve = state?.tenant === context?.tenant_id && typeof state?.sveEmployee === 'string'
    ? state.sveEmployee as string : '';
  const [statusFilter, setStatusFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [employeeQuery, setEmployeeQuery] = useState('');
  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [detail, setDetail] = useState<JobRelocation | null>(null);
  const [action, setAction] = useState<{
    type: 'apply' | 'cancel';
    relocation: JobRelocation;
  } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearchTerm(searchInput.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const timer = window.setTimeout(
      () => setEmployeeQuery(employeeSearch.trim()),
      350,
    );
    return () => window.clearTimeout(timer);
  }, [employeeSearch]);

  const listArgs = useMemo(
    () => ({
      employee_id: fromSve || undefined,
      search: searchTerm || undefined,
      status: statusFilter || undefined,
    }),
    [searchTerm, statusFilter, fromSve],
  );
  const { currentData: relocationsData, isError } = useGetRelocationsQuery(listArgs);
  const { data: sitesData } = useGetTenantSitesQuery();
  const { data: areasData } = useGetAreasQuery();
  const { data: positionsData } = useGetPositionsQuery();
  const { data: employeeResults } = useGetEmployeesQuery(
    { search: employeeQuery },
    { skip: Boolean(form.employee_id) || employeeQuery.length < 2 },
  );
  const contextArgs = useMemo(
    () => ({
      employee_id: form.employee_id,
      destination_site_id: form.destination_site_id || undefined,
      destination_area_id: form.destination_area_id || undefined,
      destination_position_id: form.destination_position_id || undefined,
    }),
    [
      form.employee_id,
      form.destination_site_id,
      form.destination_area_id,
      form.destination_position_id,
    ],
  );
  const { currentData: relocationContext, isFetching: contextLoading } =
    useGetRelocationContextQuery(contextArgs, { skip: !form.employee_id });

  const [createRelocation, { isLoading: creating }] =
    useCreateRelocationMutation();
  const [applyRelocation, { isLoading: applying }] =
    useApplyRelocationMutation();
  const [cancelRelocation, { isLoading: cancelling }] =
    useCancelRelocationMutation();
  const [createUploadUrl] = useCreateUploadUrlMutation();

  const canManage =
    (context?.permissions.includes('sst.manage') ?? false) && !context?.read_only;
  const relocations = relocationsData?.items ?? EMPTY_LIST;
  const sites = sitesData?.items ?? [];
  const areas = (areasData?.items ?? []).filter(
    (area) => area.site_id === form.destination_site_id,
  );
  const positions = (positionsData?.items ?? []).filter(
    (position) => position.status === 'active',
  );
  const employeeOptions = (employeeResults?.items ?? []).slice(0, 12);

  const summary = useMemo(
    () => ({
      total: relocations.length,
      pending: relocations.filter((item) => item.status === 'pending').length,
      applied: relocations.filter((item) => item.status === 'applied').length,
      withRestrictions: relocations.filter(
        (item) => item.restriction_count > 0,
      ).length,
    }),
    [relocations],
  );

  function openCreate() {
    setForm({ ...emptyForm(), employee_id: fromSve });
    setEmployeeSearch('');
    setEmployeeQuery('');
    setDocumentFile(null);
    setFormError(null);
    setCreateOpen(true);
  }

  function selectEmployee(employeeId: string) {
    setForm({
      ...emptyForm(),
      employee_id: employeeId,
    });
    setFormError(null);
  }

  async function uploadDocument(
    employeeId: string,
    file: File,
  ): Promise<string> {
    const signed = await createUploadUrl({
      purpose: 'relocation',
      employee_id: employeeId,
      file_name: file.name,
      mime_type: 'application/pdf',
      size_bytes: file.size,
    }).unwrap();
    const response = await fetch(signed.signed_url, {
      method: 'PUT',
      body: file,
      headers: { 'Content-Type': 'application/pdf' },
    });
    if (!response.ok) throw new Error('No se pudo subir el acta de reubicación');
    return signed.path;
  }

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (
      !form.employee_id ||
      !form.destination_site_id ||
      !form.destination_area_id ||
      !form.destination_position_id
    ) {
      setFormError('Selecciona el colaborador, la sede, el área y el cargo destino.');
      return;
    }
    if (contextLoading || !relocationContext || relocationContext.employee.id !== form.employee_id) {
      setFormError('Espera a que se cargue la información del colaborador.');
      return;
    }
    if (relocationContext.compatibility.blocked) {
      setFormError(
        'El cargo destino no es compatible con las restricciones activas del colaborador.',
      );
      return;
    }
    if (relocationContext.compatibility.requires_confirmation) {
      if (!form.compatibility_confirmed) {
        setFormError(
          'Confirma que el puesto destino es compatible con las restricciones activas.',
        );
        return;
      }
      if (form.compatibility_notes.trim().length < 10) {
        setFormError(
          'Explica brevemente por qué el puesto es compatible (mínimo 10 caracteres).',
        );
        return;
      }
    }

    try {
      let documentPath: string | null = null;
      if (documentFile) {
        documentPath = await uploadDocument(form.employee_id, documentFile);
      }
      await createRelocation({
        employee_id: form.employee_id,
        destination_site_id: form.destination_site_id,
        destination_area_id: form.destination_area_id,
        destination_position_id: form.destination_position_id,
        reason: form.reason,
        effective_date: form.effective_date || null,
        compatibility_confirmed: form.compatibility_confirmed,
        compatibility_notes: form.compatibility_notes || null,
        document_path: documentPath,
      }).unwrap();
      setCreateOpen(false);
      setSuccess(
        'Reubicación registrada como pendiente. Revísala y aplícala para actualizar la ubicación del colaborador.',
      );
    } catch (err) {
      setFormError(
        queryErrorMessage(err, 'No se pudo registrar la reubicación.'),
      );
    }
  }

  async function runAction() {
    if (!action) return;
    setActionError(null);
    try {
      if (action.type === 'apply') {
        await applyRelocation(action.relocation.id).unwrap();
        setSuccess(
          `Reubicación aplicada. ${action.relocation.employee_name} ahora está en ${action.relocation.destination_position_name ?? 'el cargo destino'}.`,
        );
      } else {
        await cancelRelocation(action.relocation.id).unwrap();
        setSuccess('Reubicación cancelada.');
      }
      setAction(null);
    } catch (err) {
      setActionError(
        queryErrorMessage(err, 'No se pudo completar la acción.'),
      );
    }
  }

  function exportCsv() {
    const rows = [
      [
        'Colaborador',
        'Documento',
        'Sede origen',
        'Área origen',
        'Cargo origen',
        'Sede destino',
        'Área destino',
        'Cargo destino',
        'Restricciones',
        'Aumento de riesgo',
        'Estado',
        'Fecha efectiva',
        'Motivo',
        'Justificación',
      ],
      ...relocations.map((item) => [
        item.employee_name,
        item.document_number ?? '',
        item.origin_snapshot?.site_name ?? item.origin_site_name ?? '',
        item.origin_snapshot?.area_name ?? item.origin_area_name ?? '',
        item.origin_snapshot?.position_name ?? item.origin_position_name ?? '',
        item.destination_snapshot?.site_name ??
          item.destination_site_name ??
          '',
        item.destination_snapshot?.area_name ??
          item.destination_area_name ??
          '',
        item.destination_snapshot?.position_name ??
          item.destination_position_name ??
          '',
        String(item.restriction_count),
        item.risk_increase ? 'Sí' : 'No',
        STATUS_LABELS[item.status] ?? item.status,
        item.effective_date,
        item.reason,
        item.compatibility_notes ?? '',
      ]),
    ];
    const csv = rows
      .map((row) =>
        row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(','),
      )
      .join('\n');
    const blob = new Blob([`\ufeff${csv}`], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `reubicaciones-${todayLocal()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="panel panel--module">
      {fromSve && (
        <Alert tone="info">
          Historial del trabajador seleccionado desde SVE. Antes de guardar, revisa las restricciones vigentes y la compatibilidad del destino.
          <div className="row-actions">
            <Link to="/app/sst/salud?seccion=sve&vista=seguimiento">Volver al seguimiento</Link>
            <Link to="/app/sst/salud?seccion=reubicaciones" state={null}>Ver todas las reubicaciones</Link>
          </div>
        </Alert>
      )}
      <div className="panel-header">
        <div>
          <span className="module-chip">SST · Reubicación</span>
          <h2>Reubicación laboral</h2>
          <p>
            Cambios de sede, área y cargo para trabajadores con restricciones
            médicas, con historial de origen y destino.
          </p>
        </div>
        <div className="row-actions">
          <Link
            to="/app/sst?seccion=ciclo"
            className="button button--ghost button--small"
          >
            Volver al Ciclo SG-SST
          </Link>
          {canManage && (
            <button
              type="button"
              className="button button--primary button--small"
              onClick={openCreate}
            >
              Nueva reubicación
            </button>
          )}
        </div>
      </div>

      <div className="form-section" style={{ padding: '16px 16px 0' }}>
        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Buscar trabajador</span>
            <input
              className="input"
              placeholder="Nombre o documento"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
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
              <option value="pending">Pendientes</option>
              <option value="applied">Aplicadas</option>
              <option value="cancelled">Canceladas</option>
            </select>
          </label>
        </div>
        <div className="row-actions" style={{ marginTop: 8 }}>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => {
              setSearchInput('');
              setSearchTerm('');
              setStatusFilter('');
            }}
          >
            Limpiar filtros
          </button>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={exportCsv}
          >
            Exportar listado CSV
          </button>
          <span className="table-secondary">
            {relocations.length} resultado
            {relocations.length === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      <div className="stats-grid" style={{ padding: '16px' }}>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Reubicaciones</span>
          <strong className="stat-value">{summary.total}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Pendientes de aplicar</span>
          <strong className="stat-value">{summary.pending}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Aplicadas</span>
          <strong className="stat-value">{summary.applied}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Con restricciones</span>
          <strong className="stat-value">{summary.withRestrictions}</strong>
        </article>
      </div>

      {success && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="success" onClose={() => setSuccess(null)}>
            {success}
          </Alert>
        </div>
      )}
      {isError && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error">
            No se pudieron cargar las reubicaciones.
          </Alert>
        </div>
      )}

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Colaborador</th>
              <th>Origen → destino</th>
              <th>Restricciones</th>
              <th>Riesgo</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {relocations.map((item) => (
              <tr key={item.id}>
                <td>
                  <div className="table-primary">{item.employee_name}</div>
                  <div className="table-secondary">
                    {item.document_number ?? '—'}
                  </div>
                </td>
                <td>
                  <div className="table-secondary">
                    Origen:{' '}
                    {item.origin_snapshot?.site_name ??
                      item.origin_site_name ??
                      '—'}{' '}
                    · {item.origin_snapshot?.area_name ?? item.origin_area_name ?? 'Sin área'}{' '}
                    ·{' '}
                    {item.origin_snapshot?.position_name ??
                      item.origin_position_name ??
                      'Sin cargo'}
                  </div>
                  <div className="table-primary">
                    Destino:{' '}
                    {item.destination_snapshot?.site_name ??
                      item.destination_site_name ??
                      '—'}{' '}
                    ·{' '}
                    {item.destination_snapshot?.area_name ??
                      item.destination_area_name ??
                      'Sin área'}{' '}
                    ·{' '}
                    {item.destination_snapshot?.position_name ??
                      item.destination_position_name ??
                      'Sin cargo'}
                  </div>
                </td>
                <td>
                  {item.restriction_count > 0 ? (
                    <span className="badge emo--restricciones">
                      {item.restriction_count} restricción
                      {item.restriction_count === 1 ? '' : 'es'}
                    </span>
                  ) : (
                    <span className="table-secondary">—</span>
                  )}
                </td>
                <td>
                  <span className="table-secondary">
                    {displayRisk(item.origin_snapshot?.risk_level)} →{' '}
                    {displayRisk(item.destination_snapshot?.risk_level)}
                  </span>
                  {item.risk_increase && (
                    <div className="badge emo--restricciones">Aumenta</div>
                  )}
                </td>
                <td>
                  <span
                    className={`badge ${STATUS_CLASSES[item.status] ?? 'badge--inactive'}`}
                  >
                    {STATUS_LABELS[item.status] ?? item.status}
                  </span>
                  <div className="table-secondary">{item.effective_date}</div>
                </td>
                <td className="table-actions">
                  <div className="row-actions">
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      onClick={() => {
                        setDetail(item);
                      }}
                    >
                      {item.status === 'applied' ? 'Detalle y seguimiento' : 'Detalle'}
                    </button>
                    {canManage && item.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          className="button button--primary button--small"
                          onClick={() => {
                            setAction({ type: 'apply', relocation: item });
                            setActionError(null);
                          }}
                        >
                          Aplicar
                        </button>
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={() => {
                            setAction({ type: 'cancel', relocation: item });
                            setActionError(null);
                          }}
                        >
                          Cancelar
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {relocations.length === 0 && (
              <tr>
                <td colSpan={6} className="table-empty">
                  No hay reubicaciones registradas.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <FullScreenView
        open={createOpen}
        title="Nueva reubicación laboral"
        eyebrow="SST · Reubicación"
        wide
        onClose={() => setCreateOpen(false)}
      >
        <form className="form-section" onSubmit={handleCreate}>
          {formError && (
            <Alert tone="error" onClose={() => setFormError(null)}>
              {formError}
            </Alert>
          )}

          {!form.employee_id ? (
            <div className="form-section">
              <div className="form-section-heading">
                <h3>1. Buscar colaborador</h3>
                <p>Escribe al menos 2 caracteres del nombre o documento.</p>
              </div>
              <label className="field">
                <span>Buscar trabajador *</span>
                <input
                  className="input"
                  placeholder="Nombre o documento"
                  value={employeeSearch}
                  onChange={(event) => setEmployeeSearch(event.target.value)}
                  autoFocus
                />
              </label>
              {employeeQuery.length >= 2 && (
                <div className="table-wrap" style={{ marginTop: 8 }}>
                  <table className="data-table">
                    <tbody>
                      {employeeOptions.map((employee) => (
                        <tr key={employee.id}>
                          <td>
                            <div className="table-primary">
                              {employee.first_name} {employee.last_name ?? ''}
                            </div>
                            <div className="table-secondary">
                              {employee.document_number} · {employee.site_name}
                              {employee.area_name
                                ? ` · ${employee.area_name}`
                                : ''}
                            </div>
                          </td>
                          <td className="table-actions">
                            <button
                              type="button"
                              className="button button--ghost button--small"
                              onClick={() => selectEmployee(employee.id)}
                            >
                              Seleccionar
                            </button>
                          </td>
                        </tr>
                      ))}
                      {employeeOptions.length === 0 && (
                        <tr>
                          <td className="table-empty">
                            No se encontraron colaboradores.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="form-section">
                <div className="form-section-heading">
                  <h3>1. Colaborador</h3>
                </div>
                {contextLoading && !relocationContext ? (
                  <p className="table-secondary">Cargando colaborador…</p>
                ) : relocationContext ? (
                  <div className="detail-list">
                    <div>
                      <dt>Colaborador</dt>
                      <dd>{relocationContext.employee.full_name}</dd>
                    </div>
                    <div>
                      <dt>Documento</dt>
                      <dd>{relocationContext.employee.document_number}</dd>
                    </div>
                    <div>
                      <dt>Sede actual</dt>
                      <dd>{relocationContext.employee.site_name}</dd>
                    </div>
                    <div>
                      <dt>Área actual</dt>
                      <dd>{relocationContext.employee.area_name ?? 'Sin área'}</dd>
                    </div>
                    <div>
                      <dt>Cargo actual</dt>
                      <dd>
                        {relocationContext.employee.position_name ?? 'Sin cargo'}
                      </dd>
                    </div>
                    <div>
                      <dt>Riesgo actual</dt>
                      <dd>{displayRisk(relocationContext.employee.risk_level)}</dd>
                    </div>
                  </div>
                ) : (
                  <p className="table-secondary">No se pudo cargar el colaborador.</p>
                )}
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() => {
                    setForm(emptyForm());
                    setEmployeeSearch('');
                    setEmployeeQuery('');
                  }}
                >
                  Cambiar colaborador
                </button>
              </div>

              <div className="form-section">
                <div className="form-section-heading">
                  <h3>2. Restricciones activas</h3>
                  <p>
                    El sistema valida el riesgo del cargo destino contra el
                    riesgo máximo permitido en cada restricción.
                  </p>
                </div>
                {(relocationContext?.restrictions.length ?? 0) > 0 ? (
                  <div className="form-grid">
                    {relocationContext?.restrictions.map((restriction) => (
                      <div
                        key={restriction.id}
                        className="table-wrap"
                        style={{ padding: 8 }}
                      >
                        <div className="table-primary">
                          {restriction.description}
                        </div>
                        <div className="table-secondary">
                          {restriction.is_permanent
                            ? 'Permanente'
                            : `Vence: ${restriction.end_date ?? 'sin fecha'}`}{' '}
                          · Riesgo máximo:{' '}
                          {restriction.max_risk_level ?? 'sin límite'}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <Alert tone="success">
                    El colaborador no tiene restricciones activas.
                  </Alert>
                )}
              </div>

              <div className="form-section">
                <div className="form-section-heading">
                  <h3>3. Destino</h3>
                </div>
                <div className="form-grid form-grid--three">
                  <label className="field">
                    <span>Sede destino *</span>
                    <select
                      className="input"
                      value={form.destination_site_id}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          destination_site_id: event.target.value,
                          compatibility_confirmed: false,
                          compatibility_notes: '',
                          destination_area_id: '',
                          destination_position_id: '',
                        })
                      }
                      required
                    >
                      <option value="">Selecciona…</option>
                      {sites.map((site) => (
                        <option key={site.id} value={site.id}>
                          {site.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    <span>Área destino *</span>
                    <select
                      className="input"
                      value={form.destination_area_id}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          destination_area_id: event.target.value,
                          compatibility_confirmed: false,
                          compatibility_notes: '',
                          destination_position_id: '',
                        })
                      }
                      required
                      disabled={!form.destination_site_id}
                    >
                      <option value="">Selecciona…</option>
                      {areas.map((area) => (
                        <option key={area.id} value={area.id}>
                          {area.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    <span>Cargo destino *</span>
                    <select
                      className="input"
                      value={form.destination_position_id}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          destination_position_id: event.target.value,
                          compatibility_confirmed: false,
                          compatibility_notes: '',
                        })
                      }
                      required
                    >
                      <option value="">Selecciona…</option>
                      {positions.map((position) => (
                        <option key={position.id} value={position.id}>
                          {position.name}
                          {position.risk_level
                            ? ` · Riesgo ${position.risk_level}`
                            : ''}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>

              {relocationContext?.destination &&
                form.destination_area_id &&
                form.destination_position_id && (
                <div className="form-section">
                  <div className="form-section-heading">
                    <h3>4. Validación de compatibilidad</h3>
                  </div>
                  <DestinationReview tenant={context?.tenant_id ?? ''} site={form.destination_site_id} area={form.destination_area_id} position={form.destination_position_id} date={form.effective_date} />
                  {relocationContext.compatibility.blocked && (
                    <Alert tone="error" title="Destino no compatible">
                      <ul>
                        {relocationContext.compatibility.reasons.map((reason) => (
                          <li key={reason}>{reason}</li>
                        ))}
                      </ul>
                    </Alert>
                  )}
                  {!relocationContext.compatibility.blocked &&
                    relocationContext.compatibility.risk_increase && (
                      <Alert tone="warning" title="Aumento de riesgo">
                        El cargo destino tiene un riesgo{' '}
                        {relocationContext.destination.risk_level} mayor que el
                        actual {relocationContext.employee.risk_level}. Revisa la
                        compatibilidad antes de continuar.
                      </Alert>
                    )}
                  {!relocationContext.compatibility.blocked &&
                    !relocationContext.compatibility.risk_increase && (
                      <Alert tone="info">
                        Sin bloqueo automático por clase de riesgo. Verifica los datos disponibles antes de confirmar.
                      </Alert>
                    )}
                  {!relocationContext.compatibility.blocked &&
                    relocationContext.compatibility.requires_confirmation && (
                    <>
                      <label className="field checkbox-field">
                        <input
                          type="checkbox"
                          checked={form.compatibility_confirmed}
                          onChange={(event) =>
                            setForm({
                              ...form,
                              compatibility_confirmed: event.target.checked,
                            })
                          }
                        />
                        <span>
                          Confirmo que el puesto destino es compatible con las
                          restricciones activas del colaborador.
                        </span>
                      </label>
                      <label className="field">
                        <span>Sustento de compatibilidad *</span>
                        <textarea
                          className="input textarea"
                          rows={3}
                          placeholder="Describe por qué el puesto destino respeta las restricciones (mínimo 10 caracteres)."
                          value={form.compatibility_notes}
                          onChange={(event) =>
                            setForm({
                              ...form,
                              compatibility_notes: event.target.value,
                            })
                          }
                        />
                      </label>
                    </>
                  )}
                </div>
              )}

              <div className="form-section">
                <div className="form-section-heading">
                  <h3>5. Datos de la reubicación</h3>
                </div>
                <div className="form-grid form-grid--two">
                  <label className="field">
                    <span>Motivo</span>
                    <select
                      className="input"
                      value={form.reason}
                      onChange={(event) =>
                        setForm({ ...form, reason: event.target.value, compatibility_confirmed: false, compatibility_notes: '' })
                      }
                    >
                      {REASONS.map((reason) => (
                        <option key={reason} value={reason}>
                          {reason}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    <span>Fecha efectiva</span>
                    <input
                      className="input"
                      type="date"
                      value={form.effective_date}
                      onChange={(event) =>
                        setForm({ ...form, effective_date: event.target.value, compatibility_confirmed: false, compatibility_notes: '' })
                      }
                    />
                  </label>
                  <label className="field field--span-2">
                    <span>Acta de reubicación (PDF, opcional)</span>
                    <input
                      className="input"
                      type="file"
                      accept="application/pdf"
                      onChange={(event) =>
                        setDocumentFile(event.target.files?.[0] ?? null)
                      }
                    />
                  </label>
                </div>
              </div>

              <div className="form-actions">
                <button
                  type="button"
                  className="button button--ghost"
                  onClick={() => setCreateOpen(false)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="button button--primary"
                  disabled={
                    creating ||
                    contextLoading ||
                    Boolean(relocationContext?.compatibility.blocked)
                  }
                >
                  {creating ? 'Registrando…' : 'Registrar reubicación'}
                </button>
              </div>
            </>
          )}
        </form>
      </FullScreenView>

      <FullScreenView
        open={Boolean(detail)}
        title="Detalle de la reubicación"
        eyebrow={detail?.employee_name}
        wide
        onClose={() => setDetail(null)}
      >
        {detail && (
          <div className="form-section">
            <div className="detail-list">
              <div>
                <dt>Estado</dt>
                <dd>
                  <span
                    className={`badge ${STATUS_CLASSES[detail.status] ?? 'badge--inactive'}`}
                  >
                    {STATUS_LABELS[detail.status] ?? detail.status}
                  </span>
                </dd>
              </div>
              <div>
                <dt>Motivo</dt>
                <dd>{detail.reason}</dd>
              </div>
              <div>
                <dt>Origen</dt>
                <dd>
                  {detail.origin_snapshot?.site_name ??
                    detail.origin_site_name ??
                    '—'}{' '}
                  ·{' '}
                  {detail.origin_snapshot?.area_name ??
                    detail.origin_area_name ??
                    'Sin área'}{' '}
                  ·{' '}
                  {detail.origin_snapshot?.position_name ??
                    detail.origin_position_name ??
                    'Sin cargo'}
                </dd>
              </div>
              <div>
                <dt>Destino</dt>
                <dd>
                  {detail.destination_snapshot?.site_name ??
                    detail.destination_site_name ??
                    '—'}{' '}
                  ·{' '}
                  {detail.destination_snapshot?.area_name ??
                    detail.destination_area_name ??
                    'Sin área'}{' '}
                  ·{' '}
                  {detail.destination_snapshot?.position_name ??
                    detail.destination_position_name ??
                    'Sin cargo'}
                </dd>
              </div>
              <div>
                <dt>Riesgo</dt>
                <dd>
                  {displayRisk(detail.origin_snapshot?.risk_level)} →{' '}
                  {displayRisk(detail.destination_snapshot?.risk_level)}
                  {detail.risk_increase ? ' (aumenta)' : ''}
                </dd>
              </div>
              <div>
                <dt>Fecha efectiva</dt>
                <dd>{detail.effective_date}</dd>
              </div>
            </div>

            <div className="form-section-heading">
              <h3>Restricciones validadas</h3>
            </div>
            {detail.restriction_snapshot.length > 0 ? (
              <ul>
                {detail.restriction_snapshot.map((restriction) => (
                  <li key={restriction.id}>
                    {restriction.description} · Riesgo máximo:{' '}
                    {restriction.max_risk_level ?? 'sin límite'} ·{' '}
                    {restriction.is_permanent
                      ? 'Permanente'
                      : `Vence ${restriction.end_date ?? 'sin fecha'}`}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="table-secondary">Sin restricciones al momento de crear.</p>
            )}
            {detail.compatibility_notes && (
              <>
                <div className="form-section-heading">
                  <h3>Justificación de compatibilidad</h3>
                </div>
                <p>{detail.compatibility_notes}</p>
              </>
            )}
            {detail.status === 'applied' && <RelocationFollowUp key={detail.id} move={detail} canManage={canManage} />}
            {detail.applied_at && (
              <p className="table-secondary">
                Aplicada el {new Date(detail.applied_at).toLocaleString('es-CO')}
              </p>
            )}
          </div>
        )}
      </FullScreenView>

      <FullScreenView
        open={Boolean(action)}
        title={
          action?.type === 'apply'
            ? 'Aplicar reubicación'
            : 'Cancelar reubicación'
        }
        eyebrow={action?.relocation.employee_name}
        onClose={() => setAction(null)}
      >
        {action && (
          <div className="form-section">
            {actionError && (
              <Alert tone="error" onClose={() => setActionError(null)}>
                {actionError}
              </Alert>
            )}
            {action.type === 'apply' ? (
              <>
                <p>
                  Se actualizará la sede, área y cargo actual del colaborador a:
                </p>
                <div className="detail-list">
                  <div>
                    <dt>Sede</dt>
                    <dd>{action.relocation.destination_site_name}</dd>
                  </div>
                  <div>
                    <dt>Área</dt>
                    <dd>{action.relocation.destination_area_name}</dd>
                  </div>
                  <div>
                    <dt>Cargo</dt>
                    <dd>{action.relocation.destination_position_name}</dd>
                  </div>
                  <div>
                    <dt>Restricciones</dt>
                    <dd>{action.relocation.restriction_count}</dd>
                  </div>
                </div>
                {action.relocation.risk_increase && (
                  <Alert tone="warning">
                    El destino tiene mayor riesgo que la ubicación actual.
                  </Alert>
                )}
                <p className="table-secondary">
                  La reubicación quedará registrada en el historial con la fecha
                  y el usuario que la aplicó.
                </p>
              </>
            ) : (
              <p>
                La reubicación quedará cancelada y no se modificará la ubicación
                actual del colaborador.
              </p>
            )}
            <div className="form-actions">
              <button
                type="button"
                className="button button--ghost"
                onClick={() => setAction(null)}
              >
                Volver
              </button>
              <button
                type="button"
                className="button button--primary"
                onClick={() => void runAction()}
                disabled={applying || cancelling}
              >
                {applying || cancelling
                  ? 'Procesando…'
                  : action.type === 'apply'
                    ? 'Aplicar reubicación'
                    : 'Cancelar reubicación'}
              </button>
            </div>
          </div>
        )}
      </FullScreenView>
    </section>
  );
}
