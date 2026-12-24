-- ============================================================================
-- VAMOSTIO · Ajustes de Cumplimiento anual, convivencia y PESV
-- - Tipo de reunión (ordinaria/extraordinaria) en comités.
-- - Acceso a casos confidenciales: permiso + membresía/gestión.
-- - Edición de obligaciones por el responsable asignado.
-- - Triaje de reportes del canal confidencial de acoso sexual.
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Reuniones ordinarias y extraordinarias en comités
-- ---------------------------------------------------------------------------
ALTER TABLE sst.committee_meetings
  ADD COLUMN IF NOT EXISTS meeting_type text NOT NULL DEFAULT 'ordinary';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM pg_constraint
     WHERE conname = 'committee_meetings_type_check'
       AND conrelid = 'sst.committee_meetings'::regclass
  ) THEN
    ALTER TABLE sst.committee_meetings
      ADD CONSTRAINT committee_meetings_type_check
      CHECK (meeting_type IN ('ordinary', 'extraordinary'));
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 2. Acceso a casos de convivencia: permiso + (membresía del comité o gestión)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.can_access_convivencia_cases()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    app.has_permission('convivencia.case.read')
    AND (
      EXISTS (
        SELECT 1
          FROM sst.committee_members cm
          JOIN sst.committees c ON c.id = cm.committee_id
         WHERE cm.tenant_id = app.current_tenant_id()
           AND cm.employee_id = app.current_employee_id()
           AND cm.is_active = true
           AND c.type = 'convivencia'::sst.committee_type
           AND c.deleted_at IS NULL
      )
      OR app.has_permission('sst.manage')
      OR app.has_permission('compliance.close')
    );
$$;

DROP POLICY IF EXISTS compliance_convivencia_cases_select ON compliance.convivencia_cases;
CREATE POLICY compliance_convivencia_cases_select ON compliance.convivencia_cases
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND deleted_at IS NULL
    AND app.can_access_convivencia_cases()
  );

DROP POLICY IF EXISTS compliance_convivencia_cases_write ON compliance.convivencia_cases;
CREATE POLICY compliance_convivencia_cases_write ON compliance.convivencia_cases
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND app.can_access_convivencia_cases()
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND app.can_access_convivencia_cases()
  );

-- ---------------------------------------------------------------------------
-- 3. Obligaciones: el responsable asignado puede actualizar su avance
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS compliance_instances_update ON compliance.instances;
CREATE POLICY compliance_instances_update ON compliance.instances
  FOR UPDATE USING (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND (
      app.has_permission('compliance.manage')
      OR app.has_permission('compliance.close')
      OR responsible_user_id = app.current_user_id()
      OR responsible_employee_id = app.current_employee_id()
    )
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND (
      app.has_permission('compliance.manage')
      OR app.has_permission('compliance.close')
      OR responsible_user_id = app.current_user_id()
      OR responsible_employee_id = app.current_employee_id()
    )
  );

-- ---------------------------------------------------------------------------
-- 4. Canal confidencial de acoso sexual: triaje por dirección/TH
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS compliance_sexual_harassment_update ON compliance.sexual_harassment_reports;
CREATE POLICY compliance_sexual_harassment_update ON compliance.sexual_harassment_reports
  FOR UPDATE USING (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND app.has_permission('compliance.close')
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.tenant_write_allowed(tenant_id)
    AND app.has_permission('compliance.close')
  );

-- ---------------------------------------------------------------------------
-- 5. Permisos al rol de la API
-- ---------------------------------------------------------------------------
GRANT EXECUTE ON FUNCTION app.can_access_convivencia_cases() TO app_backend;

COMMIT;
