import { createHash } from 'node:crypto';
import { z } from 'zod';
import type { Pool } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { AppError } from '../../../lib/errors.js';
import type { RiskActor } from './service.js';

export const exposureParams = z.object({
  employeeId: z.string().uuid(),
  year: z.coerce.number().int().min(2020).max(2100),
});
const common = z.object({
  assessment: z.string().uuid(),
  revision: z.number().int().nonnegative(),
  version: z.string().length(64),
  rationale: z.string().trim().min(5).max(600),
});
export const exposureInput = z.discriminatedUnion('decision', [
  common
    .extend({
      decision: z.literal('confirmed'),
      frequency: z.enum(['continua', 'frecuente', 'ocasional', 'esporadica']),
      minutes: z.number().int().min(1).max(1440),
    })
    .strict(),
  common.extend({ decision: z.literal('excluded') }).strict(),
]);
type Source = {
  id: string;
  task_id: string | null;
  task: string;
  process: string;
  activity: string | null;
  routine: boolean | null;
};
type Review = {
  assessment_id: string;
  revision: number;
  source: Source;
  decision: string;
};
type Task = {
  id: string;
  task: string;
  activity: string;
  routine: boolean;
  process: string;
  positions: string[];
};
export function versionOf(source: Source) {
  return createHash('sha256')
    .update(
      JSON.stringify(
        Object.entries(source).sort(([a], [b]) => a.localeCompare(b)),
      ),
    )
    .digest('hex');
}
export function taskMatches(row: Source, tasks: Task[]) {
  if (!row.task_id) return true;
  return tasks.some(
    (t) =>
      t.id === row.task_id &&
      t.process === row.process &&
      t.task === row.task &&
      t.activity === row.activity &&
      t.routine === row.routine,
  );
}
export async function exposureProfile(
  pool: Pool,
  actor: RiskActor,
  { employeeId, year }: z.infer<typeof exposureParams>,
  input?: z.infer<typeof exposureInput>,
) {
  try {
    return await withTransaction(pool, async (c) => {
      await setTenantContext(c, actor.tenantId, actor.userId, actor.requestId);
      const args = [actor.tenantId, employeeId, year];
      const employee = (
        await c.query(
          `SELECT e.site_id,e.area_id,e.position_id,e.employment_status,s.name site,a.name area,p.name position,
 (e.hire_date IS NULL OR e.hire_date<make_date($3+1,1,1)) eligible
 FROM hr.employees e
 JOIN core.sites s ON s.id=e.site_id AND s.tenant_id=e.tenant_id AND s.deleted_at IS NULL
 LEFT JOIN core.areas a ON a.id=e.area_id AND a.tenant_id=e.tenant_id AND a.site_id=e.site_id AND a.deleted_at IS NULL
 LEFT JOIN core.positions p ON p.id=e.position_id AND p.tenant_id=e.tenant_id AND p.deleted_at IS NULL
 WHERE e.tenant_id=$1 AND e.id=$2 AND e.deleted_at IS NULL AND app.has_permission('employee.read')
 AND app.has_permission('sst.read') AND (app.has_tenant_wide_access() OR app.is_site_accessible(e.site_id))`,
          args,
        )
      ).rows[0];
      if (!employee)
        throw new AppError(
          'not_found',
          'Colaborador no disponible en tu ámbito de acceso.',
          404,
        );
      const cycle = (
        await c.query(
          'SELECT status FROM sst.cycles WHERE tenant_id=$1 AND year=$2' +
            (input ? ' FOR SHARE' : ''),
          [actor.tenantId, year],
        )
      ).rows[0];
      const open = ['active', 'draft'].includes(cycle?.status);
      const activeYear = open
        ? null
        : (
            await c.query(
              "SELECT year FROM sst.cycles WHERE tenant_id=$1 AND status='active' ORDER BY year DESC LIMIT 1",
              [actor.tenantId],
            )
          ).rows[0]?.year;
      const editable = Boolean(
        open &&
        employee.area &&
        employee.position &&
        employee.eligible &&
        employee.employment_status === 'active',
      );
      const history = (
        await c.query<Review>(
          `SELECT assessment_id,revision,recorded_at,decision,rationale,frequency,minutes,source
 FROM sst.employee_exposure_reviews WHERE tenant_id=$1 AND employee_id=$2 AND year=$3 ORDER BY recorded_at DESC,revision DESC`,
          args,
        )
      ).rows;
      const profile = editable
        ? (
            await c.query(
              `SELECT data->'tasks' tasks FROM sst.area_profiles WHERE tenant_id=$1 AND area_id=$2 AND year=$3 ORDER BY revision DESC LIMIT 1`,
              [actor.tenantId, employee.area_id, year],
            )
          ).rows[0]
        : null;
      const tasks: Task[] = (profile?.tasks ?? []).filter((t: Task) =>
        t.positions.includes(employee.position_id),
      );
      const sources = editable
        ? (
            await c.query<Source>(
              `SELECT r.id,r.site_id,r.area_id,r.position_id,r.hazard_id,r.area_task_id task_id,
 h.name hazard,h.factor,r.process,r.task,r.exposure_route,r.existing_controls,
 t.item->>'activity' activity,(t.item->>'routine')::boolean routine,
 g.revision gtc_revision,g.data->>'level' level,g.data->>'nr' nr,
 coalesce((SELECT jsonb_agg(jsonb_build_object('type',k.control_type,'description',k.description,'status',k.status) ORDER BY k.hierarchy_order,k.id)
 FROM sst.risk_controls k WHERE k.tenant_id=r.tenant_id AND k.risk_assessment_id=r.id),'[]'::jsonb) controls
 FROM sst.risk_assessments r JOIN sst.hazard_catalog h ON h.id=r.hazard_id
 LEFT JOIN sst.area_profiles ap ON ap.id=r.area_profile_id AND ap.tenant_id=r.tenant_id AND ap.area_id=r.area_id
 LEFT JOIN LATERAL (SELECT item FROM jsonb_array_elements(ap.data->'tasks') item WHERE item->>'id'=r.area_task_id::text LIMIT 1) t ON true
 LEFT JOIN LATERAL (SELECT revision,data FROM sst.gtc_evaluations v WHERE v.tenant_id=r.tenant_id AND v.assessment_id=r.id AND v.year=$5 ORDER BY revision DESC LIMIT 1) g ON true
 WHERE r.tenant_id=$1 AND r.site_id=$2 AND r.area_id=$3 AND r.position_id=$4 AND r.deleted_at IS NULL AND r.status IN ('activo','revisado')
 AND (extract(year from r.evaluation_date)=$5 OR g.revision IS NOT NULL) ORDER BY h.name,r.task,r.id`,
              [
                actor.tenantId,
                employee.site_id,
                employee.area_id,
                employee.position_id,
                year,
              ],
            )
          ).rows
        : [];
      const candidates = sources.map((row) => {
        const source = {
          ...row,
          area: employee.area,
          position: employee.position,
          site: employee.site,
        };
        const latest = history.find((v) => v.assessment_id === row.id);
        const version = versionOf(source);
        const match = taskMatches(row, tasks);
        return {
          source,
          version,
          match,
          revision: latest?.revision ?? 0,
          status: !match
            ? 'outdated'
            : !latest
              ? 'pending'
              : versionOf(latest.source) !== version
                ? 'changed'
                : latest.decision,
        };
      });
      if (input) {
        const selected = candidates.find(
          (v) => v.source.id === input.assessment,
        );
        if (
          !editable ||
          !selected?.match ||
          selected.version !== input.version ||
          input.revision !== selected.revision
        )
          throw new AppError(
            'conflict',
            'Cambió la ficha, la valoración o la vigencia. Actualiza antes de decidir.',
            409,
          );
        const confirmed = input.decision === 'confirmed';
        const saved = await c.query(
          `INSERT INTO sst.employee_exposure_reviews(tenant_id,employee_id,year,assessment_id,site_id,revision,author_id,decision,rationale,frequency,minutes,source)
 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) ON CONFLICT DO NOTHING RETURNING revision`,
          [
            ...args,
            input.assessment,
            employee.site_id,
            input.revision + 1,
            actor.userId,
            input.decision,
            input.rationale,
            confirmed ? input.frequency : null,
            confirmed ? input.minutes : null,
            selected.source,
          ],
        );
        if (!saved.rowCount)
          throw new AppError(
            'conflict',
            'Ya existe otra revisión. Actualiza el perfil.',
            409,
          );
        return { revision: input.revision + 1 };
      }
      return {
        employee,
        history,
        candidates,
        tasks,
        editable,
        activeYear,
        cycle: cycle?.status ?? null,
      };
    });
  } catch (e) {
    throw mapPostgresError(e);
  }
}
