export type SgsstFieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'date'
  | 'select'
  | 'checkbox';

export interface SgsstFieldDefinition {
  key: string;
  label: string;
  type: SgsstFieldType;
  required?: boolean;
  options?: string[];
  placeholder?: string;
  help?: string;
  column?: boolean;
}

export interface SgsstSectionDefinition {
  code: string;
  title: string;
  description: string;
  fields: SgsstFieldDefinition[];
}

export interface SgsstComponentDefinition {
  code: string;
  title: string;
  description: string;
  category: string;
  icon:
    | 'direction'
    | 'risks'
    | 'people'
    | 'health'
    | 'operations'
    | 'emergency'
    | 'compliance'
    | 'improvement';
  kind: 'functional' | 'service';
  sort_order: number;
  sync_key: string | null;
  sections: SgsstSectionDefinition[];
}

const TITLE: SgsstFieldDefinition = {
  key: 'title',
  label: 'Nombre del registro',
  type: 'text',
  required: true,
  column: true,
  placeholder: 'Escribe el nombre o la referencia principal',
};

const DESCRIPTION: SgsstFieldDefinition = {
  key: 'description',
  label: 'Descripción',
  type: 'textarea',
  placeholder: 'Describe el alcance, el contenido o el resultado esperado',
};

const RESPONSIBLE: SgsstFieldDefinition = {
  key: 'responsible',
  label: 'Responsable',
  type: 'text',
  column: true,
  placeholder: 'Nombre, cargo o área responsable',
};

const STATUS: SgsstFieldDefinition = {
  key: 'status',
  label: 'Estado',
  type: 'select',
  required: true,
  column: true,
  options: ['Pendiente', 'En proceso', 'Completado', 'Vencido', 'No aplica'],
};

const START_DATE: SgsstFieldDefinition = {
  key: 'start_date',
  label: 'Fecha de inicio',
  type: 'date',
};

const DUE_DATE: SgsstFieldDefinition = {
  key: 'due_date',
  label: 'Fecha de vencimiento',
  type: 'date',
  column: true,
};

const EVIDENCE: SgsstFieldDefinition = {
  key: 'evidence',
  label: 'Evidencia o soporte',
  type: 'text',
  placeholder: 'Nombre del documento, acta, certificado o enlace interno',
};

const NOTES: SgsstFieldDefinition = {
  key: 'notes',
  label: 'Observaciones',
  type: 'textarea',
};

function section(
  code: string,
  title: string,
  description: string,
  extra: SgsstFieldDefinition[] = [],
  titleLabel = 'Nombre del registro',
): SgsstSectionDefinition {
  const fields: SgsstFieldDefinition[] = [
    { ...TITLE, label: titleLabel },
    DESCRIPTION,
    RESPONSIBLE,
    STATUS,
    START_DATE,
    DUE_DATE,
  ];
  for (const field of extra) {
    const existing = fields.findIndex((item) => item.key === field.key);
    if (existing >= 0) {
      fields[existing] = { ...fields[existing], ...field };
    } else {
      fields.push(field);
    }
  }
  fields.push(EVIDENCE, NOTES);
  return { code, title, description, fields };
}

