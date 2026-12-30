import { currentYear } from '../../../../lib/year';
import { useMemo, useRef, useState } from 'react';
import {
  useDeleteSstLegalOverrideMutation,
  useGetSstLegalEngineQuery,
  useSaveSstLegalOverrideMutation,
  type SstMatrixRow,
} from '../../../api/tenantApi';
import { Alert } from '../../../../components/Alert';
import { newMatrixRowId } from '../matrices/matrixUtils';
import {
  SST_LEGAL_ALERTS,
  SST_LEGAL_CATALOG_NORMS,
  SST_LEGAL_CATALOG_REVIEWED_AT,
  SST_LEGAL_CATEGORIES,
  SST_LEGAL_CATEGORY_LABELS,
  SST_LEGAL_SOURCES,
  SST_LEGAL_STATUS_LABELS,
  formatSstLegalDate,
  legalNormUrl,
  sstLegalNewsUrl,
  type SstLegalAlertSeverity,
  type SstLegalCatalogItem,
  type SstLegalCatalogNorm,
  type SstLegalCategory,
  type SstLegalStatus,
} from '../sstLegalCatalog';
import './SstLegalCatalogPanel.css';

interface SstLegalCatalogPanelProps {
  rows: SstMatrixRow[];
  canEdit: boolean;
  appendRows: (rows: SstMatrixRow[]) => void;
  year?: number;
}

type CatalogNotice = {
  text: string;
  tone: 'success' | 'info';
};

const CATALOG_PREFIX = 'legal:';

