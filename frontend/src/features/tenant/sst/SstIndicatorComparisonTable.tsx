import { useMemo } from 'react';
import {
  formatIndicatorByCode,
  usesRatePer100k,
} from './indicatorData';
import type { SstIndicatorFamilyId } from './indicatorFamilies';
import type {
  SstIndicatorFamiliesResult,
  SyncedIndicatorRow,
} from './useSstIndicatorFamilies';

export type IndicatorComparisonFamily = SstIndicatorFamilyId;

export interface IndicatorComparisonDelta {
  diff: number;
  text: string;
  label: 'Mejora' | 'Desmejora' | 'Sin cambio';
  tone: 'ok' | 'danger' | 'neutral';
}

export interface ComparisonRowIndex {
  byKey: Map<string, SyncedIndicatorRow>;
  byIndicator: Map<string, SyncedIndicatorRow>;
}

export function computeIndicatorDelta(
  current: number | null,
  previous: number | null,
  lowerIsBetter = false,
  unit = 'pp',
): IndicatorComparisonDelta | null {
  if (current == null || previous == null) return null;
  if (!Number.isFinite(current) || !Number.isFinite(previous)) return null;
  const diff = Math.round((current - previous) * 100) / 100;
  if (Math.abs(diff) < 0.005) {
    return {
      diff: 0,
      text: `0.00 ${unit}`,
      label: 'Sin cambio',
      tone: 'neutral',
    };
  }
  const improved = lowerIsBetter ? diff < 0 : diff > 0;
  return {
    diff,
    text: `${diff > 0 ? '+' : ''}${diff.toFixed(2)} ${unit}`,
    label: improved ? 'Mejora' : 'Desmejora',
    tone: improved ? 'ok' : 'danger',
  };
}

export function comparisonRowsForFamily(
  result: SstIndicatorFamiliesResult,
  family: IndicatorComparisonFamily,
): SyncedIndicatorRow[] {
  if (family === 'estructura') return result.structureRows;
  if (family === 'proceso') return result.processRows;
  return result.resultRows;
}

export function comparisonFamilyLabel(
  family: IndicatorComparisonFamily,
): string {
  if (family === 'estructura') return 'Estructura';
  if (family === 'proceso') return 'Proceso';
  return 'Resultado';
}

export function isLowerBetterComparisonRow(
  row: Pick<SyncedIndicatorRow, 'family' | 'official'>,
): boolean {
  return row.family === 'resultado' && row.official;
}

export function indexComparisonRows(
  rows: SyncedIndicatorRow[],
): ComparisonRowIndex {
  const byKey = new Map<string, SyncedIndicatorRow>();
  const byIndicator = new Map<string, SyncedIndicatorRow>();
  for (const row of rows) {
    byKey.set(row.key, row);
    const label = row.indicator.trim().toLowerCase();
    if (label && !byIndicator.has(label)) byIndicator.set(label, row);
  }
  return { byKey, byIndicator };
}

export function findComparisonRow(
  index: ComparisonRowIndex,
  current: Pick<SyncedIndicatorRow, 'key' | 'indicator'>,
): SyncedIndicatorRow | null {
  return (
    index.byKey.get(current.key) ??
    index.byIndicator.get(current.indicator.trim().toLowerCase()) ??
    null
  );
}

export function SstIndicatorComparisonTable({
  year,
  previousYear,
  family,
  currentRows,
  previousRows,
  isLoading = false,
  isError = false,
}: {
  year: number;
  previousYear: number;
  family: IndicatorComparisonFamily;
  currentRows: SyncedIndicatorRow[];
  previousRows: SyncedIndicatorRow[];
  isLoading?: boolean;
  isError?: boolean;
}) {
  const previousIndex = useMemo(
    () => indexComparisonRows(previousRows),
    [previousRows],
  );

  if (isLoading) {
    return (
      <p className="table-secondary sst-indicator-comparison__state">
        Cargando resultados de {previousYear} para comparar con {year}…
      </p>
    );
  }

  return (
    <div className="sst-indicator-comparison__body">
      {isError && (
        <p className="sst-indicator-comparison__error" role="alert">
          No se pudieron cargar todos los datos de {previousYear}; los
          indicadores sin información se muestran como «Sin dato».
        </p>
      )}
      <div className="table-wrap" tabIndex={0}>
        <table
          className="data-table data-table--wide sst-indicator-comparison__table"
          aria-label={`Comparación de indicadores de ${comparisonFamilyLabel(
            family,
          ).toLowerCase()} entre ${previousYear} y ${year}`}
        >
          <thead>
            <tr>
              <th>Indicador</th>
              <th className="table-number">{previousYear}</th>
              <th className="table-number">{year}</th>
              <th>Variación</th>
              <th>Lectura</th>
            </tr>
          </thead>
          <tbody>
            {currentRows.map((row) => {
              const previousRow = findComparisonRow(previousIndex, row);
              const previousValue = previousRow?.result ?? null;
              const delta = computeIndicatorDelta(
                row.result,
                previousValue,
                isLowerBetterComparisonRow(row),
                usesRatePer100k(row.code) ? 'por 100.000' : 'pp',
              );
              return (
                <tr key={row.key}>
                  <td>
                    <div className="table-primary">{row.indicator}</div>
                    <div className="table-secondary">
                      {row.isCustom ? 'Propio' : row.code}
                      {row.official ? ' · Resultado oficial' : ''}
                    </div>
                  </td>
                  <td className="table-number">
                    {previousValue == null ? (
                      <span className="table-secondary">Sin dato</span>
                    ) : (
                      formatIndicatorByCode(row.code, previousValue)
                    )}
                  </td>
                  <td className="table-number">
                    {row.result == null ? (
                      <span className="table-secondary">Sin dato</span>
                    ) : (
                      formatIndicatorByCode(row.code, row.result)
                    )}
                  </td>
                  <td>
                    <span
                      className={`badge sst-comparison-delta sst-comparison-delta--${
                        delta?.tone ?? 'neutral'
                      }`}
                    >
                      {delta ? delta.text : 'Sin dato'}
                    </span>
                  </td>
                  <td>
                    {delta ? (
                      delta.label
                    ) : (
                      <span className="table-secondary">Sin dato</span>
                    )}
                  </td>
                </tr>
              );
            })}
            {currentRows.length === 0 && (
              <tr>
                <td colSpan={5} className="table-empty">
                  No hay indicadores disponibles para comparar.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="table-secondary sst-indicator-comparison__note">
        Variación en puntos porcentuales (pp) para los indicadores porcentuales
        y en casos por 100.000 para prevalencia e incidencia de enfermedad
        laboral. En los indicadores oficiales de resultado de la Resolución 0312,
        un valor menor es mejor. «Sin dato» significa que la fuente no tiene
        información registrada para ese año.
      </p>
    </div>
  );
}
