-- ============================================================================
-- Perfil de auditor del Ministerio del Trabajo y evaluaciones por estándar
-- ============================================================================
BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Permiso específico de auditoría SST
-- ----------------------------------------------------------------------------
INSERT INTO core.permissions (code, module, action, description, scope, is_system)
VALUES (
  'sst.audit',
  'sst',
  'audit',
  'Evaluar estándares SST y dejar hallazgos y recomendaciones como auditor externo.',
  'tenant',
  true
)
ON CONFLICT (code) DO UPDATE SET
  module = EXCLUDED.module,
  action = EXCLUDED.action,
  description = EXCLUDED.description,
  scope = EXCLUDED.scope,
  is_system = EXCLUDED.is_system;

-- El rol auditor ya existe y es asignable solo por el superadministrador.
-- Se transforma en el perfil de auditor del Ministerio: sigue sin poder editar
-- la operación de la empresa, pero puede registrar su evaluación.
UPDATE core.roles
   SET name = 'Auditor del Ministerio del Trabajo',
       description = 'Consulta la evidencia SST y registra evaluaciones y recomendaciones de auditoría sin modificar la operación de la empresa.',
       is_read_only = false,
       updated_at = now()
 WHERE tenant_id IS NULL
   AND code = 'auditor'
   AND deleted_at IS NULL;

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
       AND r.code = 'auditor'
       AND p.code = 'sst.audit'
    ON CONFLICT DO NOTHING;

    PERFORM set_config('app.system_update', '', true);
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 2. Evaluaciones de auditoría por estándar
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.standard_audits (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  standard_code     text NOT NULL REFERENCES sst.standards_catalog(code) ON DELETE CASCADE,
  year              integer NOT NULL CHECK (year BETWEEN 2020 AND 2100),
  auditor_user_id   uuid NOT NULL REFERENCES auth.users(id),
  auditor_name      text NOT NULL,
  auditor_email     text,
  auditor_entity    text NOT NULL DEFAULT 'Ministerio del Trabajo',
  audit_date        date NOT NULL DEFAULT current_date,
  result            text NOT NULL
                    CHECK (result IN ('conforme','conforme_con_observaciones','no_conforme','no_aplica')),
  severity          text CHECK (severity IN ('baja','media','alta','critica')),
  findings          text NOT NULL,
  recommendation    text NOT NULL,
  due_date          date,
  status            text NOT NULL DEFAULT 'issued'
                    CHECK (status IN ('issued','closed')),
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  deleted_at        timestamptz,
  CHECK (status <> 'closed' OR due_date IS NULL OR due_date >= audit_date)
);

CREATE INDEX IF NOT EXISTS idx_standard_audits_standard
  ON sst.standard_audits (tenant_id, standard_code, year, audit_date DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_standard_audits_auditor
  ON sst.standard_audits (auditor_user_id, created_at DESC)
  WHERE deleted_at IS NULL;

-- ----------------------------------------------------------------------------
-- 3. RLS: empresa lee, auditor evalúa, nadie más escribe
-- ----------------------------------------------------------------------------
ALTER TABLE sst.standard_audits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS standard_audits_select ON sst.standard_audits;
CREATE POLICY standard_audits_select ON sst.standard_audits
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (app.has_permission('sst.read') OR app.has_permission('sst.audit'))
  );

DROP POLICY IF EXISTS standard_audits_insert ON sst.standard_audits;
CREATE POLICY standard_audits_insert ON sst.standard_audits
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.audit')
    AND auditor_user_id = app.current_user_id()
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS standard_audits_update ON sst.standard_audits;
CREATE POLICY standard_audits_update ON sst.standard_audits
  FOR UPDATE USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.audit')
    AND (auditor_user_id = app.current_user_id() OR app.is_platform_admin())
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.audit')
    AND (auditor_user_id = app.current_user_id() OR app.is_platform_admin())
  );

DROP POLICY IF EXISTS standard_audits_delete ON sst.standard_audits;
CREATE POLICY standard_audits_delete ON sst.standard_audits
  FOR DELETE USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.audit')
    AND (auditor_user_id = app.current_user_id() OR app.is_platform_admin())
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON sst.standard_audits TO app_backend;

-- ----------------------------------------------------------------------------
-- 4. Triggers de actualización y bitácora
-- ----------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_standard_audits_touch ON sst.standard_audits;
CREATE TRIGGER trg_standard_audits_touch
  BEFORE UPDATE ON sst.standard_audits
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_standard_audits_audit ON sst.standard_audits;
CREATE TRIGGER trg_standard_audits_audit
  AFTER INSERT OR UPDATE OR DELETE ON sst.standard_audits
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

COMMIT;
