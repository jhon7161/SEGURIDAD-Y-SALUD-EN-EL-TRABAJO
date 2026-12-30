import { coverageDateSql } from './coverage-proof.js';
import { evidenceBlockSql, evidenceYearSql } from './evidence-policy.js';
import type { AutoResult } from './auto-evidence.js';

export const healthProofSql = `WITH cutoff AS (
 SELECT ${coverageDateSql} AS day, make_date($2,1,1) AS first_day
), latest AS (
 SELECT DISTINCT ON (x.employee_id) x.employee_id,x.exam_type,x.concept,x.document_path,x.next_exam_date
 FROM sst.occupational_exams x JOIN active a ON a.id=x.employee_id CROSS JOIN cutoff
 WHERE x.tenant_id=$1 AND x.deleted_at IS NULL AND x.status='finished'
   AND x.performed_date<=day AND day>=first_day
 ORDER BY x.employee_id,x.performed_date DESC,x.created_at DESC,x.id DESC
), restrictions AS (
 SELECT r.id,r.employee_id,r.start_date,r.kind
 FROM sst.occupational_recommendations r JOIN active a ON a.id=r.employee_id CROSS JOIN cutoff
 WHERE r.tenant_id=$1 AND r.status='active' AND r.deleted_at IS NULL AND day>=first_day
   AND (r.start_date IS NULL OR r.start_date<=day) AND (r.end_date IS NULL OR r.end_date>=day)
)
SELECT (SELECT count(*) FROM latest CROSS JOIN cutoff WHERE exam_type<>'egreso'
 AND concept IN ('apto','apto_con_restricciones') AND next_exam_date>=day AND btrim(document_path)<>'')::int AS emo_covered,
 (SELECT count(*) FROM restrictions)::int AS restriction_total,
 (SELECT count(*) FROM restrictions r CROSS JOIN cutoff WHERE r.kind='restriction' AND EXISTS (
 SELECT 1 FROM hr.job_relocations jr WHERE jr.tenant_id=$1 AND jr.employee_id=r.employee_id
 AND jr.status='applied' AND jr.deleted_at IS NULL AND jr.effective_date<=day
 AND (r.start_date IS NULL OR jr.effective_date>=r.start_date)
 AND jr.restriction_snapshot @> jsonb_build_array(jsonb_build_object('id',r.id))))::int AS restriction_covered`;

export const preventiveSql = `SELECT r.standard_code,r.status,
 r.payload->'matrix_rows' AS activities,
 r.payload->>'population' AS population,r.payload->>'diagnosis_year' AS diagnosis_year,
 btrim(r.payload->>'findings')<>'' AS findings,
 EXISTS(SELECT 1 FROM sst.standard_evidence e WHERE e.tenant_id=r.tenant_id
 AND e.standard_code=r.standard_code AND e.deleted_at IS NULL AND ${evidenceYearSql}=$2
 AND (${evidenceBlockSql}) IS NULL) AS supported
 FROM sst.standard_records_annual r WHERE r.tenant_id=$1 AND r.year=$2
 AND r.standard_code IN ('3.1.1','3.1.2') AND r.deleted_at IS NULL`;

export interface HealthRecord {
  standard_code: string;
  status: string;
  activities: unknown;
  population: string;
  diagnosis_year: string;
  findings: boolean;
  supported: boolean;
}

export function activityResult(
  record: HealthRecord | undefined,
  year: number,
  today: string,
): AutoResult {
  const rows = Array.isArray(record?.activities) ? record.activities : [];
  const executed = rows.filter((row) => row?.cells?.status === 'Ejecutada');
  const verified = executed.filter((row) => {
    const c = row.cells;
    const date = c.activity_date;
    return (
      typeof date === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      date.startsWith(year + '-') &&
      date <= today &&
      Number.isFinite(Date.parse(date)) &&
      new Date(date).toISOString().startsWith(date) &&
      [c.activity, c.target_population, c.responsible].every(
        (value) => typeof value === 'string' && value.trim(),
      ) &&
      /^[1-9]\d*$/.test(String(c.participants)) &&
      ((typeof row.attachment?.path === 'string' &&
        row.attachment.path.trim()) ||
        (record?.supported &&
          typeof c.evidence === 'string' &&
          c.evidence.trim()))
    );
  }).length;
  return {
    status:
      verified > 0 &&
      verified === executed.length &&
      ['complete', 'verified'].includes(record?.status ?? '')
        ? 'compliant'
        : executed.length
          ? 'partial'
          : 'non_compliant',
    summary: `${verified} de ${executed.length} actividades declaradas ejecutadas con fecha del año, población, participantes, responsable y soporte.`,
    metrics: { executed: executed.length, verified },
  };
}
