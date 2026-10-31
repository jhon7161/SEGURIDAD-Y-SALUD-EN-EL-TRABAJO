-- ============================================================================
-- OPTIMUS · Jurídica: tipos de contrato, vencimientos y bloqueo de turnos
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Tipos de contrato configurables por empresa
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS hr.contract_types (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  code              text NOT NULL,
  name              text NOT NULL,
  category          text NOT NULL DEFAULT 'laboral'
                    CHECK (category IN (
                      'laboral',
                      'prestacion_servicios',
                      'tercerizada',
                      'aprendizaje',
                      'otro'
                    )),
  requires_end_date boolean NOT NULL DEFAULT true,
  max_term_months   integer CHECK (max_term_months IS NULL OR max_term_months > 0),
  is_system         boolean NOT NULL DEFAULT false,
  is_active         boolean NOT NULL DEFAULT true,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  created_by        uuid REFERENCES auth.users(id),
  updated_by        uuid REFERENCES auth.users(id),
  deleted_at        timestamptz,
  UNIQUE (tenant_id, code)
);

CREATE INDEX IF NOT EXISTS idx_contract_types_tenant
  ON hr.contract_types (tenant_id, is_active)
  WHERE deleted_at IS NULL;

ALTER TABLE hr.contract_types ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS contract_types_member_select ON hr.contract_types;
CREATE POLICY contract_types_member_select ON hr.contract_types
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('contract.read')
      OR app.has_permission('employee.read')
    )
  );

