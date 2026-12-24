import { confirmAction } from '../../lib/confirm';
import { useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { queryErrorMessage } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { FullScreenView } from '../../components/FullScreenView';
import { Alert } from '../../components/Alert';
import {
  useCreateUploadUrlMutation,
  useAssignAffiliationMutation,
  useGetAffiliationsQuery,
  useGetCompanyArlContractsQuery,
  useGetEmployeesQuery,
  useGetTenantSitesQuery,
  useTerminateAffiliationMutation,
  useUpdateAffiliationMutation,
  type Affiliation,
} from '../api/tenantApi';
import {
  CompanyArlContractCard,
  type CompanyArlContractCardHandle,
} from './CompanyArlContractCard';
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

const EMPTY_LIST: never[] = [];

type AffiliationFilter =
  | 'all'
  | 'affiliated'
  | 'terminated'
  | 'pending'
  | 'mixed';

const AFFILIATION_FILTERS: Array<{
  id: AffiliationFilter;
  label: string;
  title: string;
}> = [
  {
    id: 'all',
    label: 'Todos',
    title: 'Todos los colaboradores con afiliaciones registradas.',
  },
  {
    id: 'affiliated',
    label: 'Afiliados',
    title:
      'Colaboradores con al menos una afiliación activa o programada.',
  },
  {
    id: 'terminated',
    label: 'Desafiliados',
    title:
      'Colaboradores cuyas afiliaciones registradas están todas terminadas.',
  },
  {
    id: 'pending',
    label: 'Pendientes',
    title: 'Colaboradores con alguna desafiliación pendiente.',
  },
  {
    id: 'mixed',
    label: 'Mixtos',
    title:
      'Colaboradores con afiliaciones activas y afiliaciones terminadas al mismo tiempo.',
  },
];

const EMPTY_FILTER_LABELS: Record<AffiliationFilter, string> = {
  all: 'No hay afiliaciones que coincidan con el filtro.',
  affiliated:
    'No hay colaboradores con afiliaciones activas o programadas para este filtro.',
  terminated:
    'No hay colaboradores con todas sus afiliaciones terminadas para este filtro.',
  pending:
    'No hay colaboradores con desafiliaciones pendientes para este filtro.',
  mixed:
    'No hay colaboradores con afiliaciones activas y terminadas para este filtro.',
};

interface AffiliationGroupState {
  active: number;
  pending: number;
  terminated: number;
  registered: number;
  hasActive: boolean;
  hasPending: boolean;
  hasTerminated: boolean;
  fullyTerminated: boolean;
  isMixed: boolean;
}

function affiliationGroupState(group: {
  affiliations: Affiliation[];
}): AffiliationGroupState {
  const active = group.affiliations.filter(
    (item) => item.status === 'active' || item.status === 'scheduled',
  ).length;
  const pending = group.affiliations.filter(
    (item) => item.status === 'pending_disaffiliation',
  ).length;
  const terminated = group.affiliations.filter(
    (item) => item.status === 'terminated',
  ).length;
  const registered = group.affiliations.length;
  return {
    active,
    pending,
    terminated,
    registered,
    hasActive: active > 0,
    hasPending: pending > 0,
    hasTerminated: terminated > 0,
    fullyTerminated: registered > 0 && terminated === registered,
    isMixed: active > 0 && terminated > 0,
  };
}

export function TenantAffiliationsPage() {
  const context = useAppSelector((state) => state.auth.context);
  const [searchParams, setSearchParams] = useSearchParams();
  const { data, isError, refetch } = useGetAffiliationsQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });
  const { data: companyArlData } = useGetCompanyArlContractsQuery();
  const companyArl = companyArlData?.current ?? null;
  const { data: employeesData } = useGetEmployeesQuery({});
  const { data: sitesData } = useGetTenantSitesQuery();
  const [updateAffiliation, { isLoading: updating }] =
    useUpdateAffiliationMutation();
  const [assignAffiliation, { isLoading: assigningArl }] =
    useAssignAffiliationMutation();
  const [createUploadUrl, { isLoading: uploadingCertificate }] =
    useCreateUploadUrlMutation();
  const [terminateAffiliation, { isLoading: terminating }] =
    useTerminateAffiliationMutation();

  const [editing, setEditing] = useState<Affiliation | null>(null);
  const [arlOpen, setArlOpen] = useState(
    () => searchParams.get('action') === 'arl',
  );
  const [arlForm, setArlForm] = useState(() => ({
    employee_id: '',
    entity_name: '',
    affiliation_number: '',
    start_date: new Date().toISOString().slice(0, 10),
    notes: '',
  }));
  const [arlFile, setArlFile] = useState<File | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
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
  const [affiliationFilter, setAffiliationFilter] =
    useState<AffiliationFilter>('all');
  const [showAll, setShowAll] = useState(false);

  const canManage =
    (context?.permissions.includes('employee.update') ?? false) &&
    !context?.read_only;
  const canManageCompanyArl =
    !context?.read_only &&
    ((context?.permissions.includes('employee.update') ?? false) ||
      (context?.permissions.includes('sst.manage') ?? false));
  const companyArlRef = useRef<CompanyArlContractCardHandle>(null);

  const items = data?.items ?? EMPTY_LIST;
  const employees = employeesData?.items ?? EMPTY_LIST;
  const activeEmployees = employees.filter(
    (employee) =>
      employee.employment_status !== 'terminated' &&
      employee.employment_status !== 'inactive',
  );
  const sites = sitesData?.items ?? EMPTY_LIST;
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
  const filterCounts = useMemo(() => {
    const counts: Record<AffiliationFilter, number> = {
      all: grouped.length,
      affiliated: 0,
      terminated: 0,
      pending: 0,
      mixed: 0,
    };
    for (const group of grouped) {
      const state = affiliationGroupState(group);
      if (state.hasActive) counts.affiliated += 1;
      if (state.fullyTerminated) counts.terminated += 1;
      if (state.hasPending) counts.pending += 1;
      if (state.isMixed) counts.mixed += 1;
    }
    return counts;
  }, [grouped]);
  const filteredGroups = useMemo(() => {
    const term = search.trim().toLowerCase();
    return grouped.filter((group) => {
      const state = affiliationGroupState(group);
      if (affiliationFilter === 'affiliated' && !state.hasActive) return false;
      if (affiliationFilter === 'terminated' && !state.fullyTerminated) {
        return false;
      }
      if (affiliationFilter === 'pending' && !state.hasPending) return false;
      if (affiliationFilter === 'mixed' && !state.isMixed) return false;
      const matchesSearch =
        !term ||
        group.employee_name.toLowerCase().includes(term) ||
        (group.document_number ?? '').toLowerCase().includes(term);
      return matchesSearch && (!siteFilter || group.site_id === siteFilter);
    });
  }, [affiliationFilter, grouped, search, siteFilter]);
  const visibleGroups = showAll
    ? filteredGroups
    : filteredGroups.slice(0, 10);
  const arlCoverage = grouped.filter((group) =>
    group.affiliations.some(
      (item) =>
        item.entity_type === 'arl' &&
        (item.status === 'active' || item.status === 'scheduled'),
    ),
  ).length;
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
      !await confirmAction(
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

  function openArlAssignment() {
    setArlForm({
      employee_id: '',
      entity_name: companyArl?.provider_name ?? '',
      affiliation_number: '',
      start_date: new Date().toISOString().slice(0, 10),
      notes: '',
    });
    setArlFile(null);
    setError(null);
    setNotice(null);
    setArlOpen(true);
  }

  function closeArlAssignment() {
    setArlOpen(false);
    setArlFile(null);
    setError(null);
    if (searchParams.has('action')) {
      const next = new URLSearchParams(searchParams);
      next.delete('action');
      setSearchParams(next, { replace: true });
    }
  }

  async function handleAssignArl(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!arlForm.employee_id) {
      setError('Selecciona el colaborador al que se asignará la ARL.');
      return;
    }
    if (!arlForm.entity_name.trim()) {
      setError('Escribe el nombre de la ARL.');
      return;
    }
    try {
      let documentPath: string | null = null;
      if (arlFile) {
        if (arlFile.type !== 'application/pdf') {
          setError('El soporte de ARL debe ser un PDF.');
          return;
        }
        if (arlFile.size > 10 * 1024 * 1024) {
          setError('El soporte supera el límite de 10 MB.');
          return;
        }
        const upload = await createUploadUrl({
          purpose: 'affiliation_certificate',
          employee_id: arlForm.employee_id,
          file_name: arlFile.name,
          mime_type: 'application/pdf',
          size_bytes: arlFile.size,
        }).unwrap();
        await uploadFileToSignedUrl(upload, arlFile);
        documentPath = upload.path;
      }
      await assignAffiliation({
        employee_id: arlForm.employee_id,
        entity_type: 'arl',
        entity_name: arlForm.entity_name.trim(),
        affiliation_number: arlForm.affiliation_number.trim() || null,
        start_date: arlForm.start_date || undefined,
        document_path: documentPath,
        notes: arlForm.notes.trim() || null,
      }).unwrap();
      setArlOpen(false);
      setNotice(
        'ARL asignada. Si había una ARL anterior, quedó cerrada en el historial.',
      );
    } catch (err) {
      setError(queryErrorMessage(err, 'No se pudo asignar la ARL.'));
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
        <div className="row-actions affiliations-header-actions">
          <div className="affiliations-arl-actions">
            {canManage && (
              <button
                type="button"
                className="button button--primary button--small"
                onClick={openArlAssignment}
              >
                Asignar ARL a trabajador
              </button>
            )}
            {canManageCompanyArl && (
              <button
                type="button"
                className="button button--primary button--small"
                onClick={() => companyArlRef.current?.openForm()}
              >
                Asignar ARL a empresa
              </button>
            )}
          </div>
          <span className="count-pill">{grouped.length} colaboradores</span>
          <Link
            to="/app/sst"
            className="button button--ghost button--small"
          >
            Ciclo SG-SST
          </Link>
          <Link
            to="/app/sst?seccion=mapa"
            className="button button--ghost button--small"
          >
            Mapa PHVA
          </Link>
        </div>
      </div>

      <CompanyArlContractCard ref={companyArlRef} showStandardLink hideAction />

      <div className="stats-grid" style={{ padding: '16px' }}>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Afiliaciones activas</span>
          <strong className="stat-value">{summary.active}</strong>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Cobertura ARL</span>
          <strong className="stat-value">
            {arlCoverage}/{grouped.length}
          </strong>
          <span className="stat-hint">Colaboradores con ARL activa</span>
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
          <span className="stat-label">Afiliaciones terminadas</span>
          <strong className="stat-value">{summary.terminated}</strong>
        </article>
      </div>

      {error && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error" onClose={() => setError(null)}>{error}</Alert>
        </div>
      )}
      {notice && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="success" onClose={() => setNotice(null)}>
            {notice}
          </Alert>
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
        <div
          className="affiliation-filter-row"
          role="group"
          aria-label="Filtrar por estado de afiliación"
        >
          {AFFILIATION_FILTERS.map((filter) => (
            <button
              key={filter.id}
              type="button"
              className={`affiliation-filter${
                affiliationFilter === filter.id
                  ? ' affiliation-filter--active'
                  : ''
              }`}
              aria-pressed={affiliationFilter === filter.id}
              title={filter.title}
              onClick={() => {
                setAffiliationFilter(filter.id);
                setShowAll(false);
              }}
            >
              {filter.label}
              <span className="affiliation-filter__count">
                {filterCounts[filter.id]}
              </span>
            </button>
          ))}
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
              setAffiliationFilter('all');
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
                  {EMPTY_FILTER_LABELS[affiliationFilter]}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <FullScreenView
        open={arlOpen}
        title="Asignar o cambiar ARL"
        eyebrow="Seguridad social · ARL"
        onClose={() => {
          closeArlAssignment();
        }}
      >
        <form className="form-section" onSubmit={handleAssignArl}>
          {error && (
            <Alert tone="error" onClose={() => setError(null)}>
              {error}
            </Alert>
          )}
          <Alert tone="info" title="Cómo funciona el cambio de ARL">
            Si el colaborador ya tiene una ARL activa, se cierra en el historial
            y se crea la nueva. Los soportes anteriores no se borran.
          </Alert>
          {companyArl && (
            <Alert tone="info">
              ARL de la empresa: <strong>{companyArl.provider_name}</strong>{' '}
              (contrato {companyArl.contract_number}). Se usa como referencia
              para la nueva afiliación del trabajador.
            </Alert>
          )}
          <div className="form-grid form-grid--two">
            <label className="field">
              <span>Colaborador *</span>
              <select
                className="input"
                value={arlForm.employee_id}
                onChange={(event) =>
                  setArlForm({ ...arlForm, employee_id: event.target.value })
                }
              >
                <option value="">Selecciona un colaborador</option>
                {activeEmployees.map((employee) => (
                  <option key={employee.id} value={employee.id}>
                    {employee.first_name} {employee.last_name ?? ''} ·{' '}
                    {employee.document_number}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>ARL *</span>
              <input
                className="input"
                list="arl-providers"
                value={arlForm.entity_name}
                onChange={(event) =>
                  setArlForm({ ...arlForm, entity_name: event.target.value })
                }
                placeholder="Ej.: ARL Sura"
              />
              <datalist id="arl-providers">
                {companyArl && (
                  <option value={companyArl.provider_name}>
                    ARL de la empresa
                  </option>
                )}
                <option value="ARL Sura" />
                <option value="ARL Positiva" />
                <option value="ARL Colmena" />
                <option value="ARL Bolívar" />
                <option value="AXA Colpatria ARL" />
                <option value="Seguros del Estado ARL" />
                <option value="ARL Liberty" />
                <option value="ARL Mapfre" />
              </datalist>
            </label>
            <label className="field">
              <span>Número de afiliación</span>
              <input
                className="input"
                value={arlForm.affiliation_number}
                onChange={(event) =>
                  setArlForm({
                    ...arlForm,
                    affiliation_number: event.target.value,
                  })
                }
              />
            </label>
            <label className="field">
              <span>Inicio de vigencia</span>
              <input
                className="input"
                type="date"
                value={arlForm.start_date}
                onChange={(event) =>
                  setArlForm({ ...arlForm, start_date: event.target.value })
                }
              />
            </label>
          </div>
          <label className="field">
            <span>Soporte PDF de la ARL</span>
            <input
              className="input"
              type="file"
              accept="application/pdf"
              onChange={(event) =>
                setArlFile(event.target.files?.[0] ?? null)
              }
            />
            <span className="field-hint">
              Opcional. Se guarda como certificado de afiliación del
              colaborador.
            </span>
          </label>
          <label className="field">
            <span>Notas del cambio</span>
            <textarea
              className="input"
              rows={3}
              value={arlForm.notes}
              onChange={(event) =>
                setArlForm({ ...arlForm, notes: event.target.value })
              }
              placeholder="Ej.: cambio de ARL por renovación de póliza."
            />
          </label>
          <div className="form-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={closeArlAssignment}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="button button--primary"
              disabled={assigningArl || uploadingCertificate}
            >
              {assigningArl || uploadingCertificate
                ? 'Guardando…'
                : 'Guardar ARL'}
            </button>
          </div>
        </form>
      </FullScreenView>

      <FullScreenView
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
      </FullScreenView>
    </section>
  );
}
