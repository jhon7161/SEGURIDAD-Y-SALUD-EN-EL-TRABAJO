import { STANDARD_BY_CODE } from './standardDefinitions.generated';

export type SstComponentId =
  | '01'
  | '02'
  | '03'
  | '04'
  | '05'
  | '06'
  | '07'
  | '08'
  | '09'
  | '10';

export interface SstComponentItemDefinition {
  key: string;
  label: string;
  description: string;
  /** Ruta existente del módulo. Si no se define, se abre standardCode. */
  route?: string;
  /** Estándar que abre el ítem cuando no tiene módulo propio. */
  standardCode?: string;
  /** Códigos que alimentan el estado y la fecha compromiso del ítem. */
  codes?: string[];
}

export interface SstComponentDefinition {
  id: SstComponentId;
  name: string;
  shortName: string;
  description: string;
  icon: string;
  color: string;
  /** Códigos oficiales cuyo componente principal es este. */
  standards: string[];
  items: SstComponentItemDefinition[];
}

export interface SstSharedStandardLink {
  code: string;
  primaryComponent: SstComponentId;
  sharedWith: SstComponentId[];
  reason: string;
}

export const SST_COMPONENTS: SstComponentDefinition[] = [
  {
    id: '01',
    name: 'Direccionamiento y gobierno del SG-SST',
    shortName: 'Direccionamiento y gobierno',
    description:
      'Política, objetivos, responsable del sistema, asignación de responsabilidades, recursos, afiliación a riesgos laborales y curso de 50 horas.',
    icon: '🏛️',
    color: '#2563eb',
    standards: ['1.1.1', '1.1.2', '1.1.3', '1.1.4', '1.2.3', '2.1.1', '2.2.1'],
    items: [
      {
        key: 'politica',
        label: 'Política de SST',
        description: 'Política firmada, comunicada y divulgada con acuses.',
        standardCode: '2.1.1',
        codes: ['2.1.1'],
      },
      {
        key: 'objetivos',
        label: 'Objetivos del SG-SST',
        description: 'Objetivos medibles con indicador, meta y responsable.',
        standardCode: '2.2.1',
        codes: ['2.2.1'],
      },
      {
        key: 'responsable',
        label: 'Responsable del SG-SST',
        description: 'Designación, licencia y curso vigente del responsable.',
        standardCode: '1.1.1',
        codes: ['1.1.1'],
      },
      {
        key: 'responsabilidades',
        label: 'Asignación de responsabilidades',
        description: 'Niveles, cargos y procesos con responsabilidades en SST.',
        standardCode: '1.1.2',
        codes: ['1.1.2'],
      },
      {
        key: 'recursos',
        label: 'Asignación de recursos',
        description: 'Presupuesto aprobado, ejecución y recursos del sistema.',
        standardCode: '1.1.3',
        codes: ['1.1.3'],
      },
      {
        key: 'curso-50-horas',
        label: 'Curso de 50 horas y actualización',
        description: 'Formación obligatoria de los responsables del SG-SST.',
        standardCode: '1.2.3',
        codes: ['1.2.3'],
      },
      {
        key: 'afiliacion-arl',
        label: 'Afiliación al Sistema General de Riesgos Laborales',
        description: 'Afiliación de la empresa y de los trabajadores a la ARL.',
        route: '/app/afiliaciones',
        codes: ['1.1.4'],
      },
    ],
  },
  {
    id: '02',
    name: 'Planificación y cumplimiento legal',
    shortName: 'Planificación y cumplimiento legal',
    description:
      'Evaluación inicial, matriz legal, plan de trabajo anual, metas, cronograma y seguimiento.',
    icon: '🗓️',
    color: '#0d9488',
    standards: ['2.3.1', '2.4.1', '2.5.1', '2.7.1'],
    items: [
      {
        key: 'evaluacion-inicial',
        label: 'Evaluación inicial',
        description: 'Diagnóstico integral por ciclos PHVA y línea base de brechas.',
        standardCode: '2.3.1',
        codes: ['2.3.1'],
      },
      {
        key: 'matriz-legal',
        label: 'Matriz legal',
        description: 'Requisitos legales aplicables y seguimiento de cumplimiento.',
        standardCode: '2.7.1',
        codes: ['2.7.1'],
      },
      {
        key: 'plan-anual',
        label: 'Plan de Trabajo Anual',
        description: 'Actividades, metas, cronograma, responsables y presupuesto.',
        standardCode: '2.4.1',
        codes: ['2.4.1'],
      },
      {
        key: 'archivo-documental',
        label: 'Archivo y retención documental',
        description: 'Organización, custodia y retención de documentos del SG-SST.',
        standardCode: '2.5.1',
        codes: ['2.5.1'],
      },
    ],
  },
  {
    id: '03',
    name: 'Capacitación y competencias',
    shortName: 'Capacitación y competencias',
    description:
      'Diagnóstico de necesidades, plan de capacitación, inducción, reinducción, formación y evaluación de aprendizaje.',
    icon: '🎓',
    color: '#3b82f6',
    standards: ['1.2.1', '1.2.2'],
    items: [
      {
        key: 'plan-capacitacion',
        label: 'Diagnóstico de necesidades y plan de capacitación',
        description: 'Programa anual, temas, poblaciones, asistencia y evaluación.',
        route: '/app/sst/mejora?type=capacitacion',
        codes: ['1.2.1'],
      },
      {
        key: 'programa-promocion',
        label: 'Programa de promoción y prevención',
        description: 'Contenidos y actividades de promoción y prevención en SST.',
        standardCode: '1.2.1',
        codes: ['1.2.1'],
      },
      {
        key: 'induccion',
        label: 'Inducción y reinducción',
        description: 'Cursos, asistencia, certificados y evaluación de aprendizaje.',
        route: '/app/sst/personas/induccion',
        codes: ['1.2.2'],
      },
      {
        key: 'curso-50-horas',
        label: 'Curso de 50 horas y competencias',
        description: 'Formación acreditada de los responsables del SG-SST.',
        standardCode: '1.2.3',
        codes: ['1.2.3'],
      },
    ],
  },
  {
    id: '04',
    name: 'Participación y comités',
    shortName: 'Participación y comités',
    description:
      'COPASST, Comité de Convivencia Laboral, elecciones, actas, reuniones, comunicaciones y autorreportes.',
    icon: '👥',
    color: '#7c3aed',
    standards: ['1.1.6', '1.1.7', '1.1.8', '2.8.1'],
    items: [
      {
        key: 'copasst-conformacion',
        label: 'Conformación COPASST',
        description: 'Elección, conformación y vigencia del COPASST o Vigía.',
        standardCode: '1.1.6',
        codes: ['1.1.6'],
      },
      {
        key: 'copasst-capacitacion',
        label: 'Capacitación COPASST',
        description: 'Formación de los integrantes del COPASST.',
        standardCode: '1.1.7',
        codes: ['1.1.7'],
      },
      {
        key: 'convivencia',
        label: 'Comité de Convivencia Laboral',
        description: 'Conformación y funcionamiento del Comité de Convivencia.',
        standardCode: '1.1.8',
        codes: ['1.1.8'],
      },
      {
        key: 'comites',
        label: 'Elecciones, actas y reuniones',
        description: 'Reuniones, actas, compromisos y elecciones de los comités.',
        route: '/app/comites',
        codes: ['1.1.6', '1.1.8'],
      },
      {
        key: 'comunicacion',
        label: 'Comunicaciones y autorreportes',
        description: 'Canales, reportes de trabajadores y casos por áreas.',
        route: '/app/sst/comunicacion',
        codes: ['2.8.1'],
      },
    ],
  },
  {
    id: '05',
    name: 'Gestión de la salud y vigilancia epidemiológica',
    shortName: 'Gestión de la salud y vigilancia epidemiológica',
    description:
      'Exámenes médicos, perfil sociodemográfico, personal expuesto, mediciones ambientales, batería de riesgo psicosocial, programas de vigilancia epidemiológica, restricciones médicas y ausentismo.',
    icon: '🩺',
    color: '#1d4ed8',
    standards: [
      '1.1.5',
      '3.1.1',
      '3.1.2',
      '3.1.3',
      '3.1.4',
      '3.1.5',
      '3.1.6',
      '3.1.7',
      '3.1.8',
      '3.1.9',
      '3.3.6',
      '4.1.4',
    ],
    items: [
      {
        key: 'examenes-medicos',
        label: 'Exámenes médicos ocupacionales',
        description: 'Exámenes de ingreso, periódicos, egreso y custodia.',
        route: '/app/sst/salud?seccion=emo',
        codes: ['3.1.3', '3.1.4', '3.1.5'],
      },
      {
        key: 'perfil-sociodemografico',
        label: 'Perfil sociodemográfico',
        description: 'Caracterización de la población y condiciones de salud.',
        route: '/app/sst/salud?seccion=sociodemografico',
        codes: ['3.1.1'],
      },
      {
        key: 'personal-expuesto',
        label: 'Personal expuesto a peligros',
        description: 'Trabajadores de alto riesgo, mediciones y pensión especial.',
        standardCode: '1.1.5',
        codes: ['1.1.5'],
      },
      {
        key: 'mediciones-ambientales',
        label: 'Mediciones ambientales',
        description: 'Mediciones químicas, físicas y biológicas compartidas con 06.',
        standardCode: '4.1.4',
        codes: ['4.1.4'],
      },
      {
        key: 'bateria-psicosocial',
        label: 'Batería de riesgo psicosocial',
        description: 'Aplicación, resultados agregados y plan de intervención.',
        route: '/app/sst/salud?seccion=sve&program=psicosocial',
      },
      {
        key: 'programas-sve',
        label: 'Programas de vigilancia epidemiológica',
        description: 'SVE visual, cardiovascular, osteomuscular y psicosocial.',
        route: '/app/sst/salud?seccion=sve',
      },
      {
        key: 'restricciones',
        label: 'Restricciones y recomendaciones médicas',
        description: 'Seguimiento de recomendaciones y reubicación laboral.',
        route: '/app/sst/salud?seccion=reubicaciones',
        codes: ['3.1.6'],
      },
      {
        key: 'ausentismo',
        label: 'Ausentismo laboral',
        description: 'Ausentismo por causa médica y análisis de tendencias.',
        standardCode: '3.3.6',
        codes: ['3.3.6'],
      },
      {
        key: 'promocion',
        label: 'Promoción y prevención',
        description: 'Actividades de medicina del trabajo y promoción de la salud.',
        standardCode: '3.1.2',
        codes: ['3.1.2'],
      },
      {
        key: 'diagnostico-salud',
        label: 'Diagnóstico de condiciones de salud',
        description: 'Descripción sociodemográfica y diagnóstico de condiciones de salud.',
        standardCode: '3.1.1',
        codes: ['3.1.1'],
      },
    ],
  },
  {
    id: '06',
    name: 'Gestión de peligros y riesgos',
    shortName: 'Peligros y riesgos',
    description:
      'Matriz de peligros, evaluación de riesgos, controles, inspecciones, elementos de protección personal y mediciones de exposición.',
    icon: '⛑️',
    color: '#d97706',
    standards: [
      '4.1.1',
      '4.1.2',
      '4.1.3',
      '4.2.1',
      '4.2.2',
      '4.2.3',
      '4.2.4',
      '4.2.5',
      '4.2.6',
    ],
    items: [
      {
        key: 'matriz-peligros',
        label: 'Matriz de peligros y valoración de riesgos',
        description: 'Metodología GTC 45 e identificación de peligros por proceso.',
        route: '/app/sst/riesgos',
        codes: ['4.1.1', '4.1.2'],
      },
      {
        key: 'sustancias',
        label: 'Sustancias carcinógenas o de toxicidad aguda',
        description: 'Identificación y control de sustancias prioritarias.',
        standardCode: '4.1.3',
        codes: ['4.1.3'],
      },
      {
        key: 'mediciones-exposicion',
        label: 'Mediciones de exposición',
        description: 'Evidencia compartida con el componente 05.',
        standardCode: '4.1.4',
        codes: ['4.1.4'],
      },
      {
        key: 'controles',
        label: 'Medidas de prevención y control',
        description: 'Eliminación, sustitución, ingeniería, administrativas y EPP.',
        standardCode: '4.2.1',
        codes: ['4.2.1'],
      },
      {
        key: 'verificacion',
        label: 'Verificación de medidas por los trabajadores',
        description: 'Comprobación de la implementación y efectividad de controles.',
        standardCode: '4.2.2',
        codes: ['4.2.2'],
      },
      {
        key: 'protocolos',
        label: 'Procedimientos, instructivos y protocolos',
        description: 'Documentos operativos para ejecutar los controles.',
        standardCode: '4.2.3',
        codes: ['4.2.3'],
      },
      {
        key: 'inspecciones',
        label: 'Inspecciones sistemáticas',
        description: 'Inspecciones a instalaciones, maquinaria y equipos.',
        route: '/app/sst/inspecciones',
        codes: ['4.2.4'],
      },
      {
        key: 'mantenimiento',
        label: 'Mantenimiento periódico',
        description: 'Mantenimiento de instalaciones, equipos, máquinas y herramientas.',
        standardCode: '4.2.5',
        codes: ['4.2.5'],
      },
      {
        key: 'epp',
        label: 'Entrega de EPP y verificación con contratistas',
        description: 'Entrega, aceptación, inspección y verificación de EPP.',
        route: '/app/sst/operacion/epp?tab=deliver',
        codes: ['4.2.6'],
      },
    ],
  },
  {
    id: '07',
    name: 'Gestión de accidentes y enfermedades laborales',
    shortName: 'Accidentes y enfermedades',
    description:
      'Reportes, investigaciones, análisis de causas, seguimiento y acciones derivadas.',
    icon: '🚑',
    color: '#dc2626',
    standards: ['3.2.1', '3.2.2', '3.2.3'],
    items: [
      {
        key: 'reporte-atel',
        label: 'Reporte de accidentes y enfermedades laborales',
        description: 'Registro de accidentes de trabajo y enfermedades laborales.',
        standardCode: '3.2.1',
        codes: ['3.2.1'],
      },
      {
        key: 'investigacion',
        label: 'Investigación de incidentes, accidentes y enfermedades',
        description: 'Investigación AT/EL, análisis de causas y seguimiento.',
        route: '/app/sst/mejora?type=atel',
        codes: ['3.2.2'],
      },
      {
        key: 'analisis-estadistico',
        label: 'Registro y análisis estadístico de AT/EL',
        description: 'Consolidado y análisis de eventos de origen laboral.',
        standardCode: '3.2.3',
        codes: ['3.2.3'],
      },
      {
        key: 'acciones-atel',
        label: 'Acciones derivadas de investigaciones',
        description: 'Acciones de mejora originadas en investigaciones AT/EL.',
        standardCode: '7.1.3',
        codes: ['7.1.3'],
      },
    ],
  },
  {
    id: '08',
    name: 'Preparación y respuesta ante emergencias',
    shortName: 'Emergencias',
    description:
      'Análisis de amenazas, plan de emergencias, brigadas, dotación, capacitación y simulacros.',
    icon: '🚨',
    color: '#e11d48',
    standards: ['5.1.1', '5.1.2'],
    items: [
      {
        key: 'plan-emergencias',
        label: 'Plan de prevención y respuesta ante emergencias',
        description: 'Análisis de amenazas, inventario y plan de respuesta.',
        standardCode: '5.1.1',
        codes: ['5.1.1'],
      },
      {
        key: 'brigada',
        label: 'Brigada de prevención y respuesta',
        description: 'Conformación, capacitación y dotación de la brigada.',
        standardCode: '5.1.2',
        codes: ['5.1.2'],
      },
      {
        key: 'recursos-emergencia',
        label: 'Recursos, dotación, capacitación y simulacros',
        description: 'Extintores, botiquines, camillas, líneas y simulacros.',
        route: '/app/sst/emergencias',
        codes: ['5.1.1', '5.1.2'],
      },
    ],
  },
  {
    id: '09',
    name: 'Gestión de contratistas, compras y cambios',
    shortName: 'Contratistas, compras y cambios',
    description:
      'Selección y evaluación de contratistas, adquisiciones, requisitos de SST y gestión del cambio.',
    icon: '🤝',
    color: '#4338ca',
    standards: ['2.9.1', '2.10.1', '2.11.1'],
    items: [
      {
        key: 'compras',
        label: 'Compras y adquisiciones',
        description: 'Identificación de necesidades y criterios de SST para compras.',
        standardCode: '2.9.1',
        codes: ['2.9.1'],
      },
      {
        key: 'proveedores',
        label: 'Proveedores y contratistas',
        description: 'Evaluación, selección, contratos y verificación legal.',
        standardCode: '2.10.1',
        codes: ['2.10.1'],
      },
      {
        key: 'gestion-cambio',
        label: 'Gestión del cambio',
        description: 'Evaluación de cambios en procesos, instalaciones y productos.',
        standardCode: '2.11.1',
        codes: ['2.11.1'],
      },
      {
        key: 'verificacion-contratistas',
        label: 'Verificación de EPP con contratistas',
        description: 'Evidencia compartida con el componente 06.',
        standardCode: '4.2.6',
        codes: ['4.2.6'],
      },
    ],
  },
  {
    id: '10',
    name: 'Evaluación y mejoramiento continuo',
    shortName: 'Evaluación y mejora',
    description:
      'Indicadores, auditorías, revisión por la dirección, hallazgos, acciones correctivas y planes de mejora.',
    icon: '📈',
    color: '#6d28d9',
    standards: [
      '2.6.1',
      '3.3.1',
      '3.3.2',
      '3.3.3',
      '3.3.4',
      '3.3.5',
      '6.1.1',
      '6.1.2',
      '6.1.3',
      '6.1.4',
      '7.1.1',
      '7.1.2',
      '7.1.3',
      '7.1.4',
    ],
    items: [
      {
        key: 'definicion-indicadores',
        label: 'Definición de indicadores del SG-SST',
        description: 'Metas, periodicidad, responsables y fórmulas de indicadores.',
        standardCode: '6.1.1',
        codes: ['6.1.1'],
      },
      {
        key: 'auditoria',
        label: 'Auditoría anual y planificación con COPASST',
        description: 'Auditoría anual y planificación de auditorías con el COPASST.',
        route: '/app/sst?seccion=auditoria',
        codes: ['6.1.2', '6.1.4'],
      },
      {
        key: 'revision-direccion',
        label: 'Revisión por la alta dirección',
        description: 'Revisión de resultados, decisiones y compromisos de mejora.',
        standardCode: '6.1.3',
        codes: ['6.1.3'],
      },
      {
        key: 'acciones-preventivas',
        label: 'Acciones preventivas y correctivas',
        description: 'Acciones originadas en hallazgos, inspecciones e indicadores.',
        standardCode: '7.1.1',
        codes: ['7.1.1'],
      },
      {
        key: 'acciones-revision',
        label: 'Acciones de mejora por revisión de la alta dirección',
        description: 'Compromisos derivados de la revisión gerencial.',
        standardCode: '7.1.2',
        codes: ['7.1.2'],
      },
      {
        key: 'acciones-atel',
        label: 'Acciones de mejora por investigaciones AT/EL',
        description: 'Acciones derivadas de investigaciones de AT/EL.',
        standardCode: '7.1.3',
        codes: ['7.1.3'],
      },
      {
        key: 'plan-mejoramiento',
        label: 'Plan de mejoramiento',
        description: 'Consolidado de acciones, seguimiento y verificación de eficacia.',
        standardCode: '7.1.4',
        codes: ['7.1.4'],
      },
      {
        key: 'rendicion-cuentas',
        label: 'Rendición de cuentas',
        description: 'Resultados del SG-SST presentados a la alta dirección y trabajadores.',
        standardCode: '2.6.1',
        codes: ['2.6.1'],
      },
    ],
  },
];

