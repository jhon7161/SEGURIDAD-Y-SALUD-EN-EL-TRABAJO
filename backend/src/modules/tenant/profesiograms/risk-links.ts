// Misma regla al ofrecer las valoraciones y al crear la versión.
export const availableRiskSql = `r.tenant_id = $1 AND r.deleted_at IS NULL
  AND r.status IN ('activo','revisado')
  AND r.evaluation_date <= (now() AT TIME ZONE 'America/Bogota')::date`;

export const linkRisksSql = `WITH eligible AS (
  SELECT r.id FROM sst.risk_assessments r
  WHERE ${availableRiskSql}
    AND r.id = ANY($3::uuid[])
    AND (r.position_id IS NULL OR r.position_id = $4)
)
INSERT INTO sst.profesiogram_risks (tenant_id, profesiogram_id, risk_assessment_id)
SELECT $1, $2, id FROM eligible
WHERE (SELECT count(*) FROM eligible) = cardinality($3::uuid[])`;
