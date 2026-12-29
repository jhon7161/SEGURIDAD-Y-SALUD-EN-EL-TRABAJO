import { SST_ECOSYSTEM_SECTOR_PACKAGES } from './ecosystem-catalog.generated.js';

export const LEGAL_CATEGORIES = [
  'marco',
  'comites',
  'riesgos',
  'peligrosas',
  'salud',
  'emergencias',
  'ambiente',
  'conexas',
] as const;
export const LEGAL_STATUSES = ['vigente', 'vigente_modificada', 'guia'] as const;
export const LEGAL_SEVERITIES = ['critical', 'warning', 'info'] as const;

export type LegalCategory = (typeof LEGAL_CATEGORIES)[number];
export type LegalStatus = (typeof LEGAL_STATUSES)[number];
export type LegalSeverity = (typeof LEGAL_SEVERITIES)[number];

export interface LegalCondition {
  package?: string;
  feature?: string;
  minWorkers?: number;
  maxWorkers?: number;
  riskLevels?: string[];
}

export interface LegalAppliesRule {
  always?: boolean;
  all?: LegalCondition[];
  any?: LegalCondition[];
}

export interface LegalEngineContext {
  workers: number;
  riskLevel: string;
  packages: string[];
  features: string[];
}

export interface LegalNormRow {
  id: string;
  tenant_id: string | null;
  norm_key: string;
  name: string;
  year: number;
  category: LegalCategory;
  status: LegalStatus;
  base: boolean;
  official_url: string | null;
  source_label: string;
  note: string | null;
  tags: string[];
  applies_rule: LegalAppliesRule;
  reviewed_at: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface LegalRequirementRow {
  id: string;
  tenant_id: string | null;
  norm_id: string;
  norm_key: string;
  requirement_key: string;
  article: string;
  requirement: string;
  applies_to: string | null;
  responsible: string | null;
  evidence: string | null;
  standard_codes: string[];
  applies_rule: LegalAppliesRule;
  sort_order: number;
  is_active: boolean;
}

export interface LegalAlertRow {
  id: string;
  tenant_id: string | null;
  alert_key: string;
  norm_key: string | null;
  norm_name: string;
  published_date: string;
  severity: LegalSeverity;
  title: string;
  summary: string;
  source_url: string;
  action: string | null;
  is_active: boolean;
}

export interface LegalOverrideRow {
  target_type: 'norm' | 'requirement';
  target_key: string;
  applies: boolean;
  reason: string;
}

export interface LegalApplicability {
  applies: boolean;
  reason: string;
  source: 'override' | 'rule' | 'base' | 'always' | 'requirement';
  matchedBy:
    | 'package'
    | 'feature'
    | 'workers'
    | 'risk'
    | 'all'
    | 'always'
    | 'base'
    | 'override'
    | 'requirement';
  forced?: boolean;
}

const PACKAGE_LABELS = new Map(
  SST_ECOSYSTEM_SECTOR_PACKAGES.map((pkg) => [pkg.id, pkg.name] as const),
);
const FEATURE_LABELS: Record<string, string> = { pesv: 'PESV' };

function packageLabel(value: string) {
  return PACKAGE_LABELS.get(value) ?? value;
}

function featureLabel(value: string) {
  return FEATURE_LABELS[value] ?? value;
}

function conditionFields(condition: LegalCondition): Array<{
  matchedBy: LegalApplicability['matchedBy'];
  ok: boolean;
  label: string;
}> {
  const fields: Array<{
    matchedBy: LegalApplicability['matchedBy'];
    ok: boolean;
    label: string;
  }> = [];
  if (condition.package !== undefined) {
    fields.push({
      matchedBy: 'package',
      ok: false,
      label: `Actividad seleccionada: ${packageLabel(condition.package)}`,
    });
  }
  if (condition.feature !== undefined) {
    fields.push({
      matchedBy: 'feature',
      ok: false,
      label: `Módulo habilitado: ${featureLabel(condition.feature)}`,
    });
  }
  if (condition.minWorkers !== undefined || condition.maxWorkers !== undefined) {
    const range =
      condition.minWorkers !== undefined && condition.maxWorkers !== undefined
        ? `entre ${condition.minWorkers} y ${condition.maxWorkers} trabajadores`
        : condition.minWorkers !== undefined
          ? `mínimo ${condition.minWorkers} trabajadores`
          : `máximo ${condition.maxWorkers} trabajadores`;
    fields.push({
      matchedBy: 'workers',
      ok: false,
      label: `Plantilla ${range}`,
    });
  }
  if (condition.riskLevels?.length) {
    fields.push({
      matchedBy: 'risk',
      ok: false,
      label: `Riesgo ${condition.riskLevels.join(', ')}`,
    });
  }
  return fields;
}

function matchesCondition(
  condition: LegalCondition,
  context: LegalEngineContext,
): { ok: boolean; matchedBy: LegalApplicability['matchedBy']; label: string } {
  const fields = conditionFields(condition);
  if (fields.length === 0) {
    return { ok: true, matchedBy: 'always', label: 'Sin condición específica' };
  }
  const evaluated = fields.map((field) => {
    let ok = false;
    if (field.matchedBy === 'package') {
      ok = context.packages.includes(condition.package ?? '');
    } else if (field.matchedBy === 'feature') {
      ok = context.features.includes(condition.feature ?? '');
    } else if (field.matchedBy === 'workers') {
      ok =
        (condition.minWorkers === undefined ||
          context.workers >= condition.minWorkers) &&
        (condition.maxWorkers === undefined ||
          context.workers <= condition.maxWorkers);
    } else if (field.matchedBy === 'risk') {
      ok = Boolean(
        condition.riskLevels?.includes(context.riskLevel) ?? false,
      );
    }
    return { ...field, ok };
  });
  return {
    ok: evaluated.every((field) => field.ok),
    matchedBy: evaluated[0]!.matchedBy,
    label: fields.map((field) => field.label).join(' y '),
  };
}

export function evaluateLegalRule(
  rule: LegalAppliesRule | null | undefined,
  context: LegalEngineContext,
): LegalApplicability {
  const safeRule = rule && typeof rule === 'object' ? rule : {};
  const all = Array.isArray(safeRule.all) ? safeRule.all : [];
  const any = Array.isArray(safeRule.any) ? safeRule.any : [];
  if (!all.length && !any.length) {
    const applies = safeRule.always !== false;
    return {
      applies,
      reason: applies ? 'Aplicabilidad general' : 'Excluida por regla normativa',
      source: 'always',
      matchedBy: 'always',
    };
  }
  for (const condition of all) {
    const result = matchesCondition(condition, context);
    if (!result.ok) {
      return {
        applies: false,
        reason: `No cumple: ${result.label}`,
        source: 'rule',
        matchedBy: result.matchedBy,
      };
    }
  }
  if (any.length) {
    const matched = any
      .map((condition) => matchesCondition(condition, context))
      .find((result) => result.ok);
    if (!matched) {
      const labels = any
        .map((condition) => matchesCondition(condition, context).label)
        .join(' o ');
      return {
        applies: false,
        reason: `Requiere: ${labels}`,
        source: 'rule',
        matchedBy:
          any.length > 0
            ? matchesCondition(any[0]!, context).matchedBy
            : 'all',
      };
    }
    return {
      applies: true,
      reason: matched.label,
      source: 'rule',
      matchedBy: matched.matchedBy,
    };
  }
  if (all.length) {
    const matched = matchesCondition(all[0]!, context);
    return {
      applies: true,
      reason: matched.label,
      source: 'rule',
      matchedBy: matched.matchedBy,
    };
  }
  return {
    applies: safeRule.always !== false,
    reason: safeRule.always !== false ? 'Aplicabilidad general' : 'Excluida',
    source: 'always',
    matchedBy: 'always',
  };
}

function overrideApplicability(
  override: LegalOverrideRow | undefined,
): LegalApplicability | null {
  if (!override) return null;
  const custom = override.reason.trim();
  return {
    applies: override.applies,
    reason: custom
      ? `Ajuste de la empresa: ${custom}`
      : override.applies
        ? 'Incluido por ajuste de la empresa'
        : 'Excluido por ajuste de la empresa',
    source: 'override',
    matchedBy: 'override',
    forced: true,
  };
}

export interface LegalCatalogItem {
  id: string;
  normKey: string;
  norm: string;
  year: number;
  article: string;
  requirement: string;
  appliesTo: string;
  responsible: string;
  evidence: string;
  category: LegalCategory;
  status: LegalStatus;
  base?: boolean;
  officialUrl?: string;
  sourceLabel: string;
  note?: string;
  tags?: string[];
  appliesRule: LegalAppliesRule;
  applicability: LegalApplicability;
}

export interface LegalCatalogNorm extends LegalCatalogItem {
  requirementCount: number;
  requirements?: Array<{ article: string; requirement: string }>;
  applicability: LegalApplicability;
}

export interface LegalEngineAlert {
  id: string;
  date: string;
  severity: LegalSeverity;
  title: string;
  summary: string;
  norm: string;
  sourceUrl: string;
  action?: string;
}

function normalized(value: string) {
  return value.trim().toLowerCase();
}

export function resolveLegalEngine(input: {
  context: LegalEngineContext;
  norms: LegalNormRow[];
  requirements: LegalRequirementRow[];
  alerts: LegalAlertRow[];
  overrides: LegalOverrideRow[];
}) {
  const overridesByKey = new Map(
    input.overrides.map((row) => [
      `${row.target_type}:${row.target_key}`,
      row,
    ] as const),
  );
  // Effective rows arrive already resolved by tenant precedence; keep only active.
  const activeNorms = input.norms
    .filter((norm) => norm.is_active)
    .sort(
      (a, b) =>
        a.sort_order - b.sort_order ||
        a.name.localeCompare(b.name, 'es'),
    );
  const activeRequirements = input.requirements
    .filter((req) => req.is_active)
    .sort(
      (a, b) =>
        a.sort_order - b.sort_order ||
        a.requirement_key.localeCompare(b.requirement_key),
    );
  const requirementsByNorm = new Map<string, LegalRequirementRow[]>();
  for (const req of activeRequirements) {
    const list = requirementsByNorm.get(req.norm_key) ?? [];
    list.push(req);
    requirementsByNorm.set(req.norm_key, list);
  }

  const catalog: LegalCatalogItem[] = [];
  const norms: LegalCatalogNorm[] = [];

  for (const norm of activeNorms) {
    const requirements = requirementsByNorm.get(norm.norm_key) ?? [];
    if (!requirements.length) continue;
    const normOverride = overrideApplicability(
      overridesByKey.get(`norm:${norm.norm_key}`),
    );
    const normRule = evaluateLegalRule(norm.applies_rule, input.context);
    const items: LegalCatalogItem[] = requirements.map((req) => {
      const requirementOverride = overrideApplicability(
        overridesByKey.get(`requirement:${req.requirement_key}`),
      );
      const ruleResult = evaluateLegalRule(req.applies_rule, input.context);
      let applicability: LegalApplicability;
      if (requirementOverride) {
        applicability = requirementOverride;
      } else if (normOverride) {
        applicability = normOverride;
      } else if (!ruleResult.applies) {
        applicability = norm.base
          ? {
              applies: true,
              reason: `Norma base del catálogo · ${ruleResult.reason}`,
              source: 'base',
              matchedBy: 'base',
            }
          : ruleResult;
      } else if (!normRule.applies) {
        applicability = norm.base
          ? {
              applies: true,
              reason: `Norma base del catálogo · ${normRule.reason}`,
              source: 'base',
              matchedBy: 'base',
            }
          : normRule;
      } else {
        const matchedRule =
          ruleResult.matchedBy !== 'always' ? ruleResult : normRule;
        applicability =
          matchedRule.matchedBy === 'always'
            ? ruleResult
            : matchedRule;
      }
      const item: LegalCatalogItem = {
        id: req.requirement_key,
        normKey: norm.norm_key,
        norm: norm.name,
        year: norm.year,
        article: req.article,
        requirement: req.requirement,
        appliesTo: req.applies_to ?? '',
        responsible: req.responsible ?? '',
        evidence: req.evidence ?? '',
        category: norm.category,
        status: norm.status,
        ...(norm.base ? { base: true } : {}),
        ...(norm.official_url ? { officialUrl: norm.official_url } : {}),
        sourceLabel: norm.source_label,
        ...(norm.note ? { note: norm.note } : {}),
        ...(norm.tags.length ? { tags: norm.tags } : {}),
        appliesRule: req.applies_rule,
        applicability,
      };
      catalog.push(item);
      return item;
    });

    const appliedCount = items.filter(
      (item) => item.applicability.applies,
    ).length;
    const matchedItem = items.find(
      (item) =>
        item.applicability.applies &&
        item.applicability.matchedBy !== 'always',
    );
    let normApplicability: LegalApplicability;
    if (normOverride) {
      normApplicability = normOverride;
    } else if (!normRule.applies && !norm.base) {
      normApplicability = normRule;
    } else if (appliedCount === 0) {
      const first = items.find((item) => !item.applicability.applies);
      normApplicability = {
        applies: false,
        reason:
          first?.applicability.reason ?? 'Sin requisitos aplicables para el perfil',
        source: first?.applicability.source ?? 'rule',
        matchedBy: first?.applicability.matchedBy ?? 'all',
      };
    } else {
      const matchedBy =
        matchedItem?.applicability.matchedBy ??
        (normRule.matchedBy !== 'always' ? normRule.matchedBy : 'always');
      const reason =
        matchedItem?.applicability.reason ??
        (normRule.matchedBy !== 'always'
          ? normRule.reason
          : 'Aplicabilidad general');
      normApplicability = {
        applies: true,
        reason:
          appliedCount === items.length
            ? reason
            : `Aplica parcialmente (${appliedCount}/${items.length} requisitos)`,
        source:
          matchedBy === 'always'
            ? 'always'
            : matchedBy === 'base'
              ? 'base'
              : matchedBy === 'override'
                ? 'override'
                : 'rule',
        matchedBy,
      };
    }

    const primary = items[0]!;
    const baseTags = norm.tags;
    const grouped: LegalCatalogNorm =
      items.length === 1
        ? {
            ...primary,
            requirementCount: 1,
            applicability: normApplicability,
          }
        : {
            ...primary,
            article: `${primary.article} · ${items.length} requisitos`,
            base: norm.base,
            tags: baseTags,
            requirementCount: items.length,
            requirements: items.map((item) => ({
              article: item.article,
              requirement: item.requirement,
            })),
            applicability: normApplicability,
          };
    norms.push(grouped);
  }

  const alerts: LegalEngineAlert[] = input.alerts
    .filter((alert) => alert.is_active)
    .sort(
      (a, b) =>
        b.published_date.localeCompare(a.published_date) ||
        a.alert_key.localeCompare(b.alert_key),
    )
    .map((alert) => ({
      id: alert.alert_key,
      date: alert.published_date,
      severity: alert.severity,
      title: alert.title,
      summary: alert.summary,
      norm: alert.norm_name,
      sourceUrl: alert.source_url,
      ...(alert.action ? { action: alert.action } : {}),
    }));

  const reviewedDates = activeNorms
    .map((norm) => norm.reviewed_at)
    .filter((value): value is string => Boolean(value))
    .sort();
  const reviewedAt =
    reviewedDates[reviewedDates.length - 1] ?? '2026-12-21';
  const applicableCatalog = catalog.filter(
    (item) => item.applicability.applies,
  );
  const summary = {
    norms: norms.length,
    requirements: catalog.length,
    applicable: applicableCatalog.length,
    notApplicable: catalog.length - applicableCatalog.length,
    overrides: input.overrides.length,
    alerts: alerts.length,
    groups: new Set(catalog.map((item) => normalized(item.norm))).size,
  };
  return {
    reviewedAt,
    profile: {
      worker_count: input.context.workers,
      risk_level: input.context.riskLevel,
      sector_packages: input.context.packages,
      features: input.context.features,
    },
    summary,
    catalog,
    norms,
    alerts,
  };
}

export type LegalEngineResolution = ReturnType<typeof resolveLegalEngine>;
