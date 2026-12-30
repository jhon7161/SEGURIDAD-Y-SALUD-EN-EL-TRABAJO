-- ============================================================================
-- OPTIMUS SST - Conciliacion de recepciones EPP sin marca presupuestal
-- Marca como aplicadas las recepciones historicas unicas de una vigencia cuyo
-- presupuesto ya refleja exactamente ese gasto. No incrementa executed_amount.
-- ============================================================================
BEGIN;

WITH candidates AS (
  SELECT pr.tenant_id,
         pr.year,
         min(pr.id::text)::uuid AS id,
         sum(pr.total) AS total
    FROM sst.purchase_requests pr
   WHERE pr.status = 'en_bodega'
     AND pr.budget_applied_at IS NULL
   GROUP BY pr.tenant_id, pr.year
  HAVING count(*) = 1
)
UPDATE sst.purchase_requests pr
   SET budget_applied_at = now(),
       budget_id = COALESCE(pr.budget_id, b.id)
  FROM candidates c
  JOIN sst.epp_budgets b
    ON b.tenant_id = c.tenant_id
   AND b.year = c.year
   AND b.category = 'epp'
 WHERE pr.id = c.id
   AND pr.tenant_id = c.tenant_id
   AND pr.total = c.total
   AND b.executed_amount >= c.total
   AND (pr.budget_id IS NULL OR pr.budget_id = b.id);

COMMIT;
