-- ============================================================================
-- VAMOSTIO · SST · Autoevaluación de estándares mínimos
-- Resolución 0312 de 2019 · Artículo 27 (Tabla de Valores)
--
-- Reemplaza el catálogo genérico E-01..E-60 por los 60 ítems oficiales con
-- código, ciclo, grupo, peso y criterio de verificación. Agrega la evaluación
-- anual por empresa y el detalle por estándar.
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Enums de autoevaluación
-- ---------------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE sst.standard_cycle AS ENUM ('planear', 'hacer', 'verificar', 'actuar');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE sst.standard_verification_mode AS ENUM ('auto', 'mixed', 'manual');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE sst.self_assessment_status AS ENUM ('draft', 'in_review', 'finalized');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE sst.self_assessment_item_status AS ENUM (
    'pending', 'compliant', 'partial', 'non_compliant', 'not_applicable'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE sst.self_assessment_rating AS ENUM (
    'critico', 'moderadamente_aceptable', 'aceptable'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ---------------------------------------------------------------------------
-- 2. Catálogo: columnas de ciclo, grupo, peso y verificación
-- ---------------------------------------------------------------------------
ALTER TABLE sst.standards_catalog
  ADD COLUMN IF NOT EXISTS cycle sst.standard_cycle,
  ADD COLUMN IF NOT EXISTS group_code text,
  ADD COLUMN IF NOT EXISTS group_name text,
  ADD COLUMN IF NOT EXISTS weight numeric(6,2) NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS verification_mode sst.standard_verification_mode NOT NULL DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS auto_rule text,
  ADD COLUMN IF NOT EXISTS module_hint text,
  ADD COLUMN IF NOT EXISTS verification_criteria text,
  ADD COLUMN IF NOT EXISTS legal_reference text;

COMMENT ON COLUMN sst.standards_catalog.weight IS
  'Peso del ítem en la Tabla de Valores del artículo 27. Los 60 ítems suman 100.';
COMMENT ON COLUMN sst.standards_catalog.auto_rule IS
  'Regla interna que calcula evidencia automática con los módulos existentes.';
COMMENT ON COLUMN sst.standards_catalog.module_hint IS
  'Módulo o fuente que alimentará el estándar; útil para el plan de trabajo.';

-- Los códigos anteriores (E-01...) no corresponden a la Tabla de Valores.
UPDATE sst.standards_catalog
   SET deleted_at = now(),
       updated_at = now()
 WHERE deleted_at IS NULL
   AND code NOT LIKE '%.%';

-- ---------------------------------------------------------------------------
-- 3. Catálogo oficial de los 60 estándares
-- ---------------------------------------------------------------------------
WITH catalog (
  code, title, description, weight, cycle, group_code, group_name,
  verification_mode, auto_rule, module_hint, sort_order, verification_criteria
) AS (
  VALUES
  -- I. Planear · Recursos (10%)
  ('1.1.1', $$Responsable del SG-SST$$,
   $$Asignar una persona con licencia vigente en SST, curso virtual de 50 horas y experiencia certificada para diseñar e implementar el SG-SST.$$,
   0.5, 'planear', 'recursos', 'I. Recursos', 'manual', NULL, $$Asignación documentada del responsable y hoja de vida con soportes.$$, 10,
   $$Documento de asignación, licencia SST, certificado de 50 horas y soportes de experiencia.$$),
  ('1.1.2', $$Responsabilidades en el SG-SST$$,
   $$Asignar y documentar responsabilidades específicas en SST a todos los niveles de la organización.$$,
   0.5, 'planear', 'recursos', 'I. Recursos', 'manual', NULL, $$Asignación de responsabilidades.$$, 20,
   $$Documento vigente con responsables por nivel, cargo o proceso.$$),
  ('1.1.3', $$Asignación de recursos para el SG-SST$$,
   $$Definir y asignar talento humano, recursos financieros, técnicos y tecnológicos para implementar y mantener el SG-SST.$$,
   0.5, 'planear', 'recursos', 'I. Recursos', 'manual', NULL, $$Presupuesto y plan de trabajo anual.$$, 30,
   $$Presupuesto aprobado y evidencias de asignación de recursos.$$),
  ('1.1.4', $$Afiliación al Sistema General de Riesgos Laborales$$,
   $$Garantizar que todos los trabajadores estén afiliados a salud, pensión y riesgos laborales.$$,
   0.5, 'planear', 'recursos', 'I. Recursos', 'auto', 'arl_affiliation', $$Afiliaciones de seguridad social.$$, 40,
   $$Listado de trabajadores contrastado con afiliaciones y pagos de seguridad social.$$),
  ('1.1.5', $$Trabajadores de alto riesgo y pensión especial$$,
   $$Identificar a los trabajadores en actividades de alto riesgo y cotizar la pensión especial cuando aplique.$$,
   0.5, 'planear', 'recursos', 'I. Recursos', 'manual', NULL, $$Identificación de alto riesgo.$$, 50,
   $$Listado de trabajadores de alto riesgo y soportes de cotización especial.$$),
  ('1.1.6', $$Conformación COPASST$$,
   $$Conformar y garantizar el funcionamiento del Comité Paritario de Seguridad y Salud en el Trabajo.$$,
   0.5, 'planear', 'recursos', 'I. Recursos', 'manual', NULL, $$Módulo de comités (por crear).$$, 60,
   $$Convocatoria, elección, acta de constitución y actas de reunión.$$),
  ('1.1.7', $$Capacitación COPASST$$,
   $$Capacitar a los integrantes del COPASST para el cumplimiento efectivo de sus responsabilidades.$$,
   0.5, 'planear', 'recursos', 'I. Recursos', 'manual', NULL, $$Módulo de capacitaciones (por crear).$$, 70,
   $$Registros de capacitación y asistencia de los integrantes del COPASST.$$),
  ('1.1.8', $$Conformación Comité de Convivencia Laboral$$,
   $$Conformar y garantizar el funcionamiento del Comité de Convivencia Laboral.$$,
   0.5, 'planear', 'recursos', 'I. Recursos', 'manual', NULL, $$Módulo de comités (por crear).$$, 80,
   $$Acta de conformación, actas de reunión e informes de gestión.$$),

  -- I. Planear · Capacitación (6%)
  ('1.2.1', $$Programa de capacitación de promoción y prevención$$,
   $$Elaborar y ejecutar el programa anual de capacitación en promoción y prevención, alineado con los peligros prioritarios.$$,
   2, 'planear', 'capacitacion', 'I. Capacitación', 'manual', NULL, $$Módulo de capacitaciones (por crear).$$, 90,
   $$Programa anual, matriz de peligros y soportes de ejecución con firmas.$$),
  ('1.2.2', $$Inducción y reinducción en SST$$,
   $$Realizar inducción y reinducción en SST antes del inicio de labores y de forma periódica.$$,
   2, 'planear', 'capacitacion', 'I. Capacitación', 'manual', NULL, $$Módulo de capacitaciones (por crear).$$, 100,
   $$Listas de asistencia y soportes de inducción/reinducción.$$),
  ('1.2.3', $$Responsables del SG-SST con curso de 50 horas$$,
   $$Acreditar que los responsables del SG-SST aprobaron el curso virtual de 50 horas del Ministerio del Trabajo.$$,
   2, 'planear', 'capacitacion', 'I. Capacitación', 'manual', NULL, $$Certificaciones de SST.$$, 110,
   $$Certificado de aprobación del curso de 50 horas a nombre del responsable.$$),

  -- II. Planear · Gestión integral (15%)
  ('2.1.1', $$Política del SG-SST$$,
   $$Política escrita, fechada, firmada por el representante legal, comunicada y revisada al menos una vez al año.$$,
   1, 'planear', 'gestion_integral', 'II. Gestión integral', 'manual', NULL, $$Política SST (por crear).$$, 120,
   $$Política vigente y evidencias de divulgación al COPASST y a los trabajadores.$$),
  ('2.2.1', $$Objetivos del SG-SST$$,
   $$Objetivos claros, medibles, cuantificables, con metas, documentados, revisados y comunicados.$$,
   1, 'planear', 'gestion_integral', 'II. Gestión integral', 'manual', NULL, $$Objetivos SST (por crear).$$, 130,
   $$Documento de objetivos y evidencias de difusión y revisión.$$),
  ('2.3.1', $$Evaluación inicial del SG-SST$$,
   $$Realizar la evaluación inicial para identificar prioridades y establecer o actualizar el plan anual.$$,
   1, 'planear', 'gestion_integral', 'II. Gestión integral', 'manual', NULL, $$Evaluación inicial (por crear).$$, 140,
   $$Documento de evaluación inicial con matriz legal, peligros, controles, capacitaciones, EMO e indicadores.$$),
  ('2.4.1', $$Plan Anual de Trabajo$$,
   $$Plan anual firmado por el empleador y el responsable del SG-SST con objetivos, metas, responsabilidades, recursos y cronograma.$$,
   2, 'planear', 'gestion_integral', 'II. Gestión integral', 'manual', NULL, $$Plan anual SST (por crear).$$, 150,
   $$Plan anual vigente y evidencias de avance o planes de mejora.$$),
  ('2.5.1', $$Archivo y retención documental$$,
   $$Sistema de archivo y retención documental para los registros y documentos que soportan el SG-SST.$$,
   2, 'planear', 'gestion_integral', 'II. Gestión integral', 'manual', NULL, $$Documentos y archivo SST (por completar).$$, 160,
   $$Inventario documental, criterios de retención y muestreo de legibilidad y acceso.$$),
  ('2.6.1', $$Rendición de cuentas$$,
   $$Realizar anualmente la rendición de cuentas del SG-SST e incluir a todos los niveles de la empresa.$$,
   1, 'planear', 'gestion_integral', 'II. Gestión integral', 'manual', NULL, $$Rendición de cuentas (por crear).$$, 170,
   $$Registros de la rendición de cuentas anual y mecanismos utilizados.$$),
  ('2.7.1', $$Matriz legal$$,
   $$Matriz legal actualizada con las normas aplicables en riesgos laborales y las normas técnicas según los peligros identificados.$$,
   2, 'planear', 'gestion_integral', 'II. Gestión integral', 'manual', NULL, $$Matriz legal (por crear).$$, 180,
   $$Matriz legal vigente y evidencia de revisión.$$),
  ('2.8.1', $$Mecanismos de comunicación y auto reporte$$,
   $$Mecanismos eficaces para recibir y responder comunicaciones internas y externas en SST, incluido el auto reporte de condiciones de trabajo y salud.$$,
   1, 'planear', 'gestion_integral', 'II. Gestión integral', 'manual', NULL, $$Comunicaciones SST (por crear).$$, 190,
   $$Canales definidos, registros de comunicaciones y auto reportes.$$),
  ('2.9.1', $$Identificación y evaluación para adquisición de bienes y servicios$$,
   $$Procedimiento para identificar y evaluar las especificaciones de SST en compras y adquisiciones.$$,
   1, 'planear', 'gestion_integral', 'II. Gestión integral', 'manual', NULL, $$Compras y proveedores (por crear).$$, 200,
   $$Procedimiento de compras con criterios de SST y evidencias de aplicación.$$),
  ('2.10.1', $$Evaluación y selección de proveedores y contratistas$$,
   $$Criterios de SST para evaluar y seleccionar proveedores y contratistas.$$,
   2, 'planear', 'gestion_integral', 'II. Gestión integral', 'manual', NULL, $$Proveedores y contratistas (por crear).$$, 210,
   $$Documento de criterios y registros de evaluación de proveedores.$$),
  ('2.11.1', $$Gestión del cambio$$,
   $$Procedimiento para evaluar el impacto de cambios internos o externos sobre la SST.$$,
   1, 'planear', 'gestion_integral', 'II. Gestión integral', 'manual', NULL, $$Gestión del cambio (por crear).$$, 220,
   $$Procedimiento y registros de evaluación de cambios.$$),

  -- II. Hacer · Gestión de la salud (20%)
  ('3.1.1', $$Descripción sociodemográfica y diagnóstico de condiciones de salud$$,
   $$Recolectar la descripción sociodemográfica y el diagnóstico de condiciones de salud de los trabajadores del último año.$$,
   1, 'hacer', 'salud', 'III. Gestión de la salud', 'mixed', 'employee_demographics', $$Colaboradores y EMO.$$, 230,
   $$Documento consolidado con variables sociodemográficas y diagnóstico de salud.$$),
  ('3.1.2', $$Actividades de medicina del trabajo y promoción de la salud$$,
   $$Desarrollar actividades de medicina del trabajo, prevención y promoción según el diagnóstico de salud y los riesgos prioritarios.$$,
   1, 'hacer', 'salud', 'III. Gestión de la salud', 'manual', NULL, $$Medicina del trabajo (por crear).$$, 240,
   $$Programa de actividades y evidencias de ejecución.$$),
  ('3.1.3', $$Información al médico de los perfiles de cargo$$,
   $$Informar al médico evaluador los perfiles de cargo, tareas y medio en que se desarrolla la labor.$$,
   1, 'hacer', 'salud', 'III. Gestión de la salud', 'mixed', 'job_profile_coverage', $$Perfiles de cargo.$$, 250,
   $$Perfiles de cargo y evidencia de remisión al médico evaluador.$$),
  ('3.1.4', $$Evaluaciones médicas ocupacionales$$,
   $$Realizar evaluaciones médicas ocupacionales según los peligros, la periodicidad y la normatividad, y comunicar los resultados al trabajador.$$,
   1, 'hacer', 'salud', 'III. Gestión de la salud', 'auto', 'emo_current', $$Módulo EMO.$$, 260,
   $$Conceptos de aptitud, definición de periodicidad y comunicación escrita de resultados.$$),
  ('3.1.5', $$Custodia de historias clínicas$$,
   $$Mantener la custodia de las historias clínicas a cargo de una IPS de SST o del médico evaluador.$$,
   1, 'hacer', 'salud', 'III. Gestión de la salud', 'manual', NULL, $$Custodia documental (por crear).$$, 270,
   $$Soportes de custodia de historias clínicas.$$),
  ('3.1.6', $$Restricciones y recomendaciones médico-laborales$$,
   $$Cumplir las restricciones y recomendaciones de EPS/ARL, adecuar el puesto, reubicar o readaptar cuando se requiera.$$,
   1, 'hacer', 'salud', 'III. Gestión de la salud', 'mixed', 'emo_restrictions', $$EMO y reubicación laboral.$$, 280,
   $$Recomendaciones emitidas y evidencias de adecuación, reubicación o readaptación.$$),
  ('3.1.7', $$Estilos de vida y entornos saludables$$,
   $$Programa para promover estilos de vida y entornos de trabajo saludables, incluida la prevención de tabaquismo, alcoholismo y farmacodependencia.$$,
   1, 'hacer', 'salud', 'III. Gestión de la salud', 'manual', NULL, $$Bienestar (por crear).$$, 290,
   $$Programa y registros de campañas y actividades.$$),
  ('3.1.8', $$Agua potable, servicios sanitarios y disposición de basuras$$,
   $$Suministro permanente de agua potable, servicios sanitarios y mecanismos para disponer excretas y basuras.$$,
   1, 'hacer', 'salud', 'III. Gestión de la salud', 'manual', NULL, $$Inspección de instalaciones (por crear).$$, 300,
   $$Registro de inspección y soporte fotográfico.$$),
  ('3.1.9', $$Eliminación de residuos sólidos, líquidos o gaseosos$$,
   $$Eliminar los residuos y los residuos peligrosos sin poner en riesgo a los trabajadores.$$,
   1, 'hacer', 'salud', 'III. Gestión de la salud', 'manual', NULL, $$Gestión de residuos (por crear).$$, 310,
   $$Evidencias de segregación, recolección y disposición; contrato con gestor cuando aplique.$$),

  -- II. Hacer · Registro y reporte (5%)
  ('3.2.1', $$Reporte de accidentes de trabajo y enfermedades laborales$$,
   $$Reportar a la ARL, EPS y Dirección Territorial los accidentes y enfermedades laborales dentro de los dos días hábiles siguientes.$$,
   2, 'hacer', 'salud', 'III. Gestión de la salud', 'manual', NULL, $$Reporte AT/EL (por crear).$$, 320,
   $$Muestreo de FURAT/FUREL y fechas de reporte.$$),
  ('3.2.2', $$Investigación de incidentes, accidentes y enfermedades laborales$$,
   $$Investigar incidentes y accidentes con participación del COPASST, causas básicas e inmediatas y acciones para evitar nuevos casos.$$,
   2, 'hacer', 'salud', 'III. Gestión de la salud', 'manual', NULL, $$Investigación AT/EL (por crear).$$, 330,
   $$Informes de investigación dentro de los 15 días y participación del COPASST.$$),
  ('3.2.3', $$Registro y análisis estadístico de AT/EL$$,
   $$Llevar registro estadístico de accidentes y enfermedades laborales y usar sus conclusiones para mejorar el SG-SST.$$,
   1, 'hacer', 'salud', 'III. Gestión de la salud', 'manual', NULL, $$Indicadores SST (por crear).$$, 340,
   $$Registro actualizado del año y del año anterior, análisis y conclusiones.$$),

  -- II. Hacer · Vigilancia de la salud (6%)
  ('3.3.1', $$Medición de la frecuencia de accidentalidad$$,
   $$Medir la frecuencia de los accidentes al menos una vez al mes y clasificar el origen del peligro.$$,
   1, 'hacer', 'salud', 'III. Gestión de la salud', 'manual', NULL, $$Indicadores SST (por crear).$$, 350,
   $$Resultados del año y del año anterior y análisis por peligro.$$),
  ('3.3.2', $$Medición de la severidad de accidentalidad$$,
   $$Medir la severidad de los accidentes al menos una vez al mes y clasificar el origen del peligro.$$,
   1, 'hacer', 'salud', 'III. Gestión de la salud', 'manual', NULL, $$Indicadores SST (por crear).$$, 360,
   $$Resultados del año y del año anterior y análisis por peligro.$$),
  ('3.3.3', $$Medición de la mortalidad por accidentes de trabajo$$,
   $$Medir la mortalidad por accidentes al menos una vez al año y clasificar el origen del peligro.$$,
   1, 'hacer', 'salud', 'III. Gestión de la salud', 'manual', NULL, $$Indicadores SST (por crear).$$, 370,
   $$Resultados del año y del año anterior y análisis por peligro.$$),
  ('3.3.4', $$Medición de la prevalencia de enfermedad laboral$$,
   $$Medir la prevalencia de la enfermedad laboral al menos una vez al año y clasificar el origen del peligro.$$,
   1, 'hacer', 'salud', 'III. Gestión de la salud', 'manual', NULL, $$Indicadores SST (por crear).$$, 380,
   $$Resultados del año y del año anterior y análisis por peligro.$$),
  ('3.3.5', $$Medición de la incidencia de enfermedad laboral$$,
   $$Medir la incidencia de la enfermedad laboral al menos una vez al año y clasificar el origen del peligro.$$,
   1, 'hacer', 'salud', 'III. Gestión de la salud', 'manual', NULL, $$Indicadores SST (por crear).$$, 390,
   $$Resultados del año y del año anterior y análisis por peligro.$$),
  ('3.3.6', $$Medición del ausentismo por causa médica$$,
   $$Medir el ausentismo por incapacidad laboral y común al menos una vez al mes y clasificar el origen.$$,
   1, 'hacer', 'salud', 'III. Gestión de la salud', 'manual', NULL, $$Indicadores SST (por crear).$$, 400,
   $$Resultados del año y del año anterior y análisis por peligro.$$),

  -- II. Hacer · Peligros y riesgos (30%)
  ('4.1.1', $$Metodología de identificación de peligros y valoración de riesgos$$,
   $$Definir y aplicar una metodología con alcance a todos los procesos, actividades, maquinaria, equipos y centros de trabajo.$$,
   4, 'hacer', 'peligros', 'IV. Gestión de peligros y riesgos', 'manual', NULL, $$Matriz de peligros (por crear).$$, 410,
   $$Documento metodológico, matriz aplicada y verificación en campo.$$),
  ('4.1.2', $$Identificación de peligros con participación de todos los niveles$$,
   $$Identificar peligros y valorar riesgos con participación de trabajadores de todos los niveles, actualizando al menos una vez al año.$$,
   4, 'hacer', 'peligros', 'IV. Gestión de peligros y riesgos', 'mixed', 'area_hazards', $$Higiene · áreas y caracterización.$$, 420,
   $$Evidencias de participación, actualización anual y revisión tras cambios o eventos.$$),
  ('4.1.3', $$Identificación de sustancias carcinógenas o de toxicidad aguda$$,
   $$Priorizar los riesgos de sustancias carcinógenas o de toxicidad aguda y ejecutar acciones de prevención e intervención.$$,
   3, 'hacer', 'peligros', 'IV. Gestión de peligros y riesgos', 'manual', NULL, $$Higiene · sustancias peligrosas.$$, 430,
   $$Inventario de materias primas, clasificación IARC/SGA y acciones de control.$$),
  ('4.1.4', $$Mediciones ambientales, químicas, físicas y biológicas$$,
   $$Realizar mediciones ambientales de los riesgos prioritarios y remitir los resultados al COPASST.$$,
   4, 'hacer', 'peligros', 'IV. Gestión de peligros y riesgos', 'auto', 'hygiene_measurements', $$Higiene · mediciones ambientales.$$, 440,
   $$Soportes de medición, comparación con límites y remisión al COPASST.$$),

  -- II. Hacer · Medidas de prevención y control (15%)
  ('4.2.1', $$Implementación de medidas de prevención y control$$,
   $$Ejecutar medidas de prevención y control según la jerarquización y la valoración de riesgos, priorizando la fuente y el medio.$$,
   2.5, 'hacer', 'peligros', 'IV. Gestión de peligros y riesgos', 'manual', NULL, $$Higiene · alertas y acciones.$$, 450,
   $$Evidencias de ejecución, cronograma en el plan anual y priorización de riesgos.$$),
  ('4.2.2', $$Verificación de medidas por parte de los trabajadores$$,
   $$Verificar que los trabajadores aplican las medidas de prevención y control definidas.$$,
   2.5, 'hacer', 'peligros', 'IV. Gestión de peligros y riesgos', 'manual', NULL, $$Inspecciones (por crear).$$, 460,
   $$Registros de verificación y visita a las instalaciones.$$),
  ('4.2.3', $$Procedimientos, instructivos, fichas y protocolos$$,
   $$Elaborar y entregar procedimientos, instructivos, fichas técnicas y protocolos de SST cuando se requieran.$$,
   2.5, 'hacer', 'peligros', 'IV. Gestión de peligros y riesgos', 'manual', NULL, $$Documentos SST (por crear).$$, 470,
   $$Documentos vigentes y soportes de entrega a los trabajadores.$$),
  ('4.2.4', $$Inspecciones sistemáticas a instalaciones, maquinaria o equipos$$,
   $$Realizar inspecciones sistemáticas con participación del COPASST y formatos de registro.$$,
   2.5, 'hacer', 'peligros', 'IV. Gestión de peligros y riesgos', 'manual', NULL, $$Inspecciones (por crear).$$, 480,
   $$Formatos y evidencias de inspecciones con participación del COPASST.$$),
  ('4.2.5', $$Mantenimiento periódico de instalaciones, equipos, máquinas y herramientas$$,
   $$Realizar mantenimiento periódico según manuales, fichas técnicas e informes de inspección.$$,
   2.5, 'hacer', 'peligros', 'IV. Gestión de peligros y riesgos', 'manual', NULL, $$Mantenimiento (por crear).$$, 490,
   $$Plan de mantenimiento e historial de intervenciones.$$),
  ('4.2.6', $$Entrega de EPP y verificación con contratistas$$,
   $$Suministrar y reponer EPP, capacitar en su uso y verificar su entrega por contratistas y subcontratistas.$$,
   2.5, 'hacer', 'peligros', 'IV. Gestión de peligros y riesgos', 'manual', NULL, $$EPP (por crear).$$, 500,
   $$Registros de entrega y reposición, capacitación y verificación a contratistas.$$),

  -- II. Hacer · Gestión de amenazas (10%)
  ('5.1.1', $$Plan de prevención, preparación y respuesta ante emergencias$$,
   $$Elaborar el plan con amenazas, vulnerabilidad, planos, señalización, simulacros anuales y divulgación.$$,
   5, 'hacer', 'amenazas', 'V. Gestión de amenazas', 'manual', NULL, $$Plan de emergencias (por crear).$$, 510,
   $$Plan, planos, señalización, simulacros y análisis de resultados.$$),
  ('5.1.2', $$Brigada de prevención, preparación y respuesta ante emergencias$$,
   $$Conformar, capacitar y dotar la brigada de emergencias según necesidades y tamaño de la empresa.$$,
   5, 'hacer', 'amenazas', 'V. Gestión de amenazas', 'manual', NULL, $$Brigada de emergencias (por crear).$$, 520,
   $$Documento de conformación, capacitación y dotación.$$),

  -- III. Verificar · Verificación del SG-SST (5%)
  ('6.1.1', $$Definición de indicadores del SG-SST$$,
   $$Definir indicadores para evaluar el SG-SST y tener disponibles los resultados de acuerdo con los indicadores mínimos.$$,
   1.25, 'verificar', 'verificacion', 'VI. Verificación', 'manual', NULL, $$Indicadores SST (por crear).$$, 530,
   $$Indicadores definidos e informe de resultados.$$),
  ('6.1.2', $$Auditoría anual del SG-SST$$,
   $$Realizar una auditoría anual con alcance a todas las áreas, planificada y documentada.$$,
   1.25, 'verificar', 'verificacion', 'VI. Verificación', 'manual', NULL, $$Auditoría SST (por crear).$$, 540,
   $$Programa de auditoría, evidencia de ejecución e informes.$$),
  ('6.1.3', $$Revisión por la alta dirección$$,
   $$Revisar al menos una vez al año el SG-SST, sus resultados y el alcance de la auditoría.$$,
   1.25, 'verificar', 'verificacion', 'VI. Verificación', 'manual', NULL, $$Revisión alta dirección (por crear).$$, 550,
   $$Acta de revisión por la alta dirección y soportes de los aspectos revisados.$$),
  ('6.1.4', $$Planificación de auditorías con el COPASST$$,
   $$Comunicar los resultados de la revisión anual al COPASST y al responsable del SG-SST.$$,
   1.25, 'verificar', 'verificacion', 'VI. Verificación', 'manual', NULL, $$Auditoría SST (por crear).$$, 560,
   $$Documento de revisión anual y comunicación al COPASST.$$),

  -- IV. Actuar · Mejoramiento (10%)
  ('7.1.1', $$Acciones preventivas y correctivas$$,
   $$Definir e implementar acciones preventivas y correctivas con base en la supervisión, inspecciones, indicadores y recomendaciones del COPASST.$$,
   2.5, 'actuar', 'mejoramiento', 'VII. Mejoramiento', 'manual', NULL, $$Plan de mejoramiento (por crear).$$, 570,
   $$Evidencia documental de acciones implementadas y su eficacia.$$),
  ('7.1.2', $$Acciones de mejora por revisión de la alta dirección$$,
   $$Tomar medidas correctivas, preventivas o de mejora cuando la revisión de la alta dirección detecte controles inadecuados o ineficaces.$$,
   2.5, 'actuar', 'mejoramiento', 'VII. Mejoramiento', 'manual', NULL, $$Plan de mejoramiento (por crear).$$, 580,
   $$Evidencia de acciones derivadas de la revisión por la alta dirección.$$),
  ('7.1.3', $$Acciones de mejora por investigaciones de AT/EL$$,
   $$Definir e implementar acciones de mejora con base en las investigaciones de accidentes y enfermedades laborales.$$,
   2.5, 'actuar', 'mejoramiento', 'VII. Mejoramiento', 'manual', NULL, $$Plan de mejoramiento (por crear).$$, 590,
   $$Evidencia de acciones derivadas de las investigaciones y verificación de eficacia.$$),
  ('7.1.4', $$Plan de mejoramiento$$,
   $$Implementar las medidas y acciones correctivas solicitadas por autoridades administrativas y administradoras de riesgos laborales.$$,
   2.5, 'actuar', 'mejoramiento', 'VII. Mejoramiento', 'manual', NULL, $$Plan de mejoramiento (por crear).$$, 600,
   $$Evidencias de acciones correctivas frente a requerimientos y recomendaciones.$$)
)
INSERT INTO sst.standards_catalog (
  code, title, description, domain, applicable_to,
  std_set_small, std_set_medium, std_set_large,
  evidence_types, severity_default, cycle, group_code, group_name,
  weight, sort_order, verification_mode, auto_rule, module_hint,
  verification_criteria, legal_reference
)
SELECT
  code,
  title,
  description,
  CASE
    WHEN code LIKE '5.%' THEN 'planos'::sst.std_domain
    WHEN code LIKE '3.%' OR code LIKE '4.%' THEN 'practicas_sst'::sst.std_domain
    ELSE 'planificacion'::sst.std_domain
  END,
  ARRAY[]::text[],
  code = ANY (ARRAY[
    '1.1.1','1.1.4','1.2.1','2.4.1','3.1.4','4.1.2','4.2.1'
  ]::text[]),
  code = ANY (ARRAY[
    '1.1.1','1.1.3','1.1.4','1.1.6','1.1.8','1.2.1',
    '2.1.1','2.4.1','2.5.1',
    '3.1.1','3.1.2','3.1.4','3.1.6','3.2.1','3.2.2',
    '4.1.2','4.2.5','4.2.6','5.1.1','5.1.2','6.1.3'
  ]::text[]),
  true,
  ARRAY[]::text[],
  'mayor'::sst.finding_severity,
  cycle::sst.standard_cycle,
  group_code,
  group_name,
  weight,
  sort_order,
  verification_mode::sst.standard_verification_mode,
  auto_rule,
  module_hint,
  verification_criteria,
  $$Resolución 0312 de 2019, artículo 27$$
FROM catalog
ON CONFLICT (code) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  domain = EXCLUDED.domain,
  applicable_to = EXCLUDED.applicable_to,
  std_set_small = EXCLUDED.std_set_small,
  std_set_medium = EXCLUDED.std_set_medium,
  std_set_large = EXCLUDED.std_set_large,
  evidence_types = EXCLUDED.evidence_types,
  severity_default = EXCLUDED.severity_default,
  cycle = EXCLUDED.cycle,
  group_code = EXCLUDED.group_code,
  group_name = EXCLUDED.group_name,
  weight = EXCLUDED.weight,
  sort_order = EXCLUDED.sort_order,
  verification_mode = EXCLUDED.verification_mode,
  auto_rule = EXCLUDED.auto_rule,
  module_hint = EXCLUDED.module_hint,
  verification_criteria = EXCLUDED.verification_criteria,
  legal_reference = EXCLUDED.legal_reference,
  deleted_at = NULL,
  updated_at = now();

-- ---------------------------------------------------------------------------
-- 4. Validación del catálogo oficial
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_total  integer;
  v_small  integer;
  v_medium integer;
  v_large  integer;
  v_weight numeric;
BEGIN
  SELECT count(*),
         count(*) FILTER (WHERE std_set_small),
         count(*) FILTER (WHERE std_set_medium),
         count(*) FILTER (WHERE std_set_large),
         coalesce(sum(weight), 0)
    INTO v_total, v_small, v_medium, v_large, v_weight
    FROM sst.standards_catalog
   WHERE deleted_at IS NULL;

  IF v_total <> 60 OR v_small <> 7 OR v_medium <> 21 OR v_large <> 60 THEN
    RAISE EXCEPTION
      'Catálogo SST inválido: total=%, small=%, medium=%, large=%',
      v_total, v_small, v_medium, v_large;
  END IF;

  IF abs(v_weight - 100) > 0.01 THEN
    RAISE EXCEPTION 'El catálogo SST debe sumar 100 puntos y suma %', v_weight;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 5. Autoevaluaciones
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sst.self_assessments (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                 uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  year                      integer NOT NULL CHECK (year BETWEEN 2020 AND 2100),
  status                    sst.self_assessment_status NOT NULL DEFAULT 'draft',
  risk_level                app.risk_level NOT NULL,
  worker_count              integer NOT NULL CHECK (worker_count >= 0),
  standard_set              app.standard_set NOT NULL,
  applicable_standard_count integer NOT NULL CHECK (applicable_standard_count IN (7, 21, 60)),
  applicable_weight         numeric(8,2) NOT NULL DEFAULT 0,
  earned_score              numeric(8,2) NOT NULL DEFAULT 0,
  compliance_pct            numeric(5,2) NOT NULL DEFAULT 0,
  rating                    sst.self_assessment_rating,
  auto_refreshed_at         timestamptz,
  finalized_at              timestamptz,
  finalized_by              uuid REFERENCES auth.users(id),
  created_by                uuid REFERENCES auth.users(id),
  updated_by                uuid REFERENCES auth.users(id),
  created_at                timestamptz NOT NULL DEFAULT now(),
  updated_at                timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, year)
);

CREATE INDEX IF NOT EXISTS idx_self_assessments_tenant_year
  ON sst.self_assessments (tenant_id, year DESC);

COMMENT ON TABLE sst.self_assessments IS
  'Autoevaluación anual de estándares mínimos por empresa (Resolución 0312/2019).';

CREATE TABLE IF NOT EXISTS sst.self_assessment_items (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id   uuid NOT NULL REFERENCES sst.self_assessments(id) ON DELETE CASCADE,
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  standard_id     uuid NOT NULL REFERENCES sst.standards_catalog(id) ON DELETE CASCADE,
  is_applicable   boolean NOT NULL DEFAULT true,
  status          sst.self_assessment_item_status NOT NULL DEFAULT 'pending',
  score           numeric(7,2) NOT NULL DEFAULT 0 CHECK (score >= 0),
  evidence        text,
  evidence_url    text,
  responsible     text,
  due_date        date,
  source          text NOT NULL DEFAULT 'manual' CHECK (source IN ('auto', 'manual')),
  manual_override boolean NOT NULL DEFAULT false,
  auto_detail     jsonb,
  notes           text,
  evaluated_by    uuid REFERENCES auth.users(id),
  evaluated_at    timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (assessment_id, standard_id)
);

CREATE INDEX IF NOT EXISTS idx_self_assessment_items_assessment
  ON sst.self_assessment_items (assessment_id);
CREATE INDEX IF NOT EXISTS idx_self_assessment_items_tenant
  ON sst.self_assessment_items (tenant_id);

COMMENT ON COLUMN sst.self_assessment_items.manual_override IS
  'Si es true, el recálculo automático no sobrescribe la evaluación manual.';

-- ---------------------------------------------------------------------------
-- 6. RLS
-- ---------------------------------------------------------------------------
ALTER TABLE sst.self_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.self_assessment_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY self_assessments_member_select ON sst.self_assessments
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.read')
  );

