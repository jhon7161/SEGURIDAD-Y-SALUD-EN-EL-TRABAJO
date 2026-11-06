-- ============================================================================
-- Actividad económica por empresa y sede, riesgo efectivo y set SST
-- ============================================================================
BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Configuración de actividad
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.tenant_activity_settings (
  tenant_id                    uuid PRIMARY KEY REFERENCES core.tenants(id) ON DELETE CASCADE,
  main_activity_code           text REFERENCES sst.sgrl_activities(code),
  use_activity_risk            boolean NOT NULL DEFAULT true,
  risk_override                app.risk_level,
  risk_override_reason         text,
  force_full_set_on_critical   boolean NOT NULL DEFAULT true,
  created_at                   timestamptz NOT NULL DEFAULT now(),
  updated_at                   timestamptz NOT NULL DEFAULT now(),
  updated_by                   uuid REFERENCES auth.users(id),
  CONSTRAINT tenant_activity_override_reason
    CHECK (
      risk_override IS NULL
      OR (risk_override_reason IS NOT NULL
          AND length(btrim(risk_override_reason)) >= 10)
    )
);

CREATE TABLE IF NOT EXISTS sst.tenant_secondary_activities (
  tenant_id     uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  activity_code text NOT NULL REFERENCES sst.sgrl_activities(code),
  notes         text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  created_by    uuid REFERENCES auth.users(id),
  PRIMARY KEY (tenant_id, activity_code)
);

CREATE TABLE IF NOT EXISTS sst.site_activity_settings (
  site_id              uuid PRIMARY KEY REFERENCES core.sites(id) ON DELETE CASCADE,
  tenant_id            uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  activity_code        text REFERENCES sst.sgrl_activities(code),
  risk_override        app.risk_level,
  risk_override_reason text,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  updated_by           uuid REFERENCES auth.users(id),
  CONSTRAINT site_activity_override_reason
    CHECK (
      risk_override IS NULL
      OR (risk_override_reason IS NOT NULL
          AND length(btrim(risk_override_reason)) >= 10)
    )
);

CREATE INDEX IF NOT EXISTS idx_tenant_secondary_activities_tenant
  ON sst.tenant_secondary_activities (tenant_id);
CREATE INDEX IF NOT EXISTS idx_site_activity_settings_tenant
  ON sst.site_activity_settings (tenant_id);

