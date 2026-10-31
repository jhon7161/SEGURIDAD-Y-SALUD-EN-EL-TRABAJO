-- Módulo de gestión contractual y seguridad social.
-- Sincroniza inicio/fin de contrato con afiliaciones EPS, ARL, pensión y caja.

DO $$ BEGIN
  CREATE TYPE app.affiliation_entity AS ENUM ('eps','arl','pension','compensation_fund');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE app.affiliation_status AS ENUM (
    'scheduled','active','pending_disaffiliation','terminated','rejected'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS hr.social_security_affiliations (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id       uuid NOT NULL REFERENCES hr.employees(id) ON DELETE CASCADE,
  contract_id       uuid REFERENCES hr.contracts(id) ON DELETE CASCADE,
  entity_type       app.affiliation_entity NOT NULL,
  entity_name       text,
  affiliation_number text,
  start_date        date,
  end_date          date,
  status            app.affiliation_status NOT NULL DEFAULT 'scheduled',
  disaffiliation_due_date date,
  document_path     text,
  notes             text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  deleted_at        timestamptz,
  UNIQUE (contract_id, entity_type)
);

CREATE INDEX IF NOT EXISTS idx_affiliations_tenant
  ON hr.social_security_affiliations(tenant_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_affiliations_employee
  ON hr.social_security_affiliations(employee_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_affiliations_status
  ON hr.social_security_affiliations(tenant_id, status) WHERE deleted_at IS NULL;

ALTER TABLE hr.social_security_affiliations ENABLE ROW LEVEL SECURITY;

CREATE POLICY affiliations_member_select ON hr.social_security_affiliations
  FOR SELECT USING (tenant_id = app.current_tenant_id() AND app.has_permission('employee.read'));
CREATE POLICY affiliations_member_insert ON hr.social_security_affiliations
  FOR INSERT WITH CHECK (tenant_id = app.current_tenant_id() AND app.has_permission('employee.update') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY affiliations_member_update ON hr.social_security_affiliations
  FOR UPDATE USING (tenant_id = app.current_tenant_id() AND app.has_permission('employee.update') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY affiliations_platform_all ON hr.social_security_affiliations
  FOR ALL USING (app.is_platform_admin());

CREATE OR REPLACE FUNCTION app.sync_contract_affiliations(p_contract_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_contract hr.contracts%ROWTYPE;
  v_entity app.affiliation_entity;
  v_status app.affiliation_status;
  v_end date;
BEGIN
  SELECT * INTO v_contract FROM hr.contracts
   WHERE id = p_contract_id AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  v_end := v_contract.end_date;
  IF v_contract.status IN ('terminated','expired') OR (v_end IS NOT NULL AND v_end < current_date) THEN
    v_status := 'pending_disaffiliation';
  ELSIF v_contract.start_date > current_date THEN
    v_status := 'scheduled';
  ELSE
    v_status := 'active';
  END IF;

  FOREACH v_entity IN ARRAY ARRAY['eps','arl','pension','compensation_fund']::app.affiliation_entity[]
  LOOP
    INSERT INTO hr.social_security_affiliations (
      tenant_id, employee_id, contract_id, entity_type,
      start_date, end_date, status, disaffiliation_due_date
    ) VALUES (
      v_contract.tenant_id, v_contract.employee_id, v_contract.id, v_entity,
      v_contract.start_date, v_end, v_status,
      CASE WHEN v_status = 'pending_disaffiliation' THEN v_end ELSE NULL END
    )
    ON CONFLICT (contract_id, entity_type) DO UPDATE
      SET start_date = EXCLUDED.start_date,
          end_date = EXCLUDED.end_date,
          status = CASE
            WHEN hr.social_security_affiliations.status = 'terminated' THEN 'terminated'
            ELSE EXCLUDED.status
          END,
          disaffiliation_due_date = EXCLUDED.disaffiliation_due_date,
          updated_at = now();
  END LOOP;

  IF v_status = 'pending_disaffiliation' THEN
    INSERT INTO hr.notifications (tenant_id, recipient_user_id, kind, title, message, entity_type, entity_id)
    SELECT DISTINCT v_contract.tenant_id, m.user_id,
           'affiliation.pending_disaffiliation',
           'Desafiliación de seguridad social pendiente',
           'El contrato del colaborador terminó el ' || COALESCE(v_end::text, 'hoy') ||
           '. Gestiona la desafiliación inmediata de EPS, ARL, pensión y caja.',
           'contract', v_contract.id
      FROM core.memberships m
      JOIN core.membership_roles mr ON mr.membership_id = m.id
      JOIN core.roles r ON r.id = mr.role_id
     WHERE m.tenant_id = v_contract.tenant_id
       AND m.status = 'active'
       AND m.deleted_at IS NULL
       AND r.code IN ('company_admin','th_manager','hr_manager')
       AND NOT EXISTS (
         SELECT 1 FROM hr.notifications n
          WHERE n.entity_id = v_contract.id
            AND n.kind = 'affiliation.pending_disaffiliation'
            AND n.created_at::date = current_date
       );
  END IF;
END $$;

GRANT EXECUTE ON FUNCTION app.sync_contract_affiliations(uuid) TO app_backend;

CREATE OR REPLACE FUNCTION app.on_contract_affiliation_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM app.sync_contract_affiliations(NEW.id);
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_contracts_affiliation_sync ON hr.contracts;
CREATE TRIGGER trg_contracts_affiliation_sync
  AFTER INSERT OR UPDATE OF start_date, end_date, status ON hr.contracts
  FOR EACH ROW EXECUTE FUNCTION app.on_contract_affiliation_change();

-- Sincronizar contratos existentes.
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT id FROM hr.contracts WHERE deleted_at IS NULL LOOP
    PERFORM app.sync_contract_affiliations(r.id);
  END LOOP;
END $$;
