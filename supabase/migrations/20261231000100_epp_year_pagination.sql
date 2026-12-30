-- ============================================================================
-- EPP: vigencia explícita en compras, control de aplicación presupuestal e
-- índices para filtros/paginación de entregas.
-- ============================================================================
BEGIN;

ALTER TABLE sst.purchase_requests
  ADD COLUMN IF NOT EXISTS year integer,
  ADD COLUMN IF NOT EXISTS budget_applied_at timestamptz;

UPDATE sst.purchase_requests pr
   SET year = coalesce(
     (SELECT b.year FROM sst.epp_budgets b WHERE b.id = pr.budget_id),
     EXTRACT(YEAR FROM pr.created_at AT TIME ZONE 'America/Bogota')::int
   )
 WHERE pr.year IS NULL;

ALTER TABLE sst.purchase_requests
  ALTER COLUMN year SET DEFAULT EXTRACT(YEAR FROM now() AT TIME ZONE 'America/Bogota')::int,
  ALTER COLUMN year SET NOT NULL;

ALTER TABLE sst.purchase_requests
  DROP CONSTRAINT IF EXISTS purchase_requests_year_check;
ALTER TABLE sst.purchase_requests
  ADD CONSTRAINT purchase_requests_year_check CHECK (year BETWEEN 2020 AND 2100);

CREATE INDEX IF NOT EXISTS idx_purchase_requests_tenant_year
  ON sst.purchase_requests (tenant_id, year, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_epp_deliveries_tenant_site_date
  ON sst.epp_deliveries (tenant_id, site_id, delivered_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_epp_deliveries_tenant_employee_date
  ON sst.epp_deliveries (tenant_id, employee_id, delivered_at DESC);

COMMIT;
