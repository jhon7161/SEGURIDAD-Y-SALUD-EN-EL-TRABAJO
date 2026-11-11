export interface SstIndicatorCatalogItem {
  type: 'Norma' | 'Proceso';
  indicator: string;
  formula: string;
  goal: number;
  period: string;
  result: number;
  analysis: string;
  responsible: string;
}

/**
 * Indicadores mínimos de la Resolución 0312 de 2019 y del Decreto 1072 de 2015.
 * Los seis primeros son los indicadores de accidentalidad y salud exigidos en
 * los estándares 3.3.1 a 3.3.6. Los demás son indicadores de proceso para
 * evaluar la ejecución del SG-SST. La empresa puede editar cualquiera o agregar
 * indicadores propios.
 */
export const INDICATOR_CATALOG: SstIndicatorCatalogItem[] = [
  {
    type: 'Norma',
    indicator: 'Frecuencia de accidentalidad',
    formula: '(N.º de AT / N.º de trabajadores) × 100',
    goal: 5,
    period: 'Mensual',
    result: 0,
    analysis:
      'Pendiente de consolidar con el número de trabajadores y los reportes de AT.',
    responsible: 'SST',
  },
  {
    type: 'Norma',
    indicator: 'Severidad de accidentalidad',
    formula: '(Días perdidos por AT / N.º de trabajadores) × 100',
    goal: 50,
    period: 'Mensual',
    result: 0,
    analysis: 'Pendiente de consolidar con las investigaciones de AT.',
    responsible: 'SST',
  },
  {
    type: 'Norma',
    indicator: 'Mortalidad por accidente de trabajo',
    formula: '(AT mortales / N.º total de AT) × 100',
    goal: 0,
    period: 'Anual',
    result: 0,
    analysis: 'Verificar el reporte de accidentes mortales del periodo.',
    responsible: 'SST',
  },
  {
    type: 'Norma',
    indicator: 'Prevalencia de enfermedad laboral',
    formula: '(Casos existentes de EL / trabajadores) × 100',
    goal: 2,
    period: 'Anual',
    result: 0,
    analysis: 'Pendiente de consolidar con EMO, ARL y reportes de EL.',
    responsible: 'SST',
  },
  {
    type: 'Norma',
    indicator: 'Incidencia de enfermedad laboral',
    formula: '(Casos nuevos de EL / trabajadores) × 100',
    goal: 1,
    period: 'Anual',
    result: 0,
    analysis: 'Pendiente de consolidar con EMO, ARL y reportes de EL.',
    responsible: 'SST',
  },
  {
    type: 'Norma',
    indicator: 'Ausentismo por causa médica',
    formula: '(Días perdidos por causa médica / días programados) × 100',
    goal: 1,
    period: 'Mensual',
    result: 0,
    analysis: 'Pendiente de consolidar con novedades, incapacidades y turnos.',
    responsible: 'SST',
  },
  {
    type: 'Proceso',
    indicator: 'Cumplimiento del Plan Anual de Trabajo',
    formula: '(Actividades ejecutadas / actividades programadas) × 100',
    goal: 100,
    period: 'Trimestral',
    result: 0,
    analysis: 'Pendiente de consolidar con el Plan Anual de Trabajo.',
    responsible: 'SST',
  },
  {
    type: 'Proceso',
    indicator: 'Cobertura de capacitación',
    formula: '(Trabajadores capacitados / trabajadores programados) × 100',
    goal: 90,
    period: 'Anual',
    result: 0,
    analysis: 'Pendiente de consolidar con el programa de capacitación.',
    responsible: 'Talento Humano',
  },
  {
    type: 'Proceso',
    indicator: 'Intervención de riesgos prioritarios',
    formula: '(Riesgos intervenidos / riesgos identificados) × 100',
    goal: 80,
    period: 'Semestral',
    result: 0,
    analysis: 'Pendiente de consolidar con la matriz GTC 45 y sus controles.',
    responsible: 'SST',
  },
  {
    type: 'Proceso',
    indicator: 'Cobertura de EPP',
    formula: '(Trabajadores con EPP / trabajadores expuestos) × 100',
    goal: 100,
    period: 'Semestral',
    result: 0,
    analysis: 'Pendiente de consolidar con la matriz y las entregas de EPP.',
    responsible: 'SST',
  },
  {
    type: 'Proceso',
    indicator: 'Cobertura de EMO',
    formula: '(Trabajadores con EMO vigente / trabajadores) × 100',
    goal: 100,
    period: 'Anual',
    result: 0,
    analysis: 'Pendiente de consolidar con el módulo EMO.',
    responsible: 'SST',
  },
  {
    type: 'Proceso',
    indicator: 'Cumplimiento de inspecciones',
    formula: '(Inspecciones ejecutadas / inspecciones programadas) × 100',
    goal: 90,
    period: 'Mensual',
    result: 0,
    analysis: 'Pendiente de consolidar con las inspecciones de seguridad.',
    responsible: 'SST',
  },
  {
    type: 'Proceso',
    indicator: 'Cumplimiento de mantenimiento',
    formula: '(Mantenimientos ejecutados / mantenimientos programados) × 100',
    goal: 90,
    period: 'Semestral',
    result: 0,
    analysis: 'Pendiente de consolidar con el plan de mantenimiento.',
    responsible: 'SST',
  },
  {
    type: 'Proceso',
    indicator: 'Oportunidad en el reporte de AT/EL',
    formula: '(Eventos reportados dentro de 2 días hábiles / eventos) × 100',
    goal: 100,
    period: 'Mensual',
    result: 0,
    analysis: 'Pendiente de consolidar con FURAT, FUREL y fechas de reporte.',
    responsible: 'SST',
  },
  {
    type: 'Proceso',
    indicator: 'Ejecución presupuestal SST',
    formula: '(Presupuesto ejecutado / presupuesto aprobado) × 100',
    goal: 90,
    period: 'Anual',
    result: 0,
    analysis: 'Pendiente de consolidar con el presupuesto SST.',
    responsible: 'Gerencia',
  },
  {
    type: 'Proceso',
    indicator: 'Participación del COPASST',
    formula: '(Reuniones realizadas / reuniones programadas) × 100',
    goal: 100,
    period: 'Mensual',
    result: 0,
    analysis: 'Pendiente de consolidar con las actas del COPASST.',
    responsible: 'COPASST',
  },
];
