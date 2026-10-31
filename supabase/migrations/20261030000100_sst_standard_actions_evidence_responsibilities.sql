-- ============================================================================
-- VAMOSTIO · Estándares SST accionables
-- Responsables, evidencias firmadas, custodia y enlaces a módulos
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Metadatos de acción por estándar
-- ---------------------------------------------------------------------------
ALTER TABLE sst.standards_catalog
  ADD COLUMN IF NOT EXISTS action_path text,
  ADD COLUMN IF NOT EXISTS action_label text,
  ADD COLUMN IF NOT EXISTS evidence_kind text NOT NULL DEFAULT 'module';

-- Enlaces por defecto: abrir el estándar en la autoevaluación.
UPDATE sst.standards_catalog
   SET action_path = '/app/sst/autoevaluacion?standard=' || code,
       action_label = 'Ver estándar',
       evidence_kind = 'module';

UPDATE sst.standards_catalog SET
  action_path = '/app/sst/estandares',
  action_label = 'Gestionar responsables',
  evidence_kind = 'responsibility',
  module_hint = 'Responsables, gerente y responsabilidades de todos los trabajadores.'
 WHERE code IN ('1.1.1', '1.1.2');

UPDATE sst.standards_catalog SET
  action_path = '/app/afiliaciones',
  action_label = 'Abrir afiliaciones',
  module_hint = 'Afiliaciones de seguridad social.'
 WHERE code = '1.1.4';

UPDATE sst.standards_catalog SET
  action_path = '/app/comites',
  action_label = 'Abrir comités',
  evidence_kind = 'committee',
  module_hint = 'Comités y elecciones vigentes.'
 WHERE code IN ('1.1.6', '1.1.8', '6.1.4');

UPDATE sst.standards_catalog SET
  action_path = '/app/colaboradores',
  action_label = 'Abrir colaboradores',
  module_hint = 'Datos sociodemográficos y caracterización.'
 WHERE code = '3.1.1';

UPDATE sst.standards_catalog SET
  action_path = '/app/emo',
  action_label = 'Abrir EMO',
  module_hint = 'EMO, recomendaciones y custodia de historias clínicas.'
 WHERE code IN ('3.1.2', '3.1.3', '3.1.4', '3.1.5', '3.1.6', '3.2.1', '3.2.2', '3.2.3', '3.3.1', '3.3.2', '3.3.3', '3.3.4', '3.3.5', '3.3.6');

UPDATE sst.standards_catalog SET
  action_path = '/app/sst/riesgos',
  action_label = 'Abrir GTC 45',
  module_hint = 'Matriz de peligros y controles GTC 45.'
 WHERE code IN ('4.1.1', '4.1.2', '4.1.3', '4.2.1', '4.2.2', '4.2.3');

UPDATE sst.standards_catalog SET
  action_path = '/app/higiene',
  action_label = 'Abrir higiene',
  module_hint = 'Higiene ocupacional, mediciones y alertas.'
 WHERE code IN ('4.1.4', '4.2.4', '4.2.5');

UPDATE sst.standards_catalog SET
  action_path = '/app/sst/epp',
  action_label = 'Abrir EPP',
  module_hint = 'EPP, inventario, compras y presupuesto.'
 WHERE code = '4.2.6';

UPDATE sst.standards_catalog SET
  action_path = '/app/sst/epp',
  action_label = 'Abrir presupuesto',
  module_hint = 'Presupuesto y compras SST.'
 WHERE code = '1.1.3';

UPDATE sst.standards_catalog SET
  evidence_kind = 'document',
  action_label = 'Cargar política firmada',
  module_hint = 'Política SST firmada, fechada y publicada.'
 WHERE code = '2.1.1';

UPDATE sst.standards_catalog SET
  evidence_kind = 'document',
  action_label = 'Cargar custodia IPS',
  module_hint = 'Documento firmado por la IPS que custodia las historias clínicas.'
 WHERE code = '3.1.5';

UPDATE sst.standards_catalog
   SET auto_rule = 'responsibility_sst'
 WHERE code = '1.1.1';

UPDATE sst.standards_catalog
   SET auto_rule = 'responsibility_matrix'
 WHERE code = '1.1.2';

UPDATE sst.standards_catalog
   SET auto_rule = 'sst_policy'
 WHERE code = '2.1.1';

UPDATE sst.standards_catalog
   SET auto_rule = 'clinical_history_custody'
 WHERE code = '3.1.5';

-- ---------------------------------------------------------------------------
-- 2. Evidencias firmadas por estándar
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.standard_evidence (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  standard_code  text NOT NULL,
  title          text NOT NULL,
  entity_name    text,
  file_path      text NOT NULL,
  file_name      text,
  mime_type      text NOT NULL DEFAULT 'application/pdf',
  signed_date    date,
  notes          text,
  uploaded_by    uuid REFERENCES auth.users(id),
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  deleted_at     timestamptz
);

CREATE INDEX IF NOT EXISTS idx_standard_evidence_tenant
  ON sst.standard_evidence (tenant_id, standard_code)
  WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------------------
-- 3. Responsabilidades SST
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.responsibility_assignments (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  standard_code  text,
  audience       text NOT NULL
                 CHECK (audience IN ('sst_responsible', 'manager', 'all_workers', 'standard', 'other')),
  user_id        uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  employee_id    uuid REFERENCES hr.employees(id) ON DELETE SET NULL,
  position_id    uuid REFERENCES core.positions(id) ON DELETE SET NULL,
  responsibility text NOT NULL,
  evidence_path  text,
  signed_date    date,
  status         text NOT NULL DEFAULT 'active'
                 CHECK (status IN ('active', 'inactive')),
  created_by     uuid REFERENCES auth.users(id),
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  deleted_at     timestamptz,
  CHECK (audience <> 'standard' OR standard_code IS NOT NULL),
  CHECK (length(btrim(responsibility)) >= 5)
);

CREATE INDEX IF NOT EXISTS idx_responsibility_tenant
  ON sst.responsibility_assignments (tenant_id, audience, standard_code)
  WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------------------
-- 4. RLS, permisos, triggers
-- ---------------------------------------------------------------------------
ALTER TABLE sst.standard_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.responsibility_assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY standard_evidence_read ON sst.standard_evidence
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.read')
  );
CREATE POLICY standard_evidence_write ON sst.standard_evidence
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

CREATE POLICY responsibility_read ON sst.responsibility_assignments
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.read')
  );
CREATE POLICY responsibility_write ON sst.responsibility_assignments
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON sst.standard_evidence TO app_backend;
GRANT SELECT, INSERT, UPDATE, DELETE ON sst.responsibility_assignments TO app_backend;

DROP TRIGGER IF EXISTS trg_standard_evidence_touch ON sst.standard_evidence;
CREATE TRIGGER trg_standard_evidence_touch
  BEFORE UPDATE ON sst.standard_evidence
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_responsibility_touch ON sst.responsibility_assignments;
CREATE TRIGGER trg_responsibility_touch
  BEFORE UPDATE ON sst.responsibility_assignments
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_standard_evidence_audit ON sst.standard_evidence;
CREATE TRIGGER trg_standard_evidence_audit
  AFTER INSERT OR UPDATE OR DELETE ON sst.standard_evidence
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_responsibility_audit ON sst.responsibility_assignments;
CREATE TRIGGER trg_responsibility_audit
  AFTER INSERT OR UPDATE OR DELETE ON sst.responsibility_assignments
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

COMMIT;
