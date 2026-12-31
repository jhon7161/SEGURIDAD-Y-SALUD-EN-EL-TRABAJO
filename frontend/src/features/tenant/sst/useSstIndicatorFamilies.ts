import { useMemo } from 'react';
import {
  useGetSstSelfAssessmentQuery,
  useGetSstStandardWorkspaceQuery,
  type SstMatrixCell,
  type SstMatrixRow,
  type SstSelfAssessmentItem,
  type SstSelfAssessmentItemStatus,
} from '../../api/tenantApi';
import {
  INDICATOR_CATALOG,
  indicatorCatalogCells,
  indicatorCatalogKey,
  indicatorFamilyLabel,
  type SstIndicatorCatalogItem,
} from './indicatorCatalog';
import {
  familyFromCells,
  familyLabelFromKey,
  type SstIndicatorFamilyId,
} from './indicatorFamilies';
import { formatIndicator, percentage } from './indicatorData';
import {
  aggregateAssessmentStatus,
  buildMonthlyOfficialResultSnapshot,
  buildOfficialResultSnapshot,
  buildStructureSummary,
  cellNumberOrNull,
  cellText,
  savedRowsFromPayload,
  statusForLimit,
  statusForResult,
  type ProcessIndicatorRow,
  type ResultIndicatorRow,
  type StructureIndicatorRow,
  type StructureIndicatorSummary,
  type SyncedIndicatorRow,
} from './indicatorSync';
import {
  indicatorMonthLabel,
  isMonthlyIndicatorPeriod,
} from './indicatorPeriods';
import { useSstIndicatorData } from './useSstIndicatorData';
import { useSstProcessIndicatorResults } from './useSstProcessIndicatorResults';
import { STANDARD_BY_CODE } from './standardDefinitions.generated';

export type {
  ProcessIndicatorRow,
  ResultIndicatorRow,
  StructureIndicatorRow,
  StructureIndicatorSummary,
  SyncedIndicatorRow,
} from './indicatorSync';

const BASE_KEYS = new Set(
  INDICATOR_CATALOG.map((item) => indicatorCatalogKey(item)),
);

const STATUS_LABELS: Record<SstSelfAssessmentItemStatus, string> = {
  compliant: 'Cumple',
  partial: 'Parcial',
  non_compliant: 'No cumple',
  pending: 'Pendiente',
  not_applicable: 'No aplica',
};

interface AssessmentSummary {
  status: SstSelfAssessmentItemStatus;
  result: number | null;
  score: number;
  weight: number;
  responsible: string | null;
  dueDate: string | null;
  evaluatedAt: string | null;
  evidence: string | null;
  actionPath: string | null;
  actionLabel: string | null;
  analysis: string;
}

function summarizeStructureSources(
  sourceCodes: string[],
  byCode: Map<string, SstSelfAssessmentItem>,
): AssessmentSummary {
  const items = sourceCodes
    .map((code) => byCode.get(code))
    .filter((item): item is SstSelfAssessmentItem => Boolean(item));
  const statuses = sourceCodes.map(
    (code) => byCode.get(code)?.status ?? 'pending',
  );
  const status = aggregateAssessmentStatus(statuses);
  const weight = items.reduce((total, item) => total + item.weight, 0);
  const score = items.reduce((total, item) => total + item.score, 0);
  const result =
    status === 'not_applicable' || weight <= 0
      ? null
      : percentage(score, weight);
  const primary = items[0];
  const pick = <K extends keyof SstSelfAssessmentItem>(key: K) =>
    items.find((item) => item[key] != null)?.[key] ?? primary?.[key] ?? null;
  const codesLabel = sourceCodes.join(', ');
  const analysis =
    result == null
      ? `Cumplimiento de los estándares ${codesLabel}: sin evaluar (${STATUS_LABELS[status]}).`
      : `Cumplimiento de los estándares ${codesLabel}: ${formatIndicator(result)} (${STATUS_LABELS[status]}).`;
  return {
    status,
    result,
    score,
    weight,
    responsible: pick('responsible') as string | null,
    dueDate: pick('due_date') as string | null,
    evaluatedAt: pick('evaluated_at') as string | null,
    evidence: pick('evidence') as string | null,
    actionPath: pick('action_path') as string | null,
    actionLabel: pick('action_label') as string | null,
    analysis,
  };
}

