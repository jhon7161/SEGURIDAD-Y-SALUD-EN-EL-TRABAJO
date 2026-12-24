import type {
  SstMatrixRow,
  SstSelfAssessmentItem,
  SstSelfAssessmentResponse,
  SstStandardWorkspaceResponse,
} from '../../api/tenantApi';
import {
  ANNUAL_PLAN_MONTHS,
  monthKeysForRange,
  newAnnualPlanActivity,
  type AnnualPlanActivity,
  type AnnualPlanMonthState,
} from './annualPlan';

export const PLANNING_CODES = ['2.1.1', '2.2.1', '2.3.1', '2.4.1'] as const;

export type PlanningCode = (typeof PLANNING_CODES)[number];

export type PlanningStepStatus =
  | 'complete'
  | 'in_progress'
  | 'pending'
  | 'warning';

export interface PlanningStep {
  code: PlanningCode;
  label: string;
  summary: string;
  status: PlanningStepStatus;
  to: string;
}

export interface PlanningWarning {
  text: string;
  to?: string;
  action?: string;
}

export interface MinimumPolicyObjective {
  key: string;
  objective: string;
  indicator: string;
  target: string;
  responsible: string;
}

/**
 * Objetivos mínimos del artículo 2.2.4.6.7 del Decreto 1072 de 2015.
 * La política debe incluirlos y el estándar 2.2.1 los desarrolla con
 * indicador, meta, periodo y responsable.
 */
export const MINIMUM_POLICY_OBJECTIVES: MinimumPolicyObjective[] = [
  {
    key: 'decree-1072-objective-1',
    objective:
      'Identificar los peligros, evaluar y valorar los riesgos y establecer los respectivos controles.',
    indicator: 'Peligros identificados y valorados con controles definidos (%)',
    target: '100',
    responsible: 'Responsable SST',
  },
  {
    key: 'decree-1072-objective-2',
    objective:
      'Proteger la seguridad y salud de todos los trabajadores mediante la mejora continua del SG-SST en la empresa.',
    indicator: 'Cumplimiento del Plan Anual de Trabajo (%)',
    target: '100',
    responsible: 'Responsable SST',
  },
  {
    key: 'decree-1072-objective-3',
    objective:
      'Cumplir la normatividad nacional vigente aplicable en materia de riesgos laborales.',
    indicator: 'Requisitos legales aplicables cumplidos (%)',
    target: '100',
    responsible: 'Responsable SST',
  },
];

export interface PolicyObjective {
  id: string;
  sourceRef: string;
  objective: string;
  indicator: string;
  target: string;
  period: string;
  responsible: string;
  status: string;
}

export interface LegalObjectiveCoverage {
  present: number;
  total: number;
  completeObjectives: number;
  complete: boolean;
}

function textValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  return typeof value === 'string' ? value : String(value);
}

function normalizedText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function rowCell(row: SstMatrixRow, ...keys: string[]): string {
  for (const key of keys) {
    const value = row.cells?.[key];
    if (value !== null && value !== undefined && String(value).trim()) {
      return textValue(value);
    }
  }
  return '';
}

export function objectiveFromRow(
  row: SstMatrixRow,
  index: number,
): PolicyObjective | null {
  const objective = rowCell(row, 'objective', 'objetivo');
  if (!objective.trim()) return null;
  return {
    id: row.id || `objective-${index}`,
    sourceRef: row.source_ref ?? '',
    objective,
    indicator: rowCell(row, 'indicator', 'indicador'),
    target: rowCell(row, 'goal', 'target', 'meta'),
    period: rowCell(row, 'period', 'periodo'),
    responsible: rowCell(row, 'responsible', 'responsable'),
    status: rowCell(row, 'status', 'estado'),
  };
}

export function objectivesFromWorkspace(
  workspace: SstStandardWorkspaceResponse | null | undefined,
): PolicyObjective[] {
  const payload = workspace?.record?.payload ?? {};
  const rows = Array.isArray(payload.matrix_rows)
    ? (payload.matrix_rows as SstMatrixRow[])
    : [];
  const fromRows = rows
    .map((row, index) => objectiveFromRow(row, index))
    .filter((item): item is PolicyObjective => Boolean(item));
  if (fromRows.length > 0) return fromRows;

  const legacyObjective = textValue(payload.objective);
  if (!legacyObjective.trim()) return [];
  return [
    {
      id: 'legacy-objective',
      sourceRef: '',
      objective: legacyObjective,
      indicator: textValue(payload.indicator),
      target: textValue(payload.target),
      period: textValue(payload.period),
      responsible: textValue(payload.responsible),
      status: textValue(payload.status),
    },
  ];
}

export function minimumObjectiveRows(): SstMatrixRow[] {
  return MINIMUM_POLICY_OBJECTIVES.map((item, index) => ({
    id: `decree-1072-objective-${index + 1}`,
    source_ref: item.key,
    cells: {
      objective: item.objective,
      indicator: item.indicator,
      goal: Number(item.target) || 100,
      period: 'Anual',
      responsible: item.responsible,
      status: 'Pendiente',
      result: '',
    },
  }));
}

