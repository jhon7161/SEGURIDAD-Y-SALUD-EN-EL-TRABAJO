import type { Pool, PoolClient } from 'pg';
import { z } from 'zod';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import {
  LEGAL_CATEGORIES,
  LEGAL_SEVERITIES,
  LEGAL_STATUSES,
  resolveLegalEngine,
  type LegalAlertRow,
  type LegalAppliesRule,
  type LegalEngineContext,
  type LegalNormRow,
  type LegalOverrideRow,
  type LegalRequirementRow,
} from './legal-engine-core.js';
import { resolveSstYear } from './year.js';

export interface LegalEngineActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

export const legalNormKeySchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9][a-z0-9._-]{1,120}$/, 'Clave de norma inválida');
export const legalRequirementKeySchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9][a-z0-9._:-]{1,140}$/, 'Clave de requisito inválida');

const ruleConditionSchema = z
  .object({
    package: z.string().trim().min(1).max(80).optional(),
    feature: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .regex(/^[a-z0-9_]+$/)
      .optional(),
    minWorkers: z.number().int().min(0).max(2_000_000).optional(),
    maxWorkers: z.number().int().min(0).max(2_000_000).optional(),
    riskLevels: z.array(z.enum(['I', 'II', 'III', 'IV', 'V'])).max(5).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Define al menos una condición.',
  })
  .refine(
    (value) =>
      value.minWorkers === undefined ||
      value.maxWorkers === undefined ||
      value.minWorkers <= value.maxWorkers,
    { message: 'El mínimo de trabajadores no puede superar el máximo.' },
  );

export const legalAppliesRuleSchema = z
  .object({
    always: z.boolean().optional(),
    all: z.array(ruleConditionSchema).max(20).optional(),
    any: z.array(ruleConditionSchema).max(20).optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.always !== undefined ||
      (value.all?.length ?? 0) > 0 ||
      (value.any?.length ?? 0) > 0,
    { message: 'La regla requiere always, all o any.' },
  );

const urlSchema = z
  .string()
  .trim()
  .url()
  .refine((value) => /^https?:\/\//.test(value), 'Usa una URL http(s) válida.');
const isoDateSchema = z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/);

export const legalNormInputSchema = z.object({
  name: z.string().trim().min(3).max(240),
  year: z.number().int().min(1900).max(2100),
  category: z.enum(LEGAL_CATEGORIES),
  status: z.enum(LEGAL_STATUSES).optional().default('vigente'),
  base: z.boolean().optional().default(false),
  official_url: urlSchema.nullable().optional(),
  source_label: z.string().trim().min(2).max(200).optional(),
  note: z.string().trim().max(1000).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(80)).max(60).optional().default([]),
  applies_rule: legalAppliesRuleSchema.optional(),
  reviewed_at: isoDateSchema.nullable().optional(),
  sort_order: z.number().int().min(0).max(100_000).optional().default(0),
  is_active: z.boolean().optional().default(true),
});

export const legalRequirementInputSchema = z.object({
  norm_key: legalNormKeySchema,
  article: z.string().trim().min(2).max(300),
  requirement: z.string().trim().min(5).max(4000),
  applies_to: z.string().trim().max(500).nullable().optional(),
  responsible: z.string().trim().max(500).nullable().optional(),
  evidence: z.string().trim().max(2000).nullable().optional(),
  standard_codes: z
    .array(z.string().trim().regex(/^\d+\.\d+\.\d+$/))
    .max(24)
    .optional()
    .default([]),
  applies_rule: legalAppliesRuleSchema.optional(),
  sort_order: z.number().int().min(0).max(10_000).optional().default(0),
  is_active: z.boolean().optional().default(true),
});

export const legalOverrideInputSchema = z.object({
  target_type: z.enum(['norm', 'requirement']),
  target_key: z.string().trim().min(2).max(160),
  applies: z.boolean(),
  reason: z.string().trim().max(500).optional().default(''),
});

export type LegalNormInput = z.infer<typeof legalNormInputSchema>;
export type LegalRequirementInput = z.infer<typeof legalRequirementInputSchema>;
export type LegalOverrideInput = z.infer<typeof legalOverrideInputSchema>;

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

