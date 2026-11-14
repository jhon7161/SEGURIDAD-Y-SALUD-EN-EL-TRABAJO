-- ============================================================================
-- VAMOSTIO · Datos demo de equipos, inspecciones y acciones de mejora
-- ============================================================================
BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS uq_sst_equipment_tenant_code
  ON sst.equipment (tenant_id, code)
  WHERE code IS NOT NULL AND deleted_at IS NULL;

DO $$
DECLARE
  v_tenant uuid;
  v_site uuid;
  v_area uuid;
  v_equipment uuid;
  v_inspection uuid;
  v_maintenance uuid;
BEGIN
  SELECT id INTO v_tenant
    FROM core.tenants
   WHERE email = 'contacto@demo-integral.com'
   LIMIT 1;

  IF v_tenant IS NULL THEN
    RETURN;
  END IF;

  IF EXISTS (
    SELECT 1 FROM sst.equipment
     WHERE tenant_id = v_tenant
       AND code = 'EQ-MONT-001'
       AND deleted_at IS NULL
  ) THEN
    RETURN;
  END IF;

  SELECT id INTO v_site
    FROM core.sites
   WHERE tenant_id = v_tenant AND deleted_at IS NULL
   ORDER BY is_main DESC NULLS LAST, created_at
   LIMIT 1;

  SELECT id INTO v_area
    FROM core.areas
   WHERE tenant_id = v_tenant AND deleted_at IS NULL
     AND (v_site IS NULL OR site_id = v_site)
   ORDER BY created_at
   LIMIT 1;

  INSERT INTO sst.equipment (
    tenant_id, site_id, area_id, name, code, category, brand, model,
    serial_number, location_detail, acquisition_date, useful_life_years,
    status, risk_level, risk_factors, other_risks, notes
  ) VALUES (
    v_tenant, v_site, v_area,
    'Montacargas eléctrico TOYOTA 8FBE20', 'EQ-MONT-001', 'Maquinaria',
    'Toyota', '8FBE20', 'MONT-2026-001', 'Bodega principal',
    '2026-01-15', 10, 'active', 'alto',
    '["vibration","lighting","temperature","noise","electrical","mechanical"]'::jsonb,
    'Atrapamiento y caída de objetos.',
    'Equipo de demostración para inspecciones desde el teléfono.'
  ) RETURNING id INTO v_equipment;

  INSERT INTO sst.equipment_events (
    tenant_id, equipment_id, kind, event_date, next_date, result,
    inspector_name, findings, actions
  ) VALUES (
    v_tenant, v_equipment, 'inspection', '2026-11-14', '2026-12-14',
    'with_findings', 'Diana Rojas',
    'Guardas laterales con holgura y señalización incompleta.',
    'Ajustar guardas e instalar señalización reflectiva.'
  ) RETURNING id INTO v_inspection;

  INSERT INTO sst.equipment_events (
    tenant_id, equipment_id, kind, event_date, next_date, result,
    provider, cost, findings, actions, metadata
  ) VALUES (
    v_tenant, v_equipment, 'maintenance', '2026-11-14', '2027-05-14',
    'ok', 'Servicio técnico autorizado', 450000,
    'Mantenimiento preventivo de 500 horas.',
    'Cambio de aceite, revisión de frenos y batería.',
    '{"maintenance_type":"Preventivo"}'::jsonb
  ) RETURNING id INTO v_maintenance;

  INSERT INTO sst.management_records (
    tenant_id, site_id, record_type, standard_codes, title, description,
    start_date, due_date, status, progress, created_by, metadata
  ) VALUES
    (
      v_tenant, v_site, 'mejora', ARRAY['7.1.1','7.1.4'],
      'Acción preventiva · Montacargas eléctrico TOYOTA 8FBE20',
      'Guardas laterales con holgura y señalización incompleta. · Acciones propuestas: Ajustar guardas e instalar señalización reflectiva.',
      '2026-11-14', '2026-12-14', 'planned', 0,
      (SELECT user_id FROM hr.employees WHERE tenant_id = v_tenant AND user_id IS NOT NULL LIMIT 1),
      jsonb_build_object(
        'source', 'equipment_inspection',
        'equipment_id', v_equipment,
        'equipment_event_id', v_inspection,
        'action_type', 'preventiva',
        'inspection_result', 'with_findings'
      )
    ),
    (
      v_tenant, v_site, 'mejora', ARRAY['7.1.1','7.1.4'],
      'Acción correctiva · Montacargas eléctrico TOYOTA 8FBE20',
      'Mantenimiento preventivo de 500 horas. · Acciones propuestas: Cambio de aceite, revisión de frenos y batería.',
      '2026-11-14', '2027-05-14', 'planned', 0,
      (SELECT user_id FROM hr.employees WHERE tenant_id = v_tenant AND user_id IS NOT NULL LIMIT 1),
      jsonb_build_object(
        'source', 'equipment_maintenance',
        'equipment_id', v_equipment,
        'equipment_event_id', v_maintenance,
        'action_type', 'preventiva',
        'inspection_result', 'ok'
      )
    );
END $$;

COMMIT;