-- ----------------------------------------------------------------------------
-- 2. Actividades críticas registradas por la empresa
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.tenant_critical_activities (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  site_id       uuid REFERENCES core.sites(id) ON DELETE CASCADE,
  activity_code text NOT NULL REFERENCES sst.critical_activity_catalog(code),
  source        text NOT NULL DEFAULT 'manual'
                CHECK (source IN ('profile','manual')),
  is_active     boolean NOT NULL DEFAULT true,
  start_date    date NOT NULL DEFAULT current_date,
  end_date      date,
  notes         text,
  evidence_path text,
  created_by    uuid REFERENCES auth.users(id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz,
  CHECK (end_date IS NULL OR end_date >= start_date)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_tenant_critical_active
  ON sst.tenant_critical_activities (
    tenant_id,
    COALESCE(site_id, '00000000-0000-0000-0000-000000000000'::uuid),
    activity_code
  )
  WHERE is_active AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_tenant_critical_tenant
  ON sst.tenant_critical_activities (tenant_id, is_active)
  WHERE deleted_at IS NULL;

-- ----------------------------------------------------------------------------
-- 3. Columnas de perfil SST
-- ----------------------------------------------------------------------------
ALTER TABLE sst.tenant_profiles
  ADD COLUMN IF NOT EXISTS activity_code text REFERENCES sst.sgrl_activities(code),
  ADD COLUMN IF NOT EXISTS activity_profile_id uuid REFERENCES sst.activity_profiles(id),
  ADD COLUMN IF NOT EXISTS risk_source text NOT NULL DEFAULT 'legacy'
    CHECK (risk_source IN ('activity','override','legacy','manual')),
  ADD COLUMN IF NOT EXISTS critical_activity_count integer NOT NULL DEFAULT 0
    CHECK (critical_activity_count >= 0),
  ADD COLUMN IF NOT EXISTS site_risk_max app.risk_level,
  ADD COLUMN IF NOT EXISTS force_full_set_on_critical boolean NOT NULL DEFAULT true;

COMMENT ON COLUMN sst.tenant_profiles.activity_code IS
  'Actividad principal usada para resolver el perfil; NULL si la empresa no la configuró.';
COMMENT ON COLUMN sst.tenant_profiles.risk_source IS
  'Origen del riesgo efectivo: actividad, ajuste manual, legado o manual.';

-- ----------------------------------------------------------------------------
-- 4. Validaciones de sede
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.validate_site_activity_tenant()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.site_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM core.sites s
     WHERE s.id = NEW.site_id
       AND s.tenant_id = NEW.tenant_id
       AND s.deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'La sede no pertenece a la empresa'
      USING ERRCODE = '23503';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_site_activity_tenant ON sst.site_activity_settings;
CREATE TRIGGER trg_site_activity_tenant
  BEFORE INSERT OR UPDATE ON sst.site_activity_settings
  FOR EACH ROW EXECUTE FUNCTION app.validate_site_activity_tenant();

DROP TRIGGER IF EXISTS trg_tenant_critical_site ON sst.tenant_critical_activities;
CREATE TRIGGER trg_tenant_critical_site
  BEFORE INSERT OR UPDATE ON sst.tenant_critical_activities
  FOR EACH ROW EXECUTE FUNCTION app.validate_site_activity_tenant();

-- ----------------------------------------------------------------------------
-- 5. Funciones de resolución
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.risk_level_rank(p_risk app.risk_level)
RETURNS integer
LANGUAGE sql IMMUTABLE
SET search_path = pg_catalog
AS $$
  SELECT CASE p_risk
    WHEN 'I'::app.risk_level THEN 1
    WHEN 'II'::app.risk_level THEN 2
    WHEN 'III'::app.risk_level THEN 3
    WHEN 'IV'::app.risk_level THEN 4
    WHEN 'V'::app.risk_level THEN 5
    ELSE 0
  END;
$$;

CREATE OR REPLACE FUNCTION app.resolve_activity_profile(p_activity_code text)
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT r.profile_id
    FROM sst.sgrl_activities a
    JOIN sst.activity_profile_rules r
      ON r.is_active
     AND (
       (r.match_type = 'activity' AND r.match_value = a.code)
       OR (r.match_type = 'class' AND r.match_value = a.ciiu_class)
       OR (r.match_type = 'division' AND r.match_value = a.division_code)
       OR (r.match_type = 'section' AND r.match_value = a.section_code)
     )
    JOIN sst.activity_profiles p
      ON p.id = r.profile_id AND p.is_active
   WHERE a.code = p_activity_code
     AND a.is_active
   ORDER BY CASE r.match_type
              WHEN 'activity' THEN 4
              WHEN 'class' THEN 3
              WHEN 'division' THEN 2
              ELSE 1
            END DESC,
            r.priority DESC
   LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION app.resolve_tenant_effective_risk(p_tenant_id uuid)
RETURNS TABLE (
  risk_level app.risk_level,
  risk_source text,
  rationale text
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tenant_risk   app.risk_level;
  v_settings      sst.tenant_activity_settings%ROWTYPE;
  v_activity_risk app.risk_level;
BEGIN
  SELECT t.risk_level
    INTO v_tenant_risk
    FROM core.tenants t
   WHERE t.id = p_tenant_id
     AND t.deleted_at IS NULL;

  IF v_tenant_risk IS NULL THEN
    RAISE EXCEPTION 'Empresa no encontrada: %', p_tenant_id
      USING ERRCODE = '23503';
  END IF;

  SELECT * INTO v_settings
    FROM sst.tenant_activity_settings s
   WHERE s.tenant_id = p_tenant_id;

  IF v_settings.risk_override IS NOT NULL THEN
    RETURN QUERY
      SELECT v_settings.risk_override,
             'override'::text,
             COALESCE(v_settings.risk_override_reason, 'Ajuste manual de riesgo');
    RETURN;
  END IF;

  IF v_settings.tenant_id IS NOT NULL
     AND v_settings.use_activity_risk
     AND v_settings.main_activity_code IS NOT NULL THEN
    SELECT a.risk_level
      INTO v_activity_risk
      FROM sst.sgrl_activities a
     WHERE a.code = v_settings.main_activity_code
       AND a.is_active;

    IF v_activity_risk IS NOT NULL THEN
      RETURN QUERY
        SELECT v_activity_risk,
               'activity'::text,
               'Riesgo de la actividad ' || v_settings.main_activity_code;
      RETURN;
    END IF;
  END IF;

  RETURN QUERY
    SELECT v_tenant_risk,
           'legacy'::text,
           'Riesgo registrado en la empresa';
END;
$$;

CREATE OR REPLACE FUNCTION app.max_site_risk(p_tenant_id uuid)
RETURNS app.risk_level
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT risk
    FROM (
      SELECT COALESCE(ss.risk_override, sa.risk_level, s.risk_level) AS risk
        FROM core.sites s
        LEFT JOIN sst.site_activity_settings ss ON ss.site_id = s.id
        LEFT JOIN sst.sgrl_activities sa
          ON sa.code = ss.activity_code AND sa.is_active
       WHERE s.tenant_id = p_tenant_id
         AND s.deleted_at IS NULL
         AND s.status = 'active'
    ) site_risks
   WHERE risk IS NOT NULL
   ORDER BY app.risk_level_rank(risk) DESC
   LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION app.recompute_tenant_profile(p_tenant_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_worker_count      integer;
  v_previous_risk     app.risk_level;
  v_risk              app.risk_level;
  v_risk_source       text;
  v_risk_reason       text;
  v_activity_code     text;
  v_profile_id        uuid;
  v_critical_count    integer;
  v_site_risk         app.risk_level;
  v_force             boolean;
  v_set               app.standard_set;
  v_count             integer;
  v_rationale         text;
BEGIN
  SELECT t.worker_count, t.risk_level
    INTO v_worker_count, v_previous_risk
    FROM core.tenants t
   WHERE t.id = p_tenant_id
     AND t.deleted_at IS NULL;

  IF v_worker_count IS NULL THEN
    RAISE EXCEPTION 'Empresa no encontrada: %', p_tenant_id
      USING ERRCODE = '23503';
  END IF;

  SELECT s.main_activity_code, s.force_full_set_on_critical
    INTO v_activity_code, v_force
    FROM sst.tenant_activity_settings s
   WHERE s.tenant_id = p_tenant_id;

  SELECT r.risk_level, r.risk_source, r.rationale
    INTO v_risk, v_risk_source, v_risk_reason
    FROM app.resolve_tenant_effective_risk(p_tenant_id) r;

  v_profile_id := app.resolve_activity_profile(v_activity_code);

  SELECT count(*)::integer
    INTO v_critical_count
    FROM sst.tenant_critical_activities c
   WHERE c.tenant_id = p_tenant_id
     AND c.is_active
     AND c.deleted_at IS NULL
     AND c.start_date <= current_date
     AND (c.end_date IS NULL OR c.end_date >= current_date);

  v_site_risk := app.max_site_risk(p_tenant_id);
  v_set := app.compute_standard_set(v_worker_count, v_risk);
  v_rationale := format(
    'trabajadores=%s, riesgo=%s (%s)',
    v_worker_count,
    v_risk,
    v_risk_source
  );

  IF COALESCE(v_force, true) AND v_critical_count > 0 THEN
    v_set := 'large_60'::app.standard_set;
    v_rationale := v_rationale || format(
      ', %s actividad(es) crítica(s)',
      v_critical_count
    );
  END IF;

  IF v_site_risk IS NOT NULL AND app.risk_level_rank(v_site_risk) >= 4 THEN
    v_set := 'large_60'::app.standard_set;
    v_rationale := v_rationale || format(', sede con riesgo %s', v_site_risk);
  END IF;

  v_count := app.standard_set_count(v_set);

  INSERT INTO sst.tenant_profiles (
    tenant_id, risk_level, worker_count, applicable_standard_count,
    standard_set, computed_at, computed_by, rationale,
    activity_code, activity_profile_id, risk_source,
    critical_activity_count, site_risk_max, force_full_set_on_critical
  ) VALUES (
    p_tenant_id, v_risk, v_worker_count, v_count,
    v_set, now(), app.current_user_id(), v_rationale,
    v_activity_code, v_profile_id, v_risk_source,
    v_critical_count, v_site_risk, COALESCE(v_force, true)
  )
  ON CONFLICT (tenant_id) DO UPDATE SET
    risk_level = EXCLUDED.risk_level,
    worker_count = EXCLUDED.worker_count,
    applicable_standard_count = EXCLUDED.applicable_standard_count,
    standard_set = EXCLUDED.standard_set,
    computed_at = now(),
    computed_by = EXCLUDED.computed_by,
    rationale = EXCLUDED.rationale,
    activity_code = EXCLUDED.activity_code,
    activity_profile_id = EXCLUDED.activity_profile_id,
    risk_source = EXCLUDED.risk_source,
    critical_activity_count = EXCLUDED.critical_activity_count,
    site_risk_max = EXCLUDED.site_risk_max,
    force_full_set_on_critical = EXCLUDED.force_full_set_on_critical,
    updated_at = now();

  IF v_previous_risk IS DISTINCT FROM v_risk THEN
    PERFORM set_config('app.recomputing_profile', 'true', true);
    PERFORM set_config('app.system_update', 'true', true);
    UPDATE core.tenants
       SET risk_level = v_risk,
           updated_at = now()
     WHERE id = p_tenant_id;
    PERFORM set_config('app.system_update', '', true);
    PERFORM set_config('app.recomputing_profile', '', true);
  END IF;

  PERFORM app.refresh_tenant_standards(p_tenant_id);
END;
$$;

CREATE OR REPLACE FUNCTION app.on_tenant_profile_change()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF current_setting('app.recomputing_profile', true) = 'true' THEN
    RETURN NEW;
  END IF;
  PERFORM app.recompute_tenant_profile(NEW.id);
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 6. RLS y auditoría
-- ----------------------------------------------------------------------------
ALTER TABLE sst.tenant_activity_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.tenant_secondary_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.site_activity_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.tenant_critical_activities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_activity_settings_select ON sst.tenant_activity_settings;
CREATE POLICY tenant_activity_settings_select ON sst.tenant_activity_settings
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.read')
  );

DROP POLICY IF EXISTS tenant_activity_settings_write ON sst.tenant_activity_settings;
CREATE POLICY tenant_activity_settings_write ON sst.tenant_activity_settings
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS tenant_secondary_activities_select ON sst.tenant_secondary_activities;
CREATE POLICY tenant_secondary_activities_select ON sst.tenant_secondary_activities
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.read')
  );

DROP POLICY IF EXISTS tenant_secondary_activities_write ON sst.tenant_secondary_activities;
CREATE POLICY tenant_secondary_activities_write ON sst.tenant_secondary_activities
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS site_activity_settings_select ON sst.site_activity_settings;
CREATE POLICY site_activity_settings_select ON sst.site_activity_settings
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.read')
  );

DROP POLICY IF EXISTS site_activity_settings_write ON sst.site_activity_settings;
CREATE POLICY site_activity_settings_write ON sst.site_activity_settings
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP POLICY IF EXISTS tenant_critical_activities_select ON sst.tenant_critical_activities;
CREATE POLICY tenant_critical_activities_select ON sst.tenant_critical_activities
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.read')
  );

