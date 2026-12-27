/**
 * Conocimiento funcional de la aplicación para el asistente SST.
 *
 * Cada ficha describe una pantalla real: ruta, propósito, pasos, datos que
 * solicita, permisos, estándares relacionados y errores frecuentes. Las rutas
 * se mantienen sincronizadas con App.tsx y TenantLayout.tsx; si cambia una
 * ruta, actualiza también esta ficha.
 */

export interface AppRouteLink {
  label: string;
  to: string;
  description?: string;
}

export interface AppModuleGuide {
  id: string;
  title: string;
  route: string;
  /** Prefijos de URL que identifican la pantalla actual. */
  matchPrefixes?: string[];
  /** Si es true, solo coincide exactamente con la ruta (sin subrutas). */
  exactMatch?: boolean;
  aliases: string[];
  group: string;
  purpose: string;
  steps: string[];
  dataNeeded?: string[];
  permissions?: string;
  standards?: string[];
  relatedRoutes?: AppRouteLink[];
  commonMistakes?: string[];
  contextualQuestions?: string[];
  keywords?: string[];
  /** Evita mostrarlo como ficha general si solo interesa el estándar. */
  hidden?: boolean;
}

export interface AppFaqGuide {
  id: string;
  question: string;
  answer: string;
  steps?: string[];
  route?: string;
  routeLabel?: string;
  extraLinks?: AppRouteLink[];
  standards?: string[];
  keywords?: string[];
  note?: string;
}

