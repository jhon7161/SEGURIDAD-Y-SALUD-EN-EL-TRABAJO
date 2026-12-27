-- ============================================================================
-- OPTIMUS · Eventos AT/EL, novedades y cuadro de turnos
--
-- - Permite que SST registre novedades aprobadas a nombre de un colaborador
--   (sin documento obligatorio) y que las lea para sincronizar turnos.
-- - Vincula las ausencias generadas desde eventos AT/EL con su registro de
--   gestión (sst_event_id).
-- - Habilita a sst.manage para mantener las ausencias en el cuadro de turnos.
-- ============================================================================
BEGIN;

ALTER TABLE hr.employee_requests
  ADD COLUMN IF NOT EXISTS sst_event_id uuid
    REFERENCES sst.management_records(id) ON DELETE SET NULL;

ALTER TABLE hr.employee_requests
  ALTER COLUMN document_path DROP NOT NULL,
  ALTER COLUMN document_name DROP NOT NULL;

CREATE INDEX IF NOT EXISTS idx_employee_requests_sst_event
  ON hr.employee_requests (tenant_id, sst_event_id)
  WHERE sst_event_id IS NOT NULL AND deleted_at IS NULL;

-- ---------------------------------------------------------------------------
-- SST / revisor puede insertar novedades a nombre de un colaborador.
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS employee_requests_staff_insert ON hr.employee_requests;
CREATE POLICY employee_requests_staff_insert ON hr.employee_requests
  FOR INSERT
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('employee_request.create')
    AND (
      app.has_permission('sst.manage')
      OR app.has_permission('employee_request.review')
    )
    AND app.tenant_write_allowed(tenant_id)
    AND (
      app.has_tenant_wide_access()
      OR app.is_site_accessible(site_id)
    )
    AND status IN ('pending', 'approved')
    AND (
      status = 'pending'
      OR reviewed_by = app.current_user_id()
    )
  );

-- ---------------------------------------------------------------------------
-- SST puede consultar y mantener las novedades vinculadas a turnos/AT-EL.
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS employee_requests_sst_select ON hr.employee_requests;
CREATE POLICY employee_requests_sst_select ON hr.employee_requests
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND (
      app.has_tenant_wide_access()
      OR app.is_site_accessible(site_id)
    )
  );

DROP POLICY IF EXISTS employee_requests_sst_update ON hr.employee_requests;
CREATE POLICY employee_requests_sst_update ON hr.employee_requests
  FOR UPDATE
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
    AND (
      app.has_tenant_wide_access()
      OR app.is_site_accessible(site_id)
    )
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
    AND (
      app.has_tenant_wide_access()
      OR app.is_site_accessible(site_id)
    )
  );

-- ---------------------------------------------------------------------------
-- Las ausencias sincronizadas desde SST también marcan los turnos existentes.
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS shift_assignments_absence_review_update ON nm.shift_assignments;
CREATE POLICY shift_assignments_absence_review_update ON nm.shift_assignments
  FOR UPDATE USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('employee_request.review')
      OR app.has_permission('sst.manage')
    )
    AND app.tenant_write_allowed(tenant_id)
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('employee_request.review')
      OR app.has_permission('sst.manage')
    )
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS shift_assignments_absence_review_select ON nm.shift_assignments;
CREATE POLICY shift_assignments_absence_review_select ON nm.shift_assignments
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('employee_request.review')
      OR app.has_permission('sst.manage')
    )
    AND (
      app.has_tenant_wide_access()
      OR app.is_site_accessible(site_id)
    )
  );

-- ---------------------------------------------------------------------------
-- Sincronización inicial: eventos AT/EL existentes con días de incapacidad
-- generan su ausencia aprobada en el cuadro de turnos (sin duplicar si ya
-- existe una novedad equivalente o un vínculo previo).
-- ---------------------------------------------------------------------------
INSERT INTO hr.employee_requests
  (tenant_id, employee_id, site_id, request_type, subject, description,
   start_date, end_date, document_path, document_name, document_mime,
   document_size, status, reviewed_by, reviewed_at, review_notes,
   incapacity_origin, payment_rule, payment_percentage, sst_event_id)
SELECT
  m.tenant_id,
  m.responsible_employee_id,
  e.site_id,
  'incapacidad',
  left(
    CASE m.metadata->>'event_type'
      WHEN 'EL' THEN 'Incapacidad por enfermedad laboral'
      WHEN 'Incidente' THEN 'Incapacidad por incidente'
      ELSE 'Incapacidad por accidente de trabajo'
    END,
    180
  ),
  m.title,
  m.start_date,
  m.start_date + ((m.metadata->>'lost_days')::int - 1),
  m.evidence_path,
  m.evidence_name,
  CASE WHEN m.evidence_path IS NOT NULL THEN 'application/pdf' ELSE NULL END,
  NULL,
  'approved',
  m.created_by,
  now(),
  'Generada automáticamente desde el evento AT/EL.',
  'arl',
  'arl_100',
  coalesce(ss.arl_pct, 100),
  m.id
FROM sst.management_records m
JOIN hr.employees e
  ON e.id = m.responsible_employee_id
 AND e.tenant_id = m.tenant_id
 AND e.deleted_at IS NULL
LEFT JOIN nm.shift_settings ss ON ss.tenant_id = m.tenant_id
WHERE m.record_type = 'atel'
  AND m.deleted_at IS NULL
  AND m.responsible_employee_id IS NOT NULL
  AND m.start_date IS NOT NULL
  AND coalesce(m.metadata->>'lost_days', '') ~ '^[0-9]+$'
  AND (m.metadata->>'lost_days')::int > 0
  AND NOT EXISTS (
    SELECT 1
      FROM hr.employee_requests er
     WHERE er.tenant_id = m.tenant_id
       AND er.sst_event_id = m.id
       AND er.deleted_at IS NULL
  )
  AND NOT EXISTS (
    SELECT 1
      FROM hr.employee_requests er
     WHERE er.tenant_id = m.tenant_id
       AND er.employee_id = m.responsible_employee_id
       AND er.deleted_at IS NULL
       AND er.status = 'approved'
       AND er.request_type = 'incapacidad'
       AND er.start_date = m.start_date
       AND coalesce(er.end_date, er.start_date) =
           m.start_date + ((m.metadata->>'lost_days')::int - 1)
  );

UPDATE nm.shift_assignments s
   SET status = 'incapacidad',
       absence_type = 'incapacidad',
       absence_request_id = er.id,
       updated_at = now()
  FROM hr.employee_requests er
 WHERE er.tenant_id = s.tenant_id
   AND er.employee_id = s.employee_id
   AND er.sst_event_id IS NOT NULL
   AND er.deleted_at IS NULL
   AND er.status = 'approved'
   AND s.deleted_at IS NULL
   AND s.shift_date BETWEEN er.start_date
                        AND coalesce(er.end_date, er.start_date);

COMMIT;
