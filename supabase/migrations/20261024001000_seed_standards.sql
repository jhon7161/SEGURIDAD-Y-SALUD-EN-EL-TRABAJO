-- ============================================================================
-- VAMOSTIO · Bloque 1 · 10 · Catálogo limpio de los 60 estándares mínimos
-- Resolución 0312 de 2019. Sets: 7 / 21 / 60.
-- ============================================================================
BEGIN;

INSERT INTO sst.standards_catalog
  (code, title, domain, description, std_set_small, std_set_medium, std_set_large, evidence_types, severity_default, applicable_to)
VALUES
-- ================= SET 7 (base mínima) =================
('E-01','Política de seguridad y salud en el trabajo','planificacion',
 'Política escrita, firmada por el empleador y los colaboradores, con objetivos, presupuesto y revisión.',
 TRUE,TRUE,TRUE, ARRAY['policy_document','signature_list'],'mayor', ARRAY['hr_manager','sst_manager']),

('E-02','Identificación de peligros, evaluación y valoración de riesgos','planificacion',
 'Matriz de peligros por proceso y área, valoración GTC-45 y plan de acción con responsables.',
 TRUE,TRUE,TRUE, ARRAY['risk_matrix','action_plan'],'critico', ARRAY['sst_manager']),

('E-03','Conformación de brigadas de emergencias','practicas_sst',
 'Conformación, capacitación y prueba de brigadas por área según el plan de emergencias.',
 TRUE,TRUE,TRUE, ARRAY['brigade_roster','training_records','drill_report'],'mayor', ARRAY['sst_manager']),

('E-04','Capacitación en SST','capacitacion',
 'Plan de capacitación anual, inducción, reentrenamiento y evaluación de eficacia.',
 TRUE,TRUE,TRUE, ARRAY['training_plan','training_records'],'mayor', ARRAY['sst_manager','hr_manager']),

('E-05','Procedimiento para investigar incidentes, accidentalidad y contingencias','investigacion_ausentismo',
 'Investigación de incidentes y accidentes, análisis de causa raíz y acciones correctivas.',
 TRUE,TRUE,TRUE, ARRAY['investigation_report','capa'],'critico', ARRAY['sst_manager']),

('E-06','Procedimiento para inspeccionar','practicas_sst',
 'Inspecciones planeadas y registros de resultados con acciones correctivas.',
 TRUE,TRUE,TRUE, ARRAY['inspection_report','capa'],'mayor', ARRAY['sst_manager']),

('E-07','Procedimiento de medición y control de la exposición a agentes ocupacionales','practicas_sst',
 'Medición de ruido, polvo, químicos y otros agentes; comparación con límites permisibles.',
 TRUE,TRUE,TRUE, ARRAY['measurement_report'],'mayor', ARRAY['sst_manager']),

-- ================= SET 21 (intermedio) =================
('E-08','Manejo de contingencias y plan de emergencias','practicas_sst',
 'Plan de emergencias, rutas de evacuación y coordinación con cuerpos de socorro.',
 FALSE,TRUE,TRUE, ARRAY['emergency_plan','drill_report'],'critico', ARRAY['sst_manager']),

('E-09','Normas de seguridad y salud en el trabajo','politicas',
 'Elaboración, aprobación y difusión de procedimientos de trabajo seguro.',
 FALSE,TRUE,TRUE, ARRAY['procedure_document'],'mayor', ARRAY['sst_manager']),

('E-10','Control de acceso e ingreso de visitantes y contratistas','gestion_contratistas',
 'Registro y control de acceso de visitantes, contratistas y personal de terceros.',
 FALSE,TRUE,TRUE, ARRAY['visitor_log','contractor_register'],'menor', ARRAY['sst_manager']),

('E-11','Programa de gestión de seguridad y salud para contratistas','gestion_contratistas',
 'Coordinación SST con contratistas, verificación documental e intercambio de información.',
 FALSE,TRUE,TRUE, ARRAY['contractor_sst_agreement','coordination_act'],'mayor', ARRAY['sst_manager']),

