export interface RoleResponsibility {
  article: string;
  text: string;
  standardCodes: string[];
}

export interface SstRoleProfile {
  id: string;
  title: string;
  shortTitle: string;
  description: string;
  legalBasis: string;
  responsibilities: RoleResponsibility[];
}

export const SST_ROLE_PROFILES: SstRoleProfile[] = [
  {
    id: 'empleador',
    title: 'Empleador o contratante',
    shortTitle: 'Empleador',
    description:
      'Lidera e implementa el SG-SST con alcance sobre todos los centros de trabajo y todos los trabajadores, independientemente de su forma de contratación o vinculación.',
    legalBasis:
      'Decreto 1072 de 2015, artículos 2.2.4.6.1, 2.2.4.6.4, 2.2.4.6.5 a 2.2.4.6.8, 2.2.4.6.17, 2.2.4.6.24 a 2.2.4.6.31 y 2.2.4.6.35',
    responsibilities: [
      {
        article: 'Art. 2.2.4.6.4',
        text: 'Liderar e implementar el SG-SST con la participación de los trabajadores y contratistas, aplicando el ciclo PHVA y garantizando el control de los peligros y riesgos.',
        standardCodes: ['1.1.1', '1.1.2', '2.1.1'],
      },
      {
        article: 'Art. 2.2.4.6.5 y 2.2.4.6.6',
        text: 'Establecer por escrito la política de SST, específica para la empresa, fechada y firmada por el representante legal, difundirla y revisarla como mínimo una vez al año.',
        standardCodes: ['2.1.1'],
      },
      {
        article: 'Art. 2.2.4.6.7',
        text: 'Definir objetivos de SST orientados a identificar peligros y controlar riesgos, proteger la seguridad y salud con mejora continua y cumplir la normatividad aplicable.',
        standardCodes: ['2.2.1'],
      },
      {
        article: 'Art. 2.2.4.6.8 num. 1 a 3',
        text: 'Firmar y divulgar la política, asignar y comunicar responsabilidades en todos los niveles y exigir rendición de cuentas anual documentada.',
        standardCodes: ['2.1.1', '1.1.2', '2.6.1'],
      },
      {
        article: 'Art. 2.2.4.6.8 num. 4',
        text: 'Definir y asignar los recursos financieros, técnicos y el personal necesario para diseñar, implementar, revisar y mejorar las medidas de prevención y control.',
        standardCodes: ['1.1.3'],
      },
      {
        article: 'Art. 2.2.4.6.8 num. 5 y parágrafo',
        text: 'Garantizar el cumplimiento de la normatividad aplicable y mantener actualizada la matriz legal del Sistema General de Riesgos Laborales.',
        standardCodes: ['2.7.1'],
      },
      {
        article:
          'Art. 2.2.4.6.8 num. 6 y arts. 2.2.4.6.15, 2.2.4.6.23 y 2.2.4.6.24',
        text: 'Adoptar disposiciones para identificar peligros, evaluar y valorar riesgos y establecer controles siguiendo la jerarquía de eliminación, sustitución, ingeniería, controles administrativos y EPP.',
        standardCodes: ['4.1.1', '4.1.2', '4.2.1'],
      },
      {
        article: 'Art. 2.2.4.6.8 num. 7 y arts. 2.2.4.6.17 y 2.2.4.6.18',
        text: 'Diseñar y desarrollar el Plan de Trabajo Anual con objetivos medibles, metas, actividades, responsables, cronograma y recursos, firmado por el empleador y el responsable del SG-SST.',
        standardCodes: ['2.4.1', '2.2.1'],
      },
      {
        article: 'Art. 2.2.4.6.8 num. 8 a 11',
        text: 'Implementar prevención y promoción de riesgos laborales, garantizar la participación de los trabajadores y del COPASST o Vigía, designar el responsable SST e integrar la SST en los sistemas de gestión y decisiones de la empresa.',
        standardCodes: ['1.1.2', '2.8.1', '1.1.1'],
      },
      {
        article: 'Art. 2.2.4.6.8 num. 10 y art. 2.2.4.6.35',
        text: 'Garantizar un responsable del SG-SST con perfil, licencia y curso virtual de cincuenta (50) horas, y apoyar sus funciones de planeación, ejecución, evaluación y reporte a la alta dirección.',
        standardCodes: ['1.1.1', '1.2.3'],
      },
      {
        article: 'Art. 2.2.4.6.25',
        text: 'Implementar y mantener el plan de prevención, preparación y respuesta ante emergencias, con identificación de amenazas, vulnerabilidad, brigada, capacitación y simulacros al menos una vez al año.',
        standardCodes: ['5.1.1', '5.1.2'],
      },
      {
        article: 'Art. 2.2.4.6.26 a 2.2.4.6.28',
        text: 'Aplicar la gestión del cambio, incluir criterios de SST en adquisiciones y contratación, verificar la afiliación a riesgos laborales y comunicar peligros y riesgos a proveedores, contratistas y subcontratistas.',
        standardCodes: ['2.11.1', '2.9.1', '2.10.1', '1.1.4'],
      },
      {
        article: 'Art. 2.2.4.6.29 a 2.2.4.6.34',
        text: 'Realizar la auditoría anual y la revisión por la alta dirección, investigar incidentes, accidentes y enfermedades laborales, implementar acciones preventivas, correctivas y de mejora y mantener la mejora continua.',
        standardCodes: ['6.1.2', '6.1.3', '3.2.2', '7.1.1', '7.1.4'],
      },
      {
        article: 'Art. 2.2.4.6.12 y 2.2.4.6.13',
        text: 'Mantener disponibles, actualizados y conservados los documentos y registros del SG-SST, incluida la retención mínima de veinte (20) años de los registros señalados en la norma.',
        standardCodes: ['2.5.1', '3.1.5'],
      },
    ],
  },
  {
    id: 'alta-direccion',
    title: 'Alta dirección',
    shortTitle: 'Alta dirección',
    description:
      'Dirige y controla la empresa; revisa el desempeño del SG-SST, asegura recursos y decide las acciones de mejora.',
    legalBasis:
      'Decreto 1072 de 2015, artículos 2.2.4.6.2 num. 6, 2.2.4.6.4, 2.2.4.6.8 y 2.2.4.6.31',
    responsibilities: [
      {
        article: 'Art. 2.2.4.6.31',
        text: 'Realizar por lo menos una vez al año la revisión del SG-SST, de manera proactiva y reactiva, para determinar el cumplimiento de la política y los objetivos y el control de los riesgos.',
        standardCodes: ['6.1.3', '7.1.2'],
      },
      {
        article: 'Art. 2.2.4.6.31 nums. 1 a 7',
        text: 'Revisar la eficacia de las estrategias, el cumplimiento del Plan Anual, la suficiencia de recursos, la capacidad del SG-SST, la necesidad de cambios en el sistema, la eficacia de seguimientos anteriores y los resultados de indicadores y auditorías.',
        standardCodes: ['6.1.3', '2.4.1', '6.1.1'],
      },
      {
        article: 'Art. 2.2.4.6.31 nums. 8 a 14',
        text: 'Analizar nuevas prioridades y objetivos estratégicos, la aplicación y eficacia de controles, la participación de los trabajadores, el cumplimiento normativo y establecer acciones de mejora continua.',
        standardCodes: ['6.1.3', '1.1.2', '2.7.1', '7.1.2'],
      },
      {
        article: 'Art. 2.2.4.6.31 nums. 15 a 24',
        text: 'Hacer seguimiento al cumplimiento de planes y metas, inspeccionar puestos, máquinas, equipos e instalaciones, vigilar condiciones de trabajo y salud, mantener actualizada la identificación de peligros y analizar incidentes, ausentismo, pérdidas y efectividad de programas de rehabilitación.',
        standardCodes: ['6.1.3', '4.1.1', '4.2.4', '3.1.4', '3.2.3'],
      },
      {
        article: 'Art. 2.2.4.6.31 parágrafo',
        text: 'Documentar y divulgar los resultados de la revisión al COPASST o Vigía y al responsable del SG-SST para que se definan e implementen las acciones preventivas, correctivas y de mejora.',
        standardCodes: ['6.1.3', '7.1.1'],
      },
      {
        article: 'Art. 2.2.4.6.8 nums. 1 a 4',
        text: 'Aprobar y respaldar la política, los objetivos, las responsabilidades y los recursos necesarios para la implementación y sostenibilidad del SG-SST.',
        standardCodes: ['2.1.1', '2.2.1', '1.1.3'],
      },
    ],
  },
  {
    id: 'responsable-sst',
    title: 'Responsable del SG-SST',
    shortTitle: 'Responsable SST',
    description:
      'Persona designada por el empleador para planear, organizar, dirigir, desarrollar y aplicar el SG-SST, con perfil y capacitación acorde con la normatividad.',
    legalBasis:
      'Decreto 1072 de 2015, artículos 2.2.4.6.8 num. 10, 2.2.4.6.19, 2.2.4.6.31 parágrafo y 2.2.4.6.35',
    responsibilities: [
      {
        article: 'Art. 2.2.4.6.8 num. 10.1',
        text: 'Planear, organizar, dirigir, desarrollar y aplicar el SG-SST y realizar como mínimo una vez al año su evaluación.',
        standardCodes: ['1.1.1', '2.3.1', '6.1.1'],
      },
      {
        article: 'Art. 2.2.4.6.8 num. 10.2',
        text: 'Informar a la alta dirección sobre el funcionamiento y los resultados del SG-SST.',
        standardCodes: ['1.1.1', '6.1.3'],
      },
      {
        article: 'Art. 2.2.4.6.8 num. 10.3',
        text: 'Promover la participación de todos los miembros de la empresa en la implementación del SG-SST.',
        standardCodes: ['1.1.2'],
      },
      {
        article: 'Art. 2.2.4.6.19',
        text: 'Definir, documentar y hacer seguimiento a los indicadores de estructura, proceso y resultado con su ficha técnica y alineados con el plan estratégico.',
        standardCodes: ['6.1.1', '3.3.1'],
      },
      {
        article: 'Art. 2.2.4.6.31 parágrafo',
        text: 'Recibir los resultados de la revisión por la alta dirección y definir e implementar las acciones preventivas, correctivas y de mejora a que haya lugar.',
        standardCodes: ['6.1.3', '7.1.1', '7.1.2'],
      },
      {
        article: 'Art. 2.2.4.6.35',
        text: 'Acreditar el curso virtual de cincuenta (50) horas sobre el SG-SST y mantener vigente el certificado.',
        standardCodes: ['1.2.3', '1.1.1'],
      },
      {
        article: 'Art. 2.2.4.6.31 y art. 2.2.4.6.13',
        text: 'Coordinar la revisión anual, conservar y controlar los documentos y registros del SG-SST y garantizar su disponibilidad y trazabilidad.',
        standardCodes: ['6.1.3', '2.5.1', '3.1.5'],
      },
    ],
  },
  {
    id: 'trabajadores',
    title: 'Trabajadores',
    shortTitle: 'Trabajadores',
    description:
      'Participan activamente en el cuidado de su salud, el cumplimiento del SG-SST y el reporte de peligros y condiciones de trabajo.',
    legalBasis:
      'Decreto 1072 de 2015, artículos 2.2.4.6.10, 2.2.4.6.14 y 2.2.4.6.8 num. 9',
    responsibilities: [
      {
        article: 'Art. 2.2.4.6.10 num. 1 y 2',
        text: 'Procurar el cuidado integral de su salud y suministrar información clara, veraz y completa sobre su estado de salud.',
        standardCodes: ['3.1.1', '2.8.1'],
      },
      {
        article: 'Art. 2.2.4.6.10 num. 3',
        text: 'Cumplir las normas, reglamentos e instrucciones del SG-SST de la empresa.',
        standardCodes: ['1.1.2'],
      },
      {
        article: 'Art. 2.2.4.6.10 num. 4',
        text: 'Informar oportunamente al empleador o contratante sobre los peligros y riesgos latentes en su sitio de trabajo.',
        standardCodes: ['4.1.1', '2.8.1'],
      },
      {
        article: 'Art. 2.2.4.6.10 num. 5',
        text: 'Participar en las actividades de capacitación en seguridad y salud en el trabajo definidas en el plan de capacitación del SG-SST.',
        standardCodes: ['1.2.1', '1.2.2'],
      },
      {
        article: 'Art. 2.2.4.6.10 num. 6',
        text: 'Participar y contribuir al cumplimiento de los objetivos del SG-SST.',
        standardCodes: ['1.1.2', '2.2.1'],
      },
      {
        article: 'Art. 2.2.4.6.14 y art. 2.2.4.6.8 num. 9',
        text: 'Usar los canales de comunicación y autorreporte de condiciones de trabajo y salud, y participar en la identificación de peligros y en las actividades de prevención.',
        standardCodes: ['2.8.1', '4.1.2'],
      },
    ],
  },
  {
    id: 'copasst-vigia',
    title: 'COPASST o Vigía de Seguridad y Salud en el Trabajo',
    shortTitle: 'COPASST / Vigía',
    description:
      'Representa a empleador y trabajadores en la promoción, seguimiento y control del SG-SST y participa en las decisiones de prevención.',
    legalBasis:
      'Decreto 1072 de 2015, artículos 2.2.4.6.8 num. 9, 2.2.4.6.9, 2.2.4.6.15, 2.2.4.6.25, 2.2.4.6.29 a 2.2.4.6.33 y Resolución 2013 de 1986, artículo 11',
    responsibilities: [
      {
        article: 'Art. 2.2.4.6.8 num. 9',
        text: 'Participar en la ejecución de la política, funcionar con el tiempo y los recursos necesarios y conocer el desarrollo de todas las etapas del SG-SST.',
        standardCodes: ['1.1.2', '1.1.6', '1.1.8'],
      },
      {
        article: 'Art. 2.2.4.6.15 y art. 2.2.4.6.8 num. 9',
        text: 'Participar en la identificación de peligros y evaluación de riesgos y conocer los resultados de las evaluaciones de los ambientes de trabajo.',
        standardCodes: ['4.1.2', '4.1.4'],
      },
      {
        article: 'Art. 2.2.4.6.25 y Res. 2013 de 1986 art. 11',
        text: 'Participar en la implementación y seguimiento del plan de prevención, preparación y respuesta ante emergencias y en los simulacros.',
        standardCodes: ['5.1.1', '5.1.2'],
      },
      {
        article: 'Art. 2.2.4.6.29',
        text: 'Participar en la planificación de la auditoría anual de cumplimiento del SG-SST.',
        standardCodes: ['6.1.4', '6.1.2'],
      },
      {
        article: 'Art. 2.2.4.6.32 parágrafo 2',
        text: 'Integrar, como mínimo, el equipo investigador de incidentes, accidentes de trabajo y enfermedades laborales.',
        standardCodes: ['3.2.2'],
      },
      {
        article: 'Art. 2.2.4.6.31 parágrafo y art. 2.2.4.6.13',
        text: 'Recibir y divulgar los resultados de la revisión por la alta dirección y conservar las actas de sus reuniones y actuaciones.',
        standardCodes: ['6.1.3', '1.1.6', '1.1.8', '2.5.1'],
      },
      {
        article: 'Art. 2.2.4.6.9',
        text: 'Recibir capacitación y asesoría técnica de la ARL en los aspectos relativos al SG-SST.',
        standardCodes: ['1.1.7', '1.1.4'],
      },
      {
        article: 'Res. 2013 de 1986 art. 11',
        text: 'Ejercer funciones de promoción, vigilancia y control del SG-SST, inspecciones, investigación de AT/EL y archivo de actas.',
        standardCodes: ['6.1.2', '3.2.2', '4.2.4'],
      },
    ],
  },
  {
    id: 'arl',
    title: 'Administradora de Riesgos Laborales (ARL)',
    shortTitle: 'ARL',
    description:
      'Capacita, asesora y brinda asistencia técnica a la empresa y al COPASST o Vigía en la implementación del SG-SST.',
    legalBasis:
      'Decreto 1072 de 2015, artículos 2.2.4.6.9, 2.2.4.6.36 parágrafo y 2.2.4.6.37 parágrafo 2',
    responsibilities: [
      {
        article: 'Art. 2.2.4.6.9',
        text: 'Capacitar al COPASST o Vigía de Seguridad y Salud en el Trabajo en los aspectos relativos al SG-SST.',
        standardCodes: ['1.1.7', '1.1.4'],
      },
      {
        article: 'Art. 2.2.4.6.9',
        text: 'Prestar asesoría y asistencia técnica a sus empresas y trabajadores afiliados en la implementación del SG-SST.',
        standardCodes: ['1.1.4'],
      },
      {
        article: 'Art. 2.2.4.6.37 parágrafo 2',
        text: 'Brindar asesoría, capacitación, campañas y asistencia técnica en las diferentes fases de implementación del SG-SST a todos sus afiliados obligados a adelantar este proceso.',
        standardCodes: ['1.1.4', '1.2.1'],
      },
      {
        article: 'Art. 2.2.4.6.37 parágrafo 2',
        text: 'Presentar informes semestrales en junio y diciembre a las Direcciones Territoriales del Ministerio del Trabajo sobre las actividades de asesoría, capacitación, campañas, asistencia técnica y grado de implementación del SG-SST.',
        standardCodes: ['1.1.4'],
      },
      {
        article: 'Art. 2.2.4.6.36 parágrafo',
        text: 'Realizar la vigilancia delegada del cumplimiento de las disposiciones del Capítulo 6 e informar a las Direcciones Territoriales del Ministerio del Trabajo los casos de no cumplimiento.',
        standardCodes: ['1.1.4'],
      },
    ],
  },
  {
    id: 'contratistas',
    title:
      'Contratistas, proveedores, trabajadores cooperados y trabajadores en misión',
    shortTitle: 'Contratistas y proveedores',
    description:
      'Cumplen las normas de SST durante el desarrollo del contrato y frente a sus propios trabajadores, subcontratistas, cooperados o en misión.',
    legalBasis:
      'Decreto 1072 de 2015, artículos 2.2.4.6.4 parágrafo 2, 2.2.4.6.26 a 2.2.4.6.28',
    responsibilities: [
      {
        article: 'Art. 2.2.4.6.28 parágrafo',
        text: 'Cumplir, frente a sus trabajadores o subcontratistas, con las responsabilidades del Capítulo 6 del Decreto 1072 de 2015.',
        standardCodes: ['2.10.1', '4.1.2'],
      },
      {
        article: 'Art. 2.2.4.6.28 num. 1 y 2',
        text: 'Participar en la evaluación y selección con criterios de SST y usar canales de comunicación para la gestión de seguridad y salud en el trabajo.',
        standardCodes: ['2.10.1', '2.8.1'],
      },
      {
        article: 'Art. 2.2.4.6.28 num. 3',
        text: 'Verificar antes del inicio y periódicamente la afiliación al Sistema General de Riesgos Laborales de su personal y permitir la verificación del contratante.',
        standardCodes: ['1.1.4', '2.10.1'],
      },
      {
        article: 'Art. 2.2.4.6.28 num. 4',
        text: 'Informar a sus trabajadores, previo al inicio del contrato, los peligros y riesgos generales y específicos de la zona de trabajo, las medidas de control y las medidas de prevención y atención de emergencias.',
        standardCodes: ['2.10.1', '4.1.2', '5.1.1'],
      },
      {
        article: 'Art. 2.2.4.6.28 num. 5',
        text: 'Instruir a sus trabajadores sobre el deber de informar al contratante los presuntos accidentes de trabajo y enfermedades laborales ocurridos durante el contrato.',
        standardCodes: ['3.2.1', '2.10.1'],
      },
      {
        article: 'Art. 2.2.4.6.28 num. 6',
        text: 'Verificar periódicamente y durante el contrato el cumplimiento de la normatividad de seguridad y salud en el trabajo por parte de sus trabajadores y subcontratistas.',
        standardCodes: ['2.10.1'],
      },
      {
        article: 'Art. 2.2.4.6.26',
        text: 'Informar y capacitar a los trabajadores relacionados antes de introducir cambios internos y adoptar medidas de prevención y control.',
        standardCodes: ['2.11.1', '1.2.1'],
      },
    ],
  },
  {
    id: 'servicios-sst',
    title: 'Servicios privados de SST y médico especialista',
    shortTitle: 'Servicios SST / médico',
    description:
      'Personas o empresas que prestan servicios de Seguridad y Salud en el Trabajo y médico especialista en medicina laboral o del trabajo.',
    legalBasis:
      'Decreto 1072 de 2015, artículos 2.2.4.6.12 parágrafo 3, 2.2.4.6.13, 2.2.4.6.40, 2.2.4.6.41 y 2.2.4.6.42',
    responsibilities: [
      {
        article: 'Art. 2.2.4.6.41',
        text: 'Cumplir los requerimientos mínimos del Ministerio de Salud y Protección Social, obtener licencia o registro para operar y sujetarse al programa de medicina, higiene y seguridad del trabajo de la empresa.',
        standardCodes: ['2.9.1'],
      },
      {
        article: 'Art. 2.2.4.6.42',
        text: 'La contratación de servicios de SST no traslada las responsabilidades del empleador ni lo exonera del cumplimiento de sus obligaciones.',
        standardCodes: ['2.9.1', '1.1.2'],
      },
      {
        article: 'Art. 2.2.4.6.13',
        text: 'Cuando exista médico especialista, custodiar los resultados de exámenes de ingreso, periódicos, de egreso y exámenes complementarios, garantizando reserva y confidencialidad.',
        standardCodes: ['3.1.5', '3.1.4'],
      },
      {
        article: 'Art. 2.2.4.6.12 parágrafo 3',
        text: 'Garantizar la confidencialidad de los documentos de salud y permitir la consulta de los registros relativos a la salud del trabajador por los canales legalmente establecidos.',
        standardCodes: ['3.1.5', '2.5.1'],
      },
    ],
  },
];
