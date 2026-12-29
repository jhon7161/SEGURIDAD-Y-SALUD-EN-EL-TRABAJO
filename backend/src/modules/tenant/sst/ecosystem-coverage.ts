import { SST_ECOSYSTEM_STANDARD_BY_CODE } from './ecosystem-catalog.generated.js';

export type CoverageStatus = 'complete' | 'partial' | 'gap' | 'not_applicable';

export interface CoverageCatalogRow {
  code: string;
  title: string;
  description: string;
  cycle: string;
  weight: number;
  sort_order: number;
  module_hint: string | null;
  action_path: string | null;
  action_label: string | null;
  module_path: string | null;
  has_workspace: boolean;
  applicable: boolean;
}

export interface CoverageItemInput {
  code: string;
  declaredStatus: string;
  verifiedStatus: string;
  verifiedLabel: string;
  verifiedScore: number;
  verifiedPct: number;
  evidenceValid: number;
  evidenceExpiring: number;
  evidenceExpired: number;
  evidenceTotal: number;
  hasValidEvidence: boolean;
  hasAutoEvidence: boolean;
  openActions: number;
  overdueActions: number;
  dueDate: string | null;
  missingEvidence: boolean;
}

export interface CoverageDesignInput {
  plan: Array<{ standards: string[]; status: string }>;
  training: Array<{ standards: string[]; status: string }>;
}

export interface CoverageRule {
  selfAssessment: boolean;
  verification: boolean;
  planActivity: boolean;
  trainingActivity: boolean;
  indicator: boolean;
}

export const DEFAULT_COVERAGE_RULE: CoverageRule = {
  selfAssessment: true,
  verification: true,
  planActivity: true,
  trainingActivity: true,
  indicator: false,
};

export function normalizeCoverageRule(
  raw?: Partial<CoverageRule> | null,
): CoverageRule {
  return {
    selfAssessment: raw?.selfAssessment ?? true,
    verification: raw?.verification ?? true,
    planActivity: raw?.planActivity ?? true,
    trainingActivity: raw?.trainingActivity ?? true,
    indicator: raw?.indicator ?? false,
  };
}

export type CoverageCriterionKey =
  | 'self_assessment'
  | 'verification'
  | 'plan_activity'
  | 'training_activity'
  | 'indicator';

export interface CoverageCriterion {
  key: CoverageCriterionKey;
  label: string;
  met: boolean;
}

const CYCLE_LABELS: Record<string, string> = {
  planear: 'Planear',
  hacer: 'Hacer',
  verificar: 'Verificar',
  actuar: 'Actuar',
};

const DECLARED_LABELS: Record<string, string> = {
  pending: 'Pendiente',
  compliant: 'Cumple',
  partial: 'Parcial',
  non_compliant: 'No cumple',
  not_applicable: 'No aplica',
};

const STATUS_LABELS: Record<CoverageStatus, string> = {
  complete: 'Cobertura completa',
  partial: 'Cobertura parcial',
  gap: 'Brecha de cobertura',
  not_applicable: 'No aplica',
};

interface DesignCount {
  total: number;
  executed: number;
}

function countDesign(
  items: Array<{ standards: string[]; status: string }>,
): Map<string, DesignCount> {
  const result = new Map<string, DesignCount>();
  for (const item of items) {
    if (item.status === 'cancelled') continue;
    for (const code of new Set(item.standards)) {
      const current = result.get(code) ?? { total: 0, executed: 0 };
      current.total += 1;
      if (item.status === 'executed') current.executed += 1;
      result.set(code, current);
    }
  }
  return result;
}

function round2(value: number) {
  return Number(value.toFixed(2));
}

export function coverageLabels() {
  return STATUS_LABELS;
}

