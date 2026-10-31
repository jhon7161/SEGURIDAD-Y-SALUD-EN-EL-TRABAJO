-- ============================================================================
-- VAMOSTIO · Bloque 1 · 27 · Integridad tenant HR y permisos por operación
-- ==========================================================================
BEGIN;

-- Añade llaves tenant-compuestas para que una referencia válida también
-- pertenezca a la misma empresa, incluso si se omiten triggers/RLS.
ALTER TABLE core.sites
  ADD CONSTRAINT uq_sites_tenant_id_id UNIQUE (tenant_id, id);

ALTER TABLE core.areas
  ADD CONSTRAINT fk_areas_tenant_site
    FOREIGN KEY (tenant_id, site_id)
    REFERENCES core.sites (tenant_id, id)
    ON DELETE CASCADE;


ALTER TABLE hr.employees
  ADD CONSTRAINT uq_employees_tenant_id_id UNIQUE (tenant_id, id),
  ADD CONSTRAINT fk_employees_tenant_site
    FOREIGN KEY (tenant_id, site_id)
    REFERENCES core.sites (tenant_id, id)
    ON DELETE RESTRICT;

-- Replace the legacy site-only FK with the tenant-scoped relationship above.
ALTER TABLE hr.employees
  DROP CONSTRAINT employees_site_id_fkey;

ALTER TABLE hr.employee_sites
  ADD CONSTRAINT fk_employee_sites_tenant_employee
    FOREIGN KEY (tenant_id, employee_id)
    REFERENCES hr.employees (tenant_id, id)
    ON DELETE CASCADE,
  ADD CONSTRAINT fk_employee_sites_tenant_site
    FOREIGN KEY (tenant_id, site_id)
    REFERENCES core.sites (tenant_id, id)
    ON DELETE CASCADE;

ALTER TABLE hr.employee_documents
  ADD CONSTRAINT fk_employee_documents_tenant_employee
    FOREIGN KEY (tenant_id, employee_id)
    REFERENCES hr.employees (tenant_id, id)
    ON DELETE CASCADE;

ALTER TABLE hr.contracts
  ADD CONSTRAINT fk_contracts_tenant_employee
    FOREIGN KEY (tenant_id, employee_id)
    REFERENCES hr.employees (tenant_id, id)
    ON DELETE RESTRICT,
  ADD CONSTRAINT fk_contracts_tenant_site
    FOREIGN KEY (tenant_id, site_id)
    REFERENCES core.sites (tenant_id, id)
    ON DELETE RESTRICT;

-- RLS policies for employee-site assignments: no FOR ALL write permission.
DROP POLICY IF EXISTS employee_sites_member_write ON hr.employee_sites;
CREATE POLICY employee_sites_member_insert ON hr.employee_sites
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('employee.update')
    AND app.tenant_write_allowed(tenant_id)
    AND (app.has_tenant_wide_access() OR app.is_site_accessible(site_id))
  );
CREATE POLICY employee_sites_member_update ON hr.employee_sites
  FOR UPDATE
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('employee.update')
    AND app.tenant_write_allowed(tenant_id)
    AND (app.has_tenant_wide_access() OR app.is_site_accessible(site_id))
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('employee.update')
    AND app.tenant_write_allowed(tenant_id)
    AND (app.has_tenant_wide_access() OR app.is_site_accessible(site_id))
  );
CREATE POLICY employee_sites_member_delete ON hr.employee_sites
  FOR DELETE USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('employee.update')
    AND app.tenant_write_allowed(tenant_id)
    AND (app.has_tenant_wide_access() OR app.is_site_accessible(site_id))
  );

-- document.create autoriza solo cargas; document.delete es independiente.
DROP POLICY IF EXISTS documents_member_write ON hr.employee_documents;
CREATE POLICY documents_member_insert ON hr.employee_documents
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('document.create')
    AND app.tenant_write_allowed(tenant_id)
    AND EXISTS (
      SELECT 1 FROM hr.employees e
      WHERE e.tenant_id = employee_documents.tenant_id
        AND e.id = employee_documents.employee_id
        AND (app.has_tenant_wide_access() OR app.is_site_accessible(e.site_id))
    )
  );
CREATE POLICY documents_member_update ON hr.employee_documents
  FOR UPDATE
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('document.create')
    AND app.tenant_write_allowed(tenant_id)
    AND EXISTS (
      SELECT 1 FROM hr.employees e
      WHERE e.tenant_id = employee_documents.tenant_id
        AND e.id = employee_documents.employee_id
        AND (app.has_tenant_wide_access() OR app.is_site_accessible(e.site_id))
    )
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('document.create')
    AND app.tenant_write_allowed(tenant_id)
    AND EXISTS (
      SELECT 1 FROM hr.employees e
      WHERE e.tenant_id = employee_documents.tenant_id
        AND e.id = employee_documents.employee_id
        AND (app.has_tenant_wide_access() OR app.is_site_accessible(e.site_id))
    )
  );
CREATE POLICY documents_member_delete ON hr.employee_documents
  FOR DELETE USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('document.delete')
    AND app.tenant_write_allowed(tenant_id)
    AND EXISTS (
      SELECT 1 FROM hr.employees e
      WHERE e.tenant_id = employee_documents.tenant_id
        AND e.id = employee_documents.employee_id
        AND (app.has_tenant_wide_access() OR app.is_site_accessible(e.site_id))
    )
  );

