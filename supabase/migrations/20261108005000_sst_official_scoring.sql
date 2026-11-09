-- ============================================================================
-- Alinea la autoevaluación con la Tabla de Valores del artículo 27:
-- cumple = valor máximo, no cumple/parcial = 0, no aplica = valor máximo.
-- Solo recalcula evaluaciones en borrador; las finalizadas conservan su
-- resultado histórico.
-- ============================================================================
BEGIN;

UPDATE sst.self_assessment_items i
   SET score = CASE
         WHEN i.status IN ('compliant', 'not_applicable') THEN sc.weight
         ELSE 0
       END,
       updated_at = now()
  FROM sst.standards_catalog sc,
       sst.self_assessments a
 WHERE sc.id = i.standard_id
   AND a.id = i.assessment_id
   AND a.status <> 'finalized'
   AND i.is_applicable
   AND i.score IS DISTINCT FROM CASE
         WHEN i.status IN ('compliant', 'not_applicable') THEN sc.weight
         ELSE 0
       END;

WITH totals AS (
  SELECT a.id,
         coalesce(sum(sc.weight) FILTER (WHERE i.is_applicable), 0)::numeric(8,2)
           AS applicable_weight,
         coalesce(sum(i.score) FILTER (WHERE i.is_applicable), 0)::numeric(8,2)
           AS earned_score
    FROM sst.self_assessments a
    JOIN sst.self_assessment_items i ON i.assessment_id = a.id
    JOIN sst.standards_catalog sc ON sc.id = i.standard_id
   WHERE a.status <> 'finalized'
   GROUP BY a.id
)
UPDATE sst.self_assessments a
   SET applicable_weight = t.applicable_weight,
       earned_score = t.earned_score,
       compliance_pct = CASE
         WHEN t.applicable_weight > 0
           THEN round((t.earned_score / t.applicable_weight) * 100, 2)
         ELSE 100
       END,
       rating = CASE
         WHEN t.applicable_weight = 0 THEN 'aceptable'::sst.self_assessment_rating
         WHEN (t.earned_score / t.applicable_weight) * 100 < 60
           THEN 'critico'::sst.self_assessment_rating
         WHEN (t.earned_score / t.applicable_weight) * 100 <= 85
           THEN 'moderadamente_aceptable'::sst.self_assessment_rating
         ELSE 'aceptable'::sst.self_assessment_rating
       END,
       auto_refreshed_at = now()
  FROM totals t
 WHERE a.id = t.id;

COMMIT;
