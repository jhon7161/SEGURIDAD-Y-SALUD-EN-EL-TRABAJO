-- Núcleo de nómina: periodos, conceptos, cálculo, aportes, provisiones,
-- desprendibles, banco y exportaciones.
-- ============================================================================
BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Parámetros anuales
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS nm.payroll_settings (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                  uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  year                       integer NOT NULL CHECK (year BETWEEN 2020 AND 2100),
  smmlv                      numeric(14,2) NOT NULL CHECK (smmlv > 0),
  transport_allowance        numeric(14,2) NOT NULL DEFAULT 0 CHECK (transport_allowance >= 0),
  uvt                        numeric(14,2) NOT NULL DEFAULT 0 CHECK (uvt >= 0),
  health_employee_pct        numeric(5,2) NOT NULL DEFAULT 4 CHECK (health_employee_pct BETWEEN 0 AND 100),
  pension_employee_pct       numeric(5,2) NOT NULL DEFAULT 4 CHECK (pension_employee_pct BETWEEN 0 AND 100),
  solidarity_pct             numeric(5,2) NOT NULL DEFAULT 1 CHECK (solidarity_pct BETWEEN 0 AND 100),
  solidarity_threshold_smmlv numeric(5,2) NOT NULL DEFAULT 4 CHECK (solidarity_threshold_smmlv >= 0),
  health_employer_pct        numeric(5,2) NOT NULL DEFAULT 8.5 CHECK (health_employer_pct BETWEEN 0 AND 100),
  pension_employer_pct       numeric(5,2) NOT NULL DEFAULT 12 CHECK (pension_employer_pct BETWEEN 0 AND 100),
  arl_rates                  jsonb NOT NULL DEFAULT '{"I":0.522,"II":1.044,"III":2.436,"IV":4.350,"V":6.960}'::jsonb,
  sena_pct                   numeric(5,2) NOT NULL DEFAULT 2 CHECK (sena_pct BETWEEN 0 AND 100),
  icbf_pct                   numeric(5,2) NOT NULL DEFAULT 3 CHECK (icbf_pct BETWEEN 0 AND 100),
  caja_pct                   numeric(5,2) NOT NULL DEFAULT 4 CHECK (caja_pct BETWEEN 0 AND 100),
  prima_pct                  numeric(5,2) NOT NULL DEFAULT 8.33 CHECK (prima_pct BETWEEN 0 AND 100),
  cesantias_pct              numeric(5,2) NOT NULL DEFAULT 8.33 CHECK (cesantias_pct BETWEEN 0 AND 100),
  intereses_cesantias_pct    numeric(5,2) NOT NULL DEFAULT 1 CHECK (intereses_cesantias_pct BETWEEN 0 AND 100),
  vacaciones_pct             numeric(5,2) NOT NULL DEFAULT 4.17 CHECK (vacaciones_pct BETWEEN 0 AND 100),
  ibc_min_smmlv              numeric(5,2) NOT NULL DEFAULT 1 CHECK (ibc_min_smmlv >= 0),
  ibc_max_smmlv              numeric(5,2) NOT NULL DEFAULT 25 CHECK (ibc_max_smmlv > 0),
  payroll_day                integer NOT NULL DEFAULT 30 CHECK (payroll_day BETWEEN 1 AND 31),
  bank_format                text NOT NULL DEFAULT 'csv_generic',
  accounting_config          jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at                 timestamptz NOT NULL DEFAULT now(),
  updated_at                 timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, year)
);

CREATE INDEX IF NOT EXISTS idx_payroll_settings_tenant
  ON nm.payroll_settings (tenant_id, year);

