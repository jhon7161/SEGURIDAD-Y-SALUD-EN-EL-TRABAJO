import type { SstMatrixColumn, SstMatrixRow } from '../../api/tenantApi';
import { newMatrixRowId } from './matrices/matrixUtils';

export type AnnualPlanMonthState = '' | 'planned' | 'done' | 'missed';
export type AnnualPlanFollowUp =
  | 'sin_seguimiento'
  | 'en_seguimiento'
  | 'realizado'
  | 'no_realizado';
export type AnnualPlanStatus =
  | 'Pendiente'
  | 'En ejecución'
  | 'Cumplida'
  | 'Atrasada';

export interface AnnualPlanActivity {
  id: string;
  activity: string;
  objective: string;
  /** Id de la fila del estándar 2.2.1 que da origen al objetivo. */
  objective_id: string;
  /** Estándar de la evaluación inicial que originó la actividad (por ejemplo 4.1.2). */
  source_standard_code: string;
  /** Id del ítem de autoevaluación que originó la actividad. */
  source_item_id: string;
  /** Etiqueta visible del origen, por ejemplo "Evaluación inicial 2.3.1". */
  source_label: string;
  process: string;
  responsible: string;
  start_date: string;
  end_date: string;
  budget: number;
  status: AnnualPlanStatus;
  follow_up: AnnualPlanFollowUp;
  follow_up_date: string;
  follow_up_notes: string;
  evidence: string;
  evidence_path: string;
  evidence_name: string;
  months: Record<string, AnnualPlanMonthState>;
}

export interface AnnualPlanMeta {
  year: number;
  responsible: string;
  approved_by: string;
  approval_date: string;
  budget: number;
}

export interface AnnualPlanObjectiveOption {
  id: string;
  objective: string;
  indicator?: string;
  target?: string;
}

export interface AnnualPlanState {
  meta: AnnualPlanMeta;
  activities: AnnualPlanActivity[];
}

export const ANNUAL_PLAN_MONTHS = [
  { key: '01', short: 'Ene', label: 'Enero' },
  { key: '02', short: 'Feb', label: 'Febrero' },
  { key: '03', short: 'Mar', label: 'Marzo' },
  { key: '04', short: 'Abr', label: 'Abril' },
  { key: '05', short: 'May', label: 'Mayo' },
  { key: '06', short: 'Jun', label: 'Junio' },
  { key: '07', short: 'Jul', label: 'Julio' },
  { key: '08', short: 'Ago', label: 'Agosto' },
  { key: '09', short: 'Sep', label: 'Septiembre' },
  { key: '10', short: 'Oct', label: 'Octubre' },
  { key: '11', short: 'Nov', label: 'Noviembre' },
  { key: '12', short: 'Dic', label: 'Diciembre' },
] as const;

export const ANNUAL_PLAN_STATUS_OPTIONS: AnnualPlanStatus[] = [
  'Pendiente',
  'En ejecución',
  'Cumplida',
  'Atrasada',
];

export const ANNUAL_PLAN_FOLLOW_UP_META: Record<
  AnnualPlanFollowUp,
  { label: string; className: string }
> = {
  sin_seguimiento: {
    label: 'Sin seguimiento',
    className: 'badge badge--self-pending',
  },
  en_seguimiento: {
    label: 'En seguimiento',
    className: 'badge badge--self-partial',
  },
  realizado: {
    label: 'Seguimiento realizado',
    className: 'badge badge--self-compliant',
  },
  no_realizado: {
    label: 'Seguimiento no realizado',
    className: 'badge badge--self-non-compliant',
  },
};

export const ANNUAL_PLAN_MONTH_STATE_META: Record<
  Exclude<AnnualPlanMonthState, ''>,
  { label: string; className: string }
> = {
  planned: {
    label: 'Planificado',
    className: 'annual-plan-month-cell--planned',
  },
  done: { label: 'Ejecutado', className: 'annual-plan-month-cell--done' },
  missed: {
    label: 'No ejecutado',
    className: 'annual-plan-month-cell--missed',
  },
};