DROP POLICY IF EXISTS tenant_critical_activities_write ON sst.tenant_critical_activities;
CREATE POLICY tenant_critical_activities_write ON sst.tenant_critical_activities
  FOR ALL USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  ) WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

DROP TRIGGER IF EXISTS trg_tenant_activity_settings_touch ON sst.tenant_activity_settings;
CREATE TRIGGER trg_tenant_activity_settings_touch
  BEFORE UPDATE ON sst.tenant_activity_settings
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_site_activity_settings_touch ON sst.site_activity_settings;
CREATE TRIGGER trg_site_activity_settings_touch
  BEFORE UPDATE ON sst.site_activity_settings
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_tenant_critical_activities_touch ON sst.tenant_critical_activities;
CREATE TRIGGER trg_tenant_critical_activities_touch
  BEFORE UPDATE ON sst.tenant_critical_activities
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_tenant_activity_settings_audit ON sst.tenant_activity_settings;
CREATE TRIGGER trg_tenant_activity_settings_audit
  AFTER INSERT OR UPDATE OR DELETE ON sst.tenant_activity_settings
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_site_activity_settings_audit ON sst.site_activity_settings;
CREATE TRIGGER trg_site_activity_settings_audit
  AFTER INSERT OR UPDATE OR DELETE ON sst.site_activity_settings
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_tenant_critical_activities_audit ON sst.tenant_critical_activities;
CREATE TRIGGER trg_tenant_critical_activities_audit
  AFTER INSERT OR UPDATE OR DELETE ON sst.tenant_critical_activities
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

