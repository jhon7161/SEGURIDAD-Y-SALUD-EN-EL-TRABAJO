import { structuredStandards } from './standard-proof.js';
import { evidenceBlockSql } from './evidence-policy.js';
import { validateDeadlineAccounts } from './deadline-accounts.js';
import { loadReviewTrace, reviewTrace, operationalDestination } from './standard-trace.js';
import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { loadAutoEvidence, type AutoResult } from './auto-evidence.js';
import {
  SST_ECOSYSTEM_CONNECTION_FLOWS,
  SST_ECOSYSTEM_SECTOR_PACKAGES,
  SST_ECOSYSTEM_STANDARD_BY_CODE,
} from './ecosystem-catalog.generated.js';
import { executionReviewSchema, reevaluationSchema, type EcosystemDesignInput, type EcosystemReevaluation } from './ecosystem-schemas.js';
import type { CoverageRule, CoverageMatrix } from './ecosystem-coverage.js';
import { inferActivitySource } from './activity-source.js';
import { syncCycleActivities } from './activity-service.js';
import { syncPlanToOrigins } from './plan-sync.js';
import { captureCycleLegalSnapshot } from './legal-engine.js';
import { buildCoverageMatrix } from './ecosystem-coverage.js';
import { resolveSstYear } from './year.js';

export { inferActivitySource } from './activity-source.js';

export interface EcosystemActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

type CycleStatus = 'draft' | 'active' | 'closing' | 'closed';
type StandardSet = 'small_7' | 'medium_21' | 'large_60';
type RiskLevel = 'I' | 'II' | 'III' | 'IV' | 'V';

interface CycleRow {
  revision?: string;
  id: string;
  year: number;
  status: CycleStatus;
  standard_set: StandardSet;
  risk_level: RiskLevel;
  worker_count: number;
  design: Record<string, unknown>;
  closure: Record<string, unknown>;
  published_at: string | null;
  closed_at: string | null;
}

interface ProfileRow {
  risk_level: RiskLevel;
  worker_count: number;
  standard_set: StandardSet;
  applicable_standard_count: number;
}

interface AssessmentRow {
  id: string;
  year: number;
  status: string;
  risk_level: RiskLevel;
  worker_count: number;
  standard_set: StandardSet;
  applicable_standard_count: number;
  applicable_weight: number;
  earned_score: number;
  compliance_pct: number;
  rating: string;
}

interface StandardRow {
  code: string;
  title: string;
  description: string;
  cycle: string;
  weight: number;
  sort_order: number;
  action_path: string | null;
  action_label: string | null;
  module_hint: string | null;
  auto_rule: string | null;
  module_path: string | null;
  status: string;
  score: number;
  source: string;
  manual_override: boolean;
  evidence: string | null;
  due_date: string | null;
  notes: string | null;
  is_applicable: boolean;
}

interface EvidenceAggregateRow {
  standard_code: string;
  valid_count: number;
  expiring_count: number;
  expired_count: number;
  total_count: number;
}

interface ActionRow {
  id: string;
  title: string;
  description: string | null;
  record_type: string;
  status: string;
  due_date: string | null;
  start_date: string | null;
  progress: number;
  standard_codes: string[];
  metadata: Record<string, unknown>;
  evidence_path: string | null;
  evidence_name: string | null;
  created_at: string;
}

interface EvidenceRow {
  id: string;
  standard_code: string;
  title: string;
  entity_name: string | null;
  file_path: string;
  file_name: string | null;
  signed_date: string | null;
  expires_at: string | null;
  year: number | null;
  retention_until: string | null;
  related_standard_codes: string[];
  source_type: string | null;
  source_id: string | null;
  notes: string | null;
  created_at: string;
  validity: 'valid' | 'expiring' | 'expired';
}

type EcosystemDesignInputReview = NonNullable<EcosystemDesignInput['plan']>[number]['execution_review'];
function executionFields(item: Record<string, unknown>) {
  if (item.status !== 'executed' || !item.execution_review) return {};
  const parsed = executionReviewSchema.safeParse(item.execution_review);
  return parsed.success ? { execution_review: parsed.data } : {};
}

function normalizeReschedules(raw: unknown): EcosystemReschedule[] {
  if (!Array.isArray(raw)) return [];
  const parsed: EcosystemReschedule[] = [];
  for (const value of raw) {
    const item = asRecord(value);
    const at = asString(item.at).trim().slice(0, 40);
    const reason = asString(item.reason).trim().slice(0, 500);
    if (!at || reason.length < 3) continue;
    parsed.push({
      at,
      ...(asString(item.by).trim()
        ? { by: asString(item.by).trim().slice(0, 200) }
        : {}),
      previous: asNumberArray(item.previous),
      months: asNumberArray(item.months),
      reason,
    });
  }
  return parsed.slice(-30);
}

function sameMonths(a: number[], b: number[]) {
  return JSON.stringify([...a].sort((x, y) => x - y)) ===
    JSON.stringify([...b].sort((x, y) => x - y));
}

export function mergeRescheduleHistory(
  previous: { months: number[]; reschedules?: EcosystemReschedule[] } | undefined,
  incoming: EcosystemReschedule[],
  months: number[],
): EcosystemReschedule[] {
  const merged: EcosystemReschedule[] = [];
  const seen = new Set<string>();
  const prior = previous?.reschedules ?? [];
  for (const entry of [...prior, ...incoming]) {
    const key = [
      entry.at,
      entry.reason,
      entry.previous.join(','),
      entry.months.join(','),
    ].join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(entry);
  }
  if (
    previous &&
    previous.months.length > 0 &&
    !sameMonths(previous.months, months) &&
    !incoming.some(
      (entry) =>
        sameMonths(entry.previous, previous.months) &&
        sameMonths(entry.months, months),
    )
  ) {
    merged.push({
      at: new Date().toISOString(),
      previous: [...previous.months],
      months: [...months],
      reason: 'Ajuste de cronograma',
    });
  }
  return merged.slice(-30);
}

function normalizeReevaluation(raw: unknown): EcosystemReevaluation | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const parsed = reevaluationSchema.safeParse(raw);
  return parsed.success ? parsed.data : undefined;
}

function normalizeCancelFields(
  item: Record<string, unknown>,
  status: EcosystemActivityStatus,
): Pick<EcosystemPlanItem, 'cancel_reason' | 'cancelled_at' | 'cancel_source'> {
  if (status !== 'cancelled') return {};
  const reason = asString(item.cancel_reason).trim().slice(0, 500);
  const at = asString(item.cancelled_at).trim().slice(0, 40);
  const source = item.cancel_source;
  return {
    ...(reason ? { cancel_reason: reason } : {}),
    ...(at ? { cancelled_at: at } : {}),
    ...(source === 'user' || source === 'origin'
      ? { cancel_source: source }
      : {}),
  };
}

function activitySourceFields(
  item: Record<string, unknown>,
  id: string,
): Pick<
  EcosystemPlanItem,
  | 'source'
  | 'source_ref'
  | 'evidence_path'
  | 'evidence_name'
  | 'reschedules'
  | 'cancel_reason'
  | 'cancelled_at'
  | 'cancel_source'
  | 'reevaluation'
> {
  const inferred = inferActivitySource(id);
  const source = asString(item.source).trim().slice(0, 40) || inferred?.source;
  const sourceRef =
    asString(item.source_ref).trim().slice(0, 160) || inferred?.source_ref;
  const evidencePath = asString(item.evidence_path).trim().slice(0, 600);
  const evidenceName = asString(item.evidence_name).trim().slice(0, 255);
  const reschedules = normalizeReschedules(item.reschedules);
  const status: EcosystemActivityStatus =
    item.status === 'executed'
      ? 'executed'
      : item.status === 'cancelled'
        ? 'cancelled'
        : 'planned';
  const reevaluation =
    status === 'executed' ? normalizeReevaluation(item.reevaluation) : undefined;
  return {
    ...(source ? { source } : {}),
    ...(sourceRef ? { source_ref: sourceRef } : {}),
    ...(evidencePath ? { evidence_path: evidencePath } : {}),
    ...(evidenceName && evidencePath ? { evidence_name: evidenceName } : {}),
    ...(reschedules.length ? { reschedules } : {}),
    ...normalizeCancelFields(item, status),
    ...(reevaluation ? { reevaluation } : {}),
  };
}

export interface EcosystemReschedule {
  at: string;
  by?: string;
  previous: number[];
  months: number[];
  reason: string;
}

export type EcosystemActivityStatus = 'planned' | 'executed' | 'cancelled';

export interface EcosystemPlanItem {
  id: string;
  activity: string;
  standards: string[];
  responsible: string;
  resource: string;
  months: number[];
  status: EcosystemActivityStatus;
  execution_review?: EcosystemDesignInputReview;
  notify_user_id?: string;
  progress: number;
  source?: string;
  source_ref?: string;
  site_id?: string;
  area_id?: string;
  evidence_path?: string | null;
  evidence_name?: string | null;
  reschedules?: EcosystemReschedule[];
  cancel_reason?: string;
  cancelled_at?: string;
  cancel_source?: 'user' | 'origin';
  reevaluation?: EcosystemReevaluation;
}

export interface EcosystemTrainingItem {
  id: string;
  topic: string;
  population: string;
  standards: string[];
  facilitator: string;
  months: number[];
  status: EcosystemActivityStatus;
  execution_review?: EcosystemDesignInputReview;
  notify_user_id?: string;
  source?: string;
  source_ref?: string;
  site_id?: string;
  area_id?: string;
  evidence_path?: string | null;
  evidence_name?: string | null;
  reschedules?: EcosystemReschedule[];
  cancel_reason?: string;
  cancelled_at?: string;
  cancel_source?: 'user' | 'origin';
  reevaluation?: EcosystemReevaluation;
}

export interface EcosystemObjective {
  id: string;
  title: string;
  indicator: string;
  target: string;
  responsible: string;
  due_date: string;
}

interface EcosystemDesignShape {
  context: {
    scope: string;
    sites: string[];
    processes: string[];
    worker_count: number;
    risk_level: RiskLevel;
    standard_set: StandardSet;
    responsible_name: string;
    notes: string;
  };
  direction: {
    policy: string;
    policy_date: string;
    responsible_name: string;
    budget_cop: number;
    resources_notes: string;
    objectives: EcosystemObjective[];
  };
  plan: EcosystemPlanItem[];
  training: EcosystemTrainingItem[];
  raci: Record<string, Record<string, string>>;
  sector_packages: string[];
}

export type VerifiedStatus =
  | 'verified'
  | 'declared_only'
  | 'in_progress'
  | 'pending'
  | 'non_compliant'
  | 'not_applicable';

export interface VerifiedStandardInput {
  code?: string;
  declaredStatus: string;
  weight: number;
  validCount: number;
  expiringCount: number;
  autoStatus?: string | null;
  evidenceRestricted?: boolean;
}

export interface VerifiedStandardResult {
  verifiedStatus: VerifiedStatus;
  verifiedScore: number;
  hasValidEvidence: boolean;
  hasAutoEvidence: boolean;
}

/**
 * Regla oficial del puntaje verificado:
 * - No aplica conserva el peso (Resolución 0312).
 * - Cumple + evidencia vigente/por vencer (o registro automático conforme) = verificado.
 * - Cumple sin soporte = declarado sin evidencia vigente (0 puntos verificados).
 * - Parcial o con evidencia vigente sin declararse cumple = en progreso.
 * - Las evidencias vencidas nunca suman; las clínicas quedan ocultas sin permiso.
 */
