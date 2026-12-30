import { currentYear } from '../../../lib/year';
/**
 * Catálogo curado de normas colombianas de Seguridad y Salud en el Trabajo.
 *
 * - Cada entrada se puede agregar a la matriz legal 2.7.1.
 * - Las URLs apuntan a fuentes oficiales (Gestor Normativo, Régimen Legal de
 *   Bogotá, ministerios o entidades del Estado).
 * - Las alertas de novedad se revisan manualmente. La fecha de verificación
 *   permite avisar cuando el catálogo necesita una nueva revisión.
 *
 * Este catálogo es una ayuda de trazabilidad; no sustituye la revisión
 * jurídica ni la confirmación de vigencia en la fuente oficial.
 */

export type SstLegalCategory =
  | 'marco'
  | 'comites'
  | 'riesgos'
  | 'peligrosas'
  | 'salud'
  | 'emergencias'
  | 'ambiente'
  | 'conexas';

export type SstLegalStatus = 'vigente' | 'vigente_modificada' | 'guia';

export interface SstLegalApplicability {
  applies: boolean;
  reason: string;
  source: 'override' | 'rule' | 'base' | 'always' | 'requirement';
  matchedBy: string;
  forced?: boolean;
}

export interface SstLegalCatalogItem {
  id: string;
  normKey?: string;
  norm: string;
  year: number;
  article: string;
  requirement: string;
  appliesTo: string;
  responsible: string;
  evidence: string;
  category: SstLegalCategory;
  status: SstLegalStatus;
  base?: boolean;
  officialUrl?: string;
  sourceLabel: string;
  note?: string;
  tags?: string[];
  appliesRule?: Record<string, unknown>;
  applicability?: SstLegalApplicability;
}

/** Una norma del catálogo con todos sus requisitos agrupados. */
export interface SstLegalCatalogNorm extends SstLegalCatalogItem {
  requirementCount: number;
  requirements?: Array<{ article: string; requirement: string }>;
  applicability?: SstLegalApplicability;
}

export type SstLegalAlertSeverity = 'critical' | 'warning' | 'info';

export interface SstLegalAlert {
  id: string;
  date: string;
  severity: SstLegalAlertSeverity;
  title: string;
  summary: string;
  norm: string;
  sourceUrl: string;
  action?: string;
}

export interface SstLegalSource {
  label: string;
  url: string;
}

export type SstLegalGlossaryGroup =
  | 'gestion'
  | 'riesgos'
  | 'salud'
  | 'organizacion';

export interface SstLegalGlossaryTerm {
  id: string;
  term: string;
  definition: string;
  article: string;
  group: SstLegalGlossaryGroup;
  relatedStandards?: string[];
}

export type SstLegalPhase = 'planear' | 'hacer' | 'verificar' | 'actuar';

export interface SstLegalObligation {
  id: string;
  article: string;
  title: string;
  requirement: string;
  standardCodes: string[];
}

export const SST_LEGAL_GLOSSARY_GROUPS: SstLegalGlossaryGroup[] = [
  'gestion',
  'riesgos',
  'salud',
  'organizacion',
];

export const SST_LEGAL_GLOSSARY_GROUP_LABELS: Record<
  SstLegalGlossaryGroup,
  string
> = {
  gestion: 'Gestión, acciones y mejora',
  riesgos: 'Riesgos, peligros y valoración',
  salud: 'Salud, vigilancia y población trabajadora',
  organizacion: 'Organización, política, registros e indicadores',
};

const DECRETO_1072_2015_URL =
  'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=72173';

export const SST_LEGAL_CATALOG_REVIEWED_AT = '2026-12-21';

export const SST_LEGAL_CATEGORIES: SstLegalCategory[] = [
  'marco',
  'comites',
  'riesgos',
  'peligrosas',
  'salud',
  'emergencias',
  'ambiente',
  'conexas',
];

export const SST_LEGAL_CATEGORY_LABELS: Record<SstLegalCategory, string> = {
  marco: 'Marco general del SG-SST',
  comites: 'Comités y convivencia laboral',
  riesgos: 'Gestión de riesgos y seguridad industrial',
  peligrosas: 'Actividades peligrosas y sectores',
  salud: 'Salud, vigilancia médica y datos',
  emergencias: 'Emergencias y gestión del riesgo',
  ambiente: 'Ambiente, residuos y archivo',
  conexas: 'Normas conexas',
};

export const SST_LEGAL_STATUS_LABELS: Record<SstLegalStatus, string> = {
  vigente: 'Vigente',
  vigente_modificada: 'Vigente, modificada',
  guia: 'Guía técnica',
};

export const SST_LEGAL_SOURCES: SstLegalSource[] = [
  {
    label: 'Gestor Normativo - Función Pública',
    url: 'https://www.funcionpublica.gov.co/eva/gestornormativo/',
  },
  {
    label: 'Régimen Legal de Bogotá',
    url: 'https://www.alcaldiabogota.gov.co/sisjur/',
  },
  {
    label: 'Ministerio del Trabajo - Normatividad',
    url: 'https://www.mintrabajo.gov.co/normatividad',
  },
  {
    label: 'Fondo de Riesgos Laborales',
    url: 'https://www.fondoriesgoslaborales.gov.co/',
  },
  {
    label: 'Imprenta Nacional - Diario Oficial',
    url: 'https://www.imprenta.gov.co/',
  },
];

export function gestorNormativoSearchUrl(query: string): string {
  const params = new URLSearchParams({
    find: 'FindNext',
    query,
  });
  return `https://www.funcionpublica.gov.co/dafpIndexerBGN/norma/index?${params.toString()}`;
}

export function sstLegalNewsUrl(year = currentYear): string {
  const params = new URLSearchParams({
    find: 'FindNext',
    query: 'seguridad y salud en el trabajo',
    filtroAnio: String(year),
    ordenarPor: 'FECHA_EXPEDICION',
  });
  return `https://www.funcionpublica.gov.co/dafpIndexerBGN/norma/index?${params.toString()}`;
}

export function legalNormUrl(item: SstLegalCatalogItem): string {
  return item.officialUrl ?? gestorNormativoSearchUrl(item.norm);
}

