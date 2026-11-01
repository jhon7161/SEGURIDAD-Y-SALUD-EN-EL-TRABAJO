import { useMemo, useState } from 'react';
import { useAppSelector } from '../../app/hooks';
import { queryErrorMessage } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { Modal } from '../../components/Modal';
import { Alert } from '../../components/Alert';
import {
  useCreateUploadUrlMutation,
  useGetAffiliationsQuery,
  useGetEmployeesQuery,
  useGetTenantSitesQuery,
  useTerminateAffiliationMutation,
  useUpdateAffiliationMutation,
  type Affiliation,
} from '../api/tenantApi';
import { uploadFileToSignedUrl } from './files';
import { OpenFileButton } from './OpenFileButton';

const ENTITY_LABELS: Record<string, string> = {
  eps: 'EPS',
  arl: 'ARL',
  pension: 'Pensión / Cesantías',
  compensation_fund: 'Caja de compensación',
};

function toDateInput(value: unknown): string {
  if (!value) return '';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

const STATUS_LABELS: Record<string, string> = {
  scheduled: 'Programada',
  active: 'Activa',
  pending_disaffiliation: 'Desafiliación pendiente',
  terminated: 'Terminada',
  rejected: 'Rechazada',
};

export function TenantAffiliationsPage() {
  const context = useAppSelector((state) => state.auth.context);
  const { data, isError, refetch } = useGetAffiliationsQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });
  const { data: employeesData } = useGetEmployeesQuery({});
  const { data: sitesData } = useGetTenantSitesQuery();
  const [updateAffiliation, { isLoading: updating }] =
    useUpdateAffiliationMutation();
  const [createUploadUrl, { isLoading: uploadingCertificate }] =
    useCreateUploadUrlMutation();
  const [terminateAffiliation, { isLoading: terminating }] =
    useTerminateAffiliationMutation();

  const [editing, setEditing] = useState<Affiliation | null>(null);
  const [form, setForm] = useState({
    entity_name: '',
    affiliation_number: '',
    start_date: '',
    end_date: '',
    notes: '',
  });
  const [certificateFile, setCertificateFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [siteFilter, setSiteFilter] = useState('');
  const [showAll, setShowAll] = useState(false);

  const canManage =
    (context?.permissions.includes('employee.update') ?? false) &&
    !context?.read_only;

  const items = data?.items ?? [];
  const employees = employeesData?.items ?? [];
  const sites = sitesData?.items ?? [];
  const employeeById = useMemo(
    () => new Map(employees.map((employee) => [employee.id, employee])),
    [employees],
  );
  const grouped = useMemo(() => {
    const map = new Map<
      string,
      {
        employee_id: string;
        employee_name: string;
        document_number: string | null;
        site_id: string | null;
        site_name: string | null;
        has_account: boolean;
        affiliations: Affiliation[];
      }
    >();
    for (const item of items) {
      const employee = employeeById.get(item.employee_id);
      const current = map.get(item.employee_id) ?? {
        employee_id: item.employee_id,
        employee_name: item.employee_name,
        document_number: item.document_number ?? employee?.document_number ?? null,
        site_id: employee?.site_id ?? null,
        site_name: employee?.site_name ?? null,
        has_account: item.has_account,
        affiliations: [],
      };
      current.affiliations.push(item);
      map.set(item.employee_id, current);
    }
    return [...map.values()].sort((a, b) =>
      a.employee_name.localeCompare(b.employee_name),
    );
  }, [items, employeeById]);
  const filteredGroups = useMemo(() => {
    const term = search.trim().toLowerCase();
    return grouped.filter((group) => {
      const matchesSearch =
        !term ||
        group.employee_name.toLowerCase().includes(term) ||
        (group.document_number ?? '').toLowerCase().includes(term);
      return matchesSearch && (!siteFilter || group.site_id === siteFilter);
    });
  }, [grouped, search, siteFilter]);
  const visibleGroups = showAll
    ? filteredGroups
    : filteredGroups.slice(0, 10);
  const summary = useMemo(
    () => ({
      active: items.filter((item) => item.status === 'active').length,
      pending: items.filter((item) => item.status === 'pending_disaffiliation')
        .length,
      terminated: items.filter((item) => item.status === 'terminated').length,
      incomplete: items.filter(
        (item) =>
          item.status !== 'terminated' &&
          (!item.start_date || !item.document_path),
      ).length,
      without_account: grouped.filter((group) => !group.has_account).length,
    }),
    [items, grouped],
  );

  function openEdit(item: Affiliation) {
    setEditing(item);
    setForm({
      entity_name: item.entity_name ?? '',
      affiliation_number: item.affiliation_number ?? '',
      start_date: toDateInput(item.start_date),
      end_date:
        item.status === 'active' || item.status === 'scheduled'
          ? ''
          : toDateInput(item.end_date),
      notes: item.notes ?? '',
    });
    setCertificateFile(null);
    setError(null);
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    if (!editing) return;
    setError(null);
    try {
      let documentPath = editing.document_path;
      if (certificateFile) {
        if (certificateFile.type !== 'application/pdf') {
          setError('El certificado de afiliación debe ser un PDF.');
          return;
        }
        if (certificateFile.size > 10 * 1024 * 1024) {
          setError('El certificado supera el límite de 10 MB.');
          return;
        }
        const upload = await createUploadUrl({
          purpose: 'affiliation_certificate',
          employee_id: editing.employee_id,
          file_name: certificateFile.name,
          mime_type: 'application/pdf',
          size_bytes: certificateFile.size,
        }).unwrap();
        await uploadFileToSignedUrl(upload, certificateFile);
        documentPath = upload.path;
      }
      await updateAffiliation({
        id: editing.id,
        entity_name: form.entity_name || null,
        affiliation_number: form.affiliation_number || null,
        start_date: form.start_date || null,
        end_date: form.end_date || null,
        document_path: documentPath,
        notes: form.notes || null,
      }).unwrap();
      setEditing(null);
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo guardar la afiliación.'));
    }
  }

  async function handleTerminate(item: Affiliation) {
    if (
      !window.confirm(
        `¿Confirmar la desafiliación de ${ENTITY_LABELS[item.entity_type] ?? item.entity_type} para ${item.employee_name}?`,
      )
    ) {
      return;
    }
    setError(null);
    try {
      await terminateAffiliation({ id: item.id }).unwrap();
      if (editing?.id === item.id) setEditing(null);
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo desafiliar.'));
    }
  }

  function renderAffiliationCell(
    group: (typeof grouped)[number],
    entityType: string,
  ) {
    const item = group.affiliations.find(
      (affiliation) => affiliation.entity_type === entityType,
    );
    if (!item) {
      return (
        <div className="affiliation-cell">
          <span className="table-secondary">Sin registrar</span>
        </div>
      );
    }
    const incomplete =
      item.status !== 'terminated' &&
      (!item.start_date || !item.document_path);
    const missing = [
      !item.start_date ? 'falta fecha' : null,
      !item.document_path ? 'falta certificado' : null,
    ].filter(Boolean);
    return (
      <div className="affiliation-cell">
        <strong>{item.entity_name ?? ENTITY_LABELS[entityType]}</strong>
        <div className="table-secondary">
          {item.affiliation_number ?? 'Sin número'}
        </div>
        {incomplete ? (
          <>
            <span className="badge badge--rejected">Pendiente</span>
            <div className="table-secondary" style={{ color: '#b11226' }}>
              {missing.join(' · ')}
            </div>
          </>
        ) : (
          <span className={`badge badge--${item.status}`}>
            {STATUS_LABELS[item.status] ?? item.status}
          </span>
        )}
        {item.status === 'scheduled' && item.start_date && (
          <div className="table-secondary">
            Inicia el {formatDate(item.start_date)}
          </div>
        )}
        {item.document_path && (
          <div className="table-secondary">Certificado cargado</div>
        )}
        {canManage && (
          <div className="affiliation-cell-actions">
            <button
              type="button"
              className="link-button"
              onClick={() => openEdit(item)}
            >
              Editar
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <section className="panel panel--module">
      <div className="panel-header">
        <div>
          <span className="module-chip">TH · Seguridad social</span>
          <h2>Afiliaciones y desafiliaciones</h2>
          <p>
            Sincronizadas con las fechas de inicio y terminación del contrato.
            Al terminar el contrato se activa la alerta de desafiliación
            inmediata.
          </p>
        </div>
        <span className="count-pill">{grouped.length} colaboradores</span>
      </div>

      <div className="stats-grid" style={{ padding: '16px' }}>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Activas</span>
          <strong className="stat-value">{summary.active}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Colaboradores sin cuenta</span>
          <strong className="stat-value">{summary.without_account}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Pendientes por fecha/certificado</span>
          <strong className="stat-value">{summary.incomplete}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Desafiliación pendiente</span>
          <strong className="stat-value">{summary.pending}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Terminadas</span>
          <strong className="stat-value">{summary.terminated}</strong>
        </article>
      </div>

      {error && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error" onClose={() => setError(null)}>{error}</Alert>
        </div>
      )}
      {isError && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error">
            No se pudieron cargar las afiliaciones.
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => void refetch()}
            >
              Reintentar
            </button>
          </Alert>
        </div>
      )}

      {summary.without_account > 0 && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="warning">
            {summary.without_account}{' '}
            {summary.without_account === 1
              ? 'colaborador aún no tiene cuenta'
              : 'colaboradores aún no tienen cuenta'}
            . Créala en Colaboradores para que pueda subir sus documentos desde
            Mis documentos.
          </Alert>
        </div>
      )}

      {items.some((item) => item.status === 'pending_disaffiliation') && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="warning">
            Hay afiliaciones pendientes de desafiliación por terminación de
            contrato. Gestiona la desafiliación para evitar pagos indebidos.
          </Alert>
        </div>
      )}

      <div className="form-section" style={{ padding: '16px 16px 0' }}>
        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Buscar colaborador</span>
            <input
              className="input"
              placeholder="Nombre o número de documento"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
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
        </div>
        <div className="row-actions" style={{ marginTop: 8 }}>
          <span className="toolbar-summary">
            <strong>{filteredGroups.length}</strong> colaboradores
            {!showAll && filteredGroups.length > 10
              ? ' · mostrando 10'
              : ''}
          </span>
          {filteredGroups.length > 10 && (
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => setShowAll((prev) => !prev)}
            >
              {showAll
                ? 'Mostrar solo 10'
                : `Ver todos (${filteredGroups.length})`}
            </button>
          )}
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => {
              setSearch('');
              setSiteFilter('');
              setShowAll(false);
            }}
          >
            Limpiar filtros
          </button>
        </div>
      </div>

      <div className="table-wrap">
        <table className="data-table affiliation-matrix">
          <thead>
            <tr>
              <th>Colaborador</th>
              <th>Documento</th>
              <th>Sede</th>
              <th>EPS</th>
              <th>ARL</th>
              <th>Pensión</th>
              <th>Caja de compensación</th>
            </tr>
          </thead>
          <tbody>
            {visibleGroups.map((group) => (
              <tr key={group.employee_id}>
                <td>
                  <div className="table-primary">{group.employee_name}</div>
                  {!group.has_account && (
                    <>
                      <span className="badge badge--pending">Sin cuenta</span>
                      <div className="table-secondary">
                        Crea la cuenta para que suba sus documentos.
                      </div>
                    </>
                  )}
                </td>
                <td>{group.document_number ?? '—'}</td>
                <td>{group.site_name ?? '—'}</td>
                <td>{renderAffiliationCell(group, 'eps')}</td>
                <td>{renderAffiliationCell(group, 'arl')}</td>
                <td>{renderAffiliationCell(group, 'pension')}</td>
                <td>{renderAffiliationCell(group, 'compensation_fund')}</td>
              </tr>
            ))}
            {visibleGroups.length === 0 && (
              <tr>
                <td colSpan={7} className="table-empty">
                  No hay afiliaciones que coincidan con el filtro.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal
        open={Boolean(editing)}
        title="Editar afiliación"
        eyebrow={
          editing
            ? `${editing.employee_name} · ${ENTITY_LABELS[editing.entity_type] ?? editing.entity_type}`
            : undefined
        }
        onClose={() => {
          setEditing(null);
          setCertificateFile(null);
          setError(null);
        }}
      >
        <form className="form-section" onSubmit={handleSave}>
          {error && (
            <Alert tone="error" onClose={() => setError(null)}>
              {error}
            </Alert>
          )}
          <div className="form-grid form-grid--two">
            <label className="field"><span>Entidad</span>
              <input className="input" value={form.entity_name} onChange={(e) => setForm({ ...form, entity_name: e.target.value })} />
            </label>
            <label className="field"><span>Número de afiliación</span>
              <input className="input" value={form.affiliation_number} onChange={(e) => setForm({ ...form, affiliation_number: e.target.value })} />
            </label>
            <label className="field"><span>Inicio</span>
              <input className="input" type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
              <span className="field-hint">
                Si la fecha es futura, la afiliación aparecerá como programada
                y no habilitará turnos hasta esa fecha.
              </span>
            </label>
            {editing &&
            (editing.status === 'active' ||
              editing.status === 'scheduled') ? (
              <div className="field">
                <span>Fin</span>
                <p className="form-note">
                  La afiliación activa no lleva fecha de fin. Se registra
                  únicamente al desafiliar o terminar el contrato.
                </p>
              </div>
            ) : (
              <label className="field">
                <span>Fin</span>
                <input
                  className="input"
                  type="date"
                  value={form.end_date}
                  onChange={(event) =>
                    setForm({ ...form, end_date: event.target.value })
                  }
                />
              </label>
            )}
            <div className="field field--span-2">
              <span>Certificado de afiliación (PDF)</span>
              {editing?.document_path && (
                <div className="row-actions" style={{ marginBottom: 4 }}>
                  <OpenFileButton
                    bucket="employee-documents"
                    path={editing.document_path}
                    label="Ver certificado"
                    onError={setError}
                  />
                </div>
              )}
              <input
                className="input"
                type="file"
                accept="application/pdf"
                onChange={(event) =>
                  setCertificateFile(event.target.files?.[0] ?? null)
                }
              />
              <span className="field-hint">
                Sin fecha de afiliación o sin certificado, la afiliación queda
                marcada como pendiente en rojo.
              </span>
            </div>
            <label className="field field--span-2"><span>Notas</span>
              <textarea className="input textarea" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </label>
          </div>
          <div className="form-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={() => {
                setEditing(null);
                setCertificateFile(null);
                setError(null);
              }}
            >
              Cancelar
            </button>
            {editing && editing.status !== 'terminated' && (
              <button
                type="button"
                className="button button--ghost"
                disabled={terminating}
                onClick={() => void handleTerminate(editing)}
              >
                {terminating ? 'Desafiliando…' : 'Desafiliar'}
              </button>
            )}
            <button
              type="submit"
              className="button button--primary"
              disabled={updating || uploadingCertificate}
            >
              {updating || uploadingCertificate ? 'Guardando…' : 'Guardar'}
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
