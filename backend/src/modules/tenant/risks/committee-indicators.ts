import { validateDeadlineAccounts } from '../sst/deadline-accounts.js';
import type { Pool } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import type { RiskActor } from './service.js';

// Only meeting dates and evidence flags. Never return minutes, attendees or case data.
export const committeeSql = `
WITH actions AS (
 SELECT metadata->>'meeting_id' AS meeting,
 jsonb_agg(jsonb_build_object('id',id,'due',due_date,'status',status,
 'evidence',nullif(evidence_path,'') IS NOT NULL,
 'effective',coalesce(status='verified' AND metadata->>'effectiveness'='Eficaz',false),
 'late',coalesce(status NOT IN ('completed','verified') AND due_date<(now() AT TIME ZONE 'America/Bogota')::date,false))
 ORDER BY due_date,id) AS items
 FROM sst.management_records WHERE tenant_id=$1 AND deleted_at IS NULL AND record_type='mejora'
 AND metadata->>'source'='committee_meeting' AND status<>'cancelled'
 GROUP BY 1
)
SELECT c.type,c.status,c.legal_mode AS mode,
 EXISTS(SELECT 1 FROM sst.cycles WHERE tenant_id=$1 AND year=$2 AND status='active') AS editable,
 coalesce(jsonb_agg(jsonb_build_object('id',m.id,'date',m.meeting_date,'status',m.status,
 'act',a.id IS NOT NULL,'file',nullif(a.file_path,'') IS NOT NULL,
 'actions',coalesce(x.items,'[]'::jsonb)) ORDER BY m.meeting_date,m.id)
 FILTER(WHERE m.id IS NOT NULL),'[]'::jsonb) AS meetings
 FROM sst.committees c LEFT JOIN sst.committee_meetings m ON m.committee_id=c.id AND m.tenant_id=c.tenant_id
 AND m.deleted_at IS NULL AND m.status!='cancelled' AND m.meeting_date>=make_date($2,1,1) AND m.meeting_date<make_date($2+1,1,1)
 LEFT JOIN sst.committee_acts a ON a.tenant_id=c.tenant_id AND a.committee_id=c.id AND a.id=m.act_id
 LEFT JOIN actions x ON x.meeting=m.id::text
 WHERE c.tenant_id=$1 AND c.deleted_at IS NULL AND c.status!='cancelled'
 AND c.type IN ('copasst','convivencia') AND app.has_tenant_wide_access()
 AND (c.year=$2 OR (c.period_start<make_date($2+1,1,1) AND c.period_end>=make_date($2,1,1)) OR m.id IS NOT NULL)
 GROUP BY c.id,c.type,c.status,c.legal_mode`;

export function committeeIndicators(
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
    return {
      items: (await client.query(committeeSql, [actor.tenantId, year])).rows,
    };
  });
}

export function committeeAction(
  pool: Pool,
  actor: RiskActor,
  year: number,
  input: { meeting: string; title: string; responsible: string; notify_user_id?: string; due: string },
) {
  return withTransaction(pool, async (client) => {
    await setTenantContext(
      client,
      actor.tenantId,
      actor.userId,
      actor.requestId,
    );
    const lock = await client.query(
      `SELECT m.id FROM sst.committee_meetings m
 JOIN sst.committees c ON c.tenant_id=m.tenant_id AND c.id=m.committee_id
 JOIN sst.cycles y ON y.tenant_id=m.tenant_id AND y.year=$2 AND y.status='active'
 WHERE m.tenant_id=$1 AND m.id=$3 AND m.status='held' AND m.deleted_at IS NULL
 AND c.deleted_at IS NULL AND c.status!='cancelled' AND c.type IN ('copasst','convivencia')
 AND app.has_tenant_wide_access() AND m.meeting_date>=make_date($2,1,1)
 AND m.meeting_date<make_date($2+1,1,1) AND m.meeting_date<=$4::date
 FOR UPDATE OF m FOR SHARE OF c,y`,
      [actor.tenantId, year, input.meeting, input.due],
    );
    if (!lock.rowCount)
      throw new AppError(
        'bad_request',
        'Revisa la reunión, el plazo y la vigencia activa.',
        400,
      );
    const existing = await client.query(
      `SELECT id FROM sst.management_records
 WHERE tenant_id=$1 AND deleted_at IS NULL AND record_type='mejora' AND status!='cancelled'
 AND metadata->>'source'='committee_meeting' AND metadata->>'meeting_id'=$2
 AND lower(trim(title))=lower(trim($3)) LIMIT 1`,
      [actor.tenantId, input.meeting, input.title],
    );
    if (existing.rows.length) return { created: false };
    await validateDeadlineAccounts(client, actor.tenantId, [input.notify_user_id]);
    await client.query(
      `INSERT INTO sst.management_records
 (tenant_id,record_type,standard_codes,title,start_date,due_date,status,progress,created_by,responsible_user_id,metadata)
 SELECT tenant_id,'mejora',ARRAY['7.1.1','7.1.4'],$3,meeting_date,$4::date,'planned',0,$5,
 $7::uuid,jsonb_build_object('source','committee_meeting','meeting_id',id,'responsible',$6::text,'effectiveness','Pendiente')
 FROM sst.committee_meetings WHERE tenant_id=$1 AND id=$2`,
      [
        actor.tenantId,
        input.meeting,
        input.title,
        input.due,
        actor.userId,
        input.responsible,
        input.notify_user_id ?? null,
      ],
    );
    return { created: true };
  });
}
