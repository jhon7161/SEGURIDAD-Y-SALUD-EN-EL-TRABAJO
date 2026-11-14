import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
} from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom';
import {
  useGetSstSelfAssessmentQuery,
  type SstSelfAssessmentCycle,
  type SstSelfAssessmentItem,
  type SstSelfAssessmentItemStatus,
} from '../../api/tenantApi';
import { TenantCommitteesPage } from '../TenantCommitteesPage';
import { TenantHygienePage } from '../TenantHygienePage';
import { SstDomainIcon } from './SstDomainIcon';
import { StandardWorkspace } from './StandardWorkspacePage';
import { STANDARD_GUIDANCE_BY_CODE } from './standardGuidance.generated';
import { TenantSstMeasurementsPage } from './TenantSstMeasurementsPage';
import {
  CYCLE_LABELS,
  CYCLE_SHORT,
  DOMAIN_STATUS_META,
  SST_DOMAIN_BY_ID,
  STANDARD_DEFINITION_BY_CODE,
  getDomainStats,
  subgroupLabel,
  subgroupPrefix,
  type SstDomain,
} from './sstDomains';

type StatusFilter = 'all' | SstSelfAssessmentItemStatus;
type CycleFilter = 'all' | SstSelfAssessmentCycle;

const INLINE_TOOLS: Record<
  string,
  { label: string; component: ComponentType }
> = {
  '/app/sst/personas/comites': {
    label: 'Comités y elecciones',
    component: TenantCommitteesPage,
  },
  '/app/sst/riesgos/higiene': {
    label: 'Higiene ocupacional y mediciones ambientales',
    component: TenantHygienePage,
  },
  '/app/sst/cumplimiento/mediciones': {
    label: 'Indicadores 3.3',
    component: TenantSstMeasurementsPage,
  },
};

const STATUS_FILTERS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'Todos' },
  { value: 'compliant', label: 'Cumple' },
  { value: 'partial', label: 'Parcial' },
  { value: 'non_compliant', label: 'No cumple' },
  { value: 'pending', label: 'Pendiente' },
  { value: 'not_applicable', label: 'No aplica' },
];

const CYCLE_FILTERS: Array<{ value: CycleFilter; label: string }> = [
  { value: 'all', label: 'Todos los ciclos' },
  { value: 'planear', label: 'Planear' },
  { value: 'hacer', label: 'Hacer' },
  { value: 'verificar', label: 'Verificar' },
  { value: 'actuar', label: 'Actuar' },
];

interface DomainStandard {
  code: string;
  title: string;
  status: SstSelfAssessmentItemStatus;
  cycle: SstSelfAssessmentCycle | null;
  purpose: string;
}

interface DomainStandardGroup {
  prefix: string;
  label: string;
  items: DomainStandard[];
}