export const APP_MODULES: AppModuleGuide[] = [
  {
    id: 'ciclo-anual-sst',
    title: 'Ciclo anual SG-SST: diseño, seguimiento y cierre',
    route: '/app/sst',
    matchPrefixes: ['/app/sst'],
    exactMatch: true,
    aliases: [
      'ciclo sst',
      'ciclo anual',
      'diseno sg-sst',
      'diseño sg-sst',
      'disenar sg-sst',
      'diseno del sg-sst',
      'puntaje verificado',
      'puntaje declarado',
      'evidencia vigente',
      'conexiones del estandar',
      'conexiones del estándar',
      'cierre del ciclo',
      'plan de trabajo anual',
      'plan de capacitacion',
      'plan de capacitación',
      'raci',
      'alertas y vencimientos',
      'dashboard',
      'consolidado',
      'resumen sst',
      'panel sst',
      'responsabilidades por perfil',
    ],
    group: 'Cumplimiento',
    purpose:
      'El SG-SST se organiza por año. El ciclo anual muestra el puntaje verificado con evidencia vigente y el puntaje declarado de la autoevaluación 0312, el avance por ciclo PHVA, las evidencias vigentes, por vencer y vencidas, las acciones abiertas y el diseño del año (alcance, política, objetivos, plan de trabajo, capacitación, RACI y paquetes sectoriales).',
    steps: [
      'Abre /app/sst y elige el año del ciclo en el selector superior.',
      'Revisa en «Ciclo anual» el puntaje verificado con evidencia, el puntaje declarado, el avance PHVA y los estándares por verificar.',
      'Entra a «Diseño SG-SST» para completar alcance, política, objetivos, plan de trabajo, capacitación, responsables RACI y paquetes sectoriales; guarda el borrador y publícalo.',
      'Abre cada estándar en «Conexiones» para ver de qué estándares se alimenta, a cuáles alimenta, sus evidencias con vigencia y sus acciones conectadas.',
      'Pulsa «Alertas y vencimientos» en la cabecera del ciclo para revisar la bandeja de alertas, el plan, las acciones, la auditoría y los riesgos críticos.',
      'Al terminar el año, en «Cierre y continuidad» pulsa «Cerrar ciclo»: se guarda la foto del cierre y las brechas abiertas pasan como plan inicial del ciclo siguiente en borrador.',
    ],
    dataNeeded: [
      'Año del ciclo',
      'Alcance, sedes, procesos y número de trabajadores',
      'Política y objetivos medibles',
      'Plan de trabajo y plan de capacitación del año',
      'Evidencias con fecha de vencimiento y evidencias por estándar',
    ],
    permissions:
      'sst.read para consultar; sst.manage para guardar el diseño, publicar y cerrar el ciclo.',
    relatedRoutes: [
      {
        label: 'Diseño SG-SST',
        to: '/app/sst?seccion=diseno',
        description: 'Asistente de 5 pasos para diseñar el SG-SST del año.',
      },
      {
        label: 'Mapa PHVA',
        to: '/app/sst?seccion=mapa',
        description:
          'Estándares por ciclo PHVA, 10 componentes de gestión, documentos del SG-SST y glosario.',
      },
      {
        label: 'Conexiones del estándar 4.1.2',
        to: '/app/sst?seccion=estandares&estandar=4.1.2&tab=conexiones',
        description: 'Ficha viva: conexiones, evidencias, acciones y diseño conectado.',
      },
    ],
    commonMistakes: [
      'Confundir el puntaje declarado con el oficial: el puntaje que cuenta es el verificado con evidencia vigente o registro automático de la operación.',
      'Creer que una evidencia vencida sigue sumando: al vencer, el estándar declarado cumple queda sin evidencia vigente y no suma.',
      'Intentar cerrar el ciclo sin publicar antes el diseño o después de cerrado: el cierre se bloquea.',
    ],
    contextualQuestions: [
      '¿Cómo diseño el SG-SST del año?',
      '¿Por qué el puntaje verificado es menor que el declarado?',
      '¿Cómo cierro el ciclo anual del SG-SST?',
    ],
    keywords: [
      'ciclo',
      'anual',
      'diseno',
      'puntaje verificado',
      'puntaje declarado',
      'evidencia vigente',
      'vencimiento',
      'conexiones',
      'raci',
      'cierre',
      'publicar',
    ],
  },
  {
    id: 'mapa-phva',
    title: 'Mapa PHVA y autoevaluación 0312',
    route: '/app/sst/cumplimiento/mapa',
    aliases: [
      'mapa phva',
      'autoevaluación',
      'autoevaluacion',
      'mapa de estándares',
      'estándares mínimos',
      'estandares minimos',
      '0312',
      'formato oficial 0312',
      'finalizar autoevaluación',
      'exportar csv',
      'componentes de gestión',
      'componentes',
      'documentos del sg-sst',
      'glosario sst',
    ],
    group: 'Cumplimiento',
    purpose:
      'Es el espacio de estándares del SG-SST: muestra los estándares aplicables de la Resolución 0312 de 2019 agrupados por ciclo PHVA (Planear, Hacer, Verificar y Actuar), su estado y una botonera fija con los 10 componentes de gestión. Al abrir un estándar, este se incrusta en la misma página y la botonera permanece. También abre el formato oficial, el panel de auditoría, la rendición de cuentas, los documentos del SG-SST y el glosario.',
    steps: [
      'Entra a /app/sst y elige la pestaña Mapa PHVA (o abre /app/sst?seccion=mapa).',
      'Elige el año de la autoevaluación en la botonera superior.',
      'Revisa los estándares por ciclo PHVA o pulsa un chip de componente (01 a 10) para ver solo sus estándares; «Todos» vuelve al mapa completo.',
      'Pulsa «Abrir estándar»: el estándar se abre en la misma página con la botonera fija. Cambia de estándar o de componente desde la botonera; «← Mapa PHVA» devuelve el mapa con los filtros y el scroll anteriores.',
      'En la cabecera del mapa abre «Documentos del SG-SST» (16 documentos del artículo 2.2.4.6.12) o «Glosario SST».',
      'Despliega «Autoevaluación 0312 y reportes» para exportar el CSV, abrir el «Formato oficial 0312» (imprimir o guardar PDF) o ir al panel de auditoría.',
      'Cuando no queden estándares pendientes y tengas permiso sst.manage, pulsa «Finalizar». La finalización bloquea la edición de la autoevaluación.',
    ],
    dataNeeded: [
      'Año de evaluación',
      'Estado y evidencia de cada estándar',
      'Actividad económica y nivel de riesgo para definir el plan aplicable',
    ],
    permissions:
      'sst.read para consultar; sst.manage para editar, finalizar y ajustar la población adicional.',
    relatedRoutes: [
      {
        label: 'Mediciones e indicadores',
        to: '/app/sst/cumplimiento/mediciones',
        description: 'Resultados 3.3, indicadores de proceso y población adicional.',
      },
      {
        label: 'Ciclo anual y alertas',
        to: '/app/sst?seccion=ciclo',
        description: 'Puntaje verificado, avance PHVA y alertas y vencimientos.',
      },
      {
        label: 'Ruta SST',
        to: '/app/sst/ruta',
        description: 'Guía paso a paso por fases del artículo 2.2.4.6.4.',
      },
    ],
    commonMistakes: [
      'Confundir «No aplica» con dejar el estándar pendiente.',
      'Finalizar la autoevaluación con estándares pendientes: el botón permanece deshabilitado.',
      'Intentar registrar la población adicional en el Mapa PHVA: se registra en Mediciones.',
    ],
    contextualQuestions: [
      '¿Cómo interpretar el resultado de la autoevaluación?',
      '¿Cómo exportar el formato oficial 0312?',
      '¿Cómo registro la población adicional?',
    ],
    keywords: [
      'mapa',
      'phva',
      'autoevaluacion',
      'estandares',
      '0312',
      'formato oficial',
      'csv',
      'finalizar',
      'planear',
      'hacer',
      'verificar',
      'actuar',
    ],
  },
  {
    id: 'trabajar-estandar',
    title: 'Trabajar un estándar: registro, conexiones, guía, historial y auditoría',
    route: '/app/sst/cumplimiento/mapa',
    aliases: [
      'registrar estándar',
      'registrar estandar',
      'cómo lleno un estándar',
      'como lleno un estandar',
      'pestañas del estándar',
      'guardar estándar',
      'evidencia del estándar',
      'fijar estándar',
      'estándar 1.1.1',
      'abrir estándar',
    ],
    group: 'Cumplimiento',
    purpose:
      'Cada estándar se abre dentro del Mapa PHVA, en la misma página y con la botonera fija de componentes y estándares. Tiene pestañas: «Registro y evidencias», «Conexiones», «Guía», «Historial», «Auditoría» y «Paquete Ministerio». El registro alimenta la autoevaluación y el ciclo anual.',
    steps: [
      'Abre el estándar desde el Mapa PHVA con «Abrir estándar» (o /app/sst?seccion=mapa&year=2026&estandar=<código>); la URL también funciona como /app/sst?seccion=estandares&estandar=<código>.',
      'En «Registro y evidencias» completa los campos del componente, adjunta el PDF o soporte y guarda con el botón del estándar o Ctrl + S.',
      'En «Conexiones» revisa de qué estándares se alimenta, a cuáles alimenta, sus evidencias con vigencia, acciones y diseño conectado.',
      'Usa la botonera superior para cambiar de estándar o de componente sin salir de la página; «← Mapa PHVA» devuelve el mapa con los filtros y el scroll anteriores.',
      'Usa «Guía» para consultar propósito, criterios de verificación, pasos, evidencia, responsable y errores frecuentes.',
      'Usa «Historial» para revisar cambios y «Auditoría» para ver hallazgos del Ministerio cuando tu rol lo permita.',
      'Pulsa «Fijar» para añadir el estándar a tu lista personal de accesos rápidos.',
    ],
    permissions:
      'sst.read para ver; sst.manage para editar registros; sst.audit para evaluar como auditor.',
    relatedRoutes: [
      {
        label: 'Mapa PHVA',
        to: '/app/sst/cumplimiento/mapa',
        description: 'Elige el estándar que quieres trabajar.',
      },
    ],
    commonMistakes: [
      'Escribir la evidencia sin adjuntar el soporte cuando el estándar lo exige.',
      'Guardar cambios parciales y salir sin confirmar el botón Guardar.',
      'Editar cuando la autoevaluación ya está finalizada o el usuario es de solo lectura.',
    ],
    contextualQuestions: [
      '¿Cómo agrego evidencia a un estándar?',
      '¿Cómo funciona el estado automático de un estándar?',
      '¿Qué significa el estado Parcial?',
    ],
    keywords: [
      'estandar',
      'registro',
      'evidencias',
      'conexiones',
      'guardar',
      'historial',
      'auditoria',
      'guia',
      'fijar',
      'ctrl+s',
    ],
  },
  {
    id: 'mediciones',
    title: 'Mediciones e indicadores del SG-SST',
    route: '/app/sst/cumplimiento/mediciones',
    aliases: [
      'mediciones',
      'indicadores',
      'indicadores 3.3',
      'dónde veo los indicadores',
      'donde veo los indicadores',
      'dónde consulto los indicadores',
      'donde consulto los indicadores',
      'ver indicadores',
      'consultar indicadores',
      'comparar indicadores',
      'población adicional',
      'poblacion adicional',
      'prevalencia',
      'incidencia',
      'ausentismo',
      'frecuencia de accidentalidad',
      'severidad de accidentalidad',
      'mortalidad',
      'comparar indicadores',
      'exportar estructura csv',
    ],
    group: 'Cumplimiento',
    purpose:
      'Calcula y presenta los indicadores de estructura, proceso y resultado. Incluye los seis indicadores mínimos del artículo 30 de la Resolución 0312 (3.3.1 a 3.3.6), los nueve resultados complementarios del artículo 2.2.4.6.22 y la población adicional que alimenta los denominadores.',
    steps: [
      'Abre /app/sst?seccion=mediciones o entra desde la pestaña Mediciones de /app/sst.',
      'Elige el año y, si quieres, el «Periodo mensual». «Todo el año» muestra el acumulado anual.',
      'Revisa las tarjetas por familia (estructura, proceso y resultado) y los resultados 3.3.1 a 3.3.6.',
      'Para incluir independientes, cooperados, estudiantes, trabajadores en misión o contratistas, usa «Población adicional para indicadores»: registra solo conteos y pulsa «Guardar población».',
      'Abre «Abrir indicadores 6.1.1» para editar metas y análisis o «Comparar con el año anterior» para contrastar.',
      'Usa «Exportar estructura CSV» o el botón de exportación de cada bloque para descargar la tabla.',
    ],
    dataNeeded: [
      'Eventos AT/EL registrados en Planes y mejora (tipo AT/EL)',
      'Número de trabajadores de la autoevaluación o del cuadro de turnos',
      'Novedades aprobadas de incapacidad (EPS/ARL)',
      'Cuadro de turnos con días programados',
      'Población adicional (conteos)',
    ],
    permissions: 'sst.read; sst.manage para editar metas, análisis y población adicional.',
    standards: ['3.3.1', '3.3.2', '3.3.3', '3.3.4', '3.3.5', '3.3.6', '6.1.1'],
    relatedRoutes: [
      {
        label: 'Cuadro de turnos',
        to: '/app/turnos',
        description: 'Fuente de días programados y trabajadores mensuales.',
      },
      {
        label: 'Planes y mejora',
        to: '/app/sst/mejora?type=atel',
        description: 'Fuente de eventos AT, EL e incidentes.',
      },
      {
        label: 'Novedades',
        to: '/app/novedades',
        description: 'Incapacidades y licencias aprobadas.',
      },
    ],
    commonMistakes: [
      'Registrar el análisis estadístico 3.2.3 como si fuera un accidente: el sistema excluye esos documentos de los indicadores.',
      'Contar incapacidades por enfermedad general como accidente de trabajo.',
      'Dejar la población adicional en cero cuando hay contratistas o trabajadores en misión.',
      'Interpretar prevalencia e incidencia como porcentaje: se expresan por cada 100.000 trabajadores.',
    ],
    contextualQuestions: [
      '¿Cómo se calcula la prevalencia de enfermedad laboral?',
      '¿Por qué un indicador aparece sin datos?',
      '¿Cómo funciona el periodo mensual en Mediciones?',
    ],
    keywords: [
      'mediciones',
      'indicadores',
      '3.3',
      '6.1.1',
      'poblacion adicional',
      'prevalencia',
      'incidencia',
      'ausentismo',
      'frecuencia',
      'severidad',
      'mortalidad',
      'comparar',
      'csv',
    ],
  },
  {
    id: 'ruta-sst',
    title: 'Ruta SST por fases',
    route: '/app/sst/ruta',
    aliases: [
      'ruta sst',
      'ruta de implementación',
      'ruta de implementacion',
      'planear hacer verificar actuar',
      'obligaciones del sg-sst',
      'cómo implementar el sg-sst',
      'como implementar el sg-sst',
    ],
    group: 'Cumplimiento',
    purpose:
      'Organiza las obligaciones del Capítulo 6 del Decreto 1072 de 2015 en las fases Planear, Hacer, Verificar y Actuar, y las conecta con los estándares de la Resolución 0312, el plan de trabajo, las inspecciones y las acciones de mejora.',
    steps: [
      'Abre /app/sst/ruta.',
      'Elige la fase PHVA en las pestañas superiores.',
      'Revisa cada obligación: estado, estándar relacionado y acción sugerida.',
      'Abre los estándares o actividades mensuales desde los botones de la ruta.',
      'Consulta las alertas de la fase y las acciones de mejora o investigación AT/EL relacionadas.',
    ],
    permissions: 'sst.read',
    relatedRoutes: [
      {
        label: 'Mapa PHVA',
        to: '/app/sst/cumplimiento/mapa',
        description: 'Estado de los 60 estándares.',
      },
      {
        label: 'Planes y mejora',
        to: '/app/sst/mejora',
        description: 'Acciones preventivas, correctivas y de mejora.',
      },
    ],
    contextualQuestions: [
      '¿Qué debo hacer en la fase Planear?',
      '¿Cómo se relaciona la Ruta SST con los estándares?',
    ],
    keywords: [
      'ruta',
      'implementar',
      'obligaciones',
      'fases',
      'planear',
      'hacer',
      'verificar',
      'actuar',
      'decreto 1072',
    ],
  },
  {
    id: 'planes-mejora',
    title: 'Planes, programas y mejora',
    route: '/app/sst/mejora',
    aliases: [
      'planes y mejora',
      'plan de mejora',
      'plan de mejoramiento',
      'acciones de mejora',
      'nuevo registro',
      'registrar capacitación',
      'registrar capacitacion',
      'registrar accidente',
      'registrar at',
      'registrar el',
      'investigación atel',
      'investigacion atel',
      'comité de convivencia laboral',
      'archivo documental',
      'proveedores',
      'gestión del cambio',
      'plan anual',
    ],
    group: 'Mejora',
    purpose:
      'Concentra los registros de gestión: capacitaciones, plan anual, objetivos, evaluación inicial, matriz legal, archivo, rendición de cuentas, comunicaciones, compras, proveedores, gestión del cambio, bienestar, inspecciones, mantenimiento, procedimientos, AT/EL, indicadores, emergencias, brigada, auditoría, revisión por la dirección y planes de mejora.',
    steps: [
      'Abre /app/sst/mejora.',
      'Filtra por tipo de registro, estado, estándar o sede; también puedes buscar por título o responsable.',
      'Pulsa «Nuevo registro» (o abre /app/sst/mejora?new=1&type=capacitacion, por ejemplo).',
      'Elige el tipo de registro y completa título, descripción, estándares, sede, responsable, fechas, estado y avance.',
      'Si es AT/EL, selecciona el evento (AT, EL o Incidente), número de reporte ARL, fecha de reporte, severidad, días de incapacidad, días cargados, diagnóstico, causas, acciones y soporte.',
      'Adjunta la evidencia y pulsa «Guardar registro».',
      'Para el Plan Anual de Trabajo (2.4.1) usa su estándar: allí se administra el cronograma mensual, el seguimiento y la evidencia.',
    ],
    dataNeeded: [
      'Tipo de registro y estándar(es) relacionado(s)',
      'Título, descripción, sede y responsable',
      'Fechas de inicio, vencimiento y reporte cuando aplique',
      'Estado, avance y evidencia',
      'Para AT/EL: evento, severidad, días, causas y acciones',
    ],
    permissions: 'sst.read; sst.manage para crear y editar.',
    standards: ['1.2.1', '1.2.2', '1.2.3', '2.4.1', '3.2.1', '3.2.2', '3.2.3', '7.1.1', '7.1.2', '7.1.3', '7.1.4'],
    relatedRoutes: [
      {
        label: 'Plan de mejoramiento 7.1.4',
        to: '/app/sst/cumplimiento/estandares/7.1.4?tab=registro',
        description: 'Vista integrada de acciones y seguimiento.',
      },
      {
        label: 'Mediciones',
        to: '/app/sst/cumplimiento/mediciones',
        description: 'Los AT/EL registrados alimentan los indicadores.',
      },
    ],
    commonMistakes: [
      'Registrar un incidente como accidente de trabajo: el incidente no suma en accidentalidad ni severidad.',
      'Duplicar la investigación 3.2.3 como evento AT/EL: el sistema excluye los documentos de análisis estadístico.',
      'Crear el Plan Anual desde «Nuevo registro» en lugar del estándar 2.4.1.',
      'Dejar sin evidencia un registro marcado como completado.',
    ],
    contextualQuestions: [
      '¿Cómo registro una capacitación?',
      '¿Cómo registro un accidente de trabajo?',
      '¿Cómo creo una acción de mejora?',
      '¿Cómo registro una investigación de AT/EL?',
    ],
    keywords: [
      'planes',
      'mejora',
      'registro',
      'capacitacion',
      'atel',
      'accidente',
      'enfermedad laboral',
      'incidente',
      'accion',
      'proveedor',
      'compra',
      'archivo',
      'comunicacion',
      'bienestar',
    ],
  },
  {
    id: 'politica',
    title: 'Política del SG-SST y acuse de recibo',
    route: '/app/sst/direccion/politica',
    aliases: [
      'política sst',
      'politica sst',
      'política del sg-sst',
      'aceptar política',
      'acuse de recibo',
      'publicar política',
      'objetivos sst',
    ],
    group: 'Dirección',
    purpose:
      'Muestra la política del SG-SST publicada y permite a cada trabajador registrar su acuse de recibo. El administrador edita y publica la política desde el estándar 2.1.1 y define los objetivos en 2.2.1.',
    steps: [
      'Para leer y aceptar: abre /app/sst/direccion/politica y pulsa «He leído y acepto la política». El acuse queda con usuario y fecha.',
      'Para editar y publicar: abre el estándar 2.1.1 (/app/sst/cumplimiento/estandares/2.1.1?tab=registro), completa la política y guarda el borrador.',
      'Antes de publicar, crea en 2.2.1 los tres objetivos mínimos con indicador, meta y responsable.',
      'Vuelve a 2.1.1 y pulsa «Publicar para divulgación». Los trabajadores verán el aviso y podrán aceptarla.',
      'Consulta en 2.1.1 la lista de trabajadores que ya leyeron y aceptaron la política.',
    ],
    permissions: 'sst.read para leer; sst.manage para editar y publicar.',
    standards: ['2.1.1', '2.2.1'],
    relatedRoutes: [
      {
        label: 'Estándar 2.1.1',
        to: '/app/sst/cumplimiento/estandares/2.1.1?tab=registro',
        description: 'Editar y publicar la política.',
      },
      {
        label: 'Estándar 2.2.1',
        to: '/app/sst/cumplimiento/estandares/2.2.1?tab=registro',
        description: 'Objetivos y metas del SG-SST.',
      },
    ],
    commonMistakes: [
      'Intentar publicar sin los tres objetivos mínimos de 2.2.1.',
      'Editar la política en un documento externo sin actualizarla en 2.1.1.',
    ],
    contextualQuestions: [
      '¿Cómo publico la política del SG-SST?',
      '¿Cómo registro el acuse de recibo de la política?',
    ],
    keywords: [
      'politica',
      'acuse',
      'publicar',
      'objetivos',
      '2.1.1',
      '2.2.1',
      'divulgacion',
    ],
  },
  {
    id: 'actividad-economica',
    title: 'Actividad económica, riesgo y plan aplicable',
    route: '/app/sst/direccion/actividad-economica',
    aliases: [
      'actividad económica',
      'actividad economica',
      'actividad economica de la empresa',
      'ciiu',
      'clase de riesgo',
      'nivel de riesgo',
      'plan de estándares',
      'plan de estandares',
      '7 21 60 estándares',
      'perfil de riesgo',
      'actividades críticas',
    ],
    group: 'Dirección',
    purpose:
      'Define la actividad económica principal (CIIU), el nivel de riesgo I a V, las sedes y actividades críticas, y determina si la empresa aplica 7, 21 o 60 estándares y qué perfil de peligros, EPP y EMO se propone.',
    steps: [
      'Abre /app/sst/direccion/actividad-economica.',
      'Busca y selecciona la actividad económica principal por código CIIU o descripción.',
      'Revisa el nivel de riesgo calculado; si necesitas un ajuste documentado, registra el riesgo y su justificación.',
      'Configura actividades secundarias y actividades críticas cuando apliquen.',
      'Aplica el perfil de actividad para proponer peligros, EPP y EMO en los estándares.',
      'Guarda los cambios y verifica en el Mapa PHVA el número de estándares aplicables.',
    ],
    permissions: 'sst.read; sst.manage para modificar la configuración.',
    standards: ['1.1.4', '4.1.1', '4.2.6', '3.1.3'],
    relatedRoutes: [
      {
        label: 'Mapa PHVA',
        to: '/app/sst/cumplimiento/mapa',
        description: 'Verifica el plan aplicable.',
      },
      {
        label: 'Profesiograma',
        to: '/app/sst/salud/profesiograma',
        description: 'Revisa exámenes y EPP por cargo.',
      },
    ],
    commonMistakes: [
      'Elegir una actividad que no corresponde al objeto real de la empresa.',
      'Cambiar el riesgo sin justificación documental.',
    ],
    contextualQuestions: [
      '¿Cuántos estándares aplican a mi empresa?',
      '¿Cómo se define el nivel de riesgo?',
    ],
    keywords: [
      'actividad economica',
      'ciiu',
      'riesgo',
      'arl',
      'estandares',
      '7',
      '21',
      '60',
      'critica',
      'perfil',
    ],
  },
  {
    id: 'rendicion',
    title: 'Rendición de cuentas del SG-SST',
    route: '/app/sst/direccion?seccion=rendicion',
    aliases: [
      'rendición de cuentas',
      'rendicion de cuentas',
      'informe anual',
      'alta dirección',
      'presupuesto sst',
      '2.6.1',
    ],
    group: 'Dirección',
    purpose:
      'Registra la rendición de cuentas a la alta dirección y el presupuesto anual del SG-SST con ejecución, evidencias y compromisos.',
    steps: [
      'Abre /app/sst/direccion?seccion=rendicion.',
      'Selecciona el año y completa la información solicitada: resultados, presupuesto, ejecución, compromisos y responsables.',
      'Adjunta el acta o soporte y guarda.',
      'También puedes llegar desde el estándar 2.6.1 en la pestaña «Registro y evidencias».',
    ],
    permissions: 'sst.read; sst.manage para editar.',
    standards: ['2.6.1', '1.1.3'],
    contextualQuestions: [
      '¿Cómo registro la rendición de cuentas?',
      '¿Dónde se registra el presupuesto del SG-SST?',
    ],
    keywords: ['rendicion', 'cuentas', 'presupuesto', 'ejecucion', 'direccion', '2.6.1'],
  },
  {
    id: 'condicionales',
    title: 'Requisitos condicionales del SG-SST',
    route: '/app/sst/cumplimiento/condicionales',
    aliases: [
      'requisitos condicionales',
      'condicionales sst',
      'industrias mayores',
      'accidentes mayores',
      'upa',
      'unidades de producción agropecuaria',
      'acreditación sst',
      'acreditacion sst',
    ],
    group: 'Cumplimiento',
    purpose:
      'Módulos complementarios para obligaciones que aplican según la actividad, el tamaño o el interés de la empresa: prevención de accidentes en industrias mayores, UPA y acreditación en SST. El PESV tiene un módulo propio cuando el superadministrador lo habilita. No reemplazan la autoevaluación de los 60 estándares.',
    steps: [
      'Abre /app/sst/cumplimiento/condicionales y elige el año.',
      'En cada tarjeta indica si la obligación aplica («Por evaluar», «Sí» o «No») y completa sus campos.',
      'Para industrias mayores registra el programa y el manejo SGA; para UPA o acreditación completa los datos propios y adjunta soportes si están disponibles.',
      'Si tu empresa debe implementar el PESV, solicita al superadministrador habilitar el módulo y gestiónalo en /app/pesv: plan, conductores, vehículos, documentos, mantenimiento, inspecciones, rutas, viajes, capacitación y siniestros.',
      'Pulsa «Guardar registro» en cada módulo.',
    ],
    permissions: 'sst.read; sst.manage para editar.',
    standards: ['2.4.1', '2.7.1', '6.1.1'],
    relatedRoutes: [
      {
        label: 'Planes y mejora',
        to: '/app/sst/mejora?standard=2.4.1',
        description: 'Actividades del plan anual relacionadas.',
      },
      {
        label: 'PESV · Seguridad vial',
        to: '/app/pesv',
        description: 'Módulo propio del PESV cuando está habilitado por la plataforma.',
      },
    ],
    commonMistakes: [
      'Tratar los condicionales como estándares adicionales del formato 0312.',
      'Usar el marco derogado del PESV (Decreto 2851 de 2013 y Resolución 1565 de 2014): la referencia vigente es Decreto 1252 de 2021 y Resolución 40595 de 2022.',
    ],
    contextualQuestions: [
      '¿Qué son los requisitos condicionales del SG-SST?',
      '¿Cómo registro los requisitos condicionales?',
    ],
    keywords: [
      'condicionales',
      'requisitos condicionales',
      'industrias mayores',
      'accidentes mayores',
      'upa',
      'agropecuario',
      'acreditacion',
      'sga',
    ],
  },
  {
    id: 'auditoria',
    title: 'Panel de auditoría del SG-SST',
    route: '/app/sst/cumplimiento/auditoria',
    aliases: [
      'auditoría',
      'auditoria',
      'panel de auditoría',
      'panel de auditoria',
      'auditor ministerio',
      'evaluar como auditor',
      'recomendaciones de auditoría',
      'no conformes',
    ],
    group: 'Cumplimiento',
    purpose:
      'Muestra el estado de los estándares aplicables, las evaluaciones del auditor, las recomendaciones y la ruta general de implementación. El perfil de auditor del Ministerio puede evaluar cada estándar sin modificar la operación de la empresa.',
    steps: [
      'Abre /app/sst/cumplimiento/auditoria y elige el año.',
      'Usa el buscador y el filtro de resultado para ver conformes, no conformes o pendientes.',
      'Si tienes permiso sst.audit, abre un estándar y pulsa «Evaluar como auditor» para registrar hallazgos y recomendaciones.',
      'Revisa las recomendaciones abiertas y crea acciones de mejora desde el plan cuando corresponda.',
    ],
    permissions: 'sst.read para consultar; sst.audit para evaluar como auditor.',
    standards: ['6.1.2', '6.1.4'],
    relatedRoutes: [
      {
        label: 'Plan de mejoramiento 7.1.4',
        to: '/app/sst/cumplimiento/estandares/7.1.4?tab=registro',
        description: 'Convierte hallazgos en acciones.',
      },
    ],
    contextualQuestions: [
      '¿Cómo se evalúa un estándar como auditor?',
      '¿Dónde veo las recomendaciones del Ministerio?',
    ],
    keywords: ['auditoria', 'auditor', 'ministerio', 'hallazgos', 'recomendaciones', 'no conforme', '6.1.2', '6.1.4'],
  },
  {
    id: 'comites',
    title: 'Comités y elecciones (COPASST y Convivencia Laboral)',
    route: '/app/sst/personas/comites',
    aliases: [
      'comités',
      'comites',
      'copasst',
      'comité paritario',
      'comite paritario',
      'comité de convivencia laboral',
      'comite de convivencia laboral',
      'ccl',
      'cocla',
      'elecciones',
      'conformar comité',
      'conformar comite',
      'cómo se conforma el copasst',
      'como se conforma el copasst',
      'cómo se conforma el comité de convivencia',
      'como se conforma el comite de convivencia',
      'conformación del copasst',
      'conformacion del copasst',
      'vigía sst',
      'vigia sst',
    ],
    group: 'Personas',
    purpose:
      'Gestiona la conformación, postulación, votación y acta de los comités COPASST y de Convivencia Laboral, además de la consulta de integrantes y candidatos.',
    steps: [
      'Abre /app/sst/personas/comites y elige la pestaña COPASST o Convivencia Laboral.',
      'Si no existe comité del año, pulsa el botón para crearlo; el sistema calcula la conformación según el número de trabajadores.',
      'Con el comité en borrador pulsa «Abrir postulación»; añade candidatos con «Añadir candidato» y aprueba los que cumplan requisitos.',
      'Cuando estén aprobados los candidatos necesarios, pulsa «Abrir votación»; los trabajadores votan desde la misma pantalla.',
      'Pulsa «Cerrar votación» y luego «Conformar y generar acta».',
      'Revisa los integrantes, las actas y los recordatorios de reunión.',
    ],
    permissions: 'sst.read para consultar; sst.manage para gestionar el proceso.',
    standards: ['1.1.6', '1.1.7', '1.1.8'],
    relatedRoutes: [
      {
        label: 'Casos y comunicación',
        to: '/app/sst/comunicacion#casos',
        description: 'Canal para reportar situaciones de convivencia.',
      },
    ],
    commonMistakes: [
      'Abrir votación sin suficientes candidatos aprobados.',
      'Usar el Comité de Convivencia para casos de acoso sexual: la ruta es liderada por la alta dirección o Talento Humano (Ley 2365 de 2024).',
      'Aplicar la Resolución 652 de 2012: está derogada por la Resolución 3461 de 2025.',
    ],
    contextualQuestions: [
      '¿Cómo se conforma el COPASST?',
      '¿Cuál es la diferencia entre COPASST y Comité de Convivencia?',
      '¿Qué norma regula el Comité de Convivencia Laboral?',
    ],
    keywords: [
      'comites',
      'copasst',
      'convivencia',
      'ccl',
      'cocla',
      'elecciones',
      'votacion',
      'candidatos',
      'acta',
      'comite',
    ],
  },
  {
    id: 'casos',
    title: 'Casos por áreas y comunicación',
    route: '/app/sst/comunicacion',
    aliases: [
      'casos',
      'casos por áreas',
      'casos por areas',
      'reportar caso',
      'nuevo caso',
      'mesa de ayuda',
      'comunicación sst',
      'comunicacion sst',
      'canales de comunicación',
      'canales de comunicacion',
      'reportar condición peligrosa',
      'reportar condicion peligrosa',
      'buzón',
      'buzon',
    ],
    group: 'Personas',
    purpose:
      'Concentra los canales de comunicación del SG-SST y la mesa de ayuda por áreas para reportar situaciones (condiciones peligrosas, mantenimiento, convivencia, etc.) con trazabilidad y notificaciones internas.',
    steps: [
      'Abre /app/sst/comunicacion para ver canales y la bandeja de casos.',
      'Pulsa «Nuevo caso» o abre /app/sst/casos/nuevo.',
      'Completa título, área inicial, categoría, prioridad, activo o ubicación, descripción y adjunta foto o PDF (máximo 10 MB).',
      'Pulsa «Crear caso». El caso se abre en una página completa (/app/sst/casos/:id).',
      'Desde el detalle puedes comentar, reasignar el área, registrar la gestión y resolver o cerrar el caso.',
    ],
    permissions: 'Los trabajadores pueden reportar; la gestión depende del permiso y del rol en SST.',
    relatedRoutes: [
      {
        label: 'Nuevo caso',
        to: '/app/sst/casos/nuevo',
        description: 'Formulario completo de reporte.',
      },
      {
        label: 'Bandeja de casos',
        to: '/app/sst/comunicacion#casos',
        description: 'Consulta y seguimiento.',
      },
    ],
    commonMistakes: [
      'Usar un caso para reportar un accidente de trabajo: el AT/EL se registra en Planes y mejora y se reporta a la ARL.',
      'No adjuntar evidencia cuando el caso lo requiere.',
    ],
    contextualQuestions: [
      '¿Cómo reporto una condición peligrosa?',
      '¿Cómo hago seguimiento a un caso?',
    ],
    keywords: ['casos', 'comunicacion', 'canales', 'reportar', 'buzon', 'mesa de ayuda', 'condicion peligrosa', 'caso'],
  },
  {
    id: 'induccion',
    title: 'Inducción, reinducción y capacitación',
    route: '/app/sst/personas/induccion',
    aliases: [
      'inducción',
      'induccion',
      'reinducción',
      'reinduccion',
      'capacitación',
      'capacitacion',
      'curso',
      'cuestionario',
      'certificado de inducción',
      'certificado de induccion',
      'mis cursos',
    ],
    group: 'Personas',
    purpose:
      'Permite crear cursos de inducción o reinducción con cuestionario y material, y consultar los certificados de los colaboradores. Los trabajadores los realizan desde «Mi inducción» (/app/mi-induccion).',
    steps: [
      'Abre /app/sst/personas/induccion.',
      'Pulsa el botón para crear un curso, completa título, descripción, tipo (inducción o reinducción), nota mínima, vigencia y estado.',
      'Añade las preguntas, opciones y respuesta correcta; adjunta el material si aplica y guarda.',
      'Consulta los certificados en la sección de certificados y busca por nombre, documento o curso.',
      'El trabajador entra a /app/mi-induccion, presenta el curso y descarga su certificado.',
    ],
    permissions: 'sst.manage para crear cursos; los trabajadores acceden a su propio espacio.',
    standards: ['1.2.1', '1.2.2', '1.2.3'],
    relatedRoutes: [
      {
        label: 'Capacitaciones en Planes y mejora',
        to: '/app/sst/mejora?type=capacitacion',
        description: 'Registra actividades y evidencias de capacitación.',
      },
    ],
    commonMistakes: [
      'Confundir el curso de inducción con el curso virtual de 50 horas del responsable del SG-SST (1.2.3).',
      'Programar la inducción después del inicio de labores: debe ser previa.',
    ],
    contextualQuestions: [
      '¿Cómo creo un curso de inducción?',
      '¿Dónde consulto los certificados de inducción?',
    ],
    keywords: ['induccion', 'reinduccion', 'curso', 'capacitacion', 'certificado', 'cuestionario', '1.2.2'],
  },
  {
    id: 'emo',
    title: 'EMO: exámenes médicos ocupacionales',
    route: '/app/sst/salud/emo',
    aliases: [
      'emo',
      'examen médico ocupacional',
      'examen medico ocupacional',
      'exámenes médicos',
      'examenes medicos',
      'evaluación médica',
      'evaluacion medica',
      'concepto de aptitud',
      'apto con restricciones',
      'historia clínica ocupacional',
      'custodia de historias clínicas',
      'custodia de historias clinicas',
      'restricciones',
      'recomendaciones',
      'alto riesgo',
      'retorno laboral',
    ],
    group: 'Salud ocupacional',
    purpose:
      'Es la pantalla operativa de exámenes médicos ocupacionales: programación, resultado, concepto de aptitud, recomendaciones y restricciones, custodia documental, trabajadores de alto riesgo y comparación por diagnóstico o hallazgo.',
    steps: [
      'Abre /app/sst/salud/emo.',
      'Pulsa «Nuevo EMO», busca al colaborador por nombre o documento, elige el tipo (ingreso, periódico, post-incapacidad, egreso o reubicación), fechas, IPS y estado.',
      'Registra el concepto, el resumen del resultado, el PDF del examen y el PDF de recomendaciones; guarda.',
      'En la pestaña «Exámenes» filtra y consulta; usa «Exportar lista CSV» si necesitas la tabla.',
      'En «Recomendaciones y restricciones» crea y haz seguimiento a recomendaciones o restricciones laborales.',
      'En «Custodia» registra los documentos de historia clínica ocupacional y su ubicación; en «Alto riesgo» revisa el programa semestral.',
    ],
    dataNeeded: [
      'Colaborador o candidato',
      'Tipo de EMO, fechas, IPS y estado',
      'Concepto de aptitud y resumen',
      'PDF del examen y de recomendaciones',
    ],
    permissions:
      'sst.medical.read para ver detalle clínico; sst.manage o permisos clínicos para crear y editar. Sin permiso clínico solo se ve el estado del examen.',
    standards: ['3.1.3', '3.1.4', '3.1.5', '3.1.6', '1.1.5'],
    relatedRoutes: [
      {
        label: 'Profesiograma',
        to: '/app/sst/salud/profesiograma',
        description: 'Exámenes y EPP por cargo.',
      },
      {
        label: 'Reubicaciones',
        to: '/app/sst/salud/reubicaciones',
        description: 'Aplicación de recomendaciones y restricciones.',
      },
      {
        label: 'Estándar 3.1.4',
        to: '/app/sst/cumplimiento/estandares/3.1.4?tab=registro',
        description: 'Evidencia y estado de cumplimiento.',
      },
    ],
    commonMistakes: [
      'Cargar historias clínicas completas en campos de texto: adjunta el PDF y protege la confidencialidad.',
      'Usar un tipo de EMO que no corresponde al momento del trabajador.',
      'Citar la Resolución 2346 de 2007: está derogada por la Resolución 1843 de 2025.',
      'No registrar la custodia por 20 años de la historia clínica ocupacional.',
    ],
    contextualQuestions: [
      '¿Cómo registro un EMO?',
      '¿Qué exige la Resolución 1843 de 2025?',
      '¿Cómo registro recomendaciones y restricciones?',
      '¿Quién puede ver el detalle clínico del EMO?',
    ],
    keywords: [
      'emo',
      'examen',
      'medico',
      'ocupacional',
      'concepto',
      'aptitud',
      'restriccion',
      'recomendacion',
      'custodia',
      'historia clinica',
      'alto riesgo',
      'salud',
    ],
  },
  {
    id: 'profesiograma',
    title: 'Profesiograma y perfiles de cargo',
    route: '/app/sst/salud/profesiograma',
    aliases: [
      'profesiograma',
      'perfil de cargo',
      'perfiles de cargo',
      'exámenes por cargo',
      'examenes por cargo',
      'requisitos del cargo',
      '3.1.3',
    ],
    group: 'Salud ocupacional',
    purpose:
      'Define por cargo los exámenes médicos ocupacionales, su frecuencia y los EPP requeridos; también sirve de base para la matriz de EPP y la solicitud de exámenes a la IPS.',
    steps: [
      'Abre /app/sst/salud/profesiograma.',
      'Selecciona el cargo o perfil y revisa los exámenes por tipo (ingreso, periódico, egreso, post-incapacidad, reubicación).',
      'Activa los exámenes que aplican, define frecuencia y paraclínicos; guarda los cambios.',
      'Exporta la solicitud a la IPS si necesitas el documento.',
    ],
    permissions: 'sst.read; sst.manage para editar.',
    standards: ['3.1.3', '1.2.1', '4.2.6'],
    relatedRoutes: [
      {
        label: 'EMO',
        to: '/app/sst/salud/emo',
        description: 'Registra los exámenes realizados.',
      },
      {
        label: 'EPP',
        to: '/app/sst/operacion/epp',
        description: 'Matriz de EPP por cargo.',
      },
    ],
    contextualQuestions: [
      '¿Cómo configuro los exámenes por cargo?',
      '¿Cómo descargo la solicitud de EMO para la IPS?',
    ],
    keywords: ['profesiograma', 'cargo', 'perfil', 'examenes', 'frecuencia', 'epp', 'ips', '3.1.3'],
  },
  {
    id: 'sociodemografico',
    title: 'Perfil sociodemográfico',
    route: '/app/sst/salud/sociodemografico',
    aliases: [
      'perfil sociodemográfico',
      'perfil sociodemografico',
      'sociodemográfico',
      'sociodemografico',
      'caracterización de la población',
      'caracterizacion de la poblacion',
      '3.1.1',
    ],
    group: 'Salud ocupacional',
    purpose:
      'Presenta la caracterización sociodemográfica de la población trabajadora (edad, sexo, escolaridad, área, cargo, etc.) a partir de los datos existentes, sin duplicar registros clínicos.',
    steps: [
      'Abre /app/sst/salud/sociodemografico.',
      'Revisa la cobertura, los indicadores y la distribución de la población.',
      'Verifica que los colaboradores tengan los datos sociodemográficos completos en su perfil.',
    ],
    permissions: 'Requiere sst.read y sst.medical.read para ver el detalle.',
    standards: ['3.1.1'],
    relatedRoutes: [
      {
        label: 'Colaboradores',
        to: '/app/colaboradores',
        description: 'Actualiza los datos de los colaboradores.',
      },
    ],
    contextualQuestions: [
      '¿De dónde salen los datos del perfil sociodemográfico?',
    ],
    keywords: ['sociodemografico', 'caracterizacion', 'poblacion', 'perfil', '3.1.1'],
  },
  {
    id: 'sve',
    title: 'Vigilancia epidemiológica (SVE)',
    route: '/app/sst/salud/sve',
    aliases: [
      'sve',
      'vigilancia epidemiológica',
      'vigilancia epidemiologica',
      'batería de riesgo psicosocial',
      'bateria de riesgo psicosocial',
      'riesgo psicosocial',
      'programas de vigilancia',
      'programa de vigilancia epidemiológica',
    ],
    group: 'Salud ocupacional',
    purpose:
      'Integra el panorama de vigilancia epidemiológica: perfil sociodemográfico, personal expuesto y de alto riesgo, programas SVE y registros agregados de la batería de riesgo psicosocial.',
    steps: [
      'Abre /app/sst/salud/sve.',
      'Revisa el panorama, los candidatos y los programas de vigilancia.',
      'Para la batería psicosocial abre /app/sst/salud/sve?program=psicosocial.',
      'Registra solo resultados consolidados o agregados: fechas, cobertura, proveedor, niveles, periodicidad, hallazgos, plan de intervención y PDF consolidado.',
      'No cargues respuestas individuales ni datos clínicos.',
    ],
    permissions: 'sst.medical.read para el detalle; el registro agregado requiere sst.manage.',
    standards: ['3.1.1', '1.1.5', '3.1.4', '3.1.6'],
    relatedRoutes: [
      {
        label: 'Batería psicosocial',
        to: '/app/sst/salud/sve?program=psicosocial',
        description: 'Aplicaciones agregadas y plan de intervención.',
      },
      {
        label: 'EMO',
        to: '/app/sst/salud/emo',
        description: 'Fuente de recomendaciones relacionadas.',
      },
    ],
    commonMistakes: [
      'Subir cuestionarios individuales de la batería psicosocial.',
      'Usar la Resolución 2404 de 2019: está derogada por la Resolución 2764 de 2022.',
    ],
    contextualQuestions: [
      '¿Cómo registro la batería de riesgo psicosocial?',
      '¿Qué norma regula el riesgo psicosocial?',
    ],
    keywords: ['sve', 'vigilancia', 'epidemiologia', 'psicosocial', 'bateria', '2764', 'programas'],
  },
  {
    id: 'reubicaciones',
    title: 'Reubicación laboral y recomendaciones',
    route: '/app/sst/salud/reubicaciones',
    aliases: [
      'reubicación',
      'reubicacion',
      'reubicaciones',
      'recomendaciones laborales',
      'restricciones médicas',
      'restricciones medicas',
      'reintegro laboral',
      'retorno laboral',
    ],
    group: 'Salud ocupacional',
    purpose:
      'Gestiona recomendaciones y restricciones médico-laborales y su aplicación mediante reubicación o ajustes al puesto de trabajo, con seguimiento y evidencia.',
    steps: [
      'Abre /app/sst/salud/reubicaciones.',
      'Revisa las recomendaciones o restricciones activas de los trabajadores.',
      'Crea o aplica la reubicación indicando cargo, sede, fechas, ajustes y responsable.',
      'Adjunta soportes y haz seguimiento hasta el cierre o levantamiento.',
    ],
    permissions: 'sst.medical.read y sst.manage según el rol.',
    standards: ['3.1.6', '3.3.2'],
    relatedRoutes: [
      {
        label: 'EMO',
        to: '/app/sst/salud/emo',
        description: 'Origen de recomendaciones y restricciones.',
      },
      {
        label: 'Estabilidad laboral',
        to: '/app/estabilidad-laboral',
        description: 'Protección reforzada de poblaciones especiales.',
      },
    ],
    contextualQuestions: [
      '¿Cómo aplico una reubicación laboral?',
      '¿Dónde veo las restricciones activas?',
    ],
    keywords: ['reubicacion', 'recomendacion', 'restriccion', 'reintegro', 'retorno', '3.1.6'],
  },
  {
    id: 'riesgos',
    title: 'Matriz de peligros y valoración del riesgo (GTC 45)',
    route: '/app/sst/riesgos',
    aliases: [
      'riesgos',
      'matriz de riesgos',
      'matriz gtc 45',
      'gtc 45',
      'gtc-45',
      'identificación de peligros',
      'identificacion de peligros',
      'valoración del riesgo',
      'valoracion del riesgo',
      'nuevo peligro',
      'controles',
      '4.1.1',
    ],
    group: 'Riesgos',
    purpose:
      'Registra la identificación de peligros por proceso, tarea y ubicación, su valoración con la metodología GTC 45 y los controles existentes y nuevos por jerarquía de controles.',
    steps: [
      'Abre /app/sst/riesgos.',
      'Pulsa «Nuevo peligro» (o «Nuevo» en la cabecera).',
      'Completa ubicación, proceso, tarea, peligro, efectos posibles y controles existentes.',
      'Valora el riesgo (nivel, probabilidad y consecuencia según GTC 45) y guarda.',
      'Abre el riesgo creado para añadir controles por jerarquía: eliminación, sustitución, ingeniería, administrativo y EPP; define responsable y fecha.',
      'Revisa la matriz por proceso y comparte los peligros prioritarios con el COPASST.',
    ],
    permissions: 'sst.read; sst.manage para crear y editar.',
    standards: ['4.1.1', '4.1.2', '4.1.3', '4.2.1'],
    relatedRoutes: [
      {
        label: 'Matrices flexibles',
        to: '/app/sst/riesgos/matrices',
        description: 'Matrices propias por proceso o sede.',
      },
      {
        label: 'Higiene ocupacional',
        to: '/app/sst/riesgos/higiene',
        description: 'Mediciones ambientales y agentes.',
      },
    ],
    commonMistakes: [
      'Registrar solo el peligro sin valoración ni controles.',
      'Proponer EPP como primer control antes de eliminar o sustituir el riesgo.',
      'No actualizar la matriz cuando cambian procesos, equipos o instalaciones.',
    ],
    contextualQuestions: [
      '¿Cómo creo un peligro en la matriz GTC 45?',
      '¿Cómo agrego controles a un riesgo?',
      '¿Qué es la jerarquía de controles?',
    ],
    keywords: ['riesgos', 'peligro', 'gtc45', 'matriz', 'valoracion', 'controles', 'jerarquia', '4.1.1'],
  },
  {
    id: 'matrices',
    title: 'Matrices flexibles',
    route: '/app/sst/riesgos/matrices',
    aliases: [
      'matrices flexibles',
      'matrices',
      'matriz propia',
      'matriz personalizada',
      'matriz de peligros personalizada',
      'matriz legal',
    ],
    group: 'Riesgos',
    purpose:
      'Crea matrices propias con columnas configurables para adaptar la gestión (por ejemplo, matriz legal 2.7.1, matriz de EPP, inventarios o planes) y conservar sus evidencias.',
    steps: [
      'Abre /app/sst/riesgos/matrices.',
      'Crea una matriz, define nombre, columnas y filas.',
      'Completa las celdas, adjunta evidencia si aplica y guarda.',
      'La matriz legal 2.7.1 se gestiona desde su estándar, con catálogo normativo integrado.',
    ],
    permissions: 'sst.read; sst.manage para editar.',
    standards: ['2.7.1', '4.1.1'],
    contextualQuestions: [
      '¿Cómo creo una matriz flexible?',
      '¿Dónde está la matriz legal?',
    ],
    keywords: ['matrices', 'flexibles', 'matriz', 'columnas', 'filas', 'legal'],
  },
  {
    id: 'higiene',
    title: 'Higiene ocupacional y mediciones ambientales',
    route: '/app/sst/riesgos/higiene',
    aliases: [
      'higiene ocupacional',
      'higiene',
      'mediciones ambientales',
      'mediciones ambientales ocupacionales',
      'agentes',
      'ruido',
      'iluminación',
      'iluminacion',
      'químicos',
      'quimicos',
      '4.1.4',
    ],
    group: 'Riesgos',
    purpose:
      'Configura los agentes de riesgo, el plan de mediciones ambientales ocupacionales, los límites de referencia y los resultados por área o puesto.',
    steps: [
      'Abre /app/sst/riesgos/higiene.',
      'Configura los agentes y parámetros aplicables a la empresa.',
      'Registra las mediciones o evaluaciones con fecha, área, puesto, agente, resultado y soporte.',
      'Revisa el tablero de cumplimiento del cronograma y las alertas por niveles.',
    ],
    permissions: 'sst.read; sst.manage para editar.',
    standards: ['4.1.4', '4.1.1', '3.1.4'],
    contextualQuestions: [
      '¿Cómo registro una medición ambiental?',
      '¿Qué mediciones de higiene debo hacer?',
    ],
    keywords: ['higiene', 'mediciones', 'ambiental', 'agentes', 'ruido', 'iluminacion', 'quimicos', '4.1.4'],
  },
  {
    id: 'epp',
    title: 'EPP: inventario, matriz y entregas',
    route: '/app/sst/operacion/epp',
    aliases: [
      'epp',
      'elementos de protección personal',
      'elementos de proteccion personal',
      'dotación',
      'dotacion',
      'matriz de epp',
      'inventario epp',
      'tallas',
      'presupuesto epp',
      'entrega de epp',
      'entregar epp',
      'epp especial',
      '4.2.6',
    ],
    group: 'Operación',
    purpose:
      'Administra la matriz de EPP por cargo, el inventario con lotes, tallas, presupuesto, EPP especial, inspecciones y el historial de entregas.',
    steps: [
      'Abre /app/sst/operacion/epp.',
      'Pulsa «Nuevo EPP» para crear un elemento: código, nombre, categoría, tallas, stock, vida útil y EPP especial si aplica.',
      'Configura la matriz por cargo y las tallas en las pestañas correspondientes.',
      'Para entregar, abre /app/sst/operacion/entrega-epp o usa el flujo de entrega.',
      'En el historial de entregas consulta comprobantes y descarga el HTML o PDF cuando lo necesites.',
    ],
    permissions: 'sst.read; sst.manage para crear, editar y entregar.',
    standards: ['4.2.6', '4.2.4'],
    relatedRoutes: [
      {
        label: 'Entrega de EPP',
        to: '/app/sst/operacion/entrega-epp',
        description: 'Flujo guiado de entrega en 3 pasos.',
      },
    ],
    commonMistakes: [
      'Entregar EPP sin verificar el contexto del trabajador (EMO, restricciones y matriz).',
      'No registrar la capacitación o el motivo de entrega.',
      'Dejar elementos sin stock o sin talla.',
    ],
    contextualQuestions: [
      '¿Cómo registro un EPP nuevo?',
      '¿Cómo entrego un EPP a un trabajador?',
      '¿Cómo funciona la matriz de EPP?',
    ],
    keywords: ['epp', 'elementos', 'proteccion', 'personal', 'inventario', 'matriz', 'tallas', 'dotacion', 'entrega'],
  },
  {
    id: 'entrega-epp',
    title: 'Entrega de EPP en 3 pasos',
    route: '/app/sst/operacion/entrega-epp',
    aliases: [
      'entrega de epp',
      'entregar epp',
      'registrar entrega epp',
      'comprobante epp',
      'firma epp',
      'pantalla de entrega epp',
    ],
    group: 'Operación',
    purpose:
      'Es una pantalla enfocada en registrar la entrega de EPP en tres pasos, con verificación de EMO, restricciones y matriz de EPP, y firma o comprobante.',
    steps: [
      'Abre /app/sst/operacion/entrega-epp; se requiere permiso sst.manage y empresa habilitada.',
      'Paso 1: busca al trabajador por nombre o documento (mínimo dos caracteres), revisa el contexto de EMO, restricciones y EPP requeridos y pulsa «Continuar».',
      'Paso 2: marca los EPP que entregas, indica motivo y capacitación; el stock se descuenta al registrar.',
      'Paso 3: confirma la entrega, recibe la firma o el código de confirmación del trabajador y pulsa «Registrar entrega».',
      'Guarda o imprime el comprobante. Si el trabajador no está presente, la entrega puede quedar pendiente para su perfil.',
    ],
    permissions: 'sst.manage y empresa habilitada.',
    standards: ['4.2.6'],
    relatedRoutes: [
      {
        label: 'EPP',
        to: '/app/sst/operacion/epp',
        description: 'Inventario, matriz e historial.',
      },
    ],
    contextualQuestions: [
      '¿Cómo registro la entrega de EPP?',
      '¿Por qué no me deja continuar en la entrega de EPP?',
    ],
    keywords: ['entrega', 'epp', 'comprobante', 'firma', 'tres pasos', 'stock'],
  },
  {
    id: 'emergencias',
    title: 'Plan de emergencias, brigadas y simulacros',
    route: '/app/sst/emergencias',
    aliases: [
      'emergencias',
      'plan de emergencias',
      'plan de prevención y atención de emergencias',
      'plan de prevencion y atencion de emergencias',
      'brigada de emergencias',
      'brigada',
      'simulacro',
      'simulacros',
      'evacuación',
      'evacuacion',
      'primeros auxilios',
      '5.1.1',
      '5.1.2',
    ],
    group: 'Emergencias',
    purpose:
      'Administra los planes de emergencia, la conformación jerárquica de brigadas, los simulacros y emergencias reales, las evidencias y los recursos o líneas de atención.',
    steps: [
      'Abre /app/sst/emergencias.',
      'Pulsa «Nuevo plan» para crear el plan de emergencias; completa alcance, recursos, responsables y adjunta el documento.',
      'En «Brigadas y conformación jerárquica» crea la brigada y agrega integrantes con sus roles.',
      'Usa «Registrar simulacro» o «Registrar evento real» para documentar fecha, participantes, evaluación y evidencia; sube el soporte.',
      'Actualiza los recursos y líneas de atención para la emergencia.',
    ],
    permissions: 'sst.read; sst.manage para crear y editar.',
    standards: ['5.1.1', '5.1.2'],
    relatedRoutes: [
      {
        label: 'Estándar 5.1.1',
        to: '/app/sst/cumplimiento/estandares/5.1.1?tab=registro',
        description: 'Evidencia del plan de emergencias.',
      },
    ],
    commonMistakes: [
      'No incluir los 13 aspectos mínimos del plan de emergencias.',
      'No evaluar los simulacros ni adjuntar evidencia.',
    ],
    contextualQuestions: [
      '¿Cómo registro un simulacro?',
      '¿Cómo conformo la brigada de emergencias?',
    ],
    keywords: ['emergencias', 'plan', 'brigada', 'simulacro', 'evacuacion', 'rescate', '5.1.1', '5.1.2'],
  },
  {
    id: 'inspecciones',
    title: 'Inspecciones del mes',
    route: '/app/sst/inspecciones',
    aliases: [
      'inspecciones',
      'inspección',
      'inspeccion',
      'inspecciones del mes',
      'ronda mensual',
      'hallazgos',
      'checklist',
      '4.2.4',
      '3.1.8',
    ],
    group: 'Operación',
    purpose:
      'Programa y registra inspecciones mensuales por sede, con checklist, hallazgos, acciones, responsables, fechas y evidencia de cierre.',
    steps: [
      'Abre /app/sst/inspecciones y elige el año.',
      'Selecciona la inspección o el estándar correspondiente y pulsa el botón para diligenciarla.',
      'Marca los ítems verificados; describe los hallazgos fuera de estándar, la acción propuesta, el responsable y la fecha.',
      'Adjunta evidencia y pulsa «Guardar inspección».',
      'Cierra los hallazgos pendientes y verifica su eficacia.',
    ],
    permissions: 'sst.read; sst.manage para editar.',
    standards: ['3.1.8', '3.1.9', '4.2.4'],
    contextualQuestions: [
      '¿Cómo registro una inspección?',
      '¿Dónde veo los hallazgos de inspección?',
    ],
    keywords: ['inspecciones', 'inspeccion', 'hallazgo', 'checklist', 'ronda', '4.2.4'],
  },
  {
    id: 'entorno-saludable',
    title: 'Entornos saludables y bienestar',
    route: '/app/sst/entorno-saludable',
    aliases: [
      'entorno saludable',
      'entornos saludables',
      'bienestar',
      'estilos de vida saludables',
      'pausas activas',
      'promoción de la salud',
      'promocion de la salud',
      'salud mental',
      '3.1.7',
    ],
    group: 'Salud ocupacional',
    purpose:
      'Agrupa programas y actividades de promoción de la salud, estilos de vida saludables, pausas activas y bienestar laboral.',
    steps: [
      'Abre /app/sst/entorno-saludable.',
      'Registra las actividades o programas de bienestar con fecha, participantes, responsable y evidencia.',
      'Relaciona las actividades con el plan anual y la formación en salud mental cuando aplique.',
    ],
    permissions: 'sst.read; sst.manage para editar.',
    standards: ['3.1.7', '2.4.1', '1.2.1'],
    contextualQuestions: [
      '¿Cómo registro una actividad de bienestar?',
      '¿Qué incluye el plan de salud mental?',
    ],
    keywords: ['entorno', 'saludable', 'bienestar', 'pausas', 'estilos', 'promocion', 'salud mental', '3.1.7'],
  },
  {
    id: 'colaboradores',
    title: 'Colaboradores y perfiles',
    route: '/app/colaboradores',
    aliases: [
      'colaboradores',
      'empleados',
      'trabajadores',
      'nuevo colaborador',
      'registrar colaborador',
      'crear colaborador',
      'perfil del colaborador',
      'historial del equipo',
    ],
    group: 'Talento humano',
    purpose:
      'Directorio del talento humano: registro, edición, datos personales, cargo, sede, estado, cuenta de acceso, historial y estabilidad laboral.',
    steps: [
      'Abre /app/colaboradores.',
      'Pulsa «Nuevo colaborador» o «Registrar colaborador» y completa los datos personales, laborales y de contacto.',
      'Guarda; si el colaborador necesita acceso, crea su cuenta desde la misma ficha.',
      'Abre el perfil para revisar documentos, afiliaciones, EMO, capacitación, historial y novedades.',
      'Usa el historial del equipo (/app/equipo/historial) y los vencimientos (/app/vencimientos) para seguimiento.',
    ],
    permissions: 'employee.read para consultar; permisos de gestión de empleados para crear y editar.',
    relatedRoutes: [
      {
        label: 'Vinculación',
        to: '/app/onboarding',
        description: 'Checklist de ingreso y afiliaciones.',
      },
      {
        label: 'Afiliaciones',
        to: '/app/afiliaciones',
        description: 'Seguridad social y ARL.',
      },
    ],
    commonMistakes: [
      'Crear colaboradores duplicados por documento.',
      'Omitir la sede, el cargo o el área: son necesarios para EPP, turnos y nómina.',
    ],
    contextualQuestions: [
      '¿Cómo registro un colaborador?',
      '¿Cómo creo la cuenta de acceso de un colaborador?',
    ],
    keywords: ['colaboradores', 'empleados', 'trabajadores', 'nuevo', 'perfil', 'cuenta', 'historial'],
  },
  {
    id: 'onboarding',
    title: 'Vinculación del colaborador (onboarding)',
    route: '/app/onboarding',
    aliases: [
      'vinculación',
      'vinculacion',
      'onboarding',
      'ingreso',
      'checklist de vinculación',
      'checklist de vinculacion',
      'pendientes de vinculación',
      'pendientes de vinculacion',
    ],
    group: 'Talento humano',
    purpose:
      'Acompaña el ingreso del colaborador con un checklist de vinculación, soportes, afiliaciones, inducción y registros relacionados.',
    steps: [
      'Abre /app/onboarding.',
      'Busca al colaborador en «Colaboradores en vinculación» o selecciónalo.',
      'Revisa el «Checklist de vinculación» y completa los pasos pendientes.',
      'Adjunta los soportes y registros vinculados; verifica afiliaciones e inducción.',
    ],
    permissions: 'employee.read y permisos de gestión de vinculación.',
    relatedRoutes: [
      {
        label: 'Colaboradores',
        to: '/app/colaboradores',
        description: 'Ficha del colaborador.',
      },
      {
        label: 'Afiliaciones',
        to: '/app/afiliaciones',
        description: 'ARL, EPS, pensión y caja.',
      },
      {
        label: 'Inducción',
        to: '/app/sst/personas/induccion',
        description: 'Curso de inducción.',
      },
    ],
    contextualQuestions: [
      '¿Qué debo hacer para vincular a un colaborador?',
      '¿Dónde veo los pendientes de vinculación?',
    ],
    keywords: ['vinculacion', 'onboarding', 'ingreso', 'checklist', 'pendientes', 'soportes'],
  },
  {
    id: 'afiliaciones',
    title: 'Afiliaciones y seguridad social',
    route: '/app/afiliaciones',
    aliases: [
      'afiliaciones',
      'afiliación',
      'afiliacion',
      'arl',
      'eps',
      'pensión',
      'pension',
      'caja de compensación',
      'caja de compensacion',
      'seguridad social',
      'desafiliación',
      'desafiliacion',
      'certificado de afiliación',
    ],
    group: 'Talento humano',
    purpose:
      'Gestiona la afiliación y desafiliación de colaboradores al Sistema de Seguridad Social (ARL, EPS, pensión y caja de compensación) y el certificado de afiliación a la ARL.',
    steps: [
      'Abre /app/afiliaciones.',
      'Busca al colaborador por nombre o documento.',
      'Registra o actualiza ARL, EPS, pensión y caja, con fechas y soportes.',
      'Adjunta el certificado de afiliación y guarda.',
      'Usa los filtros para revisar pendientes, vencimientos o inconsistencias.',
    ],
    permissions: 'employee.read según rol; permisos de gestión de afiliaciones para editar.',
    standards: ['1.1.4'],
    relatedRoutes: [
      {
        label: 'Vencimientos',
        to: '/app/vencimientos',
        description: 'Documentos y fechas por vencer.',
      },
      {
        label: 'Estándar 1.1.4',
        to: '/app/sst/cumplimiento/estandares/1.1.4?tab=registro',
        description: 'Evidencia de afiliación al SGRL.',
      },
    ],
    contextualQuestions: [
      '¿Cómo afilio a un colaborador a la ARL?',
      '¿Dónde cargo el certificado de afiliación?',
    ],
    keywords: ['afiliaciones', 'arl', 'eps', 'pension', 'caja', 'seguridad social', 'certificado', 'desafiliacion'],
  },
  {
    id: 'turnos',
    title: 'Cuadro de turnos y liquidación',
    route: '/app/turnos',
    aliases: [
      'turnos',
      'cuadro de turnos',
      'programación de turnos',
      'programacion de turnos',
      'asignar turno',
      'plantillas de jornada',
      'recargos',
      'días programados',
      'dias programados',
      'horas trabajadas',
    ],
    group: 'Nómina',
    purpose:
      'Programa turnos M/T/N/L y jornadas de oficina por área, liquida recargos y auxilio de transporte, y alimenta los días programados y trabajadores mensuales de los indicadores de ausentismo y enfermedad laboral.',
    steps: [
      'Abre /app/turnos (requiere nm.shift.manage).',
      'Selecciona el área y la fecha del cuadro.',
      'Usa una plantilla de jornada o asigna el turno al colaborador con horario, pausa y horas.',
      'Completa la programación mensual M/T/N/ADM/L y guarda.',
      'Configura los parámetros de liquidación si tu rol lo permite; los porcentajes aplican a toda la empresa.',
      'Las ausencias aprobadas (incapacidades o licencias) afectan automáticamente el cuadro.',
    ],
    permissions: 'nm.shift.manage.',
    relatedRoutes: [
      {
        label: 'Mediciones',
        to: '/app/sst/cumplimiento/mediciones',
        description: 'Los turnos alimentan los indicadores.',
      },
      {
        label: 'Nómina',
        to: '/app/nomina',
        description: 'Liquidación mensual.',
      },
    ],
    commonMistakes: [
      'No crear áreas en Sedes y áreas: el cuadro se organiza por área.',
      'Programar turnos a un colaborador con incapacidad o licencia aprobada en las fechas cubiertas.',
    ],
    contextualQuestions: [
      '¿Cómo asigno turnos?',
      '¿Cómo afectan los turnos a los indicadores?',
    ],
    keywords: ['turnos', 'cuadro', 'programacion', 'turno', 'recargos', 'jornada', 'ausencias', 'dias programados'],
  },
  {
    id: 'nomina',
    title: 'Nómina mensual',
    route: '/app/nomina',
    aliases: [
      'nómina',
      'nomina',
      'nómina mensual',
      'nomina mensual',
      'periodo de nómina',
      'periodo de nomina',
      'liquidar nómina',
      'liquidar nomina',
      'ajustes de nómina',
      'ajustes de nomina',
      'desprendible',
    ],
    group: 'Nómina',
    purpose:
      'Crea y liquida los periodos mensuales de nómina, incorpora novedades aprobadas, ajustes manuales y descarga los resultados.',
    steps: [
      'Abre /app/nomina (requiere nm.payroll.read o nm.payroll.manage).',
      'Pulsa «Nuevo periodo», elige año y mes, y pulsa «Crear periodo».',
      'Revisa los colaboradores, novedades y conceptos; agrega ajustes manuales con su justificación si es necesario.',
      'Liquida o cierra el periodo según las acciones disponibles y descarga los reportes.',
    ],
    permissions: 'nm.payroll.read para consultar; nm.payroll.manage para crear, liquidar y ajustar.',
    relatedRoutes: [
      {
        label: 'Novedades',
        to: '/app/novedades',
        description: 'Incapacidades, licencias y permisos.',
      },
      {
        label: 'Turnos',
        to: '/app/turnos',
        description: 'Horas y recargos.',
      },
    ],
    contextualQuestions: [
      '¿Cómo creo un periodo de nómina?',
      '¿Dónde se reflejan las incapacidades aprobadas?',
    ],
    keywords: ['nomina', 'periodo', 'liquidar', 'ajustes', 'salario', 'desprendible', 'mes'],
  },
  {
    id: 'novedades',
    title: 'Novedades: incapacidades, licencias, SOAT y calamidad',
    route: '/app/novedades',
    aliases: [
      'novedades',
      'incapacidad',
      'incapacidades',
      'licencia',
      'licencias',
      'permiso',
      'permisos',
      'vacaciones',
      'calamidad',
      'caso soat',
      'accidente de tránsito',
      'accidente de transito',
      'nueva novedad',
      'reportar incapacidad',
      'reportar licencia',
    ],
    group: 'Talento humano',
    purpose:
      'Permite a los colaboradores reportar incapacidades, licencias, casos SOAT, calamidad y permisos con soporte, y a los coordinadores revisarlos y responderlos. Las novedades aprobadas alimentan turnos, nómina e indicadores.',
    steps: [
      'Abre /app/novedades.',
      'Pulsa «Nueva novedad», elige el tipo, completa título, descripción, fechas y adjunta el documento de soporte (obligatorio en autoservicio).',
      'Envía la solicitud; tu coordinador recibe la alerta y la revisa en la pestaña «Por revisar».',
      'Consulta el estado y la respuesta en «Mis novedades».',
      'Si el colaborador no puede radicarla desde su perfil, SST/TH con permiso puede pulsar «Registrar novedad» o hacerlo desde «Novedades del colaborador y cuadro de turnos» en Eventos laborales: elige el colaborador, completa fechas y origen; queda aprobada y sincronizada con el cuadro de turnos.',
      'El revisor aprueba o rechaza con observaciones; las ausencias aprobadas afectan el cuadro de turnos. Los eventos AT/EL con días de incapacidad también generan su ausencia ARL en turnos.',
    ],
    permissions:
      'Los colaboradores gestionan sus novedades; revisar requiere permiso de revisión (can_review_requests o permisos de nómina).',
    relatedRoutes: [
      {
        label: 'Turnos',
        to: '/app/turnos',
        description: 'Ausencias aprobadas.',
      },
      {
        label: 'Mediciones',
        to: '/app/sst/cumplimiento/mediciones',
        description: 'Ausentismo por causa médica.',
      },
    ],
    commonMistakes: [
      'Enviar la novedad sin el documento de soporte.',
      'Reportar un accidente de trabajo como caso SOAT: el AT se reporta a la ARL y se registra en Planes y mejora.',
    ],
    contextualQuestions: [
      '¿Cómo reporto una incapacidad?',
      '¿Quién revisa las novedades?',
      '¿Cómo afectan las incapacidades al ausentismo?',
    ],
    keywords: ['novedades', 'incapacidad', 'licencia', 'permiso', 'vacaciones', 'calamidad', 'soat', 'soporte'],
  },
  {
    id: 'juridica',
    title: 'Contratos y gestión jurídica',
    route: '/app/juridica',
    aliases: [
      'jurídica',
      'juridica',
      'contratos',
      'contrato',
      'nuevo contrato',
      'control contractual',
      'otrosí',
      'otrosi',
      'vencimiento de contrato',
    ],
    group: 'Talento humano',
    purpose:
      'Controla contratos y otrosíes, vencimientos y colaboradores pendientes de contrato. Permite cargar el contrato y contratar.',
    steps: [
      'Abre /app/juridica (requiere contract.read).',
      'Pulsa «Nuevo contrato» y completa tipo, partes, fechas, objeto y soportes.',
      'En «Seleccionados pendientes de contrato» carga el contrato y pulsa «Cargar contrato y contratar».',
      'Usa el buscador y los filtros para revisar vencimientos y estados.',
    ],
    permissions: 'contract.read; permisos de gestión contractual para crear y editar.',
    relatedRoutes: [
      {
        label: 'Vinculación',
        to: '/app/onboarding',
        description: 'Checklist de ingreso.',
      },
    ],
    contextualQuestions: [
      '¿Cómo registro un contrato?',
      '¿Dónde veo los contratos por vencer?',
    ],
    keywords: ['juridica', 'contratos', 'contrato', 'otrosi', 'vencimiento', 'contratar'],
  },
  {
    id: 'estabilidad-laboral',
    title: 'Estabilidad laboral reforzada',
    route: '/app/estabilidad-laboral',
    aliases: [
      'estabilidad laboral',
      'estabilidad laboral reforzada',
      'fuero de maternidad',
      'fuero sindical',
      'protección laboral',
      'proteccion laboral',
      'población protegida',
      'poblacion protegida',
    ],
    group: 'Talento humano',
    purpose:
      'Identifica y hace seguimiento a colaboradores con protección laboral reforzada (maternidad, discapacidad, salud, sindical, etc.) para evitar decisiones discriminatorias.',
    steps: [
      'Abre /app/estabilidad-laboral.',
      'Busca al colaborador por nombre o documento.',
      'Revisa o registra la condición de protección, fechas, soportes y acciones de seguimiento.',
      'Coordina con EMO y reubicaciones cuando existan recomendaciones laborales.',
    ],
    permissions: 'Permisos de talento humano; consulta con employee.read.',
    relatedRoutes: [
      {
        label: 'Reubicaciones',
        to: '/app/sst/salud/reubicaciones',
        description: 'Ajustes y recomendaciones laborales.',
      },
      {
        label: 'EMO',
        to: '/app/sst/salud/emo',
        description: 'Soportes médicos ocupacionales.',
      },
    ],
    contextualQuestions: [
      '¿Cómo registro una protección de estabilidad laboral?',
      '¿Qué relación tiene con la reubicación laboral?',
    ],
    keywords: ['estabilidad', 'fuero', 'maternidad', 'discapacidad', 'sindical', 'proteccion', 'reubicacion'],
  },
  {
    id: 'vencimientos',
    title: 'Documentos y vencimientos',
    route: '/app/vencimientos',
    aliases: [
      'vencimientos',
      'mis documentos',
      'documentos',
      'cronómetros',
      'cronometros',
      'nuevo documento',
      'subir documento',
      'control de vencimientos',
    ],
    group: 'Talento humano',
    purpose:
      'Gestiona documentos con fecha de vencimiento o cronómetro, tanto de la empresa como del propio colaborador (por ejemplo, certificados y soportes).',
    steps: [
      'Abre /app/vencimientos.',
      'Pulsa «Nuevo documento» y completa tipo, fecha de vencimiento, responsable y archivo.',
      'Usa los filtros de búsqueda, vencidos y «incluir vigentes» para revisar.',
      'Para subir un documento propio, pulsa «Subir mi documento» y adjunta el archivo.',
      'Actualiza el vencimiento o desbloquea el cronómetro cuando corresponda.',
    ],
    permissions: 'Depende del rol: el colaborador ve sus finanzas/documentos; la empresa gestiona todos.',
    relatedRoutes: [
      {
        label: 'Afiliaciones',
        to: '/app/afiliaciones',
        description: 'Certificados de seguridad social.',
      },
    ],
    contextualQuestions: [
      '¿Cómo agrego un documento con vencimiento?',
      '¿Cómo subo un documento propio?',
    ],
    keywords: ['vencimientos', 'documentos', 'documento', 'cronometro', 'subir', 'certificado'],
  },
  {
    id: 'mi-espacio',
    title: 'Mi espacio del colaborador',
    route: '/app/mi-perfil',
    aliases: [
      'mi perfil',
      'mi inducción',
      'mi induccion',
      'mi capacitación',
      'mi capacitacion',
      'portal del colaborador',
      'mi espacio',
      'como colaborador',
      'empleado',
    ],
    group: 'Colaborador',
    purpose:
      'Es el portal del trabajador: perfil, documentos, inducción, capacitación, política SST, comités y reporte de casos.',
    steps: [
      'Abre /app/mi-perfil para ver y actualizar tus datos personales.',
      'En /app/mi-induccion realiza los cursos de inducción o reinducción y descarga tu certificado.',
      'En /app/mi-capacitacion consulta tus capacitaciones y certificados.',
      'En /app/sst/direccion/politica lee y acepta la política del SG-SST.',
      'En /app/sst/personas/comites consulta comités y participa en elecciones.',
      'En /app/sst/casos/nuevo reporta situaciones; en /app/vencimientos y /app/novedades gestiona tus documentos y solicitudes.',
    ],
    relatedRoutes: [
      {
        label: 'Mi perfil',
        to: '/app/mi-perfil',
        description: 'Datos personales.',
      },
      {
        label: 'Política SST',
        to: '/app/sst/direccion/politica',
        description: 'Leer y aceptar.',
      },
      {
        label: 'Nueva novedad',
        to: '/app/novedades',
        description: 'Incapacidades, licencias y permisos.',
      },
      {
        label: 'Reportar caso',
        to: '/app/sst/casos/nuevo',
        description: 'Canal de reporte.',
      },
    ],
    contextualQuestions: [
      '¿Cómo acepto la política del SG-SST?',
      '¿Dónde veo mi inducción?',
      '¿Cómo reporto una incapacidad?',
    ],
    keywords: ['mi perfil', 'mi induccion', 'mi capacitacion', 'colaborador', 'portal', 'politica', 'caso'],
  },
  {
    id: 'sedes',
    title: 'Sedes y áreas',
    route: '/app/sedes',
    aliases: [
      'sedes',
      'sedes y áreas',
      'sedes y areas',
      'áreas',
      'areas',
      'crear sede',
      'crear área',
      'crear area',
      'sitios de trabajo',
    ],
    group: 'Administración',
    purpose:
      'Configura las sedes y áreas de trabajo de la empresa; son la base para turnos, inspecciones, EPP, riesgos y actividades por centro de trabajo.',
    steps: [
      'Abre /app/sedes (requiere permiso site.read y rol administrador para editar).',
      'Crea o edita la sede con nombre, dirección y datos de contacto.',
      'Crea las áreas dentro de cada sede.',
      'Verifica que los colaboradores y turnos tengan la sede y el área correctos.',
    ],
    permissions: 'site.read; administración de empresa para editar.',
    relatedRoutes: [
      {
        label: 'Turnos',
        to: '/app/turnos',
        description: 'El cuadro se organiza por área.',
      },
    ],
    contextualQuestions: [
      '¿Cómo creo una sede?',
      '¿Cómo creo un área?',
    ],
    keywords: ['sedes', 'areas', 'sede', 'area', 'sitio', 'ubicacion'],
  },
  {
    id: 'roles-usuarios',
    title: 'Roles, usuarios y permisos',
    route: '/app/roles',
    aliases: [
      'roles',
      'usuarios',
      'permisos',
      'crear usuario',
      'invitar usuario',
      'administrar usuarios',
      'configuración',
      'configuracion',
    ],
    group: 'Administración',
    purpose:
      'Administra el equipo de usuarios, los roles y sus permisos (sst.read, sst.manage, sst.medical.read, sst.audit, nm.shift.manage, nm.payroll.*, contract.read, etc.) y la configuración de la empresa.',
    steps: [
      'Abre /app/roles (requiere role.read) para revisar o crear roles y marcar sus permisos.',
      'Abre /app/usuarios (requiere membership.read) para invitar o gestionar usuarios y asignarles rol.',
      'Abre /app/configuracion (requiere settings.read) para datos de la empresa y preferencias.',
      'Verifica que cada persona tenga el mínimo permiso necesario; el detalle clínico requiere sst.medical.read.',
    ],
    permissions: 'role.read, membership.read, settings.read según el módulo.',
    contextualQuestions: [
      '¿Cómo doy permiso de SST a un usuario?',
      '¿Qué diferencia hay entre sst.read y sst.manage?',
    ],
    keywords: ['roles', 'usuarios', 'permisos', 'invitar', 'configuracion', 'sst.manage', 'sst.read', 'admin'],
  },
  {
    id: 'cumplimiento-anual',
    title: 'Cumplimiento anual',
    route: '/app/cumplimiento',
    matchPrefixes: [
      '/app/cumplimiento',
      '/app/cumplimiento/calendario',
      '/app/cumplimiento/obligaciones',
      '/app/cumplimiento/cierre',
    ],
    aliases: [
      'cumplimiento anual',
      'tablero de cumplimiento',
      'calendario de obligaciones',
      'obligaciones legales',
      'cierre anual',
      'motor de obligaciones',
      'vencidas',
      'proximos 15 dias',
    ],
    group: 'Cumplimiento',
    purpose:
      'Centraliza las obligaciones legales de la vigencia por área (SST, Talento Humano, Nómina, Jurídica, Convivencia, PESV y General), con tablero de vencidas, próximas a vencer y cumplidas, calendario por mes, año o lista, detalle con evidencias e historial y cierre anual en cuatro pasos.',
    steps: [
      'Abre /app/cumplimiento y elige la vigencia en el selector (por ejemplo 2027); 2026 se conserva para comparar.',
      'Revisa los indicadores de vencidas, próximos 15 días, cumplidas y autoevaluación, y el avance por área.',
      'En /app/cumplimiento/calendario usa las vistas Mes, Año y Lista; filtra por área, estado, responsable o fechas y exporta CSV o .ics. En móvil la vista mensual se muestra como lista.',
      'Abre una obligación para ver pasos, fundamento, evidencia esperada, cargar soportes, cambiar estado y comentar.',
      'Pulsa «Nueva tarea» (o el + de un día) para crear actividades manuales del SG-SST con fecha, responsable, pasos y evidencia.',
      'El calendario sincroniza automáticamente reuniones mensuales de COPASST y Convivencia, próximas elecciones, inspecciones mensuales, EMO periódicos, EMO post-incapacidad (30+ días), registros de gestión, simulacros, EPP especial y mantenimiento de equipos.',
      'Cuando no queden obligaciones abiertas, entra a /app/cumplimiento/cierre, completa los cuatro pasos y registra la radicación.',
    ],
    permissions: 'compliance.read para consultar; compliance.manage para actualizar, asignar y crear tareas manuales; compliance.close para cerrar y radicar.',
    relatedRoutes: [
      { label: 'Calendario de obligaciones', to: '/app/cumplimiento/calendario', description: 'Mes, año, lista, CSV, .ics y tareas manuales.' },
      { label: 'Cierre anual', to: '/app/cumplimiento/cierre', description: 'Checklist, autoevaluación, plan siguiente y radicación.' },
      { label: 'Comités y elecciones', to: '/app/sst/personas/comites', description: 'Reuniones, actas y elecciones de COPASST/Convivencia.' },
    ],
    contextualQuestions: [
      '¿Qué tareas sincroniza el calendario de cumplimiento?',
      '¿Cómo cierro la vigencia anual de cumplimiento?',
      '¿Cómo cargo una evidencia de una obligación?',
    ],
    keywords: ['cumplimiento anual', 'obligaciones', 'calendario', 'cierre anual', 'evidencia', 'vencidas', 'comparar vigencia', '2026', '2027', 'copasst', 'elecciones', 'examen periodico', 'post incapacidad', 'inspecciones', 'tarea manual'],
  },
  {
    id: 'pesv',
    title: 'PESV · Seguridad vial',
    route: '/app/pesv',
    aliases: ['pesv', 'plan estrategico de seguridad vial', 'seguridad vial', 'plan vial'],
    group: 'Cumplimiento',
    purpose:
      'Administra el Plan Estratégico de Seguridad Vial (PESV) en un módulo propio habilitado por el superadministrador para cada empresa: plan y actividades, conductores y licencias, vehículos, documentos (SOAT, tecnomecánica, seguros), mantenimientos, inspecciones, rutas y asignaciones, viajes, capacitaciones y siniestros viales. El servidor calcula vencimientos, estados y alertas; el plan alimenta los estándares 2.4.1, 2.7.1 y 6.1.1.',
    steps: [
      'El superadministrador de plataforma habilita el módulo PESV por empresa (la demo ya está habilitada); si no está habilitado, la ruta /app/pesv muestra «Módulo PESV no habilitado» y la API responde 403 module_disabled.',
      'Abre /app/pesv y elige la vigencia en la cabecera.',
      'Usa las pestañas Tablero, Plan PESV, Conductores, Vehículos, Documentos, Mantenimiento, Inspecciones, Rutas, Viajes, Capacitación y Siniestros para gestionar el módulo.',
      'En Plan PESV registra alcance, política, objetivos, presupuesto, actividades y evidencias; en Conductores controla licencias, categorías, restricciones y EMO.',
      'En Vehículos, Documentos, Mantenimiento e Inspecciones controla SOAT, tecnomecánica, seguros, servicios programados y novedades; en Rutas asigna conductores y vehículos; en Viajes, Capacitación y Siniestros registra la operación.',
      'Revisa el Tablero para ver avance del plan, alertas de vencimiento y próximos documentos; las actividades y vencimientos se sincronizan con el calendario de Cumplimiento anual.',
    ],
    permissions:
      'pesv.manage o sst.manage para crear y editar; sst.read para consultar; el módulo además requiere estar habilitado por el superadministrador para la empresa.',
    relatedRoutes: [
      { label: 'Tablero de cumplimiento', to: '/app/cumplimiento', description: 'Obligaciones anuales sincronizadas con el PESV.' },
      { label: 'Requisitos condicionales', to: '/app/sst/cumplimiento/condicionales', description: 'Industrias mayores, UPA y acreditación.' },
    ],
    standards: ['2.4.1', '2.7.1', '6.1.1'],
    contextualQuestions: [
      '¿Mi empresa está obligada a implementar el PESV?',
      '¿Qué norma regula el PESV?',
      '¿Por qué no aparece el módulo PESV en mi empresa?',
    ],
    keywords: ['pesv', 'seguridad vial', 'decreto 1252', 'resolucion 40595', 'plan estrategico de seguridad vial', 'licencias', 'vehiculos', 'soat', 'tecnomecanica', 'rutas', 'viajes', 'capacitacion vial', 'siniestros viales'],
  },
  {
    id: 'atel',
    title: 'AT / EL · Accidentes y enfermedades laborales',
    route: '/app/sst/eventos',
    aliases: ['atel', 'at / el', 'accidente de trabajo', 'enfermedad laboral', 'eventos sst', 'aviso grave', 'mortal'],
    group: 'SGSST',
    purpose:
      'Registra, reporta e investiga accidentes de trabajo, enfermedades laborales e incidentes; controla el reporte a la ARL y el aviso de eventos graves o mortales a la Dirección Territorial del Ministerio de Trabajo, con evidencia PDF.',
    steps: [
      'Abre /app/sst/eventos y revisa los contadores de eventos, reportados, investigados, graves/mortales y avisos pendientes.',
      'En «Novedades del colaborador y cuadro de turnos» consulta las incapacidades, licencias, permisos, SOAT y calamidades sincronizadas con turnos. Puedes registrar una novedad a nombre del trabajador o convertir una incapacidad ARL/SOAT en evento AT/EL.',
      'Pulsa «Reportar evento AT/EL», elige el trabajador afectado, la fecha, severidad, tipo de evento y días de incapacidad; los días generan la ausencia ARL en el cuadro de turnos.',
      'Registra el reporte a la ARL, la investigación, causas, acciones y participación del COPASST.',
      'Si el evento es grave, muy grave o mortal, registra la fecha y radicado del aviso al Ministerio de Trabajo.',
      'Adjunta la evidencia PDF y guarda; el registro alimenta los estándares 3.2.1 a 3.2.3 y el cuadro de turnos.',
    ],
    permissions: 'sst.manage para crear o editar; sst.read para consultar.',
    relatedRoutes: [
      { label: 'Planes, programas y mejora', to: '/app/sst/mejora?standard=3.2.1', description: 'Registro general de gestión SST.' },
      { label: 'Mapa PHVA', to: '/app/sst/cumplimiento/mapa', description: 'Estándares 3.2.1 a 3.2.3.' },
    ],
    standards: ['3.2.1', '3.2.2', '3.2.3'],
    contextualQuestions: ['¿Cómo registro un accidente de trabajo?', '¿Qué hago con un evento grave o mortal?'],
    keywords: ['atel', 'accidente', 'enfermedad laboral', 'arl', 'investigacion', 'aviso', 'mortal', 'grave', '3.2.1'],
  },
  {
    id: 'convivencia',
    title: 'Convivencia laboral y canal confidencial',
    route: '/app/convivencia',
    aliases: ['convivencia', 'comite de convivencia laboral', 'ccl', 'acoso sexual', 'canal confidencial', 'casos confidenciales'],
    group: 'Convivencia',
    purpose:
      'Gestiona el Comité de Convivencia Laboral (reuniones ordinarias mensuales y extraordinarias, actas, integrantes y casos confidenciales) y un canal reservado e independiente para reportar acoso sexual; los casos nunca exponen nombres en notificaciones, buscador ni tablero.',
    steps: [
      'Abre /app/convivencia y elige la vigencia.',
      'Si tienes acceso autorizado, registra reuniones ordinarias o extraordinarias y genera o carga sus actas firmadas.',
      'Registra casos confidenciales con descripción sin nombres; el sistema asigna un código CCL-AAAA-NNN y solo los ve el comité autorizado.',
      'Cualquier colaborador puede usar «Radicar reporte confidencial» de acoso sexual: es un canal separado del comité y notifica solo a dirección/TH con compliance.close.',
    ],
    permissions:
      'Reuniones/actas: sst.manage. Casos confidenciales: convivencia.case.read más membresía activa del comité o liderazgo SST/TH. Reportes de acoso: compliance.close para consultarlos y gestionarlos.',
    relatedRoutes: [
      { label: 'Comités y elecciones', to: '/app/sst/personas/comites', description: 'Conformación del comité.' },
      { label: 'Mi perfil', to: '/app/mi-perfil', description: 'Mis pendientes y canal confidencial.' },
    ],
    contextualQuestions: [
      '¿Cómo funciona el canal confidencial de acoso sexual?',
      '¿Quién puede ver los casos del Comité de Convivencia Laboral?',
    ],
    keywords: ['convivencia', 'comite de convivencia laboral', 'ccl', 'acoso sexual', 'canal confidencial', 'caso', 'reunion', 'acta', 'resolucion 3461'],
  },
  {
    id: 'plataforma-plantillas',
    title: 'Plantillas de cumplimiento anual (plataforma)',
    route: '/plataforma',
    aliases: ['plantillas de cumplimiento', 'catalogo normativo', 'plantillas plataforma', 'superadmin cumplimiento'],
    group: 'Plataforma',
    purpose:
      'Permite al superadministrador administrar las plantillas curadas del catálogo normativo que alimentan el tablero de cumplimiento anual; los 60 estándares mínimos se generan automáticamente desde el catálogo oficial.',
    steps: [
      'Inicia sesión como superadministrador y abre /plataforma.',
      'Desplázate al panel «Plantillas de cumplimiento anual».',
      'Crea o edita plantillas con código, área, norma, recurrencia, mes/día de vencimiento, pasos y evidencia esperada.',
      'Activa o desactiva plantillas; los cambios aplican a nuevas materializaciones sin alterar obligaciones ya generadas.',
    ],
    permissions: 'Solo superadministrador de plataforma (platform_admin).',
    contextualQuestions: ['¿Cómo edito las plantillas del catálogo normativo?'],
    keywords: ['plantillas', 'catalogo normativo', 'plataforma', 'superadmin', 'superadministrador', 'cumplimiento anual'],
  },
];