const PRIMARY_COMPONENT_BY_CODE = new Map<string, SstComponentId>();
for (const component of SST_COMPONENTS) {
  for (const code of component.standards) {
    PRIMARY_COMPONENT_BY_CODE.set(code, component.id);
  }
}

const SHARED_STANDARD_DEFINITIONS: Record<
  string,
  { components: SstComponentId[]; reason: string }
> = {
  '1.1.7': {
    components: ['03'],
    reason: 'Capacitación del COPASST como evidencia de competencias.',
  },
  '1.2.3': {
    components: ['03'],
    reason: 'Curso de 50 horas como formación acreditada del responsable.',
  },
  '2.4.1': {
    components: ['10'],
    reason: 'El plan anual es la fuente del seguimiento y la mejora.',
  },
  '2.6.1': {
    components: ['01'],
    reason: 'Rendición de cuentas como mecanismo de gobierno.',
  },
  '3.2.2': {
    components: ['06', '10'],
    reason: 'La investigación AT/EL aporta controles y acciones correctivas.',
  },
  '3.2.3': {
    components: ['10'],
    reason: 'El análisis estadístico AT/EL alimenta los indicadores.',
  },
  '3.3.1': {
    components: ['07'],
    reason: 'Indicador de accidentalidad asociado a AT/EL.',
  },
  '3.3.2': {
    components: ['07'],
    reason: 'Indicador de severidad asociado a AT/EL.',
  },
  '3.3.3': {
    components: ['07'],
    reason: 'Indicador de mortalidad asociado a AT/EL.',
  },
  '3.3.4': {
    components: ['07'],
    reason: 'Indicador de prevalencia de enfermedad laboral.',
  },
  '3.3.5': {
    components: ['07'],
    reason: 'Indicador de incidencia de enfermedad laboral.',
  },
  '3.3.6': {
    components: ['10'],
    reason: 'Indicador de ausentismo para seguimiento y evaluación.',
  },
  '4.1.4': {
    components: ['06'],
    reason: 'Mediciones ambientales y de exposición para peligros y riesgos.',
  },
  '4.2.4': {
    components: ['10'],
    reason: 'Hallazgos de inspecciones alimentan acciones de mejora.',
  },
  '4.2.6': {
    components: ['09'],
    reason: 'Verificación de EPP con contratistas y terceros.',
  },
  '6.1.4': {
    components: ['04'],
    reason: 'Auditorías planificadas con participación del COPASST.',
  },
  '7.1.3': {
    components: ['07'],
    reason: 'Acciones derivadas de investigaciones de AT/EL.',
  },
  '7.1.4': {
    components: ['07'],
    reason: 'El plan de mejoramiento consolida acciones de AT/EL.',
  },
};

