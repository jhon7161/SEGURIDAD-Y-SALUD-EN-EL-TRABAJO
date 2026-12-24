export interface MonthlyChecklistItem {
  key: string;
  label: string;
  hint?: string;
}

export interface MonthlyActivityDefinition {
  code: string;
  shortTitle: string;
  icon: string;
  intro: string;
  checklist: MonthlyChecklistItem[];
}

export const MONTHLY_ACTIVITY_DEFINITIONS: Record<
  string,
  MonthlyActivityDefinition
> = {
  'monthly.committees': {
    code: 'monthly.committees',
    shortTitle: 'Comités',
    icon: '🤝',
    intro:
      'Deja constancia de la reunión mensual, sus asistentes y los compromisos que salen de ella.',
    checklist: [
      {
        key: 'meeting',
        label: 'Reunión del mes realizada',
        hint: 'COPASST y Comité de Convivencia según corresponda.',
      },
      {
        key: 'attendance',
        label: 'Asistencia y quórum registrados',
      },
      {
        key: 'minutes',
        label: 'Acta firmada y cargada',
      },
      {
        key: 'commitments',
        label: 'Compromisos con responsable y fecha',
      },
    ],
  },
  'monthly.epp': {
    code: 'monthly.epp',
    shortTitle: 'EPP',
    icon: '⛑️',
    intro:
      'Revisa entregas, reposiciones, stock y las inspecciones de los EPP especiales.',
    checklist: [
      {
        key: 'deliveries',
        label: 'Entregas del mes registradas',
        hint: 'Con firma o comprobante del trabajador.',
      },
      {
        key: 'replacements',
        label: 'Reposiciones por daño, pérdida o vencimiento',
      },
      {
        key: 'special',
        label: 'Inspecciones de EPP especial al día',
        hint: 'Arnés, línea de vida, caretas y equipos con inspección.',
      },
      {
        key: 'stock',
        label: 'Stock mínimo revisado y solicitudes creadas',
      },
    ],
  },
  'monthly.emo': {
    code: 'monthly.emo',
    shortTitle: 'EMO',
    icon: '🫀',
    intro:
      'Revisa vencimientos y recomendaciones sin exponer diagnósticos ni datos clínicos.',
    checklist: [
      {
        key: 'expirations',
        label: 'Vencimientos de EMO revisados',
      },
      {
        key: 'pending',
        label: 'Exámenes pendientes gestionados con el proveedor',
      },
      {
        key: 'recommendations',
        label: 'Recomendaciones y restricciones con seguimiento',
        hint: 'Solo estado de gestión, sin diagnóstico.',
      },
      {
        key: 'privacy',
        label: 'Soportes archivados con acceso restringido',
      },
    ],
  },
  'monthly.training': {
    code: 'monthly.training',
    shortTitle: 'Capacitación',
    icon: '🎓',
    intro:
      'Ejecuta la actividad de capacitación o inducción programada y deja la evidencia.',
    checklist: [
      {
        key: 'executed',
        label: 'Actividad ejecutada según el plan',
      },
      {
        key: 'attendance',
        label: 'Asistencia registrada',
      },
      {
        key: 'evaluation',
        label: 'Evaluación o verificación de aprendizaje aplicada',
      },
      {
        key: 'evidence',
        label: 'Acta, listado o certificado cargado',
      },
    ],
  },
  'monthly.indicators': {
    code: 'monthly.indicators',
    shortTitle: 'Indicadores',
    icon: '📈',
    intro:
      'Actualiza accidentalidad, enfermedad laboral y ausentismo del mes para cerrar el ciclo.',
    checklist: [
      {
        key: 'accidents',
        label: 'Accidentalidad del mes revisada',
      },
      {
        key: 'occupational',
        label: 'Enfermedad laboral revisada',
      },
      {
        key: 'absence',
        label: 'Ausentismo del mes revisado',
      },
      {
        key: 'saved',
        label: 'Indicadores guardados en el módulo',
      },
    ],
  },
  'monthly.affiliations': {
    code: 'monthly.affiliations',
    shortTitle: 'Afiliaciones',
    icon: '🪪',
    intro:
      'Confirma que ingresos, retiros y novedades de seguridad social quedaron reportados.',
    checklist: [
      {
        key: 'movements',
        label: 'Ingresos y retiros del mes reportados',
      },
      {
        key: 'pending',
        label: 'Afiliaciones o desafiliaciones pendientes resueltas',
      },
      {
        key: 'supports',
        label: 'Soportes de novedad cargados',
      },
    ],
  },
  'monthly.documents': {
    code: 'monthly.documents',
    shortTitle: 'Vencimientos',
    icon: '⏳',
    intro:
      'Revisa contratos, licencias, certificados y soportes que vencen este mes.',
    checklist: [
      {
        key: 'contracts',
        label: 'Contratos y licencias vigentes',
      },
      {
        key: 'certificates',
        label: 'Certificados próximos a vencer identificados',
      },
      {
        key: 'supports',
        label: 'Soportes actualizados y archivados',
      },
    ],
  },
  'monthly.improvement': {
    code: 'monthly.improvement',
    shortTitle: 'Mejora',
    icon: '✅',
    intro:
      'Cierra el ciclo revisando acciones correctivas, preventivas y compromisos abiertos.',
    checklist: [
      {
        key: 'open',
        label: 'Acciones abiertas revisadas',
      },
      {
        key: 'overdue',
        label: 'Acciones vencidas escaladas',
      },
      {
        key: 'closed',
        label: 'Cierres del mes con evidencia',
      },
    ],
  },
  'monthly.environment': {
    code: 'monthly.environment',
    shortTitle: 'Entorno saludable',
    icon: '💧',
    intro:
      'Revisa agua potable, eliminación de residuos y la actividad de bienestar del mes.',
    checklist: [
      {
        key: 'water',
        label: 'Agua potable verificada',
        hint: 'Cloro, tanques, análisis o certificado.',
      },
      {
        key: 'waste',
        label: 'Residuos y eliminación revisados',
        hint: 'Separación, almacenamiento y recolección.',
      },
      {
        key: 'wellbeing',
        label: 'Actividad de estilo de vida saludable',
        hint: 'Participación y evidencia.',
      },
    ],
  },
};

export const MONTHLY_ACTIVITY_ORDER = [
  'monthly.committees',
  'monthly.epp',
  'monthly.emo',
  'monthly.training',
  'monthly.indicators',
  'monthly.affiliations',
  'monthly.documents',
  'monthly.improvement',
  'monthly.environment',
];

export function monthlyActivityDefinition(code: string) {
  return MONTHLY_ACTIVITY_DEFINITIONS[code] ?? null;
}