GRANT SELECT, INSERT, UPDATE, DELETE ON sst.tenant_activity_settings,
  sst.tenant_secondary_activities, sst.site_activity_settings,
  sst.tenant_critical_activities TO app_backend;

GRANT EXECUTE ON FUNCTION app.risk_level_rank(app.risk_level) TO app_backend;
GRANT EXECUTE ON FUNCTION app.resolve_activity_profile(text) TO app_backend;
GRANT EXECUTE ON FUNCTION app.resolve_tenant_effective_risk(uuid) TO app_backend;
GRANT EXECUTE ON FUNCTION app.max_site_risk(uuid) TO app_backend;
GRANT EXECUTE ON FUNCTION app.recompute_tenant_profile(uuid) TO app_backend;

-- ----------------------------------------------------------------------------
-- 7. Backfill conservador y demo
-- ----------------------------------------------------------------------------
INSERT INTO sst.tenant_activity_settings (tenant_id, use_activity_risk)
SELECT t.id, false
  FROM core.tenants t
 WHERE t.deleted_at IS NULL
ON CONFLICT (tenant_id) DO NOTHING;

DO $$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT id FROM core.tenants WHERE deleted_at IS NULL LOOP
    PERFORM app.recompute_tenant_profile(r.id);
  END LOOP;