-- Contract rows are not hard-deleted by tenant members. Termination is a
-- status change and is governed by contract.terminate at the API/domain layer.
-- Storage operations use tenant/site folders plus operation-specific rights.
DROP POLICY IF EXISTS vamostio_employee_docs_write ON storage.objects;
CREATE POLICY vamostio_employee_docs_insert ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (
    bucket_id = 'employee-documents'
    AND (storage.foldername(name))[1] = (auth.jwt() ->> 'tenant_id')
    AND ((auth.jwt() ->> 'tenant_wide')::boolean
      OR (auth.jwt() -> 'site_ids') ? (storage.foldername(name))[2])
    AND (auth.jwt() -> 'permissions') ? 'document.create'
  );
CREATE POLICY vamostio_employee_docs_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'employee-documents'
    AND (storage.foldername(name))[1] = (auth.jwt() ->> 'tenant_id')
    AND ((auth.jwt() ->> 'tenant_wide')::boolean
      OR (auth.jwt() -> 'site_ids') ? (storage.foldername(name))[2])
    AND (auth.jwt() -> 'permissions') ? 'document.create'
  )
  WITH CHECK (
    bucket_id = 'employee-documents'
    AND (storage.foldername(name))[1] = (auth.jwt() ->> 'tenant_id')
    AND ((auth.jwt() ->> 'tenant_wide')::boolean
      OR (auth.jwt() -> 'site_ids') ? (storage.foldername(name))[2])
    AND (auth.jwt() -> 'permissions') ? 'document.create'
  );
CREATE POLICY vamostio_employee_docs_delete ON storage.objects
  FOR DELETE TO authenticated USING (
    bucket_id = 'employee-documents'
    AND (storage.foldername(name))[1] = (auth.jwt() ->> 'tenant_id')
    AND ((auth.jwt() ->> 'tenant_wide')::boolean
      OR (auth.jwt() -> 'site_ids') ? (storage.foldername(name))[2])
    AND (auth.jwt() -> 'permissions') ? 'document.delete'
  );

DROP POLICY IF EXISTS vamostio_contracts_write ON storage.objects;
CREATE POLICY vamostio_contracts_insert ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (
    bucket_id = 'contracts'
    AND (storage.foldername(name))[1] = (auth.jwt() ->> 'tenant_id')
    AND ((auth.jwt() ->> 'tenant_wide')::boolean
      OR (auth.jwt() -> 'site_ids') ? (storage.foldername(name))[2])
    AND ((auth.jwt() -> 'permissions') ? 'contract.create'
      OR (auth.jwt() -> 'permissions') ? 'contract.update')
  );
CREATE POLICY vamostio_contracts_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'contracts'
    AND (storage.foldername(name))[1] = (auth.jwt() ->> 'tenant_id')
    AND ((auth.jwt() ->> 'tenant_wide')::boolean
      OR (auth.jwt() -> 'site_ids') ? (storage.foldername(name))[2])
    AND (auth.jwt() -> 'permissions') ? 'contract.update'
  )
  WITH CHECK (
    bucket_id = 'contracts'
    AND (storage.foldername(name))[1] = (auth.jwt() ->> 'tenant_id')
    AND ((auth.jwt() ->> 'tenant_wide')::boolean
      OR (auth.jwt() -> 'site_ids') ? (storage.foldername(name))[2])
    AND (auth.jwt() -> 'permissions') ? 'contract.update'
  );
DROP POLICY IF EXISTS vamostio_sst_evidence_write ON storage.objects;
CREATE POLICY vamostio_sst_evidence_insert ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (
    bucket_id = 'sst-evidence'
    AND (storage.foldername(name))[1] = (auth.jwt() ->> 'tenant_id')
    AND ((auth.jwt() ->> 'tenant_wide')::boolean
      OR (auth.jwt() -> 'site_ids') ? (storage.foldername(name))[2])
    AND (auth.jwt() -> 'permissions') ? 'sst.manage'
  );
CREATE POLICY vamostio_sst_evidence_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'sst-evidence'
    AND (storage.foldername(name))[1] = (auth.jwt() ->> 'tenant_id')
    AND ((auth.jwt() ->> 'tenant_wide')::boolean
      OR (auth.jwt() -> 'site_ids') ? (storage.foldername(name))[2])
    AND (auth.jwt() -> 'permissions') ? 'sst.manage'
  )
  WITH CHECK (
    bucket_id = 'sst-evidence'
    AND (storage.foldername(name))[1] = (auth.jwt() ->> 'tenant_id')
    AND ((auth.jwt() ->> 'tenant_wide')::boolean
      OR (auth.jwt() -> 'site_ids') ? (storage.foldername(name))[2])
    AND (auth.jwt() -> 'permissions') ? 'sst.manage'
  );
CREATE POLICY vamostio_sst_evidence_delete ON storage.objects
  FOR DELETE TO authenticated USING (
    bucket_id = 'sst-evidence'
    AND (storage.foldername(name))[1] = (auth.jwt() ->> 'tenant_id')
    AND ((auth.jwt() ->> 'tenant_wide')::boolean
      OR (auth.jwt() -> 'site_ids') ? (storage.foldername(name))[2])
    AND (auth.jwt() -> 'permissions') ? 'sst.manage'
  );

COMMIT;
