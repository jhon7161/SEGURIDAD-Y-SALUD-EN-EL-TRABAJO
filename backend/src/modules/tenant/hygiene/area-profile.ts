import type { Pool } from 'pg';
import { z } from 'zod';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import type { HygieneActor } from './service.js';
const uuid = z.string().uuid();
const text = z.string().trim().min(2).max(250);
export const profileParams = z.object({
  areaId: uuid,
  year: z.coerce.number().int().min(2020).max(2100),
});
export const profileInput = z
  .object({
    revision: z.number().int().nonnegative(),
    tasks: z
      .array(
        z.object({
          id: uuid,
          process: text,
          activity: text,
          task: text,
          routine: z.boolean(),
          positions: z
            .array(uuid)
            .min(1)
            .max(100)
            .refine((ids) => new Set(ids).size === ids.length),
        }),
      )
      .max(500),
    resources: z.string().trim().max(3000),
    threats: z
      .array(
        z.object({
          code: z.string().trim().min(1).max(120),
          title: text,
          steps: z.string().trim().min(2).max(2000),
        }),
      )
      .max(100),
  })
  .refine(
    (d) =>
      new Set(d.tasks.map((t) => t.id)).size === d.tasks.length &&
      new Set(d.threats.map((t) => t.code)).size === d.threats.length,
  );
export async function areaProfile(
  pool: Pool,
  a: HygieneActor & { tenantWide?: boolean; siteIds?: string[] },
  { areaId, year }: z.infer<typeof profileParams>,
  input?: z.infer<typeof profileInput>,
) {
  try {
    return await withTransaction(pool, async (c) => {
      await setTenantContext(c, a.tenantId, a.userId, a.requestId);
      const args = [a.tenantId, areaId, year];
      const area = await c.query(
        'SELECT name,site_id FROM core.areas WHERE tenant_id=$1 AND id=$2 AND deleted_at IS NULL',
        args.slice(0, 2),
      );
      if (
        !area.rowCount ||
        (!a.tenantWide &&
          a.siteIds?.length &&
          !a.siteIds.includes(area.rows[0].site_id))
      )
        throw new AppError('not_found', 'Área no encontrada', 404);
      const cycle = await c.query(
        'SELECT status FROM sst.cycles WHERE tenant_id=$1 AND year=$2' +
          (input ? ' FOR SHARE' : ''),
        [a.tenantId, year],
      );
      const editable = ['active', 'draft'].includes(cycle.rows[0]?.status);
      if (input) {
        if (!editable)
          throw new AppError('conflict', 'La vigencia no está abierta.', 409);
        const ids = [...new Set(input.tasks.flatMap((t) => t.positions))];
        const positions = await c.query(
          'SELECT id,name FROM core.positions WHERE tenant_id=$1 AND id=ANY($2::uuid[]) AND deleted_at IS NULL',
          [a.tenantId, ids],
        );
        if (positions.rowCount !== ids.length)
          throw new AppError('bad_request', 'Revisa los cargos del área.', 400);
        const { revision, ...profile } = input;
        const general = await c.query(
          'SELECT work_schedule,worker_count,process_description,is_radiation_area,last_inspection_at,hazards FROM sst.area_characterizations WHERE tenant_id=$1 AND area_id=$2 AND deleted_at IS NULL',
          args.slice(0, 2),
        );
        const data = {
          ...profile,
          area: area.rows[0],
          general: general.rows[0] ?? null,
          positions: positions.rows,
        };
        const saved = await c.query(
          `INSERT INTO sst.area_profiles(tenant_id,area_id,year,revision,author_id,data)
 SELECT $1,$2,$3,$4::integer+1,$5,$6 WHERE $4::integer=COALESCE((SELECT max(revision) FROM sst.area_profiles WHERE tenant_id=$1 AND area_id=$2 AND year=$3),0)
 ON CONFLICT (tenant_id,area_id,year,revision) DO NOTHING RETURNING id`,
          [...args, revision, a.userId, data],
        );
        if (!saved.rowCount)
          throw new AppError(
            'conflict',
            'Otra persona actualizó esta ficha. Vuelve a abrirla antes de guardar.',
            409,
          );
      }
      const history = await c.query(
        'SELECT id,year,revision,recorded_at,data FROM sst.area_profiles WHERE tenant_id=$1 AND area_id=$2 AND year=$3 ORDER BY revision DESC',
        args,
      );
      const previous = history.rowCount
        ? null
        : (
            await c.query(
              'SELECT year,data FROM sst.area_profiles WHERE tenant_id=$1 AND area_id=$2 AND year<$3 ORDER BY year DESC,revision DESC LIMIT 1',
              args,
            )
          ).rows[0];
      const activeYear = editable
        ? null
        : ((
            await c.query(
              "SELECT year FROM sst.cycles WHERE tenant_id=$1 AND status='active' ORDER BY year DESC LIMIT 1",
              [a.tenantId],
            )
          ).rows[0]?.year ?? null);
      return {
        editable,
        cycleStatus: cycle.rows[0]?.status ?? null,
        activeYear,
        history: history.rows,
        previous,
      };
    });
  } catch (e) {
    throw mapPostgresError(e);
  }
}
