-- Cronómetro reutilizable de documentos: contratos, compromisos, exámenes,
-- cursos, vacunas y otros. Controla vencimientos, gracia de 30 días y bloqueo
-- para asignación de turnos.

CREATE SCHEMA IF NOT EXISTS nm;

DO $$ BEGIN
  CREATE TYPE app.compliance_document_type AS ENUM (
    'contract','commitment','occupational_exam','course','vaccine','other'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE app.compliance_status AS ENUM (
    'valid','expiring','grace','blocked','waived'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS hr.document_compliance (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id     uuid REFERENCES hr.employees(id) ON DELETE CASCADE,
  contract_id     uuid REFERENCES hr.contracts(id) ON DELETE SET NULL,
  document_type   app.compliance_document_type NOT NULL DEFAULT 'other',
  title           text NOT NULL,
  file_path       text,
  issued_at       date,
  expires_at      date,
  grace_ends_at   date,
  status          app.compliance_status NOT NULL DEFAULT 'valid',
  last_uploaded_at timestamptz,
  unlocked_until  date,
  unlocked_by     uuid REFERENCES auth.users(id),
  notes           text,
  created_by      uuid REFERENCES auth.users(id),
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz
);

CREATE INDEX IF NOT EXISTS idx_document_compliance_tenant
  ON hr.document_compliance(tenant_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_document_compliance_employee
  ON hr.document_compliance(employee_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_document_compliance_status
  ON hr.document_compliance(tenant_id, status) WHERE deleted_at IS NULL;

ALTER TABLE hr.document_compliance ENABLE ROW LEVEL SECURITY;

CREATE POLICY document_compliance_member_select ON hr.document_compliance
  FOR SELECT USING (tenant_id = app.current_tenant_id() AND app.has_permission('employee.read'));
CREATE POLICY document_compliance_member_insert ON hr.document_compliance
  FOR INSERT WITH CHECK (tenant_id = app.current_tenant_id() AND app.has_permission('document.create') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY document_compliance_member_update ON hr.document_compliance
  FOR UPDATE USING (tenant_id = app.current_tenant_id() AND app.has_permission('document.create') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY document_compliance_platform_all ON hr.document_compliance
  FOR ALL USING (app.is_platform_admin());

CREATE OR REPLACE FUNCTION app.set_compliance_grace()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.expires_at IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.expires_at IS DISTINCT FROM OLD.expires_at)
     AND NEW.grace_ends_at IS NULL THEN
    NEW.grace_ends_at := NEW.expires_at + 30;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_document_compliance_grace ON hr.document_compliance;
CREATE TRIGGER trg_document_compliance_grace
  BEFORE INSERT OR UPDATE ON hr.document_compliance
  FOR EACH ROW EXECUTE FUNCTION app.set_compliance_grace();

CREATE OR REPLACE FUNCTION app.refresh_compliance_statuses(p_tenant_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  UPDATE hr.document_compliance c
     SET status = CASE
       WHEN c.status = 'waived' THEN 'waived'
       WHEN c.expires_at IS NULL THEN 'valid'
       WHEN c.expires_at > current_date + 30 THEN 'valid'
       WHEN c.expires_at >= current_date THEN 'expiring'
       WHEN c.grace_ends_at IS NOT NULL AND c.grace_ends_at >= current_date THEN 'grace'
       ELSE 'blocked'
     END,
     updated_at = now()
   WHERE c.tenant_id = p_tenant_id
     AND c.deleted_at IS NULL;

  INSERT INTO hr.notifications (tenant_id, recipient_user_id, kind, title, message, entity_type, entity_id)
  SELECT c.tenant_id, e.user_id,
         'compliance.' || c.status,
         CASE c.status
           WHEN 'grace' THEN 'Documento en periodo de gracia'
           WHEN 'blocked' THEN 'Documento vencido: turnos bloqueados'
           ELSE 'Documento próximo a vencer'
         END,
         c.title || ' vence el ' || c.expires_at::text,
         'document_compliance', c.id
    FROM hr.document_compliance c
    JOIN hr.employees e ON e.id = c.employee_id
   WHERE c.tenant_id = p_tenant_id
     AND c.deleted_at IS NULL
     AND c.status IN ('expiring','grace','blocked')
     AND e.user_id IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM hr.notifications n
        WHERE n.entity_id = c.id
          AND n.kind = 'compliance.' || c.status
          AND n.created_at::date = current_date
     );
END $$;

CREATE OR REPLACE FUNCTION app.employee_has_blocked_documents(
  p_tenant_id uuid,
  p_employee_id uuid
) RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM hr.document_compliance c
     WHERE c.tenant_id = p_tenant_id
       AND c.employee_id = p_employee_id
       AND c.deleted_at IS NULL
       AND c.status = 'blocked'
  );
$$;

GRANT EXECUTE ON FUNCTION app.refresh_compliance_statuses(uuid) TO app_backend;
GRANT EXECUTE ON FUNCTION app.employee_has_blocked_documents(uuid, uuid) TO app_backend;

-- Cuadro de turnos (mínimo para aplicar el bloqueo)
CREATE TABLE IF NOT EXISTS nm.shift_assignments (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id     uuid NOT NULL REFERENCES hr.employees(id) ON DELETE CASCADE,
  site_id         uuid REFERENCES core.sites(id) ON DELETE SET NULL,
  shift_date      date NOT NULL,
  start_time      time NOT NULL,
  end_time        time NOT NULL,
  status          text NOT NULL DEFAULT 'scheduled',
  notes           text,
  created_by      uuid REFERENCES auth.users(id),
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz
);

CREATE INDEX IF NOT EXISTS idx_shift_assignments_tenant
  ON nm.shift_assignments(tenant_id, shift_date) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_shift_assignments_employee
  ON nm.shift_assignments(employee_id, shift_date) WHERE deleted_at IS NULL;

ALTER TABLE nm.shift_assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY shift_assignments_member_select ON nm.shift_assignments
  FOR SELECT USING (tenant_id = app.current_tenant_id() AND app.has_permission('nm.shift.manage'));
CREATE POLICY shift_assignments_member_insert ON nm.shift_assignments
  FOR INSERT WITH CHECK (tenant_id = app.current_tenant_id() AND app.has_permission('nm.shift.manage') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY shift_assignments_member_update ON nm.shift_assignments
  FOR UPDATE USING (tenant_id = app.current_tenant_id() AND app.has_permission('nm.shift.manage') AND app.tenant_write_allowed(tenant_id));
CREATE POLICY shift_assignments_platform_all ON nm.shift_assignments
  FOR ALL USING (app.is_platform_admin());
