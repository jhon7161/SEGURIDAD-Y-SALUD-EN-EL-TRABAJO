-- ============================================================================
-- VAMOSTIO · SST · Misiones de la ronda mensual para camillas y derrames
--
-- La ronda ya inspecciona estos recursos desde el módulo de equipos. Estas
-- plantillas hacen que también cuenten en la campaña mensual y en el avance
-- de inspecciones del periodo.
-- ============================================================================
BEGIN;

INSERT INTO sst.mission_templates (
  code, title, description, stage, category, target_type, target_value,
  action_path, icon, standard_codes, xp, sort_order, recurrence
) VALUES
  (
    'monthly.inspection.camillas',
    'Inspeccionar camillas',
    'Estructura, ruedas, araña, correas, collarín cervical, inmovilizadores y limpieza.',
    'monthly',
    'inspection',
    'equipment_category',
    'camilla',
    '/app/sst/inspecciones?type=camillas',
    'bed',
    ARRAY['4.2.4'],
    15,
    35,
    'monthly'
  ),
  (
    'monthly.inspection.derrames',
    'Inspeccionar kits de derrames',
    'Elementos completos, absorbentes vigentes, guantes, bolsas, señalización y vencimientos.',
    'monthly',
    'inspection',
    'equipment_category',
    'derrame|kit',
    '/app/sst/inspecciones?type=derrames',
    'flask-round',
    ARRAY['4.2.4'],
    15,
    36,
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
