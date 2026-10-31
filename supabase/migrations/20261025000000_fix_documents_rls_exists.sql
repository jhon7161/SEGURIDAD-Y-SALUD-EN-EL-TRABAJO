-- ============================================================================
-- VAMOSTIO · Bloque 1 · 32 · Corrige correlación rota en RLS de documentos
-- ==========================================================================
-- Las políticas documents_member_* (migración 27) usaban un EXISTS que
-- correlacionaba la tabla objetivo por su nombre dentro del WITH CHECK:
--   WHERE e.tenant_id = employee_documents.tenant_id
-- En PostgreSQL, durante la evaluación de WITH CHECK de un INSERT/UPDATE, la
-- fila nueva NO es visible como una tupla de la relación, por lo que esa
-- correlación doble siempre devolvía falso y el alta/edición de documentos
-- fallaba con "violates row-level security policy" aunque el usuario tuviera
-- todos los permisos. El tenant ya está garantizado por la FK compuesta
-- fk_employee_documents_tenant_employee (tenant_id, employee_id) -> employees,
-- por lo que esa condición es redundante y se elimina. Se conserva la
-- restricción de sitio (is_site_accessible) para usuarios con alcance sitio.
BEGIN;

DROP POLICY IF EXISTS documents_member_insert ON hr.employee_documents;
CREATE POLICY documents_member_insert ON hr.employee_documents
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('document.create')
    AND app.tenant_write_allowed(tenant_id)
    AND EXISTS (
      SELECT 1 FROM hr.employees e
      WHERE e.id = employee_documents.employee_id
        AND (app.has_tenant_wide_access() OR app.is_site_accessible(e.site_id))
    )
  );

DROP POLICY IF EXISTS documents_member_update ON hr.employee_documents;
CREATE POLICY documents_member_update ON hr.employee_documents
  FOR UPDATE
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('document.create')
    AND app.tenant_write_allowed(tenant_id)
    AND EXISTS (
      SELECT 1 FROM hr.employees e
      WHERE e.id = employee_documents.employee_id
        AND (app.has_tenant_wide_access() OR app.is_site_accessible(e.site_id))
    )
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('document.create')
    AND app.tenant_write_allowed(tenant_id)
    AND EXISTS (
      SELECT 1 FROM hr.employees e
      WHERE e.id = employee_documents.employee_id
        AND (app.has_tenant_wide_access() OR app.is_site_accessible(e.site_id))
    )
  );

DROP POLICY IF EXISTS documents_member_delete ON hr.employee_documents;
CREATE POLICY documents_member_delete ON hr.employee_documents
  FOR DELETE USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('document.delete')
    AND app.tenant_write_allowed(tenant_id)
    AND EXISTS (
      SELECT 1 FROM hr.employees e
      WHERE e.id = employee_documents.employee_id
        AND (app.has_tenant_wide_access() OR app.is_site_accessible(e.site_id))
    )
  );

COMMIT;
