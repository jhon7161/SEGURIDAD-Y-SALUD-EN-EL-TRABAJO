import type {
  SstMatrixCell,
  SstMatrixRow,
  SstSelfAssessmentItemStatus,
  SstStandardWorkspaceResponse,
} from '../../api/tenantApi';
import {
  formatIndicator,
  formatRatePer100k,
  percentage,
} from './indicatorData';
import type { SstIndicatorFamilyId } from './indicatorFamilies';
import { buildIndicatorMonthSnapshot } from './indicatorMonthly';
import type { SstIndicatorData } from './useSstIndicatorData';

export interface SyncedIndicatorRow {
  key: string;
  id: string;
  indicator: string;
  title: string;
  type: string;
  family: SstIndicatorFamilyId;
  definition: string;
  interpretation: string;
  threshold: string;
  formula: string;
  goal: number;
  period: string;
  source: string;
  audience: string;
  responsible: string;
  result: number | null;
  analysis: string;
  isCustom: boolean;
  official: boolean;
  status: SstSelfAssessmentItemStatus;
  code: string;
  sourceCodes: string[];
  detail: string | null;
  score: number;
  dueDate: string | null;
  evaluatedAt: string | null;
  evidence: string | null;
  actionPath: string | null;
  actionLabel: string | null;
  /** Marca filas de periodicidad mensual sin fuente mensual cuando se filtra un mes. */
  periodUnavailable: boolean;
}

export type StructureIndicatorRow = SyncedIndicatorRow;
export type ProcessIndicatorRow = SyncedIndicatorRow;
export type ResultIndicatorRow = SyncedIndicatorRow;

export interface StructureIndicatorSummary {
  total: number;
  applicable: number;
  compliant: number;
  partial: number;
  nonCompliant: number;
  pending: number;
  notApplicable: number;
  pct: number;
}

export interface OfficialResultSnapshot {
  code: string;
  value: number | null;
  detail: string;
  analysis: string;
}

