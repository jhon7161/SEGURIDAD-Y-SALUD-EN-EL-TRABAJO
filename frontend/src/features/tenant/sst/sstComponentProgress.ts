import type {
  SstSelfAssessmentItem,
  SstSelfAssessmentItemStatus,
} from '../../api/tenantApi';
import {
  SST_COMPONENTS,
  type SstComponentDefinition,
  type SstComponentId,
} from './sstComponentsCatalog';

export type SstComponentProgressStatus =
  | 'complete'
  | 'in_progress'
  | 'warning'
  | 'pending'
  | 'not_applicable';

export interface SstComponentProgress {
  definition: SstComponentDefinition;
  items: SstSelfAssessmentItem[];
  applicableCount: number;
  compliantCount: number;
  partialCount: number;
  nonCompliantCount: number;
  pendingCount: number;
  notApplicableCount: number;
  weight: number;
  earned: number;
  compliancePct: number;
  status: SstComponentProgressStatus;
}

const COMPONENT_BY_ID = new Map<string, SstComponentDefinition>(
  SST_COMPONENTS.map((component) => [component.id, component]),
);

const COMPONENT_BY_STANDARD = new Map<string, SstComponentDefinition>();
for (const component of SST_COMPONENTS) {
  for (const code of component.standards) {
    if (!COMPONENT_BY_STANDARD.has(code)) {
      COMPONENT_BY_STANDARD.set(code, component);
    }
  }
}

export function isSstComponentId(value: unknown): value is SstComponentId {
  return typeof value === 'string' && COMPONENT_BY_ID.has(value);
}

export function getSstComponent(
  id: string | null | undefined,
): SstComponentDefinition | null {
  if (!id) return null;
  return COMPONENT_BY_ID.get(id) ?? null;
}

/** Componente de gestión al que pertenece un estándar (los 10 componentes lo particionan). */
export function componentForStandard(
  code: string | null | undefined,
): SstComponentDefinition | null {
  if (!code) return null;
  return COMPONENT_BY_STANDARD.get(code) ?? null;
}

function roundPct(value: number): number {
  return Math.round(Math.min(100, Math.max(0, value)) * 100) / 100;
}

export function computeSstComponentProgress(
  definition: SstComponentDefinition,
  items: ReadonlyArray<SstSelfAssessmentItem>,
): SstComponentProgress {
  const codeSet = new Set(definition.standards);
  const componentItems = items.filter((item) => codeSet.has(item.code));
  const applicableCount = componentItems.length;
  const countStatus = (status: SstSelfAssessmentItemStatus) =>
    componentItems.filter((item) => item.status === status).length;
  const compliantCount = countStatus('compliant');
  const partialCount = countStatus('partial');
  const nonCompliantCount = countStatus('non_compliant');
  const pendingCount = countStatus('pending');
  const notApplicableCount = countStatus('not_applicable');
  const weight = componentItems.reduce((sum, item) => sum + item.weight, 0);
  const earned = componentItems.reduce((sum, item) => sum + item.score, 0);
  const compliancePct = weight > 0 ? roundPct((earned / weight) * 100) : 0;

  let status: SstComponentProgressStatus;
  if (applicableCount === 0 || notApplicableCount === applicableCount) {
    status = 'not_applicable';
  } else if (
    pendingCount === 0 &&
    partialCount === 0 &&
    nonCompliantCount === 0
  ) {
    status = 'complete';
  } else if (pendingCount === applicableCount) {
    status = 'pending';
  } else if (pendingCount === 0) {
    status = 'warning';
  } else {
    status = 'in_progress';
  }

  return {
    definition,
    items: componentItems,
    applicableCount,
    compliantCount,
    partialCount,
    nonCompliantCount,
    pendingCount,
    notApplicableCount,
    weight,
    earned,
    compliancePct,
    status,
  };
}

export function buildSstComponentProgressMap(
  items: ReadonlyArray<SstSelfAssessmentItem>,
): SstComponentProgress[] {
  return SST_COMPONENTS.map((definition) =>
    computeSstComponentProgress(definition, items),
  );
}

/** Componente con menor cumplimiento entre los que tienen estándares aplicables. */
export function criticalSstComponent(
  progress: ReadonlyArray<SstComponentProgress>,
): SstComponentProgress | null {
  const candidates = progress.filter(
    (entry) => entry.applicableCount > 0 && entry.status !== 'not_applicable',
  );
  if (candidates.length === 0) return null;
  return [...candidates].sort(
    (a, b) => a.compliancePct - b.compliancePct || a.definition.id.localeCompare(b.definition.id),
  )[0]!;
}

export const COMPONENT_PROGRESS_LABELS: Record<SstComponentProgressStatus, string> = {
  complete: 'Completado',
  in_progress: 'En proceso',
  warning: 'Con brechas',
  pending: 'Pendiente',
  not_applicable: 'No aplica',
};
