export type SstIndicatorFamilyKey = 'estructura' | 'proceso' | 'resultado';

export type SstIndicatorCatalogType =
  | 'Estructura'
  | 'Norma'
  | 'Proceso'
  | 'Resultado'
  | 'Propio';

export interface SstIndicatorCatalogItem {
  type: Exclude<SstIndicatorCatalogType, 'Propio'>;
  family: SstIndicatorFamilyKey;
  indicator: string;
  formula: string;
  goal: number;
  period: string;
  result: number | null;
  analysis: string;
  responsible: string;
  definition: string;
  interpretation: string;
  threshold: string;
  source: string;
  audience: string;
  official?: boolean;
  standardCode?: string;
  /** Estándar que se abre al hacer clic en la fila del indicador. */
  linkStandardCode?: string;
  sourceStandardCodes?: string[];
}

const AUDIENCE_ALL =
  'Alta dirección, COPASST o Vigía y responsables del SG-SST.';
const AUDIENCE_HR =
  'Alta dirección, Talento Humano, COPASST o Vigía y responsables del SG-SST.';
const AUDIENCE_DIRECTION =
  'Alta dirección, COPASST o Vigía, responsables del SG-SST y jefes de área.';

/**
 * Indicadores del SG-SST alineados con el Decreto 1072 de 2015
 * (artículos 2.2.4.6.19 a 2.2.4.6.22) y con la Resolución 0312 de 2019
 * (estándar 6.1.1 y artículo 30).
 *
 * - Estructura: 11 aspectos del artículo 2.2.4.6.20; se calculan con el
 *   estado de los estándares de la autoevaluación.
 * - Proceso: aspectos del artículo 2.2.4.6.21 y base editable en 6.1.1.
 * - Resultado: 6 indicadores mínimos obligatorios del artículo 30 de la
 *   Resolución 0312 (tipo Norma) y los demás aspectos del artículo
 *   2.2.4.6.22 (tipo Resultado).
 *
 * Las filas base no se copian con botones: se sincronizan al leer el
 * registro del estándar 6.1.1 y las fuentes que alimentan cada indicador.
 */
