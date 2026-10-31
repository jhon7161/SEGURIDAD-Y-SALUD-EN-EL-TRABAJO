export type HygieneFactor =
  | 'illumination'
  | 'noise'
  | 'temperature'
  | 'thermal_stress'
  | 'vibration'
  | 'chemical'
  | 'ergonomic'
  | 'biological'
  | 'psychosocial'
  | 'non_ionizing';

export interface FactorLimit {
  unit: string;
  warning_min: number | null;
  warning_max: number | null;
  limit_min: number | null;
  limit_max: number | null;
  reference: string;
  protocol_warning: string;
  protocol_critical: string;
  /** El límite se ingresa en cada medición (sustancia/método específico). */
  manual?: boolean;
  requires_agent?: boolean;
}

export const FACTOR_LABELS: Record<string, string> = {
  illumination: 'Iluminación',
  noise: 'Ruido',
  temperature: 'Confort térmico',
  thermal_stress: 'Estrés térmico (WBGT)',
  vibration: 'Vibración',
  chemical: 'Sustancias peligrosas',
  ergonomic: 'Ergonomía y movimientos repetitivos',
  biological: 'Riesgo biológico',
  psychosocial: 'Riesgo psicosocial',
  non_ionizing: 'Radiaciones no ionizantes',
  radiation: 'Radiaciones ionizantes',
};

export const FACTOR_LIMITS: Record<HygieneFactor, FactorLimit> = {
  illumination: {
    unit: 'lux',
    warning_min: 500,
    warning_max: null,
    limit_min: 300,
    limit_max: null,
    reference: 'RETILAP (Resolución 180540 de 2010) / Resolución 2400 de 1979',
    protocol_warning:
      'Revisar el nivel de iluminación, verificar luminarias y programar medición de control.',
    protocol_critical:
      'Implementar iluminación temporal o reubicar la tarea, revisar el diseño lumínico y repetir la medición antes de continuar.',
  },
  noise: {
    unit: 'dB(A)',
    warning_min: null,
    warning_max: 80,
    limit_min: null,
    limit_max: 85,
    reference: 'Resolución 1792 de 1990 / ACGIH TLV 85 dB(A) 8 h',
    protocol_warning:
      'Revisar la exposición, verificar controles de ingeniería y programar medición de control.',
    protocol_critical:
      'Suspender la exposición prolongada, entregar protección auditiva, implementar controles de ingeniería y repetir la medición.',
  },
  temperature: {
    unit: '°C',
    warning_min: 20,
    warning_max: 24,
    limit_min: 18,
    limit_max: 26,
    reference: 'Resolución 2400 de 1979 / ISO 7243 (WBGT)',
    protocol_warning:
      'Revisar ventilación, carga térmica y condiciones del puesto de trabajo.',
    protocol_critical:
      'Implementar medidas inmediatas de ventilación o climatización, limitar la permanencia y repetir la medición.',
  },
  thermal_stress: {
    unit: '°C WBGT',
    warning_min: null,
    warning_max: null,
    limit_min: null,
    limit_max: null,
    manual: true,
    requires_agent: true,
    reference:
      'Resolución 2400 de 1979 / ISO 7243 / límite según carga metabólica y aclimatación',
    protocol_warning:
      'Revisar hidratación, pausas, sombra y carga metabólica; programar medición de control.',
    protocol_critical:
      'Suspender la actividad, hidratar y enfriar al trabajador, implementar pausas y sombra, y repetir la medición.',
  },
  vibration: {
    unit: 'm/s²',
    warning_min: null,
    warning_max: 2.5,
    limit_min: null,
    limit_max: 5,
    reference: 'ISO 5349 / ACGIH TLV vibración mano-brazo',
    protocol_warning:
      'Revisar el tiempo de exposición, el uso de herramientas vibratorias y programar medición de control.',
    protocol_critical:
      'Suspender la exposición, implementar herramientas con menor vibración, rotar tareas y repetir la medición.',
  },
  chemical: {
    unit: 'mg/m³',
    warning_min: null,
    warning_max: null,
    limit_min: null,
    limit_max: null,
    manual: true,
    requires_agent: true,
    reference:
      'Decreto 1496 de 2018 (SGA) / ACGIH TLV / límite específico de la sustancia',
    protocol_warning:
      'Revisar ventilación, EPP y tiempo de exposición; programar muestreo confirmatorio.',
    protocol_critical:
      'Suspender la exposición, ventilar el área, usar protección respiratoria adecuada, realizar muestreo confirmatorio y activar vigilancia médica.',
  },
  ergonomic: {
    unit: 'puntos',
    warning_min: null,
    warning_max: null,
    limit_min: null,
    limit_max: null,
    manual: true,
    requires_agent: true,
    reference:
      'Resolución 2346 de 2007 / GTC 45 / método aplicable: OCRA, REBA, RULA o NIOSH',
    protocol_warning:
      'Implementar pausas activas, revisar el diseño del puesto y programar evaluación ergonómica.',
    protocol_critical:
      'Rediseñar el puesto o la tarea, rotar al trabajador, implementar pausas y remitir a evaluación ergonómica especializada.',
  },
  biological: {
    unit: 'UFC/m³',
    warning_min: null,
    warning_max: null,
    limit_min: null,
    limit_max: null,
    manual: true,
    requires_agent: true,
    reference:
      'Resolución 2346 de 2007 / manual de bioseguridad / límite específico del agente',
    protocol_warning:
      'Revisar bioseguridad, ventilación y elementos de protección biológica.',
    protocol_critical:
      'Aislar el área, aplicar protocolo de desinfección, revisar exposición, notificar al comité de bioseguridad y activar vigilancia médica.',
  },
  psychosocial: {
    unit: 'puntos',
    warning_min: null,
    warning_max: null,
    limit_min: null,
    limit_max: null,
    manual: true,
    requires_agent: true,
    reference:
      'Resolución 2646 de 2008 / Resolución 2404 de 2019 / batería de riesgo psicosocial',
    protocol_warning:
      'Revisar condiciones organizacionales, carga mental y programar intervención psicosocial.',
    protocol_critical:
      'Activar protocolo de intervención psicosocial, remitir a salud mental y ajustar condiciones organizacionales.',
  },
  non_ionizing: {
    unit: 'mW/cm²',
    warning_min: null,
    warning_max: null,
    limit_min: null,
    limit_max: null,
    manual: true,
    requires_agent: true,
    reference: 'ACGIH / normativa específica para UV, láser, IR o campos electromagnéticos',
    protocol_warning:
      'Revisar barreras, señalización y elementos de protección específicos.',
    protocol_critical:
      'Suspender la exposición, instalar barreras o enclavamientos, entregar protección específica y repetir la medición.',
  },
};