('E-12','Identificación, evaluación y control de fuentes de riesgo para trabajos en alturas','practicas_sst',
 'Requisitos, permisos de trabajo, EPP y procedimientos para trabajos en alturas.',
 FALSE,TRUE,TRUE, ARRAY['work_permit','height_training'],'critico', ARRAY['sst_manager']),

('E-13','Procedimiento de trabajo en espacios confinados','practicas_sst',
 'Permisos de entrada, medición de atmósfera, vigilancia y rescate.',
 FALSE,TRUE,TRUE, ARRAY['permit_entry','atmosphere_log'],'critico', ARRAY['sst_manager']),

('E-14','Procedimiento para trabajos en caliente','practicas_sst',
 'Permisos de trabajo en caliente, control de chispas y control de fuentes de ignición.',
 FALSE,TRUE,TRUE, ARRAY['hot_work_permit'],'critico', ARRAY['sst_manager']),

('E-15','Control de trabajos en redes de energía eléctrica','practicas_sst',
 'Certificación de electricistas, bloqueo y etiquetado, análisis de riesgo eléctrico.',
 FALSE,TRUE,TRUE, ARRAY['electrical_certification','lockout_log'],'critico', ARRAY['sst_manager']),

('E-16','Procedimiento para el uso de maquinaria y equipos','practicas_sst',
 'Operadores certificados, inspecciones preoperacionales y mantenimiento.',
 FALSE,TRUE,TRUE, ARRAY['operator_license','preop_inspection'],'critico', ARRAY['sst_manager']),

('E-17','Procedimiento de señalización y demarcación','locacion',
 'Señalización de áreas, zonas de riesgo, rutas de evacuación y elementos de protección.',
 FALSE,TRUE,TRUE, ARRAY['signage_photos','zone_map'],'mayor', ARRAY['sst_manager']),

('E-18','Procedimiento de mantenimiento de zonas de trabajo y zonas industriales','locacion',
 'Orden y aseo, iluminación, ventilación, superficies y pasillos de tránsito.',
 FALSE,TRUE,TRUE, ARRAY['housekeeping_checklist'],'menor', ARRAY['sst_manager']),

('E-19','Procedimiento de instalación de protección colectiva','locacion',
 'Guardas, barreras, sistemas de ventilación y protección colectiva instalada.',
 FALSE,TRUE,TRUE, ARRAY['collective_protection_photos'],'mayor', ARRAY['sst_manager']),

('E-20','Procedimiento de gestión de elementos de protección personal (EPP)','practicas_sst',
 'Selección, entrega, reposición, capacitación de uso y control de desgaste.',
 FALSE,TRUE,TRUE, ARRAY['ppe_delivery_log','ppe_inspection'],'mayor', ARRAY['sst_manager']),

('E-21','Procedimiento para el control de los agentes cancerígenos','practicas_sst',
 'Identificación, exposición, medidas de control y protocolo de descontaminación.',
 FALSE,TRUE,TRUE, ARRAY['exposure_profile','decontamination_protocol'],'critico', ARRAY['sst_manager']),

-- ================= SET 60 (completo) =================
('E-22','Comité de convivencia laboral','comites',
 'Conformación, notificación, reuniones y seguimiento de compromisos con confidencialidad.',
 FALSE,FALSE,TRUE, ARRAY['constitution_act','meeting_acts','commitment_status'],'mayor', ARRAY['sst_manager','company_admin']),

('E-23','Comité paritario de seguridad y salud en el trabajo (COPASST)','comites',
 'Elecciones paritarias, acta de conformación, reuniones mensuales y actas.',
 FALSE,FALSE,TRUE, ARRAY['election_results','constitution_act','meeting_acts'],'mayor', ARRAY['sst_manager']),

('E-24','Investigación de accidentes de trabajo','investigacion_ausentismo',
 'Investigación de accidentes de trabajo, comité de investigación, ampliaciones y sanciones.',
 FALSE,FALSE,TRUE, ARRAY['accident_investigation','committee_acts'],'critico', ARRAY['sst_manager']),

