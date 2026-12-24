import { gestorNormativoSearchUrl } from '../sstLegalCatalog';

export interface LegalDeepDive {
  keyPoints: string[];
  actions: string[];
  extraStandards?: string[];
}

/**
 * Contenido ampliado para normas del catálogo. La búsqueda sigue usando el
 * catálogo como fuente única de vigencia; aquí solo se agregan puntos clave y
 * acciones prácticas verificadas.
 */
export const LEGAL_DEEP_DIVES: Record<string, LegalDeepDive> = {
  'decreto-1072-2015': {
    keyPoints: [
      'Compila y regula el SG-SST en el Capítulo 6 del Título 4 de la Parte 2 del Libro 2 (artículos 2.2.4.6.1 y siguientes).',
      'Adopta el ciclo PHVA: Planear (política, objetivos, evaluación inicial, plan anual, matriz legal), Hacer, Verificar y Actuar.',
      'Define obligaciones del empleador, responsabilidades de los trabajadores, documentación, auditoría, revisión por la dirección y mejora continua.',
      'El curso virtual de 50 horas y la estructura del SG-SST están en los artículos 2.2.4.6.35 y concordantes.',
    ],
    actions: [
      'Estructura el SG-SST en la Ruta SST y en los 60 estándares del Mapa PHVA.',
      'Mantén política, plan anual, evaluación inicial, matriz legal, auditoría y revisión por la dirección en los estándares correspondientes.',
      'Revisa el Decreto 1072 actualizado en el Gestor Normativo antes de una inspección.',
    ],
  },
  'resolucion-0312-2019': {
    keyPoints: [
      'Define los estándares mínimos aplicables según número de trabajadores, nivel de riesgo y actividad: 7, 21 o 60 estándares.',
      'El artículo 27 contiene la tabla de valores y pesos; el artículo 28 establece la calificación y el plan de mejoramiento según el resultado.',
      'El artículo 30 fija la fórmula de los indicadores mínimos de accidentalidad, severidad, mortalidad, prevalencia, incidencia y ausentismo.',
      'Reemplazó la Resolución 1111 de 2017.',
    ],
    actions: [
      'Verifica que la actividad económica y el nivel de riesgo estén bien configurados para que el plan aplicable sea el correcto.',
      'Mantén actualizada la autoevaluación del año y genera el formato oficial desde el Mapa PHVA.',
      'Si el resultado es crítico o moderadamente aceptable, formula el plan de mejoramiento y reporta avances a la ARL según el artículo 28.',
    ],
  },
  'resolucion-1843-2025': {
    keyPoints: [
      'Publicada el 6 de mayo de 2025 y exigible desde el 7 de noviembre de 2025; derogó las Resoluciones 2346 de 2007, 1918 de 2009, 1075 de 1992 y 4050 de 1994.',
      'Actualiza los tipos, oportunidad y contenido de las evaluaciones médicas ocupacionales según el momento del trabajador y los riesgos del cargo.',
      'La historia clínica ocupacional es reservada y debe custodiarse por 20 años con acceso restringido.',
      'Prohíbe pruebas de embarazo, VIH, alcoholemia o sustancias psicoactivas no autorizadas y refuerza la confidencialidad y la no discriminación.',
      'El empleador debe garantizar la realización de los EMO y la entrega de recomendaciones al trabajador y a la empresa según los canales autorizados.',
    ],
    actions: [
      'Actualiza el profesiograma (3.1.3) y el procedimiento de EMO (3.1.4) con la IPS.',
      'Ajusta el contrato o acuerdo de custodia de historias clínicas (3.1.5) a 20 años y revisa quién tiene acceso.',
      'Verifica que las recomendaciones y restricciones (3.1.6) se implementen y se hagan seguimiento en Reubicaciones.',
      'Capacita a Talento Humano y a la IPS sobre las prohibiciones de pruebas y el manejo de datos sensibles.',
    ],
    extraStandards: ['3.1.3', '3.1.4', '3.1.5', '3.1.6'],
  },
  'resolucion-3461-2025': {
    keyPoints: [
      'Actualiza la conformación, el período de dos años, las funciones del presidente y del secretario y los tiempos de atención del Comité de Convivencia Laboral.',
      'Deroga las Resoluciones 652 y 1356 de 2012.',
      'Excluye el acoso sexual de la competencia del Comité; esa ruta la lidera la alta dirección o Talento Humano conforme a la Ley 2365 de 2024.',
    ],
    actions: [
      'Actualiza el acta de conformación, el reglamento y las actas del CCL en el estándar 1.1.8.',
      'Capacita a los integrantes del CCL y divulga los canales de atención.',
      'Diferencia claramente la ruta de acoso laboral (CCL) de la ruta de acoso sexual (alta dirección/Talento Humano).',
    ],
  },
  'ley-1010-2006': {
    keyPoints: [
      'Define el acoso laboral y sus modalidades; impone deberes de prevención, corrección y sanción.',
      'La Ley 2209 de 2022 modificó el término de caducidad de las acciones derivadas del acoso laboral a tres años.',
      'El Comité de Convivencia Laboral sigue la Resolución 3461 de 2025 y no tramita acoso sexual.',
    ],
    actions: [
      'Mantén el reglamento de convivencia y el protocolo de atención actualizado.',
      'Registra quejas, medidas y actas con confidencialidad.',
    ],
  },
  'ley-2365-2024': {
    keyPoints: [
      'Establece medidas de prevención, protección y atención del acoso sexual en el ámbito laboral.',
      'El Comité de Convivencia Laboral no es competente para conocer estos casos.',
      'El Decreto 405 de 2025 reglamenta la multa por despedir a la víctima denunciante y las medidas de protección; el Decreto 1040 de 2026 reglamenta medidas frente a acoso, violencia y discriminación.',
    ],
    actions: [
      'Ten un protocolo específico, confidencial y con enfoque de género.',
      'Capacita a la alta dirección, Talento Humano y trabajadores.',
      'Documenta medidas inmediatas de protección y seguimiento a la víctima.',
    ],
  },
  'decreto-405-2025': {
    keyPoints: [
      'Reglamenta el artículo 14 de la Ley 2365 de 2024 y adiciona el Decreto 1072 de 2015.',
      'Establece la multa por despedir a la víctima denunciante de acoso sexual y las medidas de protección.',
    ],
    actions: [
      'Revisa que el protocolo de acoso sexual prohíba represalias y contemple medidas de protección.',
      'Deja evidencia de la ruta de atención y de las medidas adoptadas.',
    ],
  },
  'decreto-1040-2026': {
    keyPoints: [
      'Reglamenta medidas de protección del trabajo digno frente a acoso, violencia, violencia basada en género y discriminación.',
      'Refuerza las rutas de atención y las obligaciones de los empleadores.',
    ],
    actions: [
      'Actualiza el protocolo de convivencia y la ruta de atención.',
      'Capacita y divulga los canales; registra evidencia en el plan anual y en los estándares 1.1.8 y 1.1.2.',
    ],
  },
  'ley-2466-2025': {
    keyPoints: [
      'Reforma laboral de 2025; incorpora un capítulo de violencia, acoso y discriminación en el mundo del trabajo.',
      'Introduce ajustes en jornada, recargos y otras instituciones laborales con régimen de transición.',
      'Debe leerse junto con su reglamentación (por ejemplo, Decreto 1040 de 2026) y las normas que modifique.',
    ],
    actions: [
      'Revisa reglamentos internos, contratos, jornada y protocolos de convivencia con el abogado laboralista.',
      'Antes de liquidar recargos o jornada nocturna, confirma el texto oficial vigente y los parámetros de nómina.',
    ],
  },
  'decreto-728-2025': {
    keyPoints: [
      'Adiciona el Capítulo 13 al Decreto 1072 de 2015.',
      'Exige acciones de promoción de la salud mental, prevención de trastornos mentales y del consumo de sustancias psicoactivas.',
    ],
    actions: [
      'Incluye el plan de salud mental en el Plan Anual de Trabajo (2.4.1) y en la matriz de peligros (4.1.1).',
      'Registra actividades en Entorno saludable y en el plan de capacitación (1.2.1).',
      'Articula con la batería de riesgo psicosocial (Resolución 2764 de 2022).',
    ],
  },
  'resolucion-2764-2022': {
    keyPoints: [
      'Deroga la Resolución 2404 de 2019 y adopta la batería de instrumentos, la guía técnica y los protocolos para la evaluación e intervención del riesgo psicosocial.',
      'La aplicación es agregada y confidencial; no se cargan respuestas individuales en la app.',
      'Periodicidad: anual si el riesgo es alto y cada dos años si es medio o bajo.',
    ],
    actions: [
      'Registra la aplicación agregada en /app/sst/salud/sve?program=psicosocial.',
      'Incluye los hallazgos en la matriz de riesgos y en el plan de intervención (7.1.4).',
    ],
  },
  'decreto-768-2022': {
    keyPoints: [
      'Actualiza la clasificación de actividades económicas del Sistema General de Riesgos Laborales con la CIIU Rev. 4 A.C.',
      'Sustituye la tabla del Decreto 1607 de 2002 y asigna niveles de riesgo I a V.',
    ],
    actions: [
      'Configura la actividad económica principal en /app/sst/direccion/actividad-economica.',
      'Verifica que el nivel de riesgo y el plan de estándares aplicable (7, 21 o 60) coincidan con tu empresa.',
    ],
  },
  'decreto-1252-2021': {
    keyPoints: [
      'Actualiza la reglamentación de la Ley 1503 de 2011 en materia de Plan Estratégico de Seguridad Vial (PESV).',
      'Sustituye el marco del Decreto 2851 de 2013; se complementa con la Resolución 40595 de 2022.',
    ],
    actions: [
      'Reemplaza las referencias antiguas en el PESV y en la matriz legal.',
      'Registra el PESV y su plan de acción en /app/sst/cumplimiento/condicionales.',
    ],
  },
  'resolucion-40595-2022': {
    keyPoints: [
      'Adopta la metodología para el diseño, implementación y evaluación del PESV.',
      'Reemplaza la guía de la Resolución 1565 de 2014.',
    ],
    actions: [
      'Formula o actualiza el PESV con la metodología vigente y articúlalo con el SG-SST.',
      'Mide indicadores de seguridad vial y guarda evidencia en Requisitos condicionales.',
    ],
  },
  'decreto-1477-2014': {
    keyPoints: [
      'Adopta la tabla de enfermedades laborales y sus agentes de riesgo.',
      'Se ha reportado un Decreto 1036 de 2026 como actualización de la tabla; no se ha cargado como vigente hasta confirmar su texto oficial.',
    ],
    actions: [
      'Revisa la tabla vigente antes de calificar una enfermedad como laboral.',
      'Si identificas una posible actualización, verifícala en el Diario Oficial o Gestor Normativo antes de usarla.',
    ],
  },
  'decreto-472-2015': {
    keyPoints: [
      'Reglamenta el reporte de accidentes de trabajo graves y mortales y las investigaciones de incidentes y accidentes.',
      'Establece obligaciones de reporte oportuno a la ARL y a las autoridades competentes.',
    ],
    actions: [
      'Reporta de inmediato los accidentes graves y mortales.',
      'Registra el evento en Planes y mejora para que alimente los indicadores 3.3.',
    ],
  },
  'resolucion-1401-2007': {
    keyPoints: [
      'Reglamenta la investigación de incidentes y accidentes de trabajo.',
      'Exige conformar un equipo investigador con representantes del empleador, los trabajadores y el COPASST, con apoyo de la ARL.',
    ],
    actions: [
      'Investiga todos los AT, incidentes y enfermedades laborales; documenta causas inmediatas y básicas.',
      'Define acciones y verifica su eficacia en el plan 7.1.4.',
    ],
  },
  'resolucion-156-2005': {
    keyPoints: [
      'Adopta los formatos FURAT y FUREL para el reporte de accidentes de trabajo y enfermedades laborales.',
      'El reporte oportuno es clave para la cobertura y para el análisis estadístico.',
    ],
    actions: [
      'Usa los formatos vigentes y conserva el radicado de la ARL.',
      'Registra el número de reporte ARL en el evento AT/EL de la app.',
    ],
  },
  'resolucion-4272-2021': {
    keyPoints: [
      'Establece requisitos mínimos de seguridad para el trabajo en alturas.',
      'Deroga la Resolución 1409 de 2012 y normas concordantes.',
    ],
    actions: [
      'Actualiza el programa de protección contra caídas, los permisos y la capacitación certificada.',
      'Verifica los controles en la matriz GTC 45 y en el plan anual.',
    ],
  },
  'resolucion-0491-2020': {
    keyPoints: [
      'Establece requisitos mínimos para trabajos en espacios confinados.',
      'Fue modificada por la Resolución 2605 de 2020.',
    ],
    actions: [
      'Verifica el programa, los permisos de entrada, el monitoreo de atmósferas y los planes de rescate.',
    ],
  },
  'resolucion-40284-2026': {
    keyPoints: [
      'Actualiza el Reglamento Técnico de Instalaciones Eléctricas (RETIE) y sus libros 1 a 4.',
      'Aplica a instalaciones, productos y evaluación de la conformidad eléctrica.',
    ],
    actions: [
      'Revisa certificados RETIE, permisos de trabajo eléctrico y mantenimiento.',
      'Actualiza la referencia en la matriz legal y en los procedimientos.',
    ],
  },
  'decreto-2642-2022': {
    keyPoints: [
      'Actualiza el régimen de multas en UVT por incumplimiento del SG-SST y de las obligaciones laborales.',
      'La cuantía depende de la gravedad y del número de trabajadores afectados.',
    ],
    actions: [
      'Usa la matriz legal para demostrar cumplimiento y evita sanciones.',
      'Cierra las brechas críticas de la autoevaluación y los hallazgos de auditoría.',
    ],
  },
  'decreto-2090-2003': {
    keyPoints: [
      'Define las actividades de alto riesgo y la pensión especial de vejez.',
      'Exige vigilancia médica y condiciones especiales para trabajadores expuestos.',
    ],
    actions: [
      'Revisa el estándar 1.1.5 y el programa semestral de alto riesgo del módulo EMO.',
    ],
  },
};

