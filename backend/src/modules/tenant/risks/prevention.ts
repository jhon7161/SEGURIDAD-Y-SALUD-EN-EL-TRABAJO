import { z } from 'zod';
import type { Pool } from 'pg';
import type { RiskActor } from './service.js';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { DEFAULT_ENABLED_FACTORS, HYGIENE_CATALOG } from '../hygiene/limits.js';
const ids = z.array(z.string().uuid()).max(60);
const programs = [
  { id: 'visual', name: 'Visual' },
  { id: 'cardiovascular', name: 'Cardiovascular' },
  { id: 'osteomuscular', name: 'Osteomuscular' },
  { id: 'psicosocial', name: 'Psicosocial' },
  { id: 'auditivo', name: 'Conservación auditiva' },
  { id: 'respiratorio', name: 'Respiratorio' },
  { id: 'biologico', name: 'Riesgo biológico' },
  { id: 'quimico', name: 'Agentes químicos' },
  { id: 'dermatologico', name: 'Dermatológico' },
  { id: 'radiaciones', name: 'Radiaciones ionizantes' },
];
export const guideParams = z.object({
  year: z.coerce.number().int().min(2020).max(2100),
});
export const guideInput = z
  .object({
    item: z.string().uuid(),
    revision: z.number().int().nonnegative(),
    data: z
      .object({
        enabled: z.boolean(),
        epp: ids,
        medical: ids,
        training: z.string().trim().max(260),
        inspection: z.array(z.string().trim().min(3).max(240)).max(20),
        measurement: z.array(z.string().max(50)).max(15),
        programs: z
          .array(z.string().refine((id) => programs.some((p) => p.id === id)))
          .max(programs.length),
        notes: z.string().trim().max(600),
      })
      .strict()
      .refine(
        (d) =>
          !d.enabled ||
          Boolean(
            d.training ||
            d.inspection.length ||
            d.epp.length ||
            d.medical.length ||
            d.measurement.length ||
            d.programs.length,
          ),
      )
      .refine((d) =>
        [d.epp, d.medical, d.inspection, d.measurement, d.programs].every(
          (list) => new Set(list).size === list.length,
        ),
      ),
  })
  .strict();