function groupStandards(
  domain: SstDomain,
  itemsByCode: Map<string, SstSelfAssessmentItem>,
  query: string,
  statusFilter: StatusFilter,
  cycleFilter: CycleFilter,
): DomainStandardGroup[] {
  const normalized = query.trim().toLowerCase();
  const groups = new Map<string, DomainStandard[]>();
  for (const code of domain.standards) {
    const item = itemsByCode.get(code);
    const definition = STANDARD_DEFINITION_BY_CODE.get(code);
    const title = item?.title ?? definition?.title ?? code;
    const status = item?.status ?? 'pending';
    const cycle = item?.cycle ?? null;
    if (
      normalized &&
      !code.toLowerCase().includes(normalized) &&
      !title.toLowerCase().includes(normalized)
    ) {
      continue;
    }
    if (statusFilter !== 'all' && status !== statusFilter) continue;
    if (cycleFilter !== 'all' && cycle !== cycleFilter) continue;
    const prefix = subgroupPrefix(code);
    const list = groups.get(prefix) ?? [];
    list.push({
      code,
      title,
      status,
      cycle,
      purpose:
        STANDARD_GUIDANCE_BY_CODE.get(code)?.purpose ??
        'Revisa la evidencia, el historial y el estado del estándar.',
    });
    groups.set(prefix, list);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
    .map(([prefix, items]) => ({
      prefix,
      label: subgroupLabel(prefix),
      items,
    }));
}

export function TenantSstDomainPage() {
  const { domainId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const domain = domainId ? SST_DOMAIN_BY_ID.get(domainId) : undefined;
  const year = new Date().getFullYear();
  const { data: assessment, isLoading } = useGetSstSelfAssessmentQuery({ year });
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [cycleFilter, setCycleFilter] = useState<CycleFilter>('all');
  const [expandedGroups, setExpandedGroups] = useState<string[]>([]);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [selectedStandard, setSelectedStandard] = useState<string | null>(null);
  const [selectedTool, setSelectedTool] = useState<string | null>(null);
  const returnScrollRef = useRef(0);

  useEffect(() => {
    setSelectedStandard(null);
    setSelectedTool(null);
  }, [domain?.id]);

  useEffect(() => {
    if (!selectedStandard && !selectedTool) return;
    const frame = window.requestAnimationFrame(() => {
      document
        .getElementById('sst-domain-workspace')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [selectedStandard, selectedTool]);

  useEffect(() => {
    if (!domain) return;
    try {
      setToolsOpen(
        window.sessionStorage.getItem(`vamostio-sst-tools-${domain.id}`) ===
          'open',
      );
      const raw = window.sessionStorage.getItem(
        `vamostio-sst-groups-${domain.id}`,
      );
      const saved = raw ? (JSON.parse(raw) as unknown) : [];
      setExpandedGroups(
        Array.isArray(saved)
          ? saved.filter((item): item is string => typeof item === 'string')
          : [],
      );
    } catch {
      setToolsOpen(false);
      setExpandedGroups([]);
    }
  }, [domain]);

  useEffect(() => {
    if (!domain) return;
    if (location.hash === '#herramientas') {
      setToolsOpen(true);
      try {
        window.sessionStorage.setItem(
          `vamostio-sst-tools-${domain.id}`,
          'open',
        );
      } catch {
        // El estado se conserva en memoria aunque el navegador bloquee storage.
      }
    } else if (location.hash.startsWith('#grupo-')) {
      const prefix = location.hash
        .slice('#grupo-'.length)
        .replace('-', '.');
      setExpandedGroups((current) => {
        if (current.includes(prefix)) return current;
        const next = [...current, prefix];
        try {
          window.sessionStorage.setItem(
            `vamostio-sst-groups-${domain.id}`,
            JSON.stringify(next),
          );
        } catch {
          // El estado se conserva en memoria aunque el navegador bloquee storage.
        }
        return next;
      });
    }
  }, [domain, location.hash]);

  const itemsByCode = useMemo(
    () => new Map(assessment?.items.map((item) => [item.code, item]) ?? []),
    [assessment?.items],
  );
  const stats = useMemo(
    () => (domain ? getDomainStats(domain, itemsByCode) : null),
    [domain, itemsByCode],
  );
  const subgroups = useMemo(() => {
    if (!domain) return [];
    const counts = new Map<string, number>();
    for (const code of domain.standards) {
      const prefix = subgroupPrefix(code);
      counts.set(prefix, (counts.get(prefix) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
      .map(([prefix, count]) => ({
        prefix,
        label: subgroupLabel(prefix),
        count,
        codes: domain.standards.filter(
          (code) => subgroupPrefix(code) === prefix,
        ),
      }));
  }, [domain]);
  const groups = useMemo(
    () =>
      domain
        ? groupStandards(
            domain,
            itemsByCode,
            query,
            statusFilter,
            cycleFilter,
          )
        : [],
    [cycleFilter, domain, itemsByCode, query, statusFilter],
  );
  const hasFilters =
    query.trim().length > 0 ||
    statusFilter !== 'all' ||
    cycleFilter !== 'all';
  const visibleSubgroups = hasFilters
    ? subgroups.filter((group) =>
        groups.some((visibleGroup) => visibleGroup.prefix === group.prefix),
      )
    : subgroups;
  const totalVisible = groups.reduce(
    (total, group) => total + group.items.length,
    0,
  );

  function clearFilters() {
    setQuery('');
    setStatusFilter('all');
    setCycleFilter('all');
  }

  function persistGroups(next: string[]) {
    if (!domain) return;
    try {
      window.sessionStorage.setItem(
        `vamostio-sst-groups-${domain.id}`,
        JSON.stringify(next),
      );
    } catch {
      // El estado se conserva en memoria aunque el navegador bloquee storage.
    }
  }

  function expandGroup(prefix: string) {
    setExpandedGroups((current) => {
      if (current.includes(prefix)) return current;
      const next = [...current, prefix];
      persistGroups(next);
      return next;
    });
  }

  function toggleGroup(prefix: string) {
    setExpandedGroups((current) => {
      const next = current.includes(prefix)
        ? current.filter((item) => item !== prefix)
        : [...current, prefix];
      persistGroups(next);
      return next;
    });
  }

  function openStandard(code: string) {
    returnScrollRef.current = window.scrollY;
    setSelectedTool(null);
    setSelectedStandard(code);
  }

  function openTool(to: string) {
    returnScrollRef.current = window.scrollY;
    setSelectedStandard(null);
    setSelectedTool(to);
  }

  function closeWorkspace() {
    setSelectedStandard(null);
    setSelectedTool(null);
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: returnScrollRef.current, behavior: 'auto' });
    });
  }

  function toggleTools() {
    const next = !toolsOpen;
    setToolsOpen(next);
    if (domain) {
      try {
        window.sessionStorage.setItem(
          `vamostio-sst-tools-${domain.id}`,
          next ? 'open' : 'closed',
        );
      } catch {
        // El estado se conserva en memoria aunque el navegador bloquee storage.
      }
    }
    navigate(
      {
        pathname: location.pathname,
        search: location.search,
        hash: next ? '#herramientas' : '',
      },
      { replace: true },
    );
  }

  const InlineTool = selectedTool
    ? INLINE_TOOLS[selectedTool]?.component
    : null;

  if (!domain || !stats) {
    return (
      <section className="panel panel--module sst-domain-page">
        <div className="sst-domain-empty">
          <span className="eyebrow">Dominio SST</span>
          <h1>Dominio no encontrado</h1>
          <p>El dominio que buscas no existe o cambió de nombre.</p>
          <Link className="button button--primary" to="/app/sst">
            Volver al tablero
          </Link>
        </div>
      </section>
    );
  }

  const scoreStyle = { '--domain-score': stats.pct } as CSSProperties;

  return (
    <section className="panel panel--module sst-domain-page">
      <div className="sst-domain-hero">
        <div className="sst-domain-hero__back">
          <Link to="/app/sst">← Volver al tablero SST</Link>
          <span className="sst-domain-hero__crumb">
            {domain.title} · Estándares del dominio
          </span>
          <span>{year}</span>
        </div>

        <div className="sst-domain-hero__body">
          <div className="sst-domain-hero__icon">
            <SstDomainIcon name={domain.icon} size={38} />
          </div>
          <div className="sst-domain-hero__copy">
            <span className="eyebrow">Dominio SST · {domain.id}</span>
            <h1>{domain.title}</h1>
            <p>{domain.description}</p>
            {!selectedStandard &&
              !selectedTool &&
              visibleSubgroups.length > 0 && (
            <div
              className="sst-domain-hero__quick-links"
              aria-label="Secciones del dominio"
            >
              {visibleSubgroups.map((group) => (
                <a
                  key={group.prefix}
                  href={`#grupo-${group.prefix.replace('.', '-')}`}
                  className="button button--ghost button--small"
                  onClick={(event) => {
                    if (group.codes.length === 1) {
                      event.preventDefault();
                      openStandard(group.codes[0]!);
                      return;
                    }
                    expandGroup(group.prefix);
                  }}
                >
                  <span className="sst-domain-hero__quick-code">
                    {group.prefix}
                  </span>
                  {group.label}
                  <span className="sst-domain-hero__quick-count">
                    {group.count}
                  </span>
                </a>
              ))}
            </div>
            )}
          </div>
          <div className="sst-domain-score" style={scoreStyle}>
            <div className="sst-domain-score__ring">
              <div className="sst-domain-score__inner">
                <strong>{stats.pct}%</strong>
                <span>cumplimiento</span>
              </div>
            </div>
            <span className="sst-domain-score__label">
              {stats.compliant} de {stats.evaluated || stats.total} estándares
            </span>
          </div>
        </div>

        <div className="sst-domain-hero__stats">
          <div>
            <span>Estándares</span>
            <strong>{stats.total}</strong>
          </div>
          <div>
            <span>Cumplen</span>
            <strong>{stats.compliant}</strong>
          </div>
          <div>
            <span>Parciales</span>
            <strong>{stats.partial}</strong>
          </div>
          <div>
            <span>No cumplen</span>
            <strong>{stats.nonCompliant}</strong>
          </div>
          <div>
            <span>Pendientes</span>
            <strong>{stats.pending}</strong>
          </div>
          <div>
            <span>No aplica</span>
            <strong>{stats.notApplicable}</strong>
          </div>
        </div>

        <div className="sst-domain-hero__cycles">
          {(['planear', 'hacer', 'verificar', 'actuar'] as const).map(
            (cycle) => (
              <span
                key={cycle}
                className={`sst-domain-cycle sst-domain-cycle--${cycle}`}
              >
                <strong>{CYCLE_SHORT[cycle]}</strong>
                {CYCLE_LABELS[cycle]}
                <span>{stats.byCycle[cycle]}</span>
              </span>
            ),
          )}
        </div>
      </div>

      {domain.links.length > 0 && (
        <div className="sst-domain-tools" id="herramientas">
          <button
            type="button"
            className="sst-domain-tools__toggle"
            aria-expanded={toolsOpen}
            onClick={toggleTools}
          >
            <span className="sst-domain-tools__label">
              Herramientas del dominio
            </span>
            <span className="table-secondary">
              {domain.links.length} acceso
              {domain.links.length === 1 ? '' : 's'}
            </span>
            <span
              className={`sst-domain-tools__chevron${
                toolsOpen ? ' sst-domain-tools__chevron--open' : ''
              }`}
              aria-hidden="true"
            >
              ▾
            </span>
          </button>
          {toolsOpen && (
            <div className="sst-domain-tools__links" id="herramientas-links">
              {domain.links.map((link) =>
                INLINE_TOOLS[link.to] ? (
                  <button
                    key={link.to}
                    type="button"
                    className="button button--ghost button--small"
                    onClick={() => openTool(link.to)}
                  >
                    {link.label}
                    <span aria-hidden="true">→</span>
                  </button>
                ) : (
                  <Link
                    key={link.to}
                    to={link.to}
                    className="button button--ghost button--small"
                  >
                    {link.label}
                    <span aria-hidden="true">→</span>
                  </Link>
                ),
              )}
            </div>
          )}
        </div>
      )}

      {InlineTool ? (
        <div className="sst-domain-workspace" id="sst-domain-workspace">
          <div className="sst-domain-workspace__back">
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={closeWorkspace}
            >
              ← Volver a estándares
            </button>
            <span className="badge badge--none">
              {selectedTool ? INLINE_TOOLS[selectedTool]?.label : ''}
            </span>
          </div>
          <InlineTool />
        </div>
      ) : selectedStandard ? (
        <div className="sst-domain-workspace" id="sst-domain-workspace">
          <StandardWorkspace
            code={selectedStandard}
            year={year}
            embedded
            onBack={closeWorkspace}
          />
        </div>
      ) : (
        <>
      <div className="sst-domain-toolbar">
        <label className="field sst-domain-toolbar__search">
          <span>Buscar estándar</span>
          <input
            className="input"
            type="search"
            placeholder="Código o nombre…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <div
          className="sst-domain-toolbar__filters"
          aria-label="Filtrar por estado"
        >
          {STATUS_FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              className={
                statusFilter === filter.value
                  ? 'sst-domain-filter sst-domain-filter--active'
                  : 'sst-domain-filter'
              }
              aria-pressed={statusFilter === filter.value}
              onClick={() => setStatusFilter(filter.value)}
            >
              {filter.label}
            </button>
          ))}
        </div>
        <div
          className="sst-domain-toolbar__filters"
          aria-label="Filtrar por ciclo PHVA"
        >
          {CYCLE_FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              className={
                cycleFilter === filter.value
                  ? 'sst-domain-filter sst-domain-filter--active'
                  : 'sst-domain-filter'
              }
              aria-pressed={cycleFilter === filter.value}
              onClick={() => setCycleFilter(filter.value)}
            >
              {filter.label}
            </button>
          ))}
        </div>
        <div className="sst-domain-toolbar__summary">
          <span className="table-secondary">
            {totalVisible} de {domain.standards.length} estándares
          </span>
          {hasFilters && (
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={clearFilters}
            >
              Limpiar filtros
            </button>
          )}
        </div>
      </div>

      {isLoading && (
        <p className="table-secondary sst-domain-page__loading">
          Cargando estados de la autoevaluación…
        </p>
      )}

      {groups.length === 0 ? (
        <div className="sst-domain-empty sst-domain-empty--filters">
          <h2>No hay estándares con esos filtros</h2>
          <p>
            Ajusta la búsqueda o limpia los filtros para ver los{' '}
            {domain.standards.length} estándares del dominio.
          </p>
          <button
            type="button"
            className="button button--primary"
            onClick={clearFilters}
          >
            Limpiar filtros
          </button>
        </div>
      ) : (
        <div className="sst-domain-sections">
          {!hasFilters && expandedGroups.length === 0 && (
            <p className="table-secondary sst-domain-sections__hint">
              Elige un grupo para ver sus estándares y abrir el componente.
            </p>
          )}
          {groups.map((group) => (
            <section
              key={group.prefix}
              id={`grupo-${group.prefix.replace('.', '-')}`}
              className="sst-domain-section"
            >
              <div className="sst-domain-section__head">
                <div>
                  <span className="eyebrow">{group.prefix}</span>
                  <h2>{group.label}</h2>
                </div>
                <div className="sst-domain-section__actions">
                  <span className="badge badge--none">
                    {group.items.length} estándar(es)
                  </span>
                  {!hasFilters && (
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      aria-expanded={expandedGroups.includes(group.prefix)}
                      onClick={() => toggleGroup(group.prefix)}
                    >
                      {expandedGroups.includes(group.prefix)
                        ? 'Ocultar'
                        : 'Ver estándares'}
                      <span aria-hidden="true">
                        {expandedGroups.includes(group.prefix) ? '▴' : '▾'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
              {(hasFilters || expandedGroups.includes(group.prefix)) && (
              <div
                id={`grupo-${group.prefix.replace('.', '-')}-panel`}
                className="sst-domain-standards-grid"
              >
                {group.items.map((item) => {
                  const statusMeta = DOMAIN_STATUS_META[item.status];
                  const guidance = STANDARD_GUIDANCE_BY_CODE.get(item.code);
                  return (
                    <Link
                      key={item.code}
                      to={`/app/sst/cumplimiento/estandares/${item.code}?tab=registro`}
                      className={`sst-domain-standard-card sst-domain-standard-card--${item.status}`}
                      onClick={(event) => {
                        if (
                          event.metaKey ||
                          event.ctrlKey ||
                          event.shiftKey ||
                          event.altKey
                        ) {
                          return;
                        }
                        event.preventDefault();
                        openStandard(item.code);
                      }}
                    >
                      <div className="sst-domain-standard-card__top">
                        <span className="sst-domain-standard-card__code">
                          {item.code}
                        </span>
                        <span className={`badge ${statusMeta.className}`}>
                          {statusMeta.label}
                        </span>
                      </div>
                      <h3>{item.title}</h3>
                      <p>{guidance?.purpose ?? item.purpose}</p>
                      <div className="sst-domain-standard-card__footer">
                        <span className="sst-domain-standard-card__cycle">
                          {item.cycle
                            ? `${CYCLE_SHORT[item.cycle]} · ${CYCLE_LABELS[item.cycle]}`
                            : 'Sin ciclo'}
                        </span>
                        <span className="sst-domain-standard-card__cta">
                          Abrir componente
                          <span aria-hidden="true">→</span>
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
              )}
            </section>
          ))}
        </div>
      )}
        </>
      )}

      <div className="sst-domain-page__footer">
        <Link className="button button--ghost" to="/app/sst">
          ← Volver al tablero SST
        </Link>
        <Link
          className="button button--primary"
          to="/app/sst/cumplimiento/mapa"
        >
          Ver mapa PHVA completo
        </Link>
      </div>
    </section>
  );
}