interface RowMeta {
  key: string;
  id: string;
  family: SstIndicatorFamilyId;
  isCustom: boolean;
  official: boolean;
  code: string;
  sourceCodes: string[];
  status: SstSelfAssessmentItemStatus;
  result?: number | null;
  detail?: string | null;
  score?: number;
  dueDate?: string | null;
  evaluatedAt?: string | null;
  evidence?: string | null;
  actionPath?: string | null;
  actionLabel?: string | null;
  periodUnavailable?: boolean;
  defaultItem?: SstIndicatorCatalogItem;
}

function buildSyncedRow(
  cells: Record<string, unknown>,
  meta: RowMeta,
): SyncedIndicatorRow {
  const fallback = meta.defaultItem;
  const indicator =
    cellText(cells.indicator) || fallback?.indicator || 'Indicador propio';
  const goal = cellNumberOrNull(cells.goal) ?? fallback?.goal ?? 100;
  const result =
    meta.result !== undefined
      ? meta.result
      : cellNumberOrNull(cells.result);
  const type =
    cellText(cells.type) || fallback?.type || 'Propio';
  const definition =
    cellText(cells.definition) ||
    fallback?.definition ||
    'Definición pendiente por completar en el estándar 6.1.1.';
  const interpretation =
    cellText(cells.interpretation) ||
    fallback?.interpretation ||
    'Compara el resultado con la meta y define acciones cuando no se cumpla.';
  const threshold =
    cellText(cells.threshold) ||
    fallback?.threshold ||
    `Cumple si alcanza la meta (${goal}).`;
  const formula =
    cellText(cells.formula) || fallback?.formula || 'Fórmula por definir.';
  const period =
    cellText(cells.period) || fallback?.period || 'Anual';
  const source =
    cellText(cells.source) ||
    fallback?.source ||
    'Registro del indicador en el estándar 6.1.1.';
  const audience =
    cellText(cells.audience) ||
    fallback?.audience ||
    'Alta dirección, COPASST o Vigía y responsables del SG-SST.';
  const responsible =
    cellText(cells.responsible) || fallback?.responsible || 'SST';
  const analysis = cellText(cells.analysis) || fallback?.analysis || '';
  return {
    key: meta.key,
    id: meta.id,
    indicator,
    title: indicator,
    type,
    family: meta.family,
    definition,
    interpretation,
    threshold,
    formula,
    goal,
    period,
    source,
    audience,
    responsible,
    result,
    analysis,
    isCustom: meta.isCustom,
    official: meta.official,
    status: meta.status,
    code: meta.code,
    sourceCodes: meta.sourceCodes,
    detail: meta.detail ?? null,
    score: meta.score ?? 0,
    dueDate: meta.dueDate ?? null,
    evaluatedAt: meta.evaluatedAt ?? null,
    evidence: meta.evidence ?? null,
    actionPath: meta.actionPath ?? null,
    actionLabel: meta.actionLabel ?? null,
    periodUnavailable: meta.periodUnavailable ?? false,
  };
}

function monthlyUnavailableAnalysis(
  item: SstIndicatorCatalogItem,
  monthKey: string,
): string {
  return `Sin apertura mensual para ${indicatorMonthLabel(monthKey)}. La fuente de este indicador es anual (estándar ${item.linkStandardCode ?? item.standardCode ?? '6.1.1'}); selecciona «Todo el año» para consultar el resultado anual.`;
}

