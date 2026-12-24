export interface DocumentaryRequirement {
  id: string;
  number: number;
  title: string;
  legalText: string;
  standardCodes: string[];
}

export interface RetentionRequirement {
  number: number;
  title: string;
  description: string;
}

export interface DocumentaryLegalNote {
  title: string;
  text: string;
}

/**
 * Documentos mínimos que el empleador debe mantener disponibles y actualizados
 * conforme al artículo 2.2.4.6.12 del Decreto 1072 de 2015.
 */
export const REQUIRED_DOCUMENTS: DocumentaryRequirement[] = [
  {
    id: 'documento-1',
    number: 1,
    title: 'Política y objetivos de SST firmados por el empleador',
    legalText:
      'La política y los objetivos de la empresa en materia de seguridad y salud en el trabajo (SST), firmados por el empleador.',
    standardCodes: ['2.1.1', '2.2.1'],
  },
  {
    id: 'documento-2',
    number: 2,
    title: 'Responsabilidades asignadas para el SG-SST',
    legalText:
      'Las responsabilidades asignadas para la implementación y mejora continua del Sistema de Gestión de la Seguridad y Salud en el Trabajo (SG-SST).',
    standardCodes: ['1.1.2'],
  },
  {
    id: 'documento-3',
    number: 3,
    title: 'Identificación anual de peligros y valoración de riesgos',
    legalText:
      'La identificación anual de peligros y la evaluación y valoración de los riesgos.',
    standardCodes: ['4.1.1', '4.1.2'],
  },
  {
    id: 'documento-4',
    number: 4,
    title: 'Informe de condiciones de salud y perfil sociodemográfico',
    legalText:
      'El informe de las condiciones de salud, junto con el perfil sociodemográfico de la población trabajadora y según los lineamientos de los programas de vigilancia epidemiológica en concordancia con los riesgos existentes en la organización.',
    standardCodes: ['3.1.1', '3.1.2'],
  },
  {
    id: 'documento-5',
    number: 5,
    title: 'Plan de trabajo anual en SST firmado',
    legalText:
      'El plan de trabajo anual en seguridad y salud en el trabajo (SST) de la empresa, firmado por el empleador y el responsable del Sistema de Gestión de la Seguridad y Salud en el Trabajo (SG-SST).',
    standardCodes: ['2.4.1'],
  },
  {
    id: 'documento-6',
    number: 6,
    title: 'Programa de capacitación anual y soportes',
    legalText:
      'El programa de capacitación anual en seguridad y salud en el trabajo (SST), así como su cumplimiento, incluyendo los soportes de inducción, reinducción y capacitaciones de los trabajadores dependientes, contratistas, cooperados y en misión.',
    standardCodes: ['1.2.1', '1.2.2'],
  },
  {
    id: 'documento-7',
    number: 7,
    title: 'Procedimientos e instructivos internos de SST',
    legalText:
      'Los procedimientos e instructivos internos de seguridad y salud en el trabajo.',
    standardCodes: ['4.2.3'],
  },
  {
    id: 'documento-8',
    number: 8,
    title: 'Registros de entrega de equipos y EPP',
    legalText:
      'Registros de entrega de equipos y elementos de protección personal.',
    standardCodes: ['4.2.6'],
  },
  {
    id: 'documento-9',
    number: 9,
    title: 'Entrega de protocolos, fichas técnicas e instructivos',
    legalText:
      'Registro de entrega de los protocolos de seguridad, de las fichas técnicas cuando aplique y demás instructivos internos de seguridad y salud en el trabajo.',
    standardCodes: ['4.2.3', '4.2.5'],
  },
  {
    id: 'documento-10',
    number: 10,
    title: 'Convocatoria, elección y conformación del COPASST o Vigía',
    legalText:
      'Los soportes de la convocatoria, elección y conformación del Comité Paritario de Seguridad y Salud en el Trabajo y las actas de sus reuniones, o la delegación del Vigía de Seguridad y Salud en el Trabajo y los soportes de sus actuaciones.',
    standardCodes: ['1.1.6', '1.1.7'],
  },
  {
    id: 'documento-11',
    number: 11,
    title: 'Reportes e investigaciones de incidentes, AT y EL',
    legalText:
      'Los reportes y las investigaciones de los incidentes, accidentes de trabajo y enfermedades laborales, de acuerdo con la normatividad vigente.',
    standardCodes: ['3.2.1', '3.2.2'],
  },
  {
    id: 'documento-12',
    number: 12,
    title: 'Amenazas, vulnerabilidad y planes de emergencia',
    legalText:
      'La identificación de las amenazas junto con la evaluación de la vulnerabilidad y sus correspondientes planes de prevención, preparación y respuesta ante emergencias.',
    standardCodes: ['5.1.1', '5.1.2'],
  },
  {
    id: 'documento-13',
    number: 13,
    title: 'Programas de vigilancia epidemiológica y mediciones',
    legalText:
      'Los programas de vigilancia epidemiológica de la salud de los trabajadores, incluidos los resultados de las mediciones ambientales y los perfiles de salud arrojados por los monitoreos biológicos, si esto último aplica según priorización de los riesgos. Si se cuenta con servicios de médico especialista en medicina laboral o del trabajo, se debe tener documentado lo anterior y los resultados individuales de los monitoreos biológicos.',
    standardCodes: ['4.1.4', '3.1.4'],
  },
  {
    id: 'documento-14',
    number: 14,
    title: 'Formatos de inspecciones a instalaciones, máquinas o equipos',
    legalText:
      'Formatos de registros de las inspecciones a las instalaciones, máquinas o equipos ejecutadas.',
    standardCodes: ['4.2.4'],
  },
  {
    id: 'documento-15',
    number: 15,
    title: 'Matriz legal actualizada',
    legalText:
      'La matriz legal actualizada que contemple las normas del Sistema General de Riesgos Laborales que le aplican a la empresa.',
    standardCodes: ['2.7.1'],
  },
  {
    id: 'documento-16',
    number: 16,
    title: 'Evidencias de control de riesgos prioritarios',
    legalText:
      'Evidencias de las gestiones adelantadas para el control de los riesgos prioritarios.',
    standardCodes: ['4.2.1', '4.2.2'],
  },
];

