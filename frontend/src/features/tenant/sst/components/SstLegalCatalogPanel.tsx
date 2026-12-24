import { useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  useGetSstSelfAssessmentQuery,
  type SstMatrixRow,
  type SstSelfAssessmentItemStatus,
} from '../../../api/tenantApi';
import { Alert } from '../../../../components/Alert';
import { newMatrixRowId } from '../matrices/matrixUtils';
import {
  SST_LEGAL_ALERTS,
  SST_LEGAL_CATALOG,
  SST_LEGAL_CATALOG_REVIEWED_AT,
  SST_LEGAL_CATEGORIES,
  SST_LEGAL_CATEGORY_LABELS,
  SST_LEGAL_GLOSSARY,
  SST_LEGAL_GLOSSARY_GROUPS,
  SST_LEGAL_GLOSSARY_GROUP_LABELS,
  SST_LEGAL_OBLIGATIONS,
  SST_LEGAL_SOURCES,
  SST_LEGAL_STATUS_LABELS,
  formatSstLegalDate,
  legalNormUrl,
  sstLegalNewsUrl,
  type SstLegalAlertSeverity,
  type SstLegalCatalogItem,
  type SstLegalCategory,
  type SstLegalStatus,
} from '../sstLegalCatalog';

interface SstLegalCatalogPanelProps {
  rows: SstMatrixRow[];
  canEdit: boolean;
  appendRows: (rows: SstMatrixRow[]) => void;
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

const ASSESSMENT_STATUS_LABELS: Record<SstSelfAssessmentItemStatus, string> = {
  pending: 'Pendiente',
  compliant: 'Cumple',
  partial: 'Parcial',
  non_compliant: 'No cumple',
  not_applicable: 'No aplica',
};

function obligationBadge(
  codes: string[],
  statuses: Map<string, SstSelfAssessmentItemStatus>,
): { label: string; className: string } {
  if (codes.length === 0) {
    return { label: 'Referencia', className: 'badge badge--none' };
  }
  const values = codes
    .map((code) => statuses.get(code))
    .filter((value): value is SstSelfAssessmentItemStatus => Boolean(value));
  if (values.length === 0) {
    return { label: 'Sin evaluar', className: 'badge badge--pending' };
  }
  if (values.some((value) => value === 'non_compliant')) {
    return { label: ASSESSMENT_STATUS_LABELS.non_compliant, className: 'badge badge--self-non-compliant' };
  }
  if (values.some((value) => value === 'partial')) {
    return { label: ASSESSMENT_STATUS_LABELS.partial, className: 'badge badge--self-partial' };
  }
  if (values.some((value) => value === 'pending')) {
    return { label: ASSESSMENT_STATUS_LABELS.pending, className: 'badge badge--self-pending' };
  }
  return { label: 'Cumple', className: 'badge badge--self-compliant' };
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
}: SstLegalCatalogPanelProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<SstLegalCategory | 'all'>('all');
  const [onlyPending, setOnlyPending] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState<CatalogNotice | null>(null);
  const [showAllAlerts, setShowAllAlerts] = useState(false);
  const [glossaryQuery, setGlossaryQuery] = useState('');
  const addingRef = useRef(false);
  const [searchParams] = useSearchParams();
  const year = Number(searchParams.get('year')) || new Date().getFullYear();
  const assessmentQuery = useGetSstSelfAssessmentQuery({ year });

  const standardStatus = useMemo(() => {
    const map = new Map<string, SstSelfAssessmentItemStatus>();
    for (const item of assessmentQuery.data?.items ?? []) {
      map.set(item.code, item.status);
    }
    return map;
  }, [assessmentQuery.data?.items]);

  const filteredGlossary = useMemo(() => {
    const term = normalize(glossaryQuery);
    if (!term) return SST_LEGAL_GLOSSARY;
    return SST_LEGAL_GLOSSARY.filter((entry) =>
      normalize(
        [
          entry.term,
          entry.definition,
          entry.article,
          entry.relatedStandards?.join(' ') ?? '',
        ].join(' '),
      ).includes(term),
    );
  }, [glossaryQuery]);

  const glossaryGroups = useMemo(
    () =>
      SST_LEGAL_GLOSSARY_GROUPS.map((group) => ({
        group,
        label: SST_LEGAL_GLOSSARY_GROUP_LABELS[group],
        items: filteredGlossary.filter((entry) => entry.group === group),
      })).filter((group) => group.items.length > 0),
    [filteredGlossary],
  );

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

  function isAdded(item: SstLegalCatalogItem): boolean {
    return (
      existingIds.has(item.id) || existingKeys.has(catalogItemKey(item))
    );
  }

  const addedCount = useMemo(
    () => SST_LEGAL_CATALOG.filter((item) => isAdded(item)).length,
    // `isAdded` depends on the two memoized sets.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [existingIds, existingKeys],
  );