export function formatSstLegalDate(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export const SST_LEGAL_CATALOG: SstLegalCatalogItem[] = [
  {
    id: 'decreto-1072-2015',
    norm: 'Decreto 1072 de 2015',
    year: 2015,
    article: 'Libro 2, Parte 2, Título 4, Capítulo 6',
    requirement:
      'Implementar y mantener el SG-SST con política, plan anual, evaluación inicial, auditoría y mejora continua.',
    appliesTo: 'Toda la empresa',
    responsible: 'Gerencia y Responsable SST',
    evidence: 'SG-SST documentado, autoevaluación y plan anual firmado.',
    category: 'marco',
    status: 'vigente',
    base: true,
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=72173',
    sourceLabel: 'Gestor Normativo - Función Pública',
    note: 'Compila el Decreto 1443 de 2014 y ha sido adicionado, entre otros, por el Decreto 728 de 2025.',
    tags: ['SG-SST', 'PHVA', 'plan anual', 'política'],
  },
  {
    id: 'decreto-1072-2015-art-2-2-4-6-1',
    norm: 'Decreto 1072 de 2015',
    year: 2015,
    article: 'Artículo 2.2.4.6.1',
    requirement:
      'Aplicar el SG-SST a todos los empleadores públicos y privados, contratantes, organizaciones de economía solidaria, sector cooperativo y empresas de servicios temporales, con cobertura de trabajadores dependientes, contratistas, cooperados y en misión.',
    appliesTo:
      'Empleadores públicos y privados, contratantes, economía solidaria, sector cooperativo y empresas de servicios temporales.',
    responsible: 'Gerencia, Talento Humano y Responsable SST',
    evidence:
      'Alcance del SG-SST y matriz de cobertura de la población trabajadora.',
    category: 'marco',
    status: 'vigente',
    base: true,
    officialUrl: DECRETO_1072_2015_URL,
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: [
      'campo de aplicación',
      'contratistas',
      'cooperados',
      'trabajadores en misión',
      'servicios temporales',
    ],
  },
  {
    id: 'decreto-1072-2015-art-2-2-4-6-2',
    norm: 'Decreto 1072 de 2015',
    year: 2015,
    article: 'Artículo 2.2.4.6.2',
    requirement:
      'Aplicar las definiciones oficiales del SG-SST para acciones, ciclo PHVA, peligros, riesgos, salud, vigilancia epidemiológica, matriz legal, indicadores y demás conceptos del Capítulo 6.',
    appliesTo: 'Toda la empresa y sus contratistas',
    responsible: 'Responsable SST y alta dirección',
    evidence:
      'Glosario oficial adoptado y divulgado en la documentación del SG-SST.',
    category: 'marco',
    status: 'vigente',
    officialUrl: DECRETO_1072_2015_URL,
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: [
      'definiciones',
      'glosario',
      'acción correctiva',
      'acción preventiva',
      'amenaza',
      'autorreporte',
      'matriz legal',
      'vigilancia epidemiológica',
    ],
  },
  {
    id: 'decreto-1072-2015-art-2-2-4-6-4',
    norm: 'Decreto 1072 de 2015',
    year: 2015,
    article: 'Artículo 2.2.4.6.4',
    requirement:
      'Implementar el SG-SST como proceso lógico y por etapas basado en PHVA, con política, organización, planificación, aplicación, evaluación, auditoría y acciones de mejora; liderado por el empleador o contratante con participación de trabajadores y contratistas.',
    appliesTo: 'Empleadores, contratantes, trabajadores y contratistas',
    responsible: 'Alta dirección, empleador y Responsable SST',
    evidence:
      'Política, responsabilidades, plan anual, ejecución, evaluación, auditoría y plan de mejora.',
    category: 'marco',
    status: 'vigente',
    base: true,
    officialUrl: DECRETO_1072_2015_URL,
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: [
      'SG-SST',
      'PHVA',
      'liderazgo',
      'participación',
      'mejora continua',
      'tamaño de empresa',
    ],
  },
  {
    id: 'decreto-1072-2015-art-2-2-4-6-5-6-6',
    norm: 'Decreto 1072 de 2015',
    year: 2015,
    article: 'Artículos 2.2.4.6.5 y 2.2.4.6.6',
    requirement:
      'Establecer por escrito una política de SST propia de la empresa, fechada y firmada por el representante legal, con alcance a todos los centros de trabajo, trabajadores, contratistas y subcontratistas; comunicada al COPASST o Vigía y revisada mínimo anualmente.',
    appliesTo:
      'Todos los centros de trabajo, trabajadores, contratistas y subcontratistas.',
    responsible: 'Empleador, alta dirección y Responsable SST',
    evidence:
      'Política firmada y fechada, acuse de comunicación al COPASST o Vigía, evidencia de difusión y revisión anual.',
    category: 'marco',
    status: 'vigente',
    officialUrl: DECRETO_1072_2015_URL,
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: [
      'política SST',
      'representante legal',
      'difusión',
      'revisión anual',
      'COPASST',
    ],
  },
  {
    id: 'decreto-1072-2015-art-2-2-4-6-7',
    norm: 'Decreto 1072 de 2015',
    year: 2015,
    article: 'Artículo 2.2.4.6.7',
    requirement:
      'Incluir en la política de SST como mínimo los objetivos de identificar peligros, evaluar y valorar riesgos y establecer controles; proteger la salud mediante la mejora continua del SG-SST; y cumplir la normatividad laboral vigente.',
    appliesTo: 'Toda la empresa',
    responsible: 'Alta dirección y Responsable SST',
    evidence:
      'Política con los tres objetivos mínimos y objetivos documentados en el estándar 2.2.1.',
    category: 'marco',
    status: 'vigente',
    officialUrl: DECRETO_1072_2015_URL,
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: ['objetivos', 'política SST', 'mejora continua', 'cumplimiento legal'],
  },
  {
    id: 'decreto-1072-2015-art-2-2-4-6-8',
    norm: 'Decreto 1072 de 2015',
    year: 2015,
    article: 'Artículo 2.2.4.6.8',
    requirement:
      'Cumplir las obligaciones del empleador: firmar y divulgar la política, asignar y comunicar responsabilidades, exigir rendición de cuentas anual, definir recursos, cumplir la normatividad, gestionar peligros y riesgos, aprobar el plan anual, prevenir y promocionar la salud, garantizar la participación y capacitación y dirigir el SG-SST.',
    appliesTo: 'Empleador o contratante',
    responsible: 'Alta dirección, empleador y Responsable SST',
    evidence:
      'Política, matriz de responsabilidades, rendición de cuentas, presupuesto, plan anual, matriz legal y acciones de mejora.',
    category: 'marco',
    status: 'vigente',
    officialUrl: DECRETO_1072_2015_URL,
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: [
      'obligaciones del empleador',
      'rendición de cuentas',
      'recursos',
      'plan anual',
      'participación',
    ],
  },
  {
    id: 'decreto-1072-2015-art-2-2-4-6-9',
    norm: 'Decreto 1072 de 2015',
    year: 2015,
    article: 'Artículo 2.2.4.6.9',
    requirement:
      'La ARL debe capacitar al COPASST o Vigía en SG-SST y prestar asesoría y asistencia técnica a la empresa y sus trabajadores para la implementación del sistema.',
    appliesTo: 'Administradoras de Riesgos Laborales y empresas afiliadas',
    responsible: 'ARL y Responsable SST',
    evidence:
      'Registro de capacitación al COPASST o Vigía y soportes de asesoría y asistencia técnica de la ARL.',
    category: 'marco',
    status: 'vigente',
    officialUrl: DECRETO_1072_2015_URL,
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: ['ARL', 'capacitación', 'asesoría técnica', 'COPASST'],
  },
  {
    id: 'decreto-1072-2015-art-2-2-4-6-10',
    norm: 'Decreto 1072 de 2015',
    year: 2015,
    article: 'Artículo 2.2.4.6.10',
    requirement:
      'Exigir a los trabajadores cuidado integral de su salud, suministro de información veraz, cumplimiento de normas e instrucciones, reporte de peligros y riesgos, participación en capacitación y contribución a los objetivos del SG-SST.',
    appliesTo: 'Todos los trabajadores',
    responsible: 'Trabajadores, jefes inmediatos y Responsable SST',
    evidence:
      'Política divulgada, inducción, autorreportes y registros de participación.',
    category: 'marco',
    status: 'vigente',
    officialUrl: DECRETO_1072_2015_URL,
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: ['responsabilidades de los trabajadores', 'autorreporte', 'capacitación'],
  },
  {
    id: 'decreto-1072-2015-art-2-2-4-6-11',
    norm: 'Decreto 1072 de 2015',
    year: 2015,
    article: 'Artículo 2.2.4.6.11',
    requirement:
      'Desarrollar un programa documentado de capacitación que proporcione conocimiento para identificar los peligros y controlar los riesgos relacionados con el trabajo, impartido por personal idóneo y extensivo a todos los niveles y poblaciones (dependientes, contratistas, cooperados y trabajadores en misión); revisado mínimo una vez al año con el COPASST o Vigía y la alta dirección. Incluye inducción previa al inicio de labores sobre identificación y control de peligros y riesgos y prevención de AT/EL.',
    appliesTo:
      'Trabajadores dependientes, contratistas, cooperados, trabajadores en misión y demás niveles de la organización.',
    responsible: 'Talento Humano, Responsable SST y alta dirección',
    evidence:
      'Programa anual basado en la identificación de peligros y valoración de riesgos, listas de asistencia, evaluación de aprendizaje, certificados y acta de revisión anual con COPASST o Vigía.',
    category: 'marco',
    status: 'vigente',
    officialUrl: DECRETO_1072_2015_URL,
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: [
      'capacitación',
      'inducción',
      'identificación de peligros',
      'valoración de riesgos',
      'controles',
      'cooperados',
      'trabajadores en misión',
      'revisión anual',
    ],
  },
  {
    id: 'decreto-1072-2015-art-2-2-4-6-12-6-13',
    norm: 'Decreto 1072 de 2015',
    year: 2015,
    article: 'Artículos 2.2.4.6.12 y 2.2.4.6.13',
    requirement:
      'Mantener disponibles y actualizados los documentos del SG-SST y conservar de forma controlada los registros y soportes; los perfiles epidemiológicos, EMO, mediciones ambientales, capacitación y entrega de EPP se conservan mínimo 20 años desde el cese de la relación laboral.',
    appliesTo: 'Toda la empresa',
    responsible: 'Responsable SST, Talento Humano y médico ocupacional',
    evidence:
      'Inventario documental, matriz de retención, archivo electrónico o físico y cadena de custodia.',
    category: 'marco',
    status: 'vigente',
    officialUrl: DECRETO_1072_2015_URL,
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: [
      'documentación',
      'retención documental',
      '20 años',
      'custodia',
      'historias clínicas',
    ],
  },
  {
    id: 'decreto-1072-2015-art-2-2-4-6-14',
    norm: 'Decreto 1072 de 2015',
    year: 2015,
    article: 'Artículo 2.2.4.6.14',
    requirement:
      'Establecer mecanismos eficaces para recibir, documentar y responder comunicaciones internas y externas de SST; dar a conocer el SG-SST a trabajadores y contratistas; y recolectar inquietudes, ideas y aportes.',
    appliesTo: 'Trabajadores, contratistas y partes interesadas',
    responsible: 'Responsable SST, Talento Humano y alta dirección',
    evidence:
      'Canales de comunicación, registro de solicitudes, respuestas y autorreportes.',
    category: 'marco',
    status: 'vigente',
    officialUrl: DECRETO_1072_2015_URL,
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: ['comunicación', 'autorreporte', 'canales', 'participación'],
  },
  {
    id: 'decreto-1072-2015-art-2-2-4-6-15',
    norm: 'Decreto 1072 de 2015',
    year: 2015,
    article: 'Artículo 2.2.4.6.15',
    requirement:
      'Aplicar una metodología sistemática de identificación de peligros y evaluación y valoración de riesgos en todos los procesos, actividades rutinarias y no rutinarias, centros de trabajo y trabajadores; actualizarla anualmente y ante AT mortal, evento catastrófico o cambios; priorizar cancerígenos y comunicar resultados al COPASST.',
    appliesTo:
      'Todos los procesos, centros de trabajo, trabajadores y contratistas.',
    responsible: 'Gerencia, Responsable SST y COPASST',
    evidence:
      'Matriz GTC 45, acta de participación, mediciones ambientales y registro de actualizaciones.',
    category: 'marco',
    status: 'vigente',
    officialUrl: DECRETO_1072_2015_URL,
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: [
      'identificación de peligros',
      'valoración del riesgo',
      'cancerígenos',
      'actualización anual',
      'COPASST',
    ],
  },
  {
    id: 'decreto-1072-2015-art-2-2-4-6-16',
    norm: 'Decreto 1072 de 2015',
    year: 2015,
    article: 'Artículo 2.2.4.6.16',
    requirement:
      'Realizar y documentar la evaluación inicial del SG-SST con los aspectos de normatividad, peligros y riesgos, amenazas, efectividad de controles, capacitación, programas de vigilancia epidemiológica, perfil sociodemográfico y condiciones de salud e indicadores del año anterior; analizar la accidentalidad y enfermedad de los dos últimos años.',
    appliesTo: 'Toda la empresa',
    responsible: 'Responsable SST y alta dirección',
    evidence:
      'Evaluación inicial documentada, línea base de accidentalidad y enfermedad de dos años y plan de acción.',
    category: 'marco',
    status: 'vigente',
    officialUrl: DECRETO_1072_2015_URL,
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: [
      'evaluación inicial',
      'línea base',
      'accidentalidad',
      'enfermedad laboral',
      'planificación',
    ],
  },
  {
    id: 'decreto-1072-2015-art-2-2-4-6-17-6-18',
    norm: 'Decreto 1072 de 2015',
    year: 2015,
    article: 'Artículos 2.2.4.6.17 y 2.2.4.6.18',
    requirement:
      'Planificar el SG-SST con base en la evaluación inicial, definiendo prioridades, objetivos medibles y cuantificables, plan anual firmado con metas, actividades, responsables, cronograma y recursos, e indicadores de seguimiento.',
    appliesTo: 'Toda la empresa',
    responsible: 'Alta dirección, Responsable SST y jefes de área',
    evidence:
      'Plan Anual de Trabajo firmado, objetivos documentados, cronograma y presupuesto.',
    category: 'marco',
    status: 'vigente',
    officialUrl: DECRETO_1072_2015_URL,
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: ['planificación', 'objetivos', 'plan anual', 'recursos'],
  },
  {
    id: 'decreto-1072-2015-art-2-2-4-6-19-6-22',
    norm: 'Decreto 1072 de 2015',
    year: 2015,
    article: 'Artículos 2.2.4.6.19 a 2.2.4.6.22',
    requirement:
      'Definir indicadores de estructura, proceso y resultado con ficha técnica de definición, interpretación, límite, método, fuente, periodicidad y personas que deben conocer el resultado; hacer seguimiento y evaluar el desempeño del SG-SST.',
    appliesTo: 'Toda la empresa',
    responsible: 'Responsable SST y alta dirección',
    evidence:
      'Fichas técnicas de indicadores, reportes periódicos y análisis de resultados.',
    category: 'marco',
    status: 'vigente',
    officialUrl: DECRETO_1072_2015_URL,
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: [
      'indicadores',
      'estructura',
      'proceso',
      'resultado',
      'ficha técnica',
    ],
  },
  {
    id: 'decreto-1072-2015-art-2-2-4-6-23-6-24',
    norm: 'Decreto 1072 de 2015',
    year: 2015,
    article: 'Artículos 2.2.4.6.23 y 2.2.4.6.24',
    requirement:
      'Gestionar los peligros y riesgos con medidas de prevención y control jerarquizadas: eliminación, sustitución, controles de ingeniería, controles administrativos y EPP o elementos de protección colectiva; verificar su eficacia y mantener el EPP sin costo para el trabajador.',
    appliesTo: 'Toda la empresa',
    responsible: 'Gerencia, Responsable SST y jefes de área',
    evidence:
      'Matriz de controles, cronograma, evidencia de implementación y verificación de eficacia.',
    category: 'marco',
    status: 'vigente',
    officialUrl: DECRETO_1072_2015_URL,
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: [
      'jerarquía de controles',
      'eliminación',
      'sustitución',
      'ingeniería',
      'EPP',
    ],
  },
  {
    id: 'decreto-1072-2015-art-2-2-4-6-25',
    norm: 'Decreto 1072 de 2015',
    year: 2015,
    article: 'Artículo 2.2.4.6.25',
    requirement:
      'Implementar y mantener el plan de prevención, preparación y respuesta ante emergencias con amenazas, vulnerabilidad, recursos, procedimientos, capacitación, brigada, simulacros anuales e inspección de equipos de emergencia.',
    appliesTo:
      'Todos los centros y turnos de trabajo, trabajadores, contratistas, subcontratistas, proveedores y visitantes.',
    responsible: 'Responsable SST, brigada de emergencias y alta dirección',
    evidence:
      'Plan de emergencias, análisis de amenazas y vulnerabilidad, actas de simulacro, brigada e inspecciones.',
    category: 'marco',
    status: 'vigente',
    officialUrl: DECRETO_1072_2015_URL,
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: ['emergencias', 'simulacro anual', 'brigada', 'amenazas', 'vulnerabilidad'],
  },
  {
    id: 'decreto-1072-2015-art-2-2-4-6-26-6-28',
    norm: 'Decreto 1072 de 2015',
    year: 2015,
    article: 'Artículos 2.2.4.6.26 a 2.2.4.6.28',
    requirement:
      'Gestionar el cambio, las adquisiciones y la contratación con criterios de SST; evaluar el impacto de cambios internos y externos; verificar afiliación a riesgos laborales y cumplimiento de proveedores, contratistas, cooperados, trabajadores en misión y subcontratistas.',
    appliesTo: 'Proveedores, contratistas, subcontratistas, cooperados y trabajadores en misión',
    responsible: 'Gerencia, Compras, Talento Humano y Responsable SST',
    evidence:
      'Procedimiento de gestión del cambio, evaluación de proveedores, planes de trabajo, afiliaciones y seguimiento.',
    category: 'marco',
    status: 'vigente',
    officialUrl: DECRETO_1072_2015_URL,
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: [
      'gestión del cambio',
      'adquisiciones',
      'contratación',
      'proveedores',
      'trabajadores en misión',
    ],
  },
  {
    id: 'decreto-1072-2015-art-2-2-4-6-29-6-31',
    norm: 'Decreto 1072 de 2015',
    year: 2015,
    article: 'Artículos 2.2.4.6.29 a 2.2.4.6.31',
    requirement:
      'Realizar auditoría anual del SG-SST con participación del COPASST, alcance definido e independencia del auditor; revisar por la alta dirección al menos una vez al año los resultados, indicadores, política, objetivos y necesidades de cambio.',
    appliesTo: 'Toda la empresa',
    responsible: 'Alta dirección, auditor independiente y COPASST',
    evidence:
      'Plan y programa de auditoría, informe de auditoría, acta de revisión por la alta dirección y acciones.',
    category: 'marco',
    status: 'vigente',
    officialUrl: DECRETO_1072_2015_URL,
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: ['auditoría', 'revisión por la alta dirección', 'COPASST', 'independencia'],
  },
  {
    id: 'decreto-1072-2015-art-2-2-4-6-32-6-34',
    norm: 'Decreto 1072 de 2015',
    year: 2015,
    article: 'Artículos 2.2.4.6.32 a 2.2.4.6.34',
    requirement:
      'Investigar incidentes, accidentes y enfermedades laborales con equipo investigador; definir acciones preventivas, correctivas y de mejora documentadas, con responsables y fechas; evaluar su eficacia y dar directrices para la mejora continua.',
    appliesTo: 'Toda la empresa',
    responsible: 'Gerencia, Responsable SST, COPASST y equipo investigador',
    evidence:
      'Informes de investigación, acciones, seguimiento, verificación de eficacia y plan de mejora.',
    category: 'marco',
    status: 'vigente',
    officialUrl: DECRETO_1072_2015_URL,
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: ['investigación AT/EL', 'acción preventiva', 'acción correctiva', 'mejora continua'],
  },
  {
    id: 'decreto-1072-2015-art-2-2-4-6-35',
    norm: 'Decreto 1072 de 2015',
    year: 2015,
    article: 'Artículo 2.2.4.6.35',
    requirement:
      'Exigir que los responsables de la ejecución del SG-SST realicen y aprueben el curso virtual de 50 horas sobre el Sistema de Gestión de la Seguridad y Salud en el Trabajo y conserven el certificado.',
    appliesTo: 'Responsables de la ejecución del SG-SST',
    responsible: 'Talento Humano y Responsable SST',
    evidence: 'Certificado de aprobación del curso de 50 horas.',
    category: 'marco',
    status: 'vigente',
    officialUrl: DECRETO_1072_2015_URL,
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: ['curso de 50 horas', 'responsable SST', 'certificación'],
  },
  {
    id: 'decreto-1072-2015-art-2-2-4-6-36-6-42',
    norm: 'Decreto 1072 de 2015',
    year: 2015,
    article: 'Artículos 2.2.4.6.36 a 2.2.4.6.42',
    requirement:
      'Tener en cuenta las sanciones por incumplimiento, las fases de transición del SG-SST, la articulación con el Plan Nacional de Seguridad y Salud en el Trabajo y los requisitos para servicios privados de SST.',
    appliesTo:
      'Empleadores y entidades que prestan servicios privados de Seguridad y Salud en el Trabajo.',
    responsible: 'Gerencia y Responsable SST',
    evidence:
      'Referencia normativa en la matriz legal y verificación de licencias o registros cuando se contraten servicios privados de SST.',
    category: 'marco',
    status: 'vigente',
    officialUrl: DECRETO_1072_2015_URL,
    sourceLabel: 'Gestor Normativo - Función Pública',
    note: 'Las fases de transición y sanciones son referencia histórica y de cumplimiento; no generan un formulario operativo.',
    tags: ['sanciones', 'transición', 'servicios privados de SST'],
  },
  {
    id: 'resolucion-0312-2019',
    norm: 'Resolución 0312 de 2019',
    year: 2019,
    article: 'Artículos 1 a 30',
    requirement:
      'Aplicar los estándares mínimos según tamaño y riesgo, autoevaluar y definir el plan de mejora.',
    appliesTo: 'Empleadores y contratantes',
    responsible: 'Responsable SST',
    evidence: 'Autoevaluación 0312, plan de mejora e indicadores.',
    category: 'marco',
    status: 'vigente',
    base: true,
    officialUrl:
      'https://www.alcaldiabogota.gov.co/sisjur/normas/Norma1.jsp?i=82666',
    sourceLabel: 'Régimen Legal de Bogotá',
    note: 'Reemplazó la Resolución 1111 de 2017. Verifica circulares y modificaciones en la fuente oficial.',
    tags: ['estándares mínimos', 'autoevaluación', '0312'],
  },
  {
    id: 'ley-1562-2012',
    norm: 'Ley 1562 de 2012',
    year: 2012,
    article: 'Artículos 1 a 13',
    requirement:
      'Afiliar al Sistema General de Riesgos Laborales (SGRL), reportar AT/EL y cumplir las obligaciones de prevención y de las ARL.',
    appliesTo: 'Todos los trabajadores',
    responsible: 'Talento Humano y SST',
    evidence: 'Afiliaciones, FURAT/FUREL y reportes a la ARL.',
    category: 'marco',
    status: 'vigente',
    base: true,
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=48365',
    sourceLabel: 'Gestor Normativo - Función Pública',
    note: 'Modifica el Decreto 1295 de 1994 y define el SGRL: afiliación, reporte de AT/EL y obligaciones de las ARL.',
    tags: ['SGRL', 'riesgos laborales', 'ARL', 'AT/EL'],
  },
  {
    id: 'decreto-1295-1994',
    norm: 'Decreto 1295 de 1994',
    year: 1994,
    article: 'Títulos I a IV',
    requirement:
      'Organizar y administrar el Sistema General de Riesgos Laborales y fijar obligaciones de empleadores y ARL.',
    appliesTo: 'Empleadores y ARL',
    responsible: 'Gerencia y Talento Humano',
    evidence: 'Afiliación, cotización y plan de prevención.',
    category: 'marco',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=2629',
    sourceLabel: 'Gestor Normativo - Función Pública',
    note: 'Norma marco del SGRL; verifica sus modificaciones y normas que la sustituyan.',
    tags: ['SGRL', 'riesgos laborales'],
  },
  {
    id: 'decreto-768-2022',
    norm: 'Decreto 768 de 2022',
    year: 2022,
    article: 'Anexo I - Clasificación de actividades económicas',
    requirement:
      'Clasificar la actividad económica principal y el nivel de riesgo (I a V) de la empresa para la afiliación a la ARL, usando la CIIU Rev. 4 A.C.',
    appliesTo: 'Empleadores y afiliados al Sistema General de Riesgos Laborales',
    responsible: 'Talento Humano y gerencia',
    evidence:
      'Actividad económica principal registrada, clase o nivel de riesgo y afiliación a la ARL.',
    category: 'marco',
    status: 'vigente',
    officialUrl: gestorNormativoSearchUrl('Decreto 768 de 2022'),
    sourceLabel: 'Gestor Normativo - búsqueda oficial',
    note: 'Sustituye la tabla de clasificación de actividades del Decreto 1607 de 2002. En la app se configura en Actividad económica y define el plan de estándares aplicable.',
    tags: ['clase de riesgo', 'actividad económica', 'ARL', 'CIIU'],
  },
  {
    id: 'resolucion-2013-1986',
    norm: 'Resolución 2013 de 1986',
    year: 1986,
    article: 'Artículos 1 a 19',
    requirement:
      'Conformar y mantener el COPASST, elegir presidente y secretario y cumplir sus funciones.',
    appliesTo: 'Empresas con 10 o más trabajadores',
    responsible: 'Gerencia y COPASST',
    evidence: 'Acta de conformación, actas mensuales y plan de trabajo.',
    category: 'comites',
    status: 'vigente',
    base: true,
    officialUrl:
      'https://www.alcaldiabogota.gov.co/sisjur/normas/Norma1.jsp?i=5411',
    sourceLabel: 'Régimen Legal de Bogotá',
    tags: ['COPASST', 'comité paritario'],
  },
  {
    id: 'resolucion-3461-2025',
    norm: 'Resolución 3461 de 2025',
    year: 2025,
    article: 'Artículos 1 a 16',
    requirement:
      'Conformar y mantener el Comité de Convivencia Laboral; definir reglamento, presidente, secretario, funciones y tiempos de atención.',
    appliesTo: 'Empleadores públicos y privados',
    responsible: 'Talento Humano, SST y CCL',
    evidence:
      'Acta de conformación, reglamento, actas e informes trimestrales y anuales.',
    category: 'comites',
    status: 'vigente',
    base: true,
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=262916',
    sourceLabel: 'Gestor Normativo - Función Pública',
    note: 'Deroga las Resoluciones 652 y 1356 de 2012. El CCL no es competente en acoso sexual (Ley 2365 de 2024).',
    tags: ['Comité de Convivencia', 'CCL', 'acoso laboral'],
  },
  {
    id: 'ley-1010-2006',
    norm: 'Ley 1010 de 2006',
    year: 2006,
    article: 'Artículos 1 a 19',
    requirement:
      'Prevenir, corregir y sancionar el acoso laboral; establecer el procedimiento interno confidencial.',
    appliesTo: 'Todos los empleadores',
    responsible: 'Talento Humano y CCL',
    evidence: 'Política, manual de convivencia, quejas y actas.',
    category: 'comites',
    status: 'vigente_modificada',
    base: true,
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=18843',
    sourceLabel: 'Gestor Normativo - Función Pública',
    note: 'Modificada por la Ley 2209 de 2022 (caducidad de 3 años).',
    tags: ['acoso laboral', 'convivencia'],
  },
  {
    id: 'ley-2466-2025',
    norm: 'Ley 2466 de 2025',
    year: 2025,
    article: 'Capítulo III',
    requirement:
      'Prevenir y atender la violencia, el acoso y la discriminación en el mundo del trabajo.',
    appliesTo: 'Todos los empleadores',
    responsible: 'Gerencia, Talento Humano y SST',
    evidence: 'Política, protocolo, rutas de atención y capacitación.',
    category: 'comites',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=260676',
    sourceLabel: 'Gestor Normativo - Función Pública',
    note: 'Reforma laboral de 2025; revisa su reglamentación (Decreto 1040 de 2026).',
    tags: ['reforma laboral', 'violencia', 'acoso', 'discriminación'],
  },
  {
    id: 'ley-2365-2024',
    norm: 'Ley 2365 de 2024',
    year: 2024,
    article: 'Medidas de prevención y atención',
    requirement:
      'Prevenir, proteger y atender el acoso sexual en el ámbito laboral y en instituciones de educación superior.',
    appliesTo: 'Todos los empleadores',
    responsible: 'Alta dirección y Talento Humano',
    evidence:
      'Protocolo, canal de denuncia, medidas de protección y seguimiento.',
    category: 'comites',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=244636',
    sourceLabel: 'Gestor Normativo - Función Pública',
    note: 'El Comité de Convivencia no es competente en acoso sexual; la ruta la lidera la alta dirección o Talento Humano. Reglamentada por el Decreto 405 de 2025 (multa por despido de la víctima denunciante) y por el Decreto 1040 de 2026.',
    tags: ['acoso sexual', 'violencia de género'],
  },
  {
    id: 'decreto-1040-2026',
    norm: 'Decreto 1040 de 2026',
    year: 2026,
    article: 'Reglamentación de acoso, violencia y discriminación',
    requirement:
      'Implementar medidas de protección del trabajo digno frente a acoso, violencia, violencia basada en género y discriminación.',
    appliesTo: 'Todos los empleadores',
    responsible: 'Gerencia, Talento Humano y SST',
    evidence:
      'Protocolo, ruta de atención, medidas de protección y reporte.',
    category: 'comites',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=280239',
    sourceLabel: 'Gestor Normativo - Función Pública',
    note: 'Reglamenta la Ley 2466 de 2025 y la Ley 2365 de 2024.',
    tags: ['acoso', 'violencia', 'discriminación', 'trabajo digno'],
  },
  {
    id: 'gtc-45-2012',
    norm: 'GTC 45 de 2012',
    year: 2012,
    article: 'Guía técnica',
    requirement:
      'Identificar peligros y valorar riesgos por proceso con la metodología GTC 45.',
    appliesTo: 'Todos los procesos',
    responsible: 'SST y COPASST',
    evidence: 'Matriz GTC 45, participación y controles.',
    category: 'riesgos',
    status: 'guia',
    base: true,
    officialUrl: 'https://www.icontec.org/',
    sourceLabel: 'ICONTEC - Guía técnica colombiana',
    note: 'No es una norma legal, pero es el referente técnico más usado para la matriz de riesgos. Verifica la versión vigente en ICONTEC.',
    tags: ['GTC 45', 'peligros', 'riesgos'],
  },
  {
    id: 'resolucion-2400-1979',
    norm: 'Resolución 2400 de 1979',
    year: 1979,
    article: 'Títulos I a XIII',
    requirement:
      'Aplicar el estatuto de seguridad industrial: edificaciones, instalaciones, máquinas, riesgos físicos, químicos y eléctricos.',
    appliesTo: 'Todos los centros de trabajo',
    responsible: 'SST y Mantenimiento',
    evidence: 'Inspecciones, mantenimiento y condiciones seguras.',
    category: 'riesgos',
    status: 'vigente_modificada',
    base: true,
    officialUrl:
      'https://www.minvivienda.gov.co/sites/default/files/normativa/2400%20-%201979.pdf',
    sourceLabel: 'Ministerio de Vivienda - PDF oficial',
    note: 'Norma técnica antigua; aplica en lo no regulado por normas posteriores. Verifica su vigencia puntual.',
    tags: ['seguridad industrial', 'instalaciones'],
  },
  {
    id: 'resolucion-4272-2021',
    norm: 'Resolución 4272 de 2021',
    year: 2021,
    article: 'Artículos 1 a 68',
    requirement:
      'Implementar el programa de prevención y protección contra caídas para trabajo en alturas; capacitación, permisos y rescate.',
    appliesTo: 'Trabajos en alturas',
    responsible: 'SST y coordinador de trabajo en alturas',
    evidence: 'Programa, permisos, certificados y plan de rescate.',
    category: 'riesgos',
    status: 'vigente',
    base: true,
    officialUrl:
      'https://www.alcaldiabogota.gov.co/sisjur/normas/Norma1.jsp?i=120880',
    sourceLabel: 'Régimen Legal de Bogotá',
    note: 'Deroga las Resoluciones 1409 de 2012, 1903 de 2013, 3368 de 2014, 1178 de 2017 y 1248 de 2020.',
    tags: ['trabajo en alturas', 'caídas'],
  },
  {
    id: 'resolucion-0491-2020',
    norm: 'Resolución 0491 de 2020',
    year: 2020,
    article: 'Artículos 1 a 27',
    requirement:
      'Implementar el programa de gestión para trabajo en espacios confinados; identificar, monitorear atmósferas, permisos y rescate.',
    appliesTo: 'Trabajos en espacios confinados',
    responsible: 'SST y supervisor de espacios confinados',
    evidence: 'Programa, inventario, permisos, monitoreo y plan de rescate.',
    category: 'riesgos',
    status: 'vigente_modificada',
    base: true,
    officialUrl:
      'https://www.alcaldiabogota.gov.co/sisjur/normas/Norma1.jsp?i=90906',
    sourceLabel: 'Régimen Legal de Bogotá',
    note: 'Modificada por la Resolución 2605 de 2020.',
    tags: ['espacios confinados', 'atmósferas'],
  },
  {
    id: 'resolucion-2764-2022',
    norm: 'Resolución 2764 de 2022',
    year: 2022,
    article: 'Artículos 1 a 10',
    requirement:
      'Aplicar la batería de riesgo psicosocial, la guía técnica y los protocolos de intervención; definir periodicidad y vigilancia epidemiológica.',
    appliesTo: 'Todos los empleadores',
    responsible: 'SST y Talento Humano',
    evidence:
      'Evaluación, informes consolidados, plan de intervención y vigilancia.',
    category: 'riesgos',
    status: 'vigente',
    base: true,
    officialUrl:
      'https://www.alcaldiabogota.gov.co/sisjur/normas/Norma1.jsp?i=127124',
    sourceLabel: 'Régimen Legal de Bogotá',
    note: 'Deroga la Resolución 2404 de 2019.',
    tags: ['riesgo psicosocial', 'batería', 'salud mental'],
  },
  {
    id: 'resolucion-2646-2008',
    norm: 'Resolución 2646 de 2008',
    year: 2008,
    article: 'Artículos 1 a 22',
    requirement:
      'Identificar, evaluar, prevenir e intervenir los factores psicosociales y determinar el origen de patologías por estrés.',
    appliesTo: 'Todos los empleadores',
    responsible: 'SST y Talento Humano',
    evidence:
      'Evaluación, programa de vigilancia epidemiológica e informes.',
    category: 'riesgos',
    status: 'vigente',
    officialUrl:
      'https://www.alcaldiabogota.gov.co/sisjur/normas/Norma1.jsp?i=31607',
    sourceLabel: 'Régimen Legal de Bogotá',
    note: 'Sus instrumentos de evaluación fueron actualizados por la Resolución 2764 de 2022.',
    tags: ['riesgo psicosocial', 'estrés'],
  },
  {
    id: 'decreto-1477-2014',
    norm: 'Decreto 1477 de 2014',
    year: 2014,
    article: 'Artículos 1 a 6',
    requirement:
      'Reportar y calificar las enfermedades laborales conforme a la tabla de enfermedades laborales.',
    appliesTo: 'Todos los trabajadores',
    responsible: 'SST y ARL',
    evidence: 'FUREL, conceptos de calificación y soportes.',
    category: 'riesgos',
    status: 'vigente_modificada',
    base: true,
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=58849',
    sourceLabel: 'Gestor Normativo - Función Pública',
    note: 'Modificado por el Decreto 676 de 2020.',
    tags: ['enfermedad laboral', 'tabla'],
  },
  {
    id: 'resolucion-1401-2007',
    norm: 'Resolución 1401 de 2007',
    year: 2007,
    article: 'Artículos 1 a 16',
    requirement:
      'Investigar incidentes y accidentes de trabajo dentro de los 15 días siguientes, con equipo investigador y plan de acción.',
    appliesTo: 'Todos los empleadores',
    responsible: 'SST y COPASST',
    evidence: 'Informes de investigación, acciones y seguimiento.',
    category: 'riesgos',
    status: 'vigente',
    base: true,
    officialUrl:
      'https://www.alcaldiabogota.gov.co/sisjur/normas/Norma1.jsp?i=53497',
    sourceLabel: 'Régimen Legal de Bogotá',
    tags: ['investigación', 'AT/EL', 'incidentes'],
  },
  {
    id: 'resolucion-156-2005',
    norm: 'Resolución 156 de 2005',
    year: 2005,
    article: 'Artículos 1 a 10',
    requirement:
      'Usar los formatos FURAT y FUREL para reportar accidentes y enfermedades laborales.',
    appliesTo: 'Todos los empleadores',
    responsible: 'Talento Humano y SST',
    evidence: 'FURAT/FUREL y reportes a la ARL.',
    category: 'riesgos',
    status: 'vigente',
    officialUrl:
      'https://www.alcaldiabogota.gov.co/sisjur/normas/Norma1.jsp?i=15861',
    sourceLabel: 'Régimen Legal de Bogotá',
    tags: ['FURAT', 'FUREL', 'reporte'],
  },
  {
    id: 'decreto-472-2015',
    norm: 'Decreto 472 de 2015',
    year: 2015,
    article: 'Artículos 1 a 10',
    requirement:
      'Reportar accidentes graves y mortales a la Dirección Territorial del Ministerio del Trabajo dentro de los 2 días hábiles.',
    appliesTo: 'Todos los empleadores',
    responsible: 'Gerencia y SST',
    evidence: 'Reporte, radicado y comunicación a la ARL.',
    category: 'riesgos',
    status: 'vigente',
    base: true,
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=61117',
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: ['accidente grave', 'accidente mortal', 'reporte'],
  },
  {
    id: 'resolucion-1843-2025',
    norm: 'Resolución 1843 de 2025',
    year: 2025,
    article: 'Artículos 1 a 30 - Evaluaciones médicas ocupacionales',
    requirement:
      'Realizar las evaluaciones médicas ocupacionales según los tipos y contenidos vigentes, garantizar la confidencialidad, custodiar la historia clínica ocupacional por 20 años y abstenerse de practicar pruebas de embarazo, VIH, alcoholemia o sustancias psicoactivas no autorizadas.',
    appliesTo:
      'Empleadores, trabajadores y prestadores de servicios de salud ocupacional',
    responsible: 'Médico laboral o especialista en SST, Talento Humano y SST',
    evidence:
      'Certificados y conceptos de aptitud, historia clínica ocupacional, recomendaciones y soporte de custodia.',
    category: 'salud',
    status: 'vigente',
    base: true,
    officialUrl: gestorNormativoSearchUrl('Resolución 1843 de 2025'),
    sourceLabel: 'Gestor Normativo - búsqueda oficial',
    note: 'Publicada el 6/05/2025 y exigible desde el 7/11/2025. Deroga las Resoluciones 2346 de 2007, 1918 de 2009, 1075 de 1992 y 4050 de 1994.',
    tags: ['EMO', 'historia clínica', 'medicina laboral', 'custodia', 'confidencialidad'],
  },
  {
    id: 'resolucion-2115-2007',
    norm: 'Resolución 2115 de 2007',
    year: 2007,
    article: 'Artículos 1 a 20',
    requirement:
      'Garantizar la calidad del agua para consumo humano y realizar los análisis correspondientes.',
    appliesTo: 'Sedes con suministro de agua',
    responsible: 'SST y Servicios Generales',
    evidence: 'Análisis de agua y mantenimiento de tanques.',
    category: 'salud',
    status: 'vigente',
    officialUrl:
      'https://www.minvivienda.gov.co/normativa/resolucion-2115-2007',
    sourceLabel: 'Ministerio de Vivienda - Normativa',
    tags: ['agua potable', 'saneamiento'],
  },
  {
    id: 'ley-9-1979',
    norm: 'Ley 9 de 1979',
    year: 1979,
    article: 'Títulos I a XIII',
    requirement:
      'Cumplir las condiciones sanitarias y de saneamiento en los lugares de trabajo.',
    appliesTo: 'Todos los establecimientos',
    responsible: 'SST y Servicios Generales',
    evidence: 'Inspecciones, saneamiento y control de plagas.',
    category: 'salud',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=1177',
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: ['saneamiento', 'higiene'],
  },
  {
    id: 'ley-1581-2012',
    norm: 'Ley 1581 de 2012',
    year: 2012,
    article: 'Artículos 1 a 26',
    requirement:
      'Proteger los datos personales y garantizar la confidencialidad de la información de salud.',
    appliesTo: 'Todos los empleadores',
    responsible: 'Talento Humano y SST',
    evidence:
      'Política de tratamiento, autorizaciones y controles de acceso.',
    category: 'salud',
    status: 'vigente',
    base: true,
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981',
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: ['datos personales', 'confidencialidad'],
  },
  {
    id: 'decreto-728-2025',
    norm: 'Decreto 728 de 2025',
    year: 2025,
    article: 'Capítulo 13, Título 4, Parte 2, Libro 2',
    requirement:
      'Ejecutar acciones de promoción de la salud mental, prevención de trastornos mentales y consumo de SPA en el trabajo.',
    appliesTo: 'Todos los empleadores',
    responsible: 'SST y Talento Humano',
    evidence:
      'Plan de intervención, acciones, seguimiento anual y soportes.',
    category: 'salud',
    status: 'vigente',
    base: true,
    officialUrl:
      'https://www.alcaldiabogota.gov.co/sisjur/normas/Norma1.jsp?i=183733',
    sourceLabel: 'Régimen Legal de Bogotá',
    note: 'Adiciona el Capítulo 13 al Decreto 1072 de 2015.',
    tags: ['salud mental', 'SPA', 'prevención'],
  },
  {
    id: 'ley-1616-2013',
    norm: 'Ley 1616 de 2013',
    year: 2013,
    article: 'Artículos 1 a 40',
    requirement:
      'Promover la salud mental y prevenir los trastornos mentales en el ámbito laboral.',
    appliesTo: 'Todos los empleadores',
    responsible: 'SST y Talento Humano',
    evidence: 'Programas, acciones y articulación con la ARL/EPS.',
    category: 'salud',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=51292',
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: ['salud mental', 'prevención'],
  },
  {
    id: 'ley-1566-2012',
    norm: 'Ley 1566 de 2012',
    year: 2012,
    article: 'Artículos 1 a 10',
    requirement:
      'Garantizar la atención integral a personas que consumen sustancias psicoactivas y prevenir el consumo en el trabajo.',
    appliesTo: 'Todos los empleadores',
    responsible: 'SST y Talento Humano',
    evidence:
      'Programa de prevención, rutas de atención y confidencialidad.',
    category: 'salud',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=48678',
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: ['sustancias psicoactivas', 'prevención'],
  },
  {
    id: 'ley-1523-2012',
    norm: 'Ley 1523 de 2012',
    year: 2012,
    article: 'Artículos 1 a 100',
    requirement:
      'Incorporar la gestión del riesgo de desastres en la planificación y los planes de emergencia.',
    appliesTo: 'Todos los empleadores',
    responsible: 'Gerencia y SST',
    evidence:
      'Plan de emergencias, simulacros y articulación con el sistema municipal.',
    category: 'emergencias',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=47141',
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: ['gestión del riesgo', 'desastres'],
  },
  {
    id: 'ley-1505-2012',
    norm: 'Ley 1505 de 2012',
    year: 2012,
    article: 'Artículos 1 a 30',
    requirement:
      'Crear el Subsistema de Voluntarios para la Gestión del Riesgo de Desastres y promover la participación de voluntarios.',
    appliesTo: 'Empresas y entidades que articulen brigadas o voluntariado',
    responsible: 'Gerencia y SST',
    evidence: 'Convenios, registro de voluntarios y capacitación.',
    category: 'emergencias',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=45398',
    sourceLabel: 'Gestor Normativo - Función Pública',
    note: 'Norma conexa de gestión del riesgo; complementa la Ley 1523 de 2012.',
    tags: ['voluntariado', 'gestión del riesgo', 'emergencias'],
  },
  {
    id: 'decreto-2157-2017',
    norm: 'Decreto 2157 de 2017',
    year: 2017,
    article: 'Artículos 1 a 10',
    requirement:
      'Elaborar el plan de gestión del riesgo de desastres y el plan de emergencias de la empresa.',
    appliesTo: 'Entidades públicas y empresas',
    responsible: 'SST y Gerencia',
    evidence: 'Plan de emergencias, brigada, simulacros y evaluación.',
    category: 'emergencias',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=199583',
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: ['plan de emergencias', 'riesgo de desastres'],
  },
  {
    id: 'decreto-1076-2015',
    norm: 'Decreto 1076 de 2015',
    year: 2015,
    article: 'Libro 2, Parte 2, Título 1',
    requirement:
      'Gestionar los residuos peligrosos y cumplir las obligaciones ambientales relacionadas con la SST.',
    appliesTo: 'Empresas que generan residuos peligrosos',
    responsible: 'SST y Ambiente',
    evidence: 'Plan de manejo, gestores autorizados y manifiestos.',
    category: 'ambiente',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=78153',
    sourceLabel: 'Gestor Normativo - Función Pública',
    note: 'Compila el Decreto 4741 de 2005.',
    tags: ['residuos peligrosos', 'ambiente'],
  },
  {
    id: 'ley-594-2000',
    norm: 'Ley 594 de 2000',
    year: 2000,
    article: 'Artículos 1 a 30',
    requirement:
      'Organizar, conservar y custodiar los archivos de SST y las historias clínicas ocupacionales.',
    appliesTo: 'Todos los empleadores',
    responsible: 'Talento Humano y SST',
    evidence: 'Tablas de retención, inventario y archivo seguro.',
    category: 'ambiente',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=4275',
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: ['archivo', 'retención documental'],
  },
  {
    id: 'decreto-2090-2003',
    norm: 'Decreto 2090 de 2003',
    year: 2003,
    article: 'Artículos 1 a 10',
    requirement:
      'Identificar las actividades de alto riesgo y aplicar la cotización especial y la pensión especial de vejez.',
    appliesTo: 'Actividades de alto riesgo',
    responsible: 'Gerencia y Talento Humano',
    evidence: 'Afiliación, cotización y soportes de la actividad.',
    category: 'conexas',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=9193',
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: ['alto riesgo', 'pensión especial'],
  },
  {
    id: 'ley-2121-2021',
    norm: 'Ley 2121 de 2021',
    year: 2021,
    article: 'Artículos 1 a 20',
    requirement:
      'Regular el trabajo remoto y garantizar condiciones de SST, desconexión y prevención de riesgos.',
    appliesTo: 'Trabajadores remotos',
    responsible: 'Talento Humano y SST',
    evidence:
      'Acuerdo, condiciones del puesto, capacitación y seguimiento.',
    category: 'conexas',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=167966',
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: ['trabajo remoto', 'teletrabajo'],
  },
  {
    id: 'ley-2191-2022',
    norm: 'Ley 2191 de 2022',
    year: 2022,
    article: 'Artículos 1 a 10',
    requirement:
      'Garantizar el derecho a la desconexión laboral y prevenir los riesgos psicosociales asociados.',
    appliesTo: 'Todos los empleadores',
    responsible: 'Talento Humano y SST',
    evidence: 'Política de desconexión, horarios y comunicación.',
    category: 'conexas',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=177586',
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: ['desconexión laboral', 'riesgo psicosocial'],
  },
  {
    id: 'ley-100-1993',
    norm: 'Ley 100 de 1993',
    year: 1993,
    article: 'Libro I a IV',
    requirement:
      'Garantizar la afiliación al Sistema de Seguridad Social Integral en salud, pensión y riesgos laborales.',
    appliesTo: 'Todos los trabajadores',
    responsible: 'Talento Humano',
    evidence: 'Afiliaciones, cotizaciones y novedades.',
    category: 'marco',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=5248',
    sourceLabel: 'Gestor Normativo - Función Pública',
    note: 'Marco general; el SGRL se desarrolla en el Decreto 1295 de 1994 y la Ley 1562 de 2012.',
    tags: ['seguridad social', 'SGRL'],
  },
  {
    id: 'ley-776-2002',
    norm: 'Ley 776 de 2002',
    year: 2002,
    article: 'Artículos 1 a 12',
    requirement:
      'Reconocer las prestaciones económicas y asistenciales por accidentes y enfermedades laborales.',
    appliesTo: 'Trabajadores afiliados al SGRL',
    responsible: 'ARL y Talento Humano',
    evidence: 'Reportes, dictámenes y pagos.',
    category: 'marco',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=16752',
    sourceLabel: 'Gestor Normativo - Función Pública',
    note: 'Modifica el régimen de riesgos laborales del Decreto 1295 de 1994.',
    tags: ['prestaciones', 'AT/EL'],
  },
  {
    id: 'ley-378-1997',
    norm: 'Ley 378 de 1997',
    year: 1997,
    article: 'Convenio 161 de la OIT',
    requirement:
      'Implementar servicios de salud en el trabajo con funciones preventivas y de vigilancia de la salud.',
    appliesTo: 'Todos los empleadores',
    responsible: 'SST y médico ocupacional',
    evidence: 'Programa de salud en el trabajo y registros.',
    category: 'marco',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=37896',
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: ['servicios de salud', 'OIT'],
  },
  {
    id: 'decreto-1772-1994',
    norm: 'Decreto 1772 de 1994',
    year: 1994,
    article: 'Artículos 1 a 20',
    requirement:
      'Afiliar y cotizar al Sistema General de Riesgos Profesionales y reportar las novedades.',
    appliesTo: 'Empleadores y trabajadores',
    responsible: 'Talento Humano',
    evidence: 'Planilla PILA, afiliaciones y novedades.',
    category: 'marco',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=8803',
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: ['afiliación', 'cotización'],
  },
  {
    id: 'ley-361-1997',
    norm: 'Ley 361 de 1997',
    year: 1997,
    article: 'Artículos 1 a 30',
    requirement:
      'Garantizar la inclusión laboral, los ajustes razonables y la no discriminación de personas con discapacidad.',
    appliesTo: 'Trabajadores con discapacidad',
    responsible: 'Talento Humano y SST',
    evidence: 'Política de inclusión, ajustes y EMO.',
    category: 'conexas',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=343',
    sourceLabel: 'Gestor Normativo - Función Pública',
    note: 'Complementada por la Ley 1618 de 2013.',
    tags: ['discapacidad', 'inclusión'],
  },
  {
    id: 'ley-1618-2013',
    norm: 'Ley 1618 de 2013',
    year: 2013,
    article: 'Artículos 1 a 30',
    requirement:
      'Asegurar los derechos de las personas con discapacidad, la accesibilidad y los ajustes razonables.',
    appliesTo: 'Trabajadores con discapacidad',
    responsible: 'Talento Humano y SST',
    evidence: 'Plan de inclusión, accesibilidad y seguimiento.',
    category: 'conexas',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=52081',
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: ['discapacidad', 'accesibilidad'],
  },
  {
    id: 'ley-1751-2015',
    norm: 'Ley 1751 de 2015',
    year: 2015,
    article: 'Artículos 1 a 25',
    requirement:
      'Garantizar el derecho fundamental a la salud y la articulación con EPS y ARL.',
    appliesTo: 'Todos los trabajadores',
    responsible: 'Talento Humano',
    evidence: 'Afiliación, rutas de atención y seguimiento.',
    category: 'conexas',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=60733',
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: ['salud', 'derecho fundamental'],
  },
  {
    id: 'ley-1090-2006',
    norm: 'Ley 1090 de 2006',
    year: 2006,
    article: 'Artículos 1 a 30',
    requirement:
      'Garantizar la confidencialidad y custodia de la información psicológica y de salud mental.',
    appliesTo: 'Evaluaciones psicosociales y atención en salud mental',
    responsible: 'SST y psicólogo',
    evidence: 'Consentimientos, custodia y reserva.',
    category: 'salud',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=66205',
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: ['psicología', 'confidencialidad', 'salud mental'],
  },
  {
    id: 'ley-1221-2008',
    norm: 'Ley 1221 de 2008',
    year: 2008,
    article: 'Artículos 1 a 20',
    requirement:
      'Regular el teletrabajo y garantizar condiciones de SST, equipos y desconexión.',
    appliesTo: 'Teletrabajadores',
    responsible: 'Talento Humano y SST',
    evidence: 'Acuerdo de teletrabajo, condiciones y capacitación.',
    category: 'conexas',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=31431',
    sourceLabel: 'Gestor Normativo - Función Pública',
    note: 'Complementada por la Ley 2121 de 2021 (trabajo remoto).',
    tags: ['teletrabajo', 'trabajo remoto'],
  },
  {
    id: 'ley-1503-2011',
    norm: 'Ley 1503 de 2011',
    year: 2011,
    article: 'Artículos 1 a 10',
    requirement:
      'Promover hábitos y conductas seguras en la vía y planes de movilidad segura.',
    appliesTo: 'Todos los trabajadores',
    responsible: 'Talento Humano y SST',
    evidence: 'Campañas, plan de movilidad y seguimiento.',
    category: 'conexas',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=45453',
    sourceLabel: 'Gestor Normativo - Función Pública',
    note: 'Norma de movilidad segura; se relaciona con accidentes in itinere.',
    tags: ['movilidad', 'seguridad vial'],
  },
  {
    id: 'ley-1811-2016',
    norm: 'Ley 1811 de 2016',
    year: 2016,
    article: 'Artículos 1 a 20',
    requirement:
      'Incentivar el uso de la bicicleta y promover la movilidad segura y sostenible.',
    appliesTo: 'Empresas y entidades territoriales',
    responsible: 'Talento Humano / SST',
    evidence: 'Biciparqueaderos, campañas y plan de movilidad.',
    category: 'conexas',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=259596',
    sourceLabel: 'Gestor Normativo - Función Pública',
    note: 'Norma de movilidad y bienestar; no es una norma SST específica.',
    tags: ['bicicleta', 'movilidad', 'bienestar'],
  },
  {
    id: 'ley-1823-2017',
    norm: 'Ley 1823 de 2017',
    year: 2017,
    article: 'Artículos 1 a 7',
    requirement:
      'Adecuar un espacio digno para la extracción y conservación de la leche materna en el entorno laboral.',
    appliesTo:
      'Entidades públicas y empresas privadas obligadas por la Ley 1823 de 2017 (capital o número de empleados)',
    responsible: 'Talento Humano y SST',
    evidence: 'Sala amiga dotada, protocolo, higiene y registros.',
    category: 'salud',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=79037',
    sourceLabel: 'Gestor Normativo - Función Pública',
    note: 'Reglamentada por la Resolución 2423 de 2018. No exime la hora de lactancia del artículo 238 del CST. Verifica la Resolución 610 de 2026, reportada como actualización, antes de reemplazar la referencia.',
    tags: ['lactancia', 'maternidad', 'salas amigas'],
  },
  {
    id: 'resolucion-2423-2018',
    norm: 'Resolución 2423 de 2018',
    year: 2018,
    article: 'Parámetros técnicos y operativos',
    requirement:
      'Cumplir las especificaciones de higiene, dotación y operación de las Salas Amigas de la Familia Lactante.',
    appliesTo: 'Entidades y empresas obligadas por la Ley 1823 de 2017',
    responsible: 'Talento Humano y SST',
    evidence: 'Sala dotada, protocolo de uso y registros.',
    category: 'salud',
    status: 'vigente',
    officialUrl:
      'https://www.minsalud.gov.co/sites/rid/Lists/BibliotecaDigital/RIDE/DE/DIJ/resolucion-2423-de-2018.pdf',
    sourceLabel: 'Ministerio de Salud y Protección Social - PDF oficial',
    note: 'Reglamenta la Ley 1823 de 2017. Se reporta una Resolución 610 de 2026 que la actualizaría; verifica su texto oficial antes de reemplazarla.',
    tags: ['lactancia', 'salas amigas', 'maternidad'],
  },
  {
    id: 'ley-2054-2020',
    norm: 'Ley 2054 de 2020',
    year: 2020,
    article: 'Artículos 1 a 10',
    requirement:
      'Promover el bienestar animal y la tenencia responsable; si se permiten mascotas, regular higiene, acceso y convivencia.',
    appliesTo: 'Empresas que permitan animales de compañía',
    responsible: 'Talento Humano y SST',
    evidence: 'Política de mascotas, señalización y control sanitario.',
    category: 'conexas',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=141480',
    sourceLabel: 'Gestor Normativo - Función Pública',
    note: 'No existe una norma SST específica que autorice mascotas en el trabajo; su presencia debe regularse internamente y no afectar la seguridad y salud. Complementa la Ley 1774 de 2016.',
    tags: ['mascotas', 'bienestar animal', 'tenencia responsable'],
  },
  {
    id: 'ley-2088-2021',
    norm: 'Ley 2088 de 2021',
    year: 2021,
    article: 'Artículos 1 a 10',
    requirement:
      'Regular el trabajo en casa y garantizar condiciones de SST, equipos y desconexión.',
    appliesTo: 'Trabajadores en casa',
    responsible: 'Talento Humano y SST',
    evidence: 'Acuerdo, condiciones del puesto y seguimiento.',
    category: 'conexas',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=162970',
    sourceLabel: 'Gestor Normativo - Función Pública',
    tags: ['trabajo en casa', 'desconexión'],
  },
  {
    id: 'ley-2101-2021',
    norm: 'Ley 2101 de 2021',
    year: 2021,
    article: 'Artículos 1 a 10',
    requirement:
      'Ajustar la jornada laboral a 42 horas semanales de forma gradual y revisar pausas y carga mental.',
    appliesTo: 'Todos los trabajadores',
    responsible: 'Talento Humano',
    evidence: 'Reglamento interno, horarios y seguimiento.',
    category: 'conexas',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=166506',
    sourceLabel: 'Gestor Normativo - Función Pública',
    note: 'Norma laboral conexa; impacta la organización del trabajo y el riesgo psicosocial.',
    tags: ['jornada laboral', 'carga mental'],
  },
  {
    id: 'ley-2173-2021',
    norm: 'Ley 2173 de 2021',
    year: 2021,
    article: 'Artículos 1 a 20',
    requirement:
      'Promover la restauración ecológica mediante siembra de árboles y áreas de vida; responsabilidad ambiental empresarial.',
    appliesTo: 'Empresas y entidades territoriales',
    responsible: 'Gerencia y Ambiente',
    evidence: 'Plan de siembra, convenios y reportes.',
    category: 'ambiente',
    status: 'vigente',
    officialUrl:
      'http://www.secretariasenado.gov.co/senado/basedoc/ley_2173_2021.html',
    sourceLabel: 'Senado de la República - Leyes',
    note: 'Norma ambiental conexa; no es una norma SST.',
    tags: ['árboles', 'ambiente', 'restauración ecológica'],
  },
  {
    id: 'ley-2209-2022',
    norm: 'Ley 2209 de 2022',
    year: 2022,
    article: 'Artículo 1',
    requirement:
      'Aplicar el término de caducidad de tres años en las acciones derivadas del acoso laboral.',
    appliesTo: 'Todos los empleadores',
    responsible: 'Talento Humano y CCL',
    evidence: 'Reglamento, quejas y trazabilidad.',
    category: 'comites',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=186987',
    sourceLabel: 'Gestor Normativo - Función Pública',
    note: 'Modifica el artículo 18 de la Ley 1010 de 2006.',
    tags: ['acoso laboral', 'caducidad'],
  },
  {
    id: 'decreto-405-2025',
    norm: 'Decreto 405 de 2025',
    year: 2025,
    article: 'Capítulo 7, Título 9, Parte 2, Libro 2',
    requirement:
      'Aplicar la multa por despido de la víctima denunciante de acoso sexual y las medidas de protección.',
    appliesTo: 'Todos los empleadores',
    responsible: 'Alta dirección y Talento Humano',
    evidence: 'Protocolo, medidas de protección y reporte.',
    category: 'comites',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=259517',
    sourceLabel: 'Gestor Normativo - Función Pública',
    note: 'Reglamenta el artículo 14 de la Ley 2365 de 2024 y adiciona el Decreto 1072 de 2015.',
    tags: ['acoso sexual', 'multa', 'protección'],
  },
  {
    id: 'resolucion-482-2018',
    norm: 'Resolución 482 de 2018',
    year: 2018,
    article: 'Requisitos de protección radiológica',
    requirement:
      'Implementar el programa de protección radiológica, licencias, dosimetría y vigilancia médica para equipos generadores de radiación ionizante.',
    appliesTo: 'Empresas con equipos de radiación ionizante',
    responsible: 'SST, médico ocupacional y responsable de radioprotección',
    evidence: 'Licencias, dosimetría, EMO y programa de protección radiológica.',
    category: 'riesgos',
    status: 'vigente',
    officialUrl:
      'https://www.minsalud.gov.co/sites/rid/Lists/BibliotecaDigital/RIDE/DE/DIJ/resolucion-482-de-2018.pdf',
    sourceLabel: 'Ministerio de Salud y Protección Social - PDF oficial',
    note: 'Verifica las autorizaciones, la dosimetría y las normas que regulan los equipos de rayos X.',
    tags: ['radioprotección', 'radiación ionizante', 'dosimetría'],
  },
  {
    id: 'resolucion-2413-1979',
    norm: 'Resolución 2413 de 1979',
    year: 1979,
    article: 'Reglamento de Higiene y Seguridad para la Construcción',
    requirement:
      'Aplicar el reglamento de higiene y seguridad en excavaciones, demoliciones, andamios, estructuras, izaje y obras de construcción.',
    appliesTo: 'Empresas de construcción y obras civiles',
    responsible: 'SST, residente de obra y contratistas',
    evidence: 'Programa de obra, permisos, inspecciones y EPP.',
    category: 'peligrosas',
    status: 'vigente_modificada',
    officialUrl: gestorNormativoSearchUrl('Resolución 2413 de 1979'),
    sourceLabel: 'Gestor Normativo - búsqueda oficial',
    note: 'Aplica en lo no regulado por el Decreto 1072 de 2015 y la Resolución 0312 de 2019; verifica su vigencia puntual.',
    tags: ['construcción', 'excavaciones', 'andamios', 'demolición'],
  },
  {
    id: 'decreto-1073-2015',
    norm: 'Decreto 1073 de 2015',
    year: 2015,
    article: 'Decreto Único Reglamentario del Sector Minas y Energía',
    requirement:
      'Cumplir el marco reglamentario del sector minero-energético, incluidos los reglamentos técnicos y de seguridad de hidrocarburos y minería.',
    appliesTo: 'Empresas de minas, hidrocarburos y energía',
    responsible: 'Gerencia, SST y cumplimiento',
    evidence: 'Permisos, reglamentos técnicos y reportes sectoriales.',
    category: 'peligrosas',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=77887',
    sourceLabel: 'Gestor Normativo - Función Pública',
    note: 'Verifica las resoluciones específicas de la ANH, la ANM y el Ministerio de Minas y Energía.',
    tags: ['hidrocarburos', 'minería', 'energía', 'sectorial'],
  },
  {
    id: 'decreto-1886-2015',
    norm: 'Decreto 1886 de 2015',
    year: 2015,
    article: 'Reglamento de Seguridad en las Labores Mineras Subterráneas',
    requirement:
      'Implementar el reglamento de seguridad minera: ventilación, sostenimiento, explosivos, rescate y vigilancia.',
    appliesTo: 'Empresas mineras subterráneas',
    responsible: 'SST, gerente de mina y supervisor',
    evidence: 'Plan de seguridad minera, permisos, capacitación y actas.',
    category: 'peligrosas',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=65325',
    sourceLabel: 'Gestor Normativo - Función Pública',
    note: 'Verifica las resoluciones y guías del Ministerio de Minas y Energía y de la ANM.',
    tags: ['minería', 'subterránea', 'explosivos'],
  },
  {
    id: 'resolucion-40284-2026',
    norm: 'Resolución 40284 de 2026',
    year: 2026,
    article: 'RETIE - Libros 1 a 4',
    requirement:
      'Cumplir el RETIE vigente en diseño, instalación, mantenimiento, productos y evaluación de la conformidad eléctrica.',
    appliesTo: 'Empresas con instalaciones eléctricas y trabajos con energía',
    responsible: 'SST, mantenimiento y personal eléctrico',
    evidence:
      'Certificados RETIE, permisos de trabajo, mantenimiento y mediciones.',
    category: 'peligrosas',
    status: 'vigente',
    officialUrl:
      'https://www.minenergia.gov.co/documents/16522/Resolucion-40284-23062026-compilada.pdf',
    sourceLabel: 'Ministerio de Minas y Energía - RETIE',
    note: 'Última modificación: Resolución 40284 del 23 de junio de 2026. Actualiza el RETIE de la Resolución 40117 de 2024 y versiones anteriores.',
    tags: ['RETIE', 'eléctrico', 'energía peligrosa'],
  },
  {
    id: 'decreto-1496-2018',
    norm: 'Decreto 1496 de 2018',
    year: 2018,
    article: 'Sistema Globalmente Armonizado (SGA)',
    requirement:
      'Clasificar, etiquetar y comunicar los peligros de los productos químicos conforme al SGA.',
    appliesTo:
      'Empresas que usan, almacenan o transportan productos químicos',
    responsible: 'SST y responsable de sustancias químicas',
    evidence:
      'Fichas de datos de seguridad, etiquetas y matriz de compatibilidad.',
    category: 'peligrosas',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=87910',
    sourceLabel: 'Gestor Normativo - Función Pública',
    note: 'Adopta el SGA para la clasificación y etiquetado de productos químicos.',
    tags: ['químicos', 'SGA', 'FDS'],
  },
  {
    id: 'decreto-1843-1991',
    norm: 'Decreto 1843 de 1991',
    year: 1991,
    article: 'Uso y manejo de plaguicidas',
    requirement:
      'Aplicar medidas de seguridad en el uso, manejo, almacenamiento y disposición de plaguicidas.',
    appliesTo: 'Empresas agrícolas, de fumigación y control de plagas',
    responsible: 'SST y responsable de plaguicidas',
    evidence:
      'Registro, capacitación, EPP, FDS y disposición de envases.',
    category: 'peligrosas',
    status: 'vigente',
    officialUrl: gestorNormativoSearchUrl('Decreto 1843 de 1991'),
    sourceLabel: 'Gestor Normativo - búsqueda oficial',
    note: 'Verifica las modificaciones y la normativa del ICA/MinSalud sobre plaguicidas.',
    tags: ['plaguicidas', 'agro', 'químicos'],
  },
  {
    id: 'decreto-1609-2002',
    norm: 'Decreto 1609 de 2002',
    year: 2002,
    article: 'Transporte terrestre de mercancías peligrosas',
    requirement:
      'Cumplir el manejo y transporte terrestre de mercancías peligrosas: clasificación, vehículos, conductores y plan de emergencia.',
    appliesTo:
      'Empresas que transportan o contratan mercancías peligrosas',
    responsible: 'SST, logística y transporte',
    evidence:
      'Licencias, hojas de seguridad, plan de emergencia y capacitación.',
    category: 'peligrosas',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=6101',
    sourceLabel: 'Gestor Normativo - Función Pública',
    note: 'Verifica las modificaciones del Ministerio de Transporte.',
    tags: ['mercancías peligrosas', 'transporte', 'emergencias'],
  },
  {
    id: 'ley-1961-2019',
    norm: 'Ley 1961 de 2019',
    year: 2019,
    article: 'Prohibición del asbesto',
    requirement:
      'Prohibir el uso de asbesto y gestionar la exposición y el retiro seguro de materiales con asbesto.',
    appliesTo: 'Empresas con materiales o residuos de asbesto',
    responsible: 'SST, mantenimiento y contratistas',
    evidence: 'Inventario, evaluación, plan de retiro y EPP.',
    category: 'peligrosas',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=96090',
    sourceLabel: 'Gestor Normativo - Función Pública',
    note: 'Incluye obligaciones de transición y manejo seguro; revisa los decretos reglamentarios.',
    tags: ['asbesto', 'construcción', 'cáncer ocupacional'],
  },
  {
    id: 'ley-1658-2013',
    norm: 'Ley 1658 de 2013',
    year: 2013,
    article: 'Uso de mercurio',
    requirement:
      'Reducir y eliminar el uso de mercurio en actividades industriales y mineras; gestionar la exposición.',
    appliesTo: 'Minería, industria y sectores que usan mercurio',
    responsible: 'SST, ambiente y gerencia',
    evidence: 'Inventario, sustitución, monitoreo y EMO.',
    category: 'peligrosas',
    status: 'vigente',
    officialUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=53781',
    sourceLabel: 'Gestor Normativo - Función Pública',
    note: 'Norma ambiental y de salud; aplica a la minería y procesos industriales.',
    tags: ['mercurio', 'minería', 'químicos'],
  },
  {
    id: 'decreto-1252-2021',
    norm: 'Decreto 1252 de 2021',
    year: 2021,
    article: 'Reglamentación del PESV',
    requirement:
      'Implementar el Plan Estratégico de Seguridad Vial (PESV) bajo el marco vigente y articularlo con el Sistema de Gestión de Seguridad y Salud en el Trabajo.',
    appliesTo: 'Empleadores y contratantes obligados a implementar el PESV',
    responsible: 'Alta dirección, SST, logística y Talento Humano',
    evidence: 'PESV aprobado, plan de acción, indicadores y seguimiento.',
    category: 'peligrosas',
    status: 'vigente',
    officialUrl: gestorNormativoSearchUrl('Decreto 1252 de 2021'),
    sourceLabel: 'Gestor Normativo - búsqueda oficial',
    note: 'Actualiza la reglamentación de la Ley 1503 de 2011 y sustituye el marco del Decreto 2851 de 2013. Se complementa con la Resolución 40595 de 2022.',
    tags: ['PESV', 'seguridad vial', 'transporte'],
  },
  {
    id: 'resolucion-40595-2022',
    norm: 'Resolución 40595 de 2022',
    year: 2022,
    article: 'Metodología del PESV',
    requirement:
      'Formular, implementar y evaluar el PESV con la metodología vigente y los estándares mínimos de seguridad vial.',
    appliesTo: 'Empresas obligadas a implementar el PESV',
    responsible: 'SST, logística y Talento Humano',
    evidence:
      'PESV, plan de acción, indicadores, evaluación y evidencia de ejecución.',
    category: 'peligrosas',
    status: 'vigente',
    officialUrl: gestorNormativoSearchUrl('Resolución 40595 de 2022'),
    sourceLabel: 'Gestor Normativo - búsqueda oficial',
    note: 'Adopta la metodología para el diseño, implementación y evaluación del PESV.',
    tags: ['PESV', 'seguridad vial', 'metodología'],
  },
];

export const SST_LEGAL_GLOSSARY: SstLegalGlossaryTerm[] = [
  {
    id: 'accion-correctiva',
    term: 'Acción correctiva',
    definition:
      'Acción tomada para eliminar la causa de una no conformidad detectada u otra situación no deseable.',
    article: 'Artículo 2.2.4.6.2, numeral 1',
    group: 'gestion',
    relatedStandards: ['7.1.1', '7.1.3'],
  },
  {
    id: 'accion-de-mejora',
    term: 'Acción de mejora',
    definition:
      'Acción de optimización del Sistema de Gestión de la Seguridad y Salud en el Trabajo (SG-SST), para lograr mejoras en el desempeño de la organización en seguridad y salud en el trabajo de forma coherente con su política.',
    article: 'Artículo 2.2.4.6.2, numeral 2',
    group: 'gestion',
    relatedStandards: ['7.1.2', '7.1.4'],
  },
  {
    id: 'accion-preventiva',
    term: 'Acción preventiva',
    definition:
      'Acción para eliminar o mitigar la causa de una no conformidad potencial u otra situación potencial no deseable.',
    article: 'Artículo 2.2.4.6.2, numeral 3',
    group: 'gestion',
    relatedStandards: ['7.1.1'],
  },
  {
    id: 'actividad-no-rutinaria',
    term: 'Actividad no rutinaria',
    definition:
      'Actividad que no forma parte de la operación normal de la organización o actividad que la organización ha determinado como no rutinaria por su baja frecuencia de ejecución.',
    article: 'Artículo 2.2.4.6.2, numeral 4',
    group: 'riesgos',
    relatedStandards: ['4.1.1'],
  },
  {
    id: 'actividad-rutinaria',
    term: 'Actividad rutinaria',
    definition:
      'Actividad que forma parte de la operación normal de la organización, se ha planificado y es estandarizable.',
    article: 'Artículo 2.2.4.6.2, numeral 5',
    group: 'riesgos',
    relatedStandards: ['4.1.1'],
  },
  {
    id: 'alta-direccion',
    term: 'Alta dirección',
    definition: 'Persona o grupo de personas que dirigen y controlan una empresa.',
    article: 'Artículo 2.2.4.6.2, numeral 6',
    group: 'organizacion',
    relatedStandards: ['6.1.3'],
  },
  {
    id: 'amenaza',
    term: 'Amenaza',
    definition:
      'Peligro latente de que un evento físico de origen natural, o causado o inducido por la acción humana de manera accidental, se presente con una severidad suficiente para causar pérdida de vidas, lesiones u otros impactos en la salud, así como daños y pérdidas en los bienes, la infraestructura, los medios de sustento, la prestación de servicios y los recursos ambientales.',
    article: 'Artículo 2.2.4.6.2, numeral 7',
    group: 'riesgos',
    relatedStandards: ['5.1.1'],
  },
  {
    id: 'autorreporte',
    term: 'Autorreporte de condiciones de trabajo y salud',
    definition:
      'Proceso mediante el cual el trabajador o contratista reporta por escrito al empleador o contratante las condiciones adversas de seguridad y salud que identifica en su lugar de trabajo.',
    article: 'Artículo 2.2.4.6.2, numeral 8',
    group: 'salud',
    relatedStandards: ['2.8.1'],
  },
  {
    id: 'centro-de-trabajo',
    term: 'Centro de trabajo',
    definition:
      'Toda edificación o área a cielo abierto destinada a una actividad económica en una empresa determinada.',
    article: 'Artículo 2.2.4.6.2, numeral 9',
    group: 'organizacion',
    relatedStandards: ['5.1.1'],
  },
  {
    id: 'ciclo-phva',
    term: 'Ciclo PHVA',
    definition:
      'Procedimiento lógico y por etapas que permite el mejoramiento continuo a través de Planificar, Hacer, Verificar y Actuar: planificar la mejora, implementar lo planificado, revisar los resultados y actuar con acciones de mejora.',
    article: 'Artículo 2.2.4.6.2, numeral 10',
    group: 'gestion',
    relatedStandards: ['2.3.1', '2.4.1'],
  },
  {
    id: 'condiciones-de-salud',
    term: 'Condiciones de salud',
    definition:
      'Conjunto de variables objetivas y de autorreporte de condiciones fisiológicas, psicológicas y socioculturales que determinan el perfil sociodemográfico y de morbilidad de la población trabajadora.',
    article: 'Artículo 2.2.4.6.2, numeral 11',
    group: 'salud',
    relatedStandards: ['3.1.1', '3.1.4'],
  },
  {
    id: 'condiciones-medio-ambiente-trabajo',
    term: 'Condiciones y medio ambiente de trabajo',
    definition:
      'Elementos, agentes o factores con influencia significativa en la generación de riesgos para la seguridad y salud de los trabajadores: locales, instalaciones, máquinas, equipos, herramientas, materias primas, agentes físicos, químicos y biológicos, procedimientos y organización del trabajo, incluidos los factores ergonómicos, biomecánicos y psicosociales.',
    article: 'Artículo 2.2.4.6.2, numeral 12',
    group: 'riesgos',
    relatedStandards: ['4.1.1'],
  },
  {
    id: 'descripcion-sociodemografica',
    term: 'Descripción sociodemográfica',
    definition:
      'Perfil sociodemográfico de la población trabajadora que incluye, entre otros, grado de escolaridad, ingresos, lugar de residencia, composición familiar, estrato socioeconómico, estado civil, raza, ocupación, área de trabajo, edad, sexo y turno de trabajo.',
    article: 'Artículo 2.2.4.6.2, numeral 13',
    group: 'salud',
    relatedStandards: ['3.1.1'],
  },
  {
    id: 'efectividad',
    term: 'Efectividad',
    definition:
      'Logro de los objetivos del Sistema de Gestión de la Seguridad y Salud en el Trabajo con la máxima eficacia y la máxima eficiencia.',
    article: 'Artículo 2.2.4.6.2, numeral 14',
    group: 'gestion',
    relatedStandards: ['6.1.1'],
  },
  {
    id: 'eficacia',
    term: 'Eficacia',
    definition:
      'Capacidad de alcanzar el efecto que espera o se desea tras la realización de una acción.',
    article: 'Artículo 2.2.4.6.2, numeral 15',
    group: 'gestion',
    relatedStandards: ['6.1.1'],
  },
  {
    id: 'eficiencia',
    term: 'Eficiencia',
    definition: 'Relación entre el resultado alcanzado y los recursos utilizados.',
    article: 'Artículo 2.2.4.6.2, numeral 16',
    group: 'gestion',
    relatedStandards: ['6.1.1'],
  },
  {
    id: 'emergencia',
    term: 'Emergencia',
    definition:
      'Situación de peligro o desastre o la inminencia del mismo que afecta el funcionamiento normal de la empresa y requiere una reacción inmediata y coordinada de los trabajadores, brigadas de emergencias y primeros auxilios y otros grupos de apoyo según su magnitud.',
    article: 'Artículo 2.2.4.6.2, numeral 17',
    group: 'riesgos',
    relatedStandards: ['5.1.1', '5.1.2'],
  },
  {
    id: 'evaluacion-del-riesgo',
    term: 'Evaluación del riesgo',
    definition:
      'Proceso para determinar el nivel de riesgo asociado al nivel de probabilidad de que dicho riesgo se concrete y al nivel de severidad de las consecuencias de esa concreción.',
    article: 'Artículo 2.2.4.6.2, numeral 18',
    group: 'riesgos',
    relatedStandards: ['4.1.1'],
  },
  {
    id: 'evento-catastrofico',
    term: 'Evento catastrófico',
    definition:
      'Acontecimiento imprevisto y no deseado que altera significativamente el funcionamiento normal de la empresa, implica daños masivos al personal, parálisis total o parcial de las actividades o destrucción parcial o total de una instalación o de la cadena productiva.',
    article: 'Artículo 2.2.4.6.2, numeral 19',
    group: 'riesgos',
    relatedStandards: ['5.1.1'],
  },
  {
    id: 'identificacion-del-peligro',
    term: 'Identificación del peligro',
    definition:
      'Proceso para establecer si existe un peligro y definir las características de este.',
    article: 'Artículo 2.2.4.6.2, numeral 20',
    group: 'riesgos',
    relatedStandards: ['4.1.1'],
  },
  {
    id: 'indicadores-de-estructura',
    term: 'Indicadores de estructura',
    definition:
      'Medidas verificables de la disponibilidad y acceso a recursos, políticas y organización con que cuenta la empresa para atender las demandas y necesidades en Seguridad y Salud en el Trabajo.',
    article: 'Artículo 2.2.4.6.2, numeral 21',
    group: 'organizacion',
    relatedStandards: ['6.1.1'],
  },
  {
    id: 'indicadores-de-proceso',
    term: 'Indicadores de proceso',
    definition:
      'Medidas verificables del grado de desarrollo e implementación del SG-SST.',
    article: 'Artículo 2.2.4.6.2, numeral 22',
    group: 'organizacion',
    relatedStandards: ['6.1.1'],
  },
  {
    id: 'indicadores-de-resultado',
    term: 'Indicadores de resultado',
    definition:
      'Medidas verificables de los cambios alcanzados en el periodo definido, teniendo como base la programación hecha y la aplicación de recursos propios del programa o del sistema de gestión.',
    article: 'Artículo 2.2.4.6.2, numeral 23',
    group: 'organizacion',
    relatedStandards: ['6.1.1', '3.3.1'],
  },
  {
    id: 'matriz-legal',
    term: 'Matriz legal',
    definition:
      'Compilación de los requisitos normativos exigibles a la empresa acorde con sus actividades, que da lineamientos para desarrollar el SG-SST y debe actualizarse cuando se emitan nuevas disposiciones aplicables.',
    article: 'Artículo 2.2.4.6.2, numeral 24',
    group: 'organizacion',
    relatedStandards: ['2.7.1'],
  },
  {
    id: 'mejora-continua',
    term: 'Mejora continua',
    definition:
      'Proceso recurrente de optimización del SG-SST para lograr mejoras en el desempeño en seguridad y salud en el trabajo de forma coherente con la política de SST.',
    article: 'Artículo 2.2.4.6.2, numeral 25',
    group: 'gestion',
    relatedStandards: ['7.1.4'],
  },
  {
    id: 'no-conformidad',
    term: 'No conformidad',
    definition:
      'No cumplimiento de un requisito. Puede ser una desviación de estándares, prácticas, procedimientos de trabajo, requisitos normativos aplicables, entre otros.',
    article: 'Artículo 2.2.4.6.2, numeral 26',
    group: 'gestion',
    relatedStandards: ['7.1.1'],
  },
  {
    id: 'peligro',
    term: 'Peligro',
    definition:
      'Fuente, situación o acto con potencial de causar daño en la salud de los trabajadores, en los equipos o en las instalaciones.',
    article: 'Artículo 2.2.4.6.2, numeral 27',
    group: 'riesgos',
    relatedStandards: ['4.1.1'],
  },
  {
    id: 'politica-sst',
    term: 'Política de seguridad y salud en el trabajo',
    definition:
      'Compromiso de la alta dirección de la organización con la seguridad y salud en el trabajo, expresado formalmente, que define su alcance y compromete a toda la organización.',
    article: 'Artículo 2.2.4.6.2, numeral 28',
    group: 'organizacion',
    relatedStandards: ['2.1.1'],
  },
  {
    id: 'registro',
    term: 'Registro',
    definition:
      'Documento que presenta resultados obtenidos o proporciona evidencia de las actividades desempeñadas.',
    article: 'Artículo 2.2.4.6.2, numeral 29',
    group: 'organizacion',
    relatedStandards: ['2.5.1'],
  },
  {
    id: 'rendicion-de-cuentas',
    term: 'Rendición de cuentas',
    definition:
      'Mecanismo por medio del cual las personas e instituciones informan sobre su desempeño.',
    article: 'Artículo 2.2.4.6.2, numeral 30',
    group: 'organizacion',
    relatedStandards: ['2.6.1'],
  },
  {
    id: 'revision-proactiva',
    term: 'Revisión proactiva',
    definition:
      'Compromiso del empleador o contratante de iniciativa y anticipación para el desarrollo de acciones preventivas y correctivas y la toma de decisiones para generar mejoras en el SG-SST.',
    article: 'Artículo 2.2.4.6.2, numeral 31',
    group: 'gestion',
    relatedStandards: ['6.1.3'],
  },
  {
    id: 'revision-reactiva',
    term: 'Revisión reactiva',
    definition:
      'Acciones para el seguimiento de enfermedades laborales, incidentes, accidentes de trabajo y ausentismo laboral por enfermedad.',
    article: 'Artículo 2.2.4.6.2, numeral 32',
    group: 'gestion',
    relatedStandards: ['6.1.3', '3.2.1'],
  },
  {
    id: 'requisito-normativo',
    term: 'Requisito normativo',
    definition:
      'Requisito de seguridad y salud en el trabajo impuesto por una norma vigente que aplica a las actividades de la organización.',
    article: 'Artículo 2.2.4.6.2, numeral 33',
    group: 'organizacion',
    relatedStandards: ['2.7.1'],
  },
  {
    id: 'riesgo',
    term: 'Riesgo',
    definition:
      'Combinación de la probabilidad de que ocurra una o más exposiciones o eventos peligrosos y la severidad del daño que puede ser causada por estos.',
    article: 'Artículo 2.2.4.6.2, numeral 34',
    group: 'riesgos',
    relatedStandards: ['4.1.1'],
  },
  {
    id: 'valoracion-del-riesgo',
    term: 'Valoración del riesgo',
    definition:
      'Consiste en emitir un juicio sobre la tolerancia o no del riesgo estimado.',
    article: 'Artículo 2.2.4.6.2, numeral 35',
    group: 'riesgos',
    relatedStandards: ['4.1.1'],
  },
  {
    id: 'vigilancia-salud-trabajo',
    term: 'Vigilancia de la salud en el trabajo o vigilancia epidemiológica',
    definition:
      'Recopilación, análisis, interpretación y difusión continuada y sistemática de datos para la prevención, la planificación, ejecución y evaluación de los programas de seguridad y salud en el trabajo, el control de trastornos y lesiones relacionadas con el trabajo y el ausentismo por enfermedad, y la protección y promoción de la salud. Comprende la vigilancia de la salud de los trabajadores y del medio ambiente de trabajo.',
    article: 'Artículo 2.2.4.6.2, numeral 36',
    group: 'salud',
    relatedStandards: ['3.1.1', '3.1.4'],
  },
  {
    id: 'sg-sst',
    term: 'Sistema de Gestión de la Seguridad y Salud en el Trabajo (SG-SST)',
    definition:
      'Proceso lógico y por etapas basado en la mejora continua que incluye la política, la organización, la planificación, la aplicación, la evaluación, la auditoría y las acciones de mejora, con el objetivo de anticipar, reconocer, evaluar y controlar los riesgos que puedan afectar la seguridad y la salud en el trabajo. Debe ser liderado por el empleador o contratante, con participación de los trabajadores y contratistas, y adaptarse al tamaño y características de la empresa.',
    article: 'Artículo 2.2.4.6.4',
    group: 'organizacion',
    relatedStandards: ['1.1.1', '2.1.1', '2.4.1'],
  },
];

export const SST_LEGAL_OBLIGATIONS: SstLegalObligation[] = [
  {
    id: 'obligacion-2-2-4-6-1',
    article: '2.2.4.6.1',
    title: 'Objeto y campo de aplicación',
    requirement:
      'Aplicar el SG-SST a todos los empleadores, contratantes y poblaciones cubiertas.',
    standardCodes: ['1.1.2', '2.10.1'],
  },
  {
    id: 'obligacion-2-2-4-6-4',
    article: '2.2.4.6.4',
    title: 'Sistema de Gestión de la Seguridad y Salud en el Trabajo',
    requirement:
      'Implementar el SG-SST por etapas con liderazgo del empleador y participación de trabajadores.',
    standardCodes: ['2.1.1', '2.2.1', '2.3.1', '2.4.1', '6.1.2', '6.1.3', '7.1.4'],
  },
  {
    id: 'obligacion-2-2-4-6-5-6',
    article: '2.2.4.6.5 y 2.2.4.6.6',
    title: 'Política de SST',
    requirement:
      'Política escrita, propia, fechada, firmada, difundida y revisada anualmente.',
    standardCodes: ['2.1.1'],
  },
  {
    id: 'obligacion-2-2-4-6-7',
    article: '2.2.4.6.7',
    title: 'Objetivos de la política',
    requirement:
      'Incluir los tres objetivos mínimos de identificación de peligros, mejora continua y cumplimiento normativo.',
    standardCodes: ['2.2.1'],
  },
  {
    id: 'obligacion-2-2-4-6-8',
    article: '2.2.4.6.8',
    title: 'Obligaciones del empleador',
    requirement:
      'Asignar responsabilidades, rendir cuentas, definir recursos, gestionar peligros, planificar y garantizar participación.',
    standardCodes: ['1.1.2', '1.1.3', '2.4.1', '2.6.1', '2.7.1'],
  },
  {
    id: 'obligacion-2-2-4-6-9',
    article: '2.2.4.6.9',
    title: 'Obligaciones de la ARL',
    requirement:
      'Capacitar al COPASST o Vigía y prestar asesoría y asistencia técnica en SG-SST.',
    standardCodes: ['1.1.4'],
  },
  {
    id: 'obligacion-2-2-4-6-10',
    article: '2.2.4.6.10',
    title: 'Responsabilidades de los trabajadores',
    requirement:
      'Cuidar su salud, informar condiciones, cumplir normas, reportar peligros y participar en capacitación y objetivos.',
    standardCodes: ['1.2.2', '2.8.1'],
  },
  {
    id: 'obligacion-2-2-4-6-11',
    article: '2.2.4.6.11',
    title: 'Capacitación en SST',
    requirement:
      'Programa documentado que proporcione conocimiento para identificar peligros y controlar riesgos, impartido por personal idóneo, extensivo a todos los niveles y poblaciones, revisado mínimo una vez al año con el COPASST o Vigía y la alta dirección, e inducción previa al inicio sobre peligros, riesgos y controles.',
    standardCodes: ['1.2.1', '1.2.2', '1.2.3'],
  },
  {
    id: 'obligacion-2-2-4-6-12-13',
    article: '2.2.4.6.12 y 2.2.4.6.13',
    title: 'Documentación y conservación',
    requirement:
      'Mantener los documentos del SG-SST y conservar los registros clínicos, ambientales, de capacitación y EPP por 20 años.',
    standardCodes: ['2.5.1', '3.1.5'],
  },
  {
    id: 'obligacion-2-2-4-6-14',
    article: '2.2.4.6.14',
    title: 'Comunicación',
    requirement:
      'Recibir, documentar y responder comunicaciones y dar a conocer el SG-SST.',
    standardCodes: ['2.8.1'],
  },
  {
    id: 'obligacion-2-2-4-6-15',
    article: '2.2.4.6.15',
    title: 'Identificación de peligros y valoración de riesgos',
    requirement:
      'Metodología sistemática, anual y por cambios; cubrir todas las actividades y centros de trabajo.',
    standardCodes: ['4.1.1', '4.1.2'],
  },
  {
    id: 'obligacion-2-2-4-6-16',
    article: '2.2.4.6.16',
    title: 'Evaluación inicial',
    requirement:
      'Evaluar los ocho aspectos del SG-SST y analizar accidentalidad y enfermedad de dos años.',
    standardCodes: ['2.3.1'],
  },
  {
    id: 'obligacion-2-2-4-6-17-18',
    article: '2.2.4.6.17 y 2.2.4.6.18',
    title: 'Planificación y objetivos',
    requirement:
      'Plan anual firmado con metas, responsables, cronograma y recursos; objetivos medibles.',
    standardCodes: ['2.2.1', '2.4.1'],
  },
  {
    id: 'obligacion-2-2-4-6-19-22',
    article: '2.2.4.6.19 a 2.2.4.6.22',
    title: 'Indicadores',
    requirement:
      'Indicadores de estructura, proceso y resultado con ficha técnica y seguimiento.',
    standardCodes: ['6.1.1', '3.3.1', '3.3.2', '3.3.3', '3.3.4', '3.3.5', '3.3.6'],
  },
  {
    id: 'obligacion-2-2-4-6-23-24',
    article: '2.2.4.6.23 y 2.2.4.6.24',
    title: 'Gestión de peligros y controles',
    requirement:
      'Aplicar la jerarquía de controles y verificar la eficacia de las medidas.',
    standardCodes: ['4.1.1', '4.1.3', '4.2.6'],
  },
  {
    id: 'obligacion-2-2-4-6-25',
    article: '2.2.4.6.25',
    title: 'Prevención y respuesta ante emergencias',
    requirement:
      'Plan con amenazas, vulnerabilidad, brigada, simulacro anual y recursos.',
    standardCodes: ['5.1.1', '5.1.2'],
  },
  {
    id: 'obligacion-2-2-4-6-26-28',
    article: '2.2.4.6.26 a 2.2.4.6.28',
    title: 'Cambio, adquisiciones y contratación',
    requirement:
      'Evaluar cambios, adquirir con criterios de SST y verificar proveedores, contratistas y poblaciones especiales.',
    standardCodes: ['2.11.1', '2.9.1', '2.10.1'],
  },
  {
    id: 'obligacion-2-2-4-6-29-31',
    article: '2.2.4.6.29 a 2.2.4.6.31',
    title: 'Auditoría y revisión por la alta dirección',
    requirement:
      'Auditoría anual independiente con COPASST y revisión anual de la alta dirección.',
    standardCodes: ['6.1.2', '6.1.4', '6.1.3'],
  },
  {
    id: 'obligacion-2-2-4-6-32-34',
    article: '2.2.4.6.32 a 2.2.4.6.34',
    title: 'Investigación, acciones y mejora continua',
    requirement:
      'Investigar incidentes y AT/EL, definir acciones y verificar eficacia.',
    standardCodes: ['3.2.1', '3.2.2', '7.1.1', '7.1.2', '7.1.3', '7.1.4'],
  },
  {
    id: 'obligacion-2-2-4-6-35',
    article: '2.2.4.6.35',
    title: 'Curso de 50 horas',
    requirement:
      'Los responsables del SG-SST deben aprobar el curso virtual de 50 horas.',
    standardCodes: ['1.2.3'],
  },
  {
    id: 'obligacion-2-2-4-6-36-42',
    article: '2.2.4.6.37 a 2.2.4.6.42',
    title: 'Transición y servicios privados de SST',
    requirement:
      'Referencia de sanciones, fases de transición, plan nacional y requisitos de servicios privados.',
    standardCodes: [],
  },
];

/**
 * Ubicación de cada obligación del Capítulo 6 dentro del ciclo PHVA del
 * artículo 2.2.4.6.4. La Ruta SST usa este mapa para ordenar la guía sin
 * duplicar la matriz legal.
 */
export const SST_LEGAL_OBLIGATION_PHASES: Record<string, SstLegalPhase> = {
  'obligacion-2-2-4-6-1': 'planear',
  'obligacion-2-2-4-6-4': 'planear',
  'obligacion-2-2-4-6-5-6': 'planear',
  'obligacion-2-2-4-6-7': 'planear',
  'obligacion-2-2-4-6-8': 'planear',
  'obligacion-2-2-4-6-9': 'planear',
  'obligacion-2-2-4-6-10': 'planear',
  'obligacion-2-2-4-6-11': 'planear',
  'obligacion-2-2-4-6-12-13': 'planear',
  'obligacion-2-2-4-6-14': 'planear',
  'obligacion-2-2-4-6-15': 'planear',
  'obligacion-2-2-4-6-16': 'planear',
  'obligacion-2-2-4-6-17-18': 'planear',
  'obligacion-2-2-4-6-19-22': 'verificar',
  'obligacion-2-2-4-6-23-24': 'hacer',
  'obligacion-2-2-4-6-25': 'hacer',
  'obligacion-2-2-4-6-26-28': 'hacer',
  'obligacion-2-2-4-6-29-31': 'verificar',
  'obligacion-2-2-4-6-32-34': 'actuar',
  'obligacion-2-2-4-6-35': 'planear',
  'obligacion-2-2-4-6-36-42': 'planear',
};

export const SST_LEGAL_ALERTS: SstLegalAlert[] = [
  {
    id: 'resolucion-1843-2025',
    date: '2025-05-06',
    severity: 'critical',
    title: 'Nuevas evaluaciones médicas ocupacionales: Resolución 1843 de 2025',
    summary:
      'Publicada el 6/05/2025 y exigible desde el 7/11/2025. Deroga las Resoluciones 2346 de 2007, 1918 de 2009, 1075 de 1992 y 4050 de 1994. Actualiza los tipos de EMO, la historia clínica ocupacional, la custodia por 20 años y las prohibiciones sobre pruebas no autorizadas.',
    norm: 'Resolución 1843 de 2025',
    sourceUrl: gestorNormativoSearchUrl('Resolución 1843 de 2025'),
    action:
      'Actualiza el profesiograma, los tipos de EMO, la custodia de historias clínicas y el protocolo de confidencialidad de los estándares 3.1.3 a 3.1.6 y del módulo EMO.',
  },
  {
    id: 'resolucion-3461-2025',
    date: '2025-09-11',
    severity: 'critical',
    title: 'Nuevo Comité de Convivencia Laboral: Resolución 3461 de 2025',
    summary:
      'Deroga las Resoluciones 652 y 1356 de 2012. Cambia la conformación, el período de dos años, las funciones del presidente y del secretario, los tiempos de atención y excluye el acoso sexual del ámbito del comité.',
    norm: 'Resolución 3461 de 2025',
    sourceUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=262916',
    action:
      'Actualiza el acta de conformación, el reglamento y las responsabilidades de 1.1.2 y 1.1.8.',
  },
  {
    id: 'decreto-1040-2026',
    date: '2026-08-05',
    severity: 'warning',
    title:
      'Nuevas obligaciones frente a acoso, violencia y discriminación: Decreto 1040 de 2026',
    summary:
      'Reglamenta medidas de protección del trabajo digno frente a acoso, violencia, violencia basada en género y discriminación; refuerza rutas de atención y obligaciones de empleadores.',
    norm: 'Decreto 1040 de 2026',
    sourceUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=280239',
    action:
      'Revisa el protocolo de acoso y la ruta de atención con Talento Humano y SST.',
  },
  {
    id: 'decreto-728-2025',
    date: '2025-06-26',
    severity: 'warning',
    title: 'Salud mental y consumo de SPA: Decreto 728 de 2025',
    summary:
      'Adiciona el Capítulo 13 al Decreto 1072 de 2015 y exige acciones de promoción de la salud mental, prevención de trastornos mentales y del consumo de sustancias psicoactivas.',
    norm: 'Decreto 728 de 2025',
    sourceUrl:
      'https://www.alcaldiabogota.gov.co/sisjur/normas/Norma1.jsp?i=183733',
    action: 'Incluye el plan de salud mental en el SG-SST y en el plan anual.',
  },
  {
    id: 'ley-2466-2025',
    date: '2025-06-25',
    severity: 'warning',
    title:
      'Reforma laboral con capítulo de violencia y acoso: Ley 2466 de 2025',
    summary:
      'Incorpora medidas para eliminar la violencia, el acoso y la discriminación en el mundo del trabajo y obliga a revisar protocolos y rutas de atención.',
    norm: 'Ley 2466 de 2025',
    sourceUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=260676',
    action:
      'Alinea el reglamento interno y el protocolo de convivencia con la reforma.',
  },
  {
    id: 'ley-2365-2024',
    date: '2024-06-20',
    severity: 'warning',
    title: 'Acoso sexual: Ley 2365 de 2024',
    summary:
      'Adopta medidas de prevención, protección y atención del acoso sexual en el ámbito laboral. El Comité de Convivencia no es competente para estos casos. El Decreto 405 de 2025 reglamenta la multa por despido de la víctima denunciante.',
    norm: 'Ley 2365 de 2024',
    sourceUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=244636',
    action:
      'Define una ruta específica liderada por la alta dirección o Talento Humano y revisa el protocolo con el Decreto 1040 de 2026.',
  },
  {
    id: 'resolucion-4272-2021',
    date: '2022-08-08',
    severity: 'info',
    title: 'Trabajo en alturas: Resolución 4272 de 2021',
    summary:
      'Establece los requisitos mínimos de seguridad para trabajo en alturas y deroga la Resolución 1409 de 2012 y otras normas.',
    norm: 'Resolución 4272 de 2021',
    sourceUrl:
      'https://www.alcaldiabogota.gov.co/sisjur/normas/Norma1.jsp?i=120880',
    action:
      'Actualiza el programa de protección contra caídas y los permisos de trabajo.',
  },
  {
    id: 'resolucion-2764-2022',
    date: '2022-07-25',
    severity: 'info',
    title:
      'Batería de riesgo psicosocial actualizada: Resolución 2764 de 2022',
    summary:
      'Deroga la Resolución 2404 de 2019 y adopta los instrumentos, la guía técnica y los protocolos vigentes para la evaluación e intervención del riesgo psicosocial.',
    norm: 'Resolución 2764 de 2022',
    sourceUrl:
      'https://www.alcaldiabogota.gov.co/sisjur/normas/Norma1.jsp?i=127124',
    action:
      'Usa la batería vigente y verifica la periodicidad anual o bianual.',
  },
  {
    id: 'resolucion-0491-2020',
    date: '2020-08-24',
    severity: 'info',
    title: 'Espacios confinados: Resolución 0491 de 2020',
    summary:
      'Establece requisitos mínimos para trabajos en espacios confinados. Fue modificada por la Resolución 2605 de 2020.',
    norm: 'Resolución 0491 de 2020',
    sourceUrl:
      'https://www.alcaldiabogota.gov.co/sisjur/normas/Norma1.jsp?i=90906',
    action:
      'Verifica el programa, los permisos y el monitoreo de atmósferas.',
  },
  {
    id: 'resolucion-0312-2019',
    date: '2019-02-19',
    severity: 'info',
    title: 'Estándares mínimos vigentes: Resolución 0312 de 2019',
    summary:
      'Reemplazó la Resolución 1111 de 2017 y define los estándares mínimos, la autoevaluación y los indicadores del SG-SST.',
    norm: 'Resolución 0312 de 2019',
    sourceUrl:
      'https://www.alcaldiabogota.gov.co/sisjur/normas/Norma1.jsp?i=82666',
    action:
      'Asegura que la autoevaluación use los estándares y pesos vigentes.',
  },
  {
    id: 'decreto-1072-2015',
    date: '2015-05-26',
    severity: 'info',
    title: 'Decreto Único del Sector Trabajo: Decreto 1072 de 2015',
    summary:
      'Compila el Decreto 1443 de 2014 y otras normas del SG-SST. Es la base del sistema de gestión y de sus obligaciones.',
    norm: 'Decreto 1072 de 2015',
    sourceUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=72173',
    action:
      'Mantén la política, el plan anual, la evaluación inicial y la auditoría alineados con el decreto.',
  },
  {
    id: 'salas-amigas-lactancia',
    date: '2018-06-15',
    severity: 'warning',
    title:
      'Salas Amigas de la Familia Lactante: Ley 1823 de 2017 y Resolución 2423 de 2018 (revisar Res. 610 de 2026)',
    summary:
      'Las entidades públicas y las empresas obligadas deben adecuar un espacio digno para la extracción y conservación de la leche materna, con parámetros técnicos de higiene y dotación. Se ha reportado una Resolución 610 de 2026 que actualizaría la Resolución 2423 de 2018; aún no está cargada como vigente hasta confirmar su texto oficial.',
    norm: 'Ley 1823 de 2017 y Resolución 2423 de 2018',
    sourceUrl: gestorNormativoSearchUrl('Resolución 610 de 2026'),
    action:
      'Verifica si tu empresa está obligada; consulta la Resolución 610 de 2026 en el Diario Oficial o Gestor Normativo antes de reemplazar la Resolución 2423 de 2018.',
  },
  {
    id: 'radioproteccion',
    date: '2018-02-22',
    severity: 'info',
    title: 'Protección radiológica: Resolución 482 de 2018',
    summary:
      'Reglamenta el uso de equipos generadores de radiación ionizante y los requisitos de protección radiológica, licencias, dosimetría y vigilancia médica.',
    norm: 'Resolución 482 de 2018',
    sourceUrl:
      'https://www.minsalud.gov.co/sites/rid/Lists/BibliotecaDigital/RIDE/DE/DIJ/resolucion-482-de-2018.pdf',
    action:
      'Revisa el programa de protección radiológica, las autorizaciones y la dosimetría del personal expuesto.',
  },
  {
    id: 'normas-conexas-movilidad-ambiente-mascotas',
    date: '2021-12-30',
    severity: 'info',
    title:
      'Normas conexas de movilidad, ambiente y mascotas: bicicleta, árboles y bienestar animal',
    summary:
      'La Ley 1811 de 2016 incentiva la bicicleta; la Ley 2173 de 2021 promueve la siembra de árboles; la Ley 2054 de 2020 regula el bienestar animal. No son normas SST específicas, pero pueden formar parte de las políticas de bienestar y sostenibilidad.',
    norm: 'Ley 1811 de 2016, Ley 2173 de 2021 y Ley 2054 de 2020',
    sourceUrl:
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=259596',
    action:
      'Si la empresa implementa estos programas, documenta las reglas de movilidad, siembra y tenencia de mascotas.',
  },
  {
    id: 'retie-40284-2026',
    date: '2026-06-23',
    severity: 'warning',
    title: 'RETIE vigente: Resolución 40284 de 2026',
    summary:
      'Actualiza el Reglamento Técnico de Instalaciones Eléctricas (RETIE) y sus libros 1 a 4. Aplica a instalaciones, productos y evaluaciones de conformidad eléctrica.',
    norm: 'Resolución 40284 de 2026',
    sourceUrl:
      'https://www.minenergia.gov.co/documents/16522/Resolucion-40284-23062026-compilada.pdf',
    action:
      'Revisa licencias, certificados RETIE, permisos de trabajo y mantenimiento eléctrico.',
  },
];

/**
 * Agrupa el catálogo por norma: una sola entrada por norma, con todos sus
 * artículos/requisitos disponibles sin repetir la norma en la lista.
 */
export function groupSstLegalCatalogByNorm(
  items: SstLegalCatalogItem[] = SST_LEGAL_CATALOG,
): SstLegalCatalogNorm[] {
  const groups = new Map<string, SstLegalCatalogItem[]>();
  for (const item of items) {
    const key = item.norm.trim().toLocaleLowerCase('es');
    const current = groups.get(key);
    if (current) current.push(item);
    else groups.set(key, [item]);
  }
  return Array.from(groups.values()).map((group) => {
    if (group.length === 1) {
      return { ...group[0], requirementCount: 1 };
    }
    const primary = group.find((item) => item.base) ?? group[0];
    const uniqueArticles = Array.from(
      new Set(group.map((item) => item.article)),
    );
    return {
      ...primary,
      article:
        uniqueArticles.length > 1
          ? `${primary.article} · ${group.length} requisitos`
          : primary.article,
      base: group.some((item) => item.base),
      tags: Array.from(new Set(group.flatMap((item) => item.tags ?? []))),
      requirementCount: group.length,
      requirements: group.map((item) => ({
        article: item.article,
        requirement: item.requirement,
      })),
    };
  });
}

export const SST_LEGAL_CATALOG_NORMS: SstLegalCatalogNorm[] =
  groupSstLegalCatalogByNorm();