export const APP_FAQS: AppFaqGuide[] = [
  {
    id: 'faq-disenar-sg-sst',
    question: '¿Cómo diseño el SG-SST del año?',
    answer:
      'El diseño del SG-SST del año se hace en «Diseño SG-SST» dentro del ciclo anual. Allí defines el alcance, la política, los objetivos, el plan de trabajo, la capacitación, los responsables RACI y los paquetes sectoriales, y lo publicas para dejarlo activo.',
    steps: [
      'Abre /app/sst?seccion=diseno y elige el año del ciclo.',
      'Paso 1 «Contexto y alcance»: alcance, trabajadores, riesgo, sedes, procesos y paquetes sectoriales.',
      'Paso 2 «Dirección y RACI»: política, presupuesto, objetivos medibles, matriz de responsabilidades y botón «Responsabilidades por perfil (Cap. 6)» para consultar qué le corresponde a cada actor.',
      'Paso 3 «Plan de trabajo»: actividades con estándares conectados, responsables, recursos y meses.',
      'Paso 4 «Plan de capacitación»: temas, población y meses.',
      'Paso 5 «Revisar y publicar»: pulsa Guardar borrador o Publicar ciclo. Si faltan secciones obligatorias, el sistema indica cuáles.',
    ],
    route: '/app/sst?seccion=diseno',
    routeLabel: 'Diseñar SG-SST',
    standards: ['2.1.1', '2.2.1', '2.4.1', '1.2.1'],
    keywords: ['disenar', 'diseño', 'diseno', 'sg-sst', 'ciclo', 'politica', 'objetivos', 'plan de trabajo', 'capacitacion', 'raci', 'publicar'],
  },
  {
    id: 'faq-puntaje-verificado',
    question: '¿Por qué el puntaje verificado es menor que el declarado?',
    answer:
      'El puntaje declarado sale de la autoevaluación 0312 configurada. El puntaje verificado, que es el oficial, solo reconoce un estándar como cumple si además tiene evidencia vigente (o por vencer en los próximos 30 días) o un registro automático conforme de la operación. Las evidencias vencidas no suman; «no aplica» conserva su peso.',
    steps: [
      'Abre /app/sst y mira las tarjetas «Puntaje verificado con evidencia» y «Puntaje declarado».',
      'Revisa «Estándares por verificar»: los declarados sin evidencia vigente aparecen primero.',
      'Abre el estándar en la pestaña «Conexiones» para ver su evidencia, vigencia y registros automáticos.',
      'Carga una evidencia vigente con fecha de vencimiento en «Registro y evidencias» o completa el registro del módulo conectado.',
    ],
    route: '/app/sst',
    routeLabel: 'Ver ciclo anual',
    keywords: ['puntaje', 'verificado', 'declarado', 'evidencia', 'vigente', 'vencida', 'por vencer', 'autoevaluacion', '0312', 'brecha'],
  },
  {
    id: 'faq-cierre-ciclo',
    question: '¿Cómo cierro el ciclo anual del SG-SST?',
    answer:
      'El cierre del ciclo anual se hace desde «Cierre y continuidad» cuando el diseño ya fue publicado. Al cerrar se guarda una foto de resultados, evidencias y brechas, el ciclo queda bloqueado y se crea el ciclo del año siguiente en borrador con las brechas abiertas como plan inicial.',
    steps: [
      'Abre /app/sst?seccion=ciclo y elige el año.',
      'Verifica que el diseño esté publicado: un ciclo en borrador no se puede cerrar.',
      'Revisa las brechas abiertas que se trasladarán al año siguiente.',
      'Pulsa «Cerrar ciclo … y preparar …» y confirma. El ciclo anterior queda como histórico y el nuevo año se abre en borrador.',
    ],
    route: '/app/sst?seccion=ciclo',
    routeLabel: 'Ciclo anual',
    keywords: ['cerrar', 'cierre', 'ciclo', 'ano', 'año', 'siguiente', 'continuidad', 'brechas', 'historico'],
  },
  {
    id: 'faq-registrar-capacitacion',
    question: '¿Cómo registro una capacitación?',
    answer:
      'Las capacitaciones se registran en Planes, programas y mejora como un registro de tipo «Capacitaciones». Si es una actividad del Plan Anual, también puedes crearla desde el cronograma del 2.4.1.',
    steps: [
      'Abre /app/sst/mejora?new=1&type=capacitacion (o entra a Planes y mejora y pulsa «Nuevo registro»).',
      'Selecciona el tipo «Capacitaciones» y los estándares relacionados (por ejemplo 1.2.1, 1.2.2 o 1.2.3).',
      'Escribe título, descripción, sede, responsable, fechas, estado y avance.',
      'Adjunta la lista de asistencia, material, evaluación o certificados.',
      'Pulsa «Guardar registro».',
    ],
    route: '/app/sst/mejora?new=1&type=capacitacion',
    routeLabel: 'Registrar capacitación',
    standards: ['1.2.1', '1.2.2', '1.2.3'],
    keywords: ['capacitacion', 'capacitacion', 'registrar', 'crear', 'curso', 'formacion', 'entrenamiento'],
  },
  {
    id: 'faq-registrar-atel',
    question: '¿Cómo registro un accidente de trabajo o una enfermedad laboral?',
    answer:
      'Los eventos AT, EL e incidentes se registran como tipo «AT / EL» en Planes y mejora. El sistema usa esos eventos para los indicadores 3.3 y para las alertas de investigación.',
    steps: [
      'Abre /app/sst/mejora?new=1&type=atel o pulsa «Nuevo registro» y elige «AT / EL».',
      'Selecciona el evento: AT (accidente de trabajo), EL (enfermedad laboral) o Incidente.',
      'Completa título, estándares (3.2.1, 3.2.2, 3.2.3 se asignan automáticamente), sede, trabajador y fechas.',
      'Registra el número de reporte ARL, severidad, días de incapacidad, días cargados, diagnóstico, causas y acciones.',
      'Adjunta el soporte (FURAT/FUREL, investigación) y guarda.',
      'Reporta oportunamente a la ARL y a la EPS según corresponda; para AT grave o mortal aplica el reporte inmediato.',
    ],
    route: '/app/sst/mejora?new=1&type=atel',
    routeLabel: 'Registrar AT / EL',
    standards: ['3.2.1', '3.2.2', '3.2.3'],
    keywords: ['accidente', 'at', 'enfermedad laboral', 'el', 'incidente', 'atel', 'reportar', 'registrar', 'arl', 'furat', 'furel'],
  },
  {
    id: 'faq-accion-mejora',
    question: '¿Cómo creo una acción de mejora?',
    answer:
      'Las acciones preventivas, correctivas y de mejora se crean en el plan de mejoramiento del estándar 7.1.4 o como registro de tipo «Plan de mejoramiento» en Planes y mejora.',
    steps: [
      'Abre /app/sst/cumplimiento/estandares/7.1.4?tab=registro.',
      'Pulsa «+ Nueva acción» (o usa la generación automática de acciones desde brechas de autoevaluación cuando esté disponible).',
      'Completa acción, origen, responsable, fechas de inicio y compromiso, estado, recursos y estándares relacionados.',
      'Adjunta evidencia y guarda.',
      'Haz seguimiento, verifica la eficacia y cierra la acción.',
    ],
    route: '/app/sst/cumplimiento/estandares/7.1.4?tab=registro',
    routeLabel: 'Plan de mejoramiento 7.1.4',
    standards: ['7.1.1', '7.1.2', '7.1.3', '7.1.4'],
    keywords: ['accion', 'mejora', 'correctiva', 'preventiva', 'plan', '7.1.4', 'crear', 'nueva'],
  },
  {
    id: 'faq-poblacion-adicional',
    question: '¿Cómo registro la población adicional para los indicadores?',
    answer:
      'La población adicional (independientes, cooperados, estudiantes, trabajadores en misión y contratistas) se registra con conteos en Mediciones y se suma a los denominadores del artículo 30.',
    steps: [
      'Abre /app/sst/cumplimiento/mediciones?year=2026 (ajusta el año).',
      'Busca «Población adicional para indicadores».',
      'Escribe el número de personas en cada una de las cinco categorías.',
      'Pulsa «Guardar población». No se crean usuarios ni colaboradores.',
    ],
    route: '/app/sst/cumplimiento/mediciones',
    routeLabel: 'Mediciones · Población adicional',
    standards: ['6.1.1'],
    keywords: ['poblacion adicional', 'independientes', 'cooperados', 'estudiantes', 'mision', 'contratistas', 'denominador'],
  },
  {
    id: 'faq-formato-oficial',
    question: '¿Cómo exporto o imprimo el formato oficial 0312?',
    answer:
      'El formato oficial se abre desde el Mapa PHVA, en «Autoevaluación 0312 y reportes», y permite imprimir o guardar en PDF con el resultado y el plan de mejoramiento del artículo 28.',
    steps: [
      'Abre /app/sst/cumplimiento/mapa y elige el año.',
      'Despliega «Autoevaluación 0312 y reportes».',
      'Pulsa «Formato oficial 0312».',
      'En la vista previa pulsa «Imprimir / guardar PDF».',
      'Para la tabla en Excel/CSV usa «Exportar CSV».',
    ],
    route: '/app/sst/cumplimiento/mapa',
    routeLabel: 'Mapa PHVA · Formato oficial',
    standards: ['6.1.1'],
    keywords: ['formato oficial', '0312', 'imprimir', 'pdf', 'exportar', 'csv', 'autoevaluacion'],
  },
  {
    id: 'faq-resultado-autoevaluacion',
    question: '¿Cómo se interpreta el resultado de la autoevaluación?',
    answer:
      'La calificación se calcula con los pesos del artículo 27 de la Resolución 0312. «Cumple» y «No aplica» reciben el valor máximo; «Parcial» y «No cumple» reciben cero. El artículo 28 define el nivel de riesgo y el plazo para reportar avances a la ARL.',
    steps: [
      'Menos de 60 %: crítico. Plan de mejoramiento inmediato y reporte de avances a la ARL en máximo 3 meses.',
      'Entre 60 % y 85 %: moderadamente aceptable. Plan de mejoramiento y reporte de avances en máximo 6 meses.',
      'Más de 85 %: aceptable. Mantener evidencias e incluir mejoras en el Plan Anual.',
    ],
    standards: ['6.1.1'],
    keywords: ['resultado', 'calificacion', 'critico', 'moderadamente aceptable', 'aceptable', 'articulo 28', 'porcentaje'],
  },
  {
    id: 'faq-indicador-sin-datos',
    question: '¿Por qué un indicador aparece sin datos o «Por consolidar»?',
    answer:
      'Los indicadores se calculan en vivo con sus fuentes. Si no existen datos suficientes, la app muestra «Por consolidar» o «Sin datos» en lugar de inventar un resultado.',
    steps: [
      'Revisa que la autoevaluación tenga el número de trabajadores del año.',
      'Registra los eventos AT/EL con sus días de incapacidad o cargados en Planes y mejora.',
      'Registra y aprueba incapacidades en Novedades; completa el cuadro de turnos con días programados.',
      'Completa la población adicional en Mediciones si aplica.',
      'Selecciona «Todo el año» si el indicador es anual y estás filtrando un mes.',
    ],
    route: '/app/sst/cumplimiento/mediciones',
    routeLabel: 'Abrir Mediciones',
    standards: ['3.3.1', '3.3.2', '3.3.3', '3.3.4', '3.3.5', '3.3.6', '6.1.1'],
    keywords: ['sin datos', 'por consolidar', 'no aparece', 'resultado', 'indicador', 'calcular'],
  },
  {
    id: 'faq-evidencia-estandar',
    question: '¿Cómo adjunto evidencia a un estándar?',
    answer:
      'La evidencia se adjunta dentro del estándar, en la pestaña «Registro y evidencias». Cada componente indica los campos y soportes que necesita.',
    steps: [
      'Abre el estándar desde el Mapa PHVA.',
      'Entra a «Registro y evidencias».',
      'Completa los campos del componente y adjunta el archivo en la sección de evidencia.',
      'Pulsa Guardar (o Ctrl + S) y verifica el estado y el historial.',
    ],
    standards: ['6.1.1'],
    keywords: ['evidencia', 'adjuntar', 'subir', 'archivo', 'pdf', 'estandar', 'soporte'],
  },
  {
    id: 'faq-plataforma-epp',
    question: '¿Cómo funciona la plataforma de entrega de EPP?',
    answer:
      'La entrega de EPP es un flujo de tres pasos diseñado para usarse en computador o teléfono: identificar al trabajador, seleccionar los EPP y confirmar la entrega con firma o código.',
    steps: [
      'Abre /app/sst/operacion/entrega-epp.',
      'Busca al trabajador y revisa su contexto de EMO, restricciones y matriz de EPP.',
      'Marca los elementos entregados, el motivo y la capacitación.',
      'Confirma los datos, recibe la firma o el código y registra la entrega.',
      'Descarga o imprime el comprobante; el stock se descuenta automáticamente.',
    ],
    route: '/app/sst/operacion/entrega-epp',
    routeLabel: 'Entrega de EPP',
    standards: ['4.2.6'],
    keywords: ['entrega', 'epp', 'plataforma', 'firma', 'comprobante', 'stock', 'tres pasos'],
  },
  {
    id: 'faq-casos',
    question: '¿Cómo reporto un caso o una condición peligrosa?',
    answer:
      'Usa la mesa de ayuda por áreas: crea un caso con título, categoría, prioridad, ubicación, descripción y una foto o PDF. El área asignada lo revisa y puede remitirlo a otra área.',
    steps: [
      'Abre /app/sst/casos/nuevo o pulsa «Nuevo caso» en /app/sst/comunicacion.',
      'Completa título, área inicial, categoría, prioridad, activo o ubicación y descripción.',
      'Adjunta una foto o PDF (máximo 10 MB) si ayuda a entender la situación.',
      'Pulsa «Crear caso» y haz seguimiento en la página del caso.',
    ],
    route: '/app/sst/casos/nuevo',
    routeLabel: 'Nuevo caso',
    keywords: ['caso', 'reportar', 'condicion peligrosa', 'mesa de ayuda', 'comunicacion', 'foto', 'pdf'],
  },
  {
    id: 'faq-emo',
    question: '¿Cómo registro un EMO?',
    answer:
      'El EMO se registra en el módulo de exámenes médicos ocupacionales con el colaborador, tipo de examen, fechas, IPS, concepto y PDF. La custodia de la historia clínica se gestiona en la pestaña «Custodia».',
    steps: [
      'Abre /app/sst/salud/emo y pulsa «Nuevo EMO».',
      'Busca al colaborador (o candidato), elige el tipo de examen y completa fechas, IPS y estado.',
      'Registra concepto, resumen, PDF del examen y PDF de recomendaciones.',
      'Guarda y verifica el examen en la lista; registra recomendaciones o restricciones en su pestaña.',
      'En «Custodia» registra el documento de historia clínica ocupacional y su ubicación.',
    ],
    route: '/app/sst/salud/emo',
    routeLabel: 'Abrir EMO',
    standards: ['3.1.4', '3.1.5', '3.1.6'],
    keywords: ['emo', 'examen', 'medico', 'ocupacional', 'registrar', 'nuevo', 'custodia', 'concepto'],
  },
  {
    id: 'faq-politica',
    question: '¿Cómo acepto la política del SG-SST?',
    answer:
      'Entra a la política publicada y pulsa el botón de aceptación. Tu acuse queda registrado con usuario y fecha; si la empresa publica una nueva versión, verás el aviso durante los primeros siete días.',
    steps: [
      'Abre /app/sst/direccion/politica.',
      'Lee la política y sus objetivos.',
      'Pulsa «He leído y acepto la política».',
    ],
    route: '/app/sst/direccion/politica',
    routeLabel: 'Política del SG-SST',
    standards: ['2.1.1'],
    keywords: ['politica', 'aceptar', 'acuse', 'leer', 'divulgacion'],
  },
  {
    id: 'faq-comites',
    question: '¿Cómo participo en los comités?',
    answer:
      'Los comités se consultan y gestionan en /app/sst/personas/comites. Durante la postulación puedes postularte si cumples los requisitos y durante la votación puedes registrar tu voto en la pestaña del comité.',
    steps: [
      'Abre /app/sst/personas/comites.',
      'Elige COPASST o Convivencia Laboral.',
      'En período de postulación consulta los candidatos o postulate según tu rol.',
      'En período de votación selecciona tus candidatos y pulsa «Registrar voto».',
      'Consulta los integrantes conformados y el acta.',
    ],
    route: '/app/sst/personas/comites',
    routeLabel: 'Comités y elecciones',
    standards: ['1.1.6', '1.1.7', '1.1.8'],
    keywords: ['comites', 'copasst', 'convivencia', 'votar', 'voto', 'postular', 'elecciones'],
  },
  {
    id: 'faq-exportar-reporte',
    question: '¿Dónde descargo reportes o CSV?',
    answer:
      'Los reportes se descargan desde cada módulo: Mapa PHVA (CSV y formato oficial), Mediciones (CSV de estructura y exportaciones), EMO (lista y recomendaciones CSV), EPP (comprobantes HTML/PDF) y Ciclo anual según la vista.',
    steps: [
      'Identifica el módulo del dato que necesitas.',
      'Abre el módulo y busca el botón «Exportar» o «Descargar».',
      'Si no aparece, tu rol no tiene permiso de exportación o la vista no ofrece descarga.',
    ],
    keywords: ['exportar', 'descargar', 'csv', 'pdf', 'reporte', 'formato'],
  },
  {
    id: 'faq-periodo-mensual',
    question: '¿Cómo funciona el periodo mensual en Mediciones?',
    answer:
      'El selector «Periodo mensual» aplica a los indicadores con periodicidad mensual (3.3.1, 3.3.2, 3.3.6 y las filas mensuales de proceso). Los indicadores anuales (3.3.3, 3.3.4, 3.3.5) conservan el acumulado del año. Si un indicador no tiene apertura mensual, selecciona «Todo el año».',
    route: '/app/sst/cumplimiento/mediciones',
    routeLabel: 'Mediciones',
    standards: ['3.3.1', '3.3.2', '3.3.3', '3.3.4', '3.3.5', '3.3.6'],
    keywords: ['periodo mensual', 'mes', 'todo el año', 'anual', 'mediciones', 'indicador'],
  },
  {
    id: 'faq-sst-para-colaboradores',
    question: '¿Qué puede hacer un colaborador en el módulo SST?',
    answer:
      'El colaborador puede leer y aceptar la política, consultar comités y votar, reportar casos, revisar su propia información médica cuando tenga acceso, hacer su inducción y capacitación, y presentar novedades.',
    steps: [
      'Revisa «Mi espacio» en el menú lateral.',
      'Abre la política del SG-SST y acepta.',
      'Realiza tu inducción en /app/mi-induccion.',
      'Reporta situaciones en /app/sst/casos/nuevo y novedades en /app/novedades.',
    ],
    route: '/app/mi-perfil',
    routeLabel: 'Mi espacio',
    keywords: ['colaborador', 'empleado', 'mi espacio', 'politica', 'induccion', 'casos', 'novedades'],
  },
  {
    id: 'faq-permisos',
    question: '¿Qué permisos existen para SST?',
    answer:
      'Los permisos separan lectura, gestión, acceso clínico y auditoría: sst.read permite consultar; sst.manage permite crear y editar registros, población y configuración; sst.medical.read habilita el detalle clínico del EMO; sst.audit permite evaluar como auditor del Ministerio.',
    steps: [
      'Abre /app/roles si tienes permiso role.read.',
      'Selecciona el rol o créalo y marca los permisos que correspondan.',
      'Asigna el rol en /app/usuarios.',
    ],
    route: '/app/roles',
    routeLabel: 'Roles y permisos',
    keywords: ['permisos', 'roles', 'sst.manage', 'sst.read', 'sst.medical.read', 'sst.audit'],
  },
  {
    id: 'faq-diferencia-comites',
    question: '¿Cuál es la diferencia entre el COPASST y el Comité de Convivencia Laboral?',
    answer:
      'El COPASST es el comité paritario de Seguridad y Salud en el Trabajo: propone, promueve y vigila el SG-SST (Resolución 2013 de 1986 y estándares 1.1.6 y 1.1.7). El Comité de Convivencia Laboral previene y atiende el acoso laboral y los conflictos de convivencia (Ley 1010 de 2006 y Resolución 3461 de 2025, estándar 1.1.8). Ninguno de los dos es competente para tramitar acoso sexual: esa ruta la lidera la alta dirección o Talento Humano (Ley 2365 de 2024).',
    steps: [
      'Abre /app/sst/personas/comites.',
      'Elige la pestaña COPASST o Convivencia Laboral según el caso.',
      'Revisa los integrantes, el reglamento, las actas y las elecciones de cada comité.',
      'Para acoso sexual usa el protocolo confidencial de Talento Humano o alta dirección, no el CCL.',
    ],
    route: '/app/sst/personas/comites',
    routeLabel: 'Abrir Comités y elecciones',
    standards: ['1.1.6', '1.1.7', '1.1.8'],
    keywords: [
      'diferencia',
      'copasst',
      'comite',
      'convivencia',
      'ccl',
      'acoso laboral',
      'acoso sexual',
      'funciones',
    ],
  },
  {
    id: 'faq-reportar-incapacidad',
    question: '¿Cómo reporto una incapacidad o una licencia?',
    answer:
      'Las incapacidades, licencias, permisos, casos SOAT y calamidad se reportan en Novedades con el documento de soporte. Tu coordinador las revisa y, al aprobarlas, afectan turnos, nómina e indicadores.',
    steps: [
      'Abre /app/novedades y pulsa «Nueva novedad».',
      'Elige el tipo de novedad, escribe el título, las fechas y una descripción.',
      'Adjunta el documento de soporte (incapacidad de EPS/ARL, licencia o certificado). Es obligatorio.',
      'Envía la solicitud y consulta la respuesta en «Mis novedades».',
      'El coordinador la revisa en «Por revisar» y aprueba o rechaza con observaciones.',
    ],
    route: '/app/novedades',
    routeLabel: 'Reportar una novedad',
    extraLinks: [
      { label: 'Mis novedades', to: '/app/novedades', description: 'Estado de tus solicitudes.' },
      { label: 'Cuadro de turnos', to: '/app/turnos', description: 'Las ausencias aprobadas bloquean turnos.' },
    ],
    keywords: ['reportar', 'incapacidad', 'licencia', 'permiso', 'novedad', 'soporte', 'eps', 'arl', 'soat', 'calamidad'],
  },
  {
    id: 'faq-pesv-obligacion',
    question: '¿Mi empresa está obligada a implementar el PESV?',
    answer:
      'La obligación de implementar el Plan Estratégico de Seguridad Vial (PESV) depende de los criterios de la Ley 1503 de 2011, el Decreto 1252 de 2021 y la Resolución 40595 de 2022 (actividad, vehículos, motocicletas, conductores o contratistas). Verifica el caso con tu ARL; si aplica, el PESV se registra y gestiona en su módulo propio cuando el superadministrador lo habilita para la empresa y debe articularse con el SG-SST.',
    steps: [
      'Solicita al superadministrador de plataforma habilitar el módulo PESV para tu empresa; la empresa demo ya lo tiene habilitado.',
      'Abre /app/pesv y elige el año; si el módulo no está habilitado, la ruta muestra «Módulo PESV no habilitado».',
      'En Plan PESV registra alcance, política, objetivos, responsable, presupuesto y actividades; adjunta el PESV aprobado y su acta.',
      'En las demás pestañas (Conductores, Vehículos, Documentos, Mantenimiento, Inspecciones, Rutas, Viajes, Capacitación y Siniestros) registra la operación; el servidor calcula vencimientos y alertas.',
      'Articula el PESV con el Plan Anual de Trabajo 2.4.1 y revisa la metodología vigente (Resolución 40595 de 2022); no uses el marco derogado del Decreto 2851 de 2013 ni la Resolución 1565 de 2014.',
    ],
    route: '/app/pesv',
    routeLabel: 'Abrir módulo PESV',
    extraLinks: [
      { label: 'Plan Anual 2.4.1', to: '/app/sst/cumplimiento/estandares/2.4.1?tab=registro', description: 'Articula el PESV con el SG-SST.' },
      { label: 'Matriz legal 2.7.1', to: '/app/sst/cumplimiento/estandares/2.7.1?tab=registro', description: 'Decreto 1252 de 2021 y Resolución 40595 de 2022.' },
    ],
    standards: ['2.4.1', '2.7.1'],
    keywords: ['pesv', 'obligada', 'obligado', 'obligación', 'obligacion', 'implementar', 'seguridad vial', 'plan estratégico de seguridad vial', 'plan estrategico de seguridad vial', 'mi empresa', 'aplica'],
    note: 'La norma vigente es el Decreto 1252 de 2021 y la Resolución 40595 de 2022; las referencias al Decreto 2851 de 2013 y a la Resolución 1565 de 2014 están desactualizadas.',
  },
  {
    id: 'faq-pesv-habilitacion',
    question: '¿Por qué no aparece el módulo PESV en mi empresa?',
    answer:
      'El módulo PESV no está habilitado para todas las empresas. Solo el superadministrador de la plataforma lo activa por empresa, al crear la empresa o después desde Plataforma → Empresas → Activar PESV; la empresa demo demo-integral está habilitada para visualizarlo. Si no está habilitado, el enlace no aparece en la navegación, la ruta /app/pesv muestra «Módulo PESV no habilitado» y la API responde 403 module_disabled.',
    steps: [
      'Confirma con el superadministrador de plataforma si el módulo PESV está habilitado para tu empresa.',
      'El superadministrador lo activa en Plataforma → Empresas con el botón «Activar PESV» o al crear la empresa con la casilla «Habilitar módulo PESV».',
      'Cuando se habilita, recarga la sesión: el módulo aparece en la navegación de la empresa y en /app/pesv.',
    ],
    keywords: ['pesv', 'habilitado', 'habilitar', 'no aparece', 'deshabilitado', 'module_disabled', 'superadministrador', 'plataforma', 'empresa'],
  },
  {
    id: 'faq-cambio-ano',
    question: '¿Cómo cambio el año de la autoevaluación o de los indicadores?',
    answer:
      'Cada pantalla tiene su selector de año en la cabecera y conserva el año en la URL con ?year=. Cambiar el selector no borra datos: solo consulta otro período.',
    steps: [
      'En Mapa PHVA, Ciclo anual o Mediciones usa el selector de año.',
      'En Mediciones también puedes elegir el periodo mensual.',
      'Comparte o guarda la URL con ?year=AAAA para volver al mismo período.',
    ],
    keywords: ['año', 'cambiar año', 'periodo', 'year', 'consulta'],
  },
  {
    id: 'faq-cumplimiento-anual',
    question: '¿Cómo funciona el cumplimiento anual y cómo cierro la vigencia?',
    answer:
      'El tablero de Cumplimiento anual reúne las obligaciones legales por área y calcula en el servidor vencidas, próximas a vencer (15 días), cumplidas y autoevaluación. El cierre anual solo se habilita cuando todas las obligaciones están cumplidas o justificadas como «No aplica».',
    steps: [
      'Abre /app/cumplimiento y elige la vigencia; 2026 se conserva para comparar.',
      'Revisa el calendario y actualiza cada obligación con evidencia y responsable.',
      'En /app/cumplimiento/cierre completa: revisar obligaciones, confirmar autoevaluación e indicadores, confirmar plan siguiente y cerrar/radicar.',
      'Descarga el paquete de cierre en HTML para conservar el soporte.',
    ],
    route: '/app/cumplimiento',
    routeLabel: 'Abrir Cumplimiento anual',
    extraLinks: [
      { label: 'Calendario', to: '/app/cumplimiento/calendario', description: 'Mes, año, lista, CSV e .ics.' },
      { label: 'Cierre anual', to: '/app/cumplimiento/cierre', description: 'Cierre en cuatro pasos y radicación.' },
    ],
    keywords: ['cumplimiento anual', 'cierre anual', 'obligaciones', 'tablero', 'calendario', 'radicar', 'paquete de cierre'],
  },
  {
    id: 'faq-canal-acoso',
    question: '¿Cómo se reporta un caso de acoso sexual o de convivencia?',
    answer:
      'El acoso sexual se reporta por el canal confidencial independiente (/app/convivencia), que no notifica al Comité de Convivencia Laboral y dirige el reporte a dirección o Talento Humano con permiso compliance.close. Los demás conflictos y casos de convivencia los registra el comité con un código confidencial.',
    steps: [
      'Abre /app/convivencia o el enlace «Canal confidencial de convivencia» en Mi perfil.',
      'Pulsa «Radicar reporte confidencial» y describe los hechos; no incluyas nombres de terceros si no es necesario.',
      'Opcionalmente deja una preferencia de contacto o reporta sin datos de contacto; recibirás un código CAS-AAAA-NNN.',
      'Si eres integrante autorizado del comité, registra casos de convivencia con código CCL-AAAA-NNN y sigue su estado.',
    ],
    route: '/app/convivencia',
    routeLabel: 'Abrir canal confidencial',
    keywords: ['acoso sexual', 'canal confidencial', 'convivencia', 'comite de convivencia', 'reporte', 'caso confidencial', 'confidencialidad'],
  },
  {
    id: 'faq-permisos-cumplimiento',
    question: '¿Qué permisos necesita Cumplimiento anual, PESV y Convivencia laboral?',
    answer:
      'Cumplimiento anual usa compliance.read para consultar, compliance.manage para actualizar obligaciones y compliance.close para cerrar/radicar y gestionar reportes reservados. PESV usa pesv.manage o sst.manage y además requiere que el superadministrador haya habilitado el módulo para la empresa. Los casos confidenciales de convivencia usan convivencia.case.read.',
    steps: [
      'Recomendado para company_admin: todos los permisos nuevos (compliance.read, compliance.manage, compliance.close, pesv.manage, convivencia.case.read).',
      'Recomendado para sst_manager: compliance.read, compliance.manage, compliance.close, pesv.manage y convivencia.case.read.',
      'Recomendado para hr_manager, th_manager, nm_manager y jr_manager: compliance.read y compliance.manage.',
      'Recomendado para supervisor, auditor y coordinadores nacionales: compliance.read.',
      'Los integrantes del Comité de Convivencia Laboral acceden a casos solo si tienen convivencia.case.read y membresía activa del comité; los empleados siempre tienen el canal confidencial de acoso sexual y «Mis pendientes» en Mi perfil.',
    ],
    route: '/app/roles',
    routeLabel: 'Revisar roles y permisos',
    keywords: ['permisos', 'compliance.read', 'compliance.manage', 'compliance.close', 'pesv.manage', 'convivencia.case.read', 'roles', 'quién puede ver'],
  },
  {
    id: 'faq-sync-calendario-sgsst',
    question: '¿Qué tareas sincroniza el calendario de cumplimiento y cómo creo una tarea propia?',
    answer:
      'El calendario sincroniza automáticamente las reuniones mensuales de COPASST y del Comité de Convivencia Laboral (se marcan cumplidas cuando existe reunión realizada), las próximas elecciones o conformación de comités, las inspecciones planeadas del mes, los exámenes médicos ocupacionales con próxima fecha, el EMO post-incapacidad cuando el colaborador acumula 30 o más días de incapacidad aprobada en el año, los registros de gestión SST pendientes, los simulacros programados, las inspecciones de EPP especial y los mantenimientos o inspecciones de equipos con próxima fecha. También puedes crear tareas manuales desde el calendario.',
    steps: [
      'Abre /app/cumplimiento/calendario y elige la vigencia.',
      'Usa «Nueva tarea» o el botón + de un día para crear una actividad manual con título, área, fecha, responsable, pasos y evidencia esperada.',
      'Revisa las tareas sincronizadas: COPASST/Convivencia, elecciones, EMO periódico y post-incapacidad, inspecciones, simulacros, EPP especial y equipos.',
      'Cuando completes una tarea desde su módulo de origen (por ejemplo una reunión del comité, un simulacro o un registro de gestión), vuelve al calendario y se sincronizará como cumplida.',
      'Solo las tareas manuales se pueden eliminar desde el detalle; las sincronizadas conservan trazabilidad y se gestionan desde su módulo de origen.',
    ],
    route: '/app/cumplimiento/calendario',
    routeLabel: 'Abrir calendario',
    extraLinks: [
      { label: 'Comités y elecciones', to: '/app/sst/personas/comites', description: 'Reuniones, actas y elecciones.' },
      { label: 'Inspecciones del mes', to: '/app/sst/inspecciones', description: 'Inspecciones planeadas y equipos.' },
      { label: 'EMO', to: '/app/sst/salud/emo', description: 'Exámenes médicos ocupacionales.' },
    ],
    keywords: ['sincronizar', 'calendario', 'copasst', 'elecciones', 'examen periodico', 'examenes periodicos', 'post incapacidad', '30 dias', 'inspecciones', 'simulacro', 'epp', 'mantenimiento', 'tarea manual', 'crear tarea'],
  },
  {
    id: 'faq-evidencia-cumplimiento',
    question: '¿Cómo cargo evidencias de una obligación de cumplimiento?',
    answer:
      'Abre la obligación desde el tablero o calendario y usa la sección «Evidencias» para adjuntar PDF o imagen (máx. 10 MB); también puedes comentar y cambiar el estado si eres su responsable asignado o tienes compliance.manage.',
    steps: [
      'Entra a /app/cumplimiento/calendario y abre la obligación.',
      'En «Evidencias» selecciona el archivo y añade una nota descriptiva.',
      'Pulsa «Cargar evidencia»; cada soporte queda en el historial de la obligación.',
      'Actualiza el estado en «Estado y seguimiento» y pulsa «Guardar avance».',
    ],
    route: '/app/cumplimiento/calendario',
    routeLabel: 'Abrir calendario',
    keywords: ['evidencia', 'archivo', 'pdf', 'obligacion', 'cargar evidencia', 'cumplimiento'],
  },
];

