import type {
  SstMatrixCell,
  SstMatrixColumn,
  SstMatrixColumnType,
  SstMatrixRow,
} from '../../../api/tenantApi';

export const MATRIX_COLUMN_TYPES: Array<{
  value: SstMatrixColumnType;
  label: string;
  hint: string;
}> = [
  { value: 'text', label: 'Texto', hint: 'Nombre, código o descripción corta.' },
  {
    value: 'textarea',
    label: 'Texto largo',
    hint: 'Observaciones, controles o justificaciones.',
  },
  { value: 'number', label: 'Número', hint: 'Cantidades y valores numéricos.' },
  {
    value: 'currency',
    label: 'Moneda',
    hint: 'Valores en pesos con separadores.',
  },
  { value: 'percent', label: 'Porcentaje', hint: 'Valores de 0 a 100.' },
  { value: 'date', label: 'Fecha', hint: 'Calendario con formato año-mes-día.' },
  {
    value: 'select',
    label: 'Lista de opciones',
    hint: 'Valores predefinidos como Sí/No o Alto/Medio/Bajo.',
  },
  { value: 'checkbox', label: 'Sí / No', hint: 'Cumple, verificado o aplica.' },
  {
    value: 'formula',
    label: 'Fórmula',
    hint: 'Calcula con otras columnas: {probabilidad} * {consecuencia}.',
  },
];

export const MATRIX_TYPE_LABELS: Record<SstMatrixColumnType, string> =
  Object.fromEntries(
    MATRIX_COLUMN_TYPES.map((item) => [item.value, item.label]),
  ) as Record<SstMatrixColumnType, string>;

