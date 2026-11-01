-- ============================================================================
-- OPTIMUS · Referencias del candidato y persistencia DISC al contratar
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Referencias aportadas por el candidato al postularse
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS hr.candidate_references (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  application_id  uuid NOT NULL REFERENCES hr.applications(id) ON DELETE CASCADE,
  candidate_id    uuid NOT NULL REFERENCES hr.candidates(id) ON DELETE CASCADE,
  name            text NOT NULL,
  company         text,
  phone           text,
  relationship    text,
  sort_order      integer NOT NULL DEFAULT 1,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_candidate_references_application
  ON hr.candidate_references (tenant_id, application_id, sort_order);

ALTER TABLE hr.candidate_references ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS candidate_references_member_select ON hr.candidate_references;
CREATE POLICY candidate_references_member_select ON hr.candidate_references
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('recruitment.read')
      OR app.has_permission('selection.manage')
    )
  );

DROP POLICY IF EXISTS candidate_references_member_write ON hr.candidate_references;
CREATE POLICY candidate_references_member_write ON hr.candidate_references
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('recruitment.update')
      OR app.has_permission('selection.manage')
    )
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('recruitment.update')
      OR app.has_permission('selection.manage')
    )
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS candidate_references_platform_all ON hr.candidate_references;
CREATE POLICY candidate_references_platform_all ON hr.candidate_references
  FOR ALL USING (app.is_platform_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON hr.candidate_references TO app_backend;

-- Inserción desde el formulario público, sin contexto de tenant.
CREATE OR REPLACE FUNCTION app.add_application_references(
  p_application_id uuid,
  p_references jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hr, public
AS $$
DECLARE
  v_tenant_id uuid;
  v_candidate_id uuid;
BEGIN
  SELECT tenant_id, candidate_id
    INTO v_tenant_id, v_candidate_id
    FROM hr.applications
   WHERE id = p_application_id
     AND deleted_at IS NULL;

  IF v_tenant_id IS NULL THEN
    RAISE EXCEPTION 'application_not_found' USING ERRCODE = 'P0002';
  END IF;

  DELETE FROM hr.candidate_references
   WHERE application_id = p_application_id;

  INSERT INTO hr.candidate_references
    (tenant_id, application_id, candidate_id, name, company, phone,
     relationship, sort_order)
  SELECT v_tenant_id,
         p_application_id,
         v_candidate_id,
         trim(item->>'name'),
         nullif(trim(item->>'company'), ''),
         nullif(trim(item->>'phone'), ''),
         nullif(trim(item->>'relationship'), ''),
         ordinality::integer
    FROM jsonb_array_elements(coalesce(p_references, '[]'::jsonb))
      WITH ORDINALITY AS t(item, ordinality)
   WHERE nullif(trim(item->>'name'), '') IS NOT NULL
   ORDER BY ordinality
   LIMIT 3;
END;
$$;

GRANT EXECUTE ON FUNCTION app.add_application_references(uuid, jsonb) TO app_backend;

-- ---------------------------------------------------------------------------
-- 2. Vincular resultados DISC al candidato y al colaborador contratado
-- ---------------------------------------------------------------------------
ALTER TABLE hr.selection_disc_assessments
  ADD COLUMN IF NOT EXISTS candidate_id uuid
    REFERENCES hr.candidates(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS employee_id uuid
    REFERENCES hr.employees(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_selection_disc_candidate
  ON hr.selection_disc_assessments (tenant_id, candidate_id);
CREATE INDEX IF NOT EXISTS idx_selection_disc_employee
  ON hr.selection_disc_assessments (tenant_id, employee_id);

UPDATE hr.selection_disc_assessments d
   SET candidate_id = a.candidate_id
  FROM hr.applications a
 WHERE d.application_id = a.id
   AND d.candidate_id IS NULL;

-- Backfill para procesos ya contratados: coincide por documento.
UPDATE hr.selection_disc_assessments d
   SET employee_id = e.id
  FROM hr.applications a
  JOIN hr.candidates c ON c.id = a.candidate_id
  JOIN hr.employees e
    ON e.tenant_id = a.tenant_id
   AND e.document_number = c.document_number
   AND e.deleted_at IS NULL
 WHERE d.application_id = a.id
   AND d.employee_id IS NULL;

COMMIT;
