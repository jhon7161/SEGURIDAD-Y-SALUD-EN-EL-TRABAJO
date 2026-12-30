import { planningCodes } from './planning-proof.js';
import { evidenceBlockSql, evidenceYearSql } from './evidence-policy.js';

export const structuredStandards = new Set([...planningCodes, '1.1.1', '1.1.2', '1.1.4', '1.1.5', '1.1.6', '1.1.8', '1.1.7', '1.2.1', '1.2.2', '1.2.3', '2.1.1', '3.1.1', '3.1.2', '3.1.4', '3.1.5']);

export function requiredGroups(sst: number, manager: number, workers: number) {
  return [sst, manager, workers].filter(count => count > 0).length;
}

// $1 empresa y $2 vigencia. La última publicación define la fecha de la política.
export const standardProofSql = `
  SELECT count(*) FILTER (WHERE e.standard_code='1.1.2')::int AS evidence_1_1_2,
         count(*) FILTER (WHERE e.standard_code='2.1.1'
           AND e.signed_date = p.policy_date AND btrim(p.signed_by) <> '')::int AS evidence_2_1_1,
         count(*) FILTER (WHERE e.standard_code='3.1.5'
           AND btrim(e.entity_name) <> '')::int AS evidence_3_1_5
    FROM sst.standard_evidence e
    LEFT JOIN (
      SELECT policy_date, signed_by FROM sst.policy_publications
       WHERE tenant_id=$1 AND standard_code='2.1.1'
         AND EXTRACT(YEAR FROM published_at AT TIME ZONE 'America/Bogota')=$2::int
         AND published_at <= now()
       ORDER BY published_at DESC, id DESC LIMIT 1
    ) p ON true
   WHERE e.tenant_id=$1 AND e.deleted_at IS NULL
     AND e.standard_code IN ('1.1.2','2.1.1','3.1.5')
     AND e.signed_date IS NOT NULL AND ${evidenceYearSql}=$2
     AND (${evidenceBlockSql}) IS NULL`;
