import { randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import { z } from 'zod';
import { withTransaction, setTenantContext } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { codePattern, linkedCodes } from './standard-trace.js';
import { riskFactorSchema } from '../risks/schemas.js';
import { syncAnnualReviewToPlan } from './plan-sync.js';

type Actor = { tenantId: string; userId: string; requestId: string };
const text = z.string().trim().min(2).max(500);
const vulnerability = z.enum(['Baja', 'Media', 'Alta']);
const scale = z.number().int().min(1).max(5);
const common = {
  title: text,
  responsible: text,
  action: text,
  due: z.iso.date(),
  evidence: z.string().trim().max(500).default(''),
  verified: z.boolean(),
  reason: text,
};
export const reviewSchema = z
  .object({
    year: z.number().int().min(2020).max(2100),
    id: z.uuid().optional(),
    revision: z.number().int().nonnegative(),
    data: z.discriminatedUnion('kind', [
      z.object({
        ...common,
        kind: z.literal('legal'),
        source: z.url().refine((s) => s.startsWith('https://')),
        article: text,
        starts: z.iso.date(),
        ends: z.union([z.iso.date(), z.literal('')]),
        standard: z
          .string()
          .trim()
          .max(1200)
          .refine(
            (s) => !s || s.split(/[,;\s]+/).every((c) => codePattern.test(c)),
            'Selecciona códigos de estándar válidos.',
          )
          .transform((s) => linkedCodes(s).join(', ')),
        scope: z.enum(['pending', 'applies', 'excluded']),
        change: z.enum(['new', 'amended', 'repealed']),
        impact: text,
      }),
      z.object({
        ...common,
        kind: z.literal('threat'),
        drillId: z.union([z.uuid(), z.literal('')]).optional(),
        site: z.uuid(),
        origin: z.enum(['natural', 'technical', 'social', 'health', 'other']),
        peopleLevel: vulnerability.optional(),
        resourcesLevel: vulnerability.optional(),
        processesLevel: vulnerability.optional(),
        peopleMeasure: text.optional(),
        resourcesMeasure: text.optional(),
        processesMeasure: text.optional(),
        people: text,
        resources: text,
        processes: text,
        response: text,
        probability: scale,
        consequence: scale,
      }),
      z.object({
        ...common,
        kind: z.literal('residual'),
        assessment: z.uuid(),
        control: z.uuid(),
        probability: scale,
        consequence: scale,
      }),
    ]),
  })
  .superRefine(({ id, revision, year, data: d }, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: 'custom', message });
    if (Boolean(id) !== revision > 0)
      fail('Identificador y revisión incompatibles.');
    if (d.verified && !d.evidence) fail('Se requiere soporte para verificar.');
    if (d.kind === 'threat') {
      const fields = [d.peopleLevel, d.resourcesLevel, d.processesLevel,
        d.peopleMeasure, d.resourcesMeasure, d.processesMeasure];
      if (fields.some(Boolean) && !fields.every(Boolean))
        fail('Completa los niveles y las medidas de las tres dimensiones.');
    }
    if (d.kind === 'legal') {
      if (d.change === 'repealed' && !d.ends)
        fail('Indica el último día vigente de la obligación derogada.');
      if (d.ends && d.ends < d.starts) fail('El fin es anterior al inicio.');
      if (d.starts > year + '-12-31' || (d.ends && d.ends < year + '-01-01'))
        fail('La norma no coincide con la vigencia seleccionada.');
      if (d.verified && d.scope === 'pending')
        fail('Decide la aplicabilidad antes de verificar.');
    }
  });
export const hazardSchema = z.object({
  name: text.max(150),
  factor: riskFactorSchema,
  description: text,
});