/**
 * Registros con conservación mínima de veinte (20) años contados desde el
 * cese de la relación laboral, artículo 2.2.4.6.13.
 */
export const RETENTION_20_YEARS: RetentionRequirement[] = [
  {
    number: 1,
    title: 'Perfiles epidemiológicos y conceptos de exámenes',
    description:
      'Resultados de los perfiles epidemiológicos de salud de los trabajadores y conceptos de los exámenes de ingreso, periódicos y de retiro, cuando la empresa no cuente con servicios de médico especialista en áreas afines a la seguridad y salud en el trabajo.',
  },
  {
    number: 2,
    title: 'Exámenes y exámenes complementarios con médico especialista',
    description:
      'Cuando la empresa cuente con médico especialista en áreas afines, resultados de exámenes de ingreso, periódicos y de egreso, y resultados de exámenes complementarios como paraclínicos, pruebas de monitoreo biológico, audiometrías, espirometrías, radiografías de tórax y demás exámenes para monitorear efectos de la exposición a peligros y riesgos; su reserva y custodia está a cargo del médico correspondiente.',
  },
  {
    number: 3,
    title: 'Mediciones y monitoreo de ambientes de trabajo',
    description:
      'Resultados de mediciones y monitoreo a los ambientes de trabajo, como resultado de los programas de vigilancia y control de los peligros y riesgos en seguridad y salud en el trabajo.',
  },
  {
    number: 4,
    title: 'Registros de capacitación y entrenamiento',
    description:
      'Registros de las actividades de capacitación, formación y entrenamiento en seguridad y salud en el trabajo.',
  },
  {
    number: 5,
    title: 'Suministro de EPP',
    description:
      'Registro del suministro de elementos y equipos de protección personal.',
  },
];

export const REQUIRED_DOCUMENTS_PARAGRAPHS: DocumentaryLegalNote[] = [
  {
    title: 'Parágrafo 1 · Formatos y custodia',
    text: 'Los documentos pueden existir en papel, disco magnético, óptico o electrónico, fotografía, o una combinación de estos, y estar en custodia del responsable del desarrollo del SG-SST.',
  },
  {
    title: 'Parágrafo 2 · Claridad, revisión y difusión',
    text: 'La documentación del SG-SST debe estar redactada de manera clara y entendible para quienes deben aplicarla o consultarla, revisarse y actualizarse cuando sea necesario, difundirse y ponerse a disposición de todos los trabajadores en los apartes que les compete.',
  },
  {
    title: 'Parágrafo 3 · Consulta y confidencialidad',
    text: 'El trabajador tiene derecho a consultar los registros relativos a su salud solicitándolo al médico responsable en la empresa, si lo tuviese, o a la institución prestadora de servicios de seguridad y salud en el trabajo que los efectuó. Se debe garantizar la confidencialidad de los documentos conforme a la normatividad legal vigente.',
  },
];

export const CONSERVATION_LEGAL_NOTES: DocumentaryLegalNote[] = [
  {
    title: 'Conservación controlada',
    text: 'El empleador debe conservar los registros y documentos que soportan el SG-SST de manera controlada, garantizando que sean legibles, fácilmente identificables y accesibles, protegidos contra daño, deterioro o pérdida. La conservación puede hacerse de forma electrónica cuando se garantice la preservación de la información.',
  },
  {
    title: 'Acceso y reserva',
    text: 'El responsable del SG-SST tendrá acceso a todos los documentos y registros, exceptuando el acceso a las historias clínicas ocupacionales de los trabajadores cuando no tenga perfil de médico especialista en seguridad y salud en el trabajo.',
  },
  {
    title: 'Otros documentos y archivo',
    text: 'Para los demás documentos y registros, el empleador debe elaborar y cumplir un sistema de archivo o retención documental según aplique, acorde con la normatividad vigente y las políticas de la empresa.',
  },
];