END $$;

-- Datos demo de la clínica: no se aplican a otras empresas.
DO $$
DECLARE
  v_tenant uuid;
BEGIN
  SELECT t.id INTO v_tenant
    FROM core.tenants t
   WHERE t.slug = 'demo-integral'
     AND t.deleted_at IS NULL
   LIMIT 1;

  IF v_tenant IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO sst.tenant_activity_settings (
    tenant_id, main_activity_code, use_activity_risk,
    risk_override, risk_override_reason, force_full_set_on_critical
  ) VALUES (
    v_tenant, '3861001', true,
    'V', 'Clasificación demo de clínica de alta complejidad; validar con la ARL.',
    true
  )
  ON CONFLICT (tenant_id) DO UPDATE SET
    main_activity_code = EXCLUDED.main_activity_code,
    use_activity_risk = EXCLUDED.use_activity_risk,
    risk_override = EXCLUDED.risk_override,
    risk_override_reason = EXCLUDED.risk_override_reason,
    force_full_set_on_critical = EXCLUDED.force_full_set_on_critical,
    updated_at = now();

  INSERT INTO sst.tenant_secondary_activities (tenant_id, activity_code, notes)
  VALUES (v_tenant, '2862101', 'Consulta médica ambulatoria demo')
  ON CONFLICT (tenant_id, activity_code) DO NOTHING;

  INSERT INTO sst.tenant_critical_activities (
    tenant_id, site_id, activity_code, source, is_active,
    start_date, notes
  )
  SELECT v_tenant, NULL, v.code, 'profile', true, current_date, v.notes
    FROM (VALUES
      ('IONIZING_RADIATION', 'Dosimetría mensual demo'),
      ('BIOLOGICAL', 'Vigilancia epidemiológica demo'),
      ('HAZARDOUS_CHEMICALS', 'Inventario y control de químicos demo'),
      ('ERGONOMIC', 'Evaluación ergonómica demo')
    ) AS v(code, notes)
   WHERE NOT EXISTS (
     SELECT 1
       FROM sst.tenant_critical_activities c
      WHERE c.tenant_id = v_tenant
        AND c.site_id IS NULL
        AND c.activity_code = v.code
        AND c.is_active
        AND c.deleted_at IS NULL
   );

  PERFORM app.recompute_tenant_profile(v_tenant);
END $$;

COMMIT;
