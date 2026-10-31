-- ============================================================================
-- VAMOSTIO · Bloque 1 · 14 · Storage: buckets y políticas
-- Convenciones de ruta:
--   tenant-assets/{tenant_id}/...
--   employee-documents/{tenant_id}/{site_id}/{employee_id}/...
--   contracts/{tenant_id}/{site_id}/{employee_id}/...
--   sst-evidence/{tenant_id}/{site_id}/...
-- ============================================================================
BEGIN;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('platform-assets', 'platform-assets', true, 10485760,
   ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/gif']),
  ('tenant-assets', 'tenant-assets', true, 5242880,
   ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/gif']),
  ('employee-documents', 'employee-documents', false, 10485760,
   ARRAY['application/pdf', 'image/png', 'image/jpeg', 'image/webp']),
  ('contracts', 'contracts', false, 10485760,
   ARRAY['application/pdf', 'image/png', 'image/jpeg']),
  ('sst-evidence', 'sst-evidence', false, 20971520,
   ARRAY['application/pdf', 'image/png', 'image/jpeg', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS vamostio_public_assets_read ON storage.objects;
CREATE POLICY vamostio_public_assets_read ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id IN ('platform-assets', 'tenant-assets'));

DROP POLICY IF EXISTS vamostio_platform_assets_write ON storage.objects;
CREATE POLICY vamostio_platform_assets_write ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'platform-assets' AND app.is_platform_admin())
  WITH CHECK (bucket_id = 'platform-assets' AND app.is_platform_admin());

DROP POLICY IF EXISTS vamostio_tenant_assets_write ON storage.objects;
CREATE POLICY vamostio_tenant_assets_write ON storage.objects
  FOR ALL TO authenticated
  USING (
    bucket_id = 'tenant-assets'
    AND (storage.foldername(name))[1] = (auth.jwt() ->> 'tenant_id')
    AND (
      (auth.jwt() -> 'permissions') ? 'settings.update'
      OR (auth.jwt() -> 'permissions') ? 'public_page.update'
    )
  )
  WITH CHECK (
    bucket_id = 'tenant-assets'
    AND (storage.foldername(name))[1] = (auth.jwt() ->> 'tenant_id')
    AND (
      (auth.jwt() -> 'permissions') ? 'settings.update'
      OR (auth.jwt() -> 'permissions') ? 'public_page.update'
    )
  );

DROP POLICY IF EXISTS vamostio_employee_docs_read ON storage.objects;
CREATE POLICY vamostio_employee_docs_read ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'employee-documents'
    AND (storage.foldername(name))[1] = (auth.jwt() ->> 'tenant_id')
    AND (
      (auth.jwt() ->> 'tenant_wide')::boolean
      OR (auth.jwt() -> 'site_ids') ? (storage.foldername(name))[2]
    )
    AND (
      (auth.jwt() -> 'permissions') ? 'document.read'
      OR (auth.jwt() ->> 'employee_id') = (storage.foldername(name))[3]
    )
  );

DROP POLICY IF EXISTS vamostio_employee_docs_write ON storage.objects;
CREATE POLICY vamostio_employee_docs_write ON storage.objects
  FOR ALL TO authenticated
  USING (
    bucket_id = 'employee-documents'
    AND (storage.foldername(name))[1] = (auth.jwt() ->> 'tenant_id')
    AND (
      (auth.jwt() ->> 'tenant_wide')::boolean
      OR (auth.jwt() -> 'site_ids') ? (storage.foldername(name))[2]
    )
    AND (auth.jwt() -> 'permissions') ? 'document.create'
  )
  WITH CHECK (
    bucket_id = 'employee-documents'
    AND (storage.foldername(name))[1] = (auth.jwt() ->> 'tenant_id')
    AND (
      (auth.jwt() ->> 'tenant_wide')::boolean
      OR (auth.jwt() -> 'site_ids') ? (storage.foldername(name))[2]
    )
    AND (auth.jwt() -> 'permissions') ? 'document.create'
  );

DROP POLICY IF EXISTS vamostio_contracts_read ON storage.objects;
CREATE POLICY vamostio_contracts_read ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'contracts'
    AND (storage.foldername(name))[1] = (auth.jwt() ->> 'tenant_id')
    AND (
      (auth.jwt() ->> 'tenant_wide')::boolean
      OR (auth.jwt() -> 'site_ids') ? (storage.foldername(name))[2]
    )
    AND (
      (auth.jwt() -> 'permissions') ? 'contract.read'
      OR (auth.jwt() ->> 'employee_id') = (storage.foldername(name))[3]
    )
  );

DROP POLICY IF EXISTS vamostio_contracts_write ON storage.objects;
CREATE POLICY vamostio_contracts_write ON storage.objects
  FOR ALL TO authenticated
  USING (
    bucket_id = 'contracts'
    AND (storage.foldername(name))[1] = (auth.jwt() ->> 'tenant_id')
    AND (
      (auth.jwt() ->> 'tenant_wide')::boolean
      OR (auth.jwt() -> 'site_ids') ? (storage.foldername(name))[2]
    )
    AND (
      (auth.jwt() -> 'permissions') ? 'contract.create'
      OR (auth.jwt() -> 'permissions') ? 'contract.update'
    )
  )
  WITH CHECK (
    bucket_id = 'contracts'
    AND (storage.foldername(name))[1] = (auth.jwt() ->> 'tenant_id')
    AND (
      (auth.jwt() ->> 'tenant_wide')::boolean
      OR (auth.jwt() -> 'site_ids') ? (storage.foldername(name))[2]
    )
    AND (
      (auth.jwt() -> 'permissions') ? 'contract.create'
      OR (auth.jwt() -> 'permissions') ? 'contract.update'
    )
  );

DROP POLICY IF EXISTS vamostio_sst_evidence_read ON storage.objects;
CREATE POLICY vamostio_sst_evidence_read ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'sst-evidence'
    AND (storage.foldername(name))[1] = (auth.jwt() ->> 'tenant_id')
    AND (
      (auth.jwt() ->> 'tenant_wide')::boolean
      OR (auth.jwt() -> 'site_ids') ? (storage.foldername(name))[2]
    )
    AND (auth.jwt() -> 'permissions') ? 'sst.read'
  );

DROP POLICY IF EXISTS vamostio_sst_evidence_write ON storage.objects;
CREATE POLICY vamostio_sst_evidence_write ON storage.objects
  FOR ALL TO authenticated
  USING (
    bucket_id = 'sst-evidence'
    AND (storage.foldername(name))[1] = (auth.jwt() ->> 'tenant_id')
    AND (
      (auth.jwt() ->> 'tenant_wide')::boolean
      OR (auth.jwt() -> 'site_ids') ? (storage.foldername(name))[2]
    )
    AND (auth.jwt() -> 'permissions') ? 'sst.manage'
  )
  WITH CHECK (
    bucket_id = 'sst-evidence'
    AND (storage.foldername(name))[1] = (auth.jwt() ->> 'tenant_id')
    AND (
      (auth.jwt() ->> 'tenant_wide')::boolean
      OR (auth.jwt() -> 'site_ids') ? (storage.foldername(name))[2]
    )
    AND (auth.jwt() -> 'permissions') ? 'sst.manage'
  );

COMMIT;