export const SST_SHARED_STANDARD_LINKS: SstSharedStandardLink[] = Object.entries(
  SHARED_STANDARD_DEFINITIONS,
).map(([code, value]) => ({
  code,
  primaryComponent: PRIMARY_COMPONENT_BY_CODE.get(code) ?? '01',
  sharedWith: value.components,
  reason: value.reason,
}));

export const SST_COMPONENT_BY_ID = Object.fromEntries(
  SST_COMPONENTS.map((component) => [component.id, component]),
) as Record<SstComponentId, SstComponentDefinition>;

export function isSstComponentId(
  value: string | null | undefined,
): value is SstComponentId {
  return Boolean(value && value in SST_COMPONENT_BY_ID);
}

export function componentItemTarget(
  item: SstComponentItemDefinition,
  standardHref: (code: string, year: number) => string,
  year: number,
): string {
  if (item.route) return item.route;
  const code = item.standardCode ?? item.codes?.[0];
  return code ? standardHref(code, year) : '/app/sst?seccion=mapa';
}

export function getComponentIncomingSharedStandards(
  componentId: SstComponentId,
): SstSharedStandardLink[] {
  return SST_SHARED_STANDARD_LINKS.filter(
    (link) => link.sharedWith.includes(componentId),
  );
}

export function getComponentOutgoingSharedLinks(
  component: SstComponentDefinition,
): SstSharedStandardLink[] {
  return SST_SHARED_STANDARD_LINKS.filter(
    (link) =>
      component.standards.includes(link.code) &&
      link.sharedWith.length > 0,
  );
}

