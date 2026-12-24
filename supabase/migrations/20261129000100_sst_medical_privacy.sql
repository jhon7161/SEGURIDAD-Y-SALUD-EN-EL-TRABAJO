-- ============================================================================
-- VAMOSTIO · Privacidad del expediente médico ocupacional
-- ============================================================================
-- Tres niveles de acceso:
--   sst.medical.read   -> detalle clínico y PDF de toda la empresa.
--   sst.medical.self   -> detalle clínico y PDF del propio trabajador.
--   sst.medical.status -> estado de los exámenes, sin concepto, restricciones
--                         ni documentos clínicos.
--
-- El rol employee solo recibe sst.medical.self. Los demás roles que ya leen
-- SST reciben sst.medical.status. El detalle clínico se reserva a company_admin
-- y sst_manager; una empresa puede ajustarlo desde Roles y permisos.
-- ============================================================================
BEGIN;

INSERT INTO core.permissions (code, module, action, description, scope, is_system)
VALUES
  ('sst.medical.read', 'sst', 'read',
   'Ver el detalle clínico de los exámenes médicos y descargar sus PDF.',
   'tenant', true),
  ('sst.medical.self', 'sst', 'read',
   'Ver el propio expediente médico ocupacional y descargar sus PDF.',
   'tenant', true),
  ('sst.medical.status', 'sst', 'read',
   'Ver el estado de los exámenes médicos sin concepto ni documentos clínicos.',
   'tenant', true)
ON CONFLICT (code) DO UPDATE SET
  module = EXCLUDED.module,
  action = EXCLUDED.action,
  description = EXCLUDED.description,
  scope = EXCLUDED.scope;

-- Las migraciones se ejecutan sin un platform admin autenticado. El trigger
-- exige ese contexto para tocar roles del sistema; se desactiva solo durante
-- estas asignaciones y se reactiva en la misma transacción.
ALTER TABLE core.role_permissions
  DISABLE TRIGGER trg_role_permissions_validate;

-- Estado para todos los roles que ya pueden leer SST, excepto el colaborador.
INSERT INTO core.role_permissions (role_id, permission_code)
SELECT rp.role_id, 'sst.medical.status'
  FROM core.role_permissions rp
  JOIN core.roles r ON r.id = rp.role_id
 WHERE rp.permission_code = 'sst.read'
   AND r.code <> 'employee'
   AND r.deleted_at IS NULL
ON CONFLICT DO NOTHING;

-- Expediente propio para el rol de colaborador.
INSERT INTO core.role_permissions (role_id, permission_code)
SELECT r.id, 'sst.medical.self'
  FROM core.roles r
 WHERE r.code = 'employee'
   AND r.deleted_at IS NULL
ON CONFLICT DO NOTHING;

-- Detalle clínico para el administrador de la empresa y el responsable SST.
-- En una pyme la misma persona puede tener ambos roles; si la empresa separa
-- la gerencia del área SST, puede retirar el permiso desde Roles y permisos.
INSERT INTO core.role_permissions (role_id, permission_code)
SELECT r.id, 'sst.medical.read'
  FROM core.roles r
 WHERE r.code IN ('company_admin', 'sst_manager')
   AND r.deleted_at IS NULL
ON CONFLICT DO NOTHING;

ALTER TABLE core.role_permissions
  ENABLE TRIGGER trg_role_permissions_validate;

CREATE TABLE IF NOT EXISTS sst.medical_access_log (
  id              bigserial PRIMARY KEY,
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  user_id         uuid NOT NULL,
  membership_id   uuid,
  employee_id     uuid,
  exam_id         uuid REFERENCES sst.occupational_exams(id) ON DELETE SET NULL,
  access_kind     text NOT NULL
                  CHECK (access_kind IN ('list', 'exam_detail', 'document')),
  document_kind   text
                  CHECK (document_kind IS NULL OR document_kind IN ('ips', 'recommendations')),
  metadata        jsonb,
  request_id      text,
  occurred_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_medical_access_log_tenant_time
  ON sst.medical_access_log (tenant_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_medical_access_log_employee
  ON sst.medical_access_log (tenant_id, employee_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_medical_access_log_exam
  ON sst.medical_access_log (tenant_id, exam_id, occurred_at DESC);

COMMENT ON TABLE sst.medical_access_log IS
  'Bitácora de consultas al detalle clínico y descargas de PDF de EMO.';

ALTER TABLE sst.medical_access_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS medical_access_log_insert ON sst.medical_access_log;
CREATE POLICY medical_access_log_insert ON sst.medical_access_log
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND user_id = app.current_user_id()
  );

DROP POLICY IF EXISTS medical_access_log_select ON sst.medical_access_log;
CREATE POLICY medical_access_log_select ON sst.medical_access_log
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.medical.read')
  );

DROP POLICY IF EXISTS medical_access_log_platform ON sst.medical_access_log;
CREATE POLICY medical_access_log_platform ON sst.medical_access_log
  FOR ALL USING (app.is_platform_admin());

GRANT SELECT, INSERT ON sst.medical_access_log TO app_backend;
GRANT USAGE, SELECT ON SEQUENCE sst.medical_access_log_id_seq TO app_backend;

COMMIT;
