-- ============================================================================
-- VAMOSTIO · Búsqueda mínima de trabajadores para entrega de EPP
-- Evita exponer el módulo completo de colaboradores a roles de SST.
-- ============================================================================
BEGIN;

CREATE OR REPLACE FUNCTION app.search_epp_workers(p_search text)
RETURNS TABLE (
  id uuid,
  employee_name text,
  document_type text,
  document_number text,
  site_id uuid,
  site_name text,
  area_name text,
  position_name text,
  employment_status text
)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT e.id,
         trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
         e.document_type::text,
         e.document_number,
         e.site_id,
         s.name AS site_name,
         a.name AS area_name,
         p.name AS position_name,
         e.employment_status::text
    FROM hr.employees e
    JOIN core.sites s ON s.id = e.site_id
    LEFT JOIN core.areas a ON a.id = e.area_id
    LEFT JOIN core.positions p ON p.id = e.position_id
   WHERE e.tenant_id = app.current_tenant_id()
     AND e.deleted_at IS NULL
     AND e.employment_status NOT IN ('terminated', 'inactive')
     AND app.has_permission('sst.manage')
     AND (
       length(btrim(coalesce(p_search, ''))) < 2
       OR e.first_name ILIKE '%' || btrim(p_search) || '%'
       OR coalesce(e.last_name, '') ILIKE '%' || btrim(p_search) || '%'
       OR e.document_number ILIKE '%' || btrim(p_search) || '%'
     )
   ORDER BY e.first_name, e.last_name
   LIMIT 20;
$$;

COMMIT;