CREATE POLICY self_assessments_member_insert ON sst.self_assessments
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND (
      (app.has_permission('sst.manage') AND app.tenant_write_allowed(tenant_id))
      OR coalesce(current_setting('app.self_assessment_system', true), '') = 'true'
    )
  );

CREATE POLICY self_assessments_member_update ON sst.self_assessments
  FOR UPDATE USING (
    tenant_id = app.current_tenant_id()
    AND (
      (app.has_permission('sst.manage') AND app.tenant_write_allowed(tenant_id))
      OR coalesce(current_setting('app.self_assessment_system', true), '') = 'true'
    )
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND (
      (app.has_permission('sst.manage') AND app.tenant_write_allowed(tenant_id))
      OR coalesce(current_setting('app.self_assessment_system', true), '') = 'true'
    )
  );

CREATE POLICY self_assessment_items_member_select ON sst.self_assessment_items
  FOR SELECT USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.read')
    AND EXISTS (
      SELECT 1
        FROM sst.self_assessments a
       WHERE a.id = assessment_id
         AND a.tenant_id = app.current_tenant_id()
    )
  );

CREATE POLICY self_assessment_items_member_insert ON sst.self_assessment_items
  FOR INSERT WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND EXISTS (
      SELECT 1
        FROM sst.self_assessments a
       WHERE a.id = assessment_id
         AND a.tenant_id = app.current_tenant_id()
    )
    AND (
      (app.has_permission('sst.manage') AND app.tenant_write_allowed(tenant_id))
      OR coalesce(current_setting('app.self_assessment_system', true), '') = 'true'
    )
  );