export async function preventionGuides(
  pool: Pool,
  actor: RiskActor,
  year: number,
  input?: z.infer<typeof guideInput>,
) {
  try {
    return await withTransaction(pool, async (c) => {
      const { tenantId, userId, requestId } = actor;
      await setTenantContext(c, tenantId, userId, requestId);
      const args = [tenantId, year];
      const cycle = (
        await c.query(
          'SELECT status FROM sst.cycles WHERE tenant_id=$1 AND year=$2' +
            (input ? ' FOR SHARE' : ''),
          args,
        )
      ).rows[0];
      const editable = ['active', 'draft'].includes(cycle?.status);
      const epp = (
        await c.query(
          'SELECT id,name,code FROM sst.epp_catalog WHERE tenant_id=$1 AND deleted_at IS NULL ORDER BY name',
          [tenantId],
        )
      ).rows;
      const medical = (
        await c.query(
          'SELECT id,name,code FROM sst.paraclinical_catalog WHERE (tenant_id=$1 OR tenant_id IS NULL) AND is_active ORDER BY name',
          [tenantId],
        )
      ).rows;
      const settings = (
        await c.query(
          'SELECT factor_code,is_enabled FROM sst.hygiene_factor_settings WHERE tenant_id=$1',
          [tenantId],
        )
      ).rows;
      const measurement = HYGIENE_CATALOG.filter(
        (x) =>
          (settings.find((r) => r.factor_code === x.code)?.is_enabled ??
            DEFAULT_ENABLED_FACTORS.has(x.code)) &&
          x.kind === 'environmental',
      ).map((x) => ({ id: x.code, name: x.label }));
      const options = { epp, medical, measurement, programs };
      if (input) {
        if (!editable)
          throw new AppError('conflict', 'La vigencia no está abierta.', 409);
        for (const key of [
          'epp',
          'medical',
          'measurement',
          'programs',
        ] as const) {
          if (
            input.data[key].some((id) => !options[key].some((i) => i.id === id))
          )
            throw new AppError(
              'bad_request',
              'Hay referencias no disponibles para la empresa. Revisa la selección.',
              400,
            );
        }
        const saved = await c.query(
          `INSERT INTO sst.prevention_guides(tenant_id,year,item_id,revision,author_id,data)
 SELECT $1,$2,$3,$4::integer+1,$5,$6 FROM sst.sg_catalog_items i
 WHERE i.tenant_id=$1 AND i.id=$3 AND i.catalog_code='CAT-004' AND i.is_active AND i.deleted_at IS NULL
 AND (i.item_code LIKE 'PREV-%' OR i.item_code LIKE 'CUOC-%')
 AND $4::integer=COALESCE((SELECT max(revision) FROM sst.prevention_guides WHERE tenant_id=$1 AND year=$2 AND item_id=$3),0)
 ON CONFLICT DO NOTHING RETURNING revision`,
          [...args, input.item, input.revision, userId, input.data],
        );
        if (!saved.rowCount)
          throw new AppError(
            'conflict',
            'Ficha modificada o inactiva. Actualiza el tablero antes de guardar.',
            409,
          );
        return saved.rows[0];
      }
      const items = (
        await c.query(
          `SELECT i.id,i.label,i.item_code,i.metadata->>'steps' steps,i.metadata->'controls' controls,
 g.year,g.revision,g.data,g.recorded_at FROM sst.sg_catalog_items i
 LEFT JOIN LATERAL (SELECT year,revision,data,recorded_at FROM sst.prevention_guides p
 WHERE p.tenant_id=i.tenant_id AND p.item_id=i.id AND p.year<=$2 ORDER BY year DESC,revision DESC LIMIT 1) g ON true
 WHERE i.tenant_id=$1 AND i.catalog_code='CAT-004' AND i.deleted_at IS NULL AND i.is_active
 AND (i.item_code LIKE 'PREV-%' OR i.item_code LIKE 'CUOC-%') ORDER BY i.label,i.id`,
          args,
        )
      ).rows;
      const links = (
        await c.query(
          `SELECT r.id,r.area_id,r.position_id,r.task,a.name AS area,p.name AS position,v.item_id
 FROM sst.risk_assessments r JOIN LATERAL(SELECT item_id FROM sst.risk_catalog_revisions x WHERE x.tenant_id=r.tenant_id AND x.assessment_id=r.id ORDER BY revision DESC LIMIT 1)v ON true
 JOIN core.areas a ON a.id=r.area_id AND a.tenant_id=r.tenant_id AND a.deleted_at IS NULL
 JOIN core.positions p ON p.id=r.position_id AND p.tenant_id=r.tenant_id AND p.deleted_at IS NULL
 WHERE r.tenant_id=$1 AND r.deleted_at IS NULL AND r.status IN ('activo','revisado')
 AND (app.has_tenant_wide_access() OR app.is_site_accessible(a.site_id))
 AND (extract(year from r.evaluation_date)=$2::int OR EXISTS (SELECT 1 FROM sst.gtc_evaluations g WHERE g.tenant_id=r.tenant_id AND g.assessment_id=r.id AND g.year=$2)) ORDER BY a.name,p.name,r.task`,
          args,
        )
      ).rows;
      const activeYear = editable
        ? null
        : (
            await c.query(
              "SELECT year FROM sst.cycles WHERE tenant_id=$1 AND status='active' ORDER BY year DESC LIMIT 1",
              [tenantId],
            )
          ).rows[0]?.year;
      return { items, links, options, editable, activeYear };
    });
  } catch (e) {
    throw mapPostgresError(e);
  }
}