-- ----------------------------------------------------------------------------
-- 2. Conceptos
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS nm.payroll_concepts (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  code           text NOT NULL,
  name           text NOT NULL,
  concept_type   text NOT NULL
                 CHECK (concept_type IN ('earning', 'deduction', 'employer_contribution', 'provision')),
  formula_type   text NOT NULL DEFAULT 'fixed'
                 CHECK (formula_type IN ('fixed', 'percentage', 'quantity', 'system')),
  base           text,
  rate           numeric(9,4) NOT NULL DEFAULT 0 CHECK (rate >= 0),
  amount         numeric(14,2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  is_ibc         boolean NOT NULL DEFAULT false,
  is_taxable     boolean NOT NULL DEFAULT false,
  account_code   text,
  is_active      boolean NOT NULL DEFAULT true,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  deleted_at     timestamptz,
  UNIQUE (tenant_id, code)
);

CREATE INDEX IF NOT EXISTS idx_payroll_concepts_tenant
  ON nm.payroll_concepts (tenant_id, concept_type) WHERE deleted_at IS NULL;

-- ----------------------------------------------------------------------------
-- 3. Periodos e ítems
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS nm.payroll_periods (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  year           integer NOT NULL CHECK (year BETWEEN 2020 AND 2100),
  month          integer NOT NULL CHECK (month BETWEEN 1 AND 12),
  status         text NOT NULL DEFAULT 'draft'
                 CHECK (status IN ('draft', 'calculated', 'reviewed', 'approved', 'paid', 'closed')),
  start_date     date NOT NULL,
  end_date       date NOT NULL,
  calculated_at  timestamptz,
  calculated_by  uuid REFERENCES auth.users(id),
  reviewed_at    timestamptz,
  reviewed_by    uuid REFERENCES auth.users(id),
  approved_at    timestamptz,
  approved_by    uuid REFERENCES auth.users(id),
  paid_at        timestamptz,
  paid_by        uuid REFERENCES auth.users(id),
  closed_at      timestamptz,
  closed_by      uuid REFERENCES auth.users(id),
  reopen_reason  text,
  totals         jsonb NOT NULL DEFAULT '{}'::jsonb,
  snapshot       jsonb,
  version        integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_by     uuid REFERENCES auth.users(id),
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, year, month)
);

CREATE INDEX IF NOT EXISTS idx_payroll_periods_tenant
  ON nm.payroll_periods (tenant_id, year DESC, month DESC);

CREATE TABLE IF NOT EXISTS nm.payroll_items (
  id                          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_id                   uuid NOT NULL REFERENCES nm.payroll_periods(id) ON DELETE CASCADE,
  tenant_id                   uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id                 uuid NOT NULL REFERENCES hr.employees(id) ON DELETE RESTRICT,
  contract_id                 uuid REFERENCES hr.contracts(id) ON DELETE SET NULL,
  site_id                     uuid REFERENCES core.sites(id) ON DELETE SET NULL,
  area_id                     uuid REFERENCES core.areas(id) ON DELETE SET NULL,
  salary_base                 numeric(14,2) NOT NULL DEFAULT 0 CHECK (salary_base >= 0),
  days_worked                 numeric(5,2) NOT NULL DEFAULT 0 CHECK (days_worked >= 0),
  ibc                         numeric(14,2) NOT NULL DEFAULT 0 CHECK (ibc >= 0),
  total_earnings              numeric(14,2) NOT NULL DEFAULT 0 CHECK (total_earnings >= 0),
  total_deductions            numeric(14,2) NOT NULL DEFAULT 0 CHECK (total_deductions >= 0),
  total_employer_contributions numeric(14,2) NOT NULL DEFAULT 0 CHECK (total_employer_contributions >= 0),
  total_provisions            numeric(14,2) NOT NULL DEFAULT 0 CHECK (total_provisions >= 0),
  net_pay                     numeric(14,2) NOT NULL DEFAULT 0,
  employer_cost               numeric(14,2) NOT NULL DEFAULT 0 CHECK (employer_cost >= 0),
  status                      text NOT NULL DEFAULT 'calculated'
                              CHECK (status IN ('calculated', 'reviewed', 'approved')),
  snapshot                    jsonb,
  created_at                  timestamptz NOT NULL DEFAULT now(),
  updated_at                  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (period_id, employee_id)
);

CREATE INDEX IF NOT EXISTS idx_payroll_items_period
  ON nm.payroll_items (period_id, employee_id);

