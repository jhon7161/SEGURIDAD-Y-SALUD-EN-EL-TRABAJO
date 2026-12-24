-- ============================================================================
-- VAMOSTIO · 4.1.2 usa una sola matriz GTC 45
-- ============================================================================
-- Elimina la copia de filas que guardaba el estándar 4.1.2. La matriz vive
-- únicamente en sst.risk_assessments / sst.risk_controls. El registro del
-- estándar conserva conteos, participantes y sincronización automática.
-- ============================================================================
BEGIN;

UPDATE sst.standard_records r
   SET payload = (r.payload - 'matrix_rows' - 'matrix_columns')
       || jsonb_build_object(
            'source', 'gtc45',
            'risk_count', (
              SELECT count(*)::int
                FROM sst.risk_assessments a
               WHERE a.tenant_id = r.tenant_id
                 AND a.deleted_at IS NULL
                 AND a.status <> 'cerrado'
            ),
            'control_count', (
              SELECT count(*)::int
                FROM sst.risk_controls c
                JOIN sst.risk_assessments a ON a.id = c.risk_assessment_id
               WHERE a.tenant_id = r.tenant_id
                 AND a.deleted_at IS NULL
                 AND a.status <> 'cerrado'
            )
          ),
       summary = 'Matriz GTC 45 en vivo: la fuente es /app/sst/riesgos.',
       status = CASE
         WHEN r.status = 'verified' THEN 'verified'
         WHEN EXISTS (
           SELECT 1
             FROM sst.risk_assessments a
            WHERE a.tenant_id = r.tenant_id
              AND a.deleted_at IS NULL
              AND a.status <> 'cerrado'
         ) THEN 'in_progress'
         ELSE r.status
       END,
       updated_at = now()
 WHERE r.standard_code = '4.1.2'
   AND r.deleted_at IS NULL;

INSERT INTO sst.standard_records
  (tenant_id, standard_code, status, payload, summary)
SELECT
  t.id,
  '4.1.2',
  'in_progress',
  jsonb_build_object(
    'source', 'gtc45',
    'risk_count', count(a.id)::int,
    'control_count', (
      SELECT count(*)::int
        FROM sst.risk_controls c
        JOIN sst.risk_assessments ra ON ra.id = c.risk_assessment_id
       WHERE ra.tenant_id = t.id
         AND ra.deleted_at IS NULL
         AND ra.status <> 'cerrado'
    )
  ),
  'Matriz GTC 45 en vivo: la fuente es /app/sst/riesgos.'
FROM core.tenants t
JOIN sst.risk_assessments a
  ON a.tenant_id = t.id
 AND a.deleted_at IS NULL
 AND a.status <> 'cerrado'
WHERE t.deleted_at IS NULL
GROUP BY t.id
ON CONFLICT (tenant_id, standard_code) DO NOTHING;

COMMIT;
