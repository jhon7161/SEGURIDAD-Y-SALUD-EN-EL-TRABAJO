import { useMemo } from 'react';
import type { SstMatrixRow } from '../../api/tenantApi';
import { newMatrixRowId } from './matrices/matrixUtils';
import type { StandardExampleOption } from './standardExampleCatalog';

const EXAMPLE_PREFIX = 'example:';

interface ExampleRef {
  batchId: string;
  optionId: string;
}

interface ExampleBatch extends ExampleRef {
  title: string;
  rowCount: number;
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
  const optionTitles = useMemo(
    () => new Map(options.map((option) => [option.id, option.title])),
    [options],
  );

  const batches = useMemo(() => {
    const grouped = new Map<string, ExampleBatch>();
    for (const row of rows) {
      const parsed = parseExampleRef(row.source_ref);
      if (!parsed) continue;
      const current = grouped.get(parsed.batchId);
      if (current) {
        current.rowCount += 1;
      } else {
        grouped.set(parsed.batchId, {
          ...parsed,
          title:
            optionTitles.get(parsed.optionId) ??
            `Ejemplo cargado (${parsed.optionId})`,
          rowCount: 1,
        });
      }
    }
    return [...grouped.values()];
  }, [optionTitles, rows]);

  const exampleRowCount = batches.reduce(
    (total, batch) => total + batch.rowCount,
    0,
  );

  function addExample() {
    if (!canEdit || options.length === 0) return;
    const option =
      options[batches.length % options.length] ?? options[0]!;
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

  function pinBatch(batch: ExampleBatch) {
    if (!canEdit) return;
    const otherRows = exampleRowCount - batch.rowCount;
    if (
      !window.confirm(
        `¿Fijar el ejemplo “${batch.title}”? Se quitarán los otros ${otherRows} registro(s) de ejemplo cargados. Las filas propias y la información existente no se modifican.`,
      )
    ) {
      return;
    }
    const next = rows
      .filter((row) => {
        const parsed = parseExampleRef(row.source_ref);
        return !parsed || parsed.batchId === batch.batchId;
      })
      .map((row) => {
        const parsed = parseExampleRef(row.source_ref);
        return parsed?.batchId === batch.batchId
          ? { ...row, source_ref: null }
          : row;
      });
    onChange(
      next,
      `Ejemplo fijado: ${batch.title}. Se quitaron los demás ejemplos cargados y la información existente se conservó. Guarda para mantener el cambio.`,
    );
  }

  if (!canEdit) return null;

  return (
    <section className="example-manager" aria-label="Ejemplos de la matriz">
      <div className="example-manager__head">
        <div className="example-manager__copy">
          <strong>Ejemplos de la matriz</strong>
          <p className="table-secondary">
            Carga ejemplos de apoyo sin sobrescribir lo que ya existe. Puedes
            fijar el que te sirva y quitar los demás.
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

      {batches.length > 0 && (
        <div className="example-manager__batches">
          <div className="example-manager__batches-head">
            <strong>{batches.length} ejemplo(s) cargado(s)</strong>
            <span className="table-secondary">
              {exampleRowCount} fila(s) marcadas como ejemplo · tus filas
              propias no se modifican
            </span>
          </div>
          <ul className="example-manager__list">
            {batches.map((batch) => (
              <li key={batch.batchId}>
                <div>
                  <strong>{batch.title}</strong>
                  <span className="table-secondary">
                    {batch.rowCount} fila(s) de ejemplo
                  </span>
                </div>
                <button
                  type="button"
                  className="button button--primary button--small"
                  onClick={() => pinBatch(batch)}
                >
                  Fijar y quitar los demás
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
