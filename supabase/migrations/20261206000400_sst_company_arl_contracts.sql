-- ============================================================================
-- ARL de la empresa: contrato vigente e historial de cambios
-- ============================================================================

CREATE TABLE IF NOT EXISTS sst.company_arl_contracts (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  provider_name   text NOT NULL,
  contract_number text NOT NULL,
  start_date      date NOT NULL,
  end_date        date,
  status          text NOT NULL DEFAULT 'active'
                    CHECK (status IN ('active', 'retired')),
  document_path   text,
  document_name   text,
  notes           text,
  created_by      uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  retired_at      timestamptz,
  retired_by      uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  CHECK (end_date IS NULL OR end_date >= start_date)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_company_arl_contracts_active
  ON sst.company_arl_contracts (tenant_id)
  WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_company_arl_contracts_tenant
  ON sst.company_arl_contracts (tenant_id, start_date DESC, created_at DESC);

-- Conserva el historial que ya se hubiera guardado en el formulario de 1.1.4.
WITH legacy AS (
  SELECT
    r.tenant_id,
    nullif(item->>'provider', '') AS provider_name,
    nullif(item->>'contractNumber', '') AS contract_number,
    (item->>'startDate')::date AS start_date,
    CASE
      WHEN coalesce(item->>'endDate', '') ~ '^\d{4}-\d{2}-\d{2}$'
        THEN (item->>'endDate')::date
      ELSE NULL
    END AS end_date,
    CASE
      WHEN item->>'status' = 'retired' THEN 'retired'
      ELSE 'active'
    END AS status,
    nullif(item->>'contractPath', '') AS document_path,
    nullif(item->>'contractName', '') AS document_name,
    CASE
      WHEN coalesce(item->>'registeredDate', '') ~ '^\d{4}-\d{2}-\d{2}$'
        THEN (item->>'registeredDate')::timestamptz
      ELSE now()
    END AS created_at
  FROM sst.standard_records r
  CROSS JOIN LATERAL jsonb_array_elements(
    coalesce(r.payload->'arl_history', '[]'::jsonb)
  ) item
  WHERE r.standard_code = '1.1.4'
    AND r.deleted_at IS NULL
    AND coalesce(item->>'provider', '') <> ''
    AND coalesce(item->>'contractNumber', '') <> ''
    AND coalesce(item->>'startDate', '') ~ '^\d{4}-\d{2}-\d{2}$'
),
ranked_active AS (
  SELECT
    legacy.*,
    row_number() OVER (
      PARTITION BY tenant_id
      ORDER BY start_date DESC, created_at DESC
    ) AS active_rank
  FROM legacy
  WHERE status = 'active'
),
legacy_rows AS (
  SELECT * FROM ranked_active
  UNION ALL
  SELECT legacy.*, NULL::bigint AS active_rank
  FROM legacy
  WHERE status = 'retired'
)
INSERT INTO sst.company_arl_contracts (
  tenant_id, provider_name, contract_number, start_date, end_date, status,
  document_path, document_name, created_at, retired_at
)
SELECT
  legacy_rows.tenant_id,
  legacy_rows.provider_name,
  legacy_rows.contract_number,
  legacy_rows.start_date,
  CASE
    WHEN legacy_rows.status = 'active'
      AND legacy_rows.active_rank = 1
      AND NOT EXISTS (
        SELECT 1 FROM sst.company_arl_contracts existing
        WHERE existing.tenant_id = legacy_rows.tenant_id
          AND existing.status = 'active'
      )
      THEN legacy_rows.end_date
    ELSE coalesce(legacy_rows.end_date, current_date)
  END,
  CASE
    WHEN legacy_rows.status = 'active'
      AND legacy_rows.active_rank = 1
      AND NOT EXISTS (
        SELECT 1 FROM sst.company_arl_contracts existing
        WHERE existing.tenant_id = legacy_rows.tenant_id
          AND existing.status = 'active'
      )
      THEN 'active'
    ELSE 'retired'
  END,
  legacy_rows.document_path,
  legacy_rows.document_name,
  legacy_rows.created_at,
  CASE
    WHEN legacy_rows.status = 'active'
      AND legacy_rows.active_rank = 1
      AND NOT EXISTS (
        SELECT 1 FROM sst.company_arl_contracts existing
        WHERE existing.tenant_id = legacy_rows.tenant_id
          AND existing.status = 'active'
      )
      THEN NULL
    ELSE now()
  END
FROM legacy_rows
WHERE NOT EXISTS (
  SELECT 1 FROM sst.company_arl_contracts existing
  WHERE existing.tenant_id = legacy_rows.tenant_id
    AND existing.provider_name = legacy_rows.provider_name
    AND existing.contract_number = legacy_rows.contract_number
    AND existing.start_date = legacy_rows.start_date
);

ALTER TABLE sst.company_arl_contracts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS company_arl_contracts_read ON sst.company_arl_contracts;
CREATE POLICY company_arl_contracts_read ON sst.company_arl_contracts
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('employee.read')
      OR app.has_permission('sst.read')
      OR app.has_permission('sst.manage')
    )
  );

DROP POLICY IF EXISTS company_arl_contracts_insert ON sst.company_arl_contracts;
CREATE POLICY company_arl_contracts_insert ON sst.company_arl_contracts
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('employee.update')
      OR app.has_permission('sst.manage')
    )
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS company_arl_contracts_update ON sst.company_arl_contracts;
CREATE POLICY company_arl_contracts_update ON sst.company_arl_contracts
  FOR UPDATE USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('employee.update')
      OR app.has_permission('sst.manage')
    )
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('employee.update')
      OR app.has_permission('sst.manage')
    )
    AND app.tenant_write_allowed(tenant_id)
  );

DROP TRIGGER IF EXISTS trg_company_arl_contracts_touch
  ON sst.company_arl_contracts;
CREATE TRIGGER trg_company_arl_contracts_touch
  BEFORE UPDATE ON sst.company_arl_contracts
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_company_arl_contracts_audit
  ON sst.company_arl_contracts;
CREATE TRIGGER trg_company_arl_contracts_audit
  AFTER INSERT OR UPDATE OR DELETE ON sst.company_arl_contracts
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();
