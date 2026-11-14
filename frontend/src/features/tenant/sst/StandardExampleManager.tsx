import { useMemo } from 'react';
import type { SstMatrixRow } from '../../api/tenantApi';
import { newMatrixRowId } from './matrices/matrixUtils';
import type { StandardExampleOption } from './standardExampleCatalog';

const EXAMPLE_PREFIX = 'example:';

interface ExampleRef {
  batchId: string;
  optionId: string;
}

export function buildExampleRef(batchId: string, optionId: string): string {
  return `${EXAMPLE_PREFIX}${batchId}:${optionId}`;
}

export function parseExampleRef(
  sourceRef: string | null | undefined,
): ExampleRef | null {
  if (!sourceRef?.startsWith(EXAMPLE_PREFIX)) return null;
  const rest = sourceRef.slice(EXAMPLE_PREFIX.length);
  const separator = rest.indexOf(':');
  if (separator <= 0) return null;
  const batchId = rest.slice(0, separator);
  const optionId = rest.slice(separator + 1);
  if (!batchId || !optionId) return null;
  return { batchId, optionId };
}

export function isExampleRow(row: SstMatrixRow): boolean {
  return parseExampleRef(row.source_ref) !== null;
}

interface StandardExampleManagerProps {
  options: StandardExampleOption[];
  rows: SstMatrixRow[];
  canEdit: boolean;
  onChange: (nextRows: SstMatrixRow[], notice: string) => void;
}

export function StandardExampleManager({
  options,
  rows,
  canEdit,
  onChange,
}: StandardExampleManagerProps) {
  const exampleRowCount = useMemo(
    () => rows.filter((row) => isExampleRow(row)).length,
    [rows],
  );
  const loadedBatches = useMemo(() => {
    const batchIds = new Set<string>();
    for (const row of rows) {
      const parsed = parseExampleRef(row.source_ref);
      if (parsed) batchIds.add(parsed.batchId);
    }
    return batchIds.size;
  }, [rows]);

  function addExample() {
    if (!canEdit || options.length === 0) return;
    const option = options[loadedBatches % options.length] ?? options[0]!;
    const batchId = newMatrixRowId();
    const appended: SstMatrixRow[] = option.rows.map((exampleRow) => ({
      ...exampleRow,
      id: newMatrixRowId(),
      cells: { ...exampleRow.cells },
      source_ref: buildExampleRef(batchId, option.id),
      attachment: null,
    }));

    onChange(
      [...rows, ...appended],
      `Se agregó el ejemplo “${option.title}” con ${appended.length} fila(s). Las filas y datos existentes no se modificaron.`,
    );
  }

  function removeExamples() {
    if (!canEdit || exampleRowCount === 0) return;
    if (
      !window.confirm(
        `¿Quitar ${exampleRowCount} fila(s) de ejemplo? Las filas propias y la información existente no se eliminan.`,
      )
    ) {
      return;
    }
    onChange(
      rows.filter((row) => !isExampleRow(row)),
      `Se quitaron ${exampleRowCount} fila(s) de ejemplo. Las filas propias y la información existente se conservaron.`,
    );
  }

  if (!canEdit) return null;

  return (
    <section className="example-manager" aria-label="Ejemplos de la matriz">
      <div className="example-manager__head">
        <div className="example-manager__copy">
          <strong>Ejemplos de la matriz</strong>
          <p className="table-secondary">
            Agrega un ejemplo de apoyo a la matriz sin sobrescribir lo que ya
            existe. Si no lo necesitas, quítalo con “Quitar ejemplos”.
          </p>
        </div>
        <div className="example-manager__actions">
          <button
            type="button"
            className="button button--primary button--small"
            onClick={addExample}
          >
            Agregar ejemplo
          </button>
          {exampleRowCount > 0 && (
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={removeExamples}
            >
              Quitar ejemplos
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