export interface LegalTopic {
  id: string;
  title: string;
  aliases: string[];
  norm: string;
  article: string;
  statusLabel: string;
  summary: string;
  keyPoints: string[];
  actions: string[];
  appliesTo: string;
  responsible: string;
  evidence: string;
  standardCodes: string[];
  officialUrl: string;
  sourceLabel: string;
  note?: string;
  keywords: string[];
  /** true si la ficha explica normas derogadas o no vigentes. */
  isHistorical?: boolean;
}

const GESTOR = 'Gestor Normativo - búsqueda oficial';

export const LEGAL_TOPICS: LegalTopic[] = [
  {
    id: 'topic-reporte-atel',
    title: 'Reporte e investigación de accidentes de trabajo y enfermedades laborales',
    aliases: [
      'reporte de accidente',
      'reportar accidente de trabajo',
      'reporte atel',
      'investigación de accidente',
      'investigacion de accidente',
      'accidente grave',
      'accidente mortal',
      'furat',
      'furel',
      'enfermedad laboral',
      'cómo reportar un accidente',
      'como reportar un accidente',
    ],
    norm: 'Ley 1562 de 2012; Decreto 472 de 2015; Resolución 1401 de 2007; Resolución 156 de 2005',
    article: 'Reporte, investigación y análisis de AT/EL',
    statusLabel: 'Marco vigente',
    summary:
      'Todo accidente de trabajo o enfermedad laboral debe reportarse a la ARL y registrarse en el SG-SST. Los accidentes graves o mortales exigen reporte inmediato. La investigación debe establecer causas inmediatas y básicas y generar acciones de mejora.',
    keyPoints: [
      'Reporta el AT o EL a la ARL usando los formatos FURAT/FUREL (Resolución 156 de 2005) y conserva el radicado.',
      'Los accidentes graves o mortales tienen reporte inmediato y obligaciones adicionales de investigación (Decreto 472 de 2015).',
      'Investiga todos los incidentes, accidentes y enfermedades laborales con participación del empleador, los trabajadores, el COPASST y la ARL (Resolución 1401 de 2007).',
      'La app calcula un plazo de referencia de 2 días hábiles para el reporte en el indicador de oportunidad; confirma el plazo aplicable con tu ARL.',
      'En la app, solo los registros con evento AT, EL o Incidente alimentan los indicadores 3.3; el análisis estadístico 3.2.3 no es un evento.',
      'Un incidente no suma en accidentalidad ni severidad, pero sí debe investigarse y generar acciones.',
    ],
    actions: [
      'Registra el evento en /app/sst/mejora?new=1&type=atel y adjunta FURAT/FUREL e investigación.',
      'Reporta al trabajador a la ARL y a la EPS según corresponda; en AT grave o mortal hazlo de inmediato.',
      'Documenta causas y acciones en el evento y verifica la eficacia en el plan 7.1.4.',
      'Revisa que el evento aparezca en /app/sst/cumplimiento/mediciones.',
    ],
    appliesTo: 'Todos los empleadores y trabajadores cubiertos por el SGRL',
    responsible: 'SST, Talento Humano, empleador y ARL',
    evidence: 'FURAT/FUREL, radicado ARL, investigación, acciones y seguimiento',
    standardCodes: ['3.2.1', '3.2.2', '3.2.3', '7.1.3'],
    officialUrl: gestorNormativoSearchUrl('Decreto 472 de 2015'),
    sourceLabel: GESTOR,
    keywords: ['reporte', 'accidente', 'enfermedad laboral', 'investigacion', 'furat', 'furel', 'arl', 'grave', 'mortal', 'atel'],
  },
  {
    id: 'topic-circular-027-2026',
    title: 'Circular 027 de 2026: autoevaluación 2025 y plan de mejoramiento en el SGRL',
    aliases: [
      'circular 27 de 2026',
      'circular 027 de 2026',
      'circular 27',
      'reporte sgrl',
      'sgrl mintrabajo',
      'autoevaluación 2025',
      'autoevaluacion 2025',
      'registro de autoevaluación',
      'reporte a la arl',
    ],
    norm: 'Circular 027 de 2026 - Ministerio del Trabajo',
    article: 'Reporte de la autoevaluación del SG-SST',
    statusLabel: 'Vigente / verificar cumplimiento',
    summary:
      'La Circular 027 de 2026 establece el plazo del 31 de julio de 2026 para registrar la autoevaluación 2025 y el plan de mejoramiento en la plataforma del Sistema General de Riesgos Laborales (sgrl.mintrabajo.gov.co).',
    keyPoints: [
      'El registro se realiza en sgrl.mintrabajo.gov.co.',
      'Incluye la autoevaluación de estándares mínimos y el plan de mejoramiento cuando el resultado lo exige.',
      'El plazo indicado es el 31 de julio de 2026; a la fecha actual ya pasó, así que verifica si tu empresa cumplió y conserva el soporte.',
      'La autoevaluación debe coincidir con la reportada en la app y con el formato oficial 0312.',
    ],
    actions: [
      'Exporta el formato oficial y el plan de mejoramiento desde /app/sst/cumplimiento/mapa y 7.1.4.',
      'Verifica el registro en sgrl.mintrabajo.gov.co y guarda el radicado o pantallazo.',
      'Si no se registró a tiempo, consulta con la ARL y el Ministerio del Trabajo la regularización.',
    ],
    appliesTo: 'Empleadores obligados a reportar la autoevaluación del SG-SST',
    responsible: 'Responsable del SG-SST, alta dirección y Talento Humano',
    evidence: 'Radicado o soporte del reporte en el SGRL, autoevaluación y plan de mejoramiento',
    standardCodes: ['6.1.1', '7.1.4'],
    officialUrl: gestorNormativoSearchUrl('Circular 027 de 2026'),
    sourceLabel: GESTOR,
    note: 'Verifica el texto de la circular y los plazos vigentes en el Ministerio del Trabajo antes de usarla como fundamento único.',
    keywords: ['circular', '027', '27', '2026', 'sgrl', 'mintrabajo', 'autoevaluacion', 'reporte', 'plazo', 'julio'],
  },
  {
    id: 'topic-normas-derogadas',
    title: 'Normas derogadas o reemplazadas en SST: qué no debes usar',
    aliases: [
      'resolución 2346 de 2007',
      'resolucion 2346 de 2007',
      'resolución 1918 de 2009',
      'resolucion 1918 de 2009',
      'resolución 1016 de 1989',
      'resolucion 1016 de 1989',
      'decreto 1607 de 2002',
      'resolución 1565 de 2014',
      'resolucion 1565 de 2014',
      'decreto 2851 de 2013',
      'resolución 652 de 2012',
      'resolucion 652 de 2012',
      'resolución 1356 de 2012',
      'resolucion 1356 de 2012',
      'resolución 2404 de 2019',
      'resolucion 2404 de 2019',
      'resolución 1409 de 2012',
      'resolucion 1409 de 2012',
      'resolución 1111 de 2017',
      'resolucion 1111 de 2017',
      'normas derogadas',
      'norma derogada',
      'sigue vigente',
    ],
    norm: 'Resoluciones 2346 de 2007, 1918 de 2009, 1016 de 1989; Decretos 1607 de 2002 y 2851 de 2013; Resoluciones 1565 de 2014, 652 de 2012, 1356 de 2012, 2404 de 2019, 1409 de 2012 y 1111 de 2017',
    article: 'Control de vigencia',
    statusLabel: 'Derogadas o reemplazadas - no usar como vigentes',
    summary:
      'Varias normas que circulan en matrices legales antiguas ya fueron derogadas o reemplazadas. Usa las normas vigentes que se indican para evitar hallazgos en auditoría o inspección.',
    keyPoints: [
      'Resolución 2346 de 2007 y Resolución 1918 de 2009 (EMO): derogadas por la Resolución 1843 de 2025, exigible desde el 7 de noviembre de 2025.',
      'Resolución 1016 de 1989 (programa de salud ocupacional): referencia histórica; sus obligaciones fueron compiladas en el Decreto 1072 de 2015. No debe citarse como norma vigente.',
      'Decreto 1607 de 2002 (clasificación de actividades): reemplazado por el Decreto 768 de 2022 (CIIU Rev. 4 A.C.).',
      'Decreto 2851 de 2013 y Resolución 1565 de 2014 (PESV): reemplazados por el Decreto 1252 de 2021 y la Resolución 40595 de 2022.',
      'Resoluciones 652 y 1356 de 2012 (Comité de Convivencia Laboral): derogadas por la Resolución 3461 de 2025.',
      'Resolución 2404 de 2019 (batería de riesgo psicosocial): derogada por la Resolución 2764 de 2022.',
      'Resolución 1409 de 2012 (trabajo en alturas): derogada por la Resolución 4272 de 2021.',
      'Resolución 1111 de 2017 (estándares mínimos): reemplazada por la Resolución 0312 de 2019.',
      'La Resolución 2423 de 2018 (Salas Amigas) se mantiene como referencia mientras se verifica la reportada Resolución 610 de 2026; no la reemplaces sin confirmar el texto oficial.',
    ],
    actions: [
      'Revisa tu matriz legal 2.7.1 y reemplaza las referencias derogadas por las vigentes.',
      'Si encuentras una norma antigua en un documento, corrige la cita y actualiza el procedimiento.',
      'Consulta siempre el Gestor Normativo o el Diario Oficial antes de citar una norma.',
    ],
    appliesTo: 'Matriz legal, procedimientos y documentos del SG-SST',
    responsible: 'SST, Talento Humano y asesor jurídico',
    evidence: 'Matriz legal actualizada y control de versiones',
    standardCodes: ['2.7.1', '3.1.3', '3.1.4', '1.1.8', '4.1.1', '5.1.1'],
    officialUrl: gestorNormativoSearchUrl('Resolución 1843 de 2025'),
    sourceLabel: GESTOR,
    note: 'Esta ficha es histórica: las normas listadas no están vigentes. Revisa cada reemplazo en el catálogo legal de la app.',
    keywords: [
      'derogada',
      'derogado',
      'reemplazada',
      '2346',
      '1918',
      '1016',
      '1607',
      '2851',
      '1565',
      '652',
      '1356',
      '2404',
      '1409',
      '1111',
      'vigencia',
    ],
    isHistorical: true,
  },
  {
    id: 'topic-por-verificar',
    title: 'Novedades reportadas 2025-2026 pendientes de verificación oficial',
    aliases: [
      'resolución 610 de 2026',
      'resolucion 610 de 2026',
      'resolución 908 de 2025',
      'resolucion 908 de 2025',
      'ley 2460 de 2025',
      'decreto 1036 de 2026',
      'resolución 2091 de 2026',
      'resolucion 2091 de 2026',
      'resolución 196 de 2026',
      'resolucion 196 de 2026',
      'resolución 2708 de 2026',
      'resolucion 2708 de 2026',
      'decreto 1435 de 2025',
      'resolución 3050 de 2022',
      'resolucion 3050 de 2022',
      'decreto 1427 de 2022',
      'decreto 2126 de 2023',
      'resolución 5492 de 2024',
      'resolucion 5492 de 2024',
      'circular 096 de 2026',
      'circular 96 de 2026',
      'resolución 773 de 2021',
      'resolucion 773 de 2021',
      'resolución 591 de 2024',
      'resolucion 591 de 2024',
      'resolución 1732 de 2026',
      'resolucion 1732 de 2026',
      'ley 2603 de 2026',
      'circular 034 de 2026',
      'circular 34 de 2026',
      'circular 047 de 2025',
      'circular 47 de 2025',
      'resolución 413 de 2025',
      'resolucion 413 de 2025',
      'novedades por verificar',
      'normas pendientes de verificar',
    ],
    norm: 'Resolución 610 de 2026; Resolución 908 de 2025; Decreto 1036 de 2026; Ley 2460 de 2025; Resolución 2091 de 2026; Resolución 196 de 2026; Resolución 2708 de 2026; Decreto 1435 de 2025; Resolución 3050 de 2022; Decreto 1427 de 2022; Decreto 2126 de 2023; Resolución 5492 de 2024; Circular 096 de 2026; Resolución 773 de 2021; Resolución 591 de 2024; Resolución 1732 de 2026; Ley 2603 de 2026; Circular 034 de 2026; Circular 047 de 2025; Resolución 413 de 2025',
    article: 'Cola de verificación normativa',
    statusLabel: 'Reportadas / por verificar - no cargar como vigentes',
    summary:
      'Estas normas han sido reportadas como novedades 2025-2026, pero no se ha confirmado su texto y vigencia en fuentes oficiales en este entorno. No se presentan como vigentes ni reemplazan automáticamente las normas actuales.',
    keyPoints: [
      'Resolución 610 de 2026: reportada como actualización de Salas Amigas de la Familia Lactante; reemplazaría la Resolución 2423 de 2018. Mientras no se confirme, la app mantiene la Ley 1823 de 2017 y la Resolución 2423 de 2018 como referencia.',
      'Resolución 908 de 2025: reportada como actualización de licencias en SST; reemplazaría la Resolución 754 de 2021. No se ha cargado como vigente.',
      'Decreto 1036 de 2026: reportado como actualización de la tabla de enfermedades laborales del Decreto 1477 de 2014. Verifica su texto antes de reemplazar la tabla actual.',
      'Resolución 2091 de 2026 y Resolución 5492 de 2024: reportadas sobre investigación de incidentes y accidentes mayores; verifica alcance y vigencia.',
      'Resolución 196 de 2026 y Resolución 413 de 2025: reportadas sobre formulario de afiliación y novedades al SGRL; verifica si reemplazan el formulario vigente.',
      'Resolución 2708 de 2026: reportada sobre derogatoria de circulares laborales; verifica que no afecte la Circular 027 de 2026.',
      'Decreto 1435 de 2025: reportado sobre continuidad del régimen de pensión especial de alto riesgo; verifica su alcance.',
      'Ley 2460 de 2025 (salud mental), Ley 2603 de 2026 (riesgo biológico/sector salud), Resolución 1732 de 2026 (reemplazaría la Resolución 3100 de 2019), Resolución 591 de 2024, Circular 034 de 2026 (PESV), Circular 096 de 2026 (emergencias) y Circular 047 de 2025 (curso de 20 horas): reportadas, sin confirmación oficial en este entorno.',
      'Resolución 3050 de 2022, Decreto 1427 de 2022, Decreto 2126 de 2023, Resolución 773 de 2021 y Resolución 413 de 2025: reportadas en temas de rehabilitación, incapacidades, riesgo químico y afiliación; verifica cada una antes de citarla.',
    ],
    actions: [
      'Consulta el texto completo en el Diario Oficial, el Gestor Normativo de Función Pública o el Ministerio del Trabajo.',
      'No reemplaces la norma actual en la matriz legal 2.7.1 hasta confirmar vigencia, artículo y derogatoria expresa.',
      'Si confirmas una novedad, actualiza el catálogo legal y avisa al responsable del SG-SST.',
    ],
    appliesTo: 'Matriz legal y procedimientos del SG-SST',
    responsible: 'SST, Talento Humano y asesor jurídico',
    evidence: 'Captura o enlace de la publicación oficial y ficha de actualización',
    standardCodes: ['2.7.1'],
    officialUrl: gestorNormativoSearchUrl('novedades seguridad y salud en el trabajo 2026'),
    sourceLabel: GESTOR,
    note: 'Esta ficha es una cola de verificación, no una lista de normas vigentes. La ausencia de confirmación no significa que la norma no exista: significa que aún no se ha validado en fuente oficial.',
    keywords: [
      'verificar',
      'pendiente',
      'reportada',
      '610',
      '908',
      '1036',
      '2460',
      '2091',
      '196',
      '2708',
      '1435',
      '3050',
      '1427',
      '2126',
      '5492',
      '096',
      '773',
      '591',
      '1732',
      '2603',
      '034',
      '047',
      '413',
      '2025',
      '2026',
    ],
  },
  {
    id: 'topic-novedades-2025-2026',
    title: 'Novedades normativas SST y Talento Humano 2025-2026',
    aliases: [
      'novedades normativas',
      'novedades 2026',
      'novedades 2025',
      'qué cambió en sst',
      'que cambio en sst',
      'nuevas normas sst',
      'actualización normativa',
      'actualizacion normativa',
      'reforma laboral',
    ],
    norm: 'Resolución 1843 de 2025; Resolución 3461 de 2025; Decreto 405 de 2025; Decreto 728 de 2025; Ley 2466 de 2025; Decreto 1040 de 2026; Circular 027 de 2026; Decreto 1252 de 2021; Resolución 40595 de 2022; Decreto 768 de 2022',
    article: 'Cambios normativos recientes',
    statusLabel: 'Novedades verificadas y pendientes de verificar',
    summary:
      'Estos son los cambios normativos recientes que la app ya reconoce. Los temas pendientes de confirmación oficial no se presentan como vigentes y deben verificarse en el Diario Oficial o Gestor Normativo.',
    keyPoints: [
      'EMO: Resolución 1843 de 2025 (vigente desde el 7/11/2025) derogó las Resoluciones 2346 de 2007 y 1918 de 2009; custodia de la historia clínica por 20 años.',
      'Comité de Convivencia Laboral: Resolución 3461 de 2025 derogó las Resoluciones 652 y 1356 de 2012 y actualizó su conformación y funciones.',
      'Acoso sexual y violencia laboral: Ley 2365 de 2024, Decreto 405 de 2025, Ley 2466 de 2025 y Decreto 1040 de 2026.',
      'Salud mental y SPA: Decreto 728 de 2025 adicionó el Capítulo 13 al Decreto 1072 de 2015.',
      'Clasificación de riesgo: Decreto 768 de 2022 reemplazó la tabla del Decreto 1607 de 2002.',
      'PESV: Decreto 1252 de 2021 y Resolución 40595 de 2022 reemplazaron el marco de 2013-2014.',
      'Reporte de autoevaluación: Circular 027 de 2026, plazo 31 de julio de 2026 en sgrl.mintrabajo.gov.co.',
      'Riesgo psicosocial: Resolución 2764 de 2022 derogó la Resolución 2404 de 2019.',
      'Trabajo en alturas: Resolución 4272 de 2021 derogó la Resolución 1409 de 2012.',
      'RETIE: Resolución 40284 de 2026 actualizó el reglamento técnico de instalaciones eléctricas.',
      'Pendientes de verificación oficial (no cargadas como vigentes): Resolución 610 de 2026 (Salas Amigas), Resolución 908 de 2025 (licencias SST), Decreto 1036 de 2026 (tabla de enfermedades laborales), Resolución 2091 de 2026, Resolución 196 de 2026 y otras novedades reportadas.',
    ],
    actions: [
      'Actualiza la matriz legal 2.7.1 con las normas vigentes y retira las derogadas.',
      'Revisa los procedimientos de EMO, CCL, PESV, riesgo psicosocial y trabajo en alturas.',
      'Verifica las novedades pendientes en el Diario Oficial o Gestor Normativo antes de citarlas como vigentes.',
    ],
    appliesTo: 'Todos los empleadores',
    responsible: 'SST, Talento Humano y asesor jurídico',
    evidence: 'Matriz legal actualizada, procedimientos y capacitación',
    standardCodes: ['2.7.1', '3.1.4', '1.1.8', '5.1.1', '4.1.1'],
    officialUrl: gestorNormativoSearchUrl('novedades seguridad y salud en el trabajo 2026'),
    sourceLabel: GESTOR,
    keywords: ['novedades', '2025', '2026', 'reforma', 'cambios', 'actualizacion', 'normativa', 'vigencia'],
  },
];