export function matchesMinimumObjective(
  objective: PolicyObjective,
  minimum: MinimumPolicyObjective,
): boolean {
  if (objective.sourceRef === minimum.key) return true;
  const left = normalizedText(objective.objective);
  const right = normalizedText(minimum.objective);
  return Boolean(left && right && (left.includes(right) || right.includes(left)));
}

export function legalObjectiveCoverage(
  objectives: PolicyObjective[],
): LegalObjectiveCoverage {
  const present = MINIMUM_POLICY_OBJECTIVES.filter((minimum) =>
    objectives.some((objective) => matchesMinimumObjective(objective, minimum)),
  ).length;
  const completeObjectives = objectives.filter(
    (objective) =>
      objective.objective.trim() &&
      objective.indicator.trim() &&
      objective.target.trim() &&
      objective.responsible.trim(),
  ).length;
  return {
    present,
    total: MINIMUM_POLICY_OBJECTIVES.length,
    completeObjectives,
    complete:
      present === MINIMUM_POLICY_OBJECTIVES.length &&
      completeObjectives >= MINIMUM_POLICY_OBJECTIVES.length,
  };
}

export function missingMinimumObjectives(
  objectives: PolicyObjective[],
): MinimumPolicyObjective[] {
  return MINIMUM_POLICY_OBJECTIVES.filter(
    (minimum) =>
      !objectives.some((objective) =>
        matchesMinimumObjective(objective, minimum),
      ),
  );
}

export function assessmentGaps(
  assessment: SstSelfAssessmentResponse | null | undefined,
): SstSelfAssessmentItem[] {
  return (assessment?.items ?? [])
    .filter(
      (item) =>
        item.status === 'partial' || item.status === 'non_compliant',
    )
    .sort((a, b) => b.weight - a.weight || a.sort_order - b.sort_order);
}

export interface GapPlanOptions {
  year: number;
  objective: PolicyObjective | null;
  responsible: string;
  startDate: string;
  endDate: string;
  existingActivities: AnnualPlanActivity[];
}

export function buildActivitiesFromGaps(
  gaps: SstSelfAssessmentItem[],
  options: GapPlanOptions,
): AnnualPlanActivity[] {
  const existingSourceIds = new Set(
    options.existingActivities
      .map((activity) => activity.source_item_id)
      .filter(Boolean),
  );
  return gaps
    .filter((gap) => !existingSourceIds.has(gap.id))
    .map((gap) => {
      const startDate = options.startDate || `${options.year}-01-01`;
      const dueDate =
        gap.due_date || options.endDate || `${options.year}-12-31`;
      const endDate = dueDate < startDate ? startDate : dueDate;
      const monthMap: Record<string, AnnualPlanMonthState> = {};
      for (const month of monthKeysForRange(startDate, endDate)) {
        monthMap[month] = 'planned';
      }
      if (Object.keys(monthMap).length === 0) {
        for (const month of ANNUAL_PLAN_MONTHS) {
          monthMap[month.key] = 'planned';
        }
      }
      const objectiveText = options.objective
        ? `${options.objective.objective}${options.objective.target ? ` · Meta: ${options.objective.target}` : ''}`
        : '';
      const activity = newAnnualPlanActivity();
      return {
        ...activity,
        activity: `Cerrar brecha ${gap.code}: ${gap.title}`.slice(0, 240),
        objective: objectiveText,
        objective_id: options.objective?.id ?? '',
        source_standard_code: gap.code,
        source_item_id: gap.id,
        source_label: `Evaluación inicial 2.3.1 · ${gap.code}`,
        process: gap.group_name,
        responsible:
          gap.responsible?.trim() ||
          options.responsible.trim() ||
          'Responsable SST',
        start_date: startDate,
        end_date: endDate,
        months: monthMap,
        evidence:
          gap.verification_criteria?.trim() ||
          'Evidencia de cierre de la brecha.',
        follow_up_notes: gap.notes ?? '',
      };
    });
}

export function mergePlanActivities(
  existing: AnnualPlanActivity[],
  incoming: AnnualPlanActivity[],
): AnnualPlanActivity[] {
  const existingIds = new Set(
    existing.map((activity) => activity.source_item_id).filter(Boolean),
  );
  const existingKeys = new Set(
    existing.map((activity) => normalizedText(activity.activity)),
  );
  const additions = incoming.filter((activity) => {
    if (activity.source_item_id && existingIds.has(activity.source_item_id)) {
      return false;
    }
    return !existingKeys.has(normalizedText(activity.activity));
  });
  return [...existing, ...additions];
}

export function planningHref(
  code: PlanningCode | string,
  year: number,
  options: { from?: string; section?: string } = {},
): string {
  const params = new URLSearchParams({
    year: String(year),
    tab: 'registro',
  });
  if (options.from) params.set('from', options.from);
  if (options.section) params.set('section', options.section);
  return `/app/sst?seccion=estandares&estandar=${code}&${params.toString()}`;
}