CREATE TABLE IF NOT EXISTS nm.payroll_lines (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id        uuid NOT NULL REFERENCES nm.payroll_items(id) ON DELETE CASCADE,
  tenant_id      uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  concept_code   text NOT NULL,
  concept_name   text NOT NULL,
  concept_type   text NOT NULL
                 CHECK (concept_type IN ('earning', 'deduction', 'employer_contribution', 'provision')),
  quantity       numeric(14,4) NOT NULL DEFAULT 0,
  rate           numeric(9,4) NOT NULL DEFAULT 0,
  base           numeric(14,2) NOT NULL DEFAULT 0,
  amount         numeric(14,2) NOT NULL DEFAULT 0,
  source         text,
  metadata       jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payroll_lines_item
  ON nm.payroll_lines (item_id);

CREATE TABLE IF NOT EXISTS nm.payroll_adjustments (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_id      uuid NOT NULL REFERENCES nm.payroll_periods(id) ON DELETE CASCADE,
  tenant_id      uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id    uuid NOT NULL REFERENCES hr.employees(id) ON DELETE RESTRICT,
  concept_code   text NOT NULL,
  amount         numeric(14,2) NOT NULL CHECK (amount <> 0),
  reason         text NOT NULL CHECK (length(btrim(reason)) >= 5),
  evidence_path  text,
  status         text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'void')),
  created_by     uuid REFERENCES auth.users(id),
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  deleted_at     timestamptz
);

CREATE INDEX IF NOT EXISTS idx_payroll_adjustments_period
  ON nm.payroll_adjustments (period_id, employee_id) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS nm.payroll_provisions (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_id      uuid NOT NULL REFERENCES nm.payroll_periods(id) ON DELETE CASCADE,
  item_id        uuid NOT NULL REFERENCES nm.payroll_items(id) ON DELETE CASCADE,
  tenant_id      uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id    uuid NOT NULL REFERENCES hr.employees(id) ON DELETE RESTRICT,
  concept_code   text NOT NULL,
  base           numeric(14,2) NOT NULL DEFAULT 0,
  rate           numeric(9,4) NOT NULL DEFAULT 0,
  amount         numeric(14,2) NOT NULL DEFAULT 0,
  accumulated    numeric(14,2) NOT NULL DEFAULT 0,
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (period_id, employee_id, concept_code)
);

CREATE INDEX IF NOT EXISTS idx_payroll_provisions_period
  ON nm.payroll_provisions (period_id, employee_id);

CREATE TABLE IF NOT EXISTS nm.payroll_approvals (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_id      uuid NOT NULL REFERENCES nm.payroll_periods(id) ON DELETE CASCADE,
  tenant_id      uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  action         text NOT NULL,
  from_status    text,
  to_status      text NOT NULL,
  user_id        uuid REFERENCES auth.users(id),
  notes          text,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payroll_approvals_period
  ON nm.payroll_approvals (period_id, created_at);

-- ----------------------------------------------------------------------------
-- 4. Datos bancarios, desprendibles, pagos y exportaciones
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS hr.employee_bank_accounts (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id    uuid NOT NULL REFERENCES hr.employees(id) ON DELETE CASCADE,
  bank_name      text NOT NULL,
  account_type   text NOT NULL CHECK (account_type IN ('ahorros', 'corriente')),
  account_number text NOT NULL,
  holder_name    text,
  status         text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'blocked', 'inactive')),
  verified_at    timestamptz,
  created_by     uuid REFERENCES auth.users(id),
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  deleted_at     timestamptz,
  UNIQUE (tenant_id, employee_id, account_number)
);

CREATE INDEX IF NOT EXISTS idx_employee_bank_accounts_employee
  ON hr.employee_bank_accounts (tenant_id, employee_id) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS nm.payroll_bank_files (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_id      uuid NOT NULL REFERENCES nm.payroll_periods(id) ON DELETE CASCADE,
  tenant_id      uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  format         text NOT NULL,
  file_name      text NOT NULL,
  file_path      text,
  total_amount   numeric(14,2) NOT NULL DEFAULT 0,
  item_count     integer NOT NULL DEFAULT 0,
  hash           text,
  status         text NOT NULL DEFAULT 'generated',
  created_by     uuid REFERENCES auth.users(id),
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (period_id, format)
);

CREATE TABLE IF NOT EXISTS nm.payroll_payments (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_id      uuid NOT NULL REFERENCES nm.payroll_periods(id) ON DELETE CASCADE,
  tenant_id      uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id    uuid NOT NULL REFERENCES hr.employees(id) ON DELETE RESTRICT,
  amount         numeric(14,2) NOT NULL DEFAULT 0,
  status         text NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('pending', 'paid', 'returned')),
  paid_at        timestamptz,
  reference      text,
  notes          text,
  created_by     uuid REFERENCES auth.users(id),
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (period_id, employee_id)
);