export function buildCoverageMatrix(input: {
  year: number;
  catalog: CoverageCatalogRow[];
  items: CoverageItemInput[];
  design: CoverageDesignInput;
  rules?: Record<string, Partial<CoverageRule> | null | undefined>;
}) {
  const itemByCode = new Map(input.items.map((item) => [item.code, item] as const));
  const planCounts = countDesign(input.design.plan);
  const trainingCounts = countDesign(input.design.training);

  const rows = input.catalog.map((catalog) => {
    const item = itemByCode.get(catalog.code);
    const guide = SST_ECOSYSTEM_STANDARD_BY_CODE.get(catalog.code);
    const plan = planCounts.get(catalog.code) ?? { total: 0, executed: 0 };
    const training = trainingCounts.get(catalog.code) ?? { total: 0, executed: 0 };
    const applicable = Boolean(catalog.applicable);
    const declaredStatus = applicable
      ? (item?.declaredStatus ?? 'pending')
      : (item?.declaredStatus ?? 'not_applicable');
    const verifiedStatus = applicable
      ? (item?.verifiedStatus ?? 'pending')
      : (item?.verifiedStatus ?? 'not_applicable');
    const noAplica =
      !applicable ||
      declaredStatus === 'not_applicable' ||
      verifiedStatus === 'not_applicable';
    const evaluated = !noAplica && declaredStatus !== 'pending';
    const verified = !noAplica && verifiedStatus === 'verified';
    const planned = !noAplica && plan.total > 0;
    const trained = !noAplica && training.total > 0;
    const hasIndicator = Boolean(item?.hasAutoEvidence);
    const rule = normalizeCoverageRule(input.rules?.[catalog.code]);
    const gaps: string[] = [];
    if (!noAplica) {
      if (rule.selfAssessment && !evaluated) {
        gaps.push('Autoevaluación pendiente');
      }
      if (rule.verification && !verified) {
        if (declaredStatus === 'compliant' && !item?.hasValidEvidence && !item?.hasAutoEvidence) {
          gaps.push('Evidencia vigente pendiente');
        } else if (declaredStatus === 'partial') {
          gaps.push('Cumplimiento parcial');
        } else if (declaredStatus === 'non_compliant') {
          gaps.push('No cumple');
        } else if (declaredStatus === 'compliant') {
          gaps.push('Verificación pendiente');
        }
        if ((item?.evidenceExpired ?? 0) > 0) gaps.push('Evidencia vencida');
      }
      if (rule.planActivity && !planned) {
        gaps.push('Sin actividad en el plan anual');
      }
      if (rule.trainingActivity && !trained) {
        gaps.push('Sin tema en el plan de capacitación');
      }
      if (rule.indicator && !hasIndicator) {
        gaps.push('Indicador pendiente');
      }
      if ((item?.overdueActions ?? 0) > 0) {
        gaps.push(`${item!.overdueActions} acción(es) vencida(s)`);
      }
    }
    const criteria: CoverageCriterion[] = [];
    if (rule.selfAssessment) {
      criteria.push({
        key: 'self_assessment',
        label: 'Autoevaluación',
        met: evaluated,
      });
    }
    if (rule.verification) {
      criteria.push({
        key: 'verification',
        label: 'Verificación con evidencia',
        met: verified,
      });
    }
    if (rule.planActivity) {
      criteria.push({
        key: 'plan_activity',
        label: 'Actividad en el plan anual',
        met: planned,
      });
    }
    if (rule.trainingActivity) {
      criteria.push({
        key: 'training_activity',
        label: 'Capacitación',
        met: trained,
      });
    }
    if (rule.indicator) {
      criteria.push({
        key: 'indicator',
        label: 'Indicador',
        met: hasIndicator,
      });
    }
    if (!noAplica && criteria.length === 0) {
      gaps.push('Configurar al menos un criterio de cobertura');
    }
    const met = criteria.filter((criterion) => criterion.met).length;
    const pct = noAplica
      ? 100
      : criteria.length > 0
        ? Math.round((met / criteria.length) * 100)
        : 0;
    const status: CoverageStatus = noAplica
      ? 'not_applicable'
      : pct === 100
        ? 'complete'
        : pct >= 50
          ? 'partial'
          : 'gap';
    return {
      code: catalog.code,
      title: catalog.title,
      description: catalog.description,
      cycle: catalog.cycle,
      cycleLabel: CYCLE_LABELS[catalog.cycle.toLowerCase()] ?? catalog.cycle,
      weight: catalog.weight,
      sort_order: catalog.sort_order,
      moduleHint: catalog.module_hint,
      actionPath: catalog.action_path,
      actionLabel: catalog.action_label,
      modulePath: catalog.module_path,
      legalNorm: guide?.legalNorm ?? '',
      hasWorkspace: Boolean(catalog.has_workspace),
      hasGuide: Boolean(guide),
      applicable,
      declaredStatus,
      declaredLabel: DECLARED_LABELS[declaredStatus] ?? declaredStatus,
      verifiedStatus,
      verifiedLabel:
        item?.verifiedLabel ??
        (noAplica ? 'No aplica en este plan' : 'Pendiente'),
      verifiedScore: item?.verifiedScore ?? 0,
      verifiedPct: item?.verifiedPct ?? 0,
      evidenceValid: item?.evidenceValid ?? 0,
      evidenceExpiring: item?.evidenceExpiring ?? 0,
      evidenceExpired: item?.evidenceExpired ?? 0,
      evidenceTotal: item?.evidenceTotal ?? 0,
      hasValidEvidence: item?.hasValidEvidence ?? false,
      hasAutoEvidence: item?.hasAutoEvidence ?? false,
      openActions: item?.openActions ?? 0,
      overdueActions: item?.overdueActions ?? 0,
      dueDate: item?.dueDate ?? null,
      missingEvidence: item?.missingEvidence ?? false,
      planActivities: plan.total,
      planExecuted: plan.executed,
      trainingActivities: training.total,
      trainingExecuted: training.executed,
      standardLink: `/app/sst?seccion=estandares&estandar=${catalog.code}&year=${input.year}`,
      coverage: {
        evaluated,
        verified,
        planned,
        trained,
        indicator: hasIndicator,
        criteria,
        rule,
        pct,
        status,
        statusLabel: STATUS_LABELS[status],
        gaps,
      },
    };
  });

  const active = rows.filter((row) => row.coverage.status !== 'not_applicable');
  const summary = {
    totalStandards: rows.length,
    applicableStandards: active.length,
    notApplicable: rows.length - active.length,
    evaluated: active.filter((row) => row.coverage.evaluated).length,
    verified: active.filter((row) => row.coverage.verified).length,
    withPlan: active.filter((row) => row.coverage.planned).length,
    withTraining: active.filter((row) => row.coverage.trained).length,
    withIndicator: active.filter((row) => row.coverage.indicator).length,
    withOpenActions: active.filter((row) => row.openActions > 0).length,
    withOverdueActions: active.filter((row) => row.overdueActions > 0).length,
    withoutEvidence: active.filter(
      (row) => !row.hasValidEvidence && !row.hasAutoEvidence,
    ).length,
    complete: active.filter((row) => row.coverage.status === 'complete').length,
    partial: active.filter((row) => row.coverage.status === 'partial').length,
    gap: active.filter((row) => row.coverage.status === 'gap').length,
    workspaceCovered: rows.filter((row) => row.hasWorkspace).length,
    guideCovered: rows.filter((row) => row.hasGuide).length,
    coveragePct:
      active.length > 0
        ? round2(
            active.reduce((sum, row) => sum + row.coverage.pct, 0) /
              active.length,
          )
        : 0,
  };

  return { summary, rows };
}

export type CoverageMatrix = ReturnType<typeof buildCoverageMatrix>;
export type CoverageRow = CoverageMatrix['rows'][number];