export const DOSIMETRY_LIMITS = {
  monthly_warning_msv: 1,
  monthly_limit_msv: 1.67,
  annual_warning_msv: 15,
  annual_limit_msv: 20,
  unit: 'mSv',
  reference: 'Resolución 908 de 2008 / OIEA BSS: 20 mSv/año',
};

export interface HygieneCatalogItem {
  code: string;
  label: string;
  unit: string;
  kind: 'environmental' | 'radiation';
  default_enabled: boolean;
  description: string;
  reference: string;
}

/**
 * Catálogo de factores que la empresa puede habilitar. La configuración es
 * por tenant: una clínica activa radiaciones y una constructora vibración,
 * ruido o iluminación según su matriz de riesgos.
 */
export const HYGIENE_CATALOG: HygieneCatalogItem[] = [
  {
    code: 'illumination',
    label: 'Iluminación',
    unit: 'lux',
    kind: 'environmental',
    default_enabled: true,
    description: 'Niveles de iluminación en puestos de trabajo y áreas.',
    reference: FACTOR_LIMITS.illumination.reference,
  },
  {
    code: 'noise',
    label: 'Ruido',
    unit: 'dB(A)',
    kind: 'environmental',
    default_enabled: true,
    description: 'Exposición a ruido ocupacional y niveles máximos.',
    reference: FACTOR_LIMITS.noise.reference,
  },
  {
    code: 'temperature',
    label: 'Confort térmico',
    unit: '°C',
    kind: 'environmental',
    default_enabled: true,
    description: 'Temperatura y confort térmico del área.',
    reference: FACTOR_LIMITS.temperature.reference,
  },
  {
    code: 'thermal_stress',
    label: 'Estrés térmico (WBGT)',
    unit: '°C WBGT',
    kind: 'environmental',
    default_enabled: false,
    description:
      'Carga térmica por calor en obra, fundición, cocina industrial o actividades al aire libre.',
    reference: FACTOR_LIMITS.thermal_stress.reference,
  },
  {
    code: 'vibration',
    label: 'Vibración',
    unit: 'm/s²',
    kind: 'environmental',
    default_enabled: false,
    description: 'Vibración mano-brazo o cuerpo completo.',
    reference: FACTOR_LIMITS.vibration.reference,
  },
  {
    code: 'chemical',
    label: 'Sustancias peligrosas',
    unit: 'mg/m³',
    kind: 'environmental',
    default_enabled: false,
    description:
      'Muestreo de solventes, gases, polvos, metales o sustancias químicas con límite específico.',
    reference: FACTOR_LIMITS.chemical.reference,
  },
  {
    code: 'ergonomic',
    label: 'Ergonomía y movimientos repetitivos',
    unit: 'puntos',
    kind: 'environmental',
    default_enabled: false,
    description:
      'Evaluación de movimientos repetitivos, posturas, manipulación de cargas y métodos como OCRA, REBA, RULA o NIOSH.',
    reference: FACTOR_LIMITS.ergonomic.reference,
  },
  {
    code: 'biological',
    label: 'Riesgo biológico',
    unit: 'UFC/m³',
    kind: 'environmental',
    default_enabled: false,
    description:
      'Bioaerosoles, fluidos corporales, superficies y agentes biológicos con límite específico.',
    reference: FACTOR_LIMITS.biological.reference,
  },
  {
    code: 'psychosocial',
    label: 'Riesgo psicosocial',
    unit: 'puntos',
    kind: 'environmental',
    default_enabled: false,
    description:
      'Evaluación de factores psicosociales y carga mental con el instrumento aplicable.',
    reference: FACTOR_LIMITS.psychosocial.reference,
  },
  {
    code: 'non_ionizing',
    label: 'Radiaciones no ionizantes',
    unit: 'mW/cm²',
    kind: 'environmental',
    default_enabled: false,
    description:
      'UV, infrarrojo, láser o campos electromagnéticos con límite específico.',
    reference: FACTOR_LIMITS.non_ionizing.reference,
  },
  {
    code: 'radiation',
    label: 'Radiaciones ionizantes',
    unit: 'mSv',
    kind: 'radiation',
    default_enabled: false,
    description:
      'Dosimetría individual en áreas radiológicas: rayos X, arco en C, TAC, hemodinamia o medicina nuclear.',
    reference: DOSIMETRY_LIMITS.reference,
  },
];