export function resolveVerifiedStandard(
  input: VerifiedStandardInput,
): VerifiedStandardResult {
  const validCount = input.evidenceRestricted ? 0 : Math.max(0, input.validCount);
  const expiringCount = input.evidenceRestricted
    ? 0
    : Math.max(0, input.expiringCount);
  const hasValidEvidence = validCount + expiringCount > 0;
  const hasAutoEvidence = !input.evidenceRestricted && input.autoStatus === 'compliant';
  const evidenceOk = input.code && structuredStandards.has(input.code)
    ? hasAutoEvidence
    : hasValidEvidence || hasAutoEvidence;
  const declaredStatus = input.declaredStatus || 'pending';
  const weight = input.weight;

  if (declaredStatus === 'not_applicable') {
    return {
      verifiedStatus: 'not_applicable',
      verifiedScore: weight,
      hasValidEvidence,
      hasAutoEvidence,
    };
  }
  if (declaredStatus === 'compliant' && evidenceOk) {
    return {
      verifiedStatus: 'verified',
      verifiedScore: weight,
      hasValidEvidence,
      hasAutoEvidence,
    };
  }
  if (declaredStatus === 'compliant') {
    return {
      verifiedStatus: 'declared_only',
      verifiedScore: 0,
      hasValidEvidence,
      hasAutoEvidence,
    };
  }
  if (
    declaredStatus === 'partial' ||
    (declaredStatus !== 'non_compliant' && hasValidEvidence)
  ) {
    return {
      verifiedStatus: 'in_progress',
      verifiedScore: 0,
      hasValidEvidence,
      hasAutoEvidence,
    };
  }
  if (declaredStatus === 'non_compliant') {
    return {
      verifiedStatus: 'non_compliant',
      verifiedScore: 0,
      hasValidEvidence,
      hasAutoEvidence,
    };
  }
  return {
    verifiedStatus: 'pending',
    verifiedScore: 0,
    hasValidEvidence,
    hasAutoEvidence,
  };
}

/** Requisitos mínimos para publicar el ciclo (los usa el endpoint publish). */
export function missingDesignRequirements(design: {
  context: {
    scope: string;
    sites: string[];
    processes: string[];
    worker_count: number;
  };
  direction: { policy: string; objectives: unknown[] };
  plan: unknown[];
  training: unknown[];
}): string[] {
  const missing: string[] = [];
  if (
    !design.context.scope.trim() &&
    design.context.sites.length === 0 &&
    design.context.processes.length === 0
  ) {
    missing.push('Define el alcance del SG-SST');
  }
  if (design.context.worker_count <= 0) {
    missing.push('Registra el número de trabajadores');
  }
  if (!design.direction.policy.trim()) {
    missing.push('Registra la política del SG-SST');
  }
  if (design.direction.objectives.length === 0) {
    missing.push('Define al menos un objetivo medible');
  }
  const activeCount = (rows: unknown[]) =>
    rows.filter(
      (row) =>
        !(
          row &&
          typeof row === 'object' &&
          (row as { status?: unknown }).status === 'cancelled'
        ),
    ).length;
  if (activeCount(design.plan) === 0) {
    missing.push('Agrega actividades al plan de trabajo anual');
  }
  if (activeCount(design.training) === 0) {
    missing.push('Agrega temas al plan de capacitación');
  }
  return missing;
}

interface EcosystemItem {
  code: string;
  title: string;
  description: string;
  cycle: string;
  cycleLabel: string;
  weight: number;
  sort_order: number;
  declaredStatus: string;
  declaredScore: number;
  declaredPct: number;
  verifiedStatus: VerifiedStatus;
  verifiedLabel: string;
  verifiedScore: number;
  verifiedPct: number;
  evidenceValid: number;
  evidenceExpiring: number;
  evidenceExpired: number;
  evidenceTotal: number;
  hasValidEvidence: boolean;
  hasAutoEvidence: boolean;
  autoEvidence: AutoResult | null;
  openActions: number;
  overdueActions: number;
  dueDate: string | null;
  periodicityType: string;
  periodicityDetail: string;
  monthlyFocus: string;
  annualFocus: string;
  responsible: string;
  evidenceHint: string;
  retention: string;
  whatToDo: string;
  howOften: string;
  when: string;
  legalNorm: string;
  receivesFrom: string[];
  feedsTo: string[];
  actionPath: string | null;
  actionLabel: string | null;
  modulePath: string | null;
  missingEvidence: boolean;
  standardLink: string;
}

const CYCLE_LABELS: Record<string, string> = {
  planear: 'Planear',
  hacer: 'Hacer',
  verificar: 'Verificar',
  actuar: 'Actuar',
};

const VERIFIED_LABELS: Record<VerifiedStatus, string> = {
  verified: 'Verificado con evidencia',
  declared_only: 'Declarado sin evidencia vigente',
  in_progress: 'En progreso',
  pending: 'Pendiente',
  non_compliant: 'No cumple',
  not_applicable: 'No aplica',
};

const CLOSED_ACTION_STATUSES = new Set(['completed', 'verified', 'cancelled']);
const CLINICAL_STANDARD_CODES = new Set([
  '3.1.1',
  '3.1.4',
  '3.1.5',
  '3.1.6',
  '3.1.7',
]);

function todayIso(): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' }).format(new Date());
}

function round2(value: number): number {
  return Number(value.toFixed(2));
}

function ratingFor(pct: number): string {
  if (pct < 60) return 'critico';
  if (pct <= 85) return 'moderadamente_aceptable';
  return 'aceptable';
}

function ratingLabel(rating: string): string {
  if (rating === 'critico') return 'Crítico';
  if (rating === 'moderadamente_aceptable') return 'Moderadamente aceptable';
  return 'Aceptable';
}