('E-25','Investigación de incidentes y enfermedades laborales','investigacion_ausentismo',
 'Investigación de incidentes, análisis de enfermedades laborales y seguimiento a controles.',
 FALSE,FALSE,TRUE, ARRAY['incident_investigation','disease_record'],'critico', ARRAY['sst_manager']),

('E-26','Planeación de la gestión del riesgo de SST','planificacion',
 'Plan de trabajo anual de SST, presupuesto, objetivos e indicadores.',
 FALSE,FALSE,TRUE, ARRAY['annual_sst_plan','budget_approval'],'mayor', ARRAY['sst_manager']),

('E-27','Comités de seguridad y salud en el trabajo por centro de trabajo','comites',
 'Comités por centro de trabajo, reuniones, actas y seguimiento.',
 FALSE,FALSE,TRUE, ARRAY['committee_acts','attendance'],'mayor', ARRAY['sst_manager']),

('E-28','Gestión de la seguridad y salud en el trabajo de contratistas','gestion_contratistas',
 'Coordinación contractual SST, verificación documental y auditoría.',
 FALSE,FALSE,TRUE, ARRAY['contractor_audit'],'mayor', ARRAY['sst_manager']),

('E-29','Evaluación de proveedores y contratistas','gestion_contratistas',
 'Evaluación previa de proveedores y contratistas, verificación de antecedentes SST.',
 FALSE,FALSE,TRUE, ARRAY['supplier_assessment'],'menor', ARRAY['sst_manager']),

('E-30','Gestión de la seguridad y salud en el trabajo en la selección de personal','seleccion_ingreso',
 'Proceso de selección, evaluación de riesgos del cargo y requisitos de EPP.',
 FALSE,FALSE,TRUE, ARRAY['selection_checklist','job_risk_profile'],'mayor', ARRAY['hr_manager','sst_manager']),

('E-31','Evaluación y reubicación del trabajador','seleccion_ingreso',
 'Evaluaciones médicas de ingreso, cambio de cargo y egreso; restricciones y reubicación.',
 FALSE,FALSE,TRUE, ARRAY['medical_exam','restriction_report'],'critico', ARRAY['sst_manager','hr_manager']),

('E-32','Formación SST en el puesto de trabajo','capacitacion',
 'Capacitación específica por cargo, riesgo y periodicidad definida.',
 FALSE,FALSE,TRUE, ARRAY['specific_training_records'],'mayor', ARRAY['sst_manager']),

('E-33','Capacitación para brigadistas','capacitacion',
 'Capacitación y certificación de brigadistas de emergencias con horas certificadas.',
 FALSE,FALSE,TRUE, ARRAY['brigade_certification'],'mayor', ARRAY['sst_manager']),

('E-34','Capacitación para trabajos en alturas','capacitacion',
 'Capacitación y acreditación de directores de trabajos en alturas.',
 FALSE,FALSE,TRUE, ARRAY['height_certification'],'critico', ARRAY['sst_manager']),

('E-35','Capacitación en espacios confinados','capacitacion',
 'Entrenamiento y certificación de entrantes en espacios confinados.',
 FALSE,FALSE,TRUE, ARRAY['confined_space_certification'],'critico', ARRAY['sst_manager']),

('E-36','Capacitación en trabajo en caliente','capacitacion',
 'Entrenamiento y certificación para trabajos en caliente.',
 FALSE,FALSE,TRUE, ARRAY['hot_work_certification'],'critico', ARRAY['sst_manager']),

('E-37','Políticas y procedimientos de SST','politicas',
 'Inventario de políticas, procedimientos y estándares documentados.',
 FALSE,FALSE,TRUE, ARRAY['procedure_index','approval_records'],'mayor', ARRAY['sst_manager']),

