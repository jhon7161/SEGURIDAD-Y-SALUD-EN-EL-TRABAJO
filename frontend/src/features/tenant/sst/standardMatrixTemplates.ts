import type { SstMatrixColumn, SstMatrixRow } from '../../api/tenantApi';
import { newMatrixRowId } from './matrices/matrixUtils';
import { EXTRA_MATRIX_TEMPLATES } from './standardMatrixTemplatesExtra';
import { STANDARD_EXAMPLE_ROWS } from './standardExampleCatalog';

export interface StandardMatrixTemplate {
  code: string;
  title: string;
  description: string;
  columns: SstMatrixColumn[];
  exampleRows: Array<Record<string, string | number | null>>;
}

function row(cells: Record<string, string | number | null>): SstMatrixRow {
  return { id: newMatrixRowId(), cells, source_ref: null };
}

const TEMPLATES: StandardMatrixTemplate[] = [
  {
    code: '1.2.1',
    title: 'Programa de capacitación de promoción y prevención',
    description:
      'Planifica las capacitaciones por tema, público, fecha y responsable. Cada fila es una actividad del programa anual.',
    columns: [
      { key: 'activity', label: 'Actividad', type: 'text', width: 220 },
      { key: 'topic', label: 'Tema', type: 'text', width: 220 },
      { key: 'audience', label: 'Público objetivo', type: 'text', width: 180 },
      { key: 'scheduled_date', label: 'Fecha programada', type: 'date', width: 140 },
      { key: 'responsible', label: 'Responsable', type: 'text', width: 180 },
      {
        key: 'status',
        label: 'Estado',
        type: 'select',
        width: 130,
        options: ['Programada', 'Ejecutada', 'Reprogramada', 'Cancelada'],
      },
      { key: 'evidence', label: 'Evidencia', type: 'text', width: 220 },
    ],
    exampleRows: [
      {
        activity: 'Inducción en identificación de peligros',
        topic: 'Matriz GTC 45 y reporte de actos inseguros',
        audience: 'Todo el personal',
        scheduled_date: '2026-02-15',
        responsible: 'Responsable SST',
        status: 'Programada',
        evidence: 'Lista de asistencia y evaluación',
      },
      {
        activity: 'Uso y cuidado de EPP',
        topic: 'Selección, inspección y reposición de EPP',
        audience: 'Operarios y contratistas',
        scheduled_date: '2026-04-20',
        responsible: 'Responsable SST',
        status: 'Programada',
        evidence: 'Acta y certificados',
      },
      {
        activity: 'Comité de convivencia',
        topic: 'Prevención del acoso laboral',
        audience: 'COPASST y Comité de Convivencia',
        scheduled_date: '2026-06-10',
        responsible: 'Talento Humano',
        status: 'Programada',
        evidence: 'Acta de reunión',
      },
    ],
  },
  {
    code: '2.4.1',
    title: 'Plan Anual de Trabajo',
    description:
      'Organiza las actividades del SG-SST con objetivo, responsable, fechas, presupuesto y estado. Esta matriz reemplaza el cuadro de texto del plan.',
    columns: [
      { key: 'activity', label: 'Actividad', type: 'text', width: 240 },
      { key: 'objective', label: 'Objetivo', type: 'textarea', width: 260 },
      { key: 'responsible', label: 'Responsable', type: 'text', width: 180 },
      { key: 'start_date', label: 'Fecha inicio', type: 'date', width: 140 },
      { key: 'end_date', label: 'Fecha fin', type: 'date', width: 140 },
      { key: 'budget', label: 'Presupuesto', type: 'currency', width: 130 },
      {
        key: 'status',
        label: 'Estado',
        type: 'select',
        width: 130,
        options: ['Pendiente', 'En ejecución', 'Cumplida', 'Atrasada'],
      },
      { key: 'evidence', label: 'Evidencia', type: 'text', width: 220 },
    ],
    exampleRows: [
      {
        activity: 'Actualizar la matriz de peligros',
        objective: 'Identificar y valorar los riesgos de todas las áreas',
        responsible: 'Responsable SST',
        start_date: '2026-01-15',
        end_date: '2026-02-28',
        budget: 0,
        status: 'Pendiente',
        evidence: 'Matriz GTC 45 actualizada',
      },
      {
        activity: 'Ejecutar el programa de capacitación',
        objective: 'Cubrir al menos el 80% de los trabajadores',
        responsible: 'Talento Humano',
        start_date: '2026-02-01',
        end_date: '2026-11-30',
        budget: 5000000,
        status: 'Pendiente',
        evidence: 'Listas de asistencia y certificados',
      },
      {
        activity: 'Auditoría anual del SG-SST',
        objective: 'Verificar la implementación y eficacia del sistema',
        responsible: 'Auditor interno',
        start_date: '2026-10-01',
        end_date: '2026-10-31',
        budget: 0,
        status: 'Pendiente',
        evidence: 'Informe de auditoría',
      },
    ],
  },
  {
    code: '2.5.1',
    title: 'Archivo y retención documental',
    description:
      'Registra cada documento archivado, su caja o ubicación física, el tiempo de retención y el responsable. Los PDF se cargan en evidencias.',
    columns: [
      { key: 'document', label: 'Documento', type: 'text', width: 240 },
      {
        key: 'document_type',
        label: 'Tipo',
        type: 'select',
        width: 150,
        options: ['Acta', 'Política', 'Certificado', 'Programa', 'Registro', 'Otro'],
      },
      { key: 'box', label: 'Caja', type: 'text', width: 110 },
      { key: 'location', label: 'Ubicación física', type: 'text', width: 200 },
      { key: 'retention', label: 'Retención', type: 'text', width: 150 },
      { key: 'responsible', label: 'Responsable', type: 'text', width: 180 },
      { key: 'date', label: 'Fecha de archivo', type: 'date', width: 140 },
      { key: 'evidence', label: 'Evidencia PDF', type: 'text', width: 220 },
    ],
    exampleRows: [
      {
        document: 'Actas COPASST 2026',
        document_type: 'Acta',
        box: 'Caja 1',
        location: 'Archivador SST, oficina administrativa',
        retention: '20 años',
        responsible: 'Responsable SST',
        date: '2026-01-31',
        evidence: 'PDF del acta mensual',
      },
      {
        document: 'Certificados de capacitación',
        document_type: 'Certificado',
        box: 'Caja 2',
        location: 'Archivador de Talento Humano',
        retention: '20 años',
        responsible: 'Talento Humano',
        date: '2026-06-30',
        evidence: 'Certificados firmados',
      },
      {
        document: 'Evaluaciones médicas ocupacionales',
        document_type: 'Registro',
        box: 'Caja 3',
        location: 'Archivo confidencial de salud',
        retention: '20 años',
        responsible: 'Médico ocupacional',
        date: '2026-12-31',
        evidence: 'Conceptos médicos',
      },
    ],
  },
  {
    code: '2.7.1',
    title: 'Matriz legal SST',
    description:
      'Normas generales aplicables a toda empresa y normas específicas que la empresa agregue o retire. Revisa la vigencia y la evidencia de cumplimiento.',
    columns: [
      { key: 'norm', label: 'Norma', type: 'text', width: 220 },
      { key: 'year', label: 'Año', type: 'number', width: 90 },
      { key: 'article', label: 'Artículo / capítulo', type: 'text', width: 140 },
      { key: 'requirement', label: 'Requisito aplicable', type: 'textarea', width: 280 },
      { key: 'applies_to', label: 'Aplica a', type: 'text', width: 180 },
      { key: 'responsible', label: 'Responsable', type: 'text', width: 180 },
      {
        key: 'compliance',
        label: 'Cumplimiento',
        type: 'select',
        width: 130,
        options: ['Cumple', 'Parcial', 'No cumple', 'No aplica'],
      },
      { key: 'evidence', label: 'Evidencia', type: 'text', width: 220 },
    ],
    exampleRows: [
      {
        norm: 'Decreto 1072 de 2015',
        year: 2015,
        article: 'Libro 2, Parte 2, Título 4',
        requirement: 'Implementar el SG-SST y sus obligaciones',
        applies_to: 'Toda la empresa',
        responsible: 'Gerente y Responsable SST',
        compliance: 'Parcial',
        evidence: 'Matriz de autoevaluación y plan de trabajo',
      },
      {
        norm: 'Resolución 0312 de 2019',
        year: 2019,
        article: 'Artículos 12 a 28',
        requirement: 'Cumplir los estándares mínimos según riesgo y número de trabajadores',
        applies_to: 'Toda la empresa',
        responsible: 'Responsable SST',
        compliance: 'Parcial',
        evidence: 'Autoevaluación de estándares',
      },
      {
        norm: 'Ley 1562 de 2012',
        year: 2012,
        article: 'Artículos 1 a 10',
        requirement: 'Afiliación al SG-SST, reporte de AT/EL y obligaciones de la ARL',
        applies_to: 'Toda la empresa',
        responsible: 'Talento Humano',
        compliance: 'Cumple',
        evidence: 'Afiliaciones y reportes FURAT/FUREL',
      },
      {
        norm: 'Resolución 2346 de 2007',
        year: 2007,
        article: 'Artículos 1 a 12',
        requirement: 'Realizar evaluaciones médicas ocupacionales y custodiar las historias clínicas',
        applies_to: 'Trabajadores expuestos',
        responsible: 'Médico ocupacional',
        compliance: 'Parcial',
        evidence: 'Conceptos médicos y custodia',
      },
      {
        norm: 'Resolución 1401 de 2007',
        year: 2007,
        article: 'Artículos 1 a 12',
        requirement: 'Investigar incidentes, accidentes y enfermedades laborales',
        applies_to: 'Toda la empresa',
        responsible: 'Responsable SST',
        compliance: 'Parcial',
        evidence: 'Informes de investigación',
      },
    ],
  },
  {
    code: '3.1.3',
    title: 'Información al médico de los perfiles de cargo',
    description:
      'Matriz que informa al médico evaluador el cargo, las tareas, el medio donde se desarrolla la labor, los riesgos y los EPP.',
    columns: [
      { key: 'position', label: 'Cargo', type: 'text', width: 180 },
      { key: 'tasks', label: 'Tareas', type: 'textarea', width: 260 },
      { key: 'environment', label: 'Medio en que se desarrolla', type: 'textarea', width: 260 },
      { key: 'risks', label: 'Riesgos del cargo', type: 'textarea', width: 260 },
      { key: 'epp', label: 'EPP requerido', type: 'textarea', width: 220 },
      { key: 'restrictions', label: 'Restricciones o recomendaciones', type: 'textarea', width: 220 },
      { key: 'doctor', label: 'Médico o IPS', type: 'text', width: 200 },
      { key: 'sent_date', label: 'Fecha de envío', type: 'date', width: 140 },
      { key: 'evidence', label: 'Evidencia', type: 'text', width: 220 },
    ],
    exampleRows: [
      {
        position: 'Auxiliar administrativo',
        tasks: 'Digitación, atención presencial y archivo',
        environment: 'Oficina con pantalla y puesto de trabajo',
        risks: 'Ergonómico, visual y psicosocial',
        epp: 'No aplica EPP especial',
        restrictions: 'Mantener pausas activas',
        doctor: 'IPS ocupacional',
        sent_date: '2026-01-20',
        evidence: 'Perfil enviado por correo certificado',
      },
      {
        position: 'Operario de aseo',
        tasks: 'Barrido, limpieza y manejo de residuos',
        environment: 'Áreas comunes y baños',
        risks: 'Biológico, químico y biomecánico',
        epp: 'Guantes, respirador y overol',
        restrictions: 'Uso permanente de EPP',
        doctor: 'IPS ocupacional',
        sent_date: '2026-01-20',
        evidence: 'Perfil enviado por correo certificado',
      },
    ],
  },
  {
    code: '3.1.9',
    title: 'Eliminación de residuos y sistema globalmente armonizado',
    description:
      'Clasifica los residuos con el sistema globalmente armonizado (SGA), registra el gestor, el manifiesto y la disposición. Agrega los residuos que maneja la empresa.',
    columns: [
      { key: 'waste', label: 'Residuo', type: 'text', width: 200 },
      {
        key: 'sga_classification',
        label: 'Clasificación SGA',
        type: 'select',
        width: 180,
        options: [
          'Inflamable',
          'Corrosivo',
          'Tóxico',
          'Reactivo',
          'Explosivo',
          'Oxidante',
          'Peligro para la salud',
          'No peligroso',
        ],
      },
      { key: 'hazard', label: 'Peligro o precaución', type: 'textarea', width: 240 },
      { key: 'manager', label: 'Gestor autorizado', type: 'text', width: 200 },
      { key: 'manifest_number', label: 'Manifiesto', type: 'text', width: 150 },
      { key: 'disposal_date', label: 'Fecha de disposición', type: 'date', width: 150 },
      { key: 'evidence', label: 'Evidencia', type: 'text', width: 220 },
    ],
    exampleRows: [
      {
        waste: 'Residuos biosanitarios',
        sga_classification: 'Peligro para la salud',
        hazard: 'Riesgo biológico; manipular con guantes y bolsa roja',
        manager: 'Gestor autorizado de residuos',
        manifest_number: 'MAN-2026-001',
        disposal_date: '2026-02-10',
        evidence: 'Certificado de disposición',
      },
      {
        waste: 'Solventes y pinturas',
        sga_classification: 'Inflamable',
        hazard: 'Mantener alejado de fuentes de ignición',
        manager: 'Gestor autorizado de residuos peligrosos',
        manifest_number: 'MAN-2026-002',
        disposal_date: '2026-03-15',
        evidence: 'Manifiesto y certificado',
      },
      {
        waste: 'Residuos ordinarios',
        sga_classification: 'No peligroso',
        hazard: 'Separar en bolsa negra',
        manager: 'Servicio de aseo municipal',
        manifest_number: 'N/A',
        disposal_date: '2026-01-31',
        evidence: 'Registro de entrega',
      },
    ],
  },
  {
    code: '3.3.1',
    title: 'Medición de la frecuencia de accidentalidad',
    description:
      'Calcula el índice de frecuencia con el número de trabajadores y el número de accidentes, conforme al artículo 30 de la Resolución 0312 de 2019. El resultado se calcula automáticamente con la fórmula de la fila y se alimenta de las investigaciones AT de 3.2.1.',
    columns: [
      { key: 'period', label: 'Periodo', type: 'text', width: 140 },
      {
        key: 'workers',
        label: 'Número de trabajadores',
        type: 'number',
        width: 170,
      },
      { key: 'accidents', label: 'Número de AT', type: 'number', width: 130 },
      { key: 'goal', label: 'Meta', type: 'number', width: 110 },
      {
        key: 'result',
        label: 'Índice de frecuencia',
        type: 'formula',
        width: 160,
        formula: '({accidents} / {workers}) * 100',
      },
      { key: 'analysis', label: 'Análisis', type: 'textarea', width: 260 },
    ],
    exampleRows: [
      {
        period: 'Enero 2026',
        workers: 25,
        accidents: 1,
        goal: 5,
        analysis: 'Un accidente leve; se refuerza la inducción.',
      },
      {
        period: 'Febrero 2026',
        workers: 26,
        accidents: 0,
        goal: 5,
        analysis: 'Sin accidentes reportados.',
      },
    ],
  },
  {
    code: '1.1.6',
    title: 'Actas y participación del COPASST',
    description:
      'Los integrantes se toman del módulo de comités y elecciones. Aquí se registran las actas de las reuniones mensuales, la participación, la capacitación y los compromisos.',
    columns: [
      { key: 'act_number', label: 'Acta', type: 'text', width: 120 },
      { key: 'meeting_date', label: 'Fecha de reunión', type: 'date', width: 140 },
      { key: 'topics', label: 'Temas tratados', type: 'textarea', width: 280 },
      { key: 'attendees', label: 'Participantes', type: 'textarea', width: 240 },
      { key: 'training', label: 'Capacitación realizada', type: 'textarea', width: 240 },
      { key: 'commitments', label: 'Compromisos y responsables', type: 'textarea', width: 260 },
      { key: 'evidence', label: 'Evidencia / acta firmada', type: 'text', width: 220 },
    ],
    exampleRows: [
      {
        act_number: 'ACTA COPASST 01-2026',
        meeting_date: '2026-01-30',
        topics: 'Revisión de la matriz de peligros y del plan de trabajo',
        attendees: 'Presidente, secretario y representantes de los trabajadores',
        training: 'Identificación de peligros y reporte de actos inseguros',
        commitments: 'Actualizar la matriz de peligros; responsable SST; 28/02/2026',
        evidence: 'PDF del acta firmada',
      },
      {
        act_number: 'ACTA COPASST 02-2026',
        meeting_date: '2026-02-27',
        topics: 'Seguimiento a recomendaciones y EPP',
        attendees: 'Integrantes del COPASST',
        training: 'Uso y cuidado de EPP',
        commitments: 'Verificar entrega de EPP; Talento Humano; 15/03/2026',
        evidence: 'PDF del acta firmada',
      },
    ],
  },
  {
    code: '1.1.8',
    title: 'Actas y participación del Comité de Convivencia',
    description:
      'Los integrantes se toman del módulo de comités y elecciones. Aquí se registran las reuniones, casos tratados, capacitación y compromisos del Comité de Convivencia Laboral.',
    columns: [
      { key: 'act_number', label: 'Acta', type: 'text', width: 120 },
      { key: 'meeting_date', label: 'Fecha de reunión', type: 'date', width: 140 },
      { key: 'topics', label: 'Temas o casos tratados', type: 'textarea', width: 280 },
      { key: 'attendees', label: 'Participantes', type: 'textarea', width: 240 },
      { key: 'training', label: 'Capacitación realizada', type: 'textarea', width: 240 },
      { key: 'commitments', label: 'Compromisos y responsables', type: 'textarea', width: 260 },
      { key: 'evidence', label: 'Evidencia / acta firmada', type: 'text', width: 220 },
    ],
    exampleRows: [
      {
        act_number: 'ACTA CCL 01-2026',
        meeting_date: '2026-01-28',
        topics: 'Prevención del acoso laboral y ruta de atención',
        attendees: 'Integrantes del Comité de Convivencia',
        training: 'Ley 1010 de 2006 y protocolo interno',
        commitments: 'Divulgar la ruta de atención; Talento Humano; 28/02/2026',
        evidence: 'PDF del acta firmada',
      },
      {
        act_number: 'ACTA CCL 02-2026',
        meeting_date: '2026-02-25',
        topics: 'Seguimiento a casos y clima laboral',
        attendees: 'Integrantes del Comité de Convivencia',
        training: 'Manejo confidencial de casos',
        commitments: 'Actualizar el registro de casos; secretario; 15/03/2026',
        evidence: 'PDF del acta firmada',
      },
    ],
  },
  {
    code: '3.2.1',
    title: 'Reporte de accidentes de trabajo y enfermedades laborales',
    description:
      'Registra los eventos y sus reportes a la ARL. Los PDF de FURAT y FUREL se cargan en evidencias y se filtran automáticamente por trabajador.',
    columns: [
      { key: 'event_date', label: 'Fecha del evento', type: 'date', width: 140 },
      {
        key: 'event_type',
        label: 'Tipo',
        type: 'select',
        width: 120,
        options: ['AT', 'EL', 'Incidente'],
      },
      { key: 'worker', label: 'Trabajador', type: 'text', width: 200 },
      { key: 'report_date', label: 'Fecha de reporte', type: 'date', width: 140 },
      { key: 'arl_report_number', label: 'Número de reporte ARL', type: 'text', width: 170 },
      { key: 'furat_reference', label: 'FURAT', type: 'text', width: 200 },
      { key: 'furel_reference', label: 'FUREL', type: 'text', width: 200 },
      { key: 'notes', label: 'Descripción y seguimiento', type: 'textarea', width: 280 },
    ],
    exampleRows: [
      {
        event_date: '2026-02-12',
        event_type: 'AT',
        worker: 'Nombre del trabajador',
        report_date: '2026-02-12',
        arl_report_number: 'ARL-2026-001',
        furat_reference: 'FURAT firmado por el trabajador',
        furel_reference: 'No aplica',
        notes: 'Evento reportado el mismo día; investigación en curso.',
      },
      {
        event_date: '2026-03-05',
        event_type: 'EL',
        worker: 'Nombre del trabajador',
        report_date: '2026-03-06',
        arl_report_number: 'ARL-2026-002',
        furat_reference: 'No aplica',
        furel_reference: 'FUREL con concepto de la ARL',
        notes: 'Enfermedad laboral en calificación.',
      },
    ],
  },
];

TEMPLATES.push(...EXTRA_MATRIX_TEMPLATES);

export const STANDARD_MATRIX_TEMPLATES = new Map(
  TEMPLATES.map((template) => [template.code, template]),
);

export function getStandardMatrixTemplate(
  code: string,
): StandardMatrixTemplate | null {
  return STANDARD_MATRIX_TEMPLATES.get(code) ?? null;
}

export function templateRows(
  template: StandardMatrixTemplate,
): SstMatrixRow[] {
  const examples =
    STANDARD_EXAMPLE_ROWS[template.code] ?? template.exampleRows;
  return examples.map(row);
}