function num(value: unknown, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

async function contextForYear(
  client: PoolClient,
  tenantId: string,
  year: number,
): Promise<LegalEngineContext> {
  const [cycleResult, profileResult, featuresResult] = await Promise.all([
    client.query<{
      design: unknown;
      worker_count: number;
      risk_level: string;
      standard_set: string;
    }>(
      `SELECT design, worker_count, risk_level::text, standard_set::text
         FROM sst.cycles WHERE tenant_id = $1 AND year = $2`,
      [tenantId, year],
    ),
    client.query<{ worker_count: number; risk_level: string }>(
      `SELECT worker_count, risk_level::text
         FROM sst.tenant_profiles WHERE tenant_id = $1`,
      [tenantId],
    ),
    client.query<{ feature_code: string }>(
      `SELECT feature_code FROM core.tenant_features
        WHERE tenant_id = $1 AND enabled = true`,
      [tenantId],
    ),
  ]);
  const cycle = cycleResult.rows[0];
  const profile = profileResult.rows[0];
  const design = asRecord(cycle?.design);
  const designContext = asRecord(design.context);
  return {
    workers: Math.max(
      0,
      num(
        cycle?.worker_count ?? profile?.worker_count ?? designContext.worker_count,
        0,
      ),
    ),
    riskLevel: String(
      cycle?.risk_level ?? profile?.risk_level ?? designContext.risk_level ?? 'III',
    ),
    packages: asStringArray(design.sector_packages),
    features: featuresResult.rows.map((row) => row.feature_code),
  };
}

async function loadEffectiveNorms(
  client: PoolClient,
  tenantId: string,
): Promise<LegalNormRow[]> {
  const result = await client.query<LegalNormRow>(
    `SELECT DISTINCT ON (norm_key) id, tenant_id, norm_key, name, year,
            category, status, base, official_url, source_label, note, tags,
            applies_rule, reviewed_at::text AS reviewed_at, sort_order, is_active
       FROM (
         SELECT id, tenant_id, norm_key, name, year, category, status, base,
                official_url, source_label, note, tags, applies_rule,
                reviewed_at, sort_order, is_active, 0 AS priority, updated_at
           FROM sst.legal_norms
          WHERE tenant_id = $1 AND deleted_at IS NULL
         UNION ALL
         SELECT id, tenant_id, norm_key, name, year, category, status, base,
                official_url, source_label, note, tags, applies_rule,
                reviewed_at, sort_order, is_active, 1 AS priority, updated_at
           FROM sst.legal_norms
          WHERE tenant_id IS NULL AND deleted_at IS NULL
       ) effective
      ORDER BY norm_key, priority, updated_at DESC`,
    [tenantId],
  );
  return result.rows;
}

async function loadEffectiveRequirements(
  client: PoolClient,
  tenantId: string,
): Promise<LegalRequirementRow[]> {
  const result = await client.query<LegalRequirementRow>(
    `SELECT DISTINCT ON (requirement_key) id, tenant_id, norm_id, norm_key,
            requirement_key, article, requirement, applies_to, responsible,
            evidence, standard_codes, applies_rule, sort_order, is_active
       FROM (
         SELECT id, tenant_id, norm_id, norm_key, requirement_key, article,
                requirement, applies_to, responsible, evidence, standard_codes,
                applies_rule, sort_order, is_active, 0 AS priority, updated_at
           FROM sst.legal_requirements
          WHERE tenant_id = $1 AND deleted_at IS NULL
         UNION ALL
         SELECT id, tenant_id, norm_id, norm_key, requirement_key, article,
                requirement, applies_to, responsible, evidence, standard_codes,
                applies_rule, sort_order, is_active, 1 AS priority, updated_at
           FROM sst.legal_requirements
          WHERE tenant_id IS NULL AND deleted_at IS NULL
       ) effective
      ORDER BY requirement_key, priority, updated_at DESC`,
    [tenantId],
  );
  return result.rows;
}

async function loadEffectiveAlerts(
  client: PoolClient,
  tenantId: string,
): Promise<LegalAlertRow[]> {
  const result = await client.query<LegalAlertRow>(
    `SELECT DISTINCT ON (alert_key) id, tenant_id, alert_key, norm_key,
            norm_name, published_date::text AS published_date, severity, title,
            summary, source_url, action, is_active
       FROM (
         SELECT id, tenant_id, alert_key, norm_key, norm_name, published_date,
                severity, title, summary, source_url, action, is_active, 0 AS priority, updated_at
           FROM sst.legal_alerts
          WHERE tenant_id = $1 AND deleted_at IS NULL
         UNION ALL
         SELECT id, tenant_id, alert_key, norm_key, norm_name, published_date,
                severity, title, summary, source_url, action, is_active, 1 AS priority, updated_at
           FROM sst.legal_alerts
          WHERE tenant_id IS NULL AND deleted_at IS NULL
       ) effective
      ORDER BY alert_key, priority, updated_at DESC`,
    [tenantId],
  );
  return result.rows;
}

async function loadOverrides(
  client: PoolClient,
  tenantId: string,
): Promise<LegalOverrideRow[]> {
  const result = await client.query<LegalOverrideRow>(
    `SELECT target_type, target_key, applies, reason
       FROM sst.tenant_legal_overrides
      WHERE tenant_id = $1`,
    [tenantId],
  );
  return result.rows;
}

interface LegalSnapshotRow {
  captured_at: string;
  context: LegalEngineContext;
  norms: LegalNormRow[];
  requirements: LegalRequirementRow[];
  alerts: LegalAlertRow[];
  overrides: LegalOverrideRow[];
}

async function loadLegalSnapshot(
  client: PoolClient,
  tenantId: string,
  year: number,
): Promise<LegalSnapshotRow | null> {
  const result = await client.query<LegalSnapshotRow>(
    `SELECT s.captured_at::text AS captured_at, s.context, s.norms,
            s.requirements, s.alerts, s.overrides
       FROM sst.cycle_legal_snapshots s
       JOIN sst.cycles c ON c.id = s.cycle_id
      WHERE s.tenant_id = $1 AND s.year = $2
      ORDER BY s.captured_at DESC
      LIMIT 1`,
    [tenantId, year],
  );
  return result.rows[0] ?? null;
}

export async function captureCycleLegalSnapshot(
  client: PoolClient,
  tenantId: string,
  cycleId: string,
  year: number,
) {
  const [context, norms, requirements, alerts, overrides] = await Promise.all([
    contextForYear(client, tenantId, year),
    loadEffectiveNorms(client, tenantId),
    loadEffectiveRequirements(client, tenantId),
    loadEffectiveAlerts(client, tenantId),
    loadOverrides(client, tenantId),
  ]);
  await client.query(
    `INSERT INTO sst.cycle_legal_snapshots (
       tenant_id, cycle_id, year, context, norms, requirements, alerts, overrides
     ) VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6::jsonb, $7::jsonb, $8::jsonb)
     ON CONFLICT (cycle_id) DO NOTHING`,
    [
      tenantId,
      cycleId,
      year,
      JSON.stringify(context),
      JSON.stringify(norms),
      JSON.stringify(requirements),
      JSON.stringify(alerts),
      JSON.stringify(overrides),
    ],
  );
  return { captured: true, norms: norms.length, requirements: requirements.length, alerts: alerts.length };
}

export async function getLegalEngine(
  pool: Pool,
  actor: LegalEngineActor,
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
      const cycle = await client.query<{ status: string }>(
        `SELECT status::text AS status FROM sst.cycles
          WHERE tenant_id = $1 AND year = $2`,
        [actor.tenantId, year],
      );
      const snapshot = await loadLegalSnapshot(client, actor.tenantId, year);
      if (
        snapshot &&
        (cycle.rows[0]?.status === 'closed' ||
          cycle.rows[0]?.status === 'closing')
      ) {
        const snapshotContext =
          snapshot.context &&
          typeof snapshot.context === 'object' &&
          typeof snapshot.context.workers === 'number'
            ? snapshot.context
            : await contextForYear(client, actor.tenantId, year);
        const resolved = resolveLegalEngine({
          context: snapshotContext,
          norms: snapshot.norms ?? [],
          requirements: snapshot.requirements ?? [],
          alerts: snapshot.alerts ?? [],
          overrides: snapshot.overrides ?? [],
        });
        return {
          year,
          ...resolved,
          snapshot: { used: true, captured_at: snapshot.captured_at },
        };
      }
      const [context, norms, requirements, alerts, overrides] =
        await Promise.all([
          contextForYear(client, actor.tenantId, year),
          loadEffectiveNorms(client, actor.tenantId),
          loadEffectiveRequirements(client, actor.tenantId),
          loadEffectiveAlerts(client, actor.tenantId),
          loadOverrides(client, actor.tenantId),
        ]);
      const resolved = resolveLegalEngine({
        context,
        norms,
        requirements,
        alerts,
        overrides,
      });
      return {
        year,
        ...resolved,
        snapshot: { used: false, captured_at: null },
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function upsertLegalNorm(
  pool: Pool,
  actor: LegalEngineActor,
  normKey: string,
  input: LegalNormInput,
) {
  const key = legalNormKeySchema.parse(normKey);
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const result = await client.query<{
        id: string;
        norm_key: string;
        version: number;
      }>(
        `INSERT INTO sst.legal_norms (
           tenant_id, norm_key, name, year, category, status, base,
           official_url, source_label, note, tags, applies_rule, reviewed_at,
           sort_order, is_active, created_by, updated_by
         ) VALUES (
           $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::text[], $12::jsonb,
           $13::date, $14, $15, $16, $16
         )
         ON CONFLICT (tenant_id, norm_key)
           WHERE tenant_id IS NOT NULL AND deleted_at IS NULL
         DO UPDATE SET
           name = EXCLUDED.name,
           year = EXCLUDED.year,
           category = EXCLUDED.category,
           status = EXCLUDED.status,
           base = EXCLUDED.base,
           official_url = EXCLUDED.official_url,
           source_label = EXCLUDED.source_label,
           note = EXCLUDED.note,
           tags = EXCLUDED.tags,
           applies_rule = EXCLUDED.applies_rule,
           reviewed_at = EXCLUDED.reviewed_at,
           sort_order = EXCLUDED.sort_order,
           is_active = EXCLUDED.is_active,
           updated_by = EXCLUDED.updated_by,
           version = sst.legal_norms.version + 1,
           updated_at = now()
         RETURNING id, norm_key, version`,
        [
          actor.tenantId,
          key,
          input.name,
          input.year,
          input.category,
          input.status,
          input.base,
          input.official_url ?? null,
          input.source_label ?? 'Gestor Normativo - Función Pública',
          input.note ?? null,
          input.tags,
          JSON.stringify(input.applies_rule ?? { always: true }),
          input.reviewed_at ?? null,
          input.sort_order,
          input.is_active,
          actor.userId,
        ],
      );
      const saved = result.rows[0]!;
      await client.query(
        `INSERT INTO sst.legal_norm_versions (
           tenant_id, norm_id, norm_key, version, snapshot, created_by
         )
         SELECT n.tenant_id, n.id, n.norm_key, n.version,
                jsonb_build_object(
                  'id', n.id, 'tenant_id', n.tenant_id, 'norm_key', n.norm_key,
                  'name', n.name, 'year', n.year, 'category', n.category,
                  'status', n.status, 'base', n.base,
                  'official_url', n.official_url,
                  'source_label', n.source_label, 'note', n.note,
                  'tags', n.tags, 'applies_rule', n.applies_rule,
                  'reviewed_at', n.reviewed_at, 'sort_order', n.sort_order,
                  'is_active', n.is_active
                ),
                $2
           FROM sst.legal_norms n
          WHERE n.id = $1
         ON CONFLICT (norm_id, version) DO NOTHING`,
        [saved.id, actor.userId],
      );
      return { norm_key: saved.norm_key, id: saved.id, version: saved.version };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function upsertLegalRequirement(
  pool: Pool,
  actor: LegalEngineActor,
  requirementKey: string,
  input: LegalRequirementInput,
) {
  const key = legalRequirementKeySchema.parse(requirementKey);
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const norm = await client.query<{ id: string }>(
        `SELECT id FROM sst.legal_norms
          WHERE norm_key = $1 AND deleted_at IS NULL AND is_active
            AND (tenant_id = $2 OR tenant_id IS NULL)
          ORDER BY (tenant_id IS NOT NULL) DESC
          LIMIT 1`,
        [input.norm_key, actor.tenantId],
      );
      if (!norm.rows[0]) {
        throw new AppError(
          'bad_request',
          'La norma no existe en el catálogo efectivo.',
          400,
        );
      }
      const result = await client.query<{
        id: string;
        requirement_key: string;
        version: number;
      }>(
        `INSERT INTO sst.legal_requirements (
           tenant_id, norm_id, norm_key, requirement_key, article, requirement,
           applies_to, responsible, evidence, standard_codes, applies_rule,
           sort_order, is_active, created_by, updated_by
         ) VALUES (
           $1, $2, $3, $4, $5, $6, $7, $8, $9, $10::text[], $11::jsonb,
           $12, $13, $14, $14
         )
         ON CONFLICT (tenant_id, requirement_key)
           WHERE tenant_id IS NOT NULL AND deleted_at IS NULL
         DO UPDATE SET
           norm_id = EXCLUDED.norm_id,
           norm_key = EXCLUDED.norm_key,
           article = EXCLUDED.article,
           requirement = EXCLUDED.requirement,
           applies_to = EXCLUDED.applies_to,
           responsible = EXCLUDED.responsible,
           evidence = EXCLUDED.evidence,
           standard_codes = EXCLUDED.standard_codes,
           applies_rule = EXCLUDED.applies_rule,
           sort_order = EXCLUDED.sort_order,
           is_active = EXCLUDED.is_active,
           updated_by = EXCLUDED.updated_by,
           version = sst.legal_requirements.version + 1,
           updated_at = now()
         RETURNING id, requirement_key, version`,
        [
          actor.tenantId,
          norm.rows[0].id,
          input.norm_key,
          key,
          input.article,
          input.requirement,
          input.applies_to ?? null,
          input.responsible ?? null,
          input.evidence ?? null,
          input.standard_codes,
          JSON.stringify(input.applies_rule ?? { always: true }),
          input.sort_order,
          input.is_active,
          actor.userId,
        ],
      );
      const savedRequirement = result.rows[0]!;
      await client.query(
        `INSERT INTO sst.legal_requirement_versions (
           tenant_id, requirement_id, norm_id, requirement_key, version,
           snapshot, created_by
         )
         SELECT r.tenant_id, r.id, r.norm_id, r.requirement_key, r.version,
                jsonb_build_object(
                  'id', r.id, 'tenant_id', r.tenant_id, 'norm_id', r.norm_id,
                  'norm_key', r.norm_key, 'requirement_key', r.requirement_key,
                  'article', r.article, 'requirement', r.requirement,
                  'applies_to', r.applies_to, 'responsible', r.responsible,
                  'evidence', r.evidence, 'standard_codes', r.standard_codes,
                  'applies_rule', r.applies_rule, 'sort_order', r.sort_order,
                  'is_active', r.is_active
                ),
                $2
           FROM sst.legal_requirements r
          WHERE r.id = $1
         ON CONFLICT (requirement_id, version) DO NOTHING`,
        [savedRequirement.id, actor.userId],
      );
      return {
        requirement_key: savedRequirement.requirement_key,
        id: savedRequirement.id,
        version: savedRequirement.version,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function setLegalOverride(
  pool: Pool,
  actor: LegalEngineActor,
  input: LegalOverrideInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const exists =
        input.target_type === 'norm'
          ? await client.query(
              `SELECT 1 FROM sst.legal_norms
                WHERE norm_key = $1 AND deleted_at IS NULL
                  AND (tenant_id = $2 OR tenant_id IS NULL) LIMIT 1`,
              [input.target_key, actor.tenantId],
            )
          : await client.query(
              `SELECT 1 FROM sst.legal_requirements
                WHERE requirement_key = $1 AND deleted_at IS NULL
                  AND (tenant_id = $2 OR tenant_id IS NULL) LIMIT 1`,
              [input.target_key, actor.tenantId],
            );
      if (!exists.rows[0]) {
        throw new AppError(
          'not_found',
          'Norma o requisito no encontrado en el catálogo.',
          404,
        );
      }
      const savedOverride = await client.query<{ version: number }>(
        `INSERT INTO sst.tenant_legal_overrides (
           tenant_id, target_type, target_key, applies, reason, updated_by,
           updated_at
         ) VALUES ($1, $2, $3, $4, $5, $6, now())
         ON CONFLICT (tenant_id, target_type, target_key)
         DO UPDATE SET
           applies = EXCLUDED.applies,
           reason = EXCLUDED.reason,
           updated_by = EXCLUDED.updated_by,
           version = sst.tenant_legal_overrides.version + 1,
           updated_at = now()
         RETURNING version`,
        [
          actor.tenantId,
          input.target_type,
          input.target_key,
          input.applies,
          input.reason,
          actor.userId,
        ],
      );
      const version = savedOverride.rows[0]?.version ?? 1;
      await client.query(
        `INSERT INTO sst.tenant_legal_override_history (
           tenant_id, target_type, target_key, applies, reason, action,
           version, changed_by
         ) VALUES ($1, $2, $3, $4, $5, 'set', $6, $7)`,
        [
          actor.tenantId,
          input.target_type,
          input.target_key,
          input.applies,
          input.reason,
          version,
          actor.userId,
        ],
      );
      return {
        target_type: input.target_type,
        target_key: input.target_key,
        applies: input.applies,
        version,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function deleteLegalOverride(
  pool: Pool,
  actor: LegalEngineActor,
  targetType: 'norm' | 'requirement',
  targetKey: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const removed = await client.query<{
        applies: boolean;
        reason: string;
        version: number;
      }>(
        `DELETE FROM sst.tenant_legal_overrides
          WHERE tenant_id = $1 AND target_type = $2 AND target_key = $3
          RETURNING applies, reason, version`,
        [actor.tenantId, targetType, targetKey],
      );
      if (removed.rows[0]) {
        const previous = removed.rows[0];
        await client.query(
          `INSERT INTO sst.tenant_legal_override_history (
             tenant_id, target_type, target_key, applies, reason, action,
             version, changed_by
           ) VALUES ($1, $2, $3, $4, $5, 'removed', $6, $7)`,
          [
            actor.tenantId,
            targetType,
            targetKey,
            previous.applies,
            previous.reason,
            previous.version,
            actor.userId,
          ],
        );
      }
      return { ok: true };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getLegalNormVersions(
  pool: Pool,
  actor: LegalEngineActor,
  normKey: string,
) {
  const key = legalNormKeySchema.parse(normKey);
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const result = await client.query<{
        id: string;
        tenant_id: string | null;
        norm_key: string;
        version: number;
        snapshot: Record<string, unknown>;
        created_at: string;
      }>(
        `SELECT id, tenant_id, norm_key, version, snapshot,
                created_at::text AS created_at
           FROM sst.legal_norm_versions
          WHERE norm_key = $1
            AND (tenant_id = $2 OR tenant_id IS NULL)
          ORDER BY version DESC, created_at DESC`,
        [key, actor.tenantId],
      );
      return { norm_key: key, items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getLegalRequirementVersions(
  pool: Pool,
  actor: LegalEngineActor,
  requirementKey: string,
) {
  const key = legalRequirementKeySchema.parse(requirementKey);
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const result = await client.query<{
        id: string;
        tenant_id: string | null;
        requirement_key: string;
        version: number;
        snapshot: Record<string, unknown>;
        created_at: string;
      }>(
        `SELECT id, tenant_id, requirement_key, version, snapshot,
                created_at::text AS created_at
           FROM sst.legal_requirement_versions
          WHERE requirement_key = $1
            AND (tenant_id = $2 OR tenant_id IS NULL)
          ORDER BY version DESC, created_at DESC`,
        [key, actor.tenantId],
      );
      return { requirement_key: key, items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getLegalOverrideHistory(
  pool: Pool,
  actor: LegalEngineActor,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const result = await client.query(
        `SELECT id, target_type, target_key, applies, reason, action,
                version, changed_by, changed_at::text AS changed_at
           FROM sst.tenant_legal_override_history
          WHERE tenant_id = $1
          ORDER BY changed_at DESC
          LIMIT 200`,
        [actor.tenantId],
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export { LEGAL_SEVERITIES };
export type { LegalAppliesRule };
