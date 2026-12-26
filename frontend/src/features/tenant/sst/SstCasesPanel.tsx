import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Alert } from '../../../components/Alert';
import { formatDateTime } from '../../../lib/format';
import { OpenFileButton } from '../OpenFileButton';
import {
  useGetSstCasesQuery,
  useGetTenantSitesQuery,
  type SstCase,
  type SstCaseArea,
  type SstCaseFilters,
  type SstCasePriority,
  type SstCaseStatus,
} from '../../api/tenantApi';
import {
  CASE_AREA_ORDER,
  CASE_PRIORITY_LABELS,
  CASE_STATUS_LABELS,
  areaLabel,
  categoryLabel,
  priorityLabel,
  priorityTone,
  statusLabel,
  statusTone,
} from './sstCaseLabels';

function requesterName(item: SstCase): string {
  return (
    item.requester_employee_name?.trim() ||
    item.requester_name?.trim() ||
    'Solicitante sin nombre'
  );
}

function openCases(items: SstCase[]): SstCase[] {
  return items.filter(
    (item) => item.status !== 'closed' && item.status !== 'cancelled',
  );
}

interface SstCasesPanelProps {
  compact?: boolean;
  title?: string;
  initialArea?: SstCaseArea;
  initialSiteId?: string;
}

export function SstCasesPanel({
  compact = false,
  title = 'Casos por áreas',
  initialArea,
  initialSiteId,
}: SstCasesPanelProps) {
  const navigate = useNavigate();
  const summaryQuery = useGetSstCasesQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });
  const { data: sitesData } = useGetTenantSitesQuery();
  const [filters, setFilters] = useState<SstCaseFilters>({
    ...(initialArea ? { area: initialArea } : {}),
    ...(initialSiteId ? { site_id: initialSiteId } : {}),
  });
  const listQuery = useGetSstCasesQuery(filters, {
    refetchOnMountOrArgChange: true,
  });
  const [search, setSearch] = useState('');

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    setFilters((current) => {
      const next = { ...current };
      if (initialArea) next.area = initialArea;
      if (initialSiteId) next.site_id = initialSiteId;
      return next;
    });
  }, [initialArea, initialSiteId]);

  const allCases = useMemo(
    () => summaryQuery.data?.items ?? [],
    [summaryQuery.data?.items],
  );
  const cases = listQuery.data?.items ?? [];
  const activeCases = openCases(allCases);

  const areaCounts = useMemo(() => {
    return CASE_AREA_ORDER.map((area) => {
      const items = allCases.filter((item) => item.current_area === area);
      return {
        area,
        total: items.length,
        open: items.filter(
          (item) => item.status !== 'closed' && item.status !== 'cancelled',
        ).length,
      };
    });
  }, [allCases]);

  function openCreate() {
    const area = filters.area ? `&area=${filters.area}` : '';
    navigate(`/app/sst/comunicacion?vista=casos&caso=nuevo${area}`);
  }

  function openCase(id: string) {
    navigate(`/app/sst/comunicacion?vista=casos&caso=${id}`);
  }

  function applySearch(event: React.FormEvent) {
    event.preventDefault();
    setFilters((current) => ({
      ...current,
      search: search.trim() || undefined,
    }));
  }

  function clearFilters() {
    setSearch('');
    setFilters({});
  }

  if (compact) {
    return (
      <section className="sst-cases-panel sst-cases-panel--compact">
        <div className="form-section-heading">
          <div>
            <span className="eyebrow">GLPI · Mesa de ayuda por áreas</span>
            <h3>{title}</h3>
            <p>
              Reporta una situación y el caso se remite al área que puede
              resolverla: SST, TIC, Mantenimiento, Activos fijos o Compras.
            </p>
          </div>
          <div className="sst-cases-compact-actions">
            <span className="badge badge--none">
              {activeCases.length} abierto(s)
            </span>
            <Link
              to="/app/sst/comunicacion?vista=casos"
              className="button button--primary button--small"
            >
              Abrir bandeja
            </Link>
          </div>
        </div>
        <div className="sst-cases-area-summary">
          {areaCounts.map((item) => (
            <Link
              key={item.area}
              to={`/app/sst/comunicacion?vista=casos&area=${item.area}`}
              className={`sst-cases-area-chip sst-cases-area-chip--${item.area}`}
            >
              <span>{areaLabel(item.area)}</span>
              <strong>{item.open}</strong>
              <small>abiertos de {item.total}</small>
            </Link>
          ))}
        </div>
        {summaryQuery.isError ? (
          <Alert tone="error">
            No se pudieron cargar los casos. Revisa tu sesión e intenta de nuevo.
          </Alert>
        ) : summaryQuery.isLoading ? (
          <p className="table-secondary">Cargando casos…</p>
        ) : activeCases.length === 0 ? (
          <p className="table-secondary">
            No hay casos abiertos. El canal queda disponible para nuevos
            reportes.
          </p>
        ) : (
          <ul className="sst-cases-compact-list">
            {activeCases.slice(0, 4).map((item) => (
              <li key={item.id} className="sst-cases-compact-row">
                <Link
                  to={`/app/sst/comunicacion?vista=casos&caso=${item.id}`}
                  className="sst-cases-compact-item"
                >
                  <span
                    className={`badge badge--${priorityTone(item.priority)}`}
                  >
                    {priorityLabel(item.priority)}
                  </span>
                  <strong>{item.title}</strong>
                  <span className="table-secondary">
                    {item.case_number} · {areaLabel(item.current_area)} ·{' '}
                    {statusLabel(item.status)}
                  </span>
                  <span className="sst-cases-compact-item__cta" aria-hidden="true">
                    Ver caso →
                  </span>
                </Link>
                {item.photo_path && (
                  <OpenFileButton
                    bucket="sst-evidence"
                    path={item.photo_path}
                    label="Ver foto"
                    className="button button--ghost button--small sst-cases-photo-button"
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    );
  }

  return (
    <section className="sst-cases-panel">
      <div className="form-section-heading">
        <div>
          <span className="eyebrow">GLPI · Mesa de ayuda por áreas</span>
          <h3>{title}</h3>
          <p>
            Cada caso conserva su número, solicitante, foto, comentarios y la
            ruta completa entre áreas. Una silla dañada puede pasar de SST a
            Mantenimiento, luego a Activos fijos y finalmente a Compras.
          </p>
        </div>
        <div className="row-actions">
          <button
            type="button"
            className="button button--primary button--small"
            onClick={openCreate}
          >
            Nuevo caso
          </button>
        </div>
      </div>

      <div className="sst-cases-area-summary">
        {areaCounts.map((item) => (
          <button
            type="button"
            key={item.area}
            className={`sst-cases-area-chip sst-cases-area-chip--${item.area}${
              filters.area === item.area ? ' is-active' : ''
            }`}
            onClick={() =>
              setFilters((current) => ({
                ...current,
                area: current.area === item.area ? undefined : item.area,
              }))
            }
          >
            <span>{areaLabel(item.area)}</span>
            <strong>{item.open}</strong>
            <small>abiertos de {item.total}</small>
          </button>
        ))}
      </div>

      <div className="sst-cases-toolbar">
        <form className="sst-cases-search" onSubmit={applySearch}>
          <input
            className="input"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar por número, título o activo"
            aria-label="Buscar casos"
          />
          <button type="submit" className="button button--ghost button--small">
            Buscar
          </button>
        </form>
        <label className="field field--compact">
          <span>Estado</span>
          <select
            className="input"
            value={filters.status ?? ''}
            onChange={(event) =>
              setFilters((current) => ({
                ...current,
                status: (event.target.value || undefined) as
                  | SstCaseStatus
                  | undefined,
              }))
            }
          >
            <option value="">Todos</option>
            {Object.entries(CASE_STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="field field--compact">
          <span>Prioridad</span>
          <select
            className="input"
            value={filters.priority ?? ''}
            onChange={(event) =>
              setFilters((current) => ({
                ...current,
                priority: (event.target.value || undefined) as
                  | SstCasePriority
                  | undefined,
              }))
            }
          >
            <option value="">Todas</option>
            {Object.entries(CASE_PRIORITY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="field field--compact">
          <span>Sede</span>
          <select
            className="input"
            value={filters.site_id ?? ''}
            onChange={(event) =>
              setFilters((current) => ({
                ...current,
                site_id: event.target.value || undefined,
              }))
            }
          >
            <option value="">Todas</option>
            {(sitesData?.items ?? []).map((site) => (
              <option key={site.id} value={site.id}>
                {site.name}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="button button--ghost button--small"
          onClick={clearFilters}
        >
          Limpiar filtros
        </button>
      </div>

      {listQuery.isLoading ? (
        <p className="table-secondary">Cargando casos…</p>
      ) : listQuery.isError ? (
        <Alert tone="error">
          No se pudieron cargar los casos. Revisa tu sesión e intenta de nuevo.
        </Alert>
      ) : cases.length === 0 ? (
        <p className="table-secondary">
          No hay casos con estos filtros. Crea uno nuevo o limpia los filtros.
        </p>
      ) : (
        <div className="table-wrap" tabIndex={0}>
          <table className="data-table sst-cases-table">
            <thead>
              <tr>
                <th>Caso</th>
                <th>Título</th>
                <th>Área actual</th>
                <th>Prioridad</th>
                <th>Estado</th>
                <th>Solicitante</th>
                <th>Foto</th>
                <th>Actualizado</th>
              </tr>
            </thead>
            <tbody>
              {cases.map((item) => (
                <tr
                  key={item.id}
                  tabIndex={0}
                  role="button"
                  onClick={() => openCase(item.id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      openCase(item.id);
                    }
                  }}
                >
                  <td>
                    <strong>{item.case_number}</strong>
                    <span className="table-secondary">
                      {categoryLabel(item.category)}
                    </span>
                  </td>
                  <td>
                    <strong>{item.title}</strong>
                    <span className="table-secondary">
                      {item.asset_name ?? item.site_name ?? 'Sin activo'}
                    </span>
                  </td>
                  <td>
                    <span
                      className={`sst-case-area-badge sst-case-area-badge--${item.current_area}`}
                    >
                      {areaLabel(item.current_area)}
                    </span>
                  </td>
                  <td>
                    <span
                      className={`badge badge--${priorityTone(item.priority)}`}
                    >
                      {priorityLabel(item.priority)}
                    </span>
                  </td>
                  <td>
                    <span
                      className={`badge badge--${statusTone(item.status)}`}
                    >
                      {statusLabel(item.status)}
                    </span>
                  </td>
                  <td>{requesterName(item)}</td>
                  <td>
                    {item.photo_path ? (
                      <OpenFileButton
                        bucket="sst-evidence"
                        path={item.photo_path}
                        label="Ver foto"
                        className="button button--ghost button--small"
                      />
                    ) : (
                      <span className="table-secondary">Sin foto</span>
                    )}
                  </td>
                  <td>{formatDateTime(item.updated_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