('E-38','Procedimientos para la gestión de riesgos psicosociales','psicosocial',
 'Identificación, intervención y seguimiento de factores de riesgo psicosocial.',
 FALSE,FALSE,TRUE, ARRAY['psychosocial_assessment','intervention_plan'],'mayor', ARRAY['sst_manager','hr_manager']),

('E-39','Evaluación de puestos de trabajo','locacion',
 'Evaluación ergonómica de puestos, herramientas de trabajo y requerimientos del puesto.',
 FALSE,FALSE,TRUE, ARRAY['ergonomic_assessment','job_measurements'],'mayor', ARRAY['sst_manager']),

('E-40','Control de agentes de riesgo directo','practicas_sst',
 'Control de exposición a agentes de riesgo directo por cargo.',
 FALSE,FALSE,TRUE, ARRAY['exposure_control_plan'],'mayor', ARRAY['sst_manager']),

('E-41','Control de agentes de riesgo indirecto','practicas_sst',
 'Control de exposición a agentes de riesgo indirecto.',
 FALSE,FALSE,TRUE, ARRAY['exposure_control_plan'],'mayor', ARRAY['sst_manager']),

('E-42','Plan de gestión de residuos peligrosos','practicas_sst',
 'Identificación, almacenamiento, marcado y disposición de residuos peligrosos.',
 FALSE,FALSE,TRUE, ARRAY['waste_manifest','storage_photos'],'mayor', ARRAY['sst_manager']),

('E-43','Gestión de sustancias químicas','practicas_sst',
 'Inventario, fichas de datos de seguridad, etiquetado y almacenamiento.',
 FALSE,FALSE,TRUE, ARRAY['chemical_inventory','sds','labels_photos'],'critico', ARRAY['sst_manager']),

('E-44','Programa de gestión de residuos sólidos','practicas_sst',
 'Segregación, separación, valorización y disposición final.',
 FALSE,FALSE,TRUE, ARRAY['waste_plan','segregation_photos'],'menor', ARRAY['sst_manager']),

('E-45','Procedimiento para el control de la exposición a agentes cancerígenos','practicas_sst',
 'Protocolo de exposición, protección respiratoria, aislamiento y vigilancia de la salud.',
 FALSE,FALSE,TRUE, ARRAY['exposure_protocol','medical_surveillance'],'critico', ARRAY['sst_manager']),

('E-46','Políticas de seguridad y salud en el trabajo en empresas con riesgo IV y V','politicas',
 'Conjunto ampliado de políticas para empresas de alto riesgo y mayor exigencia documental.',
 FALSE,FALSE,TRUE, ARRAY['policy_set','committee_acts','training_plan'],'critico', ARRAY['sst_manager']),

('E-47','Planos, croquis y mapas de riesgos','planos',
 'Planos de evacuación, puntos de encuentro, zonas de riesgo y rutas de evacuación.',
 FALSE,FALSE,TRUE, ARRAY['floor_plans','evacuation_map','meeting_points'],'mayor', ARRAY['sst_manager']),

('E-48','Esquemas de protección contra incendios','planos',
 'Sistema de protección contra incendios, extintores, gabinetes y red de hidrantes.',
 FALSE,FALSE,TRUE, ARRAY['fire_protection_plan','extinguisher_register'],'critico', ARRAY['sst_manager']),

('E-49','Sistema de señalización de emergencia','planos',
 'Señalización fotoluminiscente, rutas y salidas de emergencia.',
 FALSE,FALSE,TRUE, ARRAY['signage_photos'],'mayor', ARRAY['sst_manager']),

('E-50','Planos de evacuación de emergencia','planos',
 'Planos de evacuación por planta, rutas alternativas y punto de encuentro.',
 FALSE,FALSE,TRUE, ARRAY['evacuation_plan','drill_report'],'mayor', ARRAY['sst_manager']),

('E-51','Inspección de elementos de protección contra incendios','practicas_sst',
 'Inspección, mantenimiento y recarga de extintores, gabinetes e hidrantes.',
 FALSE,FALSE,TRUE, ARRAY['extinguisher_inspection','maintenance_log'],'mayor', ARRAY['sst_manager']),