DROP POLICY IF EXISTS contract_types_member_write ON hr.contract_types;
CREATE POLICY contract_types_member_write ON hr.contract_types
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('contract.update')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('contract.update')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS contract_types_platform_all ON hr.contract_types;
CREATE POLICY contract_types_platform_all ON hr.contract_types
  FOR ALL USING (app.is_platform_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON hr.contract_types TO app_backend;

-- Semilla de tipos base para las empresas existentes y las nuevas.
CREATE OR REPLACE FUNCTION app.seed_contract_types(p_tenant_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  INSERT INTO hr.contract_types
    (tenant_id, code, name, category, requires_end_date, is_system)
  VALUES
    (p_tenant_id, 'indefinido', 'Contrato indefinido', 'laboral', false, true),
    (p_tenant_id, 'fijo', 'Contrato a término fijo', 'laboral', true, true),
    (p_tenant_id, 'obra_labor', 'Contrato por obra o labor', 'laboral', true, true),
    (p_tenant_id, 'aprendizaje', 'Contrato de aprendizaje', 'aprendizaje', true, true),
    (p_tenant_id, 'prestacion_servicios', 'Prestación de servicios · OPS', 'prestacion_servicios', true, true),
    (p_tenant_id, 'practicante', 'Practicante', 'aprendizaje', true, true),
    (p_tenant_id, 'tercerizada', 'Empresa tercerizada', 'tercerizada', true, true)
  ON CONFLICT (tenant_id, code) DO NOTHING;
$$;

GRANT EXECUTE ON FUNCTION app.seed_contract_types(uuid) TO app_backend;

CREATE OR REPLACE FUNCTION app.trg_seed_contract_types()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM app.seed_contract_types(NEW.id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_seed_contract_types ON core.tenants;
CREATE TRIGGER trg_seed_contract_types
  AFTER INSERT ON core.tenants
  FOR EACH ROW EXECUTE FUNCTION app.trg_seed_contract_types();

SELECT app.seed_contract_types(id) FROM core.tenants;

-- ---------------------------------------------------------------------------
-- 2. Datos contractuales adicionales
-- ---------------------------------------------------------------------------
ALTER TABLE hr.contracts
  ADD COLUMN IF NOT EXISTS contract_type_code text,
  ADD COLUMN IF NOT EXISTS provider_name text,
  ADD COLUMN IF NOT EXISTS provider_nit text,
  ADD COLUMN IF NOT EXISTS provider_contact text,
  ADD COLUMN IF NOT EXISTS alert_days integer NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS correction_days integer NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS correction_deadline date,
  ADD COLUMN IF NOT EXISTS correction_status text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS last_correction_at timestamptz,
  ADD COLUMN IF NOT EXISTS legal_notes text;

UPDATE hr.contracts
   SET contract_type_code = contract_type::text
 WHERE contract_type_code IS NULL;

UPDATE hr.contracts
   SET correction_deadline = end_date + correction_days
 WHERE end_date IS NOT NULL AND correction_deadline IS NULL;

ALTER TABLE hr.contracts
  ALTER COLUMN contract_type_code SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'contracts_type_code_fk'
       AND conrelid = 'hr.contracts'::regclass
  ) THEN
    ALTER TABLE hr.contracts
      ADD CONSTRAINT contracts_type_code_fk
      FOREIGN KEY (tenant_id, contract_type_code)
      REFERENCES hr.contract_types (tenant_id, code);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'contracts_alert_days_check'
       AND conrelid = 'hr.contracts'::regclass
  ) THEN
    ALTER TABLE hr.contracts
      ADD CONSTRAINT contracts_alert_days_check
      CHECK (alert_days BETWEEN 0 AND 365);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'contracts_correction_days_check'
       AND conrelid = 'hr.contracts'::regclass
  ) THEN
    ALTER TABLE hr.contracts
      ADD CONSTRAINT contracts_correction_days_check
      CHECK (correction_days BETWEEN 0 AND 365);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'contracts_correction_status_check'
       AND conrelid = 'hr.contracts'::regclass
  ) THEN
    ALTER TABLE hr.contracts
      ADD CONSTRAINT contracts_correction_status_check
      CHECK (correction_status IN ('none', 'pending', 'corrected', 'exhausted'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_contracts_tenant_end_date
  ON hr.contracts (tenant_id, end_date)
  WHERE deleted_at IS NULL;

-- Compatibilidad con altas heredadas: completa el código desde el enum.
CREATE OR REPLACE FUNCTION app.set_contract_type_code()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.contract_type_code IS NULL OR NEW.contract_type_code = '' THEN
    NEW.contract_type_code := NEW.contract_type::text;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_set_contract_type_code ON hr.contracts;
CREATE TRIGGER trg_set_contract_type_code
  BEFORE INSERT OR UPDATE OF contract_type ON hr.contracts
  FOR EACH ROW EXECUTE FUNCTION app.set_contract_type_code();

CREATE OR REPLACE FUNCTION app.set_contract_correction_deadline()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.end_date IS NOT NULL
     AND (
       TG_OP = 'INSERT'
       OR NEW.end_date IS DISTINCT FROM OLD.end_date
       OR NEW.correction_days IS DISTINCT FROM OLD.correction_days
     ) THEN
    NEW.correction_deadline := NEW.end_date + NEW.correction_days;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_set_contract_correction_deadline ON hr.contracts;
CREATE TRIGGER trg_set_contract_correction_deadline
  BEFORE INSERT OR UPDATE OF end_date, correction_days ON hr.contracts
  FOR EACH ROW EXECUTE FUNCTION app.set_contract_correction_deadline();

-- ---------------------------------------------------------------------------
-- 3. Regla de bloqueo del cuadro de turnos
--    Solo evalúa el contrato más reciente del colaborador.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.employee_contract_blocked(p_employee_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  WITH latest AS (
    SELECT c.end_date, c.correction_status, c.correction_deadline,
           c.correction_days
      FROM hr.contracts c
     WHERE c.tenant_id = app.current_tenant_id()
       AND c.employee_id = p_employee_id
       AND c.deleted_at IS NULL
       AND c.status IN ('active', 'expired')
     ORDER BY c.start_date DESC, c.created_at DESC
     LIMIT 1
  )
  SELECT COALESCE((
    SELECT
      CASE
        WHEN end_date IS NULL THEN false
        WHEN end_date >= current_date THEN false
        WHEN correction_status = 'corrected' THEN false
        WHEN correction_status = 'exhausted' THEN true
        WHEN COALESCE(correction_deadline, end_date + correction_days) < current_date THEN true
        ELSE false
      END
    FROM latest
  ), false);
$$;

GRANT EXECUTE ON FUNCTION app.employee_contract_blocked(uuid) TO app_backend;

COMMIT;
