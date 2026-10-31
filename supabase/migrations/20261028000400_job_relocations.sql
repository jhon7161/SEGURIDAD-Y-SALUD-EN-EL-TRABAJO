-- Módulo SST: reubicación laboral de trabajadores con restricciones médicas.
-- Guarda el estado histórico origen → destino y valida compatibilidad contra
-- las restricciones activas del módulo EMO.

DO $$ BEGIN
  CREATE TYPE app.relocation_status AS ENUM ('pending', 'applied', 'cancelled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Riesgo máximo que tolera una restricción. Permite validar automáticamente
-- que el puesto destino no supere el riesgo admitido por SST.
ALTER TABLE sst.occupational_recommendations
  ADD COLUMN IF NOT EXISTS max_risk_level app.risk_level;

CREATE TABLE IF NOT EXISTS hr.job_relocations (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  employee_id              uuid NOT NULL REFERENCES hr.employees(id) ON DELETE CASCADE,
  origin_site_id           uuid REFERENCES core.sites(id) ON DELETE SET NULL,
  origin_area_id           uuid REFERENCES core.areas(id) ON DELETE SET NULL,
  origin_position_id       uuid REFERENCES core.positions(id) ON DELETE SET NULL,
  destination_site_id      uuid NOT NULL REFERENCES core.sites(id) ON DELETE RESTRICT,
  destination_area_id      uuid NOT NULL REFERENCES core.areas(id) ON DELETE RESTRICT,
  destination_position_id  uuid NOT NULL REFERENCES core.positions(id) ON DELETE RESTRICT,
  origin_snapshot          jsonb NOT NULL DEFAULT '{}'::jsonb,
  destination_snapshot     jsonb NOT NULL DEFAULT '{}'::jsonb,
  restriction_snapshot     jsonb NOT NULL DEFAULT '[]'::jsonb,
  risk_increase            boolean NOT NULL DEFAULT false,
  compatibility_confirmed  boolean NOT NULL DEFAULT false,
  compatibility_notes      text,
  reason                   text NOT NULL,
  document_path            text,
  status                   app.relocation_status NOT NULL DEFAULT 'pending',
  effective_date           date NOT NULL DEFAULT current_date,
  applied_at               timestamptz,
  applied_by               uuid REFERENCES auth.users(id),
  created_by               uuid REFERENCES auth.users(id),
  created_at               timestamptz NOT NULL DEFAULT now(),
  updated_at               timestamptz NOT NULL DEFAULT now(),
  deleted_at               timestamptz,
  CONSTRAINT job_relocations_reason_not_blank
    CHECK (length(btrim(reason)) >= 3),
  CONSTRAINT job_relocations_compatibility_notes
    CHECK (
      NOT compatibility_confirmed
      OR compatibility_notes IS NULL
      OR length(btrim(compatibility_notes)) >= 10
    )
);

CREATE INDEX IF NOT EXISTS idx_job_relocations_tenant
  ON hr.job_relocations(tenant_id, created_at DESC)
  WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_job_relocations_employee
  ON hr.job_relocations(tenant_id, employee_id, created_at DESC)
  WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_job_relocations_status
  ON hr.job_relocations(tenant_id, status)
  WHERE deleted_at IS NULL;

-- Solo puede existir una reubicación pendiente por trabajador.
CREATE UNIQUE INDEX IF NOT EXISTS uq_job_relocations_pending_employee
  ON hr.job_relocations(tenant_id, employee_id)
  WHERE status = 'pending' AND deleted_at IS NULL;

ALTER TABLE hr.job_relocations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS job_relocations_member_select ON hr.job_relocations;
CREATE POLICY job_relocations_member_select ON hr.job_relocations
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.read')
  );

