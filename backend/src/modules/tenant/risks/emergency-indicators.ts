import type { Pool } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import type { RiskActor } from './service.js';

// Group by local execution month. Follow-up reflects current progress on that cohort.
export const emergencyMetricsSql = `
WITH sites AS (
 SELECT id FROM core.sites WHERE tenant_id=$1 AND deleted_at IS NULL
 AND (app.has_tenant_wide_access() OR app.is_site_accessible(id))
), latest AS (
 SELECT DISTINCT ON (entry_id) payload->>'site' AS site
 FROM sst.annual_reviews WHERE tenant_id=$1 AND year=$2 AND kind='threat'
 ORDER BY entry_id,revision DESC
), executions AS (
 SELECT d.id,d.site_id,extract(month FROM d.executed_at AT TIME ZONE 'America/Bogota')::int AS month
 FROM sst.emergency_drills d JOIN sites s ON s.id=d.site_id
 WHERE d.tenant_id=$1 AND d.status='executed' AND d.deleted_at IS NULL AND d.drill_type='simulacro'
 AND d.executed_at >= (make_date($2,1,1)::timestamp AT TIME ZONE 'America/Bogota')
 AND d.executed_at < (make_date($2+1,1,1)::timestamp AT TIME ZONE 'America/Bogota')
 AND (nullif(trim(d.findings),'') IS NOT NULL OR nullif(trim(d.actions),'') IS NOT NULL)
), counts AS (
 SELECT d.month,count(distinct d.id)::int AS eligible,
 count(distinct d.id) FILTER (WHERE m.id IS NOT NULL)::int AS linked,
 count(m.id)::int AS actions,
 count(m.id) FILTER (WHERE m.status='verified' AND m.metadata->>'effectiveness'='Eficaz')::int AS effective
 FROM executions d LEFT JOIN sst.management_records m ON m.site_id=d.site_id AND m.tenant_id=$1
 AND m.deleted_at IS NULL AND m.record_type='mejora' AND m.status<>'cancelled'
 AND m.metadata->>'source'='emergency_drill' AND m.metadata->>'drill_id'=d.id::text
 GROUP BY d.month
)
SELECT count(*)::int AS sites,count(*) FILTER (WHERE id::text IN (SELECT site FROM latest))::int AS covered,
 coalesce((SELECT jsonb_agg(counts ORDER BY month) FROM counts),'[]'::jsonb) AS months FROM sites`;

export function emergencyIndicators(
  pool: Pool,
  actor: RiskActor,
  year: number,
) {
  return withTransaction(pool, async (client) => {
    await setTenantContext(
      client,
      actor.tenantId,
      actor.userId,
      actor.requestId,
    );
    return (await client.query(emergencyMetricsSql, [actor.tenantId, year]))
      .rows[0];
  });
}
