-- ============================================================================
-- OPTIMUS · Flujo lógico de etapas y prueba DISC
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Etapas canónicas por postulación
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION hr.seed_selection_stages()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hr, public
AS $$
BEGIN
  INSERT INTO hr.selection_stages
    (tenant_id, application_id, stage_name, stage_type, stage_order, status)
  SELECT NEW.tenant_id, NEW.id, v.stage_name, v.stage_type, v.stage_order, 'pending'
    FROM (VALUES
      ('Filtro inicial', 'screening', 1),
      ('Entrevista', 'interview', 2),
      ('Pruebas y evaluación', 'tests', 3),
      ('Verificación de referencias', 'references', 4),
      ('Propuesta / oferta', 'offer', 5)
    ) AS v(stage_name, stage_type, stage_order)
   WHERE NOT EXISTS (
     SELECT 1
       FROM hr.selection_stages s
      WHERE s.application_id = NEW.id
        AND s.stage_type = v.stage_type
   );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_seed_selection_stages ON hr.applications;
CREATE TRIGGER trg_seed_selection_stages
  AFTER INSERT ON hr.applications
  FOR EACH ROW EXECUTE FUNCTION hr.seed_selection_stages();

-- Backfill para postulaciones existentes.
INSERT INTO hr.selection_stages
  (tenant_id, application_id, stage_name, stage_type, stage_order, status)
SELECT a.tenant_id, a.id, v.stage_name, v.stage_type, v.stage_order, 'pending'
  FROM hr.applications a
  CROSS JOIN (VALUES
    ('Filtro inicial', 'screening', 1),
    ('Entrevista', 'interview', 2),
    ('Pruebas y evaluación', 'tests', 3),
    ('Verificación de referencias', 'references', 4),
    ('Propuesta / oferta', 'offer', 5)
  ) AS v(stage_name, stage_type, stage_order)
 WHERE a.deleted_at IS NULL
   AND NOT EXISTS (
     SELECT 1
       FROM hr.selection_stages s
      WHERE s.application_id = a.id
        AND s.stage_type = v.stage_type
   );

-- ---------------------------------------------------------------------------
-- 2. Resultados DISC y lectura del psicólogo
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS hr.selection_disc_assessments (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  application_id    uuid NOT NULL REFERENCES hr.applications(id) ON DELETE CASCADE,
  stage_id          uuid REFERENCES hr.selection_stages(id) ON DELETE SET NULL,
  answers           jsonb NOT NULL DEFAULT '[]'::jsonb,
  scores            jsonb NOT NULL DEFAULT '{}'::jsonb,
  profile_code      text,
  profile_name      text,
  status            text NOT NULL DEFAULT 'completed'
                    CHECK (status IN ('completed', 'reviewed')),
  interpretation    text,
  strengths         text,
  risks             text,
  recommendation    text
                    CHECK (recommendation IS NULL OR recommendation IN ('advance', 'hold', 'reject')),
  score             numeric(5,2) CHECK (score IS NULL OR score BETWEEN 0 AND 100),
  interpreted_by    uuid REFERENCES auth.users(id),
  interpreted_at    timestamptz,
  completed_at      timestamptz NOT NULL DEFAULT now(),
  created_by        uuid REFERENCES auth.users(id),
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (application_id)
);

CREATE INDEX IF NOT EXISTS idx_selection_disc_tenant
  ON hr.selection_disc_assessments (tenant_id, application_id);

ALTER TABLE hr.selection_disc_assessments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS selection_disc_member_select ON hr.selection_disc_assessments;
CREATE POLICY selection_disc_member_select ON hr.selection_disc_assessments
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND (
      app.has_permission('recruitment.read')
      OR app.has_permission('selection.manage')
    )
  );

DROP POLICY IF EXISTS selection_disc_member_write ON hr.selection_disc_assessments;
CREATE POLICY selection_disc_member_write ON hr.selection_disc_assessments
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

DROP POLICY IF EXISTS selection_disc_platform_all ON hr.selection_disc_assessments;
CREATE POLICY selection_disc_platform_all ON hr.selection_disc_assessments
  FOR ALL USING (app.is_platform_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON hr.selection_disc_assessments TO app_backend;

DROP TRIGGER IF EXISTS trg_selection_disc_touch ON hr.selection_disc_assessments;
CREATE TRIGGER trg_selection_disc_touch
  BEFORE UPDATE ON hr.selection_disc_assessments
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_selection_disc_audit ON hr.selection_disc_assessments;
CREATE TRIGGER trg_selection_disc_audit
  AFTER INSERT OR UPDATE OR DELETE ON hr.selection_disc_assessments
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

COMMIT;
