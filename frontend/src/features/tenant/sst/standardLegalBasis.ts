/**
 * Referencias normativas de orientación para cada estándar mínimo.
 *
 * Solo se citan normas por nombre y tema. No se indican artículos ni plazos
 * que no hayan sido verificados contra una fuente oficial. Antes de una visita
 * de inspección, confirmar artículos, vigencia y aplicabilidad con el asesor SST.
 */

const CORE_REFERENCES = [
  'Resolución 0312 de 2019 (estándares mínimos del SG-SST)',
  'Decreto 1072 de 2015, Libro 2, Parte 2, Título 4, Capítulo 6 (SG-SST)',
  'Decreto 1072 de 2015, artículos 2.2.4.6.1 y 2.2.4.6.2 (objeto, campo de aplicación y definiciones)',
  'Decreto 1072 de 2015, artículo 2.2.4.6.4 (definición y componentes del SG-SST)',
];

const GTC45 = 'GTC 45 (identificación de peligros y valoración de riesgos)';
const RES_2400 = 'Resolución 2400 de 1979 (estatuto de seguridad industrial)';
const RES_1843 = 'Resolución 1843 de 2025 (evaluaciones médicas ocupacionales, historia clínica y custodia)';
const RES_1401 = 'Resolución 1401 de 2007 (investigación de incidentes y accidentes de trabajo)';
const DEC_2157 = 'Decreto 2157 de 2017 (planes de gestión del riesgo en empresas)';
const LEY_1523 = 'Ley 1523 de 2012 (gestión del riesgo de desastres)';
const RES_0312_ART30 = 'Resolución 0312 de 2019, artículo 30 (indicadores del SG-SST)';

const TOPIC_REFERENCES: Record<string, string[]> = {
  '1.1.2': [
    'Resolución 2013 de 1986 (funciones del COPASST)',
    'Resolución 3461 de 2025 (Comité de Convivencia Laboral)',
  ],
  '1.1.4': ['Ley 1562 de 2012 (Sistema General de Riesgos Laborales)'],
  '1.1.5': ['Decreto 2090 de 2003 (actividades de alto riesgo y pensión especial)'],
  '1.1.6': [
    'Resolución 2013 de 1986 (COPASST)',
    'Decreto 1072 de 2015 (Comité Paritario de Seguridad y Salud en el Trabajo, COPASST)',
  ],
  '1.1.7': ['Resolución 2013 de 1986 (capacitación y funcionamiento del COPASST)'],
  '1.1.8': [
    'Resolución 3461 de 2025 (Comité de Convivencia Laboral)',
    'Ley 1010 de 2006 (acoso laboral)',
    'Ley 2365 de 2024 (acoso sexual en el ámbito laboral)',
  ],
  '2.5.1': ['Ley 594 de 2000 (Ley General de Archivos)'],
  '3.1.3': ['Resolución 1843 de 2025 (profesiograma y evaluaciones médicas ocupacionales)'],
  '3.1.4': [RES_1843],
  '3.1.5': [
    'Resolución 1843 de 2025 (custodia de la historia clínica ocupacional por 20 años)',
    'Ley 1581 de 2012 (protección de datos personales)',
  ],
  '3.1.6': ['Resolución 1843 de 2025 (recomendaciones y restricciones médico-laborales)'],
  '3.1.8': [
    'Ley 9 de 1979 (saneamiento)',
    'Resolución 2115 de 2007 (calidad del agua para consumo humano)',
  ],
  '3.1.9': [
    'Decreto 4741 de 2005 (residuos o desechos peligrosos)',
    'Decreto 1076 de 2015 (Sector Ambiente y Desarrollo Sostenible)',
  ],
  '3.2.1': [
    'Ley 1562 de 2012 (reporte de accidentes de trabajo y enfermedades laborales)',
    'Resolución 156 de 2005 (formatos FURAT y FUREL)',
    'Decreto 1477 de 2014 (tabla de enfermedades laborales)',
  ],
  '3.2.2': [RES_1401],
  '3.2.3': [RES_1401],
  '3.3.1': [RES_0312_ART30],
  '3.3.2': [RES_0312_ART30],
  '3.3.3': [RES_0312_ART30],
  '3.3.4': [RES_0312_ART30],
  '3.3.5': [RES_0312_ART30],
  '3.3.6': [RES_0312_ART30],
  '4.1.1': [GTC45],
  '4.1.2': [GTC45],
  '4.1.3': [GTC45],
  '4.1.4': [RES_2400],
  '4.2.4': [RES_2400],
  '4.2.5': [RES_2400],
  '4.2.6': [RES_2400],
  '5.1.1': [LEY_1523, DEC_2157],
  '5.1.2': [LEY_1523, DEC_2157],
};