async function run<T>(
  pool: Pool,
  a: Actor,
  fn: (client: PoolClient) => Promise<T>,
) {
  try {
    return await withTransaction(pool, async (c) => {
      await setTenantContext(c, a.tenantId, a.userId, a.requestId);
      return fn(c);
    });
  } catch (e) {
    if ((e as { code?: string }).code === '23505')
      throw new AppError(
        'conflict',
        'Registro duplicado o versión anterior. Actualiza la vista.',
        409,
      );
    throw mapPostgresError(e);
  }
}
export function createHazard(
  pool: Pool,
  a: Actor,
  input: z.infer<typeof hazardSchema>,
) {
  return run(pool, a, async (c) => {
    const id = randomUUID();
    await c.query(
      `INSERT INTO sst.hazard_catalog(id,owner_tenant_id,code,name,factor,description)
      VALUES($1,$2,$3,$4,$5,$6)`,
      [
        id,
        a.tenantId,
        'LOCAL-' + id,
        input.name,
        input.factor,
        input.description,
      ],
    );
    return { id };
  });
}
export const historySchema = z.object({ entry: z.uuid().optional() });
async function reviewStandards(c: PoolClient, standardSet: string) {
  return (
    await c.query<{ code: string; title: string }>(
      `SELECT code, title FROM sst.standards_catalog
      WHERE deleted_at IS NULL AND CASE $1::text
        WHEN 'small_7' THEN std_set_small
        WHEN 'medium_21' THEN std_set_medium
        ELSE std_set_large END
      ORDER BY sort_order`,
      [standardSet],
    )
  ).rows;
}
export function readReviews(
  pool: Pool,
  a: Actor,
  year: number,
  entry?: string,
) {
  return run(pool, a, async (c) => {
    const args = [a.tenantId, year];
    const cycle = (
      await c.query(
        `SELECT status,worker_count,risk_level,standard_set,
           design->'sector_packages' AS sector_packages,
           (SELECT jsonb_object_agg(item->>'id', jsonb_build_object(
              'activity', item->>'activity', 'responsible', item->>'responsible',
              'progress', item->'progress', 'status', item->>'status',
              'cancel_reason', item->>'cancel_reason',
              'cancel_source', item->>'cancel_source',
              'cancelled_at', item->>'cancelled_at',
              'source', item->>'source',
              'execution_review', CASE WHEN item->>'status'='executed'
                THEN item->'execution_review' END))
            FROM jsonb_array_elements(CASE WHEN jsonb_typeof(design->'plan')='array'
              THEN design->'plan' ELSE '[]'::jsonb END) AS p(item)
            WHERE item->>'id' LIKE 'legal-%') AS legal_plan,
           (closed_at AT TIME ZONE 'America/Bogota')::date::text AS closed_on
         FROM sst.cycles WHERE tenant_id=$1 AND year=$2`,
        args,
      )
    ).rows[0];
    const columns =
      'entry_id AS id,revision,recorded_at,author_id,payload AS data';
    const history = entry
      ? (
          await c.query(
            `SELECT ${columns} FROM sst.annual_reviews WHERE tenant_id=$1 AND year=$2 AND entry_id=$3 ORDER BY revision DESC`,
            [...args, entry],
          )
        ).rows
      : (
          await c.query(
            `SELECT * FROM (SELECT DISTINCT ON (entry_id) ${columns}
          FROM sst.annual_reviews WHERE tenant_id=$1 AND year=$2 ORDER BY entry_id,revision DESC) latest
          ORDER BY recorded_at DESC`,
            args,
          )
        ).rows;
    const standards =
      entry || !cycle ? [] : await reviewStandards(c, cycle.standard_set);
    return { cycle: cycle ?? null, history, standards };
  });
}
export function writeReview(
  pool: Pool,
  a: Actor,
  input: z.infer<typeof reviewSchema>,
) {
  return run(pool, a, async (c) => {
    const { year, revision, data: d } = input;
    const id = input.id ?? randomUUID();
    const args = [a.tenantId, year, id];
    const cycle = (
      await c.query(
        'SELECT status, standard_set FROM sst.cycles WHERE tenant_id=$1 AND year=$2 FOR UPDATE',
        [a.tenantId, year],
      )
    ).rows[0];
    if (!cycle || !['active', 'draft'].includes(cycle.status))
      throw new AppError(
        'conflict',
        'Guarda el diseño de una vigencia abierta.',
        409,
      );
    const last = (
      await c.query(
        `SELECT revision,kind,payload FROM sst.annual_reviews
      WHERE tenant_id=$1 AND year=$2 AND entry_id=$3 ORDER BY revision DESC LIMIT 1`,
        args,
      )
    ).rows[0];
    if ((last?.revision ?? 0) !== revision || (last && last.kind !== d.kind))
      throw new AppError(
        'conflict',
        'La información cambió. Actualiza antes de guardar.',
        409,
      );
    if (d.kind === 'legal' && d.standard) {
      const allowed = new Set(
        (await reviewStandards(c, cycle.standard_set)).map((s) => s.code),
      );
      if (linkedCodes(d.standard).some((code) => !allowed.has(code)))
        throw new AppError(
          'bad_request',
          'Selecciona estándares del perfil de esta vigencia.',
          400,
        );
    }
    let facts: Record<string, unknown> = {};
    if (d.kind === 'threat') {
      const site = (
        await c.query(
          'SELECT name FROM core.sites WHERE tenant_id=$1 AND id=$2 AND deleted_at IS NULL',
          [a.tenantId, d.site],
        )
      ).rows[0];
      if (!site) throw new AppError('bad_request', 'Sede inválida.', 400);
      if (d.drillId) {
        const linked = await c.query(
          `SELECT id FROM sst.emergency_drills
           WHERE tenant_id=$1 AND site_id=$2 AND id=$3 AND deleted_at IS NULL
             AND drill_type='simulacro' AND status='executed'
             AND extract(year FROM executed_at AT TIME ZONE 'America/Bogota')=$4
           FOR SHARE`,
          [a.tenantId, d.site, d.drillId, year],
        );
        if (!linked.rows.length)
          throw new AppError('bad_request', 'Selecciona un simulacro ejecutado de la misma sede y vigencia.', 400);
      }
      facts = { siteName: site.name, score: d.probability * d.consequence };
    }
    if (d.kind === 'residual') {
      const risk = (
        await c.query(
          `SELECT r.risk_score,r.task,r.evaluation_date::text,h.name,c.description,c.status,
          (c.verified_at AT TIME ZONE 'America/Bogota')::date::text AS verified_on
        FROM sst.risk_assessments r JOIN sst.risk_controls c ON c.risk_assessment_id=r.id
        JOIN sst.hazard_catalog h ON h.id=r.hazard_id
        WHERE r.tenant_id=$1 AND r.id=$2 AND c.id=$3 AND c.tenant_id=r.tenant_id AND r.deleted_at IS NULL
        AND r.evaluation_date < make_date($4::int+1,1,1)
        AND c.created_at < (make_date($4::int+1,1,1)::timestamp AT TIME ZONE 'America/Bogota')
        FOR SHARE OF r,c`,
          [a.tenantId, d.assessment, d.control, year],
        )
      ).rows[0];
      if (!risk)
        throw new AppError(
          'bad_request',
          'Valoración o control inválido para este año.',
          400,
        );
      if (
        d.verified &&
        (!['verificado', 'cerrado'].includes(risk.status) ||
          !risk.verified_on ||
          risk.verified_on > year + '-12-31')
      )
        throw new AppError(
          'conflict',
          'Verifica el control en la matriz antes de confirmar el riesgo residual.',
          409,
        );
      const score = d.probability * d.consequence;
      const level = (
        await c.query(
          'SELECT level FROM sst.risk_matrix_levels WHERE tenant_id=$1 AND $2 BETWEEN min_score AND max_score',
          [a.tenantId, score],
        )
      ).rows[0];
      facts = {
        baseline: risk.risk_score,
        score,
        level: level?.level ?? null,
        controlName: risk.description,
        hazard: risk.name,
        task: risk.task,
      };
    }
    const payload = { ...d, ...facts, fromYear: last?.payload?.fromYear };
    await c.query(
      `INSERT INTO sst.annual_reviews(tenant_id,year,entry_id,revision,kind,payload,author_id)
      VALUES($1,$2,$3,$4,$5,$6::jsonb,$7)`,
      [...args, revision + 1, d.kind, JSON.stringify(payload), a.userId],
    );
    await syncAnnualReviewToPlan(
      c,
      a.tenantId,
      year,
      id,
      d.kind,
      payload as Record<string, unknown>,
      a.userId,
    );
    return { id, revision: revision + 1 };
  });
}
