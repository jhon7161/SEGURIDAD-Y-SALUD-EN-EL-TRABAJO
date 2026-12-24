import { gestorNormativoSearchUrl } from '../sstLegalCatalog';

/**
 * Base de conocimiento de Talento Humano para el asistente.
 *
 * Cada ficha resume una regla laboral vigente y la conecta con los módulos
 * reales de la app. Es orientación operativa: no reemplaza la revisión del
 * abogado laboralista ni del área de Talento Humano.
 */
export interface HrKnowledgeTopic {
  id: string;
  title: string;
  aliases: string[];
  summary: string;
  keyPoints: string[];
  appSteps: string[];
  route: string;
  routeLabel: string;
  extraLinks?: Array<{ label: string; to: string; description?: string }>;
  standards?: string[];
  legalBasis: string;
  officialUrl: string;
  sourceLabel: string;
  note?: string;
  keywords: string[];
}

const CST_URL =
  'https://www.secretariasenado.gov.co/senado/basedoc/codigo_sustantivo_trabajo.html';

export const HR_KNOWLEDGE: HrKnowledgeTopic[] = [
  {
    id: 'hr-contrato-trabajo',
    title: 'Contrato de trabajo, vinculación y período de prueba',
    aliases: [
      'contrato de trabajo',
      'contrato',
      'vinculación laboral',
      'vinculacion laboral',
      'periodo de prueba',
      'período de prueba',
      'contrato indefinido',
      'contrato a término fijo',
      'contrato por obra o labor',
      'tipos de contrato',
    ],
    summary:
      'El contrato de trabajo es el acuerdo por el cual una persona natural se obliga a prestar un servicio personal a otra (empleador) bajo dependencia o subordinación y a cambio de una remuneración. Puede ser verbal o escrito; el escrito debe constar por escrito cuando la ley lo exija y siempre es recomendable documentarlo.',
    keyPoints: [
      'Elementos esenciales: actividad personal, subordinación o dependencia y salario (CST, artículo 22).',
      'Modalidades principales: término indefinido, término fijo, obra o labor determinada y accidental o transitorio (CST, artículos 37 a 56).',
      'El contrato a término fijo debe constar por escrito y su duración no puede ser superior a tres años; es renovable.',
      'El período de prueba debe pactarse por escrito y tiene límites legales según la duración del contrato; durante él cualquiera de las partes puede terminar el contrato sin indemnización, salvo que se trate de fuero de maternidad.',
      'El empleador debe afiliar al trabajador a seguridad social (salud, pensión y ARL) y reportar novedades; la ARL es obligatoria desde el inicio de la relación laboral.',
      'Los contratistas independientes no tienen contrato laboral, pero la empresa debe verificar afiliación y riesgos cuando ejecutan labores en sus instalaciones.',
    ],
    appSteps: [
      'Registra al colaborador en /app/colaboradores con datos personales, cargo, sede y área.',
      'Crea el contrato o cargar el soporte en /app/juridica y usa «Cargar contrato y contratar» cuando esté pendiente.',
      'Completa la vinculación en /app/onboarding (checklist, afiliaciones e inducción).',
      'Registra las afiliaciones a EPS, pensión, ARL y caja en /app/afiliaciones.',
      'Programa la inducción en /app/sst/personas/induccion y verifica el EMO de ingreso en /app/sst/salud/emo.',
    ],
    route: '/app/onboarding',
    routeLabel: 'Abrir vinculación',
    extraLinks: [
      { label: 'Colaboradores', to: '/app/colaboradores', description: 'Datos del trabajador.' },
      { label: 'Contratos', to: '/app/juridica', description: 'Control contractual.' },
      { label: 'Afiliaciones', to: '/app/afiliaciones', description: 'Seguridad social.' },
    ],
    standards: ['1.1.4', '1.2.2'],
    legalBasis:
      'Código Sustantivo del Trabajo; Ley 100 de 1993; Decreto Ley 1295 de 1994; Ley 1562 de 2012.',
    officialUrl: CST_URL,
    sourceLabel: 'Secretaría del Senado - Código Sustantivo del Trabajo',
    keywords: [
      'contrato',
      'trabajo',
      'vinculacion',
      'periodo de prueba',
      'indefinido',
      'fijo',
      'obra labor',
      'subordinacion',
      'salario',
    ],
  },
  {
    id: 'hr-seguridad-social',
    title: 'Seguridad social, ARL y afiliaciones',
    aliases: [
      'seguridad social',
      'afiliación a seguridad social',
      'afiliacion a seguridad social',
      'arl',
      'eps',
      'pensión',
      'pension',
      'caja de compensación',
      'caja de compensacion',
      'cotización',
      'cotizacion',
      'novedades de seguridad social',
    ],
    summary:
      'Todo empleador debe afiliar a sus trabajadores al Sistema de Seguridad Social Integral (salud, pensión y riesgos laborales) y a la caja de compensación familiar, y reportar ingresos, retiros y novedades dentro de los plazos. La ARL cubre accidentes de trabajo y enfermedades laborales.',
    keyPoints: [
      'Salud y pensión se rigen por la Ley 100 de 1993; los riesgos laborales por el Decreto Ley 1295 de 1994 y la Ley 1562 de 2012.',
      'La afiliación a la ARL es obligatoria para todos los trabajadores dependientes y para los independientes que contraten riesgos laborales.',
      'La clasificación de actividad económica y nivel de riesgo (I a V) sigue el Decreto 768 de 2022; de ella depende la cotización a la ARL.',
      'El empleador debe reportar novedades de ingreso, retiro y variaciones de salario; la falta de reporte puede generar responsabilidad en el pago de prestaciones.',
      'Las sanciones por incumplimiento del SG-SST se calculan en UVT conforme al Decreto 2642 de 2022.',
      'Los contratistas independientes deben acreditar afiliación a riesgos laborales y salud; la empresa debe verificar antes de permitir el ingreso.',
    ],
    appSteps: [
      'Configura la actividad económica y el nivel de riesgo en /app/sst/direccion/actividad-economica.',
      'Registra o actualiza EPS, pensión, ARL y caja en /app/afiliaciones, con fechas y soportes.',
      'Adjunta el certificado de afiliación a la ARL y verifica vencimientos en /app/vencimientos.',
      'Revisa el estándar 1.1.4 en /app/sst/cumplimiento/estandares/1.1.4?tab=registro para la evidencia del SG-SST.',
    ],
    route: '/app/afiliaciones',
    routeLabel: 'Abrir afiliaciones',
    extraLinks: [
      { label: 'Actividad económica', to: '/app/sst/direccion/actividad-economica', description: 'Nivel de riesgo.' },
      { label: 'Estándar 1.1.4', to: '/app/sst/cumplimiento/estandares/1.1.4?tab=registro', description: 'Afiliación al SGRL.' },
    ],
    standards: ['1.1.4'],
    legalBasis:
      'Ley 100 de 1993; Decreto Ley 1295 de 1994; Ley 1562 de 2012; Decreto 768 de 2022; Decreto 2642 de 2022.',
    officialUrl: gestorNormativoSearchUrl('Ley 1562 de 2012'),
    sourceLabel: 'Gestor Normativo - búsqueda oficial',
    keywords: ['seguridad social', 'arl', 'eps', 'pension', 'caja', 'afiliacion', 'cotizacion', 'riesgos laborales'],
  },
  {
    id: 'hr-jornada',
    title: 'Jornada laboral, horas extras y recargos',
    aliases: [
      'jornada laboral',
      'jornada',
      'horas extras',
      'recargos',
      'jornada nocturna',
      '42 horas',
      'ley 2101',
      'ley 2466',
      'horario de trabajo',
      'turnos',
    ],
    summary:
      'La jornada ordinaria máxima se redujo de forma gradual a 42 horas semanales con la Ley 2101 de 2021. Desde el 15 de julio de 2026 el límite es de 42 horas semanales. El trabajo suplementario, nocturno, dominical o festivo se liquida con los recargos que estén vigentes.',
    keyPoints: [
      'Ley 2101 de 2021: reducción gradual de la jornada máxima a 42 horas semanales (47 en 2023, 46 en 2024, 44 en 2025 y 42 desde el 15 de julio de 2026).',
      'La jornada diaria ordinaria no puede exceder de 8 horas ni la nocturna de 6 horas, salvo las excepciones legales; la distribución semanal puede ser flexible por acuerdo.',
      'El trabajo suplementario requiere autorización y se paga con recargo; existe un límite legal de horas extras.',
      'La Ley 2466 de 2025 introdujo ajustes laborales con régimen de transición (jornada nocturna y recargos). Antes de liquidar, confirma el texto vigente y los parámetros configurados en la empresa.',
      'Los turnos y recargos deben reflejarse en nómina y en el control de jornada; no se deben confundir con la disponibilidad para emergencias.',
    ],
    appSteps: [
      'Configura áreas y sedes en /app/sedes.',
      'Programa turnos por área y fecha en /app/turnos; usa plantillas de jornada y recargos.',
      'Revisa «Parámetros de liquidación» en /app/turnos; los porcentajes aplican a toda la empresa.',
      'Liquida la nómina mensual en /app/nomina y verifica los recargos y horas extras.',
      'Usa /app/novedades para permisos, licencias o incapacidades que afecten la programación.',
    ],
    route: '/app/turnos',
    routeLabel: 'Abrir cuadro de turnos',
    extraLinks: [
      { label: 'Nómina mensual', to: '/app/nomina', description: 'Liquidación y ajustes.' },
      { label: 'Novedades', to: '/app/novedades', description: 'Ausencias y licencias.' },
    ],
    legalBasis: 'Código Sustantivo del Trabajo; Ley 2101 de 2021; Ley 2466 de 2025 (revisar transición).',
    officialUrl: gestorNormativoSearchUrl('Ley 2101 de 2021'),
    sourceLabel: 'Gestor Normativo - búsqueda oficial',
    note: 'Los porcentajes y transiciones de la Ley 2466 de 2025 deben confirmarse en el texto oficial antes de aplicarlos en nómina.',
    keywords: ['jornada', 'horas extras', 'recargos', 'nocturna', '42 horas', 'turnos', 'horario', '2101', '2466'],
  },
  {
    id: 'hr-maternidad-paternidad',
    title: 'Maternidad, paternidad, licencia de lactancia y Salas Amigas',
    aliases: [
      'licencia de maternidad',
      'licencia de paternidad',
      'maternidad',
      'paternidad',
      'lactancia',
      'hora de lactancia',
      'salas amigas',
      'sala amiga de la familia lactante',
      'fuero de maternidad',
      'embarazo',
      'permiso de lactancia',
    ],
    summary:
      'La legislación laboral protege la maternidad y la lactancia: licencia de maternidad de 18 semanas, licencia de paternidad de 2 semanas, descanso remunerado para lactancia y fuero de maternidad. Las entidades y empresas obligadas deben adecuar Salas Amigas de la Familia Lactante.',
    keyPoints: [
      'Licencia de maternidad: 18 semanas (Ley 1822 de 2017), reconocida por la EPS cuando se cumplen los requisitos de cotización.',
      'Licencia de paternidad: 2 semanas (Ley 2114 de 2021); el empleador debe reconocerla y reportar la novedad.',
      'Descanso remunerado para lactancia: la trabajadora tiene derecho a dos descansos diarios de 30 minutos o a una hora al inicio o final de la jornada para amamantar, según el CST y las reglas vigentes.',
      'Fuero de maternidad: la trabajadora en embarazo o lactancia no puede ser despedida sin autorización del inspector de trabajo, salvo justa causa comprobada.',
      'Salas Amigas: Ley 1823 de 2017 y Resolución 2423 de 2018; se reporta una Resolución 610 de 2026 como posible actualización, pendiente de verificación oficial.',
      'La empresa debe registrar la novedad de licencia en nómina y en el sistema de seguridad social.',
    ],
    appSteps: [
      'Reporta la licencia o novedad en /app/novedades con el soporte de la EPS o ARL.',
      'Verifica la afiliación y el certificado de nacimiento en /app/afiliaciones.',
      'Si la empresa está obligada, registra el espacio de Sala Amiga en el plan anual 2.4.1 y en el estándar 3.1.7.',
      'Revisa la protección de estabilidad laboral en /app/estabilidad-laboral.',
      'Deja evidencia de la adecuación, dotación y protocolo de uso en /app/sst/mejora.',
    ],
    route: '/app/novedades',
    routeLabel: 'Reportar novedad',
    extraLinks: [
      { label: 'Estabilidad laboral', to: '/app/estabilidad-laboral', description: 'Fuero y protección reforzada.' },
      { label: 'Plan de mejoramiento 7.1.4', to: '/app/sst/cumplimiento/estandares/7.1.4?tab=registro', description: 'Acciones y evidencia.' },
    ],
    standards: ['3.1.7', '1.1.2', '2.4.1'],
    legalBasis:
      'Código Sustantivo del Trabajo; Ley 1822 de 2017; Ley 2114 de 2021; Ley 1823 de 2017; Resolución 2423 de 2018 (revisar Res. 610 de 2026).',
    officialUrl: gestorNormativoSearchUrl('Ley 1823 de 2017'),
    sourceLabel: 'Gestor Normativo - búsqueda oficial',
    note: 'La Resolución 610 de 2026 está reportada como actualización de Salas Amigas, pero no se ha cargado como vigente hasta confirmar su texto oficial.',
    keywords: ['maternidad', 'paternidad', 'lactancia', 'salas amigas', 'fuero', 'embarazo', 'licencia', '1822', '2114', '1823'],
  },
  {
    id: 'hr-licencias-permisos',
    title: 'Vacaciones, licencias y permisos',
    aliases: [
      'vacaciones',
      'licencia remunerada',
      'licencia no remunerada',
      'permiso laboral',
      'licencia por luto',
      'calamidad doméstica',
      'calamidad domestica',
      'licencia por matrimonio',
      'día de la familia',
      'dia de la familia',
      'permiso para votar',
    ],
    summary:
      'El CST y las normas laborales regulan vacaciones, licencias remuneradas y no remuneradas y permisos. Las condiciones específicas pueden variar por reglamento interno, convención colectiva o contrato.',
    keyPoints: [
      'Vacaciones anuales: 15 días hábiles remunerados por cada año de servicio (CST, artículo 186); pueden acumularse o compensarse en dinero solo en los casos permitidos.',
      'Licencia por luto: hasta 5 días hábiles por fallecimiento de familiar en los términos de la ley (Ley 1280 de 2009).',
      'Licencia por calamidad doméstica: se otorga según la gravedad y el reglamento interno o la convención; no es un permiso automático ilimitado.',
      'Licencias no remuneradas: deben pactarse por escrito y no generan salario, pero pueden afectar prestaciones y seguridad social.',
      'Permisos para citas médicas, trámites o deberes cívicos: revisa el reglamento interno y las reglas convencionales; documenta la ausencia.',
      'La empresa debe registrar la novedad para que impacte turnos, nómina y seguridad social.',
    ],
    appSteps: [
      'Abre /app/novedades y pulsa «Nueva novedad».',
      'Elige el tipo de novedad (licencia, permiso, vacaciones u otro), completa fechas y descripción.',
      'Adjunta el soporte y envía la solicitud.',
      'El coordinador la revisa en «Por revisar» y aprueba o rechaza con observaciones.',
      'Las ausencias aprobadas afectan el cuadro de turnos y la nómina.',
    ],
    route: '/app/novedades',
    routeLabel: 'Abrir Novedades',
    extraLinks: [
      { label: 'Nómina', to: '/app/nomina', description: 'Liquidación del período.' },
      { label: 'Turnos', to: '/app/turnos', description: 'Programación y ausencias.' },
    ],
    legalBasis: 'Código Sustantivo del Trabajo; Ley 1280 de 2009; reglamento interno y convención colectiva.',
    officialUrl: CST_URL,
    sourceLabel: 'Secretaría del Senado - Código Sustantivo del Trabajo',
    keywords: ['vacaciones', 'licencia', 'permiso', 'luto', 'calamidad', 'matrimonio', 'remunerada', 'novedad'],
  },
  {
    id: 'hr-acoso-laboral',
    title: 'Acoso laboral y Comité de Convivencia Laboral',
    aliases: [
      'acoso laboral',
      'comité de convivencia laboral',
      'comite de convivencia laboral',
      'ccl',
      'cocla',
      'convivencia laboral',
      'maltrato laboral',
      'persecución laboral',
      'persecucion laboral',
      'ley 1010',
    ],
    summary:
      'La Ley 1010 de 2006 previene, corrige y sanciona el acoso laboral. El Comité de Convivencia Laboral (CCL) es la instancia interna para prevenir y atender estos conflictos, conforme a la Resolución 3461 de 2025.',
    keyPoints: [
      'Conductas de acoso laboral: maltrato laboral, persecución laboral, discriminación, entorpecimiento, inequidad laboral y desprotección laboral (Ley 1010 de 2006).',
      'La Resolución 3461 de 2025 derogó las Resoluciones 652 y 1356 de 2012 y actualizó la conformación, período de dos años, funciones y tiempos de atención del CCL.',
      'El CCL no es competente para conocer casos de acoso sexual; esos casos se tramitan por la ruta de la Ley 2365 de 2024.',
      'La Ley 2209 de 2022 amplió a tres años el término de caducidad de las acciones derivadas del acoso laboral.',
      'El empleador debe prevenir, investigar y sancionar el acoso laboral y garantizar la confidencialidad de las quejas.',
      'La reforma laboral (Ley 2466 de 2025) refuerza la prevención de violencia, acoso y discriminación en el trabajo.',
    ],
    appSteps: [
      'Gestiona la conformación y elección del CCL en /app/sst/personas/comites (pestaña Convivencia Laboral).',
      'Reporta situaciones de convivencia o condiciones peligrosas en /app/sst/casos/nuevo; no uses este canal para acoso sexual.',
      'Adjunta actas, reglamento y evidencia en los estándares 1.1.8 y 1.1.2.',
      'Crea acciones de mejora en el plan 7.1.4 cuando se detecten casos o riesgos psicosociales.',
    ],
    route: '/app/sst/personas/comites',
    routeLabel: 'Abrir Comités y elecciones',
    extraLinks: [
      { label: 'Reportar caso', to: '/app/sst/casos/nuevo', description: 'Canal confidencial de reporte.' },
      { label: 'Estándar 1.1.8', to: '/app/sst/cumplimiento/estandares/1.1.8?tab=registro', description: 'Conformación del CCL.' },
    ],
    standards: ['1.1.8', '1.1.2'],
    legalBasis:
      'Ley 1010 de 2006; Ley 2209 de 2022; Resolución 3461 de 2025; Ley 2466 de 2025.',
    officialUrl: gestorNormativoSearchUrl('Resolución 3461 de 2025'),
    sourceLabel: 'Gestor Normativo - búsqueda oficial',
    keywords: ['acoso laboral', 'convivencia', 'ccl', 'cocla', 'comite', 'maltrato', 'persecucion', '1010', '3461'],
  },
  {
    id: 'hr-acoso-sexual',
    title: 'Acoso sexual laboral y ruta de protección',
    aliases: [
      'acoso sexual',
      'acoso sexual laboral',
      'ley 2365',
      'ley 2365 de 2024',
      'decreto 405',
      'decreto 1040',
      'violencia sexual',
      'discriminación',
      'discriminacion',
      'violencia basada en género',
      'violencia basada en genero',
      'represalias',
    ],
    summary:
      'La Ley 2365 de 2024 adoptó medidas de prevención, protección y atención del acoso sexual en el ámbito laboral. El Comité de Convivencia Laboral no es competente: la ruta la lidera la alta dirección o Talento Humano con protocolo confidencial y medidas de protección frente a represalias.',
    keyPoints: [
      'La Ley 2365 de 2024 aplica a empleadores públicos y privados y establece medidas de prevención, atención y protección.',
      'El Decreto 405 de 2025 reglamenta la multa por despedir a la víctima denunciante de acoso sexual y las medidas de protección.',
      'El Decreto 1040 de 2026 reglamenta medidas de protección del trabajo digno frente a acoso, violencia, violencia basada en género y discriminación.',
      'La Ley 2466 de 2025 incorpora un capítulo de violencia, acoso y discriminación en el mundo del trabajo.',
      'El CCL no debe tramitar casos de acoso sexual; la empresa debe tener un protocolo específico, confidencial y con enfoque de género.',
      'Se deben documentar la recepción de la queja, las medidas inmediatas de protección, la investigación y el seguimiento.',
    ],
    appSteps: [
      'Usa un canal confidencial de reporte; no registres el caso en el Comité de Convivencia.',
      'Documenta el protocolo, la ruta de atención y las medidas de protección en el plan de mejora y en los estándares 1.1.8 y 1.1.2.',
      'Capacita a la alta dirección, Talento Humano y trabajadores; deja evidencia en el plan anual 2.4.1.',
      'Si necesitas reportar una situación, acude a Talento Humano o a la alta dirección y conserva copia del soporte.',
    ],
    route: '/app/sst/cumplimiento/estandares/1.1.8?tab=registro',
    routeLabel: 'Evidencia del protocolo (1.1.8)',
    extraLinks: [
      { label: 'Comités', to: '/app/sst/personas/comites', description: 'Recuerda: el CCL no tramita acoso sexual.' },
      { label: 'Plan de mejoramiento', to: '/app/sst/cumplimiento/estandares/7.1.4?tab=registro', description: 'Acciones y seguimiento.' },
    ],
    standards: ['1.1.8', '1.1.2', '7.1.4'],
    legalBasis:
      'Ley 2365 de 2024; Decreto 405 de 2025; Decreto 1040 de 2026; Ley 2466 de 2025.',
    officialUrl: gestorNormativoSearchUrl('Ley 2365 de 2024'),
    sourceLabel: 'Gestor Normativo - búsqueda oficial',
    keywords: ['acoso sexual', '2365', '405', '1040', 'violencia', 'discriminacion', 'represalias', 'proteccion', 'genero'],
  },
  {
    id: 'hr-teletrabajo',
    title: 'Teletrabajo, trabajo en casa, trabajo remoto y desconexión laboral',
    aliases: [
      'teletrabajo',
      'trabajo en casa',
      'trabajo remoto',
      'desconexión laboral',
      'desconexion laboral',
      'home office',
      'trabajo desde casa',
      'ley 1221',
      'ley 2088',
      'ley 2121',
      'ley 2191',
    ],
    summary:
      'Colombia regula tres modalidades: teletrabajo (Ley 1221 de 2008), trabajo en casa (Ley 2088 de 2021) y trabajo remoto (Ley 2121 de 2021). La Ley 2191 de 2022 garantiza el derecho a la desconexión laboral.',
    keyPoints: [
      'Teletrabajo: modalidad voluntaria, con acuerdo escrito, uso de tecnologías de la información y afiliación a riesgos laborales; puede ser autónomo, móvil o suplementario (Ley 1221 de 2008 y Decreto 884 de 2012).',
      'Trabajo en casa: habilitado para actividades excepcionales o especiales; no modifica la naturaleza del contrato (Ley 2088 de 2021).',
      'Trabajo remoto: el trabajador presta el servicio fuera de las instalaciones usando TIC; se rige por la Ley 2121 de 2021 y los decretos reglamentarios.',
      'El empleador debe verificar condiciones de seguridad y salud, dotación, riesgos psicosociales y derecho a la desconexión.',
      'Desconexión laboral: fuera de la jornada no hay obligación de responder comunicaciones, salvo las excepciones legales de fuerza mayor o emergencia (Ley 2191 de 2022).',
      'Los accidentes en trabajo remoto o teletrabajo pueden considerarse laborales si ocurren en el ejercicio de la actividad; documenta el puesto y las condiciones.',
    ],
    appSteps: [
      'Incluye la modalidad y condiciones en el contrato o acuerdo en /app/juridica.',
      'Capacita sobre riesgos y desconexión; registra la actividad en /app/sst/mejora (tipo capacitación).',
      'Evalúa los riesgos del puesto remoto en /app/sst/riesgos y registra el EMO en /app/sst/salud/emo.',
      'Gestiona permisos y ausencias en /app/novedades.',
    ],
    route: '/app/sst/riesgos',
    routeLabel: 'Evaluar riesgos del puesto',
    extraLinks: [
      { label: 'Capacitación', to: '/app/sst/personas/induccion', description: 'Cursos y certificados.' },
      { label: 'Novedades', to: '/app/novedades', description: 'Permisos y ausencias.' },
    ],
    standards: ['4.1.1', '1.2.1', '3.1.4'],
    legalBasis:
      'Ley 1221 de 2008; Ley 2088 de 2021; Ley 2121 de 2021; Ley 2191 de 2022; Decretos 884 de 2012, 649 de 2022, 555 de 2022 y 1227 de 2022.',
    officialUrl: gestorNormativoSearchUrl('Ley 2121 de 2021'),
    sourceLabel: 'Gestor Normativo - búsqueda oficial',
    keywords: ['teletrabajo', 'trabajo en casa', 'trabajo remoto', 'desconexion', 'home office', '1221', '2088', '2121', '2191'],
  },
  {
    id: 'hr-riesgo-psicosocial',
    title: 'Riesgo psicosocial y salud mental',
    aliases: [
      'riesgo psicosocial',
      'psicosocial',
      'salud mental',
      'estrés laboral',
      'estres laboral',
      'batería de riesgo psicosocial',
      'bateria de riesgo psicosocial',
      'faktorer',
      'acoso',
      'carga mental',
      'decreto 728',
      'resolución 2764',
    ],
    summary:
      'La empresa debe identificar, evaluar, intervenir y vigilar los factores de riesgo psicosocial y promover la salud mental. La batería vigente es la de la Resolución 2764 de 2022 y el Decreto 728 de 2025 adicionó el Capítulo 13 al Decreto 1072 de 2015.',
    keyPoints: [
      'Resolución 2646 de 2008: obligaciones de identificación, evaluación, prevención, intervención y monitoreo de los factores de riesgo psicosocial.',
      'Resolución 2764 de 2022: adopta la batería de instrumentos, guía técnica y protocolos; derogó la Resolución 2404 de 2019.',
      'Decreto 728 de 2025: adiciona el Capítulo 13 al Decreto 1072 de 2015 para promover la salud mental y prevenir trastornos mentales y consumo de sustancias psicoactivas.',
      'Ley 1616 de 2013: garantiza el derecho a la salud mental; los riesgos psicosociales deben abordarse también desde el SG-SST.',
      'La batería se aplica de forma agregada y confidencial; no se cargan respuestas individuales ni diagnósticos.',
      'Periodicidad de la batería: anual cuando el riesgo es alto y cada dos años cuando es medio o bajo, según la norma.',
    ],
    appSteps: [
      'Registra la aplicación agregada de la batería en /app/sst/salud/sve?program=psicosocial.',
      'Incluye los factores psicosociales en la matriz de peligros en /app/sst/riesgos.',
      'Registra las actividades de promoción de la salud mental en /app/sst/entorno-saludable.',
      'Crea acciones de intervención en /app/sst/cumplimiento/estandares/7.1.4?tab=registro.',
    ],
    route: '/app/sst/salud/sve?program=psicosocial',
    routeLabel: 'Batería de riesgo psicosocial',
    extraLinks: [
      { label: 'Entorno saludable', to: '/app/sst/entorno-saludable', description: 'Promoción y bienestar.' },
      { label: 'Matriz GTC 45', to: '/app/sst/riesgos', description: 'Peligros psicosociales.' },
    ],
    standards: ['3.1.4', '4.1.1', '3.1.7'],
    legalBasis:
      'Resolución 2646 de 2008; Resolución 2764 de 2022; Decreto 728 de 2025; Ley 1616 de 2013.',
    officialUrl: gestorNormativoSearchUrl('Resolución 2764 de 2022'),
    sourceLabel: 'Gestor Normativo - búsqueda oficial',
    keywords: ['psicosocial', 'salud mental', 'estres', 'bateria', '2764', '2646', '728', 'carga mental', 'factores'],
  },
  {
    id: 'hr-inclusion-discapacidad',
    title: 'Inclusión laboral, discapacidad y estabilidad laboral reforzada',
    aliases: [
      'discapacidad',
      'inclusión laboral',
      'inclusion laboral',
      'estabilidad laboral reforzada',
      'fuero de salud',
      'fuero sindical',
      'ajustes razonables',
      'reubicación laboral',
      'reubicacion laboral',
      'ley 361',
      'ley 1618',
    ],
    summary:
      'Las personas con discapacidad tienen derecho a la inclusión laboral, ajustes razonables y estabilidad laboral reforzada. La empresa debe prevenir la discriminación y adaptar el puesto cuando existan recomendaciones médico-laborales.',
    keyPoints: [
      'Ley 361 de 1997 y Ley 1618 de 2013: promoción de la inclusión y protección de los derechos de las personas con discapacidad.',
      'Estabilidad laboral reforzada: personas con limitaciones de salud certificadas, embarazadas, lactantes, sindicalizadas y otras poblaciones protegidas requieren autorización del inspector de trabajo para el despido cuando aplica.',
      'Ajustes razonables: adaptaciones al puesto, horario, herramientas o tareas que permitan desempeñar el trabajo sin discriminación.',
      'El EMO y las recomendaciones médico-laborales son confidenciales; la empresa debe implementar las restricciones y hacer seguimiento.',
      'La reubicación laboral debe documentarse con fechas, cargo, sede y seguimiento.',
    ],
    appSteps: [
      'Consulta y registra la protección en /app/estabilidad-laboral.',
      'Gestiona recomendaciones y reubicaciones en /app/sst/salud/reubicaciones y /app/sst/salud/emo.',
      'Registra ajustes razonables y evidencia en /app/sst/mejora y en el estándar 3.1.6.',
      'Evita decisiones de despido sin concepto legal y autorización cuando aplique.',
    ],
    route: '/app/estabilidad-laboral',
    routeLabel: 'Abrir estabilidad laboral',
    extraLinks: [
      { label: 'Reubicaciones', to: '/app/sst/salud/reubicaciones', description: 'Ajustes y seguimiento.' },
      { label: 'EMO', to: '/app/sst/salud/emo', description: 'Recomendaciones médicas.' },
    ],
    standards: ['3.1.6'],
    legalBasis: 'Ley 361 de 1997; Ley 1618 de 2013; Ley 1751 de 2015; Código Sustantivo del Trabajo.',
    officialUrl: gestorNormativoSearchUrl('Ley 1618 de 2013'),
    sourceLabel: 'Gestor Normativo - búsqueda oficial',
    keywords: ['discapacidad', 'inclusion', 'estabilidad', 'fuero', 'ajustes', 'reubicacion', 'recomendaciones', '361', '1618'],
  },
  {
    id: 'hr-proteccion-datos',
    title: 'Protección de datos, confidencialidad e historia clínica',
    aliases: [
      'protección de datos',
      'proteccion de datos',
      'datos personales',
      'historia clínica',
      'historia clinica',
      'confidencialidad',
      'privacidad',
      'reserva médica',
      'reserva medica',
      'ley 1581',
      'habeas data',
      'datos sensibles',
    ],
    summary:
      'Los datos personales y especialmente los datos de salud son sensibles y requieren autorización, finalidad y medidas de seguridad. La historia clínica ocupacional es reservada y debe custodiarse por 20 años conforme a la Resolución 1843 de 2025.',
    keyPoints: [
      'Ley 1581 de 2012 y Decreto 1377 de 2013: principios, autorización, finalidad, derechos del titular y seguridad de la información.',
      'Los datos de salud son datos sensibles; su tratamiento requiere medidas reforzadas y no puede usarse para discriminar.',
      'Historia clínica: reservada; solo accede el personal autorizado y el trabajador. La Ley 1751 de 2015 y la Ley 1090 de 2006 refuerzan la confidencialidad.',
      'Resolución 1843 de 2025: custodia de la historia clínica ocupacional por 20 años y prohibición de pruebas de embarazo, VIH, alcoholemia o sustancias psicoactivas no autorizadas.',
      'El asistente trabaja con datos agregados y no envía información clínica ni datos identificables a servicios externos.',
      'Los permisos sst.medical.read controlan quién puede ver el detalle clínico del EMO.',
    ],
    appSteps: [
      'Revisa los permisos de los roles en /app/roles y asigna sst.medical.read solo a quien lo necesite.',
      'Adjunta los documentos clínicos como PDF en /app/sst/salud/emo y evita escribirlos en campos de texto abiertos.',
      'Registra la evidencia de custodia y política de privacidad en el estándar 3.1.5.',
      'Para la batería psicosocial usa solo datos agregados en /app/sst/salud/sve?program=psicosocial.',
    ],
    route: '/app/sst/salud/emo',
    routeLabel: 'Abrir EMO',
    extraLinks: [
      { label: 'Roles y permisos', to: '/app/roles', description: 'Control de acceso.' },
      { label: 'Estándar 3.1.5', to: '/app/sst/cumplimiento/estandares/3.1.5?tab=registro', description: 'Custodia de historias clínicas.' },
    ],
    standards: ['3.1.5', '3.1.4'],
    legalBasis:
      'Ley 1581 de 2012; Decreto 1377 de 2013; Ley 1751 de 2015; Ley 1090 de 2006; Resolución 1843 de 2025.',
    officialUrl: gestorNormativoSearchUrl('Ley 1581 de 2012'),
    sourceLabel: 'Gestor Normativo - búsqueda oficial',
    keywords: ['datos', 'privacidad', 'confidencialidad', 'historia clinica', 'reserva', '1581', 'habeas data', 'sensibles', 'custodia'],
  },
  {
    id: 'hr-terminacion',
    title: 'Terminación del contrato, indemnización y liquidación',
    aliases: [
      'terminación del contrato',
      'terminacion del contrato',
      'despido',
      'despido justo',
      'indemnización',
      'indemnizacion',
      'renuncia',
      'preaviso',
      'liquidación laboral',
      'liquidacion laboral',
      'fuero',
      'retiro',
    ],
    summary:
      'El contrato puede terminar por causas legales, por mutuo acuerdo, por renuncia, por justa causa o sin justa causa. La terminación sin justa causa genera indemnización según el tipo de contrato y el tiempo de servicio; con fuero requiere autorización previa.',
    keyPoints: [
      'Causales de terminación: muerte del trabajador, mutuo acuerdo, renuncia, justa causa, terminación de obra o labor, vencimiento del plazo fijo, liquidación de la empresa y decisión unilateral sin justa causa (CST).',
      'Justa causa: debe invocarse por escrito y dentro de los plazos legales; el empleador debe probar la causa.',
      'Terminación sin justa causa: indemnización según el CST (artículo 64) y el tipo de contrato; en término fijo, indemnización por el tiempo restante.',
      'Trabajadores con fuero (maternidad, salud, sindical, etc.): requieren autorización del inspector de trabajo antes del despido.',
      'Liquidación: salarios, prestaciones sociales, vacaciones y aportes; verifica descuentos y conceptos.',
      'La Ley 2466 de 2025 introdujo cambios laborales; revisa con el abogado laboralista antes de aplicar una terminación.',
    ],
    appSteps: [
      'Revisa la protección del colaborador en /app/estabilidad-laboral antes de cualquier decisión.',
      'Actualiza el contrato y los soportes en /app/juridica.',
      'Liquida salarios y prestaciones en /app/nomina.',
      'Gestiona la novedad de retiro en /app/afiliaciones y los documentos en /app/vencimientos.',
      'Documenta la causa y conserva el soporte en el expediente laboral.',
    ],
    route: '/app/estabilidad-laboral',
    routeLabel: 'Revisar estabilidad laboral',
    extraLinks: [
      { label: 'Contratos', to: '/app/juridica', description: 'Soportes contractuales.' },
      { label: 'Nómina', to: '/app/nomina', description: 'Liquidación.' },
    ],
    legalBasis: 'Código Sustantivo del Trabajo; Ley 2466 de 2025 (revisar texto vigente).',
    officialUrl: CST_URL,
    sourceLabel: 'Secretaría del Senado - Código Sustantivo del Trabajo',
    note: 'Antes de despedir a una persona con fuero o en período de protección especial, consulta al abogado laboralista y verifica la autorización del inspector de trabajo.',
    keywords: ['despido', 'terminacion', 'indemnizacion', 'renuncia', 'preaviso', 'liquidacion', 'fuero', 'retiro', 'justa causa'],
  },
  {
    id: 'hr-prestaciones-nomina',
    title: 'Nómina, prestaciones sociales y aportes',
    aliases: [
      'nómina',
      'nomina',
      'prestaciones sociales',
      'prima de servicios',
      'cesantías',
      'cesantias',
      'intereses de cesantías',
      'intereses de cesantias',
      'vacaciones',
      'auxilio de transporte',
      'aportes',
      'deducciones',
      'desprendible de pago',
    ],
    summary:
      'La nómina liquida salarios, horas extras, recargos, auxilio de transporte, prestaciones sociales y aportes. Las prestaciones sociales incluyen prima de servicios, cesantías, intereses de cesantías y vacaciones.',
    keyPoints: [
      'Prestaciones sociales: prima de servicios, cesantías, intereses sobre cesantías y vacaciones (CST y Ley 100 de 1993).',
      'Auxilio de transporte: aplica a trabajadores que devenguen hasta 2 salarios mínimos y que se desplacen al lugar de trabajo, según las reglas vigentes.',
      'Aportes a seguridad social: salud, pensión y ARL a cargo del empleador y del trabajador según los porcentajes legales; la ARL depende del nivel de riesgo.',
      'Deducciones: solo las autorizadas por ley o por el trabajador por escrito; verifica retención en la fuente y embargos.',
      'Horas extras, recargos nocturnos, dominicales y festivos deben estar soportados en el control de jornada o turnos.',
      'La liquidación debe entregarse con el desprendible de pago y reflejar las novedades aprobadas.',
    ],
    appSteps: [
      'Crea el periodo mensual en /app/nomina y pulsa «Crear periodo».',
      'Revisa novedades aprobadas de /app/novedades, turnos de /app/turnos y ajustes manuales justificados.',
      'Verifica los conceptos y descarga los reportes del periodo.',
      'Ante dudas de un concepto, revisa la parametrización y consulta a Talento Humano.',
    ],
    route: '/app/nomina',
    routeLabel: 'Abrir nómina mensual',
    extraLinks: [
      { label: 'Turnos', to: '/app/turnos', description: 'Horas y recargos.' },
      { label: 'Novedades', to: '/app/novedades', description: 'Incapacidades y licencias.' },
    ],
    legalBasis: 'Código Sustantivo del Trabajo; Ley 100 de 1993; normas de nómina y seguridad social.',
    officialUrl: CST_URL,
    sourceLabel: 'Secretaría del Senado - Código Sustantivo del Trabajo',
    keywords: ['nomina', 'prestaciones', 'prima', 'cesantias', 'intereses', 'vacaciones', 'auxilio', 'aportes', 'deducciones', 'desprendible'],
  },
  {
    id: 'hr-capacitacion-sst',
    title: 'Formación, curso de 50 horas y licencia del responsable SST',
    aliases: [
      'curso de 50 horas',
      'curso 50 horas',
      'licencia en salud ocupacional',
      'licencia sst',
      'responsable del sg-sst',
      'capacitación sst',
      'capacitacion sst',
      'formación sst',
      'formacion sst',
      'resolución 4927',
      'resolucion 4927',
    ],
    summary:
      'El responsable del SG-SST debe tener licencia vigente en Salud Ocupacional o Seguridad y Salud en el Trabajo y acreditar el curso virtual de 50 horas. La empresa debe contar con un programa de capacitación anual y evidencia de asistencia y evaluación.',
    keyPoints: [
      'La Resolución 0312 de 2019 exige que el responsable del SG-SST acredite licencia vigente y el curso virtual de 50 horas (Resolución 4927 de 2016).',
      'El nivel de formación y la experiencia del responsable dependen del número de estándares aplicables (7, 21 o 60).',
      'El programa de capacitación debe cubrir a todos los trabajadores, contratistas y poblaciones que ejecutan labores para la empresa.',
      'La inducción debe ser previa al inicio de labores y la reinducción anual o cuando cambien los riesgos.',
      'Cada actividad debe tener lista de asistencia, evaluación y evidencia de eficacia.',
      'Verifica la vigencia de la licencia y la norma que la regula; se ha reportado una Resolución 908 de 2025, pendiente de confirmación oficial.',
    ],
    appSteps: [
      'Registra la designación y soportes del responsable en /app/sst/cumplimiento/estandares/1.1.1?tab=registro.',
      'Programa la capacitación anual en el estándar 1.2.1 y registra cada actividad en /app/sst/mejora?new=1&type=capacitacion.',
      'Crea cursos de inducción y reinducción con cuestionario en /app/sst/personas/induccion.',
      'Acredita el curso de 50 horas en el estándar 1.2.3.',
    ],
    route: '/app/sst/cumplimiento/estandares/1.2.3?tab=registro',
    routeLabel: 'Curso de 50 horas (1.2.3)',
    extraLinks: [
      { label: 'Inducción', to: '/app/sst/personas/induccion', description: 'Cursos y certificados.' },
      { label: 'Responsable SST', to: '/app/sst/cumplimiento/estandares/1.1.1?tab=registro', description: 'Designación y licencia.' },
    ],
    standards: ['1.1.1', '1.2.1', '1.2.2', '1.2.3'],
    legalBasis: 'Resolución 0312 de 2019; Resolución 4927 de 2016; Decreto 1072 de 2015.',
    officialUrl: gestorNormativoSearchUrl('Resolución 4927 de 2016'),
    sourceLabel: 'Gestor Normativo - búsqueda oficial',
    keywords: ['curso', '50 horas', 'licencia', 'responsable', 'capacitacion', 'induccion', 'reinduccion', '4927', '1.2.3'],
  },
];

export function findHrTopicForPath(pathname: string): HrKnowledgeTopic | null {
  const path = pathname.split('?')[0].replace(/\/+$/, '');
  if (path === '/app/novedades') return HR_KNOWLEDGE.find((topic) => topic.id === 'hr-licencias-permisos') ?? null;
  if (path === '/app/estabilidad-laboral') {
    return HR_KNOWLEDGE.find((topic) => topic.id === 'hr-inclusion-discapacidad') ?? null;
  }
  if (path === '/app/turnos' || path === '/app/nomina') {
    return HR_KNOWLEDGE.find((topic) => topic.id === 'hr-jornada') ?? null;
  }
  return null;
}
