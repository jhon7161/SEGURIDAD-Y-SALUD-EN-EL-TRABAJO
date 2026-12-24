-- Datos demo para unificar la dosimetría con el estándar 1.1.5.
-- Solo aplica a demo-integral y es idempotente.

DO $$
DECLARE
  v_tenant uuid;
  v_area uuid;
  v_carlos uuid;
  v_patricia uuid;
BEGIN
  SELECT id INTO v_tenant
    FROM core.tenants
   WHERE slug = 'demo-integral' AND deleted_at IS NULL
   LIMIT 1;

  IF v_tenant IS NULL THEN
    RAISE NOTICE 'Tenant demo-integral no encontrado. Se omite el seed de dosimetría.';
    RETURN;
  END IF;

  SELECT id INTO v_area
    FROM core.areas
   WHERE tenant_id = v_tenant
     AND name = 'Departamento de Radiología'
     AND deleted_at IS NULL
   LIMIT 1;

  IF v_area IS NULL THEN
    RAISE NOTICE 'Área de radiología no encontrada. Se omite el seed de dosimetría.';
    RETURN;
  END IF;

  INSERT INTO sst.area_characterizations (
    tenant_id, area_id, is_radiation_area, process_description, status
  ) VALUES (
    v_tenant, v_area, true,
    'Área demo de radiología con exposición ocupacional controlada.',
    'characterized'
  )
  ON CONFLICT (tenant_id, area_id) WHERE deleted_at IS NULL
  DO UPDATE SET
    is_radiation_area = true,
    status = 'characterized',
    updated_at = now();

  SELECT id INTO v_carlos
    FROM hr.employees
   WHERE tenant_id = v_tenant AND document_number = '1001100001'
     AND deleted_at IS NULL
   LIMIT 1;

  SELECT id INTO v_patricia
    FROM hr.employees
   WHERE tenant_id = v_tenant AND document_number = '1001100002'
     AND deleted_at IS NULL
   LIMIT 1;

  IF v_carlos IS NULL OR v_patricia IS NULL THEN
    RAISE NOTICE 'Trabajadores demo de radiología no encontrados. Se omite el seed de dosimetría.';
    RETURN;
  END IF;

  INSERT INTO sst.dosimetry_records (
    tenant_id, area_id, employee_id, year, month, dose_msv,
    annual_accumulated_msv, limits, result, measured_at, provider, notes
  ) VALUES
    (v_tenant, v_area, v_carlos, 2026, 9, 0.120, 0.120,
     '{"reference":20,"monthly_warning_msv":1,"monthly_limit_msv":1.67,"annual_warning_msv":15,"annual_limit_msv":20}'::jsonb,
     'compliant', '2026-09-30', 'Laboratorio Dosimétrico Demo', 'Monitoreo mensual demo.'),
    (v_tenant, v_area, v_carlos, 2026, 10, 0.150, 0.270,
     '{"reference":20,"monthly_warning_msv":1,"monthly_limit_msv":1.67,"annual_warning_msv":15,"annual_limit_msv":20}'::jsonb,
     'compliant', '2026-10-31', 'Laboratorio Dosimétrico Demo', 'Monitoreo mensual demo.'),
    (v_tenant, v_area, v_carlos, 2026, 11, 0.110, 0.380,
     '{"reference":20,"monthly_warning_msv":1,"monthly_limit_msv":1.67,"annual_warning_msv":15,"annual_limit_msv":20}'::jsonb,
     'compliant', '2026-11-20', 'Laboratorio Dosimétrico Demo', 'Monitoreo mensual demo.'),
    (v_tenant, v_area, v_patricia, 2026, 9, 0.080, 0.080,
     '{"reference":20,"monthly_warning_msv":1,"monthly_limit_msv":1.67,"annual_warning_msv":15,"annual_limit_msv":20}'::jsonb,
     'compliant', '2026-09-30', 'Laboratorio Dosimétrico Demo', 'Monitoreo mensual demo.'),
    (v_tenant, v_area, v_patricia, 2026, 10, 0.090, 0.170,
     '{"reference":20,"monthly_warning_msv":1,"monthly_limit_msv":1.67,"annual_warning_msv":15,"annual_limit_msv":20}'::jsonb,
     'compliant', '2026-10-31', 'Laboratorio Dosimétrico Demo', 'Monitoreo mensual demo.'),
    (v_tenant, v_area, v_patricia, 2026, 11, 0.100, 0.270,
     '{"reference":20,"monthly_warning_msv":1,"monthly_limit_msv":1.67,"annual_warning_msv":15,"annual_limit_msv":20}'::jsonb,
     'compliant', '2026-11-20', 'Laboratorio Dosimétrico Demo', 'Monitoreo mensual demo.')
  ON CONFLICT DO NOTHING;

  RAISE NOTICE 'Seed de dosimetría demo aplicado para Carlos y Patricia.';
END $$;