function normalizePath(value: string): string {
  return value.split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
}

export function findModuleForPath(pathname: string): AppModuleGuide | null {
  const path = normalizePath(pathname);
  const matches = APP_MODULES.filter((module) => {
    const prefixes = module.matchPrefixes ?? [module.route];
    return prefixes.some((prefix) => {
      const cleanPrefix = normalizePath(prefix);
      if (module.exactMatch) return path === cleanPrefix;
      return path === cleanPrefix || path.startsWith(`${cleanPrefix}/`);
    });
  });
  if (matches.length === 0) return null;
  return [...matches].sort((a, b) => {
    const aLen = Math.max(...(a.matchPrefixes ?? [a.route]).map((r) => normalizePath(r).length));
    const bLen = Math.max(...(b.matchPrefixes ?? [b.route]).map((r) => normalizePath(r).length));
    return bLen - aLen;
  })[0]!;
}

/** Preguntas sugeridas según la ruta actual, siempre enlazadas a módulos reales. */
export function suggestionsForPath(pathname: string): string[] {
  const path = normalizePath(pathname);
  if (path === '/app/sst') {
    return [
      '¿Cómo diseño el SG-SST del año?',
      '¿Por qué el puntaje verificado es menor que el declarado?',
      '¿Cómo cierro el ciclo anual del SG-SST?',
    ];
  }
  const standardMatch = path.match(/\/app\/sst\/cumplimiento\/estandares\/([0-9]+\.[0-9]+\.[0-9]+)/);
  if (standardMatch) {
    const code = standardMatch[1]!;
    return [
      `¿Qué exige el estándar ${code}?`,
      `¿Cómo registro la evidencia del estándar ${code}?`,
      '¿Qué brechas tengo en mi empresa?',
    ];
  }
  if (path.startsWith('/app/sst/cumplimiento/mediciones')) {
    return [
      '¿Cómo se calcula la prevalencia de enfermedad laboral?',
      '¿Cómo registro la población adicional?',
      '¿Por qué un indicador aparece sin datos?',
    ];
  }
  if (path.startsWith('/app/sst/mejora')) {
    return [
      '¿Cómo registro una capacitación?',
      '¿Cómo registro un accidente de trabajo?',
      '¿Cómo creo una acción de mejora?',
    ];
  }
  if (path.startsWith('/app/sst/salud/emo')) {
    return [
      '¿Cómo registro un EMO?',
      '¿Qué exige la Resolución 1843 de 2025?',
      '¿Cómo registro recomendaciones y restricciones?',
    ];
  }
  if (path.startsWith('/app/sst/personas/comites')) {
    return [
      '¿Cómo se conforma el COPASST?',
      '¿Qué norma regula el Comité de Convivencia Laboral?',
      '¿Cuál es la diferencia entre COPASST y Comité de Convivencia?',
    ];
  }
  if (path.startsWith('/app/sst/operacion/entrega-epp') || path.startsWith('/app/sst/operacion/epp')) {
    return [
      '¿Cómo funciona la plataforma de entrega de EPP?',
      '¿Cómo registro un EPP nuevo?',
      '¿Qué exige el estándar 4.2.6?',
    ];
  }
  if (path.startsWith('/app/sst/cumplimiento/condicionales')) {
    return [
      '¿Cómo registro los requisitos condicionales?',
      '¿Qué son los requisitos condicionales del SG-SST?',
      '¿Por qué no aparece el módulo PESV en mi empresa?',
    ];
  }
  if (path.startsWith('/app/cumplimiento/calendario')) {
    return [
      '¿Qué tareas sincroniza el calendario de cumplimiento y cómo creo una tarea propia?',
      '¿Dónde veo las obligaciones vencidas?',
      '¿Cómo cargo una evidencia de una obligación?',
    ];
  }
  if (path.startsWith('/app/cumplimiento')) {
    return [
      '¿Cómo cierro la vigencia anual de cumplimiento?',
      '¿Cómo funciona el cumplimiento anual?',
      '¿Dónde veo las obligaciones vencidas?',
    ];
  }
  if (path.startsWith('/app/pesv')) {
    return [
      '¿Mi empresa está obligada a implementar el PESV?',
      '¿Qué norma regula el PESV?',
      '¿Por qué no aparece el módulo PESV en mi empresa?',
    ];
  }
  if (path.startsWith('/app/sst/eventos')) {
    return [
      '¿Cómo registro un accidente de trabajo?',
      '¿Qué hago con un evento grave o mortal?',
      '¿Qué exige el estándar 3.2.1?',
    ];
  }
  if (path.startsWith('/app/convivencia')) {
    return [
      '¿Cómo se reporta un caso de acoso sexual o de convivencia?',
      '¿Quién puede ver los casos del Comité de Convivencia Laboral?',
      '¿Cómo funciona el canal confidencial de acoso sexual?',
    ];
  }
  if (path.startsWith('/app/sst/cumplimiento/mapa') || path.startsWith('/app/sst')) {
    return [
      '¿Cómo vamos en el SG-SST?',
      '¿Cómo interpreto el resultado de la autoevaluación?',
      '¿Cómo exporto el formato oficial 0312?',
      '¿Qué exige el estándar 4.1.1?',
    ];
  }
  return [
    '¿Cómo funciona la app?',
    '¿Qué es el SG-SST?',
    '¿Cuáles son mis brechas?',
  ];
}
