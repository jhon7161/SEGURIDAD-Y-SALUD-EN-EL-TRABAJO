-- ============================================================================
-- VAMOSTIO · SST · Misión mensual para equipos especiales de emergencia
-- Detectores de humo, DEA y otros recursos especiales.
-- ============================================================================
BEGIN;

INSERT INTO sst.mission_templates (
  code, title, description, stage, category, target_type, target_value,
  action_path, icon, standard_codes, xp, sort_order, recurrence
) VALUES (
  'monthly.inspection.especiales',
  'Inspeccionar equipos especiales',
  'Detectores de humo, DEA, baterías, accesorios, prueba funcional y acceso.',
  'monthly',
  'inspection',
  'equipment_category',
  'especial|detector|dea|desfibrilador',
  '/app/sst/inspecciones?type=especiales',
  'heart-pulse',
  ARRAY['4.2.4'],
  15,
  37,
  'monthly'
)
ON CONFLICT (code) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  stage = EXCLUDED.stage,
  category = EXCLUDED.category,
  target_type = EXCLUDED.target_type,
  target_value = EXCLUDED.target_value,
  action_path = EXCLUDED.action_path,
  icon = EXCLUDED.icon,
  standard_codes = EXCLUDED.standard_codes,
  xp = EXCLUDED.xp,
  sort_order = EXCLUDED.sort_order,
  recurrence = EXCLUDED.recurrence,
  updated_at = now();

COMMIT;