CREATE TABLE IF NOT EXISTS nm.payroll_payslips (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_id      uuid NOT NULL REFERENCES nm.payroll_periods(id) ON DELETE CASCADE,
  tenant_id      uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id    uuid NOT NULL REFERENCES hr.employees(id) ON DELETE RESTRICT,
  file_name      text NOT NULL,
  file_path      text,
  html_content   text,
  generated_by   uuid REFERENCES auth.users(id),
  generated_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (period_id, employee_id)
);

CREATE TABLE IF NOT EXISTS nm.payroll_account_mappings (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  concept_code   text NOT NULL,
  account_code   text NOT NULL,
  cost_center    text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, concept_code, cost_center)
);

CREATE TABLE IF NOT EXISTS nm.payroll_exports (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_id      uuid NOT NULL REFERENCES nm.payroll_periods(id) ON DELETE CASCADE,
  tenant_id      uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  export_type    text NOT NULL CHECK (export_type IN ('pila', 'accounting', 'dian', 'bank')),
  file_name      text NOT NULL,
  file_path      text,
  hash           text,
  total_records  integer NOT NULL DEFAULT 0,
  created_by     uuid REFERENCES auth.users(id),
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payroll_exports_period
  ON nm.payroll_exports (period_id, export_type);

-- ----------------------------------------------------------------------------
-- 5. RLS
-- ----------------------------------------------------------------------------
ALTER TABLE nm.payroll_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE nm.payroll_concepts ENABLE ROW LEVEL SECURITY;
ALTER TABLE nm.payroll_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE nm.payroll_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE nm.payroll_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE nm.payroll_adjustments ENABLE ROW LEVEL SECURITY;
ALTER TABLE nm.payroll_provisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE nm.payroll_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE hr.employee_bank_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE nm.payroll_bank_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE nm.payroll_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE nm.payroll_payslips ENABLE ROW LEVEL SECURITY;
ALTER TABLE nm.payroll_account_mappings ENABLE ROW LEVEL SECURITY;
ALTER TABLE nm.payroll_exports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS payroll_settings_select ON nm.payroll_settings;
CREATE POLICY payroll_settings_select ON nm.payroll_settings
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('nm.payroll.read')
      OR app.has_permission('nm.payroll.manage')
      OR app.has_permission('nm.payroll.approve')
      OR app.has_permission('nm.payroll.close'))
  );

DROP POLICY IF EXISTS payroll_settings_write ON nm.payroll_settings;
CREATE POLICY payroll_settings_write ON nm.payroll_settings
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.payroll.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.payroll.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS payroll_concepts_select ON nm.payroll_concepts;
CREATE POLICY payroll_concepts_select ON nm.payroll_concepts
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('nm.payroll.read') OR app.has_permission('nm.payroll.manage'))
  );

DROP POLICY IF EXISTS payroll_concepts_write ON nm.payroll_concepts;
CREATE POLICY payroll_concepts_write ON nm.payroll_concepts
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.payroll.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.payroll.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS payroll_periods_select ON nm.payroll_periods;
CREATE POLICY payroll_periods_select ON nm.payroll_periods
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('nm.payroll.read')
      OR app.has_permission('nm.payroll.manage')
      OR app.has_permission('nm.payroll.approve')
      OR app.has_permission('nm.payroll.close'))
  );

DROP POLICY IF EXISTS payroll_periods_write ON nm.payroll_periods;
CREATE POLICY payroll_periods_write ON nm.payroll_periods
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('nm.payroll.manage')
      OR app.has_permission('nm.payroll.approve')
      OR app.has_permission('nm.payroll.close'))
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('nm.payroll.manage')
      OR app.has_permission('nm.payroll.approve')
      OR app.has_permission('nm.payroll.close'))
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS payroll_items_select ON nm.payroll_items;
CREATE POLICY payroll_items_select ON nm.payroll_items
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('nm.payroll.read')
      OR app.has_permission('nm.payroll.manage')
      OR app.has_permission('nm.payroll.approve')
      OR app.has_permission('nm.payroll.close'))
  );

DROP POLICY IF EXISTS payroll_items_write ON nm.payroll_items;
CREATE POLICY payroll_items_write ON nm.payroll_items
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('nm.payroll.manage') OR app.has_permission('nm.payroll.approve'))
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('nm.payroll.manage') OR app.has_permission('nm.payroll.approve'))
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS payroll_lines_select ON nm.payroll_lines;
CREATE POLICY payroll_lines_select ON nm.payroll_lines
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('nm.payroll.read')
      OR app.has_permission('nm.payroll.manage')
      OR app.has_permission('nm.payroll.approve')
      OR app.has_permission('nm.payroll.close'))
  );

