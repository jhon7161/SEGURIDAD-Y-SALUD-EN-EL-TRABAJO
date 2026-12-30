import type { PoolClient } from 'pg';

// La marca histórica por sí sola no prueba una imputación. Comparamos los
// importes de toda la vigencia en una única lectura, con precisión decimal.
export async function readEppReconciliation(client: PoolClient, tenantId: string, year: number) {
  const result = await client.query<{
    received: string;
    marked: string;
    executed: string;
    difference: string;
    pending: number;
    invalid_links: number;
    needs_review: boolean;
  }>(`WITH amounts AS (
    SELECT coalesce(sum(p.total), 0) AS received,
           coalesce(sum(p.total) FILTER (WHERE p.budget_applied_at IS NOT NULL), 0) AS marked,
           coalesce(max(b.executed_amount), 0) AS executed,
           count(*) FILTER (WHERE p.budget_applied_at IS NULL AND p.total > 0)::int AS pending,
           count(*) FILTER (WHERE p.budget_applied_at IS NOT NULL AND p.total > 0
                             AND (b.id IS NULL OR p.budget_id IS DISTINCT FROM b.id))::int AS invalid_links
      FROM (SELECT 1) AS anchor
      LEFT JOIN sst.epp_budgets b ON b.tenant_id = $1 AND b.year = $2 AND b.category = 'epp'
      LEFT JOIN sst.purchase_requests p ON p.tenant_id = $1 AND p.year = $2
                                      AND p.status = 'en_bodega' AND p.total > 0
  )
  SELECT received::text, marked::text, executed::text,
         (received - executed)::text AS difference, pending, invalid_links,
         (received <> executed OR pending > 0 OR invalid_links > 0) AS needs_review
    FROM amounts`, [tenantId, year]);
  return result.rows[0];
}
