import { useMatrixFullscreen } from '../../../../components/MatrixFullscreen';
import { confirmAction, notifyAction } from '../../../../lib/confirm';
import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type {
  SstMatrixAttachment,
  SstMatrixCell,
  SstMatrixColumn,
  SstMatrixRow,
  StorageBucket,
} from '../../../api/tenantApi';
import { OpenFileButton } from '../../OpenFileButton';
import {
  MATRIX_TYPE_LABELS,
  emptyRow,
  evaluateFormula,
  resolveCellValue,
} from './matrixUtils';

const SELECT_TONES: Record<string, string> = {
  Ejecutada: 'ok',
  Vigente: 'ok',
  Activa: 'ok',
  Evaluado: 'ok',
  Cerrado: 'ok',
  Cerrada: 'ok',
  Completo: 'ok',
  Norma: 'ok',
  Resultado: 'ok',
  Estructura: 'info',
  Sí: 'ok',
  Apto: 'ok',
  Cumple: 'ok',
  Normal: 'ok',
  Dispuesta: 'ok',
  Programada: 'warn',
  Reprogramada: 'warn',
  Pendiente: 'warn',
  'Por incluir': 'warn',
  Parcial: 'warn',
  Proceso: 'warn',
  Especial: 'warn',
  'En ejecución': 'info',
  'En seguimiento': 'info',
  Semiautomático: 'info',
  Automático: 'info',
  Propio: 'info',
  Recolectada: 'info',
  Cancelada: 'danger',
  Peligroso: 'danger',
  Vencida: 'danger',
  'No cumple': 'danger',
  'No apto': 'danger',
  Retirado: 'danger',
  Inactiva: 'danger',
};

interface FlexibleMatrixGridProps {
  columns: SstMatrixColumn[];
  rows: SstMatrixRow[];
  onChange: (columns: SstMatrixColumn[], rows: SstMatrixRow[]) => void;
  onAddColumn: () => void;
  onEditColumn: (column: SstMatrixColumn) => void;
  readOnly?: boolean;
  renderRowActions?: (row: SstMatrixRow, rowIndex: number) => ReactNode;
  onUploadAttachment?: (file: File) => Promise<SstMatrixAttachment>;
  attachmentBucket?: StorageBucket;
  attachmentLabel?: string;
  attachmentReadOnly?: boolean;
  getColumnOptions?: (column: SstMatrixColumn) => string[] | undefined;
  /** En estándares: muestra columnas esenciales y permite ver todas. */
  compactColumns?: boolean;
}

interface CellInputProps {
  column: SstMatrixColumn;
  row: SstMatrixRow;
  columns: SstMatrixColumn[];
  options?: string[];
  disabled: boolean;
  onChange: (value: SstMatrixCell) => void;
}