function mergeSavedCells(
  item: SstIndicatorCatalogItem,
  saved: SstMatrixRow | undefined,
): Record<string, SstMatrixCell> {
  const cells: Record<string, SstMatrixCell> = {
    ...indicatorCatalogCells(item),
  };
  if (!saved) return cells;
  for (const [key, value] of Object.entries(saved.cells ?? {})) {
    if (key === 'type' || key === 'family') continue;
    cells[key] = value;
  }
  return cells;
}

export interface SstIndicatorFamiliesResult {
  structureRows: StructureIndicatorRow[];
  structureSummary: StructureIndicatorSummary;
  processRows: ProcessIndicatorRow[];
  resultRows: ResultIndicatorRow[];
  officialResultRows: ResultIndicatorRow[];
  additionalResultRows: ResultIndicatorRow[];
  matrixRows: SstMatrixRow[];
  isLoading: boolean;
  isError: boolean;
}

export function useSstIndicatorFamilies(
  year: number,
  options?: { enabled?: boolean; month?: string | null },
): SstIndicatorFamiliesResult {
  const enabled = options?.enabled ?? true;
  const monthKey = options?.month ?? null;
  const assessmentQuery = useGetSstSelfAssessmentQuery(
    { year },
    { skip: !enabled },
  );
  const indicatorWorkspaceQuery = useGetSstStandardWorkspaceQuery(
    {
      code: '6.1.1',
      year,
    },
    { skip: !enabled },
  );
  const resultData = useSstIndicatorData(year, enabled);
  const assessmentItems = assessmentQuery.currentData?.items;
  const processResults = useSstProcessIndicatorResults(
    year,
    assessmentItems,
    enabled,
    monthKey,
  );
  const processMetrics = processResults.metrics;
  const processResultMetrics = processResults.resultMetrics;
  const processMonthlyMetrics = processResults.monthlyMetrics;
  const indicatorPayload = indicatorWorkspaceQuery.currentData?.record?.payload;

  const computed = useMemo(() => {
    const byCode = new Map<string, SstSelfAssessmentItem>();
    for (const item of assessmentItems ?? []) byCode.set(item.code, item);
    const savedRows = savedRowsFromPayload(indicatorPayload);
    const savedByRef = new Map<string, SstMatrixRow>();
    for (const row of savedRows) {
      if (row.source_ref) savedByRef.set(row.source_ref, row);
    }
    const customSavedRows = savedRows.filter(
      (row) => !row.source_ref || !BASE_KEYS.has(row.source_ref),
    );

    const structureRows: StructureIndicatorRow[] = [];
    const processRows: ProcessIndicatorRow[] = [];
    const resultRows: ResultIndicatorRow[] = [];
    const matrixRows: SstMatrixRow[] = [];
    const officialSnapshot = buildOfficialResultSnapshot(resultData);
    const monthlyOfficialSnapshot = monthKey
      ? buildMonthlyOfficialResultSnapshot(resultData, monthKey)
      : null;

    for (const item of INDICATOR_CATALOG) {
      const key = indicatorCatalogKey(item);
      const saved = savedByRef.get(key);
      const savedId = saved?.id ?? `catalog-${key}`;
      const cells = mergeSavedCells(item, saved);
      const sourceCodes = item.sourceStandardCodes ?? [];
      const code =
        sourceCodes[0] ??
        item.standardCode ??
        item.linkStandardCode ??
        '6.1.1';
      const savedAnalysis = cellText(saved?.cells?.analysis);
      const effectivePeriod = cellText(cells.period) || item.period;
      const monthPeriod = Boolean(
        monthKey && isMonthlyIndicatorPeriod(effectivePeriod),
      );
      const monthUnavailableDetail = monthKey
        ? `Sin apertura mensual para ${indicatorMonthLabel(monthKey)}`
        : 'Sin apertura mensual';

      if (item.family === 'estructura') {
        const summary = summarizeStructureSources(sourceCodes, byCode);
        cells.result = summary.result;
        if (!savedAnalysis || savedAnalysis === item.analysis) {
          cells.analysis = summary.analysis;
        }
        const row = buildSyncedRow(cells, {
          key,
          id: savedId,
          family: 'estructura',
          isCustom: false,
          official: false,
          code,
          sourceCodes,
          status: summary.status,
          result: summary.result,
          score: summary.score,
          dueDate: summary.dueDate,
          evaluatedAt: summary.evaluatedAt,
          evidence: summary.evidence,
          actionPath: summary.actionPath,
          actionLabel: summary.actionLabel,
          defaultItem: item,
        });
        structureRows.push(row);
      } else if (item.family === 'proceso') {
        const goal = cellNumberOrNull(cells.goal) ?? item.goal;
        const monthlyMetric = monthPeriod
          ? processMonthlyMetrics[item.indicator]
          : undefined;
        if (monthPeriod && !monthlyMetric) {
          cells.result = null;
          if (!savedAnalysis || savedAnalysis === item.analysis) {
            cells.analysis = monthlyUnavailableAnalysis(item, monthKey ?? '');
          }
          const row = buildSyncedRow(cells, {
            key,
            id: savedId,
            family: 'proceso',
            isCustom: false,
            official: false,
            code,
            sourceCodes: [],
            status: 'pending',
            result: null,
            detail: monthUnavailableDetail,
            periodUnavailable: true,
            defaultItem: item,
          });
          processRows.push(row);
        } else {
          const metric = monthPeriod
            ? monthlyMetric
            : processMetrics[item.indicator];
          const resultValue = metric ? metric.result : null;
          cells.result = resultValue;
          if (metric && (!savedAnalysis || savedAnalysis === item.analysis)) {
            cells.analysis = metric.analysis;
          }
          const row = buildSyncedRow(cells, {
            key,
            id: savedId,
            family: 'proceso',
            isCustom: false,
            official: false,
            code,
            sourceCodes: [],
            status: statusForResult(resultValue, goal),
            result: resultValue,
            detail: metric?.detail ?? null,
            defaultItem: item,
          });
          processRows.push(row);
        }
      } else if (item.official && item.standardCode) {
        const useMonthly = Boolean(monthPeriod && monthlyOfficialSnapshot);
        const snapshot = useMonthly
          ? monthlyOfficialSnapshot![item.standardCode]
          : officialSnapshot[item.standardCode];
        const value = snapshot?.value ?? null;
        const goal = cellNumberOrNull(cells.goal) ?? item.goal;
        cells.result = value;
        if (!savedAnalysis || savedAnalysis === item.analysis) {
          cells.analysis = snapshot?.analysis ?? item.analysis;
        }
        const row = buildSyncedRow(cells, {
          key,
          id: savedId,
          family: 'resultado',
          isCustom: false,
          official: true,
          code: item.standardCode,
          sourceCodes: [item.standardCode],
          status: statusForLimit(value, goal),
          result: value,
          detail: snapshot?.detail ?? null,
          defaultItem: item,
        });
        resultRows.push(row);
      } else {
        const goal = cellNumberOrNull(cells.goal) ?? item.goal;
        if (monthPeriod) {
          cells.result = null;
          if (!savedAnalysis || savedAnalysis === item.analysis) {
            cells.analysis = monthlyUnavailableAnalysis(item, monthKey ?? '');
          }
          const row = buildSyncedRow(cells, {
            key,
            id: savedId,
            family: 'resultado',
            isCustom: false,
            official: false,
            code: item.linkStandardCode ?? '6.1.1',
            sourceCodes: [],
            status: 'pending',
            result: null,
            detail: monthUnavailableDetail,
            periodUnavailable: true,
            defaultItem: item,
          });
          resultRows.push(row);
        } else {
          const resultMetric = processResultMetrics[item.indicator];
          const savedResult = cellNumberOrNull(cells.result);
          const resultValue = resultMetric?.result ?? savedResult;
          const linkedAssessment = item.linkStandardCode
            ? byCode.get(item.linkStandardCode)
            : undefined;
          const notApplicable =
            resultValue == null &&
            linkedAssessment?.status === 'not_applicable';
          const resultDetail =
            resultMetric?.result != null
              ? resultMetric.detail
              : notApplicable
                ? `Estándar ${item.linkStandardCode} no aplica en la autoevaluación de ${year}.`
                : savedResult != null
                  ? 'Resultado registrado en 6.1.1'
                  : (resultMetric?.detail ?? null);
          cells.result = resultValue;
          if (
            resultMetric &&
            (!savedAnalysis || savedAnalysis === item.analysis)
          ) {
            cells.analysis = resultMetric.analysis;
          }
          const row = buildSyncedRow(cells, {
            key,
            id: savedId,
            family: 'resultado',
            isCustom: false,
            official: false,
            code: item.linkStandardCode ?? '6.1.1',
            sourceCodes: [],
            status: notApplicable
              ? 'not_applicable'
              : statusForResult(resultValue, goal),
            result: resultValue,
            detail: resultDetail,
            defaultItem: item,
          });
          resultRows.push(row);
        }
      }

      matrixRows.push({
        id: savedId,
        source_ref: key,
        cells: {
          ...cells,
          family: indicatorFamilyLabel(item.family),
        },
        attachment: saved?.attachment ?? null,
      });
    }

    for (const row of customSavedRows) {
      const sourceCells = row.cells ?? {};
      const family = familyFromCells(sourceCells);
      const key = row.source_ref ?? row.id;
      const cells: Record<string, SstMatrixCell> = {
        ...sourceCells,
        family: sourceCells.family ?? familyLabelFromKey(family),
      };
      const goal = cellNumberOrNull(cells.goal) ?? 100;
      const customPeriod = cellText(cells.period) || 'Anual';
      const customMonthUnavailable =
        family !== 'estructura' &&
        Boolean(monthKey && isMonthlyIndicatorPeriod(customPeriod));
      const resultValue = customMonthUnavailable
        ? null
        : cellNumberOrNull(cells.result);
      const rawType = cellText(cells.type).toLowerCase();
      const status = customMonthUnavailable
        ? 'pending'
        : rawType === 'norma'
          ? statusForLimit(resultValue, goal)
          : statusForResult(resultValue, goal);
      const synced = buildSyncedRow(cells, {
        key,
        id: row.id || key,
        family,
        isCustom: true,
        official: false,
        code: '6.1.1',
        sourceCodes: [],
        status,
        result: resultValue,
        detail: customMonthUnavailable
          ? `Sin apertura mensual para ${
              monthKey ? indicatorMonthLabel(monthKey) : 'el mes seleccionado'
            }`
          : null,
        periodUnavailable: customMonthUnavailable,
      });
      if (family === 'estructura') structureRows.push(synced);
      else if (family === 'proceso') processRows.push(synced);
      else resultRows.push(synced);
      matrixRows.push({
        ...row,
        id: row.id || key,
        source_ref: row.source_ref ?? null,
        cells,
        attachment: row.attachment ?? null,
      });
    }

    return {
      structureRows,
      structureSummary: buildStructureSummary(structureRows),
      processRows,
      resultRows,
      officialResultRows: resultRows.filter((row) => row.official),
      additionalResultRows: resultRows.filter((row) => !row.official),
      matrixRows,
    };
  }, [
    assessmentItems,
    indicatorPayload,
    monthKey,
    processMetrics,
    processResultMetrics,
    processMonthlyMetrics,
    resultData,
    year,
  ]);

  return {
    ...computed,
    isLoading:
      assessmentQuery.isFetching ||
      indicatorWorkspaceQuery.isFetching ||
      resultData.isLoading ||
      processResults.isLoading,
    isError:
      assessmentQuery.isError ||
      indicatorWorkspaceQuery.isError ||
      resultData.isError ||
      processResults.isError,
  };
}

export function structureStatusLabel(
  status: SstSelfAssessmentItemStatus,
): string {
  return STATUS_LABELS[status];
}

export function indicatorSourceStandardTitle(code: string): string {
  return STANDARD_BY_CODE.get(code)?.title ?? code;
}