/**
 * Verifica que el catálogo esté completo y sin ambigüedades:
 * - 60 estándares oficiales con un único componente principal.
 * - Componentes relacionados existentes y distintos del principal.
 * - Ítems internos con destino único dentro de cada componente.
 */
export function validateSstComponentsCatalog(): string[] {
  const errors: string[] = [];
  const totalOfficial = STANDARD_BY_CODE.size;
  if (SST_COMPONENTS.length !== 10) {
    errors.push(`Se esperaban 10 componentes y hay ${SST_COMPONENTS.length}.`);
  }

  const seenCodes = new Map<string, SstComponentId>();
  for (const component of SST_COMPONENTS) {
    const targetKeys = new Set<string>();
    for (const code of component.standards) {
      if (!STANDARD_BY_CODE.has(code)) {
        errors.push(`Componente ${component.id}: código inexistente ${code}.`);
        continue;
      }
      const previous = seenCodes.get(code);
      if (previous) {
        errors.push(
          `Estándar ${code} repetido como principal en ${previous} y ${component.id}.`,
        );
      }
      seenCodes.set(code, component.id);
    }
    for (const item of component.items) {
      if (!item.label.trim()) {
        errors.push(`Componente ${component.id}: ítem sin etiqueta (${item.key}).`);
      }
      const itemCodes = item.codes ?? [];
      for (const code of itemCodes) {
        if (!STANDARD_BY_CODE.has(code)) {
          errors.push(
            `Componente ${component.id}: ítem ${item.key} referencia código inexistente ${code}.`,
          );
        }
      }
      if (item.standardCode && !STANDARD_BY_CODE.has(item.standardCode)) {
        errors.push(
          `Componente ${component.id}: ítem ${item.key} abre código inexistente ${item.standardCode}.`,
        );
      }
      const targetKey = item.route
        ? `route:${item.route}`
        : `standard:${item.standardCode ?? itemCodes[0] ?? ''}`;
      if (!item.route && !item.standardCode && itemCodes.length === 0) {
        errors.push(`Componente ${component.id}: ítem ${item.key} sin destino.`);
      }
      if (targetKeys.has(targetKey)) {
        errors.push(
          `Componente ${component.id}: destino repetido ${targetKey} en ítems.`,
        );
      }
      targetKeys.add(targetKey);
    }
  }

  const officialCodes = [...STANDARD_BY_CODE.keys()];
  for (const code of officialCodes) {
    if (!seenCodes.has(code)) {
      errors.push(`Estándar oficial ${code} sin componente principal.`);
    }
  }
  if (seenCodes.size !== totalOfficial) {
    errors.push(
      `Se esperaban ${totalOfficial} estándares principales y hay ${seenCodes.size}.`,
    );
  }
  for (const [code] of seenCodes) {
    if (!STANDARD_BY_CODE.has(code)) {
      errors.push(`Código no oficial asignado: ${code}.`);
    }
  }

  for (const link of SST_SHARED_STANDARD_LINKS) {
    if (!STANDARD_BY_CODE.has(link.code)) {
      errors.push(`Relación compartida con código inexistente ${link.code}.`);
    }
    const primary = seenCodes.get(link.code);
    if (!primary) {
      errors.push(`Relación compartida sin componente principal ${link.code}.`);
    }
    if (link.sharedWith.length === 0) {
      errors.push(`Relación compartida sin componentes destino ${link.code}.`);
    }
    for (const target of link.sharedWith) {
      if (!(target in SST_COMPONENT_BY_ID)) {
        errors.push(`Relación ${link.code}: componente inexistente ${target}.`);
      }
      if (target === primary) {
        errors.push(
          `Relación ${link.code}: componente destino igual al principal ${target}.`,
        );
      }
    }
  }

  return errors;
}