('E-52','Mantenimiento de sistemas de protección contra incendios','practicas_sst',
 'Plan de mantenimiento de la red contra incendios y alarma.',
 FALSE,FALSE,TRUE, ARRAY['maintenance_contract','service_log'],'mayor', ARRAY['sst_manager']),

('E-53','Procedimiento para el mantenimiento de la maquinaria y equipos','practicas_sst',
 'Plan de mantenimiento preventivo y correctivo, historial de intervenciones.',
 FALSE,FALSE,TRUE, ARRAY['maintenance_plan','history'],'mayor', ARRAY['sst_manager']),

('E-54','EPP para trabajos de alto riesgo','practicas_sst',
 'EPP específico para trabajos en alturas, espacios confinados, caliente y eléctrico.',
 FALSE,FALSE,TRUE, ARRAY['ppe_register','ppe_delivery_log'],'critico', ARRAY['sst_manager']),

('E-55','Almacenamiento de sustancias químicas','practicas_sst',
 'Bodega química, estanterías, compatibilidad y matriz de segregación.',
 FALSE,FALSE,TRUE, ARRAY['storage_photos','segregation_matrix'],'critico', ARRAY['sst_manager']),

('E-56','Medición de la exposición a agentes de ruido','practicas_sst',
 'Medición de ruido, dosimetría y control de exposición ocupacional.',
 FALSE,FALSE,TRUE, ARRAY['noise_measurement','dosimetry'],'mayor', ARRAY['sst_manager']),

('E-57','Medición de la exposición a agentes de polvo','practicas_sst',
 'Medición de polvo respirable, sílice y control de exposición.',
 FALSE,FALSE,TRUE, ARRAY['dust_measurement'],'mayor', ARRAY['sst_manager']),

('E-58','Medición de la exposición a agentes químicos','practicas_sst',
 'Medición de contaminantes químicos y comparación con límites permisibles.',
 FALSE,FALSE,TRUE, ARRAY['chemical_measurement'],'mayor', ARRAY['sst_manager']),

('E-59','Estudio de postura biomecánica de puestos de trabajo','locacion',
 'Estudio biomecánico, método NIOSH, carga postural y evaluación de máquinas.',
 FALSE,FALSE,TRUE, ARRAY['biomechanical_study','niosh_evaluation'],'mayor', ARRAY['sst_manager']),

('E-60','Gestión del riesgo psicosocial y programa de intervención','psicosocial',
 'Batería de instrumentos, intervención, seguimiento de casos y métricas de salud mental.',
 FALSE,FALSE,TRUE, ARRAY['psychosocial_assessment','intervention_log'],'mayor', ARRAY['sst_manager','hr_manager'])
ON CONFLICT (code) DO UPDATE SET
  title = EXCLUDED.title,
  domain = EXCLUDED.domain,
  description = EXCLUDED.description,
  std_set_small = EXCLUDED.std_set_small,
  std_set_medium = EXCLUDED.std_set_medium,
  std_set_large = EXCLUDED.std_set_large,
  evidence_types = EXCLUDED.evidence_types,
  severity_default = EXCLUDED.severity_default,
  applicable_to = EXCLUDED.applicable_to;

DO $$
DECLARE
  v_total  integer;
  v_small  integer;
  v_medium integer;
  v_large  integer;
BEGIN
  SELECT count(*) INTO v_total  FROM sst.standards_catalog;
  SELECT count(*) INTO v_small  FROM sst.standards_catalog WHERE std_set_small;
  SELECT count(*) INTO v_medium FROM sst.standards_catalog WHERE std_set_medium;
  SELECT count(*) INTO v_large  FROM sst.standards_catalog WHERE std_set_large;

  IF v_total <> 60 OR v_small <> 7 OR v_medium <> 21 OR v_large <> 60 THEN
    RAISE EXCEPTION 'Catálogo inválido: total=%, small=%, medium=%, large=%', v_total, v_small, v_medium, v_large;
  END IF;
END $$;

COMMIT;