DROP POLICY IF EXISTS payroll_lines_write ON nm.payroll_lines;
CREATE POLICY payroll_lines_write ON nm.payroll_lines
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('nm.payroll.manage') OR app.has_permission('nm.payroll.approve'))
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('nm.payroll.manage') OR app.has_permission('nm.payroll.approve'))
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS payroll_adjustments_select ON nm.payroll_adjustments;
CREATE POLICY payroll_adjustments_select ON nm.payroll_adjustments
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('nm.payroll.read')
      OR app.has_permission('nm.payroll.manage')
      OR app.has_permission('nm.payroll.approve'))
  );

DROP POLICY IF EXISTS payroll_adjustments_write ON nm.payroll_adjustments;
CREATE POLICY payroll_adjustments_write ON nm.payroll_adjustments
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.payroll.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.payroll.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS payroll_provisions_select ON nm.payroll_provisions;
CREATE POLICY payroll_provisions_select ON nm.payroll_provisions
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('nm.payroll.read')
      OR app.has_permission('nm.payroll.manage')
      OR app.has_permission('nm.payroll.approve'))
  );

DROP POLICY IF EXISTS payroll_provisions_write ON nm.payroll_provisions;
CREATE POLICY payroll_provisions_write ON nm.payroll_provisions
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('nm.payroll.manage') OR app.has_permission('nm.payroll.approve'))
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('nm.payroll.manage') OR app.has_permission('nm.payroll.approve'))
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS payroll_approvals_select ON nm.payroll_approvals;
CREATE POLICY payroll_approvals_select ON nm.payroll_approvals
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('nm.payroll.read')
      OR app.has_permission('nm.payroll.manage')
      OR app.has_permission('nm.payroll.approve')
      OR app.has_permission('nm.payroll.close'))
  );

DROP POLICY IF EXISTS payroll_approvals_write ON nm.payroll_approvals;
CREATE POLICY payroll_approvals_write ON nm.payroll_approvals
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('nm.payroll.manage')
      OR app.has_permission('nm.payroll.approve')
      OR app.has_permission('nm.payroll.close'))
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('nm.payroll.manage')
      OR app.has_permission('nm.payroll.approve')
      OR app.has_permission('nm.payroll.close'))
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS employee_bank_accounts_select ON hr.employee_bank_accounts;
CREATE POLICY employee_bank_accounts_select ON hr.employee_bank_accounts
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('nm.payroll.read')
      OR app.has_permission('nm.payroll.manage')
      OR app.has_permission('nm.payroll.approve')
      OR employee_id = app.current_employee_id()
    )
  );

DROP POLICY IF EXISTS employee_bank_accounts_write ON hr.employee_bank_accounts;
CREATE POLICY employee_bank_accounts_write ON hr.employee_bank_accounts
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.payroll.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.payroll.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS payroll_bank_files_select ON nm.payroll_bank_files;
CREATE POLICY payroll_bank_files_select ON nm.payroll_bank_files
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('nm.payroll.read')
      OR app.has_permission('nm.payroll.manage')
      OR app.has_permission('nm.payroll.approve'))
  );

DROP POLICY IF EXISTS payroll_bank_files_write ON nm.payroll_bank_files;
CREATE POLICY payroll_bank_files_write ON nm.payroll_bank_files
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.payroll.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.payroll.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS payroll_payments_select ON nm.payroll_payments;
CREATE POLICY payroll_payments_select ON nm.payroll_payments
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('nm.payroll.read')
      OR app.has_permission('nm.payroll.manage')
      OR app.has_permission('nm.payroll.approve'))
  );

DROP POLICY IF EXISTS payroll_payments_write ON nm.payroll_payments;
CREATE POLICY payroll_payments_write ON nm.payroll_payments
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.payroll.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.payroll.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS payroll_payslips_select ON nm.payroll_payslips;
CREATE POLICY payroll_payslips_select ON nm.payroll_payslips
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('nm.payroll.read')
      OR app.has_permission('nm.payroll.manage')
      OR app.has_permission('nm.payroll.approve')
      OR employee_id = app.current_employee_id()
    )
  );