export const HYGIENE_FACTOR_CODES = new Set(
  HYGIENE_CATALOG.map((item) => item.code),
);

export const DEFAULT_ENABLED_FACTORS = new Set(
  HYGIENE_CATALOG.filter((item) => item.default_enabled).map(
    (item) => item.code,
  ),
);

export interface HygieneEvaluation {
  result: 'compliant' | 'warning' | 'exceeded';
  severity: 'warning' | 'critical' | null;
  reasons: string[];
  limits: FactorLimit;
}

export function evaluateHygieneValue(
  factor: HygieneFactor,
  value: number,
): HygieneEvaluation {
  const limits = FACTOR_LIMITS[factor];
  const critical: string[] = [];
  const warning: string[] = [];
  const unit = limits.unit;

  if (limits.limit_min !== null && value < limits.limit_min) {
    critical.push(
      `${FACTOR_LABELS[factor]} por debajo del límite: ${value} ${unit} (mínimo ${limits.limit_min} ${unit}).`,
    );
  }
  if (limits.limit_max !== null && value >= limits.limit_max) {
    critical.push(
      `${FACTOR_LABELS[factor]} en o por encima del límite: ${value} ${unit} (máximo ${limits.limit_max} ${unit}).`,
    );
  }
  if (limits.warning_min !== null && value < limits.warning_min) {
    warning.push(
      `${FACTOR_LABELS[factor]} bajo el umbral preventivo: ${value} ${unit} (recomendado ≥ ${limits.warning_min} ${unit}).`,
    );
  }
  if (limits.warning_max !== null && value >= limits.warning_max) {
    warning.push(
      `${FACTOR_LABELS[factor]} sobre el umbral preventivo: ${value} ${unit} (recomendado < ${limits.warning_max} ${unit}).`,
    );
  }

  if (critical.length > 0) {
    return {
      result: 'exceeded',
      severity: 'critical',
      reasons: critical,
      limits,
    };
  }
  if (warning.length > 0) {
    return {
      result: 'warning',
      severity: 'warning',
      reasons: warning,
      limits,
    };
  }
  return { result: 'compliant', severity: null, reasons: [], limits };
}