export const INDICATOR_CATALOG: SstIndicatorCatalogItem[] = [
  // ---------------------------------------------------------------------------
  // ESTRUCTURA · Decreto 1072 de 2015, artículo 2.2.4.6.20 (11 aspectos)
  // ---------------------------------------------------------------------------
  {
    type: 'Estructura',
    family: 'estructura',
    indicator: 'Política de SST comunicada',
    formula: '(% de cumplimiento ponderado del estándar 2.1.1)',
    goal: 100,
    period: 'Anual',
    result: null,
    analysis:
      'Pendiente de consolidar con la autoevaluación del año.',
    responsible: 'Alta dirección / Responsable SST',
    definition:
      'Mide la disponibilidad de la política de Seguridad y Salud en el Trabajo y su comunicación a los trabajadores.',
    interpretation:
      'Un valor bajo indica que la política no está documentada, firmada o comunicada; se debe revisar el estándar 2.1.1 y su evidencia.',
    threshold: 'Cumple cuando el estándar 2.1.1 alcanza el 100 % de los criterios aplicables.',
    source: 'Autoevaluación — estándar 2.1.1 (Política del SG-SST).',
    audience: AUDIENCE_ALL,
    sourceStandardCodes: ['2.1.1'],
  },
  {
    type: 'Estructura',
    family: 'estructura',
    indicator: 'Objetivos y metas de SST',
    formula: '(% de cumplimiento ponderado del estándar 2.2.1)',
    goal: 100,
    period: 'Anual',
    result: null,
    analysis:
      'Pendiente de consolidar con la autoevaluación del año.',
    responsible: 'Alta dirección / Responsable SST',
    definition:
      'Mide si la empresa definió objetivos y metas de SST coherentes con la política y con el plan estratégico.',
    interpretation:
      'Un valor bajo indica objetivos ausentes, no medibles o sin seguimiento; se debe revisar el estándar 2.2.1.',
    threshold: 'Cumple cuando el estándar 2.2.1 alcanza el 100 % de los criterios aplicables.',
    source: 'Autoevaluación — estándar 2.2.1 (Objetivos del SG-SST).',
    audience: AUDIENCE_ALL,
    sourceStandardCodes: ['2.2.1'],
  },
  {
    type: 'Estructura',
    family: 'estructura',
    indicator: 'Plan de trabajo anual y cronograma',
    formula: '(% de cumplimiento ponderado del estándar 2.4.1)',
    goal: 100,
    period: 'Anual',
    result: null,
    analysis:
      'Pendiente de consolidar con la autoevaluación del año.',
    responsible: 'Responsable SST',
    definition:
      'Mide la existencia del plan de trabajo anual de SST con metas, actividades, responsables, cronograma y recursos.',
    interpretation:
      'Un valor bajo indica que el plan anual está incompleto o no cubre las prioridades de la evaluación inicial.',
    threshold: 'Cumple cuando el estándar 2.4.1 alcanza el 100 % de los criterios aplicables.',
    source: 'Autoevaluación — estándar 2.4.1 (Plan Anual de Trabajo).',
    audience: AUDIENCE_ALL,
    sourceStandardCodes: ['2.4.1'],
  },
  {
    type: 'Estructura',
    family: 'estructura',
    indicator: 'Asignación de responsabilidades',
    formula: '(% de cumplimiento ponderado de los estándares 1.1.1 y 1.1.2)',
    goal: 100,
    period: 'Anual',
    result: null,
    analysis:
      'Pendiente de consolidar con la autoevaluación del año.',
    responsible: 'Alta dirección / Responsable SST',
    definition:
      'Mide la designación del responsable del SG-SST y la asignación de responsabilidades en los distintos niveles de la empresa.',
    interpretation:
      'Un valor bajo indica responsabilidades no asignadas, no documentadas o no comunicadas.',
    threshold: 'Cumple cuando los estándares 1.1.1 y 1.1.2 alcanzan el 100 % de los criterios aplicables.',
    source: 'Autoevaluación — estándares 1.1.1 y 1.1.2.',
    audience: AUDIENCE_ALL,
    sourceStandardCodes: ['1.1.1', '1.1.2'],
  },
  {
    type: 'Estructura',
    family: 'estructura',
    indicator: 'Asignación de recursos humanos, físicos y financieros',
    formula: '(% de cumplimiento ponderado del estándar 1.1.3)',
    goal: 100,
    period: 'Anual',
    result: null,
    analysis:
      'Pendiente de consolidar con la autoevaluación del año.',
    responsible: 'Alta dirección / Responsable SST',
    definition:
      'Mide la asignación y disponibilidad de los recursos humanos, físicos, financieros y de otra índole requeridos para implementar el SG-SST.',
    interpretation:
      'Un valor bajo indica recursos insuficientes o sin soporte; se debe revisar el estándar 1.1.3 y el presupuesto.',
    threshold: 'Cumple cuando el estándar 1.1.3 alcanza el 100 % de los criterios aplicables.',
    source: 'Autoevaluación — estándar 1.1.3 (Asignación de recursos).',
    audience: AUDIENCE_ALL,
    sourceStandardCodes: ['1.1.3'],
  },
  {
    type: 'Estructura',
    family: 'estructura',
    indicator: 'Método de identificación de peligros y reporte de condiciones peligrosas',
    formula: '(% de cumplimiento ponderado de los estándares 4.1.1 y 4.1.2)',
    goal: 100,
    period: 'Anual',
    result: null,
    analysis:
      'Pendiente de consolidar con la autoevaluación del año.',
    responsible: 'Responsable SST / COPASST o Vigía',
    definition:
      'Mide la definición del método para identificar peligros, evaluar y valorar riesgos y el instrumento para que los trabajadores reporten condiciones peligrosas.',
    interpretation:
      'Un valor bajo indica que la metodología o el canal de reporte no están implementados con participación de los trabajadores.',
    threshold: 'Cumple cuando los estándares 4.1.1 y 4.1.2 alcanzan el 100 % de los criterios aplicables.',
    source: 'Autoevaluación — estándares 4.1.1 y 4.1.2 (GTC 45).',
    audience: AUDIENCE_DIRECTION,
    sourceStandardCodes: ['4.1.1', '4.1.2'],
  },
  {
    type: 'Estructura',
    family: 'estructura',
    indicator: 'Conformación y funcionamiento del COPASST o Vigía',
    formula: '(% de cumplimiento ponderado de los estándares 1.1.6 y 1.1.7)',
    goal: 100,
    period: 'Anual',
    result: null,
    analysis:
      'Pendiente de consolidar con la autoevaluación del año.',
    responsible: 'Alta dirección / COPASST o Vigía',
    definition:
      'Mide la conformación y el funcionamiento del Comité Paritario de Seguridad y Salud en el Trabajo o del Vigía de SST.',
    interpretation:
      'Un valor bajo indica que el comité no está conformado, no sesiona o no tiene soporte de su funcionamiento.',
    threshold: 'Cumple cuando los estándares 1.1.6 y 1.1.7 alcanzan el 100 % de los criterios aplicables.',
    source: 'Autoevaluación — estándares 1.1.6 y 1.1.7.',
    audience: AUDIENCE_ALL,
    sourceStandardCodes: ['1.1.6', '1.1.7'],
  },
  {
    type: 'Estructura',
    family: 'estructura',
    indicator: 'Documentos de soporte del SG-SST',
    formula: '(% de cumplimiento ponderado del estándar 2.5.1)',
    goal: 100,
    period: 'Anual',
    result: null,
    analysis:
      'Pendiente de consolidar con la autoevaluación del año.',
    responsible: 'Responsable SST',
    definition:
      'Mide la existencia, archivo y retención de los documentos que soportan el Sistema de Gestión de la Seguridad y Salud en el Trabajo.',
    interpretation:
      'Un valor bajo indica documentos faltantes, desactualizados o sin retención documental.',
    threshold: 'Cumple cuando el estándar 2.5.1 alcanza el 100 % de los criterios aplicables.',
    source: 'Autoevaluación — estándar 2.5.1 (Archivo y retención documental).',
    audience: AUDIENCE_ALL,
    sourceStandardCodes: ['2.5.1'],
  },
  {
    type: 'Estructura',
    family: 'estructura',
    indicator: 'Procedimiento para el diagnóstico de condiciones de salud',
    formula: '(% de cumplimiento ponderado del estándar 3.1.1)',
    goal: 100,
    period: 'Anual',
    result: null,
    analysis:
      'Pendiente de consolidar con la autoevaluación del año.',
    responsible: 'Responsable SST / médico laboral',
    definition:
      'Mide la existencia de un procedimiento para efectuar el diagnóstico de las condiciones de salud de los trabajadores y definir prioridades de control e intervención.',
    interpretation:
      'Un valor bajo indica que no se cuenta con el diagnóstico de condiciones de salud o que no se usa para priorizar la intervención.',
    threshold: 'Cumple cuando el estándar 3.1.1 alcanza el 100 % de los criterios aplicables.',
    source:
      'Autoevaluación — estándar 3.1.1 (Descripción sociodemográfica y diagnóstico de condiciones de salud).',
    audience: AUDIENCE_ALL,
    sourceStandardCodes: ['3.1.1'],
  },
  {
    type: 'Estructura',
    family: 'estructura',
    indicator: 'Plan para la prevención y atención de emergencias',
    formula: '(% de cumplimiento ponderado de los estándares 5.1.1 y 5.1.2)',
    goal: 100,
    period: 'Anual',
    result: null,
    analysis:
      'Pendiente de consolidar con la autoevaluación del año.',
    responsible: 'Responsable SST / coordinador de emergencias',
    definition:
      'Mide la existencia del plan para la prevención y atención de emergencias y de la brigada o recursos de respuesta.',
    interpretation:
      'Un valor bajo indica plan de emergencias ausente, desactualizado o sin implementación.',
    threshold: 'Cumple cuando los estándares 5.1.1 y 5.1.2 alcanzan el 100 % de los criterios aplicables.',
    source: 'Autoevaluación — estándares 5.1.1 y 5.1.2.',
    audience: AUDIENCE_ALL,
    sourceStandardCodes: ['5.1.1', '5.1.2'],
  },
  {
    type: 'Estructura',
    family: 'estructura',
    indicator: 'Plan de capacitación en SST',
    formula: '(% de cumplimiento ponderado de los estándares 1.2.1, 1.2.2 y 1.2.3)',
    goal: 100,
    period: 'Anual',
    result: null,
    analysis:
      'Pendiente de consolidar con la autoevaluación del año.',
    responsible: 'Talento Humano / Responsable SST',
    definition:
      'Mide la definición del plan de capacitación en Seguridad y Salud en el Trabajo y la formación de los responsables del SG-SST.',
    interpretation:
      'Un valor bajo indica un plan de capacitación incompleto o responsables sin la formación requerida.',
    threshold: 'Cumple cuando los estándares 1.2.1, 1.2.2 y 1.2.3 alcanzan el 100 % de los criterios aplicables.',
    source:
      'Autoevaluación — estándares 1.2.1, 1.2.2 y 1.2.3 (programa de capacitación y formación).',
    audience: AUDIENCE_HR,
    sourceStandardCodes: ['1.2.1', '1.2.2', '1.2.3'],
  },

  // ---------------------------------------------------------------------------
  // PROCESO · Decreto 1072 de 2015, artículo 2.2.4.6.21 (12 aspectos)
  // ---------------------------------------------------------------------------
  {
    type: 'Proceso',
    family: 'proceso',
    indicator: 'Cumplimiento del Plan Anual de Trabajo',
    linkStandardCode: '2.4.1',
    formula: '(Actividades ejecutadas / actividades programadas) × 100',
    goal: 100,
    period: 'Trimestral',
    result: null,
    analysis: 'Pendiente de consolidar con el Plan Anual de Trabajo.',
    responsible: 'SST',
    definition:
      'Mide la ejecución de las actividades programadas en el Plan Anual de Trabajo de Seguridad y Salud en el Trabajo.',
    interpretation:
      'Un valor inferior a la meta indica retrasos en el plan; se deben analizar causas y reprogramar actividades con seguimiento.',
    threshold: 'Cumple cuando el resultado es mayor o igual a 100 %.',
    source: 'Matriz del Plan Anual de Trabajo (estándar 2.4.1): actividades con estado Cumplida sobre el total no cancelado.',
    audience: AUDIENCE_ALL,
  },
  {
    type: 'Proceso',
    family: 'proceso',
    indicator: 'Cobertura de capacitación',
    linkStandardCode: '1.2.1',
    formula: '(Trabajadores capacitados / trabajadores programados) × 100',
    goal: 90,
    period: 'Anual',
    result: null,
    analysis: 'Pendiente de consolidar con el programa de capacitación.',
    responsible: 'Talento Humano',
    definition:
      'Mide el porcentaje de trabajadores programados que completaron las actividades del plan de capacitación en SST.',
    interpretation:
      'Un valor inferior a la meta indica baja cobertura; se debe revisar la programación, asistencia y población objetivo.',
    threshold: 'Cumple cuando el resultado es mayor o igual a 90 %.',
    source: 'Roster de cursos (/sst/courses): trabajadores con curso aprobado sobre el total programado.',
    audience: AUDIENCE_HR,
  },
  {
    type: 'Proceso',
    family: 'proceso',
    indicator: 'Intervención de riesgos prioritarios',
    linkStandardCode: '4.1.1',
    formula: '(Riesgos priorizados con al menos un control verificado / riesgos priorizados con controles) × 100',
    goal: 80,
    period: 'Semestral',
    result: null,
    analysis:
      'Pendiente de consolidar con la matriz GTC 45 y sus controles.',
    responsible: 'SST',
    definition:
      'Mide la proporción de peligros identificados y riesgos priorizados que cuentan con medidas de intervención implementadas.',
    interpretation:
      'Un valor inferior a la meta indica riesgos priorizados sin control; se debe revisar la jerarquía de controles y su eficacia.',
    threshold: 'Cumple cuando el resultado es mayor o igual a 80 %.',
    source: 'Controles de la matriz GTC 45 (/sst/risk-controls): riesgos con al menos un control verificado.',
    audience: AUDIENCE_DIRECTION,
  },
  {
    type: 'Proceso',
    family: 'proceso',
    indicator: 'Cobertura de EPP',
    linkStandardCode: '4.2.6',
    formula: '(Trabajadores con entrega de EPP completada / trabajadores activos) × 100',
    goal: 100,
    period: 'Semestral',
    result: null,
    analysis:
      'Pendiente de consolidar con la matriz y las entregas de EPP.',
    responsible: 'SST',
    definition:
      'Mide el porcentaje de trabajadores expuestos que cuentan con los elementos de protección personal definidos para su riesgo.',
    interpretation:
      'Un valor inferior a la meta indica trabajadores expuestos sin EPP o sin registro de entrega y aceptación.',
    threshold: 'Cumple cuando el resultado es mayor o igual a 100 %.',
    source: 'Matriz de EPP, entregas y aceptación de EPP.',
    audience: AUDIENCE_ALL,
  },
  {
    type: 'Proceso',
    family: 'proceso',
    indicator: 'Cobertura de EMO',
    linkStandardCode: '3.1.4',
    formula: '(Trabajadores con EMO vigente / trabajadores) × 100',
    goal: 100,
    period: 'Anual',
    result: null,
    analysis: 'Pendiente de consolidar con el módulo EMO.',
    responsible: 'SST',
    definition:
      'Mide el porcentaje de trabajadores con evaluación médica ocupacional vigente y acorde con los peligros de su cargo.',
    interpretation:
      'Un valor inferior a la meta indica exámenes vencidos o faltantes; se debe revisar la programación del profesiograma y del módulo EMO.',
    threshold: 'Cumple cuando el resultado es mayor o igual a 100 %.',
    source: 'Módulo EMO (/sst/occupational-exams): trabajadores con evaluación vigente sobre el total de trabajadores.',
    audience: AUDIENCE_HR,
  },
  {
    type: 'Proceso',
    family: 'proceso',
    indicator: 'Cumplimiento de inspecciones',
    linkStandardCode: '4.2.4',
    formula: '(Inspecciones ejecutadas / inspecciones programadas) × 100',
    goal: 90,
    period: 'Mensual',
    result: null,
    analysis:
      'Pendiente de consolidar con las inspecciones de seguridad.',
    responsible: 'SST',
    definition:
      'Mide la ejecución de las inspecciones de seguridad programadas para identificar condiciones peligrosas y verificar controles.',
    interpretation:
      'Un valor inferior a la meta indica inspecciones no realizadas o fuera de cronograma; se deben priorizar áreas críticas.',
    threshold: 'Cumple cuando el resultado es mayor o igual a 90 %.',
    source: 'Registros de gestión tipo inspección: inspecciones completadas sobre programadas.',
    audience: AUDIENCE_ALL,
  },
  {
    type: 'Proceso',
    family: 'proceso',
    indicator: 'Cumplimiento de mantenimiento',
    linkStandardCode: '4.2.5',
    formula: '(Mantenimientos ejecutados / mantenimientos programados) × 100',
    goal: 90,
    period: 'Semestral',
    result: null,
    analysis: 'Pendiente de consolidar con el plan de mantenimiento.',
    responsible: 'SST',
    definition:
      'Mide la ejecución de los mantenimientos preventivos, correctivos y predictivos programados para instalaciones, equipos y herramientas.',
    interpretation:
      'Un valor inferior a la meta indica equipos o instalaciones sin mantenimiento; se debe evaluar el riesgo y reprogramar.',
    threshold: 'Cumple cuando el resultado es mayor o igual a 90 %.',
    source: 'Registros de gestión tipo mantenimiento (estándar 4.2.5): completados sobre programados.',
    audience: AUDIENCE_ALL,
  },
  {
    type: 'Proceso',
    family: 'proceso',
    indicator: 'Oportunidad en el reporte de AT/EL',
    linkStandardCode: '3.2.1',
    formula: '(Eventos reportados dentro de 2 días hábiles / eventos) × 100',
    goal: 100,
    period: 'Mensual',
    result: null,
    analysis:
      'Pendiente de consolidar con FURAT, FUREL y fechas de reporte.',
    responsible: 'SST',
    definition:
      'Mide el porcentaje de accidentes de trabajo y enfermedades laborales reportados a la ARL y a la autoridad competente dentro de los plazos legales.',
    interpretation:
      'Un valor inferior a la meta indica reportes tardíos; se debe revisar el procedimiento de reporte y capacitar a los responsables.',
    threshold: 'Cumple cuando el resultado es mayor o igual a 100 %.',
    source: 'Eventos AT/EL de gestión: fecha de reporte (report_date) frente al plazo de reporte.',
    audience: AUDIENCE_ALL,
  },
  {
    type: 'Proceso',
    family: 'proceso',
    indicator: 'Ejecución presupuestal SST',
    linkStandardCode: '1.1.3',
    formula: '(Presupuesto ejecutado / presupuesto aprobado) × 100',
    goal: 90,
    period: 'Anual',
    result: null,
    analysis: 'Pendiente de consolidar con el presupuesto SST.',
    responsible: 'Gerencia',
    definition:
      'Mide la ejecución de los recursos financieros aprobados para la implementación del SG-SST.',
    interpretation:
      'Un valor inferior a la meta indica subejecución o falta de apropiación de recursos; se debe revisar la planeación financiera.',
    threshold: 'Cumple cuando el resultado es mayor o igual a 90 %.',
    source: 'Presupuesto SST y registros de ejecución (estándar 1.1.3).',
    audience: AUDIENCE_ALL,
  },
  {
    type: 'Proceso',
    family: 'proceso',
    indicator: 'Participación del COPASST',
    linkStandardCode: '1.1.6',
    formula: '(Reuniones realizadas / reuniones programadas) × 100',
    goal: 100,
    period: 'Mensual',
    result: null,
    analysis: 'Pendiente de consolidar con las actas del COPASST.',
    responsible: 'COPASST',
    definition:
      'Mide la realización de las reuniones y actividades programadas para el funcionamiento del COPASST o Vigía de SST.',
    interpretation:
      'Un valor inferior a la meta indica incumplimiento de la periodicidad de reuniones o falta de actas y seguimiento.',
    threshold: 'Cumple cuando el resultado es mayor o igual a 100 %.',
    source: 'Comité COPASST: reuniones realizadas (held_meetings) sobre reuniones programadas.',
    audience: AUDIENCE_ALL,
  },
  {
    type: 'Proceso',
    family: 'proceso',
    indicator: 'Actualización de la evaluación inicial (línea base)',
    linkStandardCode: '2.3.1',
    formula: '(Actualizaciones de la evaluación inicial ejecutadas / programadas) × 100',
    goal: 100,
    period: 'Anual',
    result: null,
    analysis:
      'Pendiente de consolidar con la evaluación inicial del SG-SST.',
    responsible: 'SST',
    definition:
      'Mide la ejecución y actualización de la evaluación inicial o línea base del SG-SST para identificar prioridades y brechas.',
    interpretation:
      'Un valor inferior a la meta indica que la línea base está desactualizada o no se está usando para planificar.',
    threshold: 'Cumple cuando el resultado es mayor o igual a 100 %.',
    source: 'Registros de gestión tipo evaluación inicial: actualizaciones completadas sobre programadas.',
    audience: AUDIENCE_ALL,
  },
  {
    type: 'Proceso',
    family: 'proceso',
    indicator: 'Cierre de acciones preventivas, correctivas y de mejora',
    linkStandardCode: '7.1.3',
    formula: '(Acciones cerradas y eficaces / acciones programadas) × 100',
    goal: 90,
    period: 'Trimestral',
    result: null,
    analysis:
      'Pendiente de consolidar con planes y mejora, inspecciones e investigaciones.',
    responsible: 'SST',
    definition:
      'Mide la ejecución y cierre eficaz de las acciones preventivas, correctivas y de mejora, incluidas las generadas por investigaciones de AT/EL e inspecciones.',
    interpretation:
      'Un valor inferior a la meta indica acciones abiertas o sin verificación de eficacia; se debe priorizar su cierre.',
    threshold: 'Cumple cuando el resultado es mayor o igual a 90 %.',
    source: 'Registros de gestión tipo mejora: acciones completadas sobre programadas.',
    audience: AUDIENCE_ALL,
  },
  {
    type: 'Proceso',
    family: 'proceso',
    indicator: 'Ejecución de mediciones ambientales ocupacionales',
    linkStandardCode: '4.1.4',
    formula: '(Factores ambientales habilitados con medición ejecutada / factores ambientales habilitados) × 100',
    goal: 100,
    period: 'Anual',
    result: null,
    analysis:
      'Pendiente de consolidar con Higiene ocupacional y el plan de mediciones.',
    responsible: 'SST / Higiene ocupacional',
    definition:
      'Mide la ejecución de las mediciones ambientales ocupacionales programadas y el análisis de sus resultados cuando aplica.',
    interpretation:
      'Un valor inferior a la meta indica mediciones pendientes o sin análisis de resultados; se debe revisar el cronograma.',
    threshold: 'Cumple cuando el resultado es mayor o igual a 100 %.',
    source: 'Configuración de Higiene ocupacional y mediciones registradas: factores habilitados con medición.',
    audience: AUDIENCE_DIRECTION,
  },
  {
    type: 'Proceso',
    family: 'proceso',
    indicator: 'Desarrollo de programas de vigilancia epidemiológica',
    linkStandardCode: '3.1.6',
    formula: '(Registros SVE completados o verificados / registros SVE programados) × 100',
    goal: 100,
    period: 'Semestral',
    result: null,
    analysis:
      'Pendiente de consolidar con los programas de vigilancia epidemiológica.',
    responsible: 'SST / médico laboral',
    definition:
      'Mide el desarrollo de los programas de vigilancia epidemiológica de acuerdo con el análisis de las condiciones de salud y trabajo y los riesgos priorizados.',
    interpretation:
      'Un valor inferior a la meta indica actividades de vigilancia sin ejecutar o sin seguimiento a los trabajadores expuestos.',
    threshold: 'Cumple cuando el resultado es mayor o igual a 100 %.',
    source: 'Registros SVE de gestión (metadata.sve): registros completados o verificados sobre programados.',
    audience: AUDIENCE_HR,
  },
  {
    type: 'Proceso',
    family: 'proceso',
    indicator: 'Investigación de incidentes, AT y EL dentro de los plazos',
    linkStandardCode: '3.2.2',
    formula: '(Investigaciones cerradas en plazo / eventos investigables) × 100',
    goal: 100,
    period: 'Mensual',
    result: null,
    analysis:
      'Pendiente de consolidar con las investigaciones de incidentes, AT y EL.',
    responsible: 'SST',
    definition:
      'Mide el cumplimiento de los procesos de reporte e investigación de incidentes, accidentes de trabajo y enfermedades laborales dentro de los plazos establecidos.',
    interpretation:
      'Un valor inferior a la meta indica eventos sin investigación oportuna; se deben revisar responsables, causas y lecciones aprendidas.',
    threshold: 'Cumple cuando el resultado es mayor o igual a 100 %.',
    source: 'Eventos AT/EL de gestión: investigación con fecha de cierre dentro del plazo.',
    audience: AUDIENCE_ALL,
  },
  {
    type: 'Proceso',
    family: 'proceso',
    indicator: 'Actualización del registro estadístico de AT, EL, incidentes y ausentismo',
    linkStandardCode: '3.2.3',
    formula: '(% de cumplimiento del estándar 3.2.3) × 100',
    goal: 100,
    period: 'Mensual',
    result: null,
    analysis:
      'Pendiente de consolidar con las estadísticas y el cuadro de turnos.',
    responsible: 'SST',
    definition:
      'Mide la actualización del registro estadístico de enfermedades laborales, incidentes, accidentes de trabajo y ausentismo laboral por enfermedad.',
    interpretation:
      'Un valor inferior a la meta indica periodos sin registro o con datos incompletos; se debe revisar la fuente y la periodicidad.',
    threshold: 'Cumple cuando el resultado es mayor o igual a 100 %.',
    source: 'Estándar 3.2.3 (Registro y análisis estadístico de AT/EL): cumplimiento en la autoevaluación.',
    audience: AUDIENCE_ALL,
  },
  {
    type: 'Proceso',
    family: 'proceso',
    indicator: 'Ejecución del plan de prevención y atención de emergencias',
    linkStandardCode: '5.1.1',
    formula: '(Simulacros ejecutados / simulacros programados) × 100',
    goal: 100,
    period: 'Anual',
    result: null,
    analysis:
      'Pendiente de consolidar con el plan de emergencias y los simulacros.',
    responsible: 'SST / coordinador de emergencias',
    definition:
      'Mide la ejecución de las actividades del plan para la prevención y atención de emergencias, incluidas simulacros y revisión de recursos.',
    interpretation:
      'Un valor inferior a la meta indica actividades de emergencia sin ejecutar o sin evaluación de resultados.',
    threshold: 'Cumple cuando el resultado es mayor o igual a 100 %.',
    source: 'Módulo de emergencias (/sst/emergency): simulacros ejecutados sobre programados.',
    audience: AUDIENCE_ALL,
  },
  {
    type: 'Proceso',
    family: 'proceso',
    indicator: 'Conservación y retención documental',
    linkStandardCode: '2.5.1',
    formula: '(Actividades de archivo y retención completadas / programadas) × 100',
    goal: 100,
    period: 'Anual',
    result: null,
    analysis:
      'Pendiente de consolidar con el archivo y la retención documental.',
    responsible: 'SST / archivo',
    definition:
      'Mide la implementación de la estrategia de conservación y retención de los documentos del SG-SST.',
    interpretation:
      'Un valor inferior a la meta indica documentos perdidos, sin foliar, sin índice o sin tiempos de retención.',
    threshold: 'Cumple cuando el resultado es mayor o igual a 100 %.',
    source: 'Registros de gestión tipo archivo: actividades de conservación y retención completadas sobre programadas.',
    audience: AUDIENCE_ALL,
  },

  // ---------------------------------------------------------------------------
  // RESULTADO · Indicadores mínimos obligatorios (Res. 0312 de 2019, art. 30)
  // ---------------------------------------------------------------------------
  {
    type: 'Norma',
    family: 'resultado',
    indicator: 'Frecuencia de accidentalidad',
    formula: '(N.º de AT / N.º de trabajadores) × 100',
    goal: 5,
    period: 'Mensual',
    result: null,
    analysis:
      'Pendiente de consolidar con el número de trabajadores y los reportes de AT.',
    responsible: 'SST',
    definition:
      'Número de accidentes de trabajo ocurridos por cada 100 trabajadores en el periodo.',
    interpretation:
      'Mide la frecuencia relativa de accidentalidad; un valor superior a la meta exige revisar controles y causas.',
    threshold: 'Cumple si el resultado es menor o igual a 5 %.',
    source: 'Reportes e investigaciones de AT y número de trabajadores.',
    audience: AUDIENCE_DIRECTION,
    official: true,
    standardCode: '3.3.1',
  },
  {
    type: 'Norma',
    family: 'resultado',
    indicator: 'Severidad de accidentalidad',
    formula:
      '((Días de incapacidad por AT + días cargados) / N.º de trabajadores) × 100',
    goal: 50,
    period: 'Mensual',
    result: null,
    analysis: 'Pendiente de consolidar con las investigaciones de AT y los días cargados.',
    responsible: 'SST',
    definition:
      'Días de incapacidad por accidentes de trabajo más días cargados (muerte, invalidez o incapacidad permanente parcial) por cada 100 trabajadores en el periodo.',
    interpretation:
      'Mide la gravedad de los accidentes; valores altos indican lesiones con mayor incapacidad o secuelas.',
    threshold: 'Cumple si el resultado es menor o igual a 50 %.',
    source:
      'Investigaciones de AT, días de incapacidad, días cargados y número de trabajadores.',
    audience: AUDIENCE_DIRECTION,
    official: true,
    standardCode: '3.3.2',
  },
  {
    type: 'Norma',
    family: 'resultado',
    indicator: 'Mortalidad por accidente de trabajo',
    formula: '(AT mortales / N.º total de AT) × 100',
    goal: 0,
    period: 'Anual',
    result: null,
    analysis: 'Verificar el reporte de accidentes mortales del periodo.',
    responsible: 'SST',
    definition:
      'Porcentaje de accidentes de trabajo mortales respecto del total de accidentes del periodo.',
    interpretation:
      'Cualquier valor mayor que cero exige investigación, reporte a autoridades y acciones inmediatas.',
    threshold: 'Cumple solo si el resultado es 0 %.',
    source: 'Reportes de AT mortales y total de accidentes.',
    audience: AUDIENCE_ALL,
    official: true,
    standardCode: '3.3.3',
  },
  {
    type: 'Norma',
    family: 'resultado',
    indicator: 'Prevalencia de enfermedad laboral',
    formula:
      '(Casos existentes de EL / promedio de trabajadores del periodo) × 100.000',
    goal: 2000,
    period: 'Anual',
    result: null,
    analysis: 'Pendiente de consolidar con EMO, ARL y reportes de EL.',
    responsible: 'SST',
    definition:
      'Casos existentes de enfermedad laboral (nuevos y antiguos) por cada 100.000 trabajadores en el periodo.',
    interpretation:
      'Mide la carga de enfermedad laboral presente; permite priorizar vigilancia y controles.',
    threshold:
      'Cumple si el resultado es menor o igual a 2.000 por cada 100.000 trabajadores.',
    source: 'Conceptos de enfermedad laboral, ARL, EMO y promedio de trabajadores.',
    audience: AUDIENCE_ALL,
    official: true,
    standardCode: '3.3.4',
  },
  {
    type: 'Norma',
    family: 'resultado',
    indicator: 'Incidencia de enfermedad laboral',
    formula:
      '(Casos nuevos de EL / promedio de trabajadores del periodo) × 100.000',
    goal: 1000,
    period: 'Anual',
    result: null,
    analysis: 'Pendiente de consolidar con EMO, ARL y reportes de EL.',
    responsible: 'SST',
    definition:
      'Casos nuevos de enfermedad laboral por cada 100.000 trabajadores en el periodo.',
    interpretation:
      'Mide la aparición de nuevas enfermedades laborales; orienta acciones de prevención.',
    threshold:
      'Cumple si el resultado es menor o igual a 1.000 por cada 100.000 trabajadores.',
    source: 'Reportes de enfermedad laboral, ARL, EMO y promedio de trabajadores.',
    audience: AUDIENCE_ALL,
    official: true,
    standardCode: '3.3.5',
  },
  {
    type: 'Norma',
    family: 'resultado',
    indicator: 'Ausentismo por causa médica',
    formula:
      '(Días de ausencia por incapacidad laboral o común / días programados) × 100',
    goal: 1,
    period: 'Mensual',
    result: null,
    analysis:
      'Pendiente de consolidar con novedades, incapacidades y turnos.',
    responsible: 'SST',
    definition:
      'Días de ausencia por incapacidad de origen laboral (ARL) o común (EPS) respecto de los días programados de trabajo.',
    interpretation:
      'Mide el impacto del ausentismo por enfermedad; valores superiores a la meta requieren análisis de causas.',
    threshold: 'Cumple si el resultado es menor o igual a 1 %.',
    source:
      'Novedades, incapacidades ARL y EPS y días programados del cuadro de turnos.',
    audience: AUDIENCE_HR,
    official: true,
    standardCode: '3.3.6',
  },

  // ---------------------------------------------------------------------------
  // RESULTADO · Decreto 1072 de 2015, artículo 2.2.4.6.22 (aspectos complementarios)
  // ---------------------------------------------------------------------------
  {
    type: 'Resultado',
    family: 'resultado',
    indicator: 'Cumplimiento de requisitos normativos aplicables',
    linkStandardCode: '2.7.1',
    formula: '(Requisitos normativos cumplidos / requisitos aplicables) × 100',
    goal: 100,
    period: 'Anual',
    result: null,
    analysis:
      'Pendiente de consolidar con la matriz legal y la autoevaluación.',
    responsible: 'SST / Alta dirección',
    definition:
      'Mide el cumplimiento de los requisitos normativos aplicables en materia de Seguridad y Salud en el Trabajo.',
    interpretation:
      'Un valor inferior a la meta indica brechas legales; se deben priorizar en el plan de mejora.',
    threshold: 'Cumple cuando el resultado es mayor o igual a 100 %.',
    source: 'Matriz legal 2.7.1, autoevaluación y estándares mínimos.',
    audience: AUDIENCE_DIRECTION,
  },
  {
    type: 'Resultado',
    family: 'resultado',
    indicator: 'Cumplimiento de objetivos de SST',
    linkStandardCode: '2.2.1',
    formula: '(Objetivos alcanzados / objetivos definidos) × 100',
    goal: 100,
    period: 'Anual',
    result: null,
    analysis:
      'Pendiente de consolidar con el seguimiento de los objetivos del SG-SST.',
    responsible: 'Alta dirección / Responsable SST',
    definition:
      'Mide el cumplimiento de los objetivos de Seguridad y Salud en el Trabajo definidos en la política y el plan estratégico.',
    interpretation:
      'Un valor inferior a la meta indica objetivos no alcanzados; se deben analizar causas y ajustar planes.',
    threshold: 'Cumple cuando el resultado es mayor o igual a 100 %.',
    source: 'Objetivos del SG-SST 2.2.1 y seguimiento periódico.',
    audience: AUDIENCE_DIRECTION,
  },
  {
    type: 'Resultado',
    family: 'resultado',
    indicator: 'Cumplimiento del Plan Anual de Trabajo (resultado)',
    linkStandardCode: '2.4.1',
    formula: '(Metas del plan alcanzadas / metas programadas) × 100',
    goal: 100,
    period: 'Anual',
    result: null,
    analysis:
      'Pendiente de consolidar con el seguimiento del Plan Anual de Trabajo.',
    responsible: 'Responsable SST',
    definition:
      'Mide el cumplimiento de las metas del Plan Anual de Trabajo en Seguridad y Salud en el Trabajo y su cronograma.',
    interpretation:
      'Un valor inferior a la meta indica metas incumplidas; se deben evaluar causas y reprogramar acciones.',
    threshold: 'Cumple cuando el resultado es mayor o igual a 100 %.',
    source: 'Plan Anual de Trabajo 2.4.1 y seguimiento de metas.',
    audience: AUDIENCE_ALL,
  },
  {
    type: 'Resultado',
    family: 'resultado',
    indicator: 'Cierre de no conformidades del plan anual',
    linkStandardCode: '6.1.2',
    formula: '(No conformidades cerradas / no conformidades detectadas) × 100',
    goal: 100,
    period: 'Semestral',
    result: null,
    analysis:
      'Pendiente de consolidar con el seguimiento al plan anual y la auditoría.',
    responsible: 'SST',
    definition:
      'Mide la evaluación y cierre de las no conformidades detectadas en el seguimiento al Plan Anual de Trabajo.',
    interpretation:
      'Un valor inferior a la meta indica no conformidades abiertas; se deben priorizar acciones correctivas y verificación de eficacia.',
    threshold: 'Cumple cuando el resultado es mayor o igual a 100 %.',
    source: 'Seguimiento al plan anual, auditoría 6.1.2 y planes de mejora.',
    audience: AUDIENCE_ALL,
  },
  {
    type: 'Resultado',
    family: 'resultado',
    indicator: 'Eficacia de acciones preventivas, correctivas y de mejora',
    linkStandardCode: '7.1.3',
    formula: '(Acciones verificadas eficaces / acciones cerradas) × 100',
    goal: 90,
    period: 'Trimestral',
    result: null,
    analysis:
      'Pendiente de consolidar con la verificación de eficacia de las acciones.',
    responsible: 'SST',
    definition:
      'Mide la eficacia de las acciones preventivas, correctivas y de mejora, incluidas las generadas por investigaciones e inspecciones.',
    interpretation:
      'Un valor inferior a la meta indica acciones que no eliminaron la causa; se debe reabrir el análisis y replantear el control.',
    threshold: 'Cumple cuando el resultado es mayor o igual a 90 %.',
    source: 'Planes y mejora, investigaciones de AT/EL e inspecciones.',
    audience: AUDIENCE_ALL,
  },
  {
    type: 'Resultado',
    family: 'resultado',
    indicator: 'Cumplimiento de programas de vigilancia epidemiológica',
    linkStandardCode: '3.1.4',
    formula: '(Trabajadores cubiertos por SVE / trabajadores expuestos) × 100',
    goal: 100,
    period: 'Anual',
    result: null,
    analysis:
      'Pendiente de consolidar con los programas de vigilancia epidemiológica.',
    responsible: 'SST / médico laboral',
    definition:
      'Mide el cumplimiento de los programas de vigilancia epidemiológica de la salud de los trabajadores según los peligros y riesgos de la empresa.',
    interpretation:
      'Un valor inferior a la meta indica trabajadores expuestos sin cobertura de vigilancia; se debe revisar el programa y el seguimiento.',
    threshold: 'Cumple cuando el resultado es mayor o igual a 100 %.',
    source: 'Programas de vigilancia epidemiológica, EMO y matriz de riesgos.',
    audience: AUDIENCE_HR,
  },
  {
    type: 'Resultado',
    family: 'resultado',
    indicator: 'Resultados de programas de rehabilitación de la salud',
    linkStandardCode: '3.1.6',
    formula: '(Trabajadores reintegrados con seguimiento / trabajadores en rehabilitación) × 100',
    goal: 100,
    period: 'Semestral',
    result: null,
    analysis:
      'Pendiente de consolidar con reintegro laboral, EMO y ARL.',
    responsible: 'SST / Talento Humano',
    definition:
      'Mide la evaluación de los resultados de los programas de rehabilitación de la salud de los trabajadores.',
    interpretation:
      'Un valor inferior a la meta indica trabajadores en rehabilitación sin seguimiento o sin ajustes al puesto de trabajo.',
    threshold: 'Cumple cuando el resultado es mayor o igual a 100 %.',
    source: 'Reintegro laboral, recomendaciones médico-laborales, EMO y ARL.',
    audience: AUDIENCE_HR,
  },
  {
    type: 'Resultado',
    family: 'resultado',
    indicator: 'Eficacia de medidas de control de riesgos priorizados',
    linkStandardCode: '4.1.2',
    formula: '(Controles verificados eficaces / controles implementados) × 100',
    goal: 90,
    period: 'Semestral',
    result: null,
    analysis:
      'Pendiente de consolidar con la verificación de controles de la GTC 45.',
    responsible: 'SST',
    definition:
      'Mide el análisis de los resultados en la implementación de las medidas de control de los peligros identificados y riesgos priorizados.',
    interpretation:
      'Un valor inferior a la meta indica controles que no están reduciendo el riesgo; se debe revisar la jerarquía de controles.',
    threshold: 'Cumple cuando el resultado es mayor o igual a 90 %.',
    source: 'Matriz GTC 45, inspecciones, mediciones ambientales y vigilancia.',
    audience: AUDIENCE_DIRECTION,
  },
  {
    type: 'Resultado',
    family: 'resultado',
    indicator: 'Cumplimiento del cronograma de mediciones ambientales ocupacionales',
    linkStandardCode: '4.1.4',
    formula: '(Mediciones ejecutadas en cronograma / mediciones programadas) × 100',
    goal: 100,
    period: 'Anual',
    result: null,
    analysis:
      'Pendiente de consolidar con Higiene ocupacional y el plan de mediciones.',
    responsible: 'SST / Higiene ocupacional',
    definition:
      'Mide la evaluación del cumplimiento del cronograma de las mediciones ambientales ocupacionales y el análisis de sus resultados cuando aplica.',
    interpretation:
      'Un valor inferior a la meta indica mediciones fuera de cronograma o sin análisis; se deben priorizar los peligros con mayor riesgo.',
    threshold: 'Cumple cuando el resultado es mayor o igual a 100 %.',
    source: 'Higiene ocupacional, estándar 4.1.4 y plan de mediciones.',
    audience: AUDIENCE_DIRECTION,
  },
];

export function indicatorFamilyLabel(
  family: SstIndicatorFamilyKey,
): 'Estructura' | 'Proceso' | 'Resultado' {
  if (family === 'estructura') return 'Estructura';
  if (family === 'proceso') return 'Proceso';
  return 'Resultado';
}

export function indicatorCatalogKey(
  item: Pick<SstIndicatorCatalogItem, 'indicator'>,
): string {
  return `indicator-catalog:${item.indicator}`;
}

export function indicatorCatalogCells(
  item: SstIndicatorCatalogItem,
): Record<string, string | number | null> {
  return {
    indicator: item.indicator,
    type: item.type,
    family: indicatorFamilyLabel(item.family),
    definition: item.definition,
    interpretation: item.interpretation,
    threshold: item.threshold,
    formula: item.formula,
    goal: item.goal,
    period: item.period,
    source: item.source,
    audience: item.audience,
    result: item.result,
    analysis: item.analysis,
    responsible: item.responsible,
  };
}
