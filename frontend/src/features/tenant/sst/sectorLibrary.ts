import type { Blueprint } from './masterData';
const sources = {
  confinadosCorreccion: {
    label: 'Resolución 2605 de 2020',
    scope:
      'Corrección de la Resolución 0491 de 2020 sobre espacios confinados.',
    url: 'https://sidn.ramajudicial.gov.co/SIDN/NORMATIVA/TEXTOS_COMPLETOS/8_RESOLUCIONES/RESOLUCIONES%202020/MT%20Resoluci%C3%B3n%202605%20de%202020%20%28Yerros%20mecanogr%C3%A1ficos%29.pdf',
  },
  residuosSalud: {
    label: 'Resolución 591 de 2024',
    scope:
      'Residuos de atención en salud y otras actividades comprendidas en el manual.',
    url: 'https://www.minsalud.gov.co/Normatividad_Nuevo/Resoluci%C3%B3n%20No%20591%20de%202024.pdf',
  },
  alturas: {
    label: 'Resolución 4272 de 2021',
    scope: 'Trabajo en alturas dentro de su campo de aplicación.',
    url: 'https://cancilleria.gov.co/sites/default/files/Normograma/docs/pdf/resolucion_mtra_4272_2021.pdf',
  },
  mineria: {
    label: 'Decreto 1886 de 2015',
    scope: 'Seguridad en labores mineras subterráneas.',
    url: 'https://www.funcionpublica.gov.co/eva/gestornormativo/norma_pdf.php?i=65325',
  },
  inpec: {
    label: 'INPEC · Política institucional de SST',
    scope:
      'Referencia institucional. Consultar además los procedimientos vigentes del establecimiento.',
    url: 'https://www.inpec.gov.co/seguridad-y-salud-en-el-trabajo',
  },
  maquinas: {
    label: 'Resolución 2400 de 1979',
    scope: 'Consultar disposiciones aplicables a máquinas y resguardos.',
    url: 'https://www.mincit.gov.co/minindustria/temas-de-interes/reglamentos-tecnicos-en-el-mcit/documentos/anexo-9-resolucion-2400-1979.aspx',
  },
  pesv: {
    label: 'Resolución 40595 de 2022 · PESV',
    scope:
      'Metodología de seguridad vial. Revisar texto compilado y aplicabilidad a la organización.',
    url: 'https://www.cancilleria.gov.co/normograma/compilacion/docs/resolucion_mintransporte_40595_2022.htm',
  },
  accidentesMayores: {
    label: 'Decreto 1347 de 2021',
    scope:
      'Prevención de accidentes mayores. Comprobar clasificación de instalación, sustancias y umbrales.',
    url: 'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php/norma.php?i=173043',
  },
  educacion: {
    label: 'Ministerio de Educación · Educación en emergencias',
    scope: 'Orientación institucional para gestión y continuidad educativa.',
    url: 'https://escuelasecretarias.mineducacion.gov.co/sites/default/files/2022-08/9.26_Modulo_1_Educacion_Emergencias.pdf',
  },
  teletrabajo: {
    label: 'Decreto 1227 de 2022',
    scope:
      'Teletrabajo. Confirmar modalidad de vinculación y actualizaciones posteriores.',
    url: 'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=190935',
  },
  alimentos: {
    label: 'Resolución 2674 de 2013',
    scope: 'Requisitos sanitarios de alimentos según la actividad.',
    url: 'https://minsalud.gov.co/sites/rid/Lists/BibliotecaDigital/RIDE/DE/DIJ/resolucion-2674-de-2013.pdf',
  },
  retie: {
    label: 'Ministerio de Minas y Energía · RETIE',
    scope:
      'Revisar alcance y régimen de transición para la instalación o producto.',
    url: 'https://www.minenergia.gov.co/es/misional/energia-electrica-2/reglamentos-tecnicos/reglamento-t%C3%A9cnico-de-instalaciones-el%C3%A9ctricas-retie/?concepto=960',
  },
  confinados: {
    label: 'Resolución 0491 de 2020',
    scope:
      'Trabajo en espacios confinados. Verificar clasificación del espacio y modificaciones.',
    url: 'https://www.ins.gov.co/Normatividad/Resoluciones/RESOLUCI%C3%93N%20491%20DE%202020.pdf',
  },
  remac: {
    label: 'DIMAR · REMAC 4',
    scope:
      'Actividades marítimas. Verificar versión y condiciones aplicables al tipo de nave y navegación.',
    url: 'https://www.dimar.mil.co/sites/default/files/informes/4.%20REMAC%20No.%204%20-%20Actividades%20Mar%C3%ADtimas%20C.pdf',
  },
  ganaderia: {
    label: 'ICA · Resolución 68167 de 2020',
    scope:
      'Certificación de buenas prácticas en producción de carne bovina y bufalina.',
    url: 'https://www.ica.gov.co/normatividad/normas-ica/resoluciones-oficinas-nacionales/2020/2020r68167',
  },
  mineriaReforma: {
    label: 'Decreto 944 de 2022',
    scope:
      'Modifica el reglamento de minería subterránea. No aplicar automáticamente a cielo abierto.',
    url: 'https://www.anm.gov.co/sites/default/files/DECRETO_944_DEL_1_DE_JUNIO_DE_2022.pdf',
  },
  plaguicidas: {
    label: 'Decreto 1843 de 1991',
    scope:
      'Uso y manejo de plaguicidas. Verificar disposiciones aplicables al producto.',
    url: 'https://www.cancilleria.gov.co/sites/default/files/Normograma/docs/decreto_1843_1991.htm',
  },
  aerodromos: {
    label: 'RAC 14 · Aeródromos',
    scope:
      'Copia de consulta. Confirmar edición vigente con Aerocivil y procedimientos del operador.',
    url: 'https://tramites1.suit.gov.co/registro-web/suit_descargar_archivo?A=99159',
  },
  psicosocial: {
    label: 'Resolución 2764 de 2022',
    scope: 'Instrumentos y protocolos sobre factores de riesgo psicosocial.',
    url: 'https://normograma.invima.gov.co/normograma/compilacion/docs/resolucion_mtra_2764_2022.htm',
  },
  silice: {
    label: 'Guía técnica · Resolución 2467 de 2022',
    scope: 'Exposición ocupacional a sílice cristalina respirable.',
    url: 'https://www.fondoriesgoslaborales.gov.co/wp-content/uploads/2024/07/Guia-Tecnica-de-Higiene-y-Seguridad-Silice-Cristalina-Respirable-DR-ML.DTO_.20724.pdf',
  },
};
type Reference = keyof typeof sources;
type Sector = {
  name: string;
  refs: Reference[];
  risks: [
    id: string,
    base: string,
    risk: string,
    engineering: string,
    administration: string,
  ][];
  emergency: [
    title: string,
    origin: string,
    before: string,
    during: string,
    after: string,
  ];
};
const profiles: Record<string, Sector> = {
  SAL: {
    name: 'Salud',
    refs: ['residuosSalud', 'psicosocial'],
    risks: [
      [
        'RES',
        'BIO-08',
        'Contacto con residuos infecciosos en ruta interna',
        'Usar carros cerrados y lavables',
        'Separar recorridos y comprobar segregación en el origen',
      ],
      [
        'FAR',
        'QUI-09',
        'Contacto ocupacional al administrar medicamentos peligrosos',
        'Evaluar conexiones cerradas compatibles',
        'Validar la técnica y el plan de derrames con farmacia',
      ],
      [
        'URG',
        'PSI-05',
        'Agresión al personal de urgencias',
        'Disponer de alertas y espacios de atención con salida segura',
        'Acordar apoyo por turno y atención posterior al evento',
      ],
    ],
    emergency: [
      'Interrupción eléctrica en áreas clínicas',
      'technical',
      'Identificar cargas vitales y probar respaldo con ingeniería clínica',
      'Activar continuidad asistencial y verificar pacientes dependientes de equipos',
      'Autorizar el retorno con ingeniería y revisar interrupciones',
    ],
  },
  OBR: {
    name: 'Construcción',
    refs: ['alturas', 'silice'],
    risks: [
      [
        'ZAN',
        'SEG-10',
        'Sepultamiento durante instalación de redes',
        'Definir sostenimiento de la excavación mediante diseño competente',
        'Inspeccionar cambios del terreno y restringir el acceso',
      ],
      [
        'GRU',
        'SEG-09',
        'Golpe por elementos prefabricados suspendidos',
        'Separar físicamente el recorrido de la carga',
        'Revisar el plan de izaje y controlar el acceso',
      ],
      [
        'PRO',
        'SEG-14',
        'Impacto de materiales desde niveles superiores',
        'Instalar sistemas de retención de materiales',
        'Coordinar actividades simultáneas y excluir tránsito inferior',
      ],
    ],
    emergency: [
      'Colapso de excavación',
      'technical',
      'Prever acceso de rescatistas y localización de redes',
      'Suspender operaciones y solicitar rescate especializado sin exponer a terceros',
      'Exigir revisión de estabilidad antes de reanudar',
    ],
  },
  MIN: {
    name: 'Minería',
    refs: ['mineria', 'mineriaReforma', 'silice'],
    risks: [
      [
        'PER',
        'QUI-01',
        'Silicosis por polvo de perforación',
        'Evaluar captación y supresión de polvo en el frente',
        'Medir exposición respirable y verificar eficacia',
      ],
      [
        'TRA',
        'SEG-15',
        'Atropello en vías internas de acarreo',
        'Segregar recorridos y evaluar detección de proximidad',
        'Coordinar tránsito en cruces y cambios de turno',
      ],
      [
        'COR',
        'SEG-13',
        'Atrapamiento al intervenir bandas transportadoras',
        'Disponer de aislamiento de energías y resguardos',
        'Exigir verificación del aislamiento por personal competente',
      ],
    ],
    emergency: [
      'Pérdida de ventilación subterránea',
      'technical',
      'Verificar alarmas y medios de comunicación por frente',
      'Activar el plan de retiro y salvamento minero',
      'Condicionar el reingreso a autorización técnica y control atmosférico',
    ],
  },
  GAN: {
    name: 'Ganadería',
    refs: ['ganaderia'],
    risks: [
      [
        'ORD',
        'BIO-M02',
        'Tendinopatía en labores de ordeño',
        'Adaptar altura y soporte del equipo',
        'Revisar ciclos de trabajo y alternar esfuerzos',
      ],
      [
        'COR',
        'SEG-03',
        'Caída por piso húmedo en corrales',
        'Mejorar drenajes y superficies antideslizantes',
        'Programar limpieza y separar recorridos',
      ],
      [
        'SOL',
        'FIS-08',
        'Daño cutáneo en pastoreo a la intemperie',
        'Disponer de sombra en puntos de espera',
        'Reorganizar recorridos según exposición solar',
      ],
    ],
    emergency: [
      'Sospecha de brote zoonótico en el predio',
      'health',
      'Definir contactos de sanidad animal y salud laboral',
      'Activar el protocolo veterinario y canalizar la atención de expuestos',
      'Validar restricciones y seguimiento con autoridades competentes',
    ],
  },
  CUS: {
    name: 'INPEC y custodia',
    refs: ['inpec', 'psicosocial'],
    risks: [
      [
        'TUR',
        'PSI-03',
        'Fatiga en servicios nocturnos de custodia',
        'Adecuar espacios de descanso y condiciones de iluminación',
        'Revisar relevos y recuperación entre turnos',
      ],
      [
        'TRA',
        'PSI-06',
        'Afectación emocional tras incidentes críticos',
        'Disponer de espacios privados de atención',
        'Ofrecer apoyo confidencial y seguimiento psicosocial',
      ],
      [
        'MOV',
        'SEG-06',
        'Colisión durante desplazamientos institucionales',
        'Verificar dispositivos de seguridad del vehículo',
        'Revisar fatiga y condiciones de desplazamiento con el responsable',
      ],
    ],
    emergency: [
      'Incendio en área con movilidad restringida',
      'technical',
      'Validar evacuación asistida con la dirección y bomberos',
      'Activar la coordinación institucional de protección de la vida y asistencia',
      'Comprobar el recuento y la atención de personas afectadas',
    ],
  },
  AER: {
    name: 'Aeronáutica',
    refs: ['aerodromos'],
    risks: [
      [
        'EQU',
        'BIO-M03',
        'Lesión lumbar al cargar equipaje',
        'Usar ayudas de elevación y transferencia',
        'Organizar el flujo y evaluar cargas no convencionales',
      ],
      [
        'FOD',
        'SEG-14',
        'Impacto por objetos sueltos en plataforma',
        'Instalar depósitos adecuados para objetos extraños',
        'Coordinar inspección y reporte de objetos con el operador',
      ],
      [
        'COM',
        'QUI-02',
        'Inhalación de vapores en abastecimiento',
        'Evaluar sistemas de transferencia cerrados',
        'Validar controles de exposición y procedimientos del operador',
      ],
    ],
    emergency: [
      'Derrame de combustible en plataforma',
      'technical',
      'Coordinar responsabilidades con el operador aeroportuario',
      'Avisar al centro de operaciones y activar respuesta especializada',
      'Verificar liberación del área por la autoridad operativa',
    ],
  },
  AGR: {
    name: 'Agricultura',
    refs: ['plaguicidas'],
    risks: [
      [
        'PLA',
        'QUI-10',
        'Exposición dérmica al aplicar plaguicidas',
        'Evaluar equipos cerrados de transferencia',
        'Verificar etiqueta, competencia y restricciones de reingreso',
      ],
      [
        'COSE',
        'BIO-M01',
        'Dolor lumbar en cosecha manual',
        'Adaptar herramientas y alturas de acopio',
        'Alternar tareas según carga postural',
      ],
      [
        'TRACT',
        'SEG-01',
        'Aplastamiento por vuelco de tractor',
        'Verificar protección antivuelco y sistema de retención compatibles',
        'Revisar terreno y autorización del operador',
      ],
      [
        'CAL',
        'FIS-03',
        'Estrés térmico en cultivo bajo cubierta',
        'Evaluar ventilación y sombra',
        'Medir carga térmica y organizar recuperación e hidratación',
      ],
    ],
    emergency: [
      'Intoxicación durante aplicación agrícola',
      'health',
      'Mantener disponibles etiquetas y contactos de emergencia',
      'Suspender exposición y activar atención médica con datos del producto',
      'Investigar el evento y verificar controles antes del reinicio',
    ],
  },
  FAB: {
    name: 'Manufactura',
    refs: ['maquinas'],
    risks: [
      [
        'PRE',
        'SEG-01',
        'Atrapamiento en prensa',
        'Validar resguardos y enclavamientos',
        'Inspeccionar protecciones antes de operar',
      ],
      [
        'SOL',
        'QUI-04',
        'Inhalación de humos de soldadura',
        'Capturar humos en el punto de emisión',
        'Evaluar contaminantes según material y proceso',
      ],
      [
        'ENS',
        'BIO-M02',
        'Lesión de muñeca en línea de ensamble',
        'Incorporar soportes y herramientas de bajo esfuerzo',
        'Revisar repetitividad y tiempos de recuperación',
      ],
      [
        'RUI',
        'FIS-01',
        'Pérdida auditiva en estampado',
        'Evaluar aislamiento acústico de la prensa',
        'Medir dosis personal y controlar tiempos de exposición',
      ],
    ],
    emergency: [
      'Atrapamiento en línea automatizada',
      'technical',
      'Probar paradas de emergencia y plan de rescate',
      'Activar respuesta de personal autorizado y asistencia médica',
      'Verificar protecciones y autorización antes del reinicio',
    ],
  },
  LOG: {
    name: 'Transporte y logística',
    refs: ['pesv'],
    risks: [
      [
        'RUT',
        'SEG-06',
        'Colisión por fatiga en ruta',
        'Evaluar ayudas de alerta al conductor',
        'Programar descansos y revisar jornadas',
      ],
      [
        'MUE',
        'SEG-15',
        'Atropello por montacargas en muelle',
        'Instalar barreras y cruces protegidos',
        'Coordinar maniobras y flujos de peatones',
      ],
      [
        'EST',
        'SEG-14',
        'Golpe por carga desde estanterías',
        'Validar anclajes y protección de estanterías',
        'Controlar capacidad y daños por impactos',
      ],
      [
        'PAQ',
        'BIO-M03',
        'Sobrecarga lumbar en distribución de paquetes',
        'Incorporar mesas elevadoras',
        'Evaluar peso, frecuencia y distancias de transporte',
      ],
    ],
    emergency: [
      'Volcamiento de vehículo de carga',
      'technical',
      'Definir canales de aviso y asistencia en ruta',
      'Notificar al servicio de emergencias y comunicar características de la carga',
      'Revisar atención de afectados y condiciones para retomar la operación',
    ],
  },
  PET: {
    name: 'Hidrocarburos',
    refs: ['accidentesMayores', 'confinados', 'confinadosCorreccion'],
    risks: [
      [
        'GAS',
        'QUI-03',
        'Intoxicación por gases en instalaciones de proceso',
        'Validar detección fija y personal según estudio de riesgos',
        'Definir alarmas y respuesta con personal competente',
      ],
      [
        'TAN',
        'SEG-05',
        'Asfixia durante inspección de tanque',
        'Priorizar inspección remota y evaluar aislamiento',
        'Verificar permiso, control atmosférico y rescate',
      ],
      [
        'PRE',
        'SEG-13',
        'Lesión por liberación de presión en mantenimiento',
        'Diseñar puntos de aislamiento verificables',
        'Validar condiciones seguras antes de intervenir',
      ],
      [
        'IGN',
        'SEG-07',
        'Incendio en transferencia de líquidos inflamables',
        'Verificar dispositivos de protección definidos en el diseño',
        'Controlar cambios y permisos de trabajo',
      ],
    ],
    emergency: [
      'Pérdida de contención en instalación de proceso',
      'technical',
      'Revisar escenarios de afectación y coordinación externa',
      'Activar la respuesta del sitio y comunicar el evento a los organismos definidos',
      'Validar integridad y autorización de retorno',
    ],
  },
  EDU: {
    name: 'Educación',
    refs: ['educacion', 'psicosocial'],
    risks: [
      [
        'AUL',
        'BIO-01',
        'Transmisión respiratoria en aulas',
        'Evaluar ventilación y renovación de aire',
        'Coordinar medidas de prevención según alertas sanitarias',
      ],
      [
        'LAB',
        'QUI-06',
        'Quemadura en laboratorio docente',
        'Validar barreras y equipos de emergencia',
        'Mantener inventario y revisar compatibilidad química',
      ],
      [
        'VOC',
        'FIS-01',
        'Sobreesfuerzo vocal ante ruido de fondo',
        'Mejorar acústica y evaluar amplificación',
        'Revisar condiciones de uso de la voz y descansos',
      ],
      [
        'CON',
        'PSI-05',
        'Afectación por agresión en atención a familias',
        'Habilitar espacios con apoyo accesible',
        'Aplicar rutas de convivencia y acompañamiento',
      ],
    ],
    emergency: [
      'Evacuación durante jornada escolar',
      'other',
      'Asignar apoyos para estudiantes con movilidad reducida',
      'Activar rutas institucionales y recuento por grupos',
      'Coordinar entrega segura y continuidad educativa',
    ],
  },
  OFI: {
    name: 'Oficinas y teletrabajo',
    refs: ['teletrabajo', 'psicosocial'],
    risks: [
      [
        'PVD',
        'BIO-M06',
        'Molestias cervicales por uso prolongado de pantalla',
        'Ajustar monitor, mesa y silla',
        'Verificar el puesto con participación del trabajador',
      ],
      [
        'BRI',
        'FIS-02',
        'Fatiga visual por reflejos',
        'Reorientar pantalla y adaptar control de luz',
        'Evaluar iluminación y pausas visuales',
      ],
      [
        'MET',
        'PSI-01',
        'Sobrecarga por atención digital simultánea',
        'Configurar herramientas de distribución de solicitudes',
        'Ajustar carga, tiempos de respuesta y desconexión',
      ],
      [
        'CAB',
        'SEG-02',
        'Contacto eléctrico en puesto remoto',
        'Solicitar revisión de conexiones por personal competente',
        'Reportar daños y evitar el uso de equipos deteriorados',
      ],
    ],
    emergency: [
      'Emergencia médica en trabajo remoto',
      'health',
      'Acordar ruta de comunicación y contactos respetando privacidad',
      'Solicitar asistencia local y activar aviso empresarial',
      'Confirmar atención y seguimiento laboral',
    ],
  },
  ALI: {
    name: 'Alimentos y comercio',
    refs: ['alimentos', 'maquinas'],
    risks: [
      [
        'COR',
        'SEG-01',
        'Corte al operar rebanadora',
        'Verificar resguardos y dispositivos de alimentación',
        'Autorizar operación y limpieza segura',
      ],
      [
        'FRI',
        'FIS-03',
        'Estrés por frío en cámara refrigerada',
        'Verificar apertura interior y alarma',
        'Controlar tiempos de permanencia y comunicación',
      ],
      [
        'LAV',
        'QUI-06',
        'Quemadura por productos de limpieza',
        'Evaluar dosificación cerrada',
        'Comprobar etiquetas e incompatibilidades',
      ],
      [
        'CAJ',
        'BIO-M02',
        'Dolor de hombro en caja registradora',
        'Acercar lector y superficie de entrega',
        'Evaluar repetición y variación de tareas',
      ],
    ],
    emergency: [
      'Sospecha de intoxicación alimentaria colectiva',
      'health',
      'Definir trazabilidad y canales de notificación',
      'Activar atención y suspender distribución de productos implicados',
      'Coordinar investigación sanitaria y verificar acciones correctivas',
    ],
  },
  ENE: {
    name: 'Energía y servicios públicos',
    refs: ['retie', 'alturas'],
    risks: [
      [
        'TAB',
        'SEG-02',
        'Arco eléctrico en tablero',
        'Validar diseño de protecciones con especialista',
        'Restringir intervención a personal autorizado',
      ],
      [
        'POS',
        'SEG-04',
        'Caída durante mantenimiento de redes elevadas',
        'Priorizar intervención desde suelo y protección colectiva',
        'Verificar autorización y recursos de rescate',
      ],
      [
        'GEN',
        'SEG-13',
        'Energización imprevista durante mantenimiento',
        'Disponer de aislamiento bloqueable',
        'Validar control de energías por personal competente',
      ],
      [
        'TOR',
        'NAT-04',
        'Descarga atmosférica en cuadrillas exteriores',
        'Definir refugios técnicamente adecuados',
        'Acordar criterios de suspensión y retorno',
      ],
    ],
    emergency: [
      'Incidente eléctrico en subestación',
      'technical',
      'Definir coordinación con centro de control y servicios de emergencia',
      'Activar respuesta eléctrica autorizada y evitar accesos no autorizados',
      'Verificar integridad del sistema antes de restablecer servicio',
    ],
  },
  SAN: {
    name: 'Residuos y saneamiento',
    refs: ['confinados', 'residuosSalud', 'confinadosCorreccion'],
    risks: [
      [
        'AGU',
        'BIO-07',
        'Punción durante clasificación de residuos',
        'Incorporar mecanismos de separación sin contacto manual',
        'Verificar segregación y activar reporte posexposición',
      ],
      [
        'RED',
        'QUI-03',
        'Exposición a gases en red de alcantarillado',
        'Evaluar inspección remota y monitoreo atmosférico',
        'Verificar condiciones de ingreso y rescate especializado',
      ],
      [
        'COM',
        'SEG-01',
        'Atrapamiento en compactador',
        'Validar barreras y enclavamientos',
        'Controlar energías durante mantenimiento',
      ],
      [
        'REC',
        'SEG-15',
        'Atropello durante recolección',
        'Evaluar ayudas de visibilidad y separación de recorridos',
        'Coordinar maniobras y comunicación de cuadrilla',
      ],
    ],
    emergency: [
      'Persona afectada en espacio confinado',
      'technical',
      'Comprobar disponibilidad del equipo de rescate',
      'Activar rescate especializado y evitar ingresos improvisados',
      'Investigar causas y revalidar condiciones de ingreso',
    ],
  },
  MAR: {
    name: 'Marítimo y pesca',
    refs: ['remac'],
    risks: [
      [
        'CUB',
        'SEG-03',
        'Caída al agua desde cubierta',
        'Evaluar superficies antideslizantes y protección perimetral',
        'Comprobar medios de flotación y respuesta según nave',
      ],
      [
        'CAB',
        'SEG-01',
        'Atrapamiento en equipos de arrastre',
        'Proteger elementos móviles y verificar parada',
        'Definir zonas de exclusión durante maniobras',
      ],
      [
        'PES',
        'BIO-M03',
        'Sobreesfuerzo al desembarcar capturas',
        'Evaluar ayudas mecánicas de descarga',
        'Organizar transferencia según carga y condiciones del muelle',
      ],
      [
        'UV',
        'FIS-08',
        'Daño cutáneo por radiación solar en cubierta',
        'Proveer sombra compatible con la operación',
        'Gestionar permanencia al sol y protección personal',
      ],
    ],
    emergency: [
      'Persona al agua',
      'other',
      'Revisar equipos de salvamento y practicar roles de la tripulación',
      'Dar la alerta y activar maniobra de rescate dirigida por el responsable de la nave',
      'Coordinar valoración médica, recuento e informe del suceso',
    ],
  },
};
export function sectorReferences(name: string) {
  const sector = Object.values(profiles).find((x) => x.name === name);
  return sector?.refs.map((id) => sources[id]) ?? [];
}
export function extraCases(names: Record<string, string>): Blueprint[] {
  return Object.entries(profiles).flatMap(([key, profile]) => {
    const sector = profile.name;
    const [title, origin, before, during, after] = profile.emergency;
    return [
      ...profile.risks.map(([id, base, risk, engineering, administration]) => ({
        code: base + ':' + key + '-' + id,
        sector,
        title: names[base],
        risk,
        threat: false,
        steps:
          'Ingeniería: ' +
          engineering +
          '.\nAdministrativo: ' +
          administration +
          '.',
      })),
      {
        code: 'AME-' + key,
        sector,
        origin,
        title,
        risk: '',
        threat: true,
        steps:
          'Antes: ' +
          before +
          '.\nDurante: ' +
          during +
          '.\nDespués: ' +
          after +
          '.',
      },
    ];
  });
}