  const filtered = useMemo(() => {
    const normalizedQuery = normalize(query);
    return SST_LEGAL_CATALOG.filter((item) => {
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
        ].join(' '),
      ).includes(normalizedQuery);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, existingIds, existingKeys, onlyPending, query]);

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
    () => SST_LEGAL_CATALOG.filter((item) => selected.has(item.id)),
    [selected],
  );

  const pendingBase = useMemo(
    () =>
      SST_LEGAL_CATALOG.filter((item) => item.base && !isAdded(item)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [existingIds, existingKeys],
  );

  const sortedAlerts = useMemo(
    () =>
      [...SST_LEGAL_ALERTS].sort((left, right) => {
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
    [],
  );

  const visibleAlerts = showAllAlerts
    ? sortedAlerts
    : sortedAlerts.slice(0, 4);

  const reviewedDate = new Date(`${SST_LEGAL_CATALOG_REVIEWED_AT}T00:00:00`);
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
      if (
        existingIds.has(item.id) ||
        existingKeys.has(key) ||
        batchKeys.has(key)
      ) {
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
    addRows(SST_LEGAL_CATALOG.filter((item) => item.base));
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
          <span className="badge badge--active">
            {SST_LEGAL_CATALOG.length} normas
          </span>
          <span className="badge">
            Verificado {formatSstLegalDate(SST_LEGAL_CATALOG_REVIEWED_AT)}
          </span>
        </div>
      </div>

      {reviewIsStale && (
        <Alert tone="warning" title="Revisión pendiente del catálogo">
          El catálogo no se revisa desde{' '}
          {formatSstLegalDate(SST_LEGAL_CATALOG_REVIEWED_AT)}. Antes de una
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
              {SST_LEGAL_ALERTS.length} alertas
            </span>
            {SST_LEGAL_ALERTS.length > 4 && (
              <button
                type="button"
                className="link-button"
                onClick={() => setShowAllAlerts((current) => !current)}
              >
                {showAllAlerts
                  ? 'Ver menos'
                  : `Ver todas (${SST_LEGAL_ALERTS.length})`}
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

      <details className="legal-catalog__map">
        <summary>
          <span>
            <strong>Mapa de obligaciones del Capítulo 6</strong>
            <span className="table-secondary">
              Decreto 1072 de 2015 · artículo, estándar y estado
            </span>
          </span>
          <span className="badge badge--none">
            {SST_LEGAL_OBLIGATIONS.length} obligaciones
          </span>
        </summary>
        <div className="legal-catalog__map-body">
          <p className="table-secondary">
            Relación entre los artículos del Capítulo 6 y los estándares donde
            se gestiona cada requisito. El estado se toma de la autoevaluación
            del año {year}.
          </p>
          <div className="legal-catalog__map-list">
            {SST_LEGAL_OBLIGATIONS.map((obligation) => {
              const badge = obligationBadge(
                obligation.standardCodes,
                standardStatus,
              );
              const firstStandard = obligation.standardCodes[0];
              return (
                <article
                  key={obligation.id}
                  className="legal-catalog__map-row"
                >
                  <div>
                    <strong>
                      Artículo {obligation.article} · {obligation.title}
                    </strong>
                    <p>{obligation.requirement}</p>
                    {obligation.standardCodes.length > 0 && (
                      <span className="table-secondary">
                        Estándares: {obligation.standardCodes.join(', ')}
                      </span>
                    )}
                  </div>
                  <div className="legal-catalog__map-actions">
                    <span className={badge.className}>{badge.label}</span>
                    {firstStandard && (
                      <Link
                        to={`/app/sst?seccion=estandares&estandar=${firstStandard}&year=${year}&tab=registro&from=ruta`}
                        className="button button--ghost button--small"
                      >
                        Abrir estándar
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </details>

      <details className="legal-catalog__glossary">
        <summary>
          <span>
            <strong>Definiciones del Decreto 1072</strong>
            <span className="table-secondary">
              Artículos 2.2.4.6.2 y 2.2.4.6.4 · glosario oficial
            </span>
          </span>
          <span className="badge badge--none">
            {SST_LEGAL_GLOSSARY.length} términos
          </span>
        </summary>
        <div className="legal-catalog__glossary-body">
          <label className="legal-catalog__field legal-catalog__field--search">
            <span>Buscar definición</span>
            <input
              type="search"
              value={glossaryQuery}
              onChange={(event) => setGlossaryQuery(event.target.value)}
              placeholder="Acción correctiva, matriz legal, vigilancia…"
            />
          </label>
          {glossaryGroups.length === 0 && (
            <p className="table-secondary">
              No hay definiciones que coincidan con la búsqueda.
            </p>
          )}
          {glossaryGroups.map((group) => (
            <section
              key={group.group}
              className="legal-catalog__glossary-group"
            >
              <h5>{group.label}</h5>
              <div className="legal-catalog__glossary-list">
                {group.items.map((entry) => (
                  <article
                    key={entry.id}
                    className="legal-catalog__glossary-item"
                  >
                    <strong>{entry.term}</strong>
                    <p>{entry.definition}</p>
                    <div className="legal-catalog__item-links">
                      <span className="table-secondary">{entry.article}</span>
                      {entry.relatedStandards &&
                        entry.relatedStandards.length > 0 && (
                          <span className="table-secondary">
                            Estándares: {entry.relatedStandards.join(', ')}
                          </span>
                        )}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      </details>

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
          {SST_LEGAL_CATALOG.length - addedCount} pendientes de agregar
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
                      {added && (
                        <span className="badge badge--active">
                          En la matriz
                        </span>
                      )}
                    </div>
                    <p>{item.requirement}</p>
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