export const SGSST_COMPONENTS: SgsstComponentDefinition[] = [
  {
    code: '01',
    title: 'Administración y gobierno del SG-SST',
    description:
      'Configuración general, política, objetivos, alcance, evaluación inicial, plan anual, presupuesto, responsables, rendición de cuentas y cierre del sistema.',
    category: 'Dirección',
    icon: 'direction',
    kind: 'functional',
    sort_order: 1,
    sync_key: null,
    sections: [
      section('configuracion', 'Configuración general', 'Parámetros, alcance y reglas de funcionamiento del SG-SST en la empresa.', [
        { key: 'version', label: 'Versión del sistema', type: 'text' },
        { key: 'scope', label: 'Alcance', type: 'textarea' },
        { key: 'approved_by', label: 'Aprobado por', type: 'text' },
      ]),
      section('politica', 'Política de Seguridad y Salud en el Trabajo', 'Política vigente, fecha, firma, divulgación y control de cambios.', [
        { key: 'policy_date', label: 'Fecha de la política', type: 'date' },
        { key: 'signed_by', label: 'Firmada por', type: 'text' },
        { key: 'communication_date', label: 'Fecha de divulgación', type: 'date' },
      ]),
      section('objetivos', 'Objetivos y metas', 'Objetivos medibles, indicador, meta, periodicidad y responsable.', [
        { key: 'indicator', label: 'Indicador', type: 'text' },
        { key: 'target', label: 'Meta', type: 'text' },
        { key: 'frequency', label: 'Periodicidad', type: 'select', options: ['Mensual', 'Trimestral', 'Semestral', 'Anual'] },
      ]),
      section('alcance', 'Alcance del SG-SST', 'Sedes, procesos, trabajadores y actividades cubiertas.', [
        { key: 'sites', label: 'Sedes cubiertas', type: 'textarea' },
        { key: 'processes', label: 'Procesos cubiertos', type: 'textarea' },
      ]),
      section('evaluacion_inicial', 'Evaluación inicial', 'Diagnóstico inicial, hallazgos y plan de intervención.', [
        { key: 'assessment_date', label: 'Fecha de evaluación', type: 'date' },
        { key: 'findings', label: 'Hallazgos', type: 'textarea' },
      ]),
      section('autoevaluacion', 'Autoevaluación de estándares mínimos', 'Resultado de la autoevaluación, puntaje, concepto y plan de acción.', [
        { key: 'year', label: 'Año', type: 'number' },
        { key: 'score', label: 'Puntaje', type: 'number' },
        { key: 'concept', label: 'Concepto', type: 'select', options: ['Cumple', 'Parcial', 'No cumple', 'No aplica'] },
      ]),
      section('plan_anual', 'Plan de trabajo anual', 'Actividades, responsables, cronograma, presupuesto y seguimiento.', [
        { key: 'year', label: 'Año', type: 'number' },
        { key: 'budget', label: 'Presupuesto', type: 'number' },
        { key: 'progress', label: 'Avance (%)', type: 'number' },
      ]),
      section('presupuesto', 'Presupuesto y recursos', 'Recursos aprobados, ejecutados y pendientes por rubro.', [
        { key: 'approved_amount', label: 'Presupuesto aprobado', type: 'number' },
        { key: 'executed_amount', label: 'Presupuesto ejecutado', type: 'number' },
        { key: 'rubro', label: 'Rubro', type: 'text' },
      ]),
      section('responsables', 'Responsables y cronograma', 'Designación de responsables por actividad, sede o proceso.', [
        { key: 'role', label: 'Rol o responsabilidad', type: 'text' },
        { key: 'site', label: 'Sede o proceso', type: 'text' },
      ]),
      section('rendicion', 'Rendición de cuentas', 'Informe de resultados, compromisos y presentación a la alta dirección.', [
        { key: 'report_date', label: 'Fecha de presentación', type: 'date' },
        { key: 'audience', label: 'Dirigido a', type: 'text' },
      ]),
      section('cierre', 'Cierre anual del SG-SST', 'Balance del periodo, resultados, lecciones aprendidas y plan del siguiente año.', [
        { key: 'year', label: 'Año', type: 'number' },
        { key: 'results', label: 'Resultados', type: 'textarea' },
      ]),
    ],
  },
  {
    code: '02',
    title: 'Gestión de empresas, sedes y centros de trabajo',
    description:
      'Estructura organizacional y territorial: empresa, información tributaria, actividad económica, sedes, centros de trabajo, áreas, procesos e instalaciones.',
    category: 'Organización',
    icon: 'operations',
    kind: 'functional',
    sort_order: 2,
    sync_key: 'sites',
    sections: [
      section('empresa', 'Datos de la empresa', 'Información legal, tributaria, actividad económica y clase de riesgo.', [
        { key: 'nit', label: 'NIT', type: 'text' },
        { key: 'economic_activity', label: 'Actividad económica', type: 'text' },
        { key: 'ciiu', label: 'Código CIIU', type: 'text' },
        { key: 'risk_class', label: 'Clase de riesgo', type: 'select', options: ['I', 'II', 'III', 'IV', 'V'] },
      ]),
      section('sedes', 'Sedes', 'Sedes registradas, dirección, ciudad, clase de riesgo y estado.', [
        { key: 'code', label: 'Código', type: 'text' },
        { key: 'address', label: 'Dirección', type: 'text' },
        { key: 'city', label: 'Ciudad', type: 'text' },
        { key: 'risk_class', label: 'Clase de riesgo', type: 'select', options: ['I', 'II', 'III', 'IV', 'V'] },
        { key: 'is_main', label: 'Sede principal', type: 'checkbox' },
      ], 'Nombre de la sede'),
      section('centros', 'Centros de trabajo', 'Centros, frentes u obras con ubicación y responsable.', [
        { key: 'site', label: 'Sede', type: 'text' },
        { key: 'center_type', label: 'Tipo de centro', type: 'text' },
      ]),
      section('areas', 'Áreas y procesos', 'Áreas, departamentos, procesos y subprocesos.', [
        { key: 'site', label: 'Sede', type: 'text' },
        { key: 'process', label: 'Proceso', type: 'text' },
      ], 'Nombre del área o proceso'),
      section('instalaciones', 'Instalaciones', 'Instalaciones físicas, uso, capacidad y condiciones de seguridad.', [
        { key: 'site', label: 'Sede', type: 'text' },
        { key: 'installation_type', label: 'Tipo de instalación', type: 'text' },
      ]),
      section('poblacion', 'Población por sede', 'Distribución de trabajadores y población expuesta por sede.', [
        { key: 'site', label: 'Sede', type: 'text' },
        { key: 'workers', label: 'Número de trabajadores', type: 'number' },
      ]),
      section('responsables', 'Responsables por sede', 'Responsable SST, responsable de sede y suplentes.', [
        { key: 'site', label: 'Sede', type: 'text' },
        { key: 'role', label: 'Rol', type: 'text' },
      ]),
      section('historial', 'Historial de cambios organizacionales', 'Cambios de sede, área, proceso, responsables o estructura.', [
        { key: 'change_type', label: 'Tipo de cambio', type: 'text' },
        { key: 'change_date', label: 'Fecha del cambio', type: 'date' },
      ]),
    ],
  },
  {
    code: '03',
    title: 'Gestión de trabajadores y población expuesta',
    description:
      'Consulta e integración de colaboradores, personal externo, cargos, exposición, grupos de exposición similar, población vulnerable y personal de alto riesgo.',
    category: 'Personas',
    icon: 'people',
    kind: 'functional',
    sort_order: 3,
    sync_key: 'employees',
    sections: [
      section('trabajadores', 'Trabajadores', 'Información de los trabajadores vinculados, cargo, área, sede y exposición.', [
        { key: 'document_number', label: 'Cédula', type: 'text' },
        { key: 'position', label: 'Cargo', type: 'text' },
        { key: 'area', label: 'Área', type: 'text' },
        { key: 'site', label: 'Sede', type: 'text' },
        { key: 'exposure', label: 'Exposición principal', type: 'textarea' },
      ], 'Nombre del trabajador'),
      section('externos', 'Personal externo', 'Contratistas, trabajadores cooperados, en misión, aprendices y temporales.', [
        { key: 'company', label: 'Empresa', type: 'text' },
        { key: 'document_number', label: 'Cédula', type: 'text' },
        { key: 'population_type', label: 'Tipo de población', type: 'select', options: ['Contratista', 'Cooperado', 'En misión', 'Aprendiz', 'Temporal', 'Otro'] },
        { key: 'position', label: 'Cargo', type: 'text' },
        { key: 'site', label: 'Sede', type: 'text' },
      ]),
      section('perfiles', 'Perfiles y cargos', 'Perfil ocupacional, funciones, competencias y riesgos del cargo.', [
        { key: 'position', label: 'Cargo', type: 'text' },
        { key: 'risks', label: 'Riesgos asociados', type: 'textarea' },
      ]),
      section('exposicion', 'Exposición a peligros', 'Peligros, tiempo y frecuencia de exposición por trabajador o grupo.', [
        { key: 'hazard', label: 'Peligro', type: 'text' },
        { key: 'exposure_level', label: 'Nivel de exposición', type: 'select', options: ['Bajo', 'Medio', 'Alto', 'Muy alto'] },
        { key: 'exposure_time', label: 'Tiempo de exposición', type: 'text' },
      ]),
      section('grupos', 'Grupos de exposición similar', 'Agrupación de trabajadores con exposiciones comparables.', [
        { key: 'group', label: 'Grupo', type: 'text' },
        { key: 'workers', label: 'Trabajadores incluidos', type: 'number' },
      ]),
      section('vulnerable', 'Población vulnerable', 'Criterios de vulnerabilidad y medidas de protección aplicables.', [
        { key: 'criteria', label: 'Criterio', type: 'textarea' },
        { key: 'protection', label: 'Medida de protección', type: 'textarea' },
      ]),
      section('alto_riesgo', 'Personal de alto riesgo', 'Trabajadores con condiciones o exposiciones que requieren seguimiento especial.', [
        { key: 'criteria', label: 'Criterio de alto riesgo', type: 'textarea' },
        { key: 'control', label: 'Control o seguimiento', type: 'textarea' },
      ]),
      section('sociodemografico', 'Caracterización sociodemográfica', 'Variables sociodemográficas y de condiciones de salud agregadas.', [
        { key: 'year', label: 'Año', type: 'number' },
        { key: 'population', label: 'Población analizada', type: 'number' },
        { key: 'variables', label: 'Variables analizadas', type: 'textarea' },
      ]),
      section('reportes', 'Reportes de población trabajadora', 'Informes por sede, cargo, riesgo, edad, género o tipo de vinculación.', [
        { key: 'report_type', label: 'Tipo de reporte', type: 'text' },
        { key: 'period', label: 'Periodo', type: 'text' },
      ]),
    ],
  },
  {
    code: '04',
    title: 'Responsables, roles y responsabilidades SST',
    description:
      'Designación y verificación del responsable del SG-SST, licencias, formación, responsabilidades por nivel, matriz de asignación y rendición de cuentas.',
    category: 'Dirección',
    icon: 'people',
    kind: 'functional',
    sort_order: 4,
    sync_key: null,
    sections: [
      section('responsable', 'Responsable del SG-SST', 'Datos del responsable designado, profesión, licencia y experiencia.', [
        { key: 'profession', label: 'Profesión', type: 'text' },
        { key: 'license', label: 'Licencia SST', type: 'text' },
        { key: 'experience', label: 'Experiencia', type: 'text' },
        { key: 'course_50h', label: 'Curso 50 horas', type: 'text' },
        { key: 'course_20h', label: 'Curso 20 horas', type: 'text' },
      ], 'Nombre del responsable'),
      section('documentos', 'Documentos y licencias', 'Títulos, licencias, certificados y vigencias del personal responsable.', [
        { key: 'document_type', label: 'Tipo de documento', type: 'select', options: ['Título', 'Licencia', 'Certificado', 'Curso', 'Otro'] },
        { key: 'valid_until', label: 'Vigente hasta', type: 'date' },
      ]),
      section('sedes', 'Responsables por sede', 'Responsable SST y suplentes por sede o centro de trabajo.', [
        { key: 'site', label: 'Sede', type: 'text' },
        { key: 'role', label: 'Rol', type: 'text' },
      ]),
      section('matriz', 'Matriz de responsabilidades', 'Responsabilidades del empleador, dirección, jefes, trabajadores y contratistas.', [
        { key: 'role', label: 'Rol', type: 'text' },
        { key: 'responsibility', label: 'Responsabilidad', type: 'textarea' },
      ]),
      section('designaciones', 'Designaciones y cambios', 'Actas de designación, cambios de responsable y comunicación.', [
        { key: 'role', label: 'Rol designado', type: 'text' },
        { key: 'designation_date', label: 'Fecha de designación', type: 'date' },
      ]),
      section('rendicion', 'Compromisos y rendición de cuentas', 'Compromisos adquiridos y seguimiento a su cumplimiento.', [
        { key: 'commitment', label: 'Compromiso', type: 'textarea' },
        { key: 'follow_up', label: 'Seguimiento', type: 'textarea' },
      ]),
      section('requisitos', 'Verificación de requisitos', 'Requisitos de formación y experiencia según tamaño y riesgo de la empresa.', [
        { key: 'requirement', label: 'Requisito', type: 'text' },
        { key: 'result', label: 'Resultado', type: 'select', options: ['Cumple', 'Parcial', 'No cumple', 'No aplica'] },
      ]),
    ],
  },
  {
    code: '05',
    title: 'Comités de participación y convivencia',
    description:
      'COPASST y Comité de Convivencia Laboral: conformación, elecciones, reuniones, actas, compromisos, casos, indicadores y renovación.',
    category: 'Personas',
    icon: 'people',
    kind: 'functional',
    sort_order: 5,
    sync_key: null,
    sections: [
      section('copasst', 'COPASST', 'Conformación, representantes, principales, suplentes y periodo del COPASST.', [
        { key: 'period_start', label: 'Inicio del periodo', type: 'date' },
        { key: 'period_end', label: 'Fin del periodo', type: 'date' },
        { key: 'members', label: 'Integrantes', type: 'textarea' },
      ]),
      section('convivencia', 'Comité de Convivencia Laboral', 'Conformación, representantes y periodo del Comité de Convivencia.', [
        { key: 'period_start', label: 'Inicio del periodo', type: 'date' },
        { key: 'period_end', label: 'Fin del periodo', type: 'date' },
        { key: 'members', label: 'Integrantes', type: 'textarea' },
      ]),
      section('elecciones', 'Convocatoria y elecciones', 'Convocatoria, candidatos, votación y acta de elección.', [
        { key: 'election_date', label: 'Fecha de elección', type: 'date' },
        { key: 'process', label: 'Proceso', type: 'textarea' },
      ]),
      section('reuniones', 'Reuniones y actas', 'Reuniones ordinarias y extraordinarias, asistencia y actas.', [
        { key: 'meeting_date', label: 'Fecha de reunión', type: 'date' },
        { key: 'attendees', label: 'Asistentes', type: 'textarea' },
        { key: 'agreements', label: 'Acuerdos', type: 'textarea' },
      ]),
      section('compromisos', 'Compromisos', 'Compromisos, responsables, fechas y seguimiento.', [
        { key: 'commitment', label: 'Compromiso', type: 'textarea' },
        { key: 'follow_up', label: 'Seguimiento', type: 'textarea' },
      ]),
      section('indicadores', 'Indicadores y seguimiento', 'Indicadores de reuniones, asistencia, compromisos y casos.', [
        { key: 'period', label: 'Periodo', type: 'text' },
        { key: 'result', label: 'Resultado', type: 'textarea' },
      ]),
    ],
  },
  {
    code: '06',
    title: 'Capacitación, formación y competencias',
    description:
      'Diagnóstico, programa anual, inducción, reinducción, capacitación por cargo o peligro, contratistas, evaluaciones, certificados e indicadores.',
    category: 'Personas',
    icon: 'people',
    kind: 'functional',
    sort_order: 6,
    sync_key: null,
    sections: [
      section('diagnostico', 'Diagnóstico de necesidades', 'Necesidades de formación por cargo, peligro, proceso o hallazgo.', [
        { key: 'need', label: 'Necesidad', type: 'textarea' },
        { key: 'target', label: 'Población objetivo', type: 'text' },
      ]),
      section('programa', 'Programa anual de capacitación', 'Actividades, temas, población, fechas, presupuesto y responsables.', [
        { key: 'year', label: 'Año', type: 'number' },
        { key: 'topic', label: 'Tema', type: 'text' },
        { key: 'budget', label: 'Presupuesto', type: 'number' },
      ]),
      section('induccion', 'Inducción', 'Inducción general y específica del cargo, con evaluación y certificado.', [
        { key: 'induction_date', label: 'Fecha de inducción', type: 'date' },
        { key: 'worker', label: 'Trabajador', type: 'text' },
        { key: 'result', label: 'Resultado', type: 'select', options: ['Aprobó', 'No aprobó', 'Pendiente'] },
      ]),
      section('reinduccion', 'Reinducción', 'Reinducción periódica, por cambios o por necesidades detectadas.', [
        { key: 'reinduction_date', label: 'Fecha de reinducción', type: 'date' },
        { key: 'reason', label: 'Motivo', type: 'text' },
      ]),
      section('cargos', 'Capacitación por cargo o peligro', 'Formación específica según cargo, peligro, proceso o actividad crítica.', [
        { key: 'target', label: 'Cargo o población', type: 'text' },
        { key: 'topic', label: 'Tema', type: 'text' },
      ]),
      section('contratistas', 'Capacitación a contratistas', 'Inducción y formación para personal externo y contratistas.', [
        { key: 'company', label: 'Empresa', type: 'text' },
        { key: 'workers', label: 'Número de participantes', type: 'number' },
      ]),
      section('evaluaciones', 'Evaluaciones de aprendizaje', 'Evaluaciones, resultados y acciones de refuerzo.', [
        { key: 'score', label: 'Puntaje', type: 'number' },
        { key: 'result', label: 'Resultado', type: 'select', options: ['Aprobó', 'No aprobó', 'Pendiente'] },
      ]),
      section('certificados', 'Certificados y asistencia', 'Listas de asistencia, certificados y evidencias de formación.', [
        { key: 'certificate', label: 'Certificado', type: 'text' },
        { key: 'issue_date', label: 'Fecha de emisión', type: 'date' },
      ]),
      section('indicadores', 'Indicadores de cobertura', 'Cobertura, cumplimiento del programa y eficacia de la formación.', [
        { key: 'period', label: 'Periodo', type: 'text' },
        { key: 'coverage', label: 'Cobertura (%)', type: 'number' },
        { key: 'effectiveness', label: 'Eficacia', type: 'textarea' },
      ]),
    ],
  },
  {
    code: '07',
    title: 'Gestión documental y control de evidencias',
    description:
      'Documentos del SG-SST, versiones, aprobaciones, firmas, distribución, retención, custodia, evidencias y documentos externos.',
    category: 'Cumplimiento',
    icon: 'compliance',
    kind: 'functional',
    sort_order: 7,
    sync_key: null,
    sections: [
      section('documentos', 'Documentos', 'Políticas, manuales, procedimientos, instructivos, formatos, matrices, protocolos y programas.', [
        { key: 'document_type', label: 'Tipo de documento', type: 'select', options: ['Política', 'Manual', 'Procedimiento', 'Instructivo', 'Formato', 'Registro', 'Matriz', 'Protocolo', 'Programa', 'Plan', 'Acta', 'Informe', 'Otro'] },
        { key: 'version', label: 'Versión', type: 'text' },
        { key: 'owner', label: 'Dueño del documento', type: 'text' },
      ], 'Nombre del documento'),
      section('versiones', 'Control de versiones', 'Cambios, versión anterior, versión nueva y motivo del cambio.', [
        { key: 'version', label: 'Versión', type: 'text' },
        { key: 'change_reason', label: 'Motivo del cambio', type: 'textarea' },
      ]),
      section('aprobaciones', 'Aprobaciones y firmas', 'Aprobación, firma, fecha y responsable de la aprobación.', [
        { key: 'approved_by', label: 'Aprobado por', type: 'text' },
        { key: 'approval_date', label: 'Fecha de aprobación', type: 'date' },
      ]),
      section('distribucion', 'Distribución y divulgación', 'Entrega controlada, medios de divulgación y acuses.', [
        { key: 'distribution', label: 'Distribución', type: 'textarea' },
        { key: 'communication_date', label: 'Fecha de divulgación', type: 'date' },
      ]),
      section('retencion', 'Retención y custodia', 'Tiempo de retención, ubicación, responsable y disposición final.', [
        { key: 'retention', label: 'Retención', type: 'text' },
        { key: 'location', label: 'Ubicación', type: 'text' },
      ]),
      section('evidencias', 'Evidencias y archivos', 'Evidencias asociadas a estándares, componentes y requisitos.', [
        { key: 'linked_standard', label: 'Estándar o requisito', type: 'text' },
        { key: 'file_reference', label: 'Archivo o ruta', type: 'text' },
      ]),
      section('externos', 'Documentos externos', 'Documentos de proveedores, autoridades, ARL, clientes o terceros.', [
        { key: 'source', label: 'Origen', type: 'text' },
        { key: 'valid_until', label: 'Vigente hasta', type: 'date' },
      ]),
    ],
  },
  {
    code: '08',
    title: 'Requisitos legales y cumplimiento normativo',
    description:
      'Biblioteca normativa, matriz legal, aplicabilidad, obligaciones, responsables, evidencias, evaluación de cumplimiento y planes de acción.',
    category: 'Cumplimiento',
    icon: 'compliance',
    kind: 'functional',
    sort_order: 8,
    sync_key: null,
    sections: [
      section('biblioteca', 'Biblioteca normativa', 'Leyes, decretos, resoluciones, circulares y normativa técnica de referencia.', [
        { key: 'norm_type', label: 'Tipo de norma', type: 'select', options: ['Ley', 'Decreto', 'Resolución', 'Circular', 'Norma técnica', 'Otra'] },
        { key: 'year', label: 'Año', type: 'number' },
        { key: 'entity', label: 'Entidad emisora', type: 'text' },
      ], 'Norma o referencia'),
      section('matriz', 'Matriz legal', 'Requisito, obligación, aplicabilidad, responsable y evidencia.', [
        { key: 'requirement', label: 'Requisito', type: 'textarea' },
        { key: 'applicability', label: 'Aplicabilidad', type: 'textarea' },
        { key: 'responsible', label: 'Responsable', type: 'text' },
      ]),
      section('evaluacion', 'Evaluación de cumplimiento', 'Resultado de la evaluación, hallazgos y evidencias.', [
        { key: 'result', label: 'Resultado', type: 'select', options: ['Cumple', 'Parcial', 'No cumple', 'No aplica'] },
        { key: 'evaluation_date', label: 'Fecha de evaluación', type: 'date' },
      ]),
      section('planes', 'Planes de acción', 'Acciones para cerrar brechas legales, responsables y fechas.', [
        { key: 'action', label: 'Acción', type: 'textarea' },
        { key: 'due_date', label: 'Compromiso', type: 'date' },
      ]),
      section('actualizacion', 'Actualización normativa', 'Cambios normativos, fecha, fuente y ajustes requeridos.', [
        { key: 'change_date', label: 'Fecha del cambio', type: 'date' },
        { key: 'source', label: 'Fuente', type: 'text' },
      ]),
    ],
  },
  {
    code: '09',
    title: 'Identificación de peligros, evaluación y valoración de riesgos',
    description:
      'Metodología, escalas, catálogo de peligros, matriz, controles existentes, valoración, priorización, riesgos críticos y participación.',
    category: 'Riesgos',
    icon: 'risks',
    kind: 'functional',
    sort_order: 9,
    sync_key: 'risks',
    sections: [
      section('metodologia', 'Metodología y escalas', 'Metodología aplicable, escalas de probabilidad, consecuencia y aceptabilidad.', [
        { key: 'methodology', label: 'Metodología', type: 'text' },
        { key: 'scales', label: 'Escalas', type: 'textarea' },
      ]),
      section('matriz', 'Matriz de peligros', 'Peligros por proceso, tarea, área, cargo y valoración del riesgo.', [
        { key: 'process', label: 'Proceso', type: 'text' },
        { key: 'task', label: 'Tarea', type: 'text' },
        { key: 'hazard', label: 'Peligro', type: 'text' },
        { key: 'risk_level', label: 'Nivel de riesgo', type: 'select', options: ['Aceptable', 'Tolerable', 'Moderado', 'Importante', 'Intolerable'] },
        { key: 'controls', label: 'Controles existentes', type: 'textarea' },
      ], 'Peligro o riesgo'),
      section('criticos', 'Riesgos críticos', 'Riesgos no aceptables, trabajadores expuestos y priorización.', [
        { key: 'risk_level', label: 'Nivel de riesgo', type: 'select', options: ['Importante', 'Intolerable'] },
        { key: 'workers', label: 'Trabajadores expuestos', type: 'number' },
      ]),
      section('controles', 'Controles y jerarquía', 'Eliminación, sustitución, ingeniería, administrativo y EPP.', [
        { key: 'control_type', label: 'Tipo de control', type: 'select', options: ['Eliminación', 'Sustitución', 'Ingeniería', 'Administrativo', 'EPP'] },
        { key: 'status', label: 'Estado', type: 'select', options: ['Pendiente', 'En ejecución', 'Implementado', 'Cerrado'] },
      ]),
      section('participacion', 'Participación de trabajadores', 'Participación de trabajadores, COPASST y responsables en la identificación.', [
        { key: 'participants', label: 'Participantes', type: 'textarea' },
        { key: 'meeting_date', label: 'Fecha de participación', type: 'date' },
      ]),
      section('actualizacion', 'Actualización de la matriz', 'Revisión, cambios, nuevos peligros y actualización de controles.', [
        { key: 'review_date', label: 'Fecha de revisión', type: 'date' },
        { key: 'changes', label: 'Cambios realizados', type: 'textarea' },
      ]),
    ],
  },
  {
    code: '10',
    title: 'Medicina preventiva y del trabajo',
    description:
      'Diagnóstico de salud, promoción, prevención, campañas, estilos de vida, salud mental, prevención de enfermedades y seguimiento.',
    category: 'Salud',
    icon: 'health',
    kind: 'functional',
    sort_order: 10,
    sync_key: null,
    sections: [
      section('diagnostico', 'Diagnóstico de condiciones de salud', 'Hallazgos de salud de la población trabajadora y prioridades.', [
        { key: 'year', label: 'Año', type: 'number' },
        { key: 'findings', label: 'Hallazgos', type: 'textarea' },
      ]),
      section('sociodemografico', 'Perfil sociodemográfico', 'Variables sociodemográficas y de salud agregadas.', [
        { key: 'population', label: 'Población', type: 'number' },
        { key: 'variables', label: 'Variables', type: 'textarea' },
      ]),
      section('promocion', 'Promoción de la salud', 'Actividades de promoción, participación y resultados.', [
        { key: 'activity_type', label: 'Tipo de actividad', type: 'text' },
        { key: 'participants', label: 'Participantes', type: 'number' },
      ]),
      section('prevencion', 'Prevención de enfermedades', 'Actividades de prevención según riesgos y diagnóstico de salud.', [
        { key: 'condition', label: 'Condición o riesgo', type: 'text' },
        { key: 'actions', label: 'Acciones', type: 'textarea' },
      ]),
      section('campanas', 'Campañas y jornadas', 'Jornadas de salud, vacunación, bienestar y campañas específicas.', [
        { key: 'campaign_date', label: 'Fecha', type: 'date' },
        { key: 'participants', label: 'Participantes', type: 'number' },
      ]),
      section('estilos', 'Estilos de vida saludables', 'Alimentación, actividad física, sueño, pausas activas y autocuidado.', [
        { key: 'topic', label: 'Tema', type: 'text' },
        { key: 'results', label: 'Resultados', type: 'textarea' },
      ]),
      section('mental', 'Salud mental y psicosocial', 'Promoción de salud mental, prevención del estrés y rutas de apoyo.', [
        { key: 'activity', label: 'Actividad', type: 'text' },
        { key: 'participants', label: 'Participantes', type: 'number' },
      ]),
      section('seguimiento', 'Seguimiento y resultados', 'Indicadores, cobertura, eficacia y acciones de mejora.', [
        { key: 'indicator', label: 'Indicador', type: 'text' },
        { key: 'result', label: 'Resultado', type: 'text' },
      ]),
    ],
  },
  {
    code: '11',
    title: 'Exámenes médicos ocupacionales y profesiogramas',
    description:
      'Profesiogramas, programación de exámenes, órdenes, asistencia, conceptos de aptitud, restricciones, seguimiento y custodia de historias clínicas.',
    category: 'Salud',
    icon: 'health',
    kind: 'functional',
    sort_order: 11,
    sync_key: null,
    sections: [
      section('profesiogramas', 'Profesiogramas', 'Perfiles de exposición y exámenes requeridos por cargo.', [
        { key: 'position', label: 'Cargo', type: 'text' },
        { key: 'risks', label: 'Riesgos', type: 'textarea' },
        { key: 'exams', label: 'Exámenes requeridos', type: 'textarea' },
      ], 'Cargo o profesiograma'),
      section('programacion', 'Programación de exámenes', 'Exámenes de ingreso, periódicos, egreso, cambio de ocupación y retorno.', [
        { key: 'exam_type', label: 'Tipo de examen', type: 'select', options: ['Ingreso', 'Periódico', 'Egreso', 'Cambio de ocupación', 'Postincapacidad', 'Complementario'] },
        { key: 'worker', label: 'Trabajador', type: 'text' },
        { key: 'exam_date', label: 'Fecha', type: 'date' },
      ]),
      section('ordenes', 'Órdenes y asistencia', 'Orden médica, proveedor, asistencia y resultados administrativos.', [
        { key: 'provider', label: 'Proveedor', type: 'text' },
        { key: 'order_number', label: 'Número de orden', type: 'text' },
      ]),
      section('conceptos', 'Conceptos de aptitud', 'Concepto administrativo de aptitud, sin exponer la historia clínica.', [
        { key: 'result', label: 'Concepto', type: 'select', options: ['Apto', 'Apto con restricciones', 'No apto', 'Pendiente'] },
        { key: 'restrictions_summary', label: 'Resumen de restricciones', type: 'textarea' },
      ]),
      section('restricciones', 'Restricciones y recomendaciones', 'Restricciones, recomendaciones y seguimiento.', [
        { key: 'restriction', label: 'Restricción', type: 'textarea' },
        { key: 'follow_up', label: 'Seguimiento', type: 'textarea' },
      ]),
      section('seguimiento', 'Seguimiento de casos', 'Casos que requieren seguimiento, remisión o reubicación.', [
        { key: 'case_status', label: 'Estado del caso', type: 'select', options: ['Abierto', 'En seguimiento', 'Cerrado'] },
        { key: 'next_action', label: 'Próxima acción', type: 'textarea' },
      ]),
      section('custodia', 'Custodia de historias clínicas', 'Responsable, ubicación, acceso restringido y conservación.', [
        { key: 'custodian', label: 'Custodio', type: 'text' },
        { key: 'access_control', label: 'Control de acceso', type: 'textarea' },
      ]),
    ],
  },
  {
    code: '12',
    title: 'Vigilancia epidemiológica y programas de prevención',
    description:
      'Programas de vigilancia epidemiológica, población objeto, criterios, actividades, seguimiento, resultados e informes de eficacia.',
    category: 'Salud',
    icon: 'health',
    kind: 'functional',
    sort_order: 12,
    sync_key: null,
    sections: [
      section('programas', 'Programas de vigilancia', 'PVE osteomuscular, auditivo, visual, respiratorio, cardiovascular, psicosocial, biológico, químico y radiaciones.', [
        { key: 'program_type', label: 'Tipo de programa', type: 'select', options: ['Osteomuscular', 'Auditivo', 'Visual', 'Respiratorio', 'Cardiovascular', 'Psicosocial', 'Biológico', 'Químico', 'Radiaciones ionizantes', 'Radiaciones no ionizantes', 'Otro'] },
        { key: 'population', label: 'Población objetivo', type: 'text' },
      ]),
      section('poblacion', 'Población objeto', 'Criterios de ingreso, trabajadores incluidos y exposición.', [
        { key: 'criteria', label: 'Criterios', type: 'textarea' },
        { key: 'workers', label: 'Trabajadores', type: 'number' },
      ]),
      section('actividades', 'Actividades y cronograma', 'Actividades, frecuencia, responsables y fechas.', [
        { key: 'activity', label: 'Actividad', type: 'text' },
        { key: 'frequency', label: 'Frecuencia', type: 'select', options: ['Mensual', 'Trimestral', 'Semestral', 'Anual', 'Según necesidad'] },
      ]),
      section('seguimiento', 'Seguimiento de casos', 'Casos, controles, remisiones y evolución.', [
        { key: 'worker', label: 'Trabajador', type: 'text' },
        { key: 'status', label: 'Estado', type: 'select', options: ['En seguimiento', 'Cerrado', 'Remitido'] },
      ]),
      section('resultados', 'Resultados e indicadores', 'Indicadores de cobertura, adherencia y resultados del programa.', [
        { key: 'indicator', label: 'Indicador', type: 'text' },
        { key: 'result', label: 'Resultado', type: 'text' },
      ]),
      section('eficacia', 'Informes de eficacia', 'Evaluación de eficacia y acciones de mejora.', [
        { key: 'report_date', label: 'Fecha del informe', type: 'date' },
        { key: 'conclusions', label: 'Conclusiones', type: 'textarea' },
      ]),
    ],
  },
  {
    code: '13',
    title: 'Accidentalidad, incidentes y enfermedad laboral',
    description:
      'Reporte de incidentes, AT y EL, FURAT, FUREL, investigación, causas, acciones, seguimiento y estadísticas.',
    category: 'Salud',
    icon: 'health',
    kind: 'functional',
    sort_order: 13,
    sync_key: 'atel',
    sections: [
      section('reporte', 'Reporte de eventos', 'Incidentes, accidentes de trabajo y enfermedades laborales.', [
        { key: 'event_type', label: 'Tipo de evento', type: 'select', options: ['AT', 'EL', 'Incidente'] },
        { key: 'event_date', label: 'Fecha del evento', type: 'date' },
        { key: 'worker', label: 'Trabajador', type: 'text' },
        { key: 'severity', label: 'Severidad', type: 'select', options: ['Leve', 'Moderada', 'Grave', 'Muy grave', 'Mortal'] },
        { key: 'lost_days', label: 'Días perdidos', type: 'number' },
      ], 'Descripción breve del evento'),
      section('furat', 'FURAT y FUREL', 'Número de reporte, entidad, fecha y soportes.', [
        { key: 'report_number', label: 'Número de reporte', type: 'text' },
        { key: 'entity', label: 'Entidad', type: 'text' },
        { key: 'report_date', label: 'Fecha de reporte', type: 'date' },
      ]),
      section('investigacion', 'Investigaciones', 'Equipo investigador, metodología, causas y conclusiones.', [
        { key: 'team', label: 'Equipo investigador', type: 'textarea' },
        { key: 'causes', label: 'Causas', type: 'textarea' },
        { key: 'root_cause', label: 'Causa raíz', type: 'textarea' },
      ]),
      section('causas', 'Análisis de causas', 'Causas inmediatas, básicas y raíz.', [
        { key: 'immediate', label: 'Causas inmediatas', type: 'textarea' },
        { key: 'basic', label: 'Causas básicas', type: 'textarea' },
      ]),
      section('acciones', 'Acciones y seguimiento', 'Acciones, responsables, fechas y verificación.', [
        { key: 'action', label: 'Acción', type: 'textarea' },
        { key: 'responsible', label: 'Responsable', type: 'text' },
      ]),
      section('estadisticas', 'Estadísticas y tendencias', 'Análisis por sede, cargo, proceso, agente, mecanismo y periodo.', [
        { key: 'period', label: 'Periodo', type: 'text' },
        { key: 'analysis', label: 'Análisis', type: 'textarea' },
      ]),
    ],
  },
  {
    code: '14',
    title: 'Gestión de ausentismo y reincorporación laboral',
    description:
      'Incapacidades, ausencias, restricciones, reincorporación, reintegro, reubicación, readaptación y seguimiento.',
    category: 'Salud',
    icon: 'health',
    kind: 'functional',
    sort_order: 14,
    sync_key: null,
    sections: [
      section('ausentismo', 'Ausentismo', 'Ausencias por origen, causa, duración y área.', [
        { key: 'origin', label: 'Origen', type: 'select', options: ['Común', 'Laboral', 'Licencia', 'Permiso', 'Otro'] },
        { key: 'days', label: 'Días', type: 'number' },
        { key: 'period', label: 'Periodo', type: 'text' },
      ]),
      section('incapacidades', 'Incapacidades', 'Incapacidades, diagnóstico agregado, entidad y seguimiento.', [
        { key: 'diagnosis', label: 'Diagnóstico o causa', type: 'text' },
        { key: 'entity', label: 'Entidad', type: 'text' },
        { key: 'days', label: 'Días', type: 'number' },
      ]),
      section('restricciones', 'Restricciones', 'Restricciones laborales y recomendaciones.', [
        { key: 'restriction', label: 'Restricción', type: 'textarea' },
        { key: 'duration', label: 'Duración', type: 'text' },
      ]),
      section('reincorporacion', 'Reincorporación', 'Retorno seguro al trabajo y condiciones.', [
        { key: 'return_date', label: 'Fecha de retorno', type: 'date' },
        { key: 'conditions', label: 'Condiciones', type: 'textarea' },
      ]),
      section('reubicacion', 'Reubicación y readaptación', 'Cambio de puesto, sede, tareas o adaptaciones.', [
        { key: 'position', label: 'Cargo', type: 'text' },
        { key: 'site', label: 'Sede', type: 'text' },
      ]),
      section('indicadores', 'Indicadores y tendencias', 'Ausentismo, duración, causas frecuentes y reincorporación.', [
        { key: 'indicator', label: 'Indicador', type: 'text' },
        { key: 'result', label: 'Resultado', type: 'text' },
      ]),
    ],
  },
  {
    code: '15',
    title: 'Higiene industrial y mediciones ocupacionales',
    description:
      'Agentes físicos, químicos y biológicos; mediciones, dosimetrías, laboratorios, equipos, informes y planes de intervención.',
    category: 'Riesgos',
    icon: 'risks',
    kind: 'functional',
    sort_order: 15,
    sync_key: null,
    sections: [
      section('programa', 'Programa de higiene industrial', 'Alcance, agentes prioritarios, cronograma y responsables.', [
        { key: 'scope', label: 'Alcance', type: 'textarea' },
        { key: 'priority_agents', label: 'Agentes prioritarios', type: 'textarea' },
      ]),
      section('agentes', 'Identificación de agentes', 'Ruido, iluminación, temperatura, vibración, radiaciones, químicos y biológicos.', [
        { key: 'agent_type', label: 'Tipo de agente', type: 'select', options: ['Ruido', 'Iluminación', 'Temperatura', 'Vibración', 'Radiaciones ionizantes', 'Radiaciones no ionizantes', 'Químico', 'Biológico', 'Otro'] },
        { key: 'area', label: 'Área', type: 'text' },
        { key: 'process', label: 'Proceso', type: 'text' },
      ]),
      section('mediciones', 'Mediciones', 'Resultados, unidades, límites y comparación con referencia.', [
        { key: 'measurement_type', label: 'Tipo de medición', type: 'text' },
        { key: 'result', label: 'Resultado', type: 'text' },
        { key: 'limit', label: 'Límite', type: 'text' },
      ]),
      section('laboratorios', 'Laboratorios y proveedores', 'Laboratorio, acreditación, alcance y vigencia.', [
        { key: 'provider', label: 'Proveedor', type: 'text' },
        { key: 'accreditation', label: 'Acreditación', type: 'text' },
      ]),
      section('equipos', 'Equipos y calibración', 'Equipos de medición, calibración y vigencia.', [
        { key: 'equipment', label: 'Equipo', type: 'text' },
        { key: 'calibration_date', label: 'Fecha de calibración', type: 'date' },
      ]),
      section('informes', 'Informes técnicos', 'Informe, conclusiones, recomendaciones y evidencias.', [
        { key: 'report_date', label: 'Fecha del informe', type: 'date' },
        { key: 'conclusions', label: 'Conclusiones', type: 'textarea' },
      ]),
      section('planes', 'Planes de intervención', 'Controles, responsables, fechas y seguimiento.', [
        { key: 'action', label: 'Acción', type: 'textarea' },
        { key: 'due_date', label: 'Compromiso', type: 'date' },
      ]),
    ],
  },
  {
    code: '16',
    title: 'Seguridad industrial, inspecciones y controles',
    description:
      'Inspecciones generales, locativas, eléctricas, de maquinaria, herramientas, equipos, almacenamiento, extintores y condiciones de trabajo.',
    category: 'Riesgos',
    icon: 'operations',
    kind: 'functional',
    sort_order: 16,
    sync_key: null,
    sections: [
      section('programa', 'Programa de inspecciones', 'Alcance, tipos de inspección, frecuencia y responsables.', [
        { key: 'scope', label: 'Alcance', type: 'textarea' },
        { key: 'frequency', label: 'Frecuencia', type: 'select', options: ['Mensual', 'Trimestral', 'Semestral', 'Anual', 'Según necesidad'] },
      ]),
      section('listas', 'Listas de verificación', 'Listas por actividad económica, proceso, sede y tipo de riesgo.', [
        { key: 'inspection_type', label: 'Tipo de inspección', type: 'text' },
        { key: 'items', label: 'Ítems', type: 'textarea' },
      ]),
      section('inspecciones', 'Inspecciones', 'Fecha, inspector, sede, área, hallazgos y evidencia.', [
        { key: 'inspection_type', label: 'Tipo de inspección', type: 'text' },
        { key: 'site', label: 'Sede', type: 'text' },
        { key: 'findings', label: 'Hallazgos', type: 'textarea' },
      ]),
      section('hallazgos', 'Hallazgos', 'Clasificación, prioridad y acciones.', [
        { key: 'finding_type', label: 'Tipo de hallazgo', type: 'select', options: ['Condición insegura', 'Acto inseguro', 'No conformidad', 'Oportunidad de mejora'] },
        { key: 'priority', label: 'Prioridad', type: 'select', options: ['Baja', 'Media', 'Alta', 'Crítica'] },
      ]),
      section('controles', 'Controles operacionales', 'Eliminación, sustitución, ingeniería, administrativo y EPP.', [
        { key: 'control_type', label: 'Tipo de control', type: 'select', options: ['Eliminación', 'Sustitución', 'Ingeniería', 'Administrativo', 'EPP'] },
      ]),
      section('permisos', 'Permisos de trabajo', 'Permisos especiales, análisis de trabajo seguro y autorizaciones.', [
        { key: 'permit_type', label: 'Tipo de permiso', type: 'text' },
        { key: 'valid_until', label: 'Vigente hasta', type: 'date' },
      ]),
      section('mantenimiento', 'Mantenimiento', 'Preventivo, correctivo y predictivo de instalaciones y equipos.', [
        { key: 'maintenance_type', label: 'Tipo de mantenimiento', type: 'select', options: ['Preventivo', 'Correctivo', 'Predictivo'] },
        { key: 'next_date', label: 'Próximo mantenimiento', type: 'date' },
      ]),
    ],
  },
  {
    code: '17',
    title: 'Elementos de protección personal',
    description:
      'Catálogo de EPP, asignación por cargo y trabajador, inventario, entregas, actas, inspecciones, reposición, devolución e indicadores.',
    category: 'Operación',
    icon: 'operations',
    kind: 'functional',
    sort_order: 17,
    sync_key: null,
    sections: [
      section('catalogo', 'Catálogo de EPP', 'Tipo de protección, referencia, vida útil y peligros asociados.', [
        { key: 'epp_type', label: 'Tipo de EPP', type: 'text' },
        { key: 'protection', label: 'Protección', type: 'text' },
        { key: 'useful_life', label: 'Vida útil', type: 'text' },
      ], 'Nombre del EPP'),
      section('asignacion', 'Asignación por cargo', 'EPP requerido por cargo, área o peligro.', [
        { key: 'position', label: 'Cargo', type: 'text' },
        { key: 'epp', label: 'EPP', type: 'text' },
      ]),
      section('inventario', 'Inventario', 'Cantidad disponible, talla, ubicación y estado.', [
        { key: 'quantity', label: 'Cantidad', type: 'number' },
        { key: 'size', label: 'Talla', type: 'text' },
      ]),
      section('entregas', 'Entregas', 'Entrega, trabajador, fecha, cantidad y acta.', [
        { key: 'worker', label: 'Trabajador', type: 'text' },
        { key: 'delivery_date', label: 'Fecha de entrega', type: 'date' },
        { key: 'quantity', label: 'Cantidad', type: 'number' },
      ]),
      section('inspecciones', 'Inspecciones y estado', 'Estado del elemento, fecha y observaciones.', [
        { key: 'condition', label: 'Estado', type: 'select', options: ['Bueno', 'Regular', 'Malo', 'Para reposición'] },
        { key: 'inspection_date', label: 'Fecha de inspección', type: 'date' },
      ]),
      section('reposiciones', 'Reposiciones y devoluciones', 'Motivo, fecha, responsable y evidencia.', [
        { key: 'reason', label: 'Motivo', type: 'text' },
        { key: 'movement_date', label: 'Fecha', type: 'date' },
      ]),
      section('indicadores', 'Indicadores de cobertura', 'Cobertura, cumplimiento de entrega y reposición.', [
        { key: 'indicator', label: 'Indicador', type: 'text' },
        { key: 'result', label: 'Resultado', type: 'text' },
      ]),
    ],
  },
  {
    code: '18',
    title: 'Gestión de contratistas y proveedores',
    description:
      'Registro de proveedores y contratistas, documentos legales, afiliaciones, personal, inducción, permisos, EPP, evaluación y cierre.',
    category: 'Operación',
    icon: 'operations',
    kind: 'functional',
    sort_order: 18,
    sync_key: null,
    sections: [
      section('proveedores', 'Proveedores', 'Identificación, actividad, riesgo, contacto y estado.', [
        { key: 'nit', label: 'NIT', type: 'text' },
        { key: 'activity', label: 'Actividad económica', type: 'text' },
        { key: 'risk_class', label: 'Clase de riesgo', type: 'select', options: ['I', 'II', 'III', 'IV', 'V'] },
      ], 'Nombre del proveedor'),
      section('contratistas', 'Contratistas', 'Identificación, actividad, riesgo, contrato y responsable.', [
        { key: 'nit', label: 'NIT', type: 'text' },
        { key: 'activity', label: 'Actividad económica', type: 'text' },
        { key: 'risk_class', label: 'Clase de riesgo', type: 'select', options: ['I', 'II', 'III', 'IV', 'V'] },
      ], 'Nombre del contratista'),
      section('documentos', 'Documentos legales', 'Cámara de Comercio, RUT, SG-SST, ARL, afiliaciones y vigencia.', [
        { key: 'document_type', label: 'Tipo de documento', type: 'select', options: ['Cámara de Comercio', 'RUT', 'SG-SST', 'ARL', 'Afiliaciones', 'Otro'] },
        { key: 'valid_until', label: 'Vigente hasta', type: 'date' },
      ]),
      section('personal', 'Personal asignado', 'Trabajadores del contratista, cargos y documentos.', [
        { key: 'worker', label: 'Trabajador', type: 'text' },
        { key: 'position', label: 'Cargo', type: 'text' },
      ]),
      section('induccion', 'Inducción y competencias', 'Inducción SST, competencias y certificaciones.', [
        { key: 'induction_date', label: 'Fecha de inducción', type: 'date' },
        { key: 'result', label: 'Resultado', type: 'select', options: ['Aprobó', 'No aprobó', 'Pendiente'] },
      ]),
      section('permisos', 'Permisos y EPP', 'Permisos de trabajo, EPP y requisitos de ingreso.', [
        { key: 'permit', label: 'Permiso', type: 'text' },
        { key: 'epp', label: 'EPP', type: 'text' },
      ]),
      section('evaluacion', 'Evaluación y cierre', 'Desempeño, hallazgos, planes de acción y cierre contractual.', [
        { key: 'score', label: 'Puntaje', type: 'number' },
        { key: 'result', label: 'Resultado', type: 'select', options: ['Aprobado', 'Aprobado con condiciones', 'Rechazado'] },
      ]),
    ],
  },
  {
    code: '19',
    title: 'Gestión de emergencias, brigadas y simulacros',
    description:
      'Amenazas, vulnerabilidad, plan de emergencias, brigadas, equipos, capacitación, simulacros, evaluación y coordinación externa.',
    category: 'Emergencias',
    icon: 'emergency',
    kind: 'functional',
    sort_order: 19,
    sync_key: null,
    sections: [
      section('amenazas', 'Amenazas y vulnerabilidad', 'Identificación de amenazas, análisis de vulnerabilidad y riesgo.', [
        { key: 'threat', label: 'Amenaza', type: 'text' },
        { key: 'vulnerability', label: 'Vulnerabilidad', type: 'text' },
      ]),
      section('plan', 'Plan de emergencias', 'Plan de prevención, preparación y respuesta por sede.', [
        { key: 'site', label: 'Sede', type: 'text' },
        { key: 'approved_by', label: 'Aprobado por', type: 'text' },
      ]),
      section('brigadas', 'Brigadas', 'Conformación, coordinador, brigadistas y distribución por turno.', [
        { key: 'site', label: 'Sede', type: 'text' },
        { key: 'coordinator', label: 'Coordinador', type: 'text' },
        { key: 'members', label: 'Brigadistas', type: 'textarea' },
      ]),
      section('capacitacion', 'Capacitación y dotación', 'Capacitación, dotación y equipos de los brigadistas.', [
        { key: 'training_date', label: 'Fecha de capacitación', type: 'date' },
        { key: 'equipment', label: 'Dotación', type: 'textarea' },
      ]),
      section('equipos', 'Equipos de emergencia', 'Extintores, botiquines, camillas, alarmas y señalización.', [
        { key: 'equipment_type', label: 'Tipo de equipo', type: 'text' },
        { key: 'quantity', label: 'Cantidad', type: 'number' },
        { key: 'inspection_date', label: 'Fecha de inspección', type: 'date' },
      ]),
      section('simulacros', 'Simulacros', 'Fecha, participantes, escenario, resultados y plan de mejora.', [
        { key: 'drill_date', label: 'Fecha del simulacro', type: 'date' },
        { key: 'participants', label: 'Participantes', type: 'number' },
        { key: 'result', label: 'Resultado', type: 'textarea' },
      ]),
      section('mejora', 'Evaluación y planes de mejora', 'Evaluación del plan, hallazgos y acciones.', [
        { key: 'evaluation_date', label: 'Fecha de evaluación', type: 'date' },
        { key: 'actions', label: 'Acciones', type: 'textarea' },
      ]),
    ],
  },
  {
    code: '20',
    title: 'Gestión del cambio y adquisiciones',
    description:
      'Cambios de infraestructura, procesos, tecnología, maquinaria, sustancias, organización y personal; compras y recepción segura.',
    category: 'Operación',
    icon: 'improvement',
    kind: 'functional',
    sort_order: 20,
    sync_key: null,
    sections: [
      section('cambios', 'Gestión del cambio', 'Tipo, origen, descripción, impacto y aprobación del cambio.', [
        { key: 'change_type', label: 'Tipo de cambio', type: 'select', options: ['Infraestructura', 'Proceso', 'Tecnología', 'Maquinaria', 'Sustancia', 'Organización', 'Personal', 'Otro'] },
        { key: 'origin', label: 'Origen', type: 'text' },
        { key: 'impact', label: 'Impacto en SST', type: 'textarea' },
      ]),
      section('evaluacion', 'Evaluación de cambios', 'Peligros, controles, aprobación y seguimiento.', [
        { key: 'risk', label: 'Riesgo identificado', type: 'textarea' },
        { key: 'controls', label: 'Controles', type: 'textarea' },
        { key: 'approved_by', label: 'Aprobado por', type: 'text' },
      ]),
      section('adquisiciones', 'Adquisiciones', 'Bien o servicio, proveedor, especificaciones SST y evaluación.', [
        { key: 'item', label: 'Bien o servicio', type: 'text' },
        { key: 'provider', label: 'Proveedor', type: 'text' },
        { key: 'sst_specs', label: 'Especificaciones SST', type: 'textarea' },
      ]),
      section('proveedores', 'Evaluación de proveedores', 'Criterios, resultado y verificación de requisitos.', [
        { key: 'criteria', label: 'Criterios', type: 'textarea' },
        { key: 'result', label: 'Resultado', type: 'select', options: ['Aprobado', 'Aprobado con condiciones', 'Rechazado'] },
      ]),
      section('recepcion', 'Recepción y aprobación', 'Verificación, fecha, responsable y autorización de ingreso.', [
        { key: 'reception_date', label: 'Fecha de recepción', type: 'date' },
        { key: 'approved_by', label: 'Aprobado por', type: 'text' },
      ]),
    ],
  },
  {
    code: '21',
    title: 'Indicadores, auditorías y revisión por la dirección',
    description:
      'Indicadores de estructura, proceso y resultado; auditorías, hallazgos, informe y revisión por la dirección.',
    category: 'Mejora',
    icon: 'improvement',
    kind: 'functional',
    sort_order: 21,
    sync_key: null,
    sections: [
      section('indicadores', 'Indicadores', 'Fórmula, numerador, denominador, meta, periodicidad y resultado.', [
        { key: 'formula', label: 'Fórmula', type: 'text' },
        { key: 'target', label: 'Meta', type: 'text' },
        { key: 'frequency', label: 'Periodicidad', type: 'select', options: ['Mensual', 'Trimestral', 'Semestral', 'Anual'] },
        { key: 'result', label: 'Resultado', type: 'text' },
      ], 'Nombre del indicador'),
      section('tablero', 'Tableros de control', 'Tableros, análisis de tendencias y acciones.', [
        { key: 'period', label: 'Periodo', type: 'text' },
        { key: 'analysis', label: 'Análisis', type: 'textarea' },
      ]),
      section('auditorias', 'Auditorías', 'Programa, alcance, criterios, auditores e informe.', [
        { key: 'audit_type', label: 'Tipo de auditoría', type: 'select', options: ['Interna', 'Externa', 'Ministerio', 'ARL', 'Otra'] },
        { key: 'scope', label: 'Alcance', type: 'textarea' },
        { key: 'auditor', label: 'Auditor', type: 'text' },
      ]),
      section('hallazgos', 'Hallazgos de auditoría', 'No conformidades, observaciones y oportunidades de mejora.', [
        { key: 'finding_type', label: 'Tipo de hallazgo', type: 'select', options: ['No conformidad', 'Observación', 'Oportunidad de mejora'] },
        { key: 'priority', label: 'Prioridad', type: 'select', options: ['Baja', 'Media', 'Alta', 'Crítica'] },
      ]),
      section('revision', 'Revisión por la dirección', 'Entradas, resultados, decisiones y compromisos.', [
        { key: 'meeting_date', label: 'Fecha de revisión', type: 'date' },
        { key: 'decisions', label: 'Decisiones', type: 'textarea' },
      ]),
      section('compromisos', 'Compromisos y seguimiento', 'Compromisos, responsables, fechas y verificación.', [
        { key: 'commitment', label: 'Compromiso', type: 'textarea' },
        { key: 'follow_up', label: 'Seguimiento', type: 'textarea' },
      ]),
    ],
  },
  {
    code: '22',
    title: 'Gestión de hallazgos, acciones y mejoramiento',
    description:
      'Hallazgos de inspecciones, auditorías, autoevaluaciones, investigaciones, indicadores y autoridades; acciones, seguimiento, eficacia y cierre.',
    category: 'Mejora',
    icon: 'improvement',
    kind: 'functional',
    sort_order: 22,
    sync_key: null,
    sections: [
      section('hallazgos', 'Hallazgos', 'Origen, tipo, prioridad, descripción y evidencia.', [
        { key: 'source', label: 'Origen', type: 'select', options: ['Inspección', 'Auditoría', 'Autoevaluación', 'Investigación', 'Indicador', 'Revisión directiva', 'Matriz legal', 'Trabajador', 'Autoridad', 'ARL', 'Otro'] },
        { key: 'finding_type', label: 'Tipo', type: 'select', options: ['No conformidad', 'Observación', 'Oportunidad de mejora', 'Queja'] },
        { key: 'priority', label: 'Prioridad', type: 'select', options: ['Baja', 'Media', 'Alta', 'Crítica'] },
      ], 'Descripción breve del hallazgo'),
      section('acciones', 'Acciones correctivas y preventivas', 'Acción, causa, responsable, recursos y fechas.', [
        { key: 'action_type', label: 'Tipo de acción', type: 'select', options: ['Correctiva', 'Preventiva', 'Mejora'] },
        { key: 'cause', label: 'Causa', type: 'textarea' },
        { key: 'responsible', label: 'Responsable', type: 'text' },
      ]),
      section('seguimiento', 'Seguimiento', 'Avance, evidencias y verificación de implementación.', [
        { key: 'progress', label: 'Avance (%)', type: 'number' },
        { key: 'implementation', label: 'Implementación', type: 'textarea' },
      ]),
      section('eficacia', 'Evaluación de eficacia', 'Resultado, fecha y conclusión de eficacia.', [
        { key: 'result', label: 'Resultado', type: 'select', options: ['Eficaz', 'No eficaz', 'Pendiente'] },
        { key: 'evaluation_date', label: 'Fecha de evaluación', type: 'date' },
      ]),
      section('cierre', 'Cierre y reapertura', 'Cierre, justificación y reapertura cuando aplique.', [
        { key: 'closure_date', label: 'Fecha de cierre', type: 'date' },
        { key: 'reopen_reason', label: 'Motivo de reapertura', type: 'textarea' },
      ]),
      section('indicadores', 'Indicadores de cumplimiento', 'Cumplimiento, eficacia y tiempos de cierre.', [
        { key: 'indicator', label: 'Indicador', type: 'text' },
        { key: 'result', label: 'Resultado', type: 'text' },
      ]),
    ],
  },
  // Servicios transversales -------------------------------------------------
  {
    code: 'S01',
    title: 'Usuarios, roles y permisos',
    description:
      'Accesos, perfiles y autorización por empresa, sede y componente. Servicio compartido por todos los módulos.',
    category: 'Servicios transversales',
    icon: 'compliance',
    kind: 'service',
    sort_order: 101,
    sync_key: null,
    sections: [
      section('configuracion', 'Configuración del servicio', 'Responsable, alcance, reglas de acceso y estado del servicio.', [
        { key: 'scope', label: 'Alcance', type: 'textarea' },
        { key: 'rules', label: 'Reglas de acceso', type: 'textarea' },
      ]),
    ],
  },
  {
    code: 'S02',
    title: 'Motor normativo',
    description:
      'Relaciona componentes, actividades, estándares, requisitos y evidencias sin duplicar información.',
    category: 'Servicios transversales',
    icon: 'compliance',
    kind: 'service',
    sort_order: 102,
    sync_key: null,
    sections: [
      section('configuracion', 'Configuración del servicio', 'Reglas de relación, aplicabilidad y versiones normativas.', [
        { key: 'scope', label: 'Alcance', type: 'textarea' },
        { key: 'rules', label: 'Reglas', type: 'textarea' },
      ]),
    ],
  },
  {
    code: 'S03',
    title: 'Gestión de archivos',
    description:
      'Almacenamiento centralizado, versiones y relaciones documentales reutilizables.',
    category: 'Servicios transversales',
    icon: 'compliance',
    kind: 'service',
    sort_order: 103,
    sync_key: null,
    sections: [
      section('configuracion', 'Configuración del servicio', 'Buckets, permisos, versiones y políticas de conservación.', [
        { key: 'scope', label: 'Alcance', type: 'textarea' },
        { key: 'rules', label: 'Políticas', type: 'textarea' },
      ]),
    ],
  },
  {
    code: 'S04',
    title: 'Notificaciones y alertas',
    description:
      'Correos, vencimientos, tareas y recordatorios para todos los componentes.',
    category: 'Servicios transversales',
    icon: 'compliance',
    kind: 'service',
    sort_order: 104,
    sync_key: null,
    sections: [
      section('configuracion', 'Configuración del servicio', 'Canales, destinatarios y reglas de alerta.', [
        { key: 'scope', label: 'Alcance', type: 'textarea' },
        { key: 'rules', label: 'Reglas de alerta', type: 'textarea' },
      ]),
    ],
  },
  {
    code: 'S05',
    title: 'Auditoría y trazabilidad',
    description:
      'Registro de quién creó, modificó, aprobó o cerró cada actividad.',
    category: 'Servicios transversales',
    icon: 'compliance',
    kind: 'service',
    sort_order: 105,
    sync_key: null,
    sections: [
      section('configuracion', 'Configuración del servicio', 'Eventos auditados, retención y consulta.', [
        { key: 'scope', label: 'Alcance', type: 'textarea' },
        { key: 'rules', label: 'Reglas', type: 'textarea' },
      ]),
    ],
  },
  {
    code: 'S06',
    title: 'Reportes y analítica',
    description:
      'Tableros, informes, exportaciones y consolidación de información.',
    category: 'Servicios transversales',
    icon: 'compliance',
    kind: 'service',
    sort_order: 106,
    sync_key: null,
    sections: [
      section('configuracion', 'Configuración del servicio', 'Reportes disponibles, periodicidad y destinatarios.', [
        { key: 'scope', label: 'Alcance', type: 'textarea' },
        { key: 'rules', label: 'Reglas', type: 'textarea' },
      ]),
    ],
  },
];

export const SGSST_COMPONENT_BY_CODE = new Map(
  SGSST_COMPONENTS.map((component) => [component.code, component]),
);

export function isSgsstComponentCode(code: string): boolean {
  return SGSST_COMPONENT_BY_CODE.has(code);
}

export function isSgsstSection(
  component: SgsstComponentDefinition,
  sectionCode: string,
): boolean {
  return component.sections.some((section) => section.code === sectionCode);
}