export interface ManualEvaluation {
  result: 'compliant' | 'warning' | 'exceeded';
  severity: 'warning' | 'critical' | null;
  reasons: string[];
}

/**
 * Factores con límite específico (sustancia, método ergonómico, agente
 * biológico o psicosocial). El profesional de SST ingresa el límite aplicable
 * y el sistema alerta al 80 % y al 100 %.
 */
export function evaluateManualLimit(
  value: number,
  limit: number,
  label: string,
  unit: string,
): ManualEvaluation {
  if (value >= limit) {
    return {
      result: 'exceeded',
      severity: 'critical',
      reasons: [
        `${label} en o por encima del límite: ${value} ${unit} (límite ${limit} ${unit}).`,
      ],
    };
  }
  if (value >= limit * 0.8) {
    return {
      result: 'warning',
      severity: 'warning',
      reasons: [
        `${label} sobre el umbral preventivo: ${value} ${unit} (80 % del límite ${limit} ${unit}).`,
      ],
    };
  }
  return { result: 'compliant', severity: null, reasons: [] };
}

export interface DosimetryEvaluation {
  result: 'compliant' | 'warning' | 'exceeded';
  severity: 'warning' | 'critical' | null;
  reasons: string[];
  limits: typeof DOSIMETRY_LIMITS;
}

export function evaluateDosimetry(
  monthlyDose: number,
  annualAccumulated: number,
): DosimetryEvaluation {
  const reasons: string[] = [];
  let severity: 'warning' | 'critical' | null = null;

  if (annualAccumulated >= DOSIMETRY_LIMITS.annual_limit_msv) {
    severity = 'critical';
    reasons.push(
      `Dosis anual acumulada de ${annualAccumulated} mSv alcanza el límite de ${DOSIMETRY_LIMITS.annual_limit_msv} mSv/año.`,
    );
  } else if (annualAccumulated >= DOSIMETRY_LIMITS.annual_warning_msv) {
    severity = 'warning';
    reasons.push(
      `Dosis anual acumulada de ${annualAccumulated} mSv supera el umbral preventivo de ${DOSIMETRY_LIMITS.annual_warning_msv} mSv.`,
    );
  }

  if (monthlyDose >= DOSIMETRY_LIMITS.monthly_limit_msv) {
    severity = 'critical';
    reasons.push(
      `Dosis mensual de ${monthlyDose} mSv alcanza el límite mensual de control de ${DOSIMETRY_LIMITS.monthly_limit_msv} mSv (20 mSv/12).`,
    );
  } else if (monthlyDose >= DOSIMETRY_LIMITS.monthly_warning_msv) {
    if (severity !== 'critical') severity = 'warning';
    reasons.push(
      `Dosis mensual de ${monthlyDose} mSv supera el umbral preventivo de ${DOSIMETRY_LIMITS.monthly_warning_msv} mSv.`,
    );
  }

  return {
    result:
      severity === 'critical'
        ? 'exceeded'
        : severity === 'warning'
          ? 'warning'
          : 'compliant',
    severity,
    reasons,
    limits: DOSIMETRY_LIMITS,
  };
}