export function cellNumberOrNull(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value.trim().replace(',', '.'));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function cellText(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

export function aggregateAssessmentStatus(
  statuses: SstSelfAssessmentItemStatus[],
): SstSelfAssessmentItemStatus {
  if (statuses.length === 0) return 'pending';
  const applicable = statuses.filter((status) => status !== 'not_applicable');
  if (applicable.length === 0) return 'not_applicable';
  if (applicable.includes('non_compliant')) return 'non_compliant';
  if (applicable.includes('partial')) return 'partial';
  if (applicable.includes('pending')) return 'pending';
  return 'compliant';
}

/**
 * Estado de indicadores cuyo resultado debe alcanzar o superar la meta
 * (proceso y resultados complementarios).
 */
export function statusForResult(
  result: number | null,
  goal: number,
): SstSelfAssessmentItemStatus {
  if (result == null) return 'pending';
  if (!Number.isFinite(goal)) return 'compliant';
  if (goal <= 0) return result <= 0 ? 'compliant' : 'non_compliant';
  if (result >= goal) return 'compliant';
  if (result >= goal * 0.5) return 'partial';
  return 'non_compliant';
}

/**
 * Estado de los indicadores mínimos de accidentalidad y ausentismo, donde
 * un resultado menor o igual a la meta es favorable.
 */
export function statusForLimit(
  result: number | null,
  goal: number,
): SstSelfAssessmentItemStatus {
  if (result == null) return 'pending';
  if (!Number.isFinite(goal)) return 'compliant';
  if (goal <= 0) return result <= 0 ? 'compliant' : 'non_compliant';
  if (result <= goal) return 'compliant';
  if (result <= goal * 2) return 'partial';
  return 'non_compliant';
}

export function savedRowsFromPayload(
  payload: Record<string, unknown> | null | undefined,
): SstMatrixRow[] {
  const rows = payload?.matrix_rows;
  return Array.isArray(rows) ? (rows as SstMatrixRow[]) : [];
}

export function savedRowsFromWorkspace(
  workspace: Pick<SstStandardWorkspaceResponse, 'record'>,
): SstMatrixRow[] {
  return savedRowsFromPayload(workspace.record?.payload);
}

/**
 * Combina filas calculadas en vivo con los ajustes guardados por el usuario.
 *
 * - Las columnas bloqueadas (periodo, trabajadores, accidentes, días, etc.)
 *   siempre provienen de la fuente sincronizada; nunca de una copia vieja.
 * - Metas, análisis y columnas propias guardadas se conservan.
 * - Las filas manuales del usuario (sin source_ref o de otro origen) se
 *   mantienen. Las filas antiguas de precarga que ya no corresponden a una
 *   fuente vigente no se muestran para evitar datos desactualizados.
 */
export function mergeLiveMatrixRows(
  savedRows: SstMatrixRow[],
  derivedRows: SstMatrixRow[],
  options: { prefixes: string[]; lockedKeys: string[] },
): SstMatrixRow[] {
  const locked = new Set(options.lockedKeys);
  const savedByRef = new Map<string, SstMatrixRow>();
  for (const row of savedRows) {
    if (row.source_ref) savedByRef.set(row.source_ref, row);
  }
  const mergedDerived = derivedRows.map((row) => {
    const saved = row.source_ref ? savedByRef.get(row.source_ref) : undefined;
    if (!saved) return row;
    const cells: Record<string, SstMatrixCell> = { ...row.cells };
    for (const [key, value] of Object.entries(saved.cells ?? {})) {
      if (!locked.has(key)) cells[key] = value;
    }
    return {
      ...row,
      id: saved.id || row.id,
      cells,
      attachment: saved.attachment ?? row.attachment ?? null,
    };
  });
  const manualRows = savedRows.filter((row) => {
    if (!row.source_ref) return true;
    if (row.source_ref.startsWith('example:')) return false;
    return !options.prefixes.some((prefix) =>
      row.source_ref?.startsWith(prefix),
    );
  });
  return [...mergedDerived, ...manualRows];
}

export function buildStructureSummary(
  rows: Array<Pick<SyncedIndicatorRow, 'status'>>,
): StructureIndicatorSummary {
  const applicable = rows.filter(
    (row) => row.status !== 'not_applicable',
  ).length;
  const compliant = rows.filter((row) => row.status === 'compliant').length;
  const partial = rows.filter((row) => row.status === 'partial').length;
  const nonCompliant = rows.filter(
    (row) => row.status === 'non_compliant',
  ).length;
  const pending = rows.filter((row) => row.status === 'pending').length;
  const notApplicable = rows.filter(
    (row) => row.status === 'not_applicable',
  ).length;
  return {
    total: rows.length,
    applicable,
    compliant,
    partial,
    nonCompliant,
    pending,
    notApplicable,
    pct: percentage(compliant, applicable),
  };
}

export function buildOfficialResultSnapshot(
  data: SstIndicatorData,
): Record<string, OfficialResultSnapshot> {
  return {
    '3.3.1': {
      code: '3.3.1',
      value: data.frequency,
      detail: `${data.atEvents.length} AT / ${data.workers} trabajadores`,
      analysis: `${data.atEvents.length} AT reportado(s) en ${data.year}; ${data.workers} trabajadores. Frecuencia de accidentalidad: ${formatIndicator(data.frequency)}.`,
    },
    '3.3.2': {
      code: '3.3.2',
      value: data.severity,
      detail: `${data.lostDays} de incapacidad + ${data.chargedDays} cargados / ${data.workers} trabajadores`,
      analysis: `${data.atEvents.length} AT reportado(s); ${data.lostDays} día(s) de incapacidad + ${data.chargedDays} día(s) cargado(s) = ${data.severityDays} días / ${data.workers} trabajadores; índice de severidad ${formatIndicator(data.severity)}.`,
    },
    '3.3.3': {
      code: '3.3.3',
      value: data.mortality,
      detail: `${data.fatalAtEvents.length} AT mortales / ${data.atEvents.length} AT`,
      analysis: `${data.fatalAtEvents.length} AT mortal(es) de ${data.atEvents.length} AT del año; proporción ${formatIndicator(data.mortality)}.`,
    },
    '3.3.4': {
      code: '3.3.4',
      value: data.prevalence,
      detail: `${data.prevalentElEvents.length} ${
        data.prevalentElEvents.length === 1
          ? 'caso existente'
          : 'casos existentes'
      } · promedio de ${data.averageWorkers} trabajadores`,
      analysis: `${data.prevalentElEvents.length} caso(s) existente(s) de enfermedad laboral; prevalencia ${formatRatePer100k(data.prevalence)} trabajadores con promedio de ${data.averageWorkers} trabajadores. Incluye casos diagnosticados en años anteriores que siguen activos.`,
    },
    '3.3.5': {
      code: '3.3.5',
      value: data.incidence,
      detail: `${data.newElEvents.length} ${
        data.newElEvents.length === 1 ? 'caso nuevo' : 'casos nuevos'
      } · promedio de ${data.averageWorkers} trabajadores`,
      analysis: `${data.newElEvents.length} caso(s) nuevo(s) de enfermedad laboral diagnosticado(s) en ${data.year}; incidencia ${formatRatePer100k(data.incidence)} trabajadores con promedio de ${data.averageWorkers} trabajadores.`,
    },
    '3.3.6': {
      code: '3.3.6',
      value: data.absenteeism,
      detail: `${data.totalIncapacityDays} días de incapacidad / ${data.scheduledDays} días programados`,
      analysis: `Incapacidades de origen común (EPS): ${data.commonIncapacityDays} día(s); origen laboral (ARL): ${data.workIncapacityDays} día(s); total: ${data.totalIncapacityDays} día(s); días programados: ${data.scheduledDays}; ausentismo por causa médica: ${formatIndicator(data.absenteeism)}.`,
    },
  };
}

/**
 * Resultados oficiales 3.3.1 a 3.3.6 para el mes seleccionado. Las métricas sin
 * datos del mes quedan en null para no mostrar 0 % cuando no hay registro.
 */
export function buildMonthlyOfficialResultSnapshot(
  data: SstIndicatorData,
  monthKey: string,
): Record<string, OfficialResultSnapshot> {
  const month = buildIndicatorMonthSnapshot(data, monthKey);
  const withoutAccidentData =
    month.frequency == null || month.severity == null;
  return {
    '3.3.1': {
      code: '3.3.1',
      value: month.frequency,
      detail: withoutAccidentData
        ? `Sin datos de accidentalidad en ${month.label}`
        : `${month.atEvents} AT / ${month.workers} trabajadores`,
      analysis:
        month.frequency == null
          ? `Sin datos de AT ni cuadro de turnos para ${month.label}.`
          : `${month.atEvents} AT reportado(s) en ${month.label}; ${month.workers} trabajadores. Frecuencia de accidentalidad: ${formatIndicator(month.frequency)}.`,
    },
    '3.3.2': {
      code: '3.3.2',
      value: month.severity,
      detail: withoutAccidentData
        ? `Sin datos de accidentalidad en ${month.label}`
        : `${month.lostDays} de incapacidad + ${month.chargedDays} cargados / ${month.workers} trabajadores`,
      analysis:
        month.severity == null
          ? `Sin datos de AT ni cuadro de turnos para ${month.label}.`
          : `${month.atEvents} AT reportado(s) en ${month.label}; ${month.lostDays} día(s) de incapacidad + ${month.chargedDays} día(s) cargado(s) = ${month.severityDays} días / ${month.workers} trabajadores; índice de severidad ${formatIndicator(month.severity)}.`,
    },
    '3.3.3': {
      code: '3.3.3',
      value: month.mortality,
      detail:
        month.atEvents > 0
          ? `${month.fatalAtEvents} AT mortales / ${month.atEvents} AT`
          : `Sin AT en ${month.label}`,
      analysis:
        month.mortality == null
          ? `Sin AT en ${month.label}; no hay proporción de mortalidad mensual.`
          : `${month.fatalAtEvents} AT mortal(es) de ${month.atEvents} AT en ${month.label}; proporción ${formatIndicator(month.mortality)}.`,
    },
    '3.3.4': {
      code: '3.3.4',
      value: month.prevalence,
      detail:
        month.prevalence == null
          ? `Sin datos de enfermedad laboral en ${month.label}`
          : `${month.prevalentElEvents} ${
              month.prevalentElEvents === 1
                ? 'caso existente'
                : 'casos existentes'
            } · promedio de ${month.workers} trabajadores`,
      analysis:
        month.prevalence == null
          ? `Sin casos de enfermedad laboral ni trabajadores para ${month.label}.`
          : `${month.prevalentElEvents} caso(s) existente(s) de enfermedad laboral en ${month.label}; prevalencia ${formatRatePer100k(month.prevalence)} trabajadores con promedio de ${month.workers} trabajadores.`,
    },
    '3.3.5': {
      code: '3.3.5',
      value: month.incidence,
      detail:
        month.incidence == null
          ? `Sin datos de enfermedad laboral en ${month.label}`
          : `${month.newElEvents} ${
              month.newElEvents === 1 ? 'caso nuevo' : 'casos nuevos'
            } · promedio de ${month.workers} trabajadores`,
      analysis:
        month.incidence == null
          ? `Sin casos de enfermedad laboral ni trabajadores para ${month.label}.`
          : `${month.newElEvents} caso(s) nuevo(s) de enfermedad laboral diagnosticado(s) en ${month.label}; incidencia ${formatRatePer100k(month.incidence)} trabajadores con promedio de ${month.workers} trabajadores.`,
    },
    '3.3.6': {
      code: '3.3.6',
      value: month.absenteeism,
      detail:
        month.absenteeism == null
          ? `Sin cuadro de turnos para ${month.label}`
          : `${month.totalIncapacityDays} días de incapacidad / ${month.scheduledDays} días programados`,
      analysis:
        month.absenteeism == null
          ? `Sin días programados del cuadro de turnos para ${month.label}; no se calcula ausentismo mensual.`
          : `Incapacidades de origen común (EPS): ${month.commonIncapacityDays} día(s); origen laboral (ARL): ${month.workIncapacityDays} día(s); total: ${month.totalIncapacityDays} día(s); días programados: ${month.scheduledDays}; ausentismo por causa médica en ${month.label}: ${formatIndicator(month.absenteeism)}.`,
    },
  };
}