function normalize(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function rowKey(norm: unknown, article: unknown): string {
  return `${normalize(norm)}|${normalize(article)}`;
}

function catalogItemKey(item: SstLegalCatalogItem): string {
  return rowKey(item.norm, item.article);
}

function statusBadgeClass(status: SstLegalStatus): string {
  if (status === 'vigente') return 'badge--active';
  if (status === 'vigente_modificada') return 'badge--pending';
  return 'badge--system';
}

function alertBadgeClass(severity: SstLegalAlertSeverity): string {
  if (severity === 'critical') return 'badge--blocked';
  if (severity === 'warning') return 'badge--pending';
  return 'badge--on-leave';
}

function alertSeverityLabel(severity: SstLegalAlertSeverity): string {
  if (severity === 'critical') return 'Crítica';
  if (severity === 'warning') return 'Atención';
  return 'Informativa';
}

function catalogItemToRow(item: SstLegalCatalogItem): SstMatrixRow {
  return {
    id: newMatrixRowId(),
    source_ref: `${CATALOG_PREFIX}${item.id}`,
    cells: {
      norm: item.norm,
      year: item.year,
      article: item.article,
      requirement: item.requirement,
      applies_to: item.appliesTo,
      responsible: item.responsible,
      compliance: '',
      evidence: item.evidence,
    },
    attachment: null,
  };
}

export function SstLegalCatalogPanel({
  rows,
  canEdit,
  appendRows,
  year,
}: SstLegalCatalogPanelProps) {
  const { currentData: engine, isError: engineError } = useGetSstLegalEngineQuery(
    { year: year ?? currentYear },
    { refetchOnMountOrArgChange: true },
  );
  const [saveOverride, saveOverrideState] = useSaveSstLegalOverrideMutation();
  const [deleteOverride, deleteOverrideState] =
    useDeleteSstLegalOverrideMutation();
  const hasEngine = Boolean(
    engine &&
      Array.isArray(engine.norms) &&
      Array.isArray(engine.catalog) &&
      Array.isArray(engine.alerts),
  );
  const norms: SstLegalCatalogNorm[] = useMemo(
    () => (hasEngine ? engine!.norms : SST_LEGAL_CATALOG_NORMS),
    [engine, hasEngine],
  );
  const alerts = hasEngine ? engine!.alerts : SST_LEGAL_ALERTS;
  const reviewedAt = hasEngine ? engine!.reviewedAt : SST_LEGAL_CATALOG_REVIEWED_AT;
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<SstLegalCategory | 'all'>('all');
  const [onlyPending, setOnlyPending] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState<CatalogNotice | null>(null);
  const [showAllAlerts, setShowAllAlerts] = useState(false);
  const addingRef = useRef(false);

  async function toggleApplicability(norm: SstLegalCatalogNorm) {
    if (!hasEngine || !norm.applicability || !canEdit) return;
    setNotice(null);
    try {
      if (norm.applicability.source === 'override') {
        await deleteOverride({
          target_type: 'norm',
          target_key: norm.normKey ?? norm.id,
        }).unwrap();
        setNotice({
          text: `Se quitó el ajuste de aplicabilidad de ${norm.norm}.`,
          tone: 'info',
        });
      } else {
        const applies = !norm.applicability.applies;
        await saveOverride({
          target_type: 'norm',
          target_key: norm.normKey ?? norm.id,
          applies,
          reason: applies
            ? 'Incluida por configuración de la empresa'
            : 'Excluida por configuración de la empresa',
        }).unwrap();
        setNotice({
          text: `${norm.norm} quedó ${applies ? 'incluida' : 'excluida'} para tu empresa.`,
          tone: 'success',
        });
      }
    } catch {
      setNotice({
        text: 'No se pudo guardar el ajuste de aplicabilidad. Reintenta.',
        tone: 'info',
      });
    }
  }

  const existingIds = useMemo(() => {
    const result = new Set<string>();
    for (const row of rows) {
      if (row.source_ref?.startsWith(CATALOG_PREFIX)) {
        result.add(row.source_ref.slice(CATALOG_PREFIX.length));
      }
    }
    return result;
  }, [rows]);

  const existingKeys = useMemo(
    () =>
      new Set(
        rows.map((row) => rowKey(row.cells.norm, row.cells.article)),
      ),
    [rows],
  );

  function isAdded(item: SstLegalCatalogNorm): boolean {
    if (existingIds.has(item.id) || existingKeys.has(catalogItemKey(item))) {
      return true;
    }
    return (item.requirements ?? []).some((requirement) =>
      existingKeys.has(rowKey(item.norm, requirement.article)),
    );
  }

  const addedCount = useMemo(
    () => norms.filter((item) => isAdded(item)).length,
    // `isAdded` depende de los dos conjuntos memoizados.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [existingIds, existingKeys, norms],
  );

  const filtered = useMemo(() => {
    const normalizedQuery = normalize(query);
    return norms.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (onlyPending && isAdded(item)) return false;
      if (!normalizedQuery) return true;
      return normalize(
        [
          item.norm,
          item.article,
          item.requirement,
          item.appliesTo,
          item.responsible,
          item.sourceLabel,
          item.tags?.join(' ') ?? '',
          ...(item.requirements?.map(
            (requirement) => `${requirement.article} ${requirement.requirement}`,
          ) ?? []),
        ].join(' '),
      ).includes(normalizedQuery);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, existingIds, existingKeys, onlyPending, query, norms]);

  const grouped = useMemo(
    () =>
      SST_LEGAL_CATEGORIES.map((currentCategory) => ({
        category: currentCategory,
        label: SST_LEGAL_CATEGORY_LABELS[currentCategory],
        items: filtered.filter((item) => item.category === currentCategory),
      })).filter((group) => group.items.length > 0),
    [filtered],
  );

  const selectedItems = useMemo(
    () => norms.filter((item) => selected.has(item.id)),
    [norms, selected],
  );

  const pendingBase = useMemo(
    () =>
      norms.filter(
        (item) => item.base && !isAdded(item),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [existingIds, existingKeys, norms],
  );

  const sortedAlerts = useMemo(
    () =>
      [...alerts].sort((left, right) => {
        const severityOrder: Record<SstLegalAlertSeverity, number> = {
          critical: 0,
          warning: 1,
          info: 2,
        };
        return (
          severityOrder[left.severity] - severityOrder[right.severity] ||
          right.date.localeCompare(left.date)
        );
      }),
    [alerts],
  );

  const visibleAlerts = showAllAlerts
    ? sortedAlerts
    : sortedAlerts.slice(0, 4);

  const reviewedDate = new Date(`${reviewedAt}T00:00:00`);
  const daysSinceReview = Number.isNaN(reviewedDate.getTime())
    ? 0
    : Math.floor((Date.now() - reviewedDate.getTime()) / 86_400_000);
  const reviewIsStale = daysSinceReview > 180;

  function toggleSelected(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function clearSelected() {
    setSelected(new Set());
  }

  function addRows(items: SstLegalCatalogItem[]) {
    if (!canEdit || items.length === 0 || addingRef.current) return;
    addingRef.current = true;
    setNotice(null);
    const batchKeys = new Set<string>();
    const additions: SstMatrixRow[] = [];
    let skipped = 0;
    for (const item of items) {
      const key = catalogItemKey(item);
      const requirements =
        'requirements' in item
          ? ((item as SstLegalCatalogNorm).requirements ?? [])
          : [];
      const alreadyInMatrix =
        existingIds.has(item.id) ||
        existingKeys.has(key) ||
        requirements.some((requirement) =>
          existingKeys.has(rowKey(item.norm, requirement.article)),
        );
      if (alreadyInMatrix || batchKeys.has(key)) {
        skipped += 1;
        continue;
      }
      batchKeys.add(key);
      additions.push(catalogItemToRow(item));
    }
    if (additions.length === 0) {
      setNotice({
        text:
          skipped > 0
            ? 'Las normas seleccionadas ya están en la matriz.'
            : 'No hay normas para agregar.',
        tone: 'info',
      });
      addingRef.current = false;
      return;
    }
    appendRows(additions);
    setSelected(new Set());
    setNotice({
      text:
        skipped > 0
          ? `Se agregaron ${additions.length} norma(s). ${skipped} ya estaban en la matriz.`
          : `Se agregaron ${additions.length} norma(s) a la matriz. Revisa y guarda el avance.`,
      tone: 'success',
    });
    window.setTimeout(() => {
      addingRef.current = false;
    }, 350);
  }

  function addBase() {
    addRows(norms.filter((item) => item.base));
  }

  return (
    <section className="legal-catalog" aria-label="Catálogo normativo SST">
      <div className="legal-catalog__head">
        <div className="legal-catalog__copy">
          <span className="eyebrow">Normograma SST</span>
          <h4>Agrega normas a la matriz legal</h4>
          <p className="table-secondary">
            Catálogo curado de normas colombianas de SST. Agrega una o varias
            filas sin salir de la matriz; cada norma conserva su vínculo a la
            fuente oficial y su alerta de novedad.
          </p>
        </div>
        <div className="legal-catalog__meta">
          <span className="badge badge--active">{norms.length} normas</span>
          {hasEngine && <span className="badge badge--system">Motor normativo</span>}
          <span className="badge">
            Verificado {formatSstLegalDate(reviewedAt)}
          </span>
        </div>
      </div>

      {hasEngine && (
        <p className="table-secondary legal-catalog__engine-note">
          Aplicabilidad para {engine!.profile.worker_count}{' '}
          trabajador(es) · riesgo {engine!.profile.risk_level} ·{' '}
          {engine!.summary.applicable} de {engine!.summary.requirements}{' '}
          requisitos aplican según el perfil de la empresa.
        </p>
      )}
      {engineError && !hasEngine && (
        <Alert tone="warning" title="Motor normativo no disponible">
          Se muestra el catálogo local curado mientras se recupera la conexión.
        </Alert>
      )}

      {reviewIsStale && (
        <Alert tone="warning" title="Revisión pendiente del catálogo">
          El catálogo no se revisa desde {formatSstLegalDate(reviewedAt)}. Antes de una
          inspección o de actualizar la matriz, confirma la vigencia en el
          Gestor Normativo o en el Ministerio del Trabajo.
        </Alert>
      )}

      <div className="legal-catalog__alerts">
        <div className="legal-catalog__alerts-head">
          <div>
            <strong>Novedades normativas</strong>
            <p className="table-secondary">
              Cambios que pueden afectar la matriz legal y los procedimientos
              del SG-SST.
            </p>
          </div>
          <div className="legal-catalog__alerts-actions">
            <span className="badge badge--pending">
              {alerts.length} alertas
            </span>
            {alerts.length > 4 && (
              <button
                type="button"
                className="link-button"
                onClick={() => setShowAllAlerts((current) => !current)}
              >
                {showAllAlerts
                  ? 'Ver menos'
                  : `Ver todas (${alerts.length})`}
              </button>
            )}
          </div>
        </div>
        <div className="legal-catalog__alert-list">
          {visibleAlerts.map((alert) => (
            <article
              key={alert.id}
              className={`legal-catalog__alert legal-catalog__alert--${alert.severity}`}
            >
              <div className="legal-catalog__alert-title">
                <span className={`badge ${alertBadgeClass(alert.severity)}`}>
                  {alertSeverityLabel(alert.severity)}
                </span>
                <strong>{alert.title}</strong>
                <span className="table-secondary">
                  {formatSstLegalDate(alert.date)}
                </span>
              </div>
              <p>{alert.summary}</p>
              <div className="legal-catalog__alert-foot">
                <a
                  href={alert.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Ver fuente oficial
                </a>
                {alert.action && (
                  <span className="table-secondary">{alert.action}</span>
                )}
              </div>
            </article>
          ))}
        </div>
        <a
          className="legal-catalog__news-link"
          href={sstLegalNewsUrl()}
          target="_blank"
          rel="noreferrer"
        >
          Buscar novedades del año en el Gestor Normativo
        </a>
      </div>

      <div className="legal-catalog__toolbar">
        <label className="legal-catalog__field legal-catalog__field--search">
          <span>Buscar</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Norma, tema o responsable"
          />
        </label>
        <label className="legal-catalog__field">
          <span>Categoría</span>
          <select
            value={category}
            onChange={(event) =>
              setCategory(event.target.value as SstLegalCategory | 'all')
            }
          >
            <option value="all">Todas</option>
            {SST_LEGAL_CATEGORIES.map((currentCategory) => (
              <option key={currentCategory} value={currentCategory}>
                {SST_LEGAL_CATEGORY_LABELS[currentCategory]}
              </option>
            ))}
          </select>
        </label>
        <label className="legal-catalog__check">
          <input
            type="checkbox"
            checked={onlyPending}
            onChange={(event) => setOnlyPending(event.target.checked)}
          />
          <span>Solo pendientes</span>
        </label>
      </div>

      <div className="legal-catalog__actions">
        <button
          type="button"
          className="button button--primary button--small"
          disabled={!canEdit || pendingBase.length === 0}
          onClick={addBase}
        >
          Agregar normas base ({pendingBase.length})
        </button>
        <button
          type="button"
          className="button button--ghost button--small"
          disabled={!canEdit || selected.size === 0}
          onClick={() => addRows(selectedItems)}
        >
          Agregar seleccionadas ({selected.size})
        </button>
        {selected.size > 0 && (
          <button
            type="button"
            className="link-button"
            onClick={clearSelected}
          >
            Limpiar selección
          </button>
        )}
        <span className="table-secondary">
          {norms.length - addedCount} pendientes de agregar
        </span>
      </div>

      {notice && (
        <Alert tone={notice.tone} onClose={() => setNotice(null)}>
          {notice.text}
        </Alert>
      )}

      <div className="legal-catalog__list">
        {grouped.length === 0 && (
          <p className="empty-state empty-state--compact">
            No hay normas que coincidan con el filtro. Cambia la búsqueda o la
            categoría.
          </p>
        )}
        {grouped.map((group) => (
          <section key={group.category} className="legal-catalog__group">
            <div className="legal-catalog__group-head">
              <h5>{group.label}</h5>
              <span className="badge">{group.items.length}</span>
            </div>
            {group.items.map((item) => {
              const added = isAdded(item);
              return (
                <article
                  key={item.id}
                  className={`legal-catalog__item${
                    added ? ' legal-catalog__item--added' : ''
                  }`}
                >
                  <label
                    className="legal-catalog__item-check"
                    aria-label={`Seleccionar ${item.norm}`}
                  >
                    <input
                      type="checkbox"
                      checked={selected.has(item.id)}
                      disabled={!canEdit || added}
                      onChange={() => toggleSelected(item.id)}
                    />
                  </label>
                  <div className="legal-catalog__item-body">
                    <div className="legal-catalog__item-title">
                      <strong>{item.norm}</strong>
                      <span
                        className={`badge ${statusBadgeClass(item.status)}`}
                      >
                        {SST_LEGAL_STATUS_LABELS[item.status]}
                      </span>
                      {item.base && (
                        <span className="badge badge--system">Base</span>
                      )}
                      {item.requirementCount > 1 && (
                        <span className="badge badge--none">
                          {item.requirementCount} requisitos
                        </span>
                      )}
                      {added && (
                        <span className="badge badge--active">
                          En la matriz
                        </span>
                      )}
                    </div>
                    <p>{item.requirement}</p>
                    {item.requirements && item.requirements.length > 1 && (
                      <details className="legal-catalog__requirements">
                        <summary>
                          Ver {item.requirements.length} requisitos de esta
                          norma
                        </summary>
                        <ul>
                          {item.requirements.map((requirement) => (
                            <li key={requirement.article}>
                              <strong>{requirement.article}:</strong>{' '}
                              {requirement.requirement}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                    <div className="legal-catalog__item-facts">
                      <span>
                        <strong>Aplica a:</strong> {item.appliesTo}
                      </span>
                      <span>
                        <strong>Responsable:</strong> {item.responsible}
                      </span>
                      <span>
                        <strong>Evidencia:</strong> {item.evidence}
                      </span>
                    </div>
                    {item.note && (
                      <p className="legal-catalog__item-note">
                        <strong>Novedad:</strong> {item.note}
                      </p>
                    )}
                    {hasEngine && item.applicability && (
                      <div
                        className={`legal-catalog__applicability ${
                          item.applicability.applies
                            ? 'is-applicable'
                            : 'is-excluded'
                        }`}
                      >
                        <span
                          className={`badge ${
                            item.applicability.applies
                              ? 'badge--active'
                              : 'badge--blocked'
                          }`}
                        >
                          {item.applicability.applies
                            ? item.applicability.source === 'override'
                              ? 'Incluida por la empresa'
                              : 'Aplica a tu empresa'
                            : item.applicability.source === 'override'
                              ? 'Excluida por la empresa'
                              : 'No aplica a tu empresa'}
                        </span>
                        <span className="table-secondary">
                          {item.applicability.reason}
                        </span>
                        {canEdit && (
                          <button
                            type="button"
                            className="link-button"
                            disabled={
                              saveOverrideState.isLoading ||
                              deleteOverrideState.isLoading
                            }
                            onClick={() => void toggleApplicability(item)}
                          >
                            {item.applicability.source === 'override'
                              ? 'Quitar ajuste'
                              : item.applicability.applies
                                ? 'Excluir de mi empresa'
                                : 'Incluir para mi empresa'}
                          </button>
                        )}
                      </div>
                    )}
                    <div className="legal-catalog__item-links">
                      <a
                        href={legalNormUrl(item)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {item.officialUrl
                          ? 'Fuente oficial'
                          : 'Buscar en fuente oficial'}
                      </a>
                      <span className="table-secondary">
                        {item.sourceLabel}
                      </span>
                      <span className="table-secondary">{item.article}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="button button--ghost button--small legal-catalog__add"
                    disabled={!canEdit || added}
                    onClick={() => addRows([item])}
                  >
                    {added ? 'Agregada' : 'Agregar'}
                  </button>
                </article>
              );
            })}
          </section>
        ))}
      </div>

      <div className="legal-catalog__sources">
        <strong>Fuentes oficiales</strong>
        <div className="legal-catalog__source-links">
          {SST_LEGAL_SOURCES.map((source) => (
            <a
              key={source.url}
              href={source.url}
              target="_blank"
              rel="noreferrer"
            >
              {source.label}
            </a>
          ))}
        </div>
        <p className="table-secondary">
          Catálogo de apoyo. No sustituye la revisión jurídica. Confirma la
          vigencia, los artículos y la aplicabilidad con el asesor SST o la ARL
          antes de una inspección.
        </p>
      </div>
    </section>
  );
}