function num(value: unknown, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

function asNumberArray(value: unknown): number[] {
  return Array.isArray(value)
    ? value
        .map((item) => Number(item))
        .filter((item) => Number.isInteger(item) && item >= 1 && item <= 12)
    : [];
}

function asStandardSet(value: unknown, fallback: StandardSet): StandardSet {
  return value === 'small_7' || value === 'medium_21' || value === 'large_60'
    ? value
    : fallback;
}

function asRiskLevel(value: unknown, fallback: RiskLevel): RiskLevel {
  return value === 'I' ||
    value === 'II' ||
    value === 'III' ||
    value === 'IV' ||
    value === 'V'
    ? value
    : fallback;
}

function normalizePlanItem(raw: unknown, index: number): EcosystemPlanItem | null {
  const item = asRecord(raw);
  const activity = asString(item.activity).trim();
  if (!activity) return null;
  const status: EcosystemActivityStatus =
    item.status === 'executed'
      ? 'executed'
      : item.status === 'cancelled'
        ? 'cancelled'
        : 'planned';
  const id = asString(item.id) || `plan-${index + 1}`;
  return {
    id,
    activity: activity.slice(0, 260),
    standards: asStringArray(item.standards)
      .filter((code) => /^\d+\.\d+\.\d+$/.test(code))
      .slice(0, 24),
    responsible: asString(item.responsible).slice(0, 200),
    resource: asString(item.resource).slice(0, 400),
    months: asNumberArray(item.months),
    ...(item.notify_user_id ? { notify_user_id: String(item.notify_user_id) } : {}),
    ...(asString(item.site_id) ? { site_id: asString(item.site_id) } : {}),
    ...(asString(item.area_id) ? { area_id: asString(item.area_id) } : {}),
    ...activitySourceFields(item, id),
    ...executionFields(item),
    status,
    progress: Math.min(
      100,
      Math.max(0, num(item.progress, status === 'executed' ? 100 : 0)),
    ),
  };
}

function normalizeTrainingItem(
  raw: unknown,
  index: number,
): EcosystemTrainingItem | null {
  const item = asRecord(raw);
  const topic = asString(item.topic).trim();
  if (!topic) return null;
  const status: EcosystemActivityStatus =
    item.status === 'executed'
      ? 'executed'
      : item.status === 'cancelled'
        ? 'cancelled'
        : 'planned';
  const id = asString(item.id) || `training-${index + 1}`;
  return {
    id,
    topic: topic.slice(0, 260),
    population: asString(item.population).slice(0, 200),
    standards: asStringArray(item.standards)
      .filter((code) => /^\d+\.\d+\.\d+$/.test(code))
      .slice(0, 24),
    facilitator: asString(item.facilitator).slice(0,200),
    months: asNumberArray(item.months),
    ...(item.notify_user_id ? { notify_user_id: String(item.notify_user_id) } : {}),
    ...(asString(item.site_id) ? { site_id: asString(item.site_id) } : {}),
    ...(asString(item.area_id) ? { area_id: asString(item.area_id) } : {}),
    ...activitySourceFields(item, id),
    ...executionFields(item),
    status,
  };
}

function normalizeObjectives(raw: unknown): EcosystemObjective[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((value, index) => {
      const item = asRecord(value);
      const title = asString(item.title).trim();
      if (!title) return null;
      return {
        id: asString(item.id) || `obj-${index + 1}`,
        title: title.slice(0, 260),
        indicator: asString(item.indicator).slice(0, 260),
        target: asString(item.target).slice(0, 260),
        responsible: asString(item.responsible).slice(0, 200),
        due_date: asString(item.due_date).slice(0, 10),
      };
    })
    .filter((item): item is EcosystemObjective => Boolean(item));
}

function normalizeRaci(raw: unknown): Record<string, Record<string, string>> {
  const result: Record<string, Record<string, string>> = {};
  for (const [process, value] of Object.entries(asRecord(raw))) {
    const assignments = asRecord(value);
    const row: Record<string, string> = {};
    for (const [role, letter] of Object.entries(assignments)) {
      const clean = String(letter ?? '').trim().toUpperCase();
      row[role] = ['R', 'A', 'C', 'I'].includes(clean) ? clean : '-';
    }
    if (Object.keys(row).length > 0) result[process] = row;
  }
  return result;
}

export function normalizeDesign(
  raw: unknown,
  cycle: CycleRow | null,
  profile: ProfileRow | null,
): EcosystemDesignShape {
  const design = asRecord(raw);
  const context = asRecord(design.context);
  const direction = asRecord(design.direction);
  const fallbackSet = asStandardSet(
    cycle?.standard_set ?? profile?.standard_set,
    'large_60',
  );
  const fallbackRisk = asRiskLevel(
    cycle?.risk_level ?? profile?.risk_level,
    'III',
  );
  const fallbackWorkers = cycle?.worker_count ?? profile?.worker_count ?? 0;
  return {
    context: {
      scope: asString(context.scope),
      sites: asStringArray(context.sites),
      processes: asStringArray(context.processes),
      worker_count: Math.max(0, num(context.worker_count, fallbackWorkers)),
      risk_level: asRiskLevel(context.risk_level, fallbackRisk),
      standard_set: asStandardSet(context.standard_set, fallbackSet),
      responsible_name: asString(
        context.responsible_name ?? direction.responsible_name,
      ),
      notes: asString(context.notes),
    },
    direction: {
      policy: asString(direction.policy),
      policy_date: asString(direction.policy_date).slice(0, 10),
      responsible_name: asString(direction.responsible_name),
      budget_cop: Math.max(0, num(direction.budget_cop, 0)),
      resources_notes: asString(direction.resources_notes),
      objectives: normalizeObjectives(direction.objectives),
    },
    plan: Array.isArray(design.plan)
      ? design.plan
          .map((item, index) => normalizePlanItem(item, index))
          .filter((item): item is EcosystemPlanItem => Boolean(item))
      : [],
    training: Array.isArray(design.training)
      ? design.training
          .map((item, index) => normalizeTrainingItem(item, index))
          .filter((item): item is EcosystemTrainingItem => Boolean(item))
      : [],
    raci: normalizeRaci(design.raci),
    sector_packages: asStringArray(design.sector_packages),
  };
}

export function mergeDesign(
  existing: EcosystemDesignShape,
  input: EcosystemDesignInput,
): EcosystemDesignShape {
  const planById = new Map(existing.plan.map(row => [row.id, row]));
  const trainingById = new Map(existing.training.map(row => [row.id, row]));
  const contextInput = input.context ?? {};
  const directionInput = input.direction ?? {};
  const context = {
    ...existing.context,
    ...contextInput,
    sites: contextInput.sites ?? existing.context.sites,
    processes: contextInput.processes ?? existing.context.processes,
    worker_count: contextInput.worker_count ?? existing.context.worker_count,
    risk_level: contextInput.risk_level ?? existing.context.risk_level,
    standard_set: contextInput.standard_set ?? existing.context.standard_set,
    responsible_name:
      contextInput.responsible_name ?? existing.context.responsible_name,
    notes: contextInput.notes ?? existing.context.notes,
    scope: contextInput.scope ?? existing.context.scope,
  };
  const direction = {
    ...existing.direction,
    ...directionInput,
    policy: directionInput.policy ?? existing.direction.policy,
    policy_date: directionInput.policy_date ?? existing.direction.policy_date,
    responsible_name:
      directionInput.responsible_name ?? existing.direction.responsible_name,
    budget_cop: directionInput.budget_cop ?? existing.direction.budget_cop,
    resources_notes:
      directionInput.resources_notes ?? existing.direction.resources_notes,
    objectives: directionInput.objectives
      ? directionInput.objectives.map((item, index) => ({
          id: item.id || `obj-${index + 1}`,
          title: item.title,
          indicator: item.indicator ?? '',
          target: item.target ?? '',
          responsible: item.responsible ?? '',
          due_date: item.due_date ?? '',
        }))
      : existing.direction.objectives,
  };
  return {
    context: {
      scope: String(context.scope ?? ''),
      sites: asStringArray(context.sites),
      processes: asStringArray(context.processes),
      worker_count: Math.max(0, num(context.worker_count, 0)),
      risk_level: asRiskLevel(context.risk_level, existing.context.risk_level),
      standard_set: asStandardSet(
        context.standard_set,
        existing.context.standard_set,
      ),
      responsible_name: String(context.responsible_name ?? ''),
      notes: String(context.notes ?? ''),
    },
    direction: {
      policy: String(direction.policy ?? ''),
      policy_date: String(direction.policy_date ?? '').slice(0, 10),
      responsible_name: String(direction.responsible_name ?? ''),
      budget_cop: Math.max(0, num(direction.budget_cop, 0)),
      resources_notes: String(direction.resources_notes ?? ''),
      objectives: direction.objectives,
    },
    plan: input.plan
      ? input.plan.map((item, index) => {
          const id = item.id || `plan-${index + 1}`;
          const previous = planById.get(id);
          const months = [...new Set(item.months)].sort((a, b) => a - b);
          const reschedules = mergeRescheduleHistory(
            previous,
            normalizeReschedules(item.reschedules),
            months,
          );
          const inferred = inferActivitySource(id);
          const source = item.source || previous?.source || inferred?.source;
          const sourceRef =
            item.source_ref || previous?.source_ref || inferred?.source_ref;
          const siteId =
            item.site_id !== undefined ? item.site_id : previous?.site_id;
          const areaId =
            item.area_id !== undefined ? item.area_id : previous?.area_id;
          const evidencePath =
            item.evidence_path !== undefined
              ? item.evidence_path?.trim() || null
              : previous?.evidence_path ?? null;
          const evidenceName = evidencePath
            ? item.evidence_name !== undefined
              ? item.evidence_name?.trim() || null
              : previous?.evidence_name ?? null
            : null;
          const status: EcosystemActivityStatus = item.status;
          const wasCancelled = previous?.status === 'cancelled';
          const cancelSource =
            status === 'cancelled'
              ? (item.cancel_source ??
                (wasCancelled ? previous?.cancel_source : undefined) ??
                'user')
              : undefined;
          const cancelReason =
            status === 'cancelled'
              ? item.cancel_reason?.trim() ||
                (wasCancelled ? previous?.cancel_reason : undefined)
              : undefined;
          const cancelledAt =
            status === 'cancelled'
              ? item.cancelled_at ||
                (wasCancelled ? previous?.cancelled_at : undefined) ||
                new Date().toISOString()
              : undefined;
          const reevaluation =
            status === 'executed'
              ? item.reevaluation !== undefined
                ? normalizeReevaluation(item.reevaluation)
                : previous?.reevaluation
              : undefined;
          const lockedResponsible =
            previous?.status === 'executed' && previous.responsible
              ? previous.responsible
              : item.responsible;
          return {
            id,
            activity: item.activity,
            standards: item.standards,
            responsible: lockedResponsible,
            resource: item.resource,
            months,
            status,
            ...(cancelReason ? { cancel_reason: cancelReason } : {}),
            ...(cancelledAt ? { cancelled_at: cancelledAt } : {}),
            ...(cancelSource ? { cancel_source: cancelSource } : {}),
            notify_user_id: item.notify_user_id,
            ...(source ? { source } : {}),
            ...(sourceRef ? { source_ref: sourceRef } : {}),
            ...(siteId ? { site_id: siteId } : {}),
            ...(areaId ? { area_id: areaId } : {}),
            ...(evidencePath ? { evidence_path: evidencePath } : {}),
            ...(evidenceName ? { evidence_name: evidenceName } : {}),
            ...(reschedules.length ? { reschedules } : {}),
            ...(reevaluation ? { reevaluation } : {}),
            ...executionFields(item),
            progress:
              item.progress ??
              (status === 'executed' ? 100 : previous?.progress ?? 0),
          };
        })
      : existing.plan,
    training: input.training
      ? input.training.map((item, index) => {
          const id = item.id || `training-${index + 1}`;
          const previous = trainingById.get(id);
          const months = [...new Set(item.months)].sort((a, b) => a - b);
          const reschedules = mergeRescheduleHistory(
            previous,
            normalizeReschedules(item.reschedules),
            months,
          );
          const inferred = inferActivitySource(id);
          const source = item.source || previous?.source || inferred?.source;
          const sourceRef =
            item.source_ref || previous?.source_ref || inferred?.source_ref;
          const siteId =
            item.site_id !== undefined ? item.site_id : previous?.site_id;
          const areaId =
            item.area_id !== undefined ? item.area_id : previous?.area_id;
          const evidencePath =
            item.evidence_path !== undefined
              ? item.evidence_path?.trim() || null
              : previous?.evidence_path ?? null;
          const evidenceName = evidencePath
            ? item.evidence_name !== undefined
              ? item.evidence_name?.trim() || null
              : previous?.evidence_name ?? null
            : null;
          const status: EcosystemActivityStatus = item.status;
          const wasCancelled = previous?.status === 'cancelled';
          const cancelSource =
            status === 'cancelled'
              ? (item.cancel_source ??
                (wasCancelled ? previous?.cancel_source : undefined) ??
                'user')
              : undefined;
          const cancelReason =
            status === 'cancelled'
              ? item.cancel_reason?.trim() ||
                (wasCancelled ? previous?.cancel_reason : undefined)
              : undefined;
          const cancelledAt =
            status === 'cancelled'
              ? item.cancelled_at ||
                (wasCancelled ? previous?.cancelled_at : undefined) ||
                new Date().toISOString()
              : undefined;
          const reevaluation =
            status === 'executed'
              ? item.reevaluation !== undefined
                ? normalizeReevaluation(item.reevaluation)
                : previous?.reevaluation
              : undefined;
          const lockedFacilitator =
            previous?.status === 'executed' && previous.facilitator
              ? previous.facilitator
              : item.facilitator;
          return {
            id,
            topic: item.topic,
            population: item.population,
            standards: item.standards,
            facilitator: lockedFacilitator,
            months,
            status,
            ...(cancelReason ? { cancel_reason: cancelReason } : {}),
            ...(cancelledAt ? { cancelled_at: cancelledAt } : {}),
            ...(cancelSource ? { cancel_source: cancelSource } : {}),
            notify_user_id: item.notify_user_id,
            ...(source ? { source } : {}),
            ...(sourceRef ? { source_ref: sourceRef } : {}),
            ...(siteId ? { site_id: siteId } : {}),
            ...(areaId ? { area_id: areaId } : {}),
            ...(evidencePath ? { evidence_path: evidencePath } : {}),
            ...(evidenceName ? { evidence_name: evidenceName } : {}),
            ...(reschedules.length ? { reschedules } : {}),
            ...(reevaluation ? { reevaluation } : {}),
            ...executionFields(item),
          };
        })
      : existing.training,
    raci: input.raci ? normalizeRaci(input.raci) : existing.raci,
    sector_packages:
      input.sector_packages ?? existing.sector_packages,
  };
}

async function loadCycle(
  client: PoolClient,
  tenantId: string,
  year: number,
): Promise<CycleRow | null> {
  const result = await client.query<CycleRow>(
    `SELECT id, year, status, standard_set, risk_level, worker_count,
            design, closure, published_at::text, closed_at::text,
            extract(epoch from updated_at)::text AS revision
       FROM sst.cycles
      WHERE tenant_id = $1 AND year = $2`,
    [tenantId, year],
  );
  return result.rows[0] ?? null;
}

async function loadProfileAndAssessment(
  client: PoolClient,
  tenantId: string,
  year: number,
): Promise<{ profile: ProfileRow | null; assessment: AssessmentRow | null }> {
  const [profileResult, assessmentResult] = await Promise.all([
    client.query<ProfileRow>(
      `SELECT risk_level::text, worker_count, standard_set::text,
              applicable_standard_count
         FROM sst.tenant_profiles
        WHERE tenant_id = $1`,
      [tenantId],
    ),
    client.query<AssessmentRow>(
      `SELECT id, year, status::text, risk_level::text, worker_count,
              standard_set::text, applicable_standard_count,
              applicable_weight::float8, earned_score::float8,
              compliance_pct::float8, rating::text
         FROM sst.self_assessments
        WHERE tenant_id = $1 AND year = $2`,
      [tenantId, year],
    ),
  ]);
  return {
    profile: profileResult.rows[0] ?? null,
    assessment: assessmentResult.rows[0] ?? null,
  };
}

async function loadStandardRows(
  client: PoolClient,
  tenantId: string,
  assessment: AssessmentRow | null,
  profile: Pick<ProfileRow, "standard_set"> | null,
): Promise<StandardRow[]> {
  if (assessment) {
    const result = await client.query<StandardRow>(
      `SELECT sc.code, sc.title, sc.description, sc.cycle::text,
              sc.weight::float8, sc.sort_order,
              sc.action_path, sc.action_label, sc.module_hint, sc.auto_rule,
              d.module_path,
              i.status::text, i.score::float8, i.source, i.manual_override,
              i.evidence, i.due_date::text, i.notes, i.is_applicable
         FROM sst.self_assessment_items i
         JOIN sst.standards_catalog sc ON sc.id = i.standard_id
         LEFT JOIN sst.standard_workspace_definitions d
           ON d.standard_code = sc.code AND d.is_active
        WHERE i.assessment_id = $1
          AND i.tenant_id = $2
          AND i.is_applicable
        ORDER BY sc.sort_order`,
      [assessment.id, tenantId],
    );
    return result.rows;
  }
  const set = profile?.standard_set ?? 'large_60';
  const result = await client.query<StandardRow>(
    `SELECT sc.code, sc.title, sc.description, sc.cycle::text,
            sc.weight::float8, sc.sort_order,
            sc.action_path, sc.action_label, sc.module_hint, sc.auto_rule,
            d.module_path,
            'pending'::text AS status, 0::float8 AS score,
            'pending'::text AS source, false AS manual_override,
            NULL::text AS evidence, NULL::date::text AS due_date,
            NULL::text AS notes, true AS is_applicable
       FROM sst.standards_catalog sc
       LEFT JOIN sst.standard_workspace_definitions d
         ON d.standard_code = sc.code AND d.is_active
      WHERE sc.deleted_at IS NULL
        AND CASE $1::text
              WHEN 'small_7' THEN sc.std_set_small
              WHEN 'medium_21' THEN sc.std_set_medium
              ELSE sc.std_set_large
            END
      ORDER BY sc.sort_order`,
    [set],
  );
  return result.rows;
}

export async function loadEvidenceAggregates(
  client: PoolClient,
  tenantId: string,
  year: number,
): Promise<Map<string, EvidenceAggregateRow>> {
  const result = await client.query<EvidenceAggregateRow>(
    `SELECT standard_code,
            count(*) FILTER (WHERE validity = 'valid')::int AS valid_count,
            count(*) FILTER (WHERE validity = 'expiring')::int AS expiring_count,
            count(*) FILTER (WHERE validity = 'expired')::int AS expired_count,
            count(*)::int AS total_count
       FROM (
         SELECT e.standard_code,
                CASE
                  WHEN e.expires_at < (now() AT TIME ZONE 'America/Bogota')::date THEN 'expired'
                  WHEN (${evidenceBlockSql}) IS NOT NULL THEN 'blocked'
                  WHEN e.expires_at IS NULL THEN 'valid'
                  WHEN e.expires_at <= (now() AT TIME ZONE 'America/Bogota')::date + 30 THEN 'expiring'
                  ELSE 'valid'
                END AS validity
           FROM sst.standard_evidence e
          WHERE e.tenant_id = $1
            AND e.deleted_at IS NULL
            AND COALESCE(
                  e.year,
                  EXTRACT(YEAR FROM COALESCE(e.signed_date, (e.created_at AT TIME ZONE 'America/Bogota')::date))::int
                ) = $2
       ) evidence
      GROUP BY standard_code`,
    [tenantId, year],
  );
  return new Map(result.rows.map((row) => [row.standard_code, row]));
}

async function loadYearActions(
  client: PoolClient,
  tenantId: string,
  year: number,
): Promise<ActionRow[]> {
  const result = await client.query<ActionRow>(
    `SELECT r.id, r.title, r.description, r.record_type, r.status,
            r.due_date::text, r.start_date::text, r.progress,
            r.standard_codes, r.metadata, r.evidence_path, r.evidence_name,
            r.created_at::text
       FROM sst.management_records r
      WHERE r.tenant_id = $1
        AND r.deleted_at IS NULL
        AND r.record_type IN ('mejora', 'atel')
        AND COALESCE(
              CASE
                WHEN (r.metadata->>'year') ~ '^[0-9]{4}$'
                  THEN (r.metadata->>'year')::int
              END,
              EXTRACT(YEAR FROM COALESCE(r.due_date, r.start_date, (r.created_at AT TIME ZONE 'America/Bogota')::date))::int
            ) = $2
      ORDER BY r.due_date NULLS LAST, r.created_at DESC`,
    [tenantId, year],
  );
  return result.rows;
}

async function loadEvidenceRows(
  client: PoolClient,
  tenantId: string,
  year: number,
  code: string,
  cutoff: string | null,
): Promise<EvidenceRow[]> {
  const result = await client.query<EvidenceRow>(
    `SELECT ${cutoff ? "NULL::text" : evidenceBlockSql} AS verification_block,
            e.id, e.standard_code, e.title, e.entity_name, e.file_path,
            e.file_name, e.signed_date::text, e.expires_at::text,
            e.year, e.retention_until::text, e.related_standard_codes,
            e.source_type, e.source_id, e.notes, e.created_at::text,
            CASE
              WHEN e.expires_at IS NULL THEN 'valid'
              WHEN e.expires_at < (coalesce($4::timestamptz, now()) AT TIME ZONE 'America/Bogota')::date THEN 'expired'
              WHEN e.expires_at <= (coalesce($4::timestamptz, now()) AT TIME ZONE 'America/Bogota')::date + 30 THEN 'expiring'
              ELSE 'valid'
            END AS validity
       FROM sst.standard_evidence e
      WHERE e.tenant_id = $1
        AND e.deleted_at IS NULL
        AND COALESCE(
              e.year,
              EXTRACT(YEAR FROM COALESCE(e.signed_date, (e.created_at AT TIME ZONE 'America/Bogota')::date))::int
            ) = $2
        AND e.standard_code = $3
        AND ($4::timestamptz IS NULL OR (e.created_at <= $4 AND e.updated_at <= $4))
      ORDER BY e.created_at DESC`,
    [tenantId, year, code, cutoff],
  );
  return result.rows;
}

async function loadAvailableYears(
  client: PoolClient,
  tenantId: string,
): Promise<number[]> {
  const result = await client.query<{ year: number }>(
    `SELECT year FROM sst.cycles WHERE tenant_id = $1
     UNION
     SELECT year FROM sst.self_assessments WHERE tenant_id = $1
     UNION
     SELECT EXTRACT(YEAR FROM (now() AT TIME ZONE 'America/Bogota')::date)::int
     UNION
     SELECT EXTRACT(YEAR FROM (now() AT TIME ZONE 'America/Bogota')::date)::int + 1
     ORDER BY year DESC`,
    [tenantId],
  );
  return result.rows.map((row) => Number(row.year));
}

function computeItem(
  row: StandardRow,
  evidence: EvidenceAggregateRow | undefined,
  actions: ActionRow[],
  auto: AutoResult | undefined,
  year: number,
  canReadMedical: boolean,
): EcosystemItem {
  const guide = SST_ECOSYSTEM_STANDARD_BY_CODE.get(row.code);
  const evidenceRestricted =
    CLINICAL_STANDARD_CODES.has(row.code) && !canReadMedical;
  const validCount = evidenceRestricted ? 0 : (evidence?.valid_count ?? 0);
  const expiringCount = evidenceRestricted
    ? 0
    : (evidence?.expiring_count ?? 0);
  const expiredCount = evidenceRestricted ? 0 : (evidence?.expired_count ?? 0);
  const totalCount = evidenceRestricted ? 0 : (evidence?.total_count ?? 0);
  const declaredStatus = row.status || 'pending';
  const weight = num(row.weight);
  const declaredScore = num(row.score);
  const outcome = resolveVerifiedStandard({
    code: row.code,
    declaredStatus,
    weight,
    validCount,
    expiringCount,
    autoStatus: auto?.status,
    evidenceRestricted,
  });
  const { verifiedStatus, verifiedScore, hasValidEvidence, hasAutoEvidence } =
    outcome;

  const openActions = actions.filter(
    (action) =>
      action.standard_codes?.includes(row.code) &&
      !CLOSED_ACTION_STATUSES.has(action.status),
  );
  const overdueActions = openActions.filter(
    (action) => Boolean(action.due_date) && action.due_date! < todayIso(),
  );
  const cycleKey = row.cycle.toLowerCase();
  const standardQuery = new URLSearchParams({
    seccion: 'estandares',
    estandar: row.code,
    year: String(year),
  });

  return {
    code: row.code,
    title: row.title,
    description: row.description,
    cycle: row.cycle,
    cycleLabel: CYCLE_LABELS[cycleKey] ?? row.cycle,
    weight,
    sort_order: row.sort_order,
    declaredStatus,
    declaredScore,
    declaredPct: weight > 0 ? round2((declaredScore / weight) * 100) : 0,
    verifiedStatus,
    verifiedLabel: VERIFIED_LABELS[verifiedStatus],
    verifiedScore,
    verifiedPct: weight > 0 ? round2((verifiedScore / weight) * 100) : 0,
    evidenceValid: validCount,
    evidenceExpiring: expiringCount,
    evidenceExpired: expiredCount,
    evidenceTotal: totalCount,
    hasValidEvidence,
    hasAutoEvidence,
    autoEvidence: evidenceRestricted ? null : (auto ?? null),
    openActions: openActions.length,
    overdueActions: overdueActions.length,
    dueDate: row.due_date,
    periodicityType: guide?.periodicityType ?? '',
    periodicityDetail: guide?.periodicityDetail ?? '',
    monthlyFocus: guide?.monthlyFocus ?? '',
    annualFocus: guide?.annualFocus ?? '',
    responsible: guide?.responsible ?? '',
    evidenceHint: guide?.evidence ?? '',
    retention: guide?.retention ?? '',
    whatToDo: guide?.whatToDo ?? '',
    howOften: guide?.howOften ?? '',
    when: guide?.when ?? '',
    legalNorm: guide?.legalNorm ?? '',
    receivesFrom: guide?.receivesFrom ?? [],
    feedsTo: guide?.feedsTo ?? [],
    actionPath: row.action_path,
    actionLabel: row.action_label,
    modulePath: row.module_path,
    missingEvidence:
      declaredStatus === 'compliant' && !hasValidEvidence && !hasAutoEvidence,
    standardLink: `/app/sst?${standardQuery.toString()}`,
  };
}

function buildNextStep(item: EcosystemItem, year: number): {
  label: string;
  detail: string;
  link: string;
  actionLabel: string;
} {
  const registerLink = `${item.standardLink}&tab=registro`;
  if (item.verifiedStatus === 'verified') {
    return {
      label: 'Mantén la evidencia vigente',
      detail:
        item.evidenceExpiring > 0
          ? `Tienes ${item.evidenceExpiring} evidencia(s) por vencer en los próximos 30 días.`
          : 'El estándar está verificado con evidencia vigente o registro automático de la operación.',
      link: registerLink,
      actionLabel: 'Revisar el registro',
    };
  }
  if (item.verifiedStatus === 'declared_only' && structuredStandards.has(item.code) && item.autoEvidence) {
    return {
      label: 'Completa la verificación del estándar',
      detail: item.autoEvidence.summary,
      link: registerLink,
      actionLabel: 'Revisar el registro',
    };
  }
  if (item.declaredStatus === 'compliant' && !item.hasValidEvidence && !item.hasAutoEvidence) {
    return {
      label: 'Carga evidencia vigente',
      detail:
        'El estándar está declarado como cumple, pero aún no tiene evidencia vigente ni un registro automático de la operación.',
      link: registerLink,
      actionLabel: 'Cargar evidencia',
    };
  }
  if (item.evidenceExpired > 0) {
    return {
      label: 'Renueva la evidencia vencida',
      detail: `Hay ${item.evidenceExpired} evidencia(s) vencida(s) para este estándar.`,
      link: registerLink,
      actionLabel: 'Actualizar evidencia',
    };
  }
  if (item.openActions > 0) {
    return {
      label: 'Cierra las acciones abiertas',
      detail: `Hay ${item.openActions} acción(es) abierta(s) asociadas al estándar.`,
      link: `/app/sst/mejora?standard=${item.code}&year=${year}`,
      actionLabel: 'Abrir matriz de acciones',
    };
  }
  return {
    label: 'Registra cómo se cumple en tu empresa',
    detail: item.whatToDo || 'Completa el registro del estándar o conecta la operación que lo alimenta.',
    link: registerLink,
    actionLabel: 'Abrir registro del estándar',
  };
}

interface EcosystemSnapshot {
  year: number;
  cycle: CycleRow | null;
  profile: ProfileRow | null;
  assessment: AssessmentRow | null;
  design: EcosystemDesignShape;
  canReadMedical: boolean;
  items: EcosystemItem[];
  actions: ActionRow[];
  summary: Record<string, unknown>;
  designProgress: {
    pct: number;
    sections: Array<{
      key: string;
      label: string;
      complete: boolean;
      optional?: boolean;
      detail: string;
    }>;
  };
  phases: Array<Record<string, unknown>>;
  attention: EcosystemItem[];
  alerts: Array<Record<string, unknown>>;
  nextSteps: Array<Record<string, unknown>>;
  availableYears: number[];
  closureInfo: Record<string, unknown>;
  trace: ReturnType<typeof reviewTrace>;
}

async function buildSnapshot(
  client: PoolClient,
  tenantId: string,
  year: number,
  loadedCycle?: CycleRow | null,
): Promise<EcosystemSnapshot> {
  const [cycle, { profile, assessment }] = await Promise.all([
    loadedCycle === undefined ? loadCycle(client, tenantId, year) : loadedCycle,
    loadProfileAndAssessment(client, tenantId, year),
  ]);
  const closed = cycle?.status === 'closed';
  const design = normalizeDesign(cycle?.design, cycle, closed ? null : profile);
  const [rows, evidenceMap, liveActions, autoMap, availableYears, medicalPermission] =
    await Promise.all([
      closed ? [] : loadStandardRows(client, tenantId, assessment, cycle ?? profile),
      closed ? new Map<string, EvidenceAggregateRow>() : loadEvidenceAggregates(client, tenantId, year),
      closed ? [] : loadYearActions(client, tenantId, year),
      closed ? new Map<string, AutoResult>() : loadAutoEvidence(client, tenantId, year),
      loadAvailableYears(client, tenantId),
      client.query<{ allowed: boolean }>(
        "SELECT app.has_permission('sst.medical.read') AS allowed",
      ),
    ]);
  const canReadMedical = Boolean(medicalPermission.rows[0]?.allowed);
  // A closed year retains its original criteria even after a catalog change.
  const frozen = cycle?.status === 'closed' && cycle.closure.version === 1
    && Array.isArray(cycle.closure.standards)
    ? cycle.closure.standards as EcosystemItem[] : null;
  const frozenActions = cycle?.status === 'closed'
    && Array.isArray(cycle.closure.actions)
    ? cycle.closure.actions as ActionRow[] : null;
  if (closed && !frozen && !cycle.closure.summary) {
    throw new AppError('conflict', 'El cierre no conserva un resumen ni estándares verificables. Revisa su archivo histórico.', 409);
  }
  const actions = frozenActions ?? liveActions;
  const items = frozen ?? rows.map((row) =>
    computeItem(
      row,
      evidenceMap.get(row.code),
      actions,
      row.auto_rule ? autoMap.get(row.auto_rule) : undefined,
      year,
      canReadMedical,
    ),
  );

  const totalWeight = round2(items.reduce((sum, item) => sum + item.weight, 0));
  const declaredEarned = round2(
    items.reduce((sum, item) => sum + item.declaredScore, 0),
  );
  const verifiedEarned = round2(
    items.reduce((sum, item) => sum + item.verifiedScore, 0),
  );
  const declaredPct =
    totalWeight > 0 ? round2((declaredEarned / totalWeight) * 100) : 100;
  const verifiedPct =
    totalWeight > 0 ? round2((verifiedEarned / totalWeight) * 100) : 100;
  const verifiedCount = items.filter(
    (item) => item.verifiedStatus === 'verified',
  ).length;
  const notApplicableCount = items.filter(
    (item) => item.verifiedStatus === 'not_applicable',
  ).length;
  const declaredOnlyCount = items.filter(
    (item) => item.verifiedStatus === 'declared_only',
  ).length;
  const inProgressCount = items.filter(
    (item) => item.verifiedStatus === 'in_progress',
  ).length;
  const pendingCount = items.filter(
    (item) => item.verifiedStatus === 'pending',
  ).length;
  const nonCompliantCount = items.filter(
    (item) => item.verifiedStatus === 'non_compliant',
  ).length;

  const openActionRows = actions.filter(
    (action) => !CLOSED_ACTION_STATUSES.has(action.status),
  );
  const overdueActionRows = openActionRows.filter(
    (action) => Boolean(action.due_date) && action.due_date! < todayIso(),
  );
  const today = todayIso();
  const trace = reviewTrace(
    cycle ? await loadReviewTrace(client, tenantId, year) : [],
    year,
    cycle?.closed_at
      ? new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' }).format(new Date(cycle.closed_at))
      : today,
  );
  const month = Number(today.slice(5, 7));
  const activePlan = design.plan.filter((item) => item.status !== 'cancelled');
  const activeTraining = design.training.filter(
    (item) => item.status !== 'cancelled',
  );
  const planProgressPct = (() => {
    const total = activePlan.reduce(
      (sum, item) => sum + Math.max(1, item.months.length),
      0,
    );
    const executed = activePlan.reduce((sum, item) => {
      if (item.status === 'executed') return sum + Math.max(1, item.months.length);
      return sum + (item.progress / 100) * Math.max(1, item.months.length);
    }, 0);
    return total > 0 ? round2((executed / total) * 100) : 0;
  })();
  const trainingProgressPct = (() => {
    if (activeTraining.length === 0) return 0;
    const executed = activeTraining.filter(
      (item) => item.status === 'executed',
    ).length;
    return round2((executed / activeTraining.length) * 100);
  })();

  const summary = {
    totalStandards: items.length,
    totalWeight,
    declaredEarned,
    declaredPct,
    declaredRating: ratingFor(declaredPct),
    declaredRatingLabel: ratingLabel(ratingFor(declaredPct)),
    verifiedEarned,
    verifiedPct,
    verifiedRating: ratingFor(verifiedPct),
    verifiedRatingLabel: ratingLabel(ratingFor(verifiedPct)),
    verifiedCount,
    notApplicableCount,
    declaredOnlyCount,
    inProgressCount,
    pendingCount,
    nonCompliantCount,
    missingEvidenceCount: items.filter((item) => item.missingEvidence).length,
    withoutEvidenceCount: items.filter(
      (item) =>
        item.declaredStatus !== 'not_applicable' &&
        !item.hasValidEvidence &&
        !item.hasAutoEvidence,
    ).length,
    evidenceValid: items.reduce((sum, item) => sum + item.evidenceValid, 0),
    evidenceExpiring: items.reduce(
      (sum, item) => sum + item.evidenceExpiring,
      0,
    ),
    evidenceExpired: items.reduce((sum, item) => sum + item.evidenceExpired, 0),
    openActions: openActionRows.length,
    overdueActions: overdueActionRows.length,
    closedActions: actions.length - openActionRows.length,
    planCompliancePct: planProgressPct,
    trainingCompliancePct: trainingProgressPct,
    planActivities: activePlan.length,
    trainingActivities: activeTraining.length,
    planThisMonth: activePlan.filter((item) => item.months.includes(month))
      .length,
    trainingThisMonth: activeTraining.filter((item) =>
      item.months.includes(month),
    ).length,
    today,
  };

  const phaseOrder = ['planear', 'hacer', 'verificar', 'actuar'];
  const phases = phaseOrder.map((key) => {
    const phaseItems = items.filter(
      (item) => item.cycle.toLowerCase() === key,
    );
    const weight = round2(
      phaseItems.reduce((sum, item) => sum + item.weight, 0),
    );
    const verifiedWeight = round2(
      phaseItems.reduce((sum, item) => sum + item.verifiedScore, 0),
    );
    return {
      key,
      label: CYCLE_LABELS[key] ?? key,
      total: phaseItems.length,
      verified: phaseItems.filter(
        (item) =>
          item.verifiedStatus === 'verified' ||
          item.verifiedStatus === 'not_applicable',
      ).length,
      weight,
      verifiedWeight,
      pct: weight > 0 ? round2((verifiedWeight / weight) * 100) : 100,
    };
  });

  const designSections = [
    {
      key: 'contexto',
      label: 'Contexto y alcance',
      complete:
        Boolean(
          design.context.scope.trim() ||
            design.context.sites.length ||
            design.context.processes.length,
        ) && design.context.worker_count > 0,
      detail: design.context.scope.trim()
        ? `${design.context.worker_count} trabajadores · ${design.context.standard_set === 'small_7' ? '7' : design.context.standard_set === 'medium_21' ? '21' : '60'} estándares`
        : 'Define alcance, sedes, procesos y tamaño de la empresa.',
    },
    {
      key: 'direccion',
      label: 'Política y objetivos',
      complete:
        Boolean(design.direction.policy.trim()) &&
        design.direction.objectives.length > 0,
      detail: design.direction.policy.trim()
        ? `${design.direction.objectives.length} objetivo(s) definidos`
        : 'Redacta la política y define objetivos medibles.',
    },
    {
      key: 'plan',
      label: 'Plan de trabajo anual',
      complete: activePlan.length > 0,
      detail:
        activePlan.length > 0
          ? `${activePlan.length} actividad(es) · ${planProgressPct}% ejecutado`
          : 'Agrega actividades con responsables y cronograma.',
    },
    {
      key: 'capacitacion',
      label: 'Plan de capacitación',
      complete: activeTraining.length > 0,
      detail:
        activeTraining.length > 0
          ? `${activeTraining.length} tema(s) · ${trainingProgressPct}% ejecutado`
          : 'Programa temas, población y meses.',
    },
    {
      key: 'raci',
      label: 'Matriz de responsabilidades',
      complete: Object.keys(design.raci).length > 0,
      detail:
        Object.keys(design.raci).length > 0
          ? `${Object.keys(design.raci).length} proceso(s) asignados`
          : 'Define quién ejecuta, aprueba, consulta e informa.',
    },
    {
      key: 'paquetes',
      label: 'Paquetes sectoriales',
      complete: true,
      optional: true,
      detail:
        design.sector_packages.length > 0
          ? `${design.sector_packages.length} paquete(s) seleccionados`
          : 'Opcional según la actividad económica.',
    },
  ];
  const requiredSections = designSections.filter((section) => !section.optional);
  const designProgress = {
    pct: round2(
      (requiredSections.filter((section) => section.complete).length /
        requiredSections.length) *
        100,
    ),
    sections: designSections,
  };

  const attention = items
    .filter(
      (item) =>
        item.verifiedStatus !== 'verified' &&
        item.verifiedStatus !== 'not_applicable',
    )
    .sort((a, b) => {
      const priority: Record<VerifiedStatus, number> = {
        declared_only: 0,
        in_progress: 1,
        pending: 2,
        non_compliant: 3,
        verified: 4,
        not_applicable: 5,
      };
      return priority[a.verifiedStatus] - priority[b.verifiedStatus] || b.weight - a.weight;
    });

  const alerts: Array<Record<string, unknown>> = [];
  const nextSteps: Array<Record<string, unknown>> = [];
  const yearQuery = `year=${year}`;
  if (cycle && cycle.status !== 'closed') {
    for (const bucket of trace.pending) {
      alerts.push({
        id: 'review-' + bucket.kind,
        tone: bucket.overdue ? 'error' : 'warning',
        title: `${bucket.label} · ${bucket.pending} por verificar`,
        detail: `${bucket.overdue} con plazo vencido de ${bucket.total} registros de ${year}. Cada ficha se cuenta una sola vez.`,
        link: bucket.link + '&pendientes=1',
        linkLabel: 'Revisar pendientes',
      });
    }
  }
  if (!cycle) {
    alerts.push({
      id: 'cycle-missing',
      tone: 'info',
      title: 'Abre el ciclo del año',
      detail: 'Este año aún no tiene un ciclo SG-SST diseñado. Inicia el asistente para configurarlo.',
      link: `/app/sst?seccion=diseno&${yearQuery}`,
      linkLabel: 'Diseñar SG-SST',
    });
    nextSteps.push({
      title: `Diseña el SG-SST ${year}`,
      detail: 'Define alcance, política, objetivos, plan de trabajo, capacitación y responsables.',
      link: `/app/sst?seccion=diseno&${yearQuery}`,
      linkLabel: 'Abrir diseño',
    });
  } else if (cycle.status === 'draft') {
    alerts.push({
      id: 'cycle-draft',
      tone: 'warning',
      title: 'Ciclo en borrador',
      detail: 'Completa el diseño y publícalo para habilitar el seguimiento anual y el cierre.',
      link: `/app/sst?seccion=diseno&${yearQuery}`,
      linkLabel: 'Continuar diseño',
    });
    nextSteps.push({
      title: 'Publica el diseño del ciclo',
      detail: `Completa las secciones pendientes (${designProgress.pct}% listo) y publica el ciclo ${year}.`,
      link: `/app/sst?seccion=diseno&${yearQuery}`,
      linkLabel: 'Continuar diseño',
    });
  }
  const incomplete = items.filter(item =>
    item.verifiedStatus === 'declared_only' && item.hasValidEvidence &&
    structuredStandards.has(item.code) && item.autoEvidence,
  );
  const firstIncomplete = incomplete[0];
  if (!closed && firstIncomplete) {
    alerts.push({
      id: 'incomplete-standard-proof',
      tone: 'warning',
      title: `${incomplete.length} estándar(es) con soporte y verificación pendiente`,
      detail: `${firstIncomplete.code} · ${firstIncomplete.autoEvidence?.summary}`,
      link: `${firstIncomplete.standardLink}&tab=conexiones`,
      linkLabel: 'Ver requisitos pendientes',
    });
  }
  if (summary.missingEvidenceCount > 0) {
    const first = items.find(item => item.missingEvidence);
    alerts.push({
      id: 'missing-evidence',
      tone: 'warning',
      title: `${summary.missingEvidenceCount} estándar(es) sin evidencia vigente`,
      detail: 'El puntaje verificado solo reconoce evidencia vigente o un registro automático de la operación.',
      link: first
        ? `${first.standardLink}&tab=conexiones`
        : `/app/sst?seccion=mapa&${yearQuery}`,
      linkLabel: 'Revisar estándares',
    });
    nextSteps.push({
      title: 'Carga evidencia vigente',
      detail: `${summary.missingEvidenceCount} estándar(es) están declarados como cumple pero no tienen soporte vigente.`,
      link: first
        ? `${first.standardLink}&tab=conexiones`
        : `/app/sst?seccion=mapa&${yearQuery}`,
      linkLabel: 'Revisar',
    });
  }
  if (summary.evidenceExpired > 0) {
    const expiredItem = items.find((item) => item.evidenceExpired > 0);
    alerts.push({
      id: 'expired-evidence',
      tone: 'warning',
      title: `${summary.evidenceExpired} evidencia(s) vencida(s)`,
      detail: 'Renueva las evidencias vencidas para que el estándar siga verificado.',
      link: expiredItem
        ? `${expiredItem.standardLink}&tab=conexiones`
        : `/app/sst?seccion=mapa&${yearQuery}`,
      linkLabel: 'Actualizar',
    });
  }
  if (summary.evidenceExpiring > 0) {
    alerts.push({
      id: 'expiring-evidence',
      tone: 'info',
      title: `${summary.evidenceExpiring} evidencia(s) por vencer`,
      detail: 'Vencen en los próximos 30 días. Planea su renovación.',
      link: `/app/sst?seccion=mapa&${yearQuery}`,
      linkLabel: 'Ver mapa',
    });
  }
  if (summary.overdueActions > 0) {
    alerts.push({
      id: 'overdue-actions',
      tone: 'error',
      title: `${summary.overdueActions} acción(es) vencida(s)`,
      detail: 'Revisa responsables y fechas de la matriz única de acciones.',
      link: `/app/sst/mejora?${yearQuery}`,
      linkLabel: 'Abrir acciones',
    });
    nextSteps.push({
      title: 'Cierra las acciones vencidas',
      detail: `${summary.overdueActions} acción(es) superaron su fecha límite.`,
      link: `/app/sst/mejora?${yearQuery}`,
      linkLabel: 'Revisar acciones',
    });
  }
  if (attention.length > 0 && cycle && cycle.status !== 'draft') {
    nextSteps.push({
      title: `${attention.length} estándar(es) por verificar`,
      detail: `El puntaje verificado es ${summary.verifiedPct}% y el declarado ${summary.declaredPct}%.`,
      link: `/app/sst?seccion=mapa&${yearQuery}`,
      linkLabel: 'Abrir mapa PHVA',
    });
  }
  if (cycle && cycle.status === 'active' && attention.length === 0 && !trace.pending.length && summary.overdueActions === 0) {
    nextSteps.push({
      title: 'Prepara el cierre del ciclo',
      detail: 'Revisa el resumen de cierre y traslada brechas al siguiente año.',
      link: `/app/sst?seccion=ciclo&${yearQuery}#cierre`,
      linkLabel: 'Ir al cierre',
    });
  }

  if (cycle?.status === 'closed') {
    // Las alertas de trabajo pertenecen al ciclo abierto. El resumen guardado se conserva.
    alerts.length = 0;
    nextSteps.length = 0;
    if (!frozen || !frozenActions || !Array.isArray(cycle.closure.phases)) {
      alerts.push({
        id: 'historical-criteria',
        tone: 'info',
        title: 'Detalle histórico incompleto',
        detail: 'Solo se muestran los datos conservados al cierre. Las secciones ausentes no se completan con datos de la vigencia actual.',
      });
    }
    if (year < 2100) {
      nextSteps.push({
        title: 'Consultar el ciclo siguiente',
        detail: 'Revisa allí la programación de las acciones pendientes.',
        link: `/app/sst?seccion=ciclo&year=${year + 1}`,
        linkLabel: `Abrir ${year + 1}`,
      });
    }
  }
  const undated = autoMap.get('risk_controls')?.metrics.undated_controls ?? 0;
  if (undated > 0 && !closed) {
    alerts.push({
      id: 'risk-control-date',
      tone: 'warning',
      title: `${undated} control(es) sin fecha de verificación`,
      detail: 'Figuran como verificados o cerrados. Revisa los soportes antes de acreditar la cobertura. No se asignan fechas retroactivas.',
      link: `/app/sst/riesgos?seccion=gtc45&year=${year}`,
      linkLabel: 'Consultar controles',
    });
  }

  const closureInfo = {
    canClose: Boolean(
      cycle &&
        cycle.status !== 'draft' &&
        cycle.status !== 'closed',
    ),
    alreadyClosed: cycle?.status === 'closed',
    closedAt: cycle?.closed_at ?? null,
    nextYear: year + 1,
    missingStandards: closed && !frozen,
    missingActions: closed && !frozenActions,
    gaps: closed && Array.isArray(cycle.closure.gaps)
      ? cycle.closure.gaps
      : attention.map((item) => ({
      code: item.code,
      title: item.title,
      declaredStatus: item.declaredStatus,
      verifiedStatus: item.verifiedStatus,
      verifiedLabel: item.verifiedLabel,
      weight: item.weight,
      evidenceExpired: item.evidenceExpired,
      openActions: item.openActions,
    })),
    closure: publicClosure(cycle),
  };

  return {
    year,
    cycle,
    profile,
    assessment,
    design,
    canReadMedical,
    items,
    actions,
    summary: cycle?.status==='closed' && cycle.closure.summary
      ? cycle.closure.summary as Record<string,unknown> : summary,
    designProgress,
    phases: closed
      ? (Array.isArray(cycle.closure.phases) ? cycle.closure.phases : [])
      : phases,
    attention,
    alerts,
    nextSteps,
    availableYears,
    closureInfo,
    trace,
  };
}

function serializeOverview(snapshot: EcosystemSnapshot) {
  const {
    cycle,
    profile,
    assessment,
    design,
    canReadMedical: _canReadMedical,
    trace: _trace,
    items,
    actions,
    year,
    ...rest
  } = snapshot;
  return {
    ...rest,
    year,
    designRevision: cycle ? cycle.revision : 'new',
    cycle: {
      id: cycle?.id ?? null,
      exists: Boolean(cycle),
      year,
      status: cycle?.status ?? 'draft',
      standard_set:
        cycle?.standard_set ?? design.context.standard_set,
      risk_level: cycle?.risk_level ?? design.context.risk_level,
      worker_count: cycle?.worker_count ?? design.context.worker_count,
      published_at: cycle?.published_at ?? null,
      closed_at: cycle?.closed_at ?? null,
      design,
      closure: publicClosure(cycle),
    },
    profile: profile ?? null,
    assessment: assessment
      ? {
          ...assessment,
          applicable_weight: round2(assessment.applicable_weight),
          earned_score: round2(assessment.earned_score),
          compliance_pct: round2(assessment.compliance_pct),
        }
      : null,
    ...rest,
    design,
    sectorPackages: SST_ECOSYSTEM_SECTOR_PACKAGES.map((pkg) => ({
      ...pkg,
      applied: design.sector_packages.includes(pkg.id),
    })),
    attention: snapshot.attention.slice(0, 10),
    counts: {
      items: items.length,
      actions: actions.length,
    },
  };
}

export async function getEcosystemOverview(
  pool: Pool,
  actor: EcosystemActor,
  year?: number,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const resolvedYear = await resolveSstYear(client, actor.tenantId, year);
      const snapshot = await buildSnapshot(
        client,
        actor.tenantId,
        resolvedYear,
      );
      return serializeOverview(snapshot);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function listEcosystemStandards(
  pool: Pool,
  actor: EcosystemActor,
  year?: number,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const resolvedYear = await resolveSstYear(client, actor.tenantId, year);
      const snapshot = await buildSnapshot(
        client,
        actor.tenantId,
        resolvedYear,
      );
      return {
        year: resolvedYear,
        cycle: {
          id: snapshot.cycle?.id ?? null,
          status: snapshot.cycle?.status ?? 'draft',
          standard_set:
            snapshot.cycle?.standard_set ?? snapshot.design.context.standard_set,
        },
        summary: snapshot.summary,
        phases: snapshot.phases,
        items: snapshot.items,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

async function calculateCoverage(
  client: PoolClient,
  tenantId: string,
  snapshot: EcosystemSnapshot,
) {
  const year = snapshot.year;
  const standardSet =
    snapshot.cycle?.standard_set ??
    snapshot.profile?.standard_set ??
    snapshot.design.context.standard_set;
  const catalogResult = await client.query<{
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
    default_applicable: boolean;
    item_applicable: boolean | null;
    item_status: string | null;
  }>(
    `SELECT sc.code, sc.title, sc.description, sc.cycle::text,
            sc.weight::float8, sc.sort_order,
            sc.module_hint, sc.action_path, sc.action_label,
            d.module_path,
            (d.standard_code IS NOT NULL) AS has_workspace,
            CASE $3::text
              WHEN 'small_7' THEN sc.std_set_small
              WHEN 'medium_21' THEN sc.std_set_medium
              ELSE sc.std_set_large
            END AS default_applicable,
            i.is_applicable AS item_applicable,
            i.status::text AS item_status
       FROM sst.standards_catalog sc
       LEFT JOIN sst.standard_workspace_definitions d
         ON d.standard_code = sc.code AND d.is_active
       LEFT JOIN sst.self_assessment_items i
         ON i.standard_id = sc.id AND i.tenant_id = $1
        AND i.assessment_id = $2::uuid
      WHERE sc.deleted_at IS NULL
      ORDER BY sc.sort_order`,
    [tenantId, snapshot.assessment?.id ?? null, standardSet],
  );
  const ruleRows = await client.query<{
    standard_code: string;
    require_self_assessment: boolean;
    require_verification: boolean;
    require_plan_activity: boolean;
    require_training_activity: boolean;
    require_indicator: boolean;
  }>(
    `SELECT DISTINCT ON (standard_code)
            standard_code, require_self_assessment, require_verification,
            require_plan_activity, require_training_activity,
            require_indicator
       FROM (
         SELECT standard_code, require_self_assessment,
                require_verification, require_plan_activity,
                require_training_activity, require_indicator,
                0 AS priority, updated_at
           FROM sst.standard_coverage_rules
          WHERE tenant_id = $1 AND is_active
         UNION ALL
         SELECT standard_code, require_self_assessment,
                require_verification, require_plan_activity,
                require_training_activity, require_indicator,
                1 AS priority, updated_at
           FROM sst.standard_coverage_rules
          WHERE tenant_id IS NULL AND is_active
       ) effective
      ORDER BY standard_code, priority, updated_at DESC`,
    [tenantId],
  );
  const rules: Record<string, CoverageRule> = {};
  for (const rule of ruleRows.rows) {
    rules[rule.standard_code] = {
      selfAssessment: rule.require_self_assessment,
      verification: rule.require_verification,
      planActivity: rule.require_plan_activity,
      trainingActivity: rule.require_training_activity,
      indicator: rule.require_indicator,
    };
  }
  const matrix = buildCoverageMatrix({
    year,
    catalog: catalogResult.rows.map((row) => ({
      code: row.code,
      title: row.title,
      description: row.description,
      cycle: row.cycle,
      weight: num(row.weight),
      sort_order: num(row.sort_order),
      module_hint: row.module_hint,
      action_path: row.action_path,
      action_label: row.action_label,
      module_path: row.module_path,
      has_workspace: Boolean(row.has_workspace),
      applicable: Boolean(
        row.item_applicable ?? row.default_applicable,
      ),
    })),
    items: snapshot.items,
    design: snapshot.design,
    rules,
  });
  return {
    year,
    cycle: {
      id: snapshot.cycle?.id ?? null,
      status: snapshot.cycle?.status ?? 'draft',
      standard_set: standardSet,
    },
    summary: matrix.summary,
    rows: matrix.rows,
  };
}

function publicClosure(cycle: CycleRow | null) {
  const closure = { ...cycle?.closure };
  delete closure.coverageMatrix;
  return closure;
}

export async function getEcosystemCoverage(
  pool: Pool,
  actor: EcosystemActor,
  year?: number,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      year = await resolveSstYear(client, actor.tenantId, year);
      const cycle = await loadCycle(client, actor.tenantId, year);
      if (cycle?.status === 'closed' && cycle.closure.coverageMatrix) {
        const matrix = cycle.closure.coverageMatrix as CoverageMatrix;
        return {
          year,
          cycle: { id: cycle.id, status: cycle.status, standard_set: cycle.standard_set },
          coverageSource: 'snapshot' as const,
          summary: matrix.summary,
          rows: matrix.rows,
        };
      }
      if (cycle?.status === 'closed') {
        throw new AppError('conflict', 'Este cierre no conserva una matriz de cobertura. Consulta el resumen histórico del ciclo.', 409);
      }
      const snapshot = await buildSnapshot(client, actor.tenantId, year, cycle);
      const result = await calculateCoverage(client, actor.tenantId, snapshot);
      return {
        ...result,
        coverageSource: 'live' as const,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getEcosystemStandard(
  pool: Pool,
  actor: EcosystemActor,
  code: string,
  year?: number,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      year = await resolveSstYear(client, actor.tenantId, year);
      const snapshot = await buildSnapshot(client, actor.tenantId, year);
      if (snapshot.closureInfo.missingStandards) {
        throw new AppError('conflict', 'Este cierre no conserva el detalle por estándar. Consulta el resumen histórico del ciclo.', 409);
      }
      const item = snapshot.items.find((entry) => entry.code === code);
      if (!item) {
        throw new AppError(
          'not_found',
          'El estándar no está aplicable en este ciclo del SG-SST',
          404,
        );
      }
      const evidenceRestricted =
        CLINICAL_STANDARD_CODES.has(code) && !snapshot.canReadMedical;
      const evidence = evidenceRestricted
        ? []
        : await loadEvidenceRows(client, actor.tenantId, year, code,
            snapshot.cycle?.status === 'closed' ? snapshot.cycle.closed_at ?? '-infinity' : null);
      const guide = SST_ECOSYSTEM_STANDARD_BY_CODE.get(code);
      const itemByCode = new Map(snapshot.items.map((entry) => [entry.code, entry]));
      const receiveSet = new Set(guide?.receivesFrom ?? []);
      const feedSet = new Set(guide?.feedsTo ?? []);
      for (const [otherCode, otherGuide] of SST_ECOSYSTEM_STANDARD_BY_CODE) {
        if (otherCode === code) continue;
        if (otherGuide.feedsTo.includes(code)) receiveSet.add(otherCode);
        if (otherGuide.receivesFrom.includes(code)) feedSet.add(otherCode);
      }
      const linkOf = (linkedCode: string, direction: 'receives' | 'feeds') => {
        const linked = itemByCode.get(linkedCode);
        const linkedGuide = SST_ECOSYSTEM_STANDARD_BY_CODE.get(linkedCode);
        return {
          code: linkedCode,
          title: linked?.title ?? linkedGuide?.title ?? linkedCode,
          direction,
          declaredStatus: linked?.declaredStatus ?? 'pending',
          verifiedStatus: linked?.verifiedStatus ?? 'pending',
          verifiedLabel: linked?.verifiedLabel ?? VERIFIED_LABELS.pending,
          weight: linked?.weight ?? linkedGuide?.weight ?? 0,
          evidenceValid: linked?.evidenceValid ?? 0,
          openActions: linked?.openActions ?? 0,
          standardLink: linked?.standardLink ?? `/app/sst?seccion=estandares&estandar=${linkedCode}&year=${year}`,
        };
      };
      const receives = [...receiveSet]
        .filter((linkedCode) => linkedCode !== code && itemByCode.has(linkedCode) && /^\d+\.\d+\.\d+$/.test(linkedCode))
        .map((linkedCode) => linkOf(linkedCode, 'receives'));
      const feeds = [...feedSet]
        .filter((linkedCode) => linkedCode !== code && itemByCode.has(linkedCode) && /^\d+\.\d+\.\d+$/.test(linkedCode))
        .map((linkedCode) => linkOf(linkedCode, 'feeds'));
      const flows = SST_ECOSYSTEM_CONNECTION_FLOWS.filter((flow) =>
        flow.chain.includes(code),
      );
      const actions = snapshot.actions
        .filter((action) => action.standard_codes?.includes(code))
        .map((action) => ({
          id: action.id,
          title: action.title,
          description: action.description,
          record_type: action.record_type,
          status: action.status,
          is_open: !CLOSED_ACTION_STATUSES.has(action.status),
          overdue:
            !CLOSED_ACTION_STATUSES.has(action.status) &&
            Boolean(action.due_date) &&
            action.due_date! < todayIso(),
          due_date: action.due_date,
          start_date: action.start_date,
          progress: action.progress,
          evidence_path: action.evidence_path,
          evidence_name: action.evidence_name,
          metadata: action.metadata,
        }));
      const designMentions = {
        plan: snapshot.design.plan.filter(
          (entry) =>
            entry.status !== 'cancelled' && entry.standards.includes(code),
        ),
        training: snapshot.design.training.filter(
          (entry) =>
            entry.status !== 'cancelled' && entry.standards.includes(code),
        ),
      };
      const sectorPackages = SST_ECOSYSTEM_SECTOR_PACKAGES.filter((pkg) =>
        pkg.standards.includes(code),
      ).map((pkg) => ({
        ...pkg,
        applied: snapshot.design.sector_packages.includes(pkg.id),
      }));
      return {
        year,
        item,
        guide: guide ?? null,
        operation: operationalDestination(code, year),
        reviews: snapshot.trace.forCode(code),
        evidenceRestricted,
        evidence,
        actions,
        connections: {
          receivesFrom: receives,
          feedsTo: feeds,
          flows,
        },
        designMentions,
        sectorPackages,
        nextStep: buildNextStep(item, year),
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

// Serialize design, publication and rollover even when the destination row is absent.
async function lockCycle(client: PoolClient, tenant: string, year: number) {
  await client.query('SELECT pg_advisory_xact_lock(hashtext($1),$2::integer)', [tenant, year]);
  await client.query('SELECT id FROM sst.cycles WHERE tenant_id=$1 AND year=$2 FOR UPDATE', [tenant, year]);
}

export function mergeCarryover(current: EcosystemPlanItem[], incoming: EcosystemPlanItem[]) {
  const ids = new Set(current.map(row => row.id));
  const plan = [...current];
  for (const row of incoming) {
    if (ids.has(row.id)) continue;
    ids.add(row.id);
    plan.push(row);
  }
  if (plan.length > 5_000) throw new AppError('conflict',
    'El plan siguiente superaría 5.000 actividades. Consolida las actividades antes de cerrar.',409);
  return plan;
}

// Las bajas y los cambios de orden viajan en la misma transacción que las filas.
// La revisión se compara después de adquirir el bloqueo del ciclo.
export function checkDesignRevision(input: EcosystemDesignInput, revision: string) {
  if ((input.plan_changes || input.training_changes) && !input.expected_revision) {
    throw new AppError('bad_request', 'Falta la versión del diseño de origen.', 400);
  }
  if (input.expected_revision && input.expected_revision !== revision) {
    throw new AppError('conflict',
      'El plan cambió desde que lo abriste. Conserva tus cambios y vuelve a cargar el ciclo antes de guardar.', 409);
  }
}

function orderedRows<T extends { id: string }>(before: T[], changed: T[], order: string[]) {
  const ids = new Set(order);
  if (ids.size !== order.length || changed.some(row => !ids.has(row.id))) {
    throw new AppError('bad_request', 'La lista contiene actividades repetidas o fuera de orden.', 400);
  }
  const byId = new Map(before.map(row => [row.id, row]));
  for (const row of changed) byId.set(row.id, row);
  return order.map(id => {
    const row = byId.get(id);
    if (!row) throw new AppError('bad_request', 'Falta una actividad del diseño.', 400);
    return row;
  });
}

export function mergeActivityChanges(existing: EcosystemDesignShape, input: EcosystemDesignInput) {
  if ((input.plan && input.plan_changes) || (input.training && input.training_changes)) {
    throw new AppError('bad_request', 'Envía la lista completa o sus cambios, no ambos.', 400);
  }
  const plan = input.plan_changes?.rows ?? input.plan;
  const training = input.training_changes?.rows ?? input.training;
  for (const rows of [plan, training]) {
    if (rows && new Set(rows.map(row => row.id)).size !== rows.length) {
      throw new AppError('bad_request', 'Hay identificadores repetidos en la lista de actividades.', 400);
    }
  }
  const design = mergeDesign(existing, { ...input, plan, training });
  if (input.plan_changes) {
    design.plan = orderedRows(existing.plan, design.plan, input.plan_changes.order);
  }
  if (input.training_changes) {
    design.training = orderedRows(existing.training, design.training, input.training_changes.order);
  }
  return design;
}

export async function saveEcosystemDesign(
  pool: Pool,
  actor: EcosystemActor,
  year: number,
  input: EcosystemDesignInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      await lockCycle(client, actor.tenantId, year);
      const { profile } = await loadProfileAndAssessment(
        client,
        actor.tenantId,
        year,
      );
      const existingCycle = await loadCycle(client, actor.tenantId, year);
      if (existingCycle?.status === 'closed' || existingCycle?.status === 'closing') {
        throw new AppError(
          'conflict',
          'El ciclo ya está cerrado. Crea el siguiente año para continuar.',
          409,
        );
      }
      const existingDesign = normalizeDesign(
        existingCycle?.design,
        existingCycle,
        profile,
      );
      checkDesignRevision(input, existingCycle?.revision ?? 'new');
      for (const item of [
        ...(input.plan_changes?.rows ?? input.plan ?? []),
        ...(input.training_changes?.rows ?? input.training ?? []),
      ]) {
        if (item.execution_review && (item.status !== 'executed' || !item.execution_review.date.startsWith(year + '-'))) {
          throw new AppError('bad_request', 'La ejecución debe pertenecer al ciclo y la actividad debe estar ejecutada.', 400);
        }
        if (
          item.status === 'cancelled' &&
          (item.cancel_reason ?? '').trim().length < 3
        ) {
          throw new AppError(
            'bad_request',
            'Indica el motivo de cancelación de la actividad.',
            400,
          );
        }
      }
      const design = mergeActivityChanges(existingDesign, input);
      for (const item of [...design.plan, ...design.training]) {
        if (
          item.evidence_path &&
          !item.evidence_path.startsWith(actor.tenantId + '/')
        ) {
          throw new AppError(
            'bad_request',
            'La evidencia de la actividad no pertenece a la empresa.',
            400,
          );
        }
      }
      const assigned: (string | undefined)[] = [];
      for (const kind of ['plan', 'training'] as const) {
        const old = new Map(existingDesign[kind].map(row => [row.id, row.notify_user_id]));
        for (const row of design[kind]) {
          if (row.notify_user_id && old.get(row.id) !== row.notify_user_id) assigned.push(row.notify_user_id);
        }
      }
      await validateDeadlineAccounts(client, actor.tenantId, assigned);
      await syncPlanToOrigins(
        client,
        actor.tenantId,
        year,
        existingDesign,
        design,
        actor.userId,
      );
      if (design.context.responsible_name && !design.direction.responsible_name) {
        design.direction.responsible_name = design.context.responsible_name;
      }
      const saved = await client.query<CycleRow>(
        `INSERT INTO sst.cycles (
           tenant_id, year, status, standard_set, risk_level, worker_count,
           design, created_by, updated_by
         ) VALUES ($1, $2, 'draft', $3, $4, $5, $6::jsonb, $7, $7)
         ON CONFLICT (tenant_id, year) DO UPDATE SET
           standard_set = EXCLUDED.standard_set,
           risk_level = EXCLUDED.risk_level,
           worker_count = EXCLUDED.worker_count,
           design = EXCLUDED.design,
           updated_by = EXCLUDED.updated_by,
           updated_at = now()
         RETURNING id, year, status, standard_set, risk_level, worker_count,
                   design, closure, published_at::text, closed_at::text`,
        [
          actor.tenantId,
          year,
          design.context.standard_set,
          design.context.risk_level,
          design.context.worker_count,
          JSON.stringify(design),
          actor.userId,
        ],
      );
      const savedCycle = saved.rows[0]!;
      await syncCycleActivities(
        client,
        actor.tenantId,
        savedCycle.id,
        year,
        design,
        actor.userId,
      );
      const snapshot = await buildSnapshot(client, actor.tenantId, year);
      return serializeOverview(snapshot);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function publishEcosystemCycle(
  pool: Pool,
  actor: EcosystemActor,
  year: number,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      await lockCycle(client, actor.tenantId, year);
      const snapshot = await buildSnapshot(client, actor.tenantId, year);
      if (!snapshot.cycle) {
        throw new AppError(
          'conflict',
          'Primero guarda el diseño del ciclo antes de publicarlo.',
          409,
        );
      }
      if (snapshot.cycle.status === 'closed') {
        throw new AppError('conflict', 'El ciclo ya está cerrado.', 409);
      }
      const missing = missingDesignRequirements(snapshot.design);
      if (missing.length > 0) {
        throw new AppError(
          'unprocessable_entity',
          `El diseño del ciclo está incompleto: ${missing.join('; ')}.`,
          422,
          { missing },
        );
      }
      const result = await client.query<CycleRow>(
        `UPDATE sst.cycles
            SET status = 'active',
                published_at = COALESCE(published_at, now()),
                updated_by = $3,
                updated_at = now()
          WHERE tenant_id = $1 AND year = $2
          RETURNING id, year, status, standard_set, risk_level, worker_count,
                    design, closure, published_at::text, closed_at::text`,
        [actor.tenantId, year, actor.userId],
      );
      void result;
      const nextSnapshot = await buildSnapshot(client, actor.tenantId, year);
      return serializeOverview(nextSnapshot);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function closeEcosystemCycle(
  pool: Pool,
  actor: EcosystemActor,
  year: number,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      await lockCycle(client, actor.tenantId, year);
      const snapshot = await buildSnapshot(client, actor.tenantId, year);
      if (!snapshot.cycle) {
        throw new AppError(
          'conflict',
          'El ciclo no existe. Primero guarda y publica el diseño.',
          409,
        );
      }
      if (snapshot.cycle.status === 'draft') {
        throw new AppError(
          'conflict',
          'Primero publica el ciclo antes de cerrarlo.',
          409,
        );
      }
      if (snapshot.cycle.status === 'closed') {
        throw new AppError('conflict', 'El ciclo ya está cerrado.', 409);
      }
      if (year >= 2100) throw new AppError('conflict','No se admite una vigencia posterior a 2100.',409);
      await lockCycle(client, actor.tenantId, year + 1);
      // Freeze only the same non-clinical data exposed by the closed cycle.
      const standards = snapshot.items.map(item => ({
          ...item,
          autoEvidence: null,
          ...(CLINICAL_STANDARD_CODES.has(item.code) ? {
            evidenceTotal: 0, evidenceExpired: 0, evidenceExpiring: 0,
            evidenceValid: 0, hasValidEvidence: false, hasAutoEvidence: false,
          } : {}),
        }));
      const { summary, rows } = await calculateCoverage(client, actor.tenantId, {
        ...snapshot,
        items: standards,
      });
      const closure = {
        version: 1,
        standards,
        actions: snapshot.actions,
        coverageMatrix: { summary, rows },
        closedAt: new Date().toISOString(),
        summary: snapshot.summary,
        phases: snapshot.phases,
        gaps: snapshot.attention.map((item) => ({
          code: item.code,
          title: item.title,
          declaredStatus: item.declaredStatus,
          verifiedStatus: item.verifiedStatus,
          weight: item.weight,
          evidenceExpired: item.evidenceExpired,
          openActions: item.openActions,
        })),
        carryover: snapshot.attention.length,
      };
      if (snapshot.cycle?.id) {
        await captureCycleLegalSnapshot(
          client,
          actor.tenantId,
          snapshot.cycle.id,
          year,
        );
      }
      await client.query(
        `UPDATE sst.cycles
            SET status = 'closed',
                closed_at = now(),
                closed_by = $3,
                closure = $4::jsonb,
                updated_by = $3,
                updated_at = now()
          WHERE tenant_id = $1 AND year = $2`,
        [actor.tenantId, year, actor.userId, JSON.stringify(closure)],
      );
      const nextYear = year + 1;
      const existingNext = await loadCycle(client, actor.tenantId, nextYear);
      if (existingNext && !['draft','active'].includes(existingNext.status)) {
        throw new AppError('conflict','El ciclo siguiente ya está en cierre o cerrado.',409);
      }
      {
        const design = snapshot.design;
        const carryoverPlan: EcosystemPlanItem[] = snapshot.attention
          .map((item) => ({
            id: `carry-${year}-${item.code}`,
            activity: `Cerrar brecha del estándar ${item.code}: ${item.title}`.slice(0,260),
            standards: [item.code],
            responsible:
              design.direction.responsible_name ||
              design.context.responsible_name ||
              item.responsible ||
              'Responsable SG-SST',
            resource: '',
            months: [1, 2],
            status: 'planned',
            progress: 0,
          }));
        if (existingNext) {
          const previous = existingNext.design.plan;
          const merged = mergeCarryover(Array.isArray(previous) ? previous : [], carryoverPlan);
          await client.query(
            `UPDATE sst.cycles SET design=jsonb_set(design,'{plan}',$3::jsonb,true), updated_by=$4, updated_at=now()
              WHERE tenant_id=$1 AND year=$2`,
            [actor.tenantId,nextYear,JSON.stringify(merged),actor.userId],
          );
        } else {
          const nextDesign: EcosystemDesignShape = {
            ...design,
            plan: mergeCarryover([], carryoverPlan),
            training: [],
          };
          await client.query(
            `INSERT INTO sst.cycles (
               tenant_id, year, status, standard_set, risk_level, worker_count,
               design, created_by, updated_by
             ) VALUES ($1, $2, 'draft', $3, $4, $5, $6::jsonb, $7, $7)
             ON CONFLICT (tenant_id, year) DO NOTHING`,
            [
              actor.tenantId,
              nextYear,
              snapshot.cycle.standard_set,
              snapshot.cycle.risk_level,
              snapshot.cycle.worker_count,
              JSON.stringify(nextDesign),
              actor.userId,
            ],
          );
        }
        const nextCycleRow = await client.query<{
          id: string;
          design: EcosystemDesignShape;
        }>(
          `SELECT id, design FROM sst.cycles WHERE tenant_id=$1 AND year=$2`,
          [actor.tenantId, nextYear],
        );
        if (nextCycleRow.rows[0]) {
          await syncCycleActivities(
            client,
            actor.tenantId,
            nextCycleRow.rows[0].id,
            nextYear,
            nextCycleRow.rows[0].design,
            actor.userId,
          );
        }
      }
      // Keep the reference and proposed action, never reuse a verification or its evidence.
      await client.query(
        `INSERT INTO sst.annual_reviews(tenant_id,year,entry_id,revision,kind,payload,author_id)
         SELECT tenant_id,year+1,entry_id,1,kind,
           (payload - ARRAY['evidence','verified','reason','due','scope','drillId',
             'peopleLevel','resourcesLevel','processesLevel']) ||
           jsonb_build_object('fromYear',year,'verified',false,'reason','Revisión anual pendiente',
             'evidence','','due','','scope','pending'), $3
         FROM (SELECT DISTINCT ON (entry_id) * FROM sst.annual_reviews
           WHERE tenant_id=$1 AND year=$2 ORDER BY entry_id,revision DESC) latest
         WHERE (kind='legal' AND COALESCE(payload->>'change','')<>'repealed' AND (COALESCE(payload->>'ends','')='' OR payload->>'ends'>=(year+1)::text||'-01-01'))
           OR kind='threat' OR (kind='residual' AND payload->>'verified'='false')
         ON CONFLICT DO NOTHING`,[actor.tenantId,year,actor.userId]);
      const closedSnapshot = await buildSnapshot(client, actor.tenantId, year);
      const nextSnapshot = await buildSnapshot(
        client,
        actor.tenantId,
        nextYear,
      );
      return {
        closedYear: year,
        closure: publicClosure(closedSnapshot.cycle),
        closedCycle: serializeOverview(closedSnapshot),
        nextYear: nextYear,
        nextCycle: serializeOverview(nextSnapshot),
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export interface CoverageRuleOverrideInput {
  require_self_assessment?: boolean;
  require_verification?: boolean;
  require_plan_activity?: boolean;
  require_training_activity?: boolean;
  require_indicator?: boolean;
  notes?: string;
}

export async function getCoverageRules(
  pool: Pool,
  actor: EcosystemActor,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const result = await client.query<{
        code: string;
        title: string;
        tenant_id: string | null;
        require_self_assessment: boolean;
        require_verification: boolean;
        require_plan_activity: boolean;
        require_training_activity: boolean;
        require_indicator: boolean;
        notes: string | null;
      }>(
        `WITH effective AS (
           SELECT DISTINCT ON (standard_code)
                  standard_code, tenant_id, require_self_assessment,
                  require_verification, require_plan_activity,
                  require_training_activity, require_indicator, notes
             FROM (
               SELECT standard_code, tenant_id, require_self_assessment,
                      require_verification, require_plan_activity,
                      require_training_activity, require_indicator, notes,
                      0 AS priority, updated_at
                 FROM sst.standard_coverage_rules
                WHERE tenant_id = $1 AND is_active
               UNION ALL
               SELECT standard_code, tenant_id, require_self_assessment,
                      require_verification, require_plan_activity,
                      require_training_activity, require_indicator, notes,
                      1 AS priority, updated_at
                 FROM sst.standard_coverage_rules
                WHERE tenant_id IS NULL AND is_active
             ) source
            ORDER BY standard_code, priority, updated_at DESC
         )
         SELECT sc.code, sc.title, e.tenant_id,
                coalesce(e.require_self_assessment, true) AS require_self_assessment,
                coalesce(e.require_verification, true) AS require_verification,
                coalesce(e.require_plan_activity, true) AS require_plan_activity,
                coalesce(e.require_training_activity, true) AS require_training_activity,
                coalesce(e.require_indicator, false) AS require_indicator,
                e.notes
           FROM sst.standards_catalog sc
           LEFT JOIN effective e ON e.standard_code = sc.code
          WHERE sc.deleted_at IS NULL
          ORDER BY sc.sort_order`,
        [actor.tenantId],
      );
      return {
        items: result.rows.map((row) => ({
          standard_code: row.code,
          title: row.title,
          inherited: row.tenant_id === null,
          require_self_assessment: row.require_self_assessment,
          require_verification: row.require_verification,
          require_plan_activity: row.require_plan_activity,
          require_training_activity: row.require_training_activity,
          require_indicator: row.require_indicator,
          notes: row.notes,
        })),
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function saveCoverageRule(
  pool: Pool,
  actor: EcosystemActor,
  code: string,
  input: CoverageRuleOverrideInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const standard = await client.query(
        `SELECT 1 FROM sst.standards_catalog
          WHERE code = $1 AND deleted_at IS NULL`,
        [code],
      );
      if (!standard.rowCount) {
        throw new AppError(
          'not_found',
          'El estándar no existe en el catálogo.',
          404,
        );
      }
      const current = await client.query<{
        require_self_assessment: boolean;
        require_verification: boolean;
        require_plan_activity: boolean;
        require_training_activity: boolean;
        require_indicator: boolean;
        notes: string | null;
      }>(
        `SELECT require_self_assessment, require_verification,
                require_plan_activity, require_training_activity,
                require_indicator, notes
           FROM sst.standard_coverage_rules
          WHERE standard_code = $1
            AND (tenant_id = $2 OR tenant_id IS NULL)
            AND is_active
          ORDER BY (tenant_id IS NOT NULL) DESC, updated_at DESC
          LIMIT 1`,
        [code, actor.tenantId],
      );
      const base = current.rows[0];
      const merged = {
        require_self_assessment:
          input.require_self_assessment ?? base?.require_self_assessment ?? true,
        require_verification:
          input.require_verification ?? base?.require_verification ?? true,
        require_plan_activity:
          input.require_plan_activity ?? base?.require_plan_activity ?? true,
        require_training_activity:
          input.require_training_activity ??
          base?.require_training_activity ??
          true,
        require_indicator:
          input.require_indicator ?? base?.require_indicator ?? false,
        notes: input.notes ?? base?.notes ?? null,
      };
      if (!merged.require_self_assessment && !merged.require_verification &&
          !merged.require_plan_activity && !merged.require_training_activity &&
          !merged.require_indicator) {
        throw new AppError('bad_request', 'Selecciona al menos un criterio de cobertura.', 400);
      }
      await client.query(
        `INSERT INTO sst.standard_coverage_rules (
           tenant_id, standard_code, require_self_assessment,
           require_verification, require_plan_activity,
           require_training_activity, require_indicator, notes,
           created_by, updated_by
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9)
         ON CONFLICT (tenant_id, standard_code) WHERE tenant_id IS NOT NULL
         DO UPDATE SET
           require_self_assessment = EXCLUDED.require_self_assessment,
           require_verification = EXCLUDED.require_verification,
           require_plan_activity = EXCLUDED.require_plan_activity,
           require_training_activity = EXCLUDED.require_training_activity,
           require_indicator = EXCLUDED.require_indicator,
           notes = EXCLUDED.notes,
           is_active = true,
           updated_by = EXCLUDED.updated_by,
           updated_at = now()`,
        [
          actor.tenantId,
          code,
          merged.require_self_assessment,
          merged.require_verification,
          merged.require_plan_activity,
          merged.require_training_activity,
          merged.require_indicator,
          merged.notes,
          actor.userId,
        ],
      );
      return { standard_code: code, ...merged, inherited: false };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function removeCoverageRule(
  pool: Pool,
  actor: EcosystemActor,
  code: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      await client.query(
        `DELETE FROM sst.standard_coverage_rules
          WHERE tenant_id = $1 AND standard_code = $2`,
        [actor.tenantId, code],
      );
      return { ok: true };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