CREATE POLICY self_assessment_items_member_update ON sst.self_assessment_items
  FOR UPDATE USING (
    tenant_id = app.current_tenant_id()
    AND EXISTS (
      SELECT 1
        FROM sst.self_assessments a
       WHERE a.id = assessment_id
         AND a.tenant_id = app.current_tenant_id()
    )
    AND (
      (app.has_permission('sst.manage') AND app.tenant_write_allowed(tenant_id))
      OR coalesce(current_setting('app.self_assessment_system', true), '') = 'true'
    )
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND EXISTS (
      SELECT 1
        FROM sst.self_assessments a
       WHERE a.id = assessment_id
         AND a.tenant_id = app.current_tenant_id()
    )
    AND (
      (app.has_permission('sst.manage') AND app.tenant_write_allowed(tenant_id))
      OR coalesce(current_setting('app.self_assessment_system', true), '') = 'true'
    )
  );

-- ---------------------------------------------------------------------------
-- 7. Triggers de actualización y auditoría
-- ---------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_self_assessments_touch ON sst.self_assessments;
CREATE TRIGGER trg_self_assessments_touch
  BEFORE UPDATE ON sst.self_assessments
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_self_assessment_items_touch ON sst.self_assessment_items;
CREATE TRIGGER trg_self_assessment_items_touch
  BEFORE UPDATE ON sst.self_assessment_items
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_self_assessments_audit ON sst.self_assessments;
CREATE TRIGGER trg_self_assessments_audit
  AFTER INSERT OR UPDATE OR DELETE ON sst.self_assessments
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_self_assessment_items_audit ON sst.self_assessment_items;
CREATE TRIGGER trg_self_assessment_items_audit
  AFTER INSERT OR UPDATE OR DELETE ON sst.self_assessment_items
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

-- ---------------------------------------------------------------------------
-- 8. Re-materializar el set legal de cada empresa con el catálogo nuevo
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT tenant_id FROM sst.tenant_profiles LOOP
    PERFORM app.refresh_tenant_standards(r.tenant_id);
  END LOOP;
END $$;

COMMIT;