export function nextAnnualPlanMonthState(
  state: AnnualPlanMonthState,
): AnnualPlanMonthState {
  if (!state) return 'planned';
  if (state === 'planned') return 'done';
  if (state === 'done') return 'missed';
  return '';
}

export const ANNUAL_PLAN_STATUS_CLASS: Record<AnnualPlanStatus, string> = {
  Pendiente: 'badge badge--self-pending',
  'En ejecución': 'badge badge--self-partial',
  Cumplida: 'badge badge--self-compliant',
  Atrasada: 'badge badge--self-non-compliant',
};

export const ANNUAL_PLAN_MATRIX_COLUMNS: SstMatrixColumn[] = [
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
    options: ANNUAL_PLAN_STATUS_OPTIONS,
  },
  { key: 'evidence', label: 'Evidencia', type: 'text', width: 220 },
];

function textValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  return typeof value === 'string' ? value : String(value);
}

function numberValue(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Number(value.replace(/[^0-9.-]/g, ''));
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function normalizeStatus(value: unknown): AnnualPlanStatus {
  const text = textValue(value).toLowerCase();
  if (text.includes('cumpl') || text.includes('complet') || text === 'done') {
    return 'Cumplida';
  }
  if (text.includes('atras') || text.includes('venc') || text === 'late') {
    return 'Atrasada';
  }
  if (text.includes('ejec') || text.includes('proceso') || text === 'doing') {
    return 'En ejecución';
  }
  return 'Pendiente';
}

function normalizeFollowUp(value: unknown): AnnualPlanFollowUp {
  const text = textValue(value).toLowerCase();
  if (text.includes('no realiz') || text.includes('sin realizar')) {
    return 'no_realizado';
  }
  if (text.includes('realiz') || text.includes('complet') || text === 'si') {
    return 'realizado';
  }
  if (text.includes('seguimiento') || text.includes('proceso')) {
    return 'en_seguimiento';
  }
  return 'sin_seguimiento';
}

export function newAnnualPlanActivity(): AnnualPlanActivity {
  return {
    id: newMatrixRowId(),
    activity: '',
    objective: '',
    objective_id: '',
    source_standard_code: '',
    source_item_id: '',
    source_label: '',
    process: '',
    responsible: '',
    start_date: '',
    end_date: '',
    budget: 0,
    status: 'Pendiente',
    follow_up: 'sin_seguimiento',
    follow_up_date: '',
    follow_up_notes: '',
    evidence: '',
    evidence_path: '',
    evidence_name: '',
    months: {},
  };
}

export function monthKeysForRange(
  startDate: string,
  endDate: string,
): string[] {
  if (!startDate && !endDate) return [];
  const start = startDate || endDate;
  const end = endDate || startDate;
  const startParts = start.split('-').map(Number);
  const endParts = end.split('-').map(Number);
  if (
    startParts.length !== 3 ||
    endParts.length !== 3 ||
    startParts.some(Number.isNaN) ||
    endParts.some(Number.isNaN)
  ) {
    return [];
  }
  const [startYear, startMonth] = startParts;
  const [endYear, endMonth] = endParts;
  if (startYear !== endYear) {
    return ANNUAL_PLAN_MONTHS.map((month) => month.key);
  }
  const from = Math.min(startMonth, endMonth);
  const to = Math.max(startMonth, endMonth);
  return ANNUAL_PLAN_MONTHS.slice(from - 1, to).map((month) => month.key);
}

function normalizeActivity(
  raw: Partial<AnnualPlanActivity> & { id?: string },
): AnnualPlanActivity {
  const base = newAnnualPlanActivity();
  const months: Record<string, AnnualPlanMonthState> = {};
  if (raw.months && typeof raw.months === 'object') {
    for (const month of ANNUAL_PLAN_MONTHS) {
      const value = raw.months[month.key];
      if (value === 'planned' || value === 'done' || value === 'missed') {
        months[month.key] = value;
      }
    }
  }
  const startDate = textValue(raw.start_date);
  const endDate = textValue(raw.end_date);
  if (Object.keys(months).length === 0) {
    for (const key of monthKeysForRange(startDate, endDate)) {
      months[key] = 'planned';
    }
  }
  return {
    ...base,
    ...raw,
    id: raw.id || base.id,
    activity: textValue(raw.activity),
    objective: textValue(raw.objective),
    objective_id: textValue(raw.objective_id),
    source_standard_code: textValue(raw.source_standard_code),
    source_item_id: textValue(raw.source_item_id),
    source_label: textValue(raw.source_label),
    process: textValue(raw.process),
    responsible: textValue(raw.responsible),
    start_date: startDate,
    end_date: endDate,
    budget: numberValue(raw.budget),
    status: normalizeStatus(raw.status),
    follow_up: normalizeFollowUp(raw.follow_up),
    follow_up_date: textValue(raw.follow_up_date),
    follow_up_notes: textValue(raw.follow_up_notes),
    evidence: textValue(raw.evidence),
    evidence_path: textValue(raw.evidence_path),
    evidence_name: textValue(raw.evidence_name),
    months,
  };
}

function rowToActivity(row: SstMatrixRow, index: number): AnnualPlanActivity {
  const cells = row.cells ?? {};
  return normalizeActivity({
    id: row.id || `legacy-${index}`,
    activity: textValue(cells.activity),
    objective: textValue(cells.objective),
    objective_id: textValue(cells.objective_id),
    source_standard_code: textValue(cells.source_standard_code),
    source_item_id: textValue(cells.source_item_id),
    source_label: textValue(cells.source_label),
    process: textValue(cells.process),
    responsible: textValue(cells.responsible),
    start_date: textValue(cells.start_date),
    end_date: textValue(cells.end_date),
    budget: numberValue(cells.budget),
    status: normalizeStatus(cells.status),
    follow_up: normalizeFollowUp(cells.follow_up),
    follow_up_date: textValue(cells.follow_up_date),
    follow_up_notes: textValue(cells.follow_up_notes),
    evidence: textValue(cells.evidence),
    evidence_path: textValue(cells.evidence_path),
    evidence_name: textValue(cells.evidence_name),
  });
}

export function loadAnnualPlan(
  payload: Record<string, unknown>,
  workspaceYear: number,
): AnnualPlanState {
  const metaRaw =
    payload.annual_plan_meta && typeof payload.annual_plan_meta === 'object'
      ? (payload.annual_plan_meta as Record<string, unknown>)
      : {};
  const meta: AnnualPlanMeta = {
    year:
      numberValue(metaRaw.year) ||
      numberValue(payload.plan_year) ||
      workspaceYear,
    responsible:
      textValue(metaRaw.responsible) || textValue(payload.responsible),
    approved_by:
      textValue(metaRaw.approved_by) || textValue(payload.approved_by),
    approval_date:
      textValue(metaRaw.approval_date) || textValue(payload.approval_date),
    budget: numberValue(metaRaw.budget) || numberValue(payload.budget),
  };

  const stored = payload.annual_plan_activities;
  const activities = Array.isArray(stored)
    ? stored.map((item) =>
        normalizeActivity(
          item && typeof item === 'object'
            ? (item as Partial<AnnualPlanActivity>)
            : {},
        ),
      )
    : Array.isArray(payload.matrix_rows)
      ? (payload.matrix_rows as SstMatrixRow[]).map(rowToActivity)
      : [];

  return { meta, activities };
}

export function totalPlanBudget(activities: AnnualPlanActivity[]): number {
  return activities.reduce((total, activity) => total + activity.budget, 0);
}

export function annualPlanStats(activities: AnnualPlanActivity[]) {
  const completed = activities.filter(
    (activity) => activity.status === 'Cumplida',
  ).length;
  const inProgress = activities.filter(
    (activity) => activity.status === 'En ejecución',
  ).length;
  const delayed = activities.filter(
    (activity) => activity.status === 'Atrasada',
  ).length;
  const followUpDone = activities.filter(
    (activity) => activity.follow_up === 'realizado',
  ).length;
  const followUpPending = activities.filter(
    (activity) =>
      activity.follow_up === 'sin_seguimiento' ||
      activity.follow_up === 'en_seguimiento',
  ).length;
  const withObjective = activities.filter((activity) =>
    activity.objective.trim(),
  ).length;
  const linkedToObjective = activities.filter((activity) =>
    activity.objective_id.trim(),
  ).length;
  const fromEvaluation = activities.filter((activity) =>
    activity.source_item_id.trim(),
  ).length;
  const coveredGaps = new Set(
    activities
      .map((activity) => activity.source_item_id.trim())
      .filter(Boolean),
  ).size;
  return {
    total: activities.length,
    completed,
    inProgress,
    delayed,
    followUpDone,
    followUpPending,
    followUpCoverage:
      activities.length > 0
        ? Math.round((followUpDone / activities.length) * 100)
        : 0,
    withObjective,
    linkedToObjective,
    fromEvaluation,
    coveredGaps,
    budget: totalPlanBudget(activities),
  };
}

export function monthSummary(activities: AnnualPlanActivity[]) {
  return ANNUAL_PLAN_MONTHS.map((month) => {
    let planned = 0;
    let done = 0;
    let missed = 0;
    for (const activity of activities) {
      const state = activity.months[month.key];
      if (state === 'planned') planned += 1;
      else if (state === 'done') done += 1;
      else if (state === 'missed') missed += 1;
    }
    const total = planned + done + missed;
    return {
      ...month,
      planned,
      done,
      missed,
      total,
      progress: total > 0 ? Math.round((done / total) * 100) : 0,
    };
  });
}

export function activityMonthLabel(activity: AnnualPlanActivity): string {
  const parts = ANNUAL_PLAN_MONTHS.filter(
    (month) => activity.months[month.key],
  ).map((month) => {
    const state = activity.months[month.key];
    return `${month.short} ${ANNUAL_PLAN_MONTH_STATE_META[state as Exclude<AnnualPlanMonthState, ''>].label.toLowerCase()}`;
  });
  return parts.join(', ');
}

export function buildAnnualPlanPayload(
  basePayload: Record<string, unknown>,
  meta: AnnualPlanMeta,
  activities: AnnualPlanActivity[],
): Record<string, unknown> {
  const rows: SstMatrixRow[] = activities.map((activity) => ({
    id: activity.id,
    source_ref: `annual-plan:${activity.id}`,
    cells: {
      activity: activity.activity,
      objective: activity.objective,
      objective_id: activity.objective_id,
      source_standard_code: activity.source_standard_code,
      source_item_id: activity.source_item_id,
      source_label: activity.source_label,
      responsible: activity.responsible,
      start_date: activity.start_date,
      end_date: activity.end_date,
      budget: activity.budget,
      status: activity.status,
      evidence: activity.evidence,
      follow_up: ANNUAL_PLAN_FOLLOW_UP_META[activity.follow_up].label,
      follow_up_date: activity.follow_up_date,
      follow_up_notes: activity.follow_up_notes,
      months: activityMonthLabel(activity),
    },
    attachment: activity.evidence_path
      ? {
          path: activity.evidence_path,
          name: activity.evidence_name || 'Evidencia del plan',
        }
      : null,
  }));
  const stats = annualPlanStats(activities);
  const budget = meta.budget || stats.budget;
  const responsibles = Array.from(
    new Set(
      activities
        .map((activity) => activity.responsible.trim())
        .filter(Boolean),
    ),
  );
  return {
    ...basePayload,
    plan_year: meta.year,
    annual_plan_meta: meta,
    annual_plan_activities: activities,
    activities: activities
      .map((activity) => activity.activity.trim())
      .filter(Boolean)
      .join('\n'),
    responsible: meta.responsible.trim() || responsibles.join(', '),
    approved_by: meta.approved_by.trim(),
    approval_date: meta.approval_date || '',
    budget,
    matrix_columns: ANNUAL_PLAN_MATRIX_COLUMNS,
    matrix_rows: rows,
    matrix_summary: `${activities.length} actividad(es) en el Plan Anual de Trabajo ${meta.year}.`,
    annual_plan_summary: `${stats.completed} de ${stats.total} actividades cumplidas; ${stats.linkedToObjective} vinculadas a objetivos del SG-SST; ${stats.fromEvaluation} originadas en la evaluación inicial; ${stats.delayed} atrasadas.`,
  };
}

export function validateCompletePlan(
  meta: AnnualPlanMeta,
  activities: AnnualPlanActivity[],
): string[] {
  const errors: string[] = [];
  if (!meta.year) errors.push('Define el año del plan.');
  if (!meta.responsible.trim()) {
    errors.push('Escribe el responsable del Plan Anual de Trabajo.');
  }
  if (!meta.approved_by.trim()) {
    errors.push(
      'Registra quién aprueba el plan como empleador o representante legal.',
    );
  }
  if (!meta.approval_date) {
    errors.push('Registra la fecha de aprobación del plan.');
  }
  if (activities.length === 0) {
    errors.push('Agrega al menos una actividad al plan.');
  }
  const incomplete = activities.filter(
    (activity) => !activity.activity.trim() || !activity.responsible.trim(),
  );
  if (incomplete.length > 0) {
    errors.push(
      `${incomplete.length} actividad(es) no tienen nombre o responsable.`,
    );
  }
  const withoutObjective = activities.filter(
    (activity) => !activity.objective.trim(),
  );
  if (withoutObjective.length > 0) {
    errors.push(
      `${withoutObjective.length} actividad(es) no tienen objetivo o meta definida.`,
    );
  }
  if (
    activities.length > 0 &&
    !activities.some((activity) => activity.objective_id.trim())
  ) {
    errors.push(
      'Vincula al menos una actividad a un objetivo del SG-SST del estándar 2.2.1. El plan debe permitir alcanzar los objetivos de la política.',
    );
  }
  return errors;
}

function csvValue(value: string | number): string {
  const text = String(value ?? '');
  if (/[",\n;]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function annualPlanCsv(
  meta: AnnualPlanMeta,
  activities: AnnualPlanActivity[],
): string {
  const headers = [
    'Actividad',
    'Objetivo',
    'Objetivo 2.2.1',
    'Origen',
    'Proceso',
    'Responsable',
    'Fecha inicio',
    'Fecha fin',
    'Presupuesto',
    'Estado',
    'Seguimiento',
    'Fecha seguimiento',
    'Notas de seguimiento',
    'Evidencia',
    ...ANNUAL_PLAN_MONTHS.map((month) => month.short),
  ];
  const lines = activities.map((activity) => [
    activity.activity,
    activity.objective,
    activity.objective_id,
    activity.source_label || activity.source_standard_code,
    activity.process,
    activity.responsible,
    activity.start_date,
    activity.end_date,
    activity.budget,
    activity.status,
    ANNUAL_PLAN_FOLLOW_UP_META[activity.follow_up].label,
    activity.follow_up_date,
    activity.follow_up_notes,
    activity.evidence || activity.evidence_name,
    ...ANNUAL_PLAN_MONTHS.map((month) => {
      const state = activity.months[month.key];
      return state
        ? ANNUAL_PLAN_MONTH_STATE_META[state].label
        : '';
    }),
  ]);
  return [
    [`Plan Anual de Trabajo ${meta.year}`],
    [
      `Responsable: ${meta.responsible}`,
      `Aprobado por: ${meta.approved_by}`,
      `Aprobación: ${meta.approval_date}`,
    ],
    [],
    headers,
    ...lines,
  ]
    .map((row) => row.map(csvValue).join(','))
    .join('\r\n');
}

export function downloadAnnualPlanCsv(
  meta: AnnualPlanMeta,
  activities: AnnualPlanActivity[],
): void {
  const content = annualPlanCsv(meta, activities);
  const blob = new Blob([`\ufeff${content}`], {
    type: 'text/csv;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `plan-anual-sst-${meta.year}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function suggestedAnnualPlan(
  year: number,
  objectives: AnnualPlanObjectiveOption[] = [],
): AnnualPlanActivity[] {
  const findObjective = (keywords: string[]): AnnualPlanObjectiveOption | null =>
    objectives.find((item) => {
      const text = item.objective.toLowerCase();
      return keywords.some((keyword) => text.includes(keyword));
    }) ?? null;
  const linkedObjective = (
    activity: string,
    fallback: AnnualPlanObjectiveOption | null,
  ) => {
    const text = activity.toLowerCase();
    if (text.includes('política') || text.includes('objetivos')) {
      return findObjective(['normatividad', 'legal']) ?? fallback;
    }
    if (
      text.includes('peligro') ||
      text.includes('inspeccion') ||
      text.includes('mantenimiento')
    ) {
      return findObjective(['peligro', 'riesgo']) ?? fallback;
    }
    if (text.includes('auditor') || text.includes('revisión por la dirección')) {
      return findObjective(['normatividad', 'legal']) ?? fallback;
    }
    if (
      text.includes('capacitación') ||
      text.includes('exámenes') ||
      text.includes('simulacro') ||
      text.includes('rendir cuentas')
    ) {
      return findObjective(['proteger', 'mejora continua']) ?? fallback;
    }
    return fallback;
  };
  const make = (
    activity: string,
    objective: string,
    responsible: string,
    months: string[],
    budget = 0,
    status: AnnualPlanStatus = 'Pendiente',
  ): AnnualPlanActivity => {
    const monthMap: Record<string, AnnualPlanMonthState> = {};
    for (const month of months) monthMap[month] = 'planned';
    const linked = linkedObjective(activity, objectives[0] ?? null);
    return {
      ...newAnnualPlanActivity(),
      activity,
      objective: linked
        ? `${linked.objective}${linked.target ? ` · Meta: ${linked.target}` : ''}`
        : objective,
      objective_id: linked?.id ?? '',
      responsible,
      process: 'SG-SST',
      start_date: `${year}-${months[0]}-01`,
      end_date: `${year}-${months[months.length - 1]}-28`,
      budget,
      status,
      months: monthMap,
    };
  };
  return [
    make(
      'Actualizar la política y los objetivos del SG-SST',
      'Mantener vigentes el direccionamiento estratégico y las metas del sistema.',
      'Responsable SST',
      ['01'],
    ),
    make(
      'Actualizar la matriz de peligros GTC 45 y el plan de acción',
      'Identificar, valorar y controlar los peligros de todas las áreas.',
      'Responsable SST',
      ['01', '02'],
    ),
    make(
      'Ejecutar el programa anual de capacitación',
      'Cubrir al menos el 80 % de los trabajadores y contratistas.',
      'Talento Humano',
      ['02', '04', '06', '08', '10', '11'],
      5000000,
    ),
    make(
      'Programar y ejecutar los exámenes médicos ocupacionales',
      'Cumplir el profesiograma y los exámenes periódicos de la población expuesta.',
      'Responsable SST',
      ['03', '07', '11'],
      3000000,
    ),
    make(
      'Realizar inspecciones planeadas de seguridad',
      'Verificar condiciones locativas, eléctricas, de maquinaria y orden y aseo.',
      'COPASST',
      ['03', '06', '09', '12'],
    ),
    make(
      'Ejecutar el mantenimiento preventivo de instalaciones y equipos',
      'Reducir fallas y condiciones inseguras en equipos críticos.',
      'Mantenimiento',
      ['04', '10'],
    ),
    make(
      'Realizar simulacros de emergencia y evaluar la brigada',
      'Probar el plan de emergencias y la capacidad de respuesta.',
      'Coordinador de emergencias',
      ['05', '10'],
    ),
    make(
      'Ejecutar la auditoría interna del SG-SST',
      'Verificar la implementación y eficacia del sistema con el COPASST.',
      'Auditor interno',
      ['09'],
    ),
    make(
      'Realizar la revisión por la dirección',
      'Analizar resultados, indicadores y decisiones para el siguiente periodo.',
      'Gerencia',
      ['11'],
    ),
    make(
      'Rendir cuentas y cerrar el plan anual',
      'Presentar resultados a la alta dirección y definir el plan del siguiente año.',
      'Responsable SST',
      ['12'],
    ),
  ];
}