DROP POLICY IF EXISTS job_relocations_member_insert ON hr.job_relocations;
CREATE POLICY job_relocations_member_insert ON hr.job_relocations
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS job_relocations_member_update ON hr.job_relocations;
CREATE POLICY job_relocations_member_update ON hr.job_relocations
  FOR UPDATE USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS job_relocations_platform_all ON hr.job_relocations;
CREATE POLICY job_relocations_platform_all ON hr.job_relocations
  FOR ALL USING (app.is_platform_admin());

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_job_relocations_updated_at') THEN
    CREATE TRIGGER trg_job_relocations_updated_at
      BEFORE UPDATE ON hr.job_relocations
      FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();
  END IF;
END $$;

-- Aplica la reubicación de forma atómica. Valida que el colaborador siga en
-- el mismo origen con el que se creó la solicitud y actualiza su ubicación
-- actual (sede/área/cargo) y su perfil de cargo.
CREATE OR REPLACE FUNCTION app.apply_job_relocation(p_relocation_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tenant_id     uuid := app.current_tenant_id();
  v_user_id       uuid := app.current_user_id();
  v_relocation    hr.job_relocations;
  v_employee      hr.employees;
  v_job_profile   uuid;
  v_position_name text;
  v_site_name     text;
BEGIN
  IF v_tenant_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'forbidden');
  END IF;

  IF NOT app.has_permission('sst.manage') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'forbidden');
  END IF;

  IF NOT app.tenant_write_allowed(v_tenant_id) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'tenant_read_only');
  END IF;

  SELECT * INTO v_relocation
    FROM hr.job_relocations
   WHERE id = p_relocation_id
     AND tenant_id = v_tenant_id
     AND deleted_at IS NULL
   FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_found');
  END IF;

  IF v_relocation.status <> 'pending' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_status');
  END IF;

  SELECT * INTO v_employee
    FROM hr.employees
   WHERE id = v_relocation.employee_id
     AND tenant_id = v_tenant_id
     AND deleted_at IS NULL
   FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'employee_not_found');
  END IF;

  IF v_employee.site_id IS DISTINCT FROM v_relocation.origin_site_id
     OR v_employee.area_id IS DISTINCT FROM v_relocation.origin_area_id
     OR v_employee.position_id IS DISTINCT FROM v_relocation.origin_position_id THEN
    RETURN jsonb_build_object('ok', false, 'error', 'origin_changed');
  END IF;

  SELECT id INTO v_job_profile
    FROM hr.job_profiles
   WHERE tenant_id = v_tenant_id
     AND position_id = v_relocation.destination_position_id
     AND is_active
     AND deleted_at IS NULL
   ORDER BY updated_at DESC
   LIMIT 1;

  UPDATE hr.employees
     SET site_id = v_relocation.destination_site_id,
         area_id = v_relocation.destination_area_id,
         position_id = v_relocation.destination_position_id,
         job_profile_id = v_job_profile,
         updated_by = v_user_id,
         updated_at = now()
   WHERE id = v_employee.id;

  UPDATE hr.job_relocations
     SET status = 'applied',
         applied_at = now(),
         applied_by = v_user_id,
         updated_at = now()
   WHERE id = v_relocation.id;

  v_position_name := v_relocation.destination_snapshot->>'position_name';
  v_site_name := v_relocation.destination_snapshot->>'site_name';

  IF v_employee.user_id IS NOT NULL THEN
    INSERT INTO hr.notifications
      (tenant_id, recipient_user_id, kind, title, message, entity_type, entity_id)
    VALUES
      (v_tenant_id, v_employee.user_id, 'relocation.applied',
       'Reubicación laboral registrada',
       'Fuiste reubicado a ' || COALESCE(v_position_name, 'un nuevo cargo')
         || COALESCE(' en ' || v_site_name, '') || '.',
       'job_relocation', v_relocation.id);
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'relocation_id', v_relocation.id,
    'employee_id', v_employee.id
  );
END $$;

GRANT EXECUTE ON FUNCTION app.apply_job_relocation(uuid) TO app_backend;