function CellInput({
  column,
  row,
  columns,
  options,
  disabled,
  onChange,
}: CellInputProps) {
  const value = row.cells[column.key] ?? null;

  if (column.type === 'formula') {
    const result = evaluateFormula(column.formula, row, columns);
    return (
      <span className="flex-matrix__formula">
        {result === null
          ? '—'
          : new Intl.NumberFormat('es-CO', {
              maximumFractionDigits: 4,
            }).format(result)}
      </span>
    );
  }

  if (column.type === 'checkbox') {
    return (
      <input
        type="checkbox"
        checked={Boolean(value)}
        disabled={disabled}
        aria-label={column.label}
        onChange={(event) => onChange(event.target.checked)}
      />
    );
  }

  if (column.type === 'select') {
    const currentValue = value === null ? '' : String(value);
    const selectOptions = options ?? column.options ?? [];
    const hasCurrentOption = selectOptions.includes(currentValue);
    const tone = SELECT_TONES[currentValue] ?? '';
    const colorClass =
      column.key === 'bin_color' && currentValue
        ? ` flex-matrix__input--bin-${currentValue
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()}`
        : '';
    return (
      <select
        className={`flex-matrix__input${tone ? ` flex-matrix__input--${tone}` : ''}${colorClass}`}
        value={currentValue}
        disabled={disabled}
        aria-label={column.label}
        onChange={(event) =>
          onChange(event.target.value === '' ? null : event.target.value)
        }
      >
        <option value="">—</option>
        {currentValue && !hasCurrentOption && (
          <option value={currentValue}>{currentValue} (actual)</option>
        )}
        {selectOptions.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    );
  }

  if (column.type === 'textarea') {
    return (
      <textarea
        className="flex-matrix__input flex-matrix__textarea"
        rows={2}
        value={value === null ? '' : String(value)}
        disabled={disabled}
        aria-label={column.label}
        onChange={(event) =>
          onChange(event.target.value === '' ? null : event.target.value)
        }
      />
    );
  }

  return (
    <input
      className="flex-matrix__input"
      type={
        column.type === 'date'
          ? 'date'
          : column.type === 'number' ||
              column.type === 'currency' ||
              column.type === 'percent'
            ? 'number'
            : 'text'
      }
      step={
        column.type === 'currency'
          ? '0.01'
          : column.type === 'percent'
            ? '0.01'
            : undefined
      }
      value={value === null ? '' : String(value)}
      disabled={disabled}
      aria-label={column.label}
      onChange={(event) =>
        onChange(event.target.value === '' ? null : event.target.value)
      }
    />
  );
}

function rowHasData(row: SstMatrixRow): boolean {
  return Object.values(row.cells).some(
    (value) => value !== null && value !== undefined && value !== '',
  );
}

function filterCellText(
  row: SstMatrixRow,
  column: SstMatrixColumn,
  columns: SstMatrixColumn[],
): string {
  if (column.type === 'formula') {
    const result = evaluateFormula(column.formula, row, columns);
    return result === null
      ? ''
      : new Intl.NumberFormat('es-CO', {
          maximumFractionDigits: 4,
        }).format(result);
  }
  if (column.type === 'checkbox') {
    return row.cells[column.key] ? 'Sí' : 'No';
  }
  const value = row.cells[column.key];
  return value === null || value === undefined ? '' : String(value);
}

function filterOptions(
  rows: SstMatrixRow[],
  column: SstMatrixColumn,
  getColumnOptions?: (column: SstMatrixColumn) => string[] | undefined,
): string[] {
  if (column.type === 'checkbox') return ['Sí', 'No'];
  const values = new Set(getColumnOptions?.(column) ?? column.options ?? []);
  for (const row of rows) {
    const value = row.cells[column.key];
    if (value !== null && value !== undefined && value !== '') {
      values.add(String(value));
    }
  }
  return [...values].sort((a, b) => a.localeCompare(b, 'es'));
}

interface MatrixRowViewProps {
  row: SstMatrixRow;
  rowIndex: number;
  columns: SstMatrixColumn[];
  visibleColumns: SstMatrixColumn[];
  readOnly: boolean;
  renderRowActions?: (row: SstMatrixRow, rowIndex: number) => ReactNode;
  attachmentBucket: StorageBucket;
  attachmentReadOnly?: boolean;
  uploading: boolean;
  attachmentError?: string;
  getColumnOptions?: (column: SstMatrixColumn) => string[] | undefined;
  onUploadAttachment?: (
    row: SstMatrixRow,
    file: File,
  ) => Promise<void>;
  onRemoveAttachment: (row: SstMatrixRow) => void;
  onCellChange: (rowId: string, columnKey: string, value: SstMatrixCell) => void;
  onRemove: (row: SstMatrixRow) => void;
}

const MatrixRowView = memo(function MatrixRowView({
  row,
  rowIndex,
  columns,
  visibleColumns,
  readOnly,
  renderRowActions,
  attachmentBucket,
  attachmentReadOnly = false,
  uploading,
  attachmentError,
  getColumnOptions,
  onUploadAttachment,
  onRemoveAttachment,
  onCellChange,
  onRemove,
}: MatrixRowViewProps) {
  const isExample = row.source_ref?.startsWith('example:') ?? false;
  // En matrices con PDF automático, las filas que vienen de otra fuente no se
  // editan aquí: el certificado se carga en Mi capacitación. Las filas manuales
  // conservan su propio soporte.
  const attachmentLocked = attachmentReadOnly && Boolean(row.source_ref);
  return (
    <tr
      className={isExample ? 'flex-matrix__row--example' : undefined}
      data-example={isExample ? 'true' : undefined}
    >
      <th className="flex-matrix__index" scope="row">
        {rowIndex + 1}
        {isExample && (
          <span className="badge badge--self-na flex-matrix__example-badge">
            Ejemplo
          </span>
        )}
      </th>
      {visibleColumns.map((column) => {
        const display =
          column.type === 'formula' || column.type === 'checkbox';
        const resolved = display
          ? resolveCellValue(row, column, columns)
          : null;
        let content: ReactNode = (
          <CellInput
            column={column}
            row={row}
            columns={columns}
            options={getColumnOptions?.(column)}
            disabled={readOnly}
            onChange={(value) => onCellChange(row.id, column.key, value)}
          />
        );
        if (column.type === 'formula' && resolved === null) {
          content = (
            <>
              {content}
              <span className="flex-matrix__error">Revisa la fórmula</span>
            </>
          );
        }
        return (
          <td
            key={column.key}
            className={
              display
                ? 'flex-matrix__cell flex-matrix__cell--display'
                : 'flex-matrix__cell'
            }
          >
            {content}
          </td>
        );
      })}
      <td className="flex-matrix__attachment">
        {row.attachment ? (
          <div className="matrix-attachment">
            <OpenFileButton
              bucket={attachmentBucket}
              path={row.attachment.path}
              label="Ver PDF"
            />
            {!readOnly && !attachmentLocked && (
              <button
                type="button"
                className="flex-matrix__icon flex-matrix__icon--danger"
                title="Quitar PDF"
                aria-label={`Quitar PDF de la fila ${rowIndex + 1}`}
                onClick={() => onRemoveAttachment(row)}
              >
                ×
              </button>
            )}
          </div>
        ) : readOnly || attachmentLocked || !onUploadAttachment ? (
          <span className="table-secondary">—</span>
        ) : (
          <label className="matrix-attachment__upload">
            <input
              type="file"
              accept="application/pdf"
              disabled={uploading}
              aria-label={`Subir PDF de la actividad de la fila ${rowIndex + 1}`}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) void onUploadAttachment(row, file);
              }}
            />
            <span>{uploading ? 'Subiendo…' : 'Subir PDF'}</span>
          </label>
        )}
        {attachmentError && (
          <span className="flex-matrix__error">{attachmentError}</span>
        )}
      </td>
      {!readOnly && (
        <td className="flex-matrix__row-actions">
          {renderRowActions?.(row, rowIndex)}
          <button
            type="button"
            className="flex-matrix__icon flex-matrix__icon--danger"
            title="Eliminar fila"
            aria-label={`Eliminar fila ${rowIndex + 1}`}
            onClick={() => onRemove(row)}
          >
            ×
          </button>
        </td>
      )}
    </tr>
  );
});