const ADDITIONAL_REFERENCES: Record<string, string[]> = {
  '1.1.2': [
    'Decreto 1072 de 2015, artículos 2.2.4.6.8 y 2.2.4.6.10 (obligaciones del empleador y responsabilidades de los trabajadores)',
  ],
  '1.1.4': [
    'Decreto 1072 de 2015, artículo 2.2.4.6.9 (capacitación y asesoría de la ARL al COPASST y al SG-SST)',
  ],
  '1.2.1': [
    'Decreto 1072 de 2015, artículo 2.2.4.6.11 (programa de capacitación orientado a identificar peligros y controlar riesgos) y artículo 2.2.4.6.15 (identificación de peligros, evaluación y valoración de riesgos)',
  ],
  '1.2.2': [
    'Decreto 1072 de 2015, artículo 2.2.4.6.11 (inducción y reinducción)',
  ],
  '1.2.3': [
    'Decreto 1072 de 2015, artículo 2.2.4.6.35 (curso virtual de 50 horas)',
  ],
  '2.1.1': [
    'Decreto 1072 de 2015, artículos 2.2.4.6.5 y 2.2.4.6.6 (política de SST y sus requisitos)',
  ],
  '2.2.1': [
    'Decreto 1072 de 2015, artículos 2.2.4.6.7 y 2.2.4.6.18 (objetivos de la política y del SG-SST)',
  ],
  '2.3.1': [
    'Decreto 1072 de 2015, artículo 2.2.4.6.16 (evaluación inicial del SG-SST)',
  ],
  '2.4.1': [
    'Decreto 1072 de 2015, artículo 2.2.4.6.17 (planificación del SG-SST)',
  ],
  '2.5.1': [
    'Decreto 1072 de 2015, artículos 2.2.4.6.12 y 2.2.4.6.13 (documentación y conservación de registros)',
  ],
  '2.7.1': [
    'Decreto 1072 de 2015, artículos 2.2.4.6.1, 2.2.4.6.2, 2.2.4.6.4 y 2.2.4.6.8 (campo de aplicación, definiciones, SG-SST y matriz legal)',
  ],
  '2.9.1': [
    'Decreto 1072 de 2015, artículo 2.2.4.6.27 (adquisiciones)',
  ],
  '2.10.1': [
    'Decreto 1072 de 2015, artículos 2.2.4.6.4, 2.2.4.6.28 y 2.2.4.6.8 (contratación y criterios SG-SST con proveedores y contratistas)',
  ],
  '2.11.1': [
    'Decreto 1072 de 2015, artículo 2.2.4.6.26 (gestión del cambio)',
  ],
  '4.1.1': [
    'Decreto 1072 de 2015, artículos 2.2.4.6.15, 2.2.4.6.23 y 2.2.4.6.24 (identificación de peligros, gestión de riesgos y jerarquía de controles)',
  ],
  '4.1.2': [
    'Decreto 1072 de 2015, artículo 2.2.4.6.15 (participación de todos los niveles en la identificación de peligros)',
  ],
  '4.1.3': [
    'Decreto 1072 de 2015, artículo 2.2.4.6.24 (medidas de prevención y control)',
  ],
  '4.2.6': [
    'Decreto 1072 de 2015, artículo 2.2.4.6.24 (EPP y elementos de protección colectiva)',
  ],
  '5.1.1': [
    'Decreto 1072 de 2015, artículo 2.2.4.6.25 (plan de prevención, preparación y respuesta ante emergencias)',
  ],
  '5.1.2': [
    'Decreto 1072 de 2015, artículo 2.2.4.6.25 (brigada de emergencias y simulacros)',
  ],
  '6.1.1': [
    'Decreto 1072 de 2015, artículos 2.2.4.6.19 a 2.2.4.6.22 (indicadores de estructura, proceso y resultado)',
  ],
  '6.1.2': [
    'Decreto 1072 de 2015, artículos 2.2.4.6.29 y 2.2.4.6.30 (auditoría anual y alcance)',
  ],
  '6.1.3': [
    'Decreto 1072 de 2015, artículo 2.2.4.6.31 (revisión por la alta dirección)',
  ],
  '6.1.4': [
    'Decreto 1072 de 2015, artículo 2.2.4.6.29 (planificación de auditorías con el COPASST)',
  ],
  '7.1.1': [
    'Decreto 1072 de 2015, artículos 2.2.4.6.33 y 2.2.4.6.34 (acciones preventivas, correctivas y mejora continua)',
  ],
  '7.1.2': [
    'Decreto 1072 de 2015, artículo 2.2.4.6.34 (mejora continua)',
  ],
  '7.1.3': [
    'Decreto 1072 de 2015, artículo 2.2.4.6.32 (investigación de incidentes, accidentes y enfermedades laborales)',
  ],
  '7.1.4': [
    'Decreto 1072 de 2015, artículo 2.2.4.6.34 (mejora continua)',
  ],
  '3.2.1': [
    'Decreto 1072 de 2015, artículo 2.2.4.6.32 (investigación de incidentes, accidentes y enfermedades laborales)',
  ],
  '3.2.2': [
    'Decreto 1072 de 2015, artículo 2.2.4.6.32 (investigación de incidentes, accidentes y enfermedades laborales)',
  ],
};

export function standardLegalReferences(code: string): string[] {
  return [
    ...CORE_REFERENCES,
    ...(TOPIC_REFERENCES[code] ?? []),
    ...(ADDITIONAL_REFERENCES[code] ?? []),
  ];
}
