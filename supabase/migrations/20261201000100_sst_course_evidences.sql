-- Evidencias de cursos obligatorios por persona (por ejemplo, curso de 50
-- horas del estándar 1.2.3). La lista de personas se calcula desde el
-- responsable SST vigente, los comités y las responsabilidades; esta tabla
-- guarda únicamente el certificado cargado y su revisión por SST.
CREATE TABLE IF NOT EXISTS sst.course_evidences (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id        uuid NOT NULL REFERENCES hr.employees(id) ON DELETE CASCADE,
  course_code        text NOT NULL DEFAULT '1.2.3',
  course_name        text NOT NULL DEFAULT 'Curso de 50 horas',
  status             text NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending', 'uploaded', 'approved', 'rejected')),
  file_path          text,
  file_name          text,
  issued_at          date,
  expires_at         date,
  certificate_number text,
  hours              integer CHECK (hours IS NULL OR hours > 0),
  uploaded_by        uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  uploaded_at        timestamptz,
  approved_by        uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at        timestamptz,
  review_notes       text,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, employee_id, course_code)
);

CREATE INDEX IF NOT EXISTS idx_course_evidences_tenant
  ON sst.course_evidences (tenant_id, course_code, status)
  WHERE status <> 'pending';

ALTER TABLE sst.course_evidences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS course_evidences_select ON sst.course_evidences;
CREATE POLICY course_evidences_select ON sst.course_evidences
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('sst.read')
      OR app.has_permission('sst.manage')
      OR employee_id = app.current_employee_id()
    )
  );

DROP POLICY IF EXISTS course_evidences_manage ON sst.course_evidences;
CREATE POLICY course_evidences_manage ON sst.course_evidences
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS course_evidences_self_insert ON sst.course_evidences;
CREATE POLICY course_evidences_self_insert ON sst.course_evidences
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND employee_id = app.current_employee_id()
    AND app.tenant_write_allowed(tenant_id)
    AND status = 'uploaded'
    AND approved_by IS NULL
    AND approved_at IS NULL
  );

DROP POLICY IF EXISTS course_evidences_self_update ON sst.course_evidences;
CREATE POLICY course_evidences_self_update ON sst.course_evidences
  FOR UPDATE USING (
    tenant_id = app.current_tenant_id()
    AND employee_id = app.current_employee_id()
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND employee_id = app.current_employee_id()
    AND app.tenant_write_allowed(tenant_id)
    AND status = 'uploaded'
    AND approved_by IS NULL
    AND approved_at IS NULL
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON sst.course_evidences TO app_backend;

DROP TRIGGER IF EXISTS trg_course_evidences_touch ON sst.course_evidences;
CREATE TRIGGER trg_course_evidences_touch
  BEFORE UPDATE ON sst.course_evidences
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

-- El colaborador puede leer su propia designación y sus propias
-- responsabilidades para ver el curso que le corresponde.
DROP POLICY IF EXISTS sst_responsibles_self_select ON sst.sst_responsibles;
CREATE POLICY sst_responsibles_self_select ON sst.sst_responsibles
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND employee_id = app.current_employee_id()
  );

DROP POLICY IF EXISTS responsibility_self_read ON sst.responsibility_assignments;
CREATE POLICY responsibility_self_read ON sst.responsibility_assignments
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND employee_id = app.current_employee_id()
  );

COMMENT ON TABLE sst.course_evidences IS
  'Certificados de cursos obligatorios por colaborador, con carga propia y aprobación del responsable SST.';
COMMENT ON COLUMN sst.course_evidences.status IS
  'pending: sin certificado; uploaded: en revisión; approved: aprobado por SST; rejected: devuelto para corregir.';