DROP POLICY IF EXISTS payroll_payslips_write ON nm.payroll_payslips;
CREATE POLICY payroll_payslips_write ON nm.payroll_payslips
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('nm.payroll.manage') OR app.has_permission('nm.payroll.approve'))
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('nm.payroll.manage') OR app.has_permission('nm.payroll.approve'))
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS payroll_account_mappings_select ON nm.payroll_account_mappings;
CREATE POLICY payroll_account_mappings_select ON nm.payroll_account_mappings
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('nm.payroll.read') OR app.has_permission('nm.payroll.manage'))
  );

DROP POLICY IF EXISTS payroll_account_mappings_write ON nm.payroll_account_mappings;
CREATE POLICY payroll_account_mappings_write ON nm.payroll_account_mappings
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.payroll.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.payroll.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS payroll_exports_select ON nm.payroll_exports;
CREATE POLICY payroll_exports_select ON nm.payroll_exports
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('nm.payroll.read')
      OR app.has_permission('nm.payroll.manage')
      OR app.has_permission('nm.payroll.approve'))
  );

DROP POLICY IF EXISTS payroll_exports_write ON nm.payroll_exports;
CREATE POLICY payroll_exports_write ON nm.payroll_exports
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.payroll.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('nm.payroll.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

-- ----------------------------------------------------------------------------
-- 6. Permisos
-- ----------------------------------------------------------------------------
INSERT INTO core.permissions (code, module, action, description, scope, is_system)
VALUES
  ('nm.payroll.read', 'nm', 'read', 'Consultar periodos, ítems y reportes de nómina', 'tenant', true),
  ('nm.payroll.approve', 'nm', 'approve', 'Aprobar y revisar periodos de nómina', 'tenant', true),
  ('nm.payroll.close', 'nm', 'close', 'Cerrar y reabrir periodos de nómina', 'tenant', true)
ON CONFLICT (code) DO NOTHING;

DO $$
DECLARE
  v_admin_id uuid;
BEGIN
  SELECT user_id
    INTO v_admin_id
    FROM core.platform_admins
   WHERE status = 'active'
   LIMIT 1;

  IF v_admin_id IS NOT NULL THEN
    PERFORM set_config('app.current_user_id', v_admin_id::text, true);
    PERFORM set_config('app.current_tenant_id', '', true);
    PERFORM set_config('app.system_update', 'true', true);

    INSERT INTO core.role_permissions (role_id, permission_code)
    SELECT r.id, p.code
    FROM core.roles r
    CROSS JOIN core.permissions p
    WHERE r.tenant_id IS NULL
      AND r.code IN ('company_admin', 'th_manager', 'nm_manager')
      AND p.code IN ('nm.payroll.read', 'nm.payroll.approve', 'nm.payroll.close')
    ON CONFLICT DO NOTHING;

    PERFORM set_config('app.system_update', '', true);
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 7. Auditoría
-- ----------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_payroll_periods_audit ON nm.payroll_periods;
CREATE TRIGGER trg_payroll_periods_audit
  AFTER INSERT OR UPDATE OR DELETE ON nm.payroll_periods
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_payroll_adjustments_audit ON nm.payroll_adjustments;
CREATE TRIGGER trg_payroll_adjustments_audit
  AFTER INSERT OR UPDATE OR DELETE ON nm.payroll_adjustments
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_employee_bank_accounts_audit ON hr.employee_bank_accounts;
CREATE TRIGGER trg_employee_bank_accounts_audit
  AFTER INSERT OR UPDATE OR DELETE ON hr.employee_bank_accounts
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_payroll_exports_audit ON nm.payroll_exports;
CREATE TRIGGER trg_payroll_exports_audit
  AFTER INSERT OR UPDATE OR DELETE ON nm.payroll_exports
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

-- ----------------------------------------------------------------------------
-- 8. Seed de parámetros y conceptos
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.seed_payroll_defaults(
  p_tenant_id uuid,
  p_year integer
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_smmlv numeric(14,2);
  v_transport numeric(14,2);
BEGIN
  SELECT smmlv, transport_allowance
    INTO v_smmlv, v_transport
    FROM nm.shift_settings
   WHERE tenant_id = p_tenant_id;

  IF v_smmlv IS NULL THEN
    v_smmlv := 1750905;
    v_transport := 200000;
  END IF;

  INSERT INTO nm.payroll_settings
    (tenant_id, year, smmlv, transport_allowance, uvt)
  VALUES
    (p_tenant_id, p_year, v_smmlv, coalesce(v_transport, 0), 0)
  ON CONFLICT (tenant_id, year) DO NOTHING;

  INSERT INTO nm.payroll_concepts
    (tenant_id, code, name, concept_type, formula_type, base, rate, is_ibc, is_taxable)
  VALUES
    (p_tenant_id, 'SALARIO_BASE', 'Salario base', 'earning', 'system', 'salary', 0, true, true),
    (p_tenant_id, 'RECARGOS', 'Recargos nocturnos y festivos', 'earning', 'system', 'salary', 0, true, true),
    (p_tenant_id, 'HORAS_EXTRA', 'Horas extras', 'earning', 'system', 'salary', 0, true, true),
    (p_tenant_id, 'INCAPACIDAD', 'Incapacidad', 'earning', 'system', 'absence', 0, false, false),
    (p_tenant_id, 'LICENCIA', 'Licencia', 'earning', 'system', 'absence', 0, true, true),
    (p_tenant_id, 'VACACIONES', 'Vacaciones', 'earning', 'system', 'absence', 0, true, true),
    (p_tenant_id, 'PERMISO', 'Permiso', 'earning', 'system', 'absence', 0, true, true),
    (p_tenant_id, 'AUXILIO_TRANSPORTE', 'Auxilio de transporte', 'earning', 'system', 'transport', 0, false, false),
    (p_tenant_id, 'DED_SALUD', 'Salud empleado', 'deduction', 'percentage', 'ibc', 4, false, false),
    (p_tenant_id, 'DED_PENSION', 'Pensión empleado', 'deduction', 'percentage', 'ibc', 4, false, false),
    (p_tenant_id, 'DED_SOLIDARIDAD', 'Fondo de solidaridad', 'deduction', 'percentage', 'ibc', 1, false, false),
    (p_tenant_id, 'APORTE_SALUD_EMPLEADOR', 'Salud empleador', 'employer_contribution', 'percentage', 'ibc', 8.5, false, false),
    (p_tenant_id, 'APORTE_PENSION_EMPLEADOR', 'Pensión empleador', 'employer_contribution', 'percentage', 'ibc', 12, false, false),
    (p_tenant_id, 'APORTE_ARL', 'ARL', 'employer_contribution', 'system', 'ibc', 0, false, false),
    (p_tenant_id, 'APORTE_SENA', 'SENA', 'employer_contribution', 'percentage', 'ibc', 2, false, false),
    (p_tenant_id, 'APORTE_ICBF', 'ICBF', 'employer_contribution', 'percentage', 'ibc', 3, false, false),
    (p_tenant_id, 'APORTE_CAJA', 'Caja de compensación', 'employer_contribution', 'percentage', 'ibc', 4, false, false),
    (p_tenant_id, 'PROV_PRIMA', 'Provisión prima', 'provision', 'percentage', 'ibc', 8.33, false, false),
    (p_tenant_id, 'PROV_CESANTIAS', 'Provisión cesantías', 'provision', 'percentage', 'ibc', 8.33, false, false),
    (p_tenant_id, 'PROV_INTERESES_CESANTIAS', 'Provisión intereses cesantías', 'provision', 'percentage', 'ibc', 1, false, false),
    (p_tenant_id, 'PROV_VACACIONES', 'Provisión vacaciones', 'provision', 'percentage', 'ibc', 4.17, false, false),
    (p_tenant_id, 'RETENCION', 'Retención en la fuente', 'deduction', 'fixed', 'manual', 0, false, false),
    (p_tenant_id, 'OTROS_DEVENGOS', 'Otros devengos', 'earning', 'fixed', 'manual', 0, false, false),
    (p_tenant_id, 'OTROS_DEDUCCIONES', 'Otras deducciones', 'deduction', 'fixed', 'manual', 0, false, false)
  ON CONFLICT (tenant_id, code) DO NOTHING;
END;
$$;

-- Sembrar empresas existentes para el año actual.
DO $$
DECLARE
  v_tenant record;
BEGIN
  FOR v_tenant IN SELECT id FROM core.tenants LOOP
    PERFORM app.seed_payroll_defaults(v_tenant.id, EXTRACT(YEAR FROM current_date)::int);
  END LOOP;
END $$;

COMMIT;
