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
  Completo: 'ok',
  Norma: 'ok',
  Sí: 'ok',
  Apto: 'ok',
  Cumple: 'ok',
  Programada: 'warn',
  Reprogramada: 'warn',
  Pendiente: 'warn',
  'Por incluir': 'warn',
  Parcial: 'warn',
  Proceso: 'warn',
  'En ejecución': 'info',
  'En seguimiento': 'info',
  Semiautomático: 'info',
  Automático: 'info',
  Propio: 'info',
  Cancelada: 'danger',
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
}

interface CellInputProps {
  column: SstMatrixColumn;
  row: SstMatrixRow;
  columns: SstMatrixColumn[];
  disabled: boolean;
  onChange: (value: SstMatrixCell) => void;
}

function CellInput({
  column,
  row,
  columns,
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
    const tone = SELECT_TONES[String(value ?? '')] ?? '';
    return (
      <select
        className={`flex-matrix__input${tone ? ` flex-matrix__input--${tone}` : ''}`}
        value={value === null ? '' : String(value)}
        disabled={disabled}
        aria-label={column.label}
        onChange={(event) =>
          onChange(event.target.value === '' ? null : event.target.value)
        }
      >
        <option value="">—</option>
        {(column.options ?? []).map((option) => (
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
): string[] {
  if (column.type === 'checkbox') return ['Sí', 'No'];
  const values = new Set(column.options ?? []);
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
  readOnly: boolean;
  renderRowActions?: (row: SstMatrixRow, rowIndex: number) => ReactNode;
  attachmentBucket: StorageBucket;
  uploading: boolean;
  attachmentError?: string;
  onUploadAttachment?: (
    row: SstMatrixRow,
    file: File,
  ) => Promise<void>;
  onRemoveAttachment: (row: SstMatrixRow) => void;  onCellChange: (
    rowId: string,
    columnKey: string,
    value: SstMatrixCell,
  ) => void;
  onRemove: (row: SstMatrixRow) => void;
}

const MatrixRowView = memo(function MatrixRowView({
  row,
  rowIndex,
  columns,
  readOnly,
  renderRowActions,
  attachmentBucket,
  uploading,
  attachmentError,
  onUploadAttachment,
  onRemoveAttachment,
  onCellChange,
  onRemove,
}: MatrixRowViewProps) {
  const isExample = row.source_ref?.startsWith('example:') ?? false;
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
      {columns.map((column) => {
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
            {!readOnly && (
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
        ) : readOnly || !onUploadAttachment ? (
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
}: FlexibleMatrixGridProps) {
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

  const hasFilters =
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
    return rows
      .map((row, index) => ({ row, index }))
      .filter(({ row }) => {
        if (attachmentFilter === 'with' && !row.attachment) return false;
        if (attachmentFilter === 'without' && row.attachment) return false;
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
  }, [attachmentFilter, columnFilters, columns, rows]);

  function clearFilters() {
    setColumnFilters({});
    setAttachmentFilter('all');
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
    (row: SstMatrixRow) => {
      if (rowHasData(row) && !window.confirm('¿Eliminar esta fila y sus datos?')) {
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

  function removeColumn(column: SstMatrixColumn) {
    if (columns.length === 1) {
      window.alert('La matriz debe conservar al menos una columna.');
      return;
    }
    const hasData = rows.some((row) => {
      const value = row.cells[column.key];
      return value !== null && value !== undefined && value !== '';
    });
    if (
      hasData &&
      !window.confirm(
        `¿Eliminar la columna "${column.label}" y todos sus datos?`,
      )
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

  function handleRemoveAttachment(row: SstMatrixRow) {
    if (!window.confirm('¿Quitar el PDF de esta fila?')) return;
    updateAttachment(row.id, null);
  }

  return (
    <div className="flex-matrix">
      <div className="flex-matrix__toolbar">
        <div>
          <strong>{filteredRows.length}</strong>
          {hasFilters ? ` de ${rows.length}` : ''} filas ·{' '}
          <strong>{columns.length}</strong> columnas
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
        {!readOnly && (
          <div className="row-actions">
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={onAddColumn}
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
          </div>
        )}
      </div>

      <div className="flex-matrix__scroll">
        <table className="flex-matrix__table">
          <thead>
            <tr>
              <th className="flex-matrix__index" scope="col">
                #
              </th>
              {columns.map((column, index) => (
                <th
                  key={column.key}
                  scope="col"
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
              <th className="flex-matrix__attachment" scope="col">
                PDF actividad
              </th>
              {!readOnly && (
                <th className="flex-matrix__row-actions" scope="col">
                  <button
                    type="button"
                    className="flex-matrix__icon"
                    title="Agregar columna"
                    aria-label="Agregar columna"
                    onClick={onAddColumn}
                  >
                    +
                  </button>
                </th>
              )}
            </tr>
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
              {columns.map((column) => (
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
                      {filterOptions(rows, column).map((option) => (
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
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td
                  className="flex-matrix__empty"
                  colSpan={columns.length + (readOnly ? 2 : 3)}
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
                  colSpan={columns.length + (readOnly ? 2 : 3)}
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
                readOnly={readOnly}
                renderRowActions={renderRowActions}
                attachmentBucket={attachmentBucket}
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