export function newMatrixRowId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `row-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function newColumnKey(
  existing: SstMatrixColumn[],
  prefix = 'columna',
): string {
  const used = new Set(existing.map((column) => column.key));
  let index = existing.length + 1;
  let key = `${prefix}_${index}`;
  while (used.has(key)) {
    index += 1;
    key = `${prefix}_${index}`;
  }
  return key;
}

export function defaultColumnWidth(type: SstMatrixColumnType): number {
  if (type === 'textarea') return 260;
  if (type === 'date') return 140;
  if (type === 'number' || type === 'currency' || type === 'percent') {
    return 110;
  }
  if (type === 'checkbox') return 90;
  if (type === 'formula') return 130;
  return 180;
}

export function emptyRow(columns: SstMatrixColumn[]): SstMatrixRow {
  const cells: Record<string, SstMatrixCell> = {};
  for (const column of columns) {
    cells[column.key] = column.type === 'checkbox' ? false : null;
  }
  return { id: newMatrixRowId(), cells, source_ref: null, attachment: null };
}

export function cellNumber(value: SstMatrixCell): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const normalized = value
      .replace(/\s/g, '')
      .replace(/\./g, '')
      .replace(/,/g, '.')
      .replace(/[^0-9.-]/g, '');
    const numeric = Number(normalized);
    return Number.isFinite(numeric) ? numeric : 0;
  }
  return 0;
}

/**
 * Evalúa una fórmula segura con referencias {columna}. Solo permite números,
 * paréntesis y las operaciones + - * /. No usa eval/Function para que funcione
 * con la CSP de producción (`script-src 'self'`).
 */
export function evaluateFormula(
  formula: string | null | undefined,
  row: SstMatrixRow,
  columns: SstMatrixColumn[],
  depth = 0,
): number | null {
  if (!formula?.trim() || depth > 12) return null;
  const columnByKey = new Map(columns.map((column) => [column.key, column]));
  const expression = formula.replace(/\{([A-Za-z][A-Za-z0-9_]*)\}/g, (_, key: string) => {
    const column = columnByKey.get(key);
    if (!column) return '0';
    if (column.type === 'formula') {
      return String(
        evaluateFormula(column.formula, row, columns, depth + 1) ?? 0,
      );
    }
    return String(cellNumber(row.cells[key]));
  });
  const result = evaluateArithmetic(expression);
  if (result === null) return null;
  return Math.round(result * 10000) / 10000;
}

/** Parser aritmético recursivo sin eval, apto para CSP estricta. */
function evaluateArithmetic(expression: string): number | null {
  const compact = expression.replace(/\s+/g, '');
  if (!compact) return null;
  const tokens = compact.match(/(?:\d+(?:\.\d*)?|\.\d+)|[()+\-*/]/g);
  if (!tokens || tokens.join('') !== compact) return null;
  let index = 0;

  function peek(): string | undefined {
    return tokens?.[index];
  }

  function consume(): string | undefined {
    const token = tokens?.[index];
    index += 1;
    return token;
  }

  function parseExpression(): number | null {
    let value = parseTerm();
    if (value === null) return null;
    while (peek() === '+' || peek() === '-') {
      const operator = consume();
      const right = parseTerm();
      if (right === null) return null;
      value = operator === '+' ? value + right : value - right;
    }
    return value;
  }

  function parseTerm(): number | null {
    let value = parseFactor();
    if (value === null) return null;
    while (peek() === '*' || peek() === '/') {
      const operator = consume();
      const right = parseFactor();
      if (right === null) return null;
      if (operator === '/' && right === 0) return null;
      value = operator === '*' ? value * right : value / right;
    }
    return value;
  }

  function parseFactor(): number | null {
    const token = peek();
    if (token === '+' || token === '-') {
      consume();
      const value = parseFactor();
      if (value === null) return null;
      return token === '-' ? -value : value;
    }
    if (token === '(') {
      consume();
      const value = parseExpression();
      if (value === null || peek() !== ')') return null;
      consume();
      return value;
    }
    if (token && /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(token)) {
      consume();
      const value = Number(token);
      return Number.isFinite(value) ? value : null;
    }
    return null;
  }

  const result = parseExpression();
  if (result === null || index !== tokens.length || !Number.isFinite(result)) {
    return null;
  }
  return result;
}

export function formatCell(
  value: SstMatrixCell,
  column: SstMatrixColumn,
): string {
  if (column.type === 'formula') return '';
  if (value === null || value === undefined || value === '') return '';
  if (column.type === 'checkbox') return value ? 'Sí' : 'No';
  if (column.type === 'currency') {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0,
    }).format(cellNumber(value));
  }
  if (column.type === 'percent') {
    return `${new Intl.NumberFormat('es-CO', {
      maximumFractionDigits: 2,
    }).format(cellNumber(value))}%`;
  }
  if (column.type === 'number') {
    return new Intl.NumberFormat('es-CO', {
      maximumFractionDigits: 4,
    }).format(cellNumber(value));
  }
  return String(value);
}

export function resolveCellValue(
  row: SstMatrixRow,
  column: SstMatrixColumn,
  columns: SstMatrixColumn[],
): SstMatrixCell {
  if (column.type === 'formula') {
    return evaluateFormula(column.formula, row, columns);
  }
  return row.cells[column.key] ?? null;
}

function csvCell(value: string): string {
  if (/[";\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function downloadMatrixCsv(
  name: string,
  columns: SstMatrixColumn[],
  rows: SstMatrixRow[],
): void {
  const header = columns.map((column) => csvCell(column.label)).join(';');
  const lines = rows.map((row) =>
    columns
      .map((column) => {
        const value = resolveCellValue(row, column, columns);
        if (column.type === 'formula') {
          const numeric = typeof value === 'number' ? value : null;
          return csvCell(
            numeric === null
              ? ''
              : new Intl.NumberFormat('es-CO', {
                  maximumFractionDigits: 4,
                }).format(numeric),
          );
        }
        return csvCell(formatCell(value, column));
      })
      .join(';'),
  );
  const csv = `\uFEFF${[header, ...lines].join('\r\n')}`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'matriz'}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