export function FlexibleMatrixGrid({
  columns,
  rows,
  onChange,
  onAddColumn,
  onEditColumn,
  readOnly = false,
  renderRowActions,
  onUploadAttachment,
  attachmentBucket = 'sst-evidence',
  attachmentLabel = 'PDF actividad',
  attachmentReadOnly = false,
  getColumnOptions,
  compactColumns: compactColumnsEnabled = false,
}: FlexibleMatrixGridProps) {
  const fullscreen = useMatrixFullscreen();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [dense, setDense] = useState(false);
  const [edges, setEdges] = useState({ left: false, right: false });
  useEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    function update() {
      if (!node) return;
      const left = node.scrollLeft > 1;
      const right = node.scrollLeft + node.clientWidth < node.scrollWidth - 1;
      setEdges(old => old.left === left && old.right === right ? old : { left, right });
    }
    const observer = new ResizeObserver(update);
    observer.observe(node);
    if (node.firstElementChild) observer.observe(node.firstElementChild);
    node.addEventListener('scroll', update);
    return () => {
      observer.disconnect();
      node.removeEventListener('scroll', update);
    };
  }, []);
  function move(direction: number) {
    const node = scrollRef.current;
    if (node) node.scrollBy({ left: direction * node.clientWidth * 0.75,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }
  function jumpToColumn(index: number) {
    const viewport = scrollRef.current;
    const header = viewport?.querySelectorAll<HTMLElement>('th[data-column]')[index];
    if (!viewport || !header) return;
    const stickyWidth = viewport.querySelector('th')?.getBoundingClientRect().width ?? 0;
    const start = header.getBoundingClientRect().left - viewport.getBoundingClientRect().left;
    viewport.scrollBy({ left: start - stickyWidth - 2, behavior: 'instant' });
    header.focus({ preventScroll: true });
  }
  const stateRef = useRef({ columns, rows });
  const [uploadingRowId, setUploadingRowId] = useState<string | null>(null);
  const [attachmentErrors, setAttachmentErrors] = useState<
    Record<string, string>
  >({});
  const [columnFilters, setColumnFilters] = useState<Record<string, string>>(
    {},
  );
  const [attachmentFilter, setAttachmentFilter] = useState<
    'all' | 'with' | 'without'
  >('all');
  const [globalSearch, setGlobalSearch] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [showAllColumns, setShowAllColumns] = useState(false);

  const canCompactColumns = compactColumnsEnabled && columns.length >= 12;
  const essentialColumns = useMemo(() => {
    if (!canCompactColumns) return columns;
    const coreKeys = new Set([
      'formula',
      'status',
      'approval_status',
      'responsible',
    ]);
    const keys = new Set<string>();
    let firstCount = 0;
    columns.forEach((column) => {
      if (firstCount < 6) {
        keys.add(column.key);
        firstCount += 1;
      }
      if (
        column.required ||
        column.type === 'formula' ||
        coreKeys.has(column.key)
      ) {
        keys.add(column.key);
      }
    });
    return columns.filter((column) => keys.has(column.key));
  }, [columns, canCompactColumns]);
  const compactColumns = canCompactColumns && !showAllColumns;
  const visibleColumns = compactColumns ? essentialColumns : columns;
  const hiddenColumnCount = columns.length - visibleColumns.length;
  const requestAddColumn = () => {
    if (canCompactColumns) setShowAllColumns(true);
    onAddColumn();
  };

  const hasFilters =
    Boolean(globalSearch.trim()) ||
    columns.some((column) => Boolean(columnFilters[column.key]?.trim())) ||
    attachmentFilter !== 'all';

  const filteredRows = useMemo(() => {
    const normalizedFilters = new Map<string, string>(
      columns
        .map(
          (column): [string, string] => [
            column.key,
            columnFilters[column.key]?.trim() ?? '',
          ],
        )
        .filter(([, value]) => Boolean(value)),
    );
    const globalTerm = globalSearch.trim().toLowerCase();
    return rows
      .map((row, index) => ({ row, index }))
      .filter(({ row }) => {
        if (attachmentFilter === 'with' && !row.attachment) return false;
        if (attachmentFilter === 'without' && row.attachment) return false;
        if (globalTerm) {
          const haystack = columns
            .map((column) => filterCellText(row, column, columns))
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(globalTerm)) return false;
        }
        for (const column of columns) {
          const filter = normalizedFilters.get(column.key);
          if (!filter) continue;
          const value = filterCellText(row, column, columns);
          if (column.type === 'select' || column.type === 'checkbox') {
            if (value !== filter) return false;
          } else if (
            !value
              .toLocaleLowerCase('es')
              .includes(filter.toLocaleLowerCase('es'))
          ) {
            return false;
          }
        }
        return true;
      });
  }, [attachmentFilter, columnFilters, columns, globalSearch, rows]);

  function clearFilters() {
    setColumnFilters({});
    setAttachmentFilter('all');
    setGlobalSearch('');
  }

  useEffect(() => {
    stateRef.current = { columns, rows };
  }, [columns, rows]);

  const updateCell = useCallback(
    (rowId: string, columnKey: string, value: SstMatrixCell) => {
      const current = stateRef.current;
      onChange(
        current.columns,
        current.rows.map((row) =>
          row.id === rowId
            ? { ...row, cells: { ...row.cells, [columnKey]: value } }
            : row,
        ),
      );
    },
    [onChange],
  );

  const removeRow = useCallback(
    async (row: SstMatrixRow) => {
      if (
        rowHasData(row) &&
        !(await confirmAction('¿Eliminar esta fila y sus datos?'))
      ) {
        return;
      }
      const current = stateRef.current;
      onChange(
        current.columns,
        current.rows.filter((item) => item.id !== row.id),
      );
    },
    [onChange],
  );

  const updateAttachment = useCallback(
    (rowId: string, attachment: SstMatrixAttachment | null) => {
      const current = stateRef.current;
      onChange(
        current.columns,
        current.rows.map((row) =>
          row.id === rowId ? { ...row, attachment } : row,
        ),
      );
    },
    [onChange],
  );

  function addRow() {
    onChange(columns, [...rows, emptyRow(columns)]);
  }

  function moveColumn(column: SstMatrixColumn, direction: -1 | 1) {
    const index = columns.findIndex((item) => item.key === column.key);
    const next = index + direction;
    if (index < 0 || next < 0 || next >= columns.length) return;
    const reordered = [...columns];
    [reordered[index], reordered[next]] = [reordered[next], reordered[index]];
    onChange(reordered, rows);
  }

  async function removeColumn(column: SstMatrixColumn) {
    if (columns.length === 1) {
      void notifyAction('La matriz debe conservar al menos una columna.');
      return;
    }
    const hasData = rows.some((row) => {
      const value = row.cells[column.key];
      return value !== null && value !== undefined && value !== '';
    });
    if (
      hasData &&
      !(await confirmAction(
        `¿Eliminar la columna "${column.label}" y todos sus datos?`,
      ))
    ) {
      return;
    }
    onChange(
      columns.filter((item) => item.key !== column.key),
      rows.map((row) => {
        const cells = { ...row.cells };
        delete cells[column.key];
        return { ...row, cells };
      }),
    );
  }

  const handleUploadAttachment = useCallback(
    async (row: SstMatrixRow, file: File) => {
      if (!onUploadAttachment) return;
      if (file.type !== 'application/pdf') {
        setAttachmentErrors((current) => ({
          ...current,
          [row.id]: 'El archivo debe ser un PDF.',
        }));
        return;
      }
      setAttachmentErrors((current) => {
        const next = { ...current };
        delete next[row.id];
        return next;
      });
      setUploadingRowId(row.id);
      try {
        const attachment = await onUploadAttachment(file);
        updateAttachment(row.id, attachment);
      } catch (error) {
        setAttachmentErrors((current) => ({
          ...current,
          [row.id]:
            error instanceof Error
              ? error.message
              : 'No se pudo subir el PDF.',
        }));
      } finally {
        setUploadingRowId(null);
      }
    },
    [onUploadAttachment, updateAttachment],
  );

  async function handleRemoveAttachment(row: SstMatrixRow) {
    if (!(await confirmAction('¿Quitar el PDF de esta fila?'))) return;
    updateAttachment(row.id, null);
  }

  return (
    <div className="flex-matrix" data-expanded={fullscreen.expanded} data-density={dense ? "compact" : "normal"}>
      <div className="flex-matrix__toolbar">
        <div className="flex-matrix__toolbar-info" role="status">
          <strong>{filteredRows.length}</strong>
          {hasFilters ? ` de ${rows.length}` : ''} filas ·{' '}
          <strong>{visibleColumns.length}</strong>
          {compactColumns ? ` de ${columns.length}` : ''} columnas
          {hiddenColumnCount > 0 && (
            <span className="flex-matrix__hidden-note">
              {' '}
              · {hiddenColumnCount} oculta{hiddenColumnCount === 1 ? '' : 's'}
            </span>
          )}
          {hasFilters && (
            <button
              type="button"
              className="flex-matrix__clear-filters"
              onClick={clearFilters}
            >
              Limpiar filtros
            </button>
          )}
        </div>
        <div className="flex-matrix__toolbar-search">
          <input
            className="input flex-matrix__global-search"
            type="search"
            placeholder="Buscar en la matriz…"
            value={globalSearch}
            aria-label="Buscar en la matriz"
            onChange={(event) => setGlobalSearch(event.target.value)}
          />
        </div>
        <div className="row-actions">
          <button
            type="button"
            className={`button button--small ${filtersOpen ? 'button--primary' : 'button--ghost'}`}
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((current) => !current)}
          >
            {filtersOpen ? 'Ocultar filtros' : 'Filtrar'}
          </button>
          {!readOnly && (
            <>
              {canCompactColumns && (
                <button
                  type="button"
                  className="button button--ghost button--small"
                  aria-pressed={showAllColumns}
                  onClick={() => setShowAllColumns((current) => !current)}
                  title={
                    showAllColumns
                      ? 'Mostrar solo las columnas esenciales'
                      : 'Mostrar todas las columnas de la matriz'
                  }
                >
                  {showAllColumns
                    ? `Ver esenciales (${essentialColumns.length})`
                    : `Ver todas (${columns.length})`}
                </button>
              )}
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={requestAddColumn}
              >
                + Columna
              </button>
              <button
                type="button"
                className="button button--primary button--small"
                onClick={addRow}
              >
                + Fila
              </button>
            </>
          )}
        </div>
      </div>

      <div className="grid-controls">
        {fullscreen.button}
        <button type="button" aria-pressed={dense} onClick={() => setDense(!dense)}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" stroke="currentColor" strokeWidth="1.5"><path d="M1 3h14M1 8h14M1 13h14"/></svg>
          Vista compacta
        </button>
        {(edges.left || edges.right) && <div>
          <select aria-label="Ir a una columna" value="" onChange={e => {
            if (e.target.value !== '') jumpToColumn(Number(e.target.value));
          }}>
            <option disabled value="">Ir a columna…</option>
            {visibleColumns.map((column, i) =>
              <option value={i} key={column.key}>{i + 1} · {column.label}</option>
            )}
            <option value={visibleColumns.length}>{attachmentLabel}</option>
          </select>
          <button type="button" disabled={!edges.left} aria-label="Columnas anteriores" onClick={() => move(-1)}>←</button>
          <button type="button" disabled={!edges.right} aria-label="Columnas siguientes" onClick={() => move(1)}>→</button>
        </div>}
      </div>
      <div className="flex-matrix__scroll" ref={scrollRef} role="region" aria-label="Datos de la matriz" tabIndex={0}>
        <table className="flex-matrix__table" aria-label="Registros y evidencias">
          <thead>
            <tr>
              <th className="flex-matrix__index" scope="col">
                #
              </th>
              {visibleColumns.map((column, index) => (
                <th
                  key={column.key}
                  scope="col"
                  data-column={index}
                  tabIndex={-1}
                  style={{ minWidth: column.width ?? 160 }}
                >
                  <div className="flex-matrix__head">
                    <div>
                      <span className="flex-matrix__label">{column.label}</span>
                      <span className="flex-matrix__type">
                        {MATRIX_TYPE_LABELS[column.type]}
                        {column.required ? ' · obligatorio' : ''}
                      </span>
                    </div>
                    {!readOnly && (
                      <div className="flex-matrix__head-actions">
                        <button
                          type="button"
                          className="flex-matrix__icon"
                          title="Editar columna"
                          aria-label={`Editar columna ${column.label}`}
                          onClick={() => onEditColumn(column)}
                        >
                          ✎
                        </button>
                        <button
                          type="button"
                          className="flex-matrix__icon"
                          title="Mover a la izquierda"
                          aria-label={`Mover ${column.label} a la izquierda`}
                          disabled={index === 0}
                          onClick={() => moveColumn(column, -1)}
                        >
                          ←
                        </button>
                        <button
                          type="button"
                          className="flex-matrix__icon"
                          title="Mover a la derecha"
                          aria-label={`Mover ${column.label} a la derecha`}
                          disabled={index === columns.length - 1}
                          onClick={() => moveColumn(column, 1)}
                        >
                          →
                        </button>
                        <button
                          type="button"
                          className="flex-matrix__icon flex-matrix__icon--danger"
                          title="Eliminar columna"
                          aria-label={`Eliminar columna ${column.label}`}
                          onClick={() => removeColumn(column)}
                        >
                          ×
                        </button>
                      </div>
                    )}
                  </div>
                </th>
              ))}
              <th className="flex-matrix__attachment" scope="col" data-column={visibleColumns.length} tabIndex={-1}>
                {attachmentLabel}
              </th>
              {!readOnly && (
                <th className="flex-matrix__row-actions" scope="col">
                  <button
                    type="button"
                    className="flex-matrix__icon"
                    title="Agregar columna"
                    aria-label="Agregar columna"
                    onClick={requestAddColumn}
                  >
                    +
                  </button>
                </th>
              )}
            </tr>
            {filtersOpen && (
            <tr className="flex-matrix__filters">
              <th className="flex-matrix__index" scope="col">
                {hasFilters ? (
                  <button
                    type="button"
                    className="flex-matrix__filter-clear"
                    title="Limpiar filtros"
                    aria-label="Limpiar filtros"
                    onClick={clearFilters}
                  >
                    ×
                  </button>
                ) : (
                  <span className="flex-matrix__filter-label">Filtrar</span>
                )}
              </th>
              {visibleColumns.map((column) => (
                <th key={`filter-${column.key}`} scope="col">
                  {column.type === 'select' || column.type === 'checkbox' ? (
                    <select
                      className="flex-matrix__filter"
                      value={columnFilters[column.key] ?? ''}
                      aria-label={`Filtrar ${column.label}`}
                      onChange={(event) =>
                        setColumnFilters((current) => ({
                          ...current,
                          [column.key]: event.target.value,
                        }))
                      }
                    >
                      <option value="">Todos</option>
                      {filterOptions(rows, column, getColumnOptions).map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      className="flex-matrix__filter"
                      type="search"
                      placeholder="Filtrar…"
                      value={columnFilters[column.key] ?? ''}
                      aria-label={`Filtrar ${column.label}`}
                      onChange={(event) =>
                        setColumnFilters((current) => ({
                          ...current,
                          [column.key]: event.target.value,
                        }))
                      }
                    />
                  )}
                </th>
              ))}
              <th className="flex-matrix__attachment" scope="col">
                <select
                  className="flex-matrix__filter"
                  value={attachmentFilter}
                  aria-label="Filtrar por PDF"
                  onChange={(event) =>
                    setAttachmentFilter(
                      event.target.value as 'all' | 'with' | 'without',
                    )
                  }
                >
                  <option value="all">Todos</option>
                  <option value="with">Con PDF</option>
                  <option value="without">Sin PDF</option>
                </select>
              </th>
              {!readOnly && (
                <th className="flex-matrix__row-actions" scope="col" />
              )}
            </tr>
            )}
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td
                  className="flex-matrix__empty"
                  colSpan={visibleColumns.length + (readOnly ? 2 : 3)}
                >
                  {readOnly
                    ? 'La matriz no tiene filas.'
                    : 'Aún no hay filas. Usa “+ Fila” o importa datos existentes.'}
                </td>
              </tr>
            )}
            {rows.length > 0 && filteredRows.length === 0 && (
              <tr>
                <td
                  className="flex-matrix__empty"
                  colSpan={visibleColumns.length + (readOnly ? 2 : 3)}
                >
                  No hay filas que coincidan con los filtros.
                  <button
                    type="button"
                    className="flex-matrix__clear-filters"
                    onClick={clearFilters}
                  >
                    Limpiar filtros
                  </button>
                </td>
              </tr>
            )}
            {filteredRows.map(({ row, index }) => (
              <MatrixRowView
                key={row.id}
                row={row}
                rowIndex={index}
                columns={columns}
                visibleColumns={visibleColumns}
                readOnly={readOnly}
                renderRowActions={renderRowActions}
                attachmentBucket={attachmentBucket}
                attachmentReadOnly={attachmentReadOnly}
                getColumnOptions={getColumnOptions}
                uploading={uploadingRowId === row.id}
                attachmentError={attachmentErrors[row.id]}
                onUploadAttachment={
                  onUploadAttachment ? handleUploadAttachment : undefined
                }
                onRemoveAttachment={handleRemoveAttachment}
                onCellChange={updateCell}
                onRemove={removeRow}
              />
            ))}
          </tbody>
        </table>
      </div>

      {!readOnly && (
        <button type="button" className="flex-matrix__add-row" onClick={addRow}>
          + Agregar fila
        </button>
      )}
    </div>
  );
}
