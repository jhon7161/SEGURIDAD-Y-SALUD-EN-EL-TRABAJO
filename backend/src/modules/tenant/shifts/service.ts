import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { isColombianHoliday, isColombianSunday } from './holidays.js';
import type {
  AdministrativeFillInput,
  ShiftAreaSequenceFillInput,
  ShiftAssignmentInput,
  ShiftGroupAssignInput,
  ShiftGroupUpdateInput,
  PayrollAcceptanceInput,
  ShiftPublicationInput,
  ShiftSequenceFillInput,
  ShiftSettingsInput,
  ShiftTemplateInput,
} from './schemas.js';

export interface ShiftActor {
  tenantId: string;
  userId: string;
  requestId: string;
  employeeId?: string | null;
}

export type ShiftBoardScope = 'own_month' | 'area_month' | 'area_full';

export interface MyShiftBoardRow {
  employee_id: string;
  employee_name: string;
  position_name: string | null;
  group_code: string | null;
  group_name: string | null;
  cells: ShiftGridCell[];
}

export interface MyShiftBoardResponse {
  scope: ShiftBoardScope;
  can_select_month: boolean;
  month: string;
  days: string[];
  area_name: string | null;
  rows: MyShiftBoardRow[];
}

interface IncapacityRule {
  from_day: number;
  to_day: number | null;
  payer: 'Empleador' | 'EPS' | 'Fondo de pensiones' | 'ARL';
  percentage: number;
}

interface ShiftSettingsRow {
  tenant_id: string;
  smmlv: number;
  monthly_hours: number;
  transport_allowance: number;
  transport_salary_cap_smmlv: number;
  eps_incapacity_pct: number;
  eps_incapacity_alt_pct: number;
  arl_pct: number;
  license_pct: number;
  employer_first_days: number;
  employer_first_days_pct: number;
  night_start_time: string;
  night_end_time: string;
  night_surcharge_pct: number;
  extra_day_pct: number;
  extra_night_pct: number;
  sunday_day_pct: number;
  sunday_night_pct: number;
  extra_sunday_day_pct: number;
  extra_sunday_night_pct: number;
  ensure_minimum_wage: boolean;
  incapacity_rules: IncapacityRule[];
  notes: string | null;
}

interface ShiftTemplateRow {
  id: string;
  code: string;
  name: string;
  kind: string;
  start_time: string;
  end_time: string;
  break_minutes: number;
  hours: number;
  days_of_week: string;
  legal_basis: string | null;
  notes: string | null;
  is_active: boolean;
}

interface ShiftRow {
  id: string;
  employee_id: string;
  employee_name: string;
  site_id: string | null;
  shift_date: string;
  start_time: string;
  end_time: string;
  status: string;
  notes: string | null;
  template_id: string | null;
  template_name: string | null;
  template_code: string | null;
  hours: number;
  break_minutes: number;
  shift_kind: string;
  absence_request_id: string | null;
  absence_type: string | null;
  is_holiday: boolean;
  is_additional: boolean;
  extra_hours: number;
  salary: number | null;
  payment_rule: string | null;
  payment_percentage: number | null;
  incapacity_origin: string | null;
  request_start_date: string | null;
}

interface AbsenceRow {
  id: string;
  employee_id: string;
  employee_name: string;
  request_type: string;
  start_date: string;
  end_date: string | null;
  payment_rule: string | null;
  payment_percentage: number | null;
  incapacity_origin: string | null;
}

interface ShiftGroupRow {
  id: string;
  code: string;
  name: string;
  sequence: string;
  start_offset: number;
  color: string | null;
  member_count: number;
}

type ShiftGridCode =
  | 'M'
  | 'T'
  | 'N'
  | 'ADM'
  | 'L'
  | 'A'
  | 'I'
  | 'LIC'
  | 'VAC'
  | 'PER';

interface ShiftGridCell {
  date: string;
  code: ShiftGridCode;
  codes: ShiftGridCode[];
  shift_id: string | null;
  absence_id: string | null;
  status: string | null;
  holiday: boolean;
  additional: boolean;
}

interface ShiftReadinessBlocker {
  code: string;
  label: string;
}

interface ShiftReadiness {
  ready: boolean;
  blockers: ShiftReadinessBlocker[];
}

interface ShiftGridRow {
  employee_id: string;
  employee_name: string;
  position_name: string | null;
  job_profile_name: string | null;
  group_id: string | null;
  group_code: string | null;
  group_name: string | null;
  rotation_start_date: string | null;
  contract_end_date: string | null;
  contract_days_remaining: number | null;
  contract_state: string;
  contract_blocked: boolean;
  shift_ready: boolean;
  shift_blockers: ShiftReadinessBlocker[];
  published_at: string | null;
  cells: ShiftGridCell[];
}

const DEFAULT_SETTINGS: ShiftSettingsInput = {
  smmlv: 1_750_905,
  monthly_hours: 210,
  transport_allowance: 200_000,
  transport_salary_cap_smmlv: 2,
  eps_incapacity_pct: 66.67,
  eps_incapacity_alt_pct: 50,
  arl_pct: 100,
  license_pct: 100,
  employer_first_days: 3,
  employer_first_days_pct: 66.67,
  night_start_time: '19:00',
  night_end_time: '06:00',
  night_surcharge_pct: 35,
  extra_day_pct: 25,
  extra_night_pct: 75,
  sunday_day_pct: 90,
  sunday_night_pct: 125,
  extra_sunday_day_pct: 115,
  extra_sunday_night_pct: 165,
  ensure_minimum_wage: true,
  incapacity_rules: [
    { from_day: 1, to_day: 2, payer: 'Empleador', percentage: 66.67 },
    { from_day: 3, to_day: 90, payer: 'EPS', percentage: 66.67 },
    { from_day: 91, to_day: 180, payer: 'EPS', percentage: 50 },
    { from_day: 181, to_day: 540, payer: 'Fondo de pensiones', percentage: 50 },
    { from_day: 541, to_day: null, payer: 'EPS', percentage: 50 },
  ],
  notes: null,
};

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function timeToMinutes(value: string): number {
  const [hours, minutes] = value.split(':').map(Number);
  return (hours ?? 0) * 60 + (minutes ?? 0);
}

function calculateHours(start: string, end: string, breakMinutes: number): number {
  let minutes = timeToMinutes(end) - timeToMinutes(start);
  if (minutes <= 0) minutes += 24 * 60;
  const net = minutes - breakMinutes;
  if (net <= 0) {
    throw new AppError(
      'bad_request',
      'La pausa no puede ser mayor o igual a la duración del turno',
      400,
    );
  }
  return round(net / 60);
}

function dayDiff(from: string, to: string): number {
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 1;
  return Math.floor((end - start) / 86_400_000) + 1;
}

function dayOffset(from: string, to: string): number {
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 0;
  return Math.floor((end - start) / 86_400_000);
}

function positiveModulo(value: number, divisor: number): number {
  if (divisor <= 0) return 0;
  return ((value % divisor) + divisor) % divisor;
}

function monthStart(month: string): string {
  return `${month}-01`;
}

async function ensureSettings(
  client: PoolClient,
  tenantId: string,
  createIfMissing = true,
): Promise<ShiftSettingsRow> {
  if (createIfMissing) {
    await client.query(
      `INSERT INTO nm.shift_settings (tenant_id)
       VALUES ($1)
       ON CONFLICT (tenant_id) DO NOTHING`,
      [tenantId],
    );
  }
  const result = await client.query<ShiftSettingsRow>(
    `SELECT tenant_id, smmlv::float8, monthly_hours::float8,
            transport_allowance::float8,
            transport_salary_cap_smmlv::float8,
            eps_incapacity_pct::float8, eps_incapacity_alt_pct::float8,
            arl_pct::float8, license_pct::float8,
            employer_first_days, employer_first_days_pct::float8,
            night_start_time::text, night_end_time::text,
            night_surcharge_pct::float8, extra_day_pct::float8,
            extra_night_pct::float8, sunday_day_pct::float8,
            sunday_night_pct::float8, extra_sunday_day_pct::float8,
            extra_sunday_night_pct::float8, ensure_minimum_wage,
            incapacity_rules, notes
       FROM nm.shift_settings
      WHERE tenant_id = $1`,
    [tenantId],
  );
  const row = result.rows[0];
  if (row) return row;
  if (createIfMissing) {
    throw new AppError(
      'internal_error',
      'No se pudo cargar la configuración de turnos',
      500,
    );
  }
  return {
    tenant_id: tenantId,
    ...DEFAULT_SETTINGS,
    incapacity_rules: DEFAULT_SETTINGS.incapacity_rules,
    notes: DEFAULT_SETTINGS.notes ?? null,
  };
}

async function ensureTemplates(
  client: PoolClient,
  tenantId: string,
  userId: string,
): Promise<void> {
  const templates = [
    {
      code: 'OFICINA-8H',
      name: 'Oficina · jornada 8 horas',
      kind: 'oficina',
      start: '08:00',
      end: '17:00',
      breakMinutes: 60,
      hours: 8,
      days: '1,2,3,4,5',
      notes: 'Jornada diurna de oficina con una hora de almuerzo.',
    },
    {
      code: 'OFICINA-6H',
      name: 'Oficina · mañana 6 horas',
      kind: 'oficina',
      start: '07:00',
      end: '13:00',
      breakMinutes: 0,
      hours: 6,
      days: '1,2,3,4,5',
      notes: 'Jornada de mañana de 6 horas, cubre de 07:00 a 13:00.',
    },
    {
      code: 'OFICINA-6H-T',
      name: 'Oficina · tarde 6 horas',
      kind: 'oficina',
      start: '13:00',
      end: '19:00',
      breakMinutes: 0,
      hours: 6,
      days: '1,2,3,4,5',
      notes: 'Jornada de tarde de 6 horas, cubre de 13:00 a 19:00.',
    },
    {
      code: 'OFICINA-12H-N',
      name: 'Oficina · noche 12 horas',
      kind: 'oficina',
      start: '19:00',
      end: '07:00',
      breakMinutes: 0,
      hours: 12,
      days: '1,2,3,4,5,6,7',
      notes: 'Cubre la noche completa de 19:00 a 07:00; incluye recargo nocturno.',
    },
    {
      code: 'ADMIN-8H',
      name: 'Administrativo · jornada fija 8 horas',
      kind: 'administrativo',
      start: '08:00',
      end: '17:00',
      breakMinutes: 60,
      hours: 8,
      days: '1,2,3,4,5',
      notes:
        'Turno administrativo fijo de lunes a viernes, sin recargos. No se programa en festivos y descuenta los días de incapacidad, licencia o permiso.',
    },
  ];

  for (const template of templates) {
    await client.query(
      `INSERT INTO nm.shift_templates
         (tenant_id, code, name, kind, start_time, end_time, break_minutes,
          hours, days_of_week, legal_basis, notes, created_by)
       SELECT $1, $2, $3, $4, $5::time, $6::time, $7, $8, $9,
              'Código Sustantivo del Trabajo y Ley 2101 de 2021', $10, $11
        WHERE NOT EXISTS (
          SELECT 1 FROM nm.shift_templates
           WHERE tenant_id = $1 AND code = $2 AND deleted_at IS NULL
        )
       ON CONFLICT DO NOTHING`,
      [
        tenantId,
        template.code,
        template.name,
        template.kind,
        template.start,
        template.end,
        template.breakMinutes,
        template.hours,
        template.days,
        template.notes,
        userId,
      ],
    );
  }
}

async function ensureGroups(
  client: PoolClient,
  tenantId: string,
): Promise<void> {
  const groups = [
    { code: 'A', name: 'Grupo A', offset: 0, color: '#0047AB' },
    { code: 'B', name: 'Grupo B', offset: 1, color: '#4A85BE' },
    { code: 'C', name: 'Grupo C', offset: 2, color: '#B11226' },
    { code: 'D', name: 'Grupo D', offset: 3, color: '#A8A9AD' },
  ];
  for (const group of groups) {
    await client.query(
      `INSERT INTO nm.shift_groups
         (tenant_id, code, name, sequence, start_offset, color)
       VALUES ($1,$2,$3,'M,T,N,L',$4,$5)
       ON CONFLICT (tenant_id, code) DO NOTHING`,
      [tenantId, group.code, group.name, group.offset, group.color],
    );
  }
}

async function assertContractNotBlocked(
  client: PoolClient,
  employeeId: string,
): Promise<void> {
  const result = await client.query<{ blocked: boolean }>(
    'SELECT app.employee_contract_blocked($1) AS blocked',
    [employeeId],
  );
  if (result.rows[0]?.blocked) {
    throw new AppError(
      'conflict',
      'El colaborador tiene un contrato vencido sin corrección. El cuadro de turnos está bloqueado para este colaborador hasta que Jurídica renueve o corrija el contrato.',
      409,
    );
  }
}

async function assertEmployeeShiftReady(
  client: PoolClient,
  tenantId: string,
  employeeId: string,
): Promise<void> {
  await client.query('SELECT app.refresh_compliance_statuses($1)', [tenantId]);
  const result = await client.query<{ readiness: ShiftReadiness }>(
    'SELECT app.employee_shift_readiness($1, $2) AS readiness',
    [tenantId, employeeId],
  );
  const readiness = result.rows[0]?.readiness;
  if (readiness?.ready) return;

  const labels = (readiness?.blockers ?? [])
    .map((blocker) => blocker.label)
    .slice(0, 4)
    .join('; ');
  throw new AppError(
    'conflict',
    labels
      ? `El colaborador aún no está habilitado para el cuadro de turnos: ${labels}.`
      : 'El colaborador aún no está habilitado para el cuadro de turnos.',
    409,
  );
}

function settingsPayload(input: ShiftSettingsInput): ShiftSettingsInput {
  return {
    ...DEFAULT_SETTINGS,
    ...input,
    notes: input.notes ?? null,
  };
}

export async function getShiftSettings(pool: Pool, actor: ShiftActor) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const settings = await ensureSettings(client, actor.tenantId);
      return { settings };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateShiftSettings(
  pool: Pool,
  actor: ShiftActor,
  input: ShiftSettingsInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const payload = settingsPayload(input);
      const result = await client.query<ShiftSettingsRow>(
        `INSERT INTO nm.shift_settings
           (tenant_id, smmlv, monthly_hours, transport_allowance,
            transport_salary_cap_smmlv,
            eps_incapacity_pct, eps_incapacity_alt_pct, arl_pct, license_pct,
            employer_first_days, employer_first_days_pct,
            night_start_time, night_end_time, night_surcharge_pct,
            extra_day_pct, extra_night_pct, sunday_day_pct, sunday_night_pct,
            extra_sunday_day_pct, extra_sunday_night_pct, ensure_minimum_wage,
            incapacity_rules, notes, updated_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::time,$13::time,$14,
                 $15,$16,$17,$18,$19,$20,$21,$22::jsonb,$23,$24)
         ON CONFLICT (tenant_id) DO UPDATE
           SET smmlv = EXCLUDED.smmlv,
               monthly_hours = EXCLUDED.monthly_hours,
               transport_allowance = EXCLUDED.transport_allowance,
               transport_salary_cap_smmlv = EXCLUDED.transport_salary_cap_smmlv,
               eps_incapacity_pct = EXCLUDED.eps_incapacity_pct,
               eps_incapacity_alt_pct = EXCLUDED.eps_incapacity_alt_pct,
               arl_pct = EXCLUDED.arl_pct,
               license_pct = EXCLUDED.license_pct,
               employer_first_days = EXCLUDED.employer_first_days,
               employer_first_days_pct = EXCLUDED.employer_first_days_pct,
               night_start_time = EXCLUDED.night_start_time,
               night_end_time = EXCLUDED.night_end_time,
               night_surcharge_pct = EXCLUDED.night_surcharge_pct,
               extra_day_pct = EXCLUDED.extra_day_pct,
               extra_night_pct = EXCLUDED.extra_night_pct,
               sunday_day_pct = EXCLUDED.sunday_day_pct,
               sunday_night_pct = EXCLUDED.sunday_night_pct,
               extra_sunday_day_pct = EXCLUDED.extra_sunday_day_pct,
               extra_sunday_night_pct = EXCLUDED.extra_sunday_night_pct,
               ensure_minimum_wage = EXCLUDED.ensure_minimum_wage,
               incapacity_rules = EXCLUDED.incapacity_rules,
               notes = EXCLUDED.notes,
               updated_by = EXCLUDED.updated_by,
               updated_at = now()
         RETURNING tenant_id, smmlv::float8, monthly_hours::float8,
                   transport_allowance::float8,
                   transport_salary_cap_smmlv::float8,
                   eps_incapacity_pct::float8, eps_incapacity_alt_pct::float8,
                   arl_pct::float8, license_pct::float8,
                   employer_first_days, employer_first_days_pct::float8,
                   night_start_time::text, night_end_time::text,
                   night_surcharge_pct::float8, extra_day_pct::float8,
                   extra_night_pct::float8, sunday_day_pct::float8,
                   sunday_night_pct::float8, extra_sunday_day_pct::float8,
                   extra_sunday_night_pct::float8, ensure_minimum_wage,
                   incapacity_rules, notes`,
        [
          actor.tenantId,
          payload.smmlv,
          payload.monthly_hours,
          payload.transport_allowance,
          payload.transport_salary_cap_smmlv,
          payload.eps_incapacity_pct,
          payload.eps_incapacity_alt_pct,
          payload.arl_pct,
          payload.license_pct,
          payload.employer_first_days,
          payload.employer_first_days_pct,
          payload.night_start_time,
          payload.night_end_time,
          payload.night_surcharge_pct,
          payload.extra_day_pct,
          payload.extra_night_pct,
          payload.sunday_day_pct,
          payload.sunday_night_pct,
          payload.extra_sunday_day_pct,
          payload.extra_sunday_night_pct,
          payload.ensure_minimum_wage,
          JSON.stringify(payload.incapacity_rules),
          payload.notes,
          actor.userId,
        ],
      );
      return { settings: result.rows[0]! };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function listShiftTemplates(pool: Pool, actor: ShiftActor) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      await ensureTemplates(client, actor.tenantId, actor.userId);
      const result = await client.query<ShiftTemplateRow>(
        `SELECT id, code, name, kind, start_time::text, end_time::text,
                break_minutes, hours::float8, days_of_week, legal_basis,
                notes, is_active
           FROM nm.shift_templates
          WHERE tenant_id = $1 AND deleted_at IS NULL AND is_active
          ORDER BY kind, hours, name`,
        [actor.tenantId],
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createShiftTemplate(
  pool: Pool,
  actor: ShiftActor,
  input: ShiftTemplateInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const hours = calculateHours(input.start_time, input.end_time, input.break_minutes);
      const result = await client.query<{ id: string }>(
        `INSERT INTO nm.shift_templates
           (tenant_id, code, name, kind, start_time, end_time, break_minutes,
            hours, days_of_week, legal_basis, notes, created_by)
         VALUES ($1,$2,$3,$4,$5::time,$6::time,$7,$8,$9,$10,$11,$12)
         RETURNING id`,
        [
          actor.tenantId,
          input.code,
          input.name,
          input.kind,
          input.start_time,
          input.end_time,
          input.break_minutes,
          hours,
          input.days_of_week,
          input.legal_basis ?? null,
          input.notes ?? null,
          actor.userId,
        ],
      );
      return { id: result.rows[0]!.id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

function isNightMinute(
  minute: number,
  nightStart: string,
  nightEnd: string,
): boolean {
  const start = timeToMinutes(nightStart);
  const end = timeToMinutes(nightEnd);
  if (start === end) return true;
  if (start < end) return minute >= start && minute < end;
  return minute >= start || minute < end;
}

function splitNightMinutes(
  start: string,
  end: string,
  nightStart: string,
  nightEnd: string,
): { total: number; night: number; day: number } {
  let total = timeToMinutes(end) - timeToMinutes(start);
  if (total <= 0) total += 24 * 60;
  let night = 0;
  for (let offset = 0; offset < total; offset += 1) {
    const minute = (timeToMinutes(start) + offset) % (24 * 60);
    if (isNightMinute(minute, nightStart, nightEnd)) night += 1;
  }
  return { total, night, day: total - night };
}

function resolvePayment(
  row: ShiftRow,
  settings: ShiftSettingsRow,
): {
  rule: string | null;
  percentage: number;
  payer: string;
  dayNumber: number | null;
} {
  // SOAT y calamidad se registran como ausencia, pero no tienen una regla de
  // pago automática: nómina define el tratamiento del caso.
  const absenceStatus = ['incapacidad', 'licencia', 'vacaciones', 'permiso'].includes(
    row.status,
  );
  if (!absenceStatus) {
    return { rule: null, percentage: 100, payer: 'Empleador', dayNumber: null };
  }

  const dayNumber = row.request_start_date
    ? dayDiff(row.request_start_date, row.shift_date)
    : null;
  const rule = row.payment_rule;

  if (rule === 'arl_100') {
    return { rule, percentage: settings.arl_pct, payer: 'ARL', dayNumber };
  }
  if (rule === 'license_100') {
    return { rule, percentage: settings.license_pct, payer: 'Licencia', dayNumber };
  }
  if (rule === 'license_unpaid') {
    return { rule, percentage: 0, payer: 'No remunerada', dayNumber };
  }

  const applicable = [...settings.incapacity_rules]
    .sort((a, b) => a.from_day - b.from_day)
    .find(
      (item) =>
        dayNumber !== null &&
        dayNumber >= item.from_day &&
        (item.to_day === null || dayNumber <= item.to_day),
    );
  if (applicable) {
    return {
      rule,
      percentage: applicable.percentage,
      payer: applicable.payer,
      dayNumber,
    };
  }

  if (rule === 'eps_50') {
    return {
      rule,
      percentage: settings.eps_incapacity_alt_pct,
      payer: 'EPS',
      dayNumber,
    };
  }
  if (rule === 'eps_66') {
    return {
      rule,
      percentage: settings.eps_incapacity_pct,
      payer: 'EPS',
      dayNumber,
    };
  }

  return {
    rule,
    percentage: row.payment_percentage ?? 0,
    payer: 'Sin regla',
    dayNumber,
  };
}

function settleShift(row: ShiftRow, settings: ShiftSettingsRow) {
  const originalSalary = row.salary ?? 0;
  const salary =
    settings.ensure_minimum_wage && originalSalary > 0
      ? Math.max(originalSalary, settings.smmlv)
      : originalSalary;
  const hourlyRate =
    salary > 0 && settings.monthly_hours > 0
      ? salary / settings.monthly_hours
      : 0;
  const absence = [
    'incapacidad',
    'licencia',
    'vacaciones',
    'permiso',
    'soat',
    'calamidad',
  ].includes(row.status);

  const ordinarySplit = splitNightMinutes(
    row.start_time,
    row.end_time,
    settings.night_start_time,
    settings.night_end_time,
  );
  const ordinaryNightHours =
    ordinarySplit.total > 0
      ? (row.hours * ordinarySplit.night) / ordinarySplit.total
      : 0;
  const ordinaryDayHours = row.hours - ordinaryNightHours;

  const extraStartMinutes = timeToMinutes(row.end_time);
  const extraTotalMinutes = Math.round((row.extra_hours ?? 0) * 60);
  let extraNightMinutes = 0;
  for (let offset = 0; offset < extraTotalMinutes; offset += 1) {
    const minute = (extraStartMinutes + offset) % (24 * 60);
    if (isNightMinute(minute, settings.night_start_time, settings.night_end_time)) {
      extraNightMinutes += 1;
    }
  }
  const extraNightHours =
    extraTotalMinutes > 0
      ? ((row.extra_hours ?? 0) * extraNightMinutes) / extraTotalMinutes
      : 0;
  const extraDayHours = Math.max((row.extra_hours ?? 0) - extraNightHours, 0);

  const sunday =
    new Date(`${row.shift_date}T00:00:00Z`).getUTCDay() === 0;
  const weekday = new Date(`${row.shift_date}T00:00:00Z`).getUTCDay();
  const holiday =
    Boolean(row.is_holiday) || sunday || isColombianHoliday(row.shift_date);
  const administrative =
    row.shift_kind === 'administrativo' && !row.is_additional;
  const administrativeSaturday =
    row.shift_kind === 'administrativo' &&
    row.is_additional &&
    weekday === 6 &&
    !holiday;
  const dayFactor = administrative
    ? 1
    : holiday
      ? 1 + settings.sunday_day_pct / 100
      : administrativeSaturday
        ? 1 + settings.extra_day_pct / 100
        : 1;
  const nightFactor = administrative
    ? 1
    : holiday
      ? 1 + settings.sunday_night_pct / 100
      : administrativeSaturday
        ? 1 + settings.extra_night_pct / 100
        : 1 + settings.night_surcharge_pct / 100;
  const extraDayFactor = administrative
    ? 1
    : holiday
      ? 1 + settings.extra_sunday_day_pct / 100
      : 1 + settings.extra_day_pct / 100;
  const extraNightFactor = administrative
    ? 1
    : holiday
      ? 1 + settings.extra_sunday_night_pct / 100
      : 1 + settings.extra_night_pct / 100;

  const regularDayHours = holiday ? 0 : ordinaryDayHours;
  const regularNightHours = holiday ? 0 : ordinaryNightHours;
  const holidayDayHours = holiday ? ordinaryDayHours : 0;
  const holidayNightHours = holiday ? ordinaryNightHours : 0;
  const regularDayPay = hourlyRate * regularDayHours * dayFactor;
  const regularNightPay = hourlyRate * regularNightHours * nightFactor;
  const holidayDayPay = hourlyRate * holidayDayHours * dayFactor;
  const holidayNightPay = hourlyRate * holidayNightHours * nightFactor;
  const nightSurcharge =
    regularNightHours * hourlyRate * (nightFactor - 1);
  const holidayDaySurcharge =
    holidayDayHours * hourlyRate * (dayFactor - 1);
  const holidayNightSurcharge =
    holidayNightHours * hourlyRate * (nightFactor - 1);
  const holidaySurcharge = holidayDaySurcharge + holidayNightSurcharge;
  const ordinaryPay =
    regularDayPay + regularNightPay + holidayDayPay + holidayNightPay;
  const extraRegularDayHours = holiday ? 0 : extraDayHours;
  const extraRegularNightHours = holiday ? 0 : extraNightHours;
  const extraHolidayDayHours = holiday ? extraDayHours : 0;
  const extraHolidayNightHours = holiday ? extraNightHours : 0;
  const extraRegularDayPay = absence
    ? 0
    : hourlyRate * extraRegularDayHours * extraDayFactor;
  const extraRegularNightPay = absence
    ? 0
    : hourlyRate * extraRegularNightHours * extraNightFactor;
  const extraHolidayDayPay = absence
    ? 0
    : hourlyRate * extraHolidayDayHours * extraDayFactor;
  const extraHolidayNightPay = absence
    ? 0
    : hourlyRate * extraHolidayNightHours * extraNightFactor;
  const extraRegularDaySurcharge = absence
    ? 0
    : extraRegularDayHours * hourlyRate * (extraDayFactor - 1);
  const extraRegularNightSurcharge = absence
    ? 0
    : extraRegularNightHours * hourlyRate * (extraNightFactor - 1);
  const extraHolidayDaySurcharge = absence
    ? 0
    : extraHolidayDayHours * hourlyRate * (extraDayFactor - 1);
  const extraHolidayNightSurcharge = absence
    ? 0
    : extraHolidayNightHours * hourlyRate * (extraNightFactor - 1);
  const extraDayPay = extraRegularDayPay + extraHolidayDayPay;
  const extraNightPay = extraRegularNightPay + extraHolidayNightPay;
  const extraPay = extraDayPay + extraNightPay;
  const basePay = ordinaryPay + extraPay;
  const payment = resolvePayment(row, settings);
  let paid = basePay * (payment.percentage / 100);
  const minimumDaily = settings.smmlv / 30;
  const minimumFloor =
    settings.ensure_minimum_wage && !absence && originalSalary > 0
      ? minimumDaily * (row.hours / 8)
      : 0;
  const minimumWageFloorApplied = minimumFloor > 0 && paid < minimumFloor;
  if (minimumWageFloorApplied) {
    paid = minimumFloor;
  }

  const transportEligible =
    !absence &&
    originalSalary > 0 &&
    originalSalary <= settings.smmlv * settings.transport_salary_cap_smmlv;
  const transportAllowance = transportEligible
    ? settings.transport_allowance / 30
    : 0;

  return {
    salary: round(originalSalary),
    hourly_rate: round(hourlyRate),
    base_pay: round(basePay),
    ordinary_pay: round(ordinaryPay),
    extra_pay: round(extraPay),
    day_hours: round(ordinaryDayHours),
    night_hours: round(ordinaryNightHours),
    regular_day_hours: round(regularDayHours),
    regular_night_hours: round(regularNightHours),
    holiday_day_hours: round(holidayDayHours),
    holiday_night_hours: round(holidayNightHours),
    regular_day_pay: round(regularDayPay),
    regular_night_pay: round(regularNightPay),
    holiday_day_pay: round(holidayDayPay),
    holiday_night_pay: round(holidayNightPay),
    night_surcharge: round(nightSurcharge),
    holiday_day_surcharge: round(holidayDaySurcharge),
    holiday_night_surcharge: round(holidayNightSurcharge),
    holiday_surcharge: round(holidaySurcharge),
    extra_day_hours: round(extraDayHours),
    extra_night_hours: round(extraNightHours),
    extra_regular_day_hours: round(extraRegularDayHours),
    extra_regular_night_hours: round(extraRegularNightHours),
    extra_holiday_day_hours: round(extraHolidayDayHours),
    extra_holiday_night_hours: round(extraHolidayNightHours),
    extra_regular_day_pay: round(extraRegularDayPay),
    extra_regular_night_pay: round(extraRegularNightPay),
    extra_holiday_day_pay: round(extraHolidayDayPay),
    extra_holiday_night_pay: round(extraHolidayNightPay),
    extra_regular_day_surcharge: round(extraRegularDaySurcharge),
    extra_regular_night_surcharge: round(extraRegularNightSurcharge),
    extra_holiday_day_surcharge: round(extraHolidayDaySurcharge),
    extra_holiday_night_surcharge: round(extraHolidayNightSurcharge),
    extra_day_pay: round(extraDayPay),
    extra_night_pay: round(extraNightPay),
    holiday,
    payment_rule: payment.rule,
    payment_percentage: round(payment.percentage),
    payer: payment.payer,
    day_number: payment.dayNumber,
    minimum_wage_floor_applied: minimumWageFloorApplied,
    transport_allowance: round(transportAllowance),
    estimated_pay: round(paid + transportAllowance),
    absence,
  };
}

export async function listShiftBoard(
  pool: Pool,
  actor: ShiftActor,
  date?: string,
  areaId?: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const settings = await ensureSettings(client, actor.tenantId);
      await ensureTemplates(client, actor.tenantId, actor.userId);

      const params: unknown[] = [actor.tenantId];
      const where = ['s.tenant_id = $1', 's.deleted_at IS NULL'];
      if (date) {
        params.push(date);
        where.push(`s.shift_date = $${params.length}`);
      }
      if (areaId) {
        params.push(areaId);
        where.push(`e.area_id = $${params.length}`);
      }

      const result = await client.query<ShiftRow>(
        `SELECT s.id, s.employee_id,
                trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
                s.site_id, s.shift_date::text, s.start_time::text, s.end_time::text,
                s.status, s.notes, s.template_id,
                t.name AS template_name, t.code AS template_code,
                s.hours::float8, s.break_minutes, s.shift_kind,
                s.absence_request_id, s.absence_type,
                s.is_holiday, s.is_additional, s.extra_hours::float8,
                contract.base_salary_cop::float8 AS salary,
                er.payment_rule, er.payment_percentage::float8,
                er.incapacity_origin, er.start_date::text AS request_start_date
           FROM nm.shift_assignments s
           JOIN hr.employees e ON e.id = s.employee_id
           LEFT JOIN nm.shift_templates t ON t.id = s.template_id
           LEFT JOIN LATERAL (
             SELECT c.base_salary_cop
               FROM hr.contracts c
              WHERE c.tenant_id = s.tenant_id
                AND c.employee_id = s.employee_id
                AND c.deleted_at IS NULL
                AND c.status = 'active'
              ORDER BY c.start_date DESC, c.created_at DESC
              LIMIT 1
           ) contract ON true
           LEFT JOIN hr.employee_requests er ON er.id = s.absence_request_id
          WHERE ${where.join(' AND ')}
          ORDER BY s.shift_date, s.start_time, e.first_name`,
        params,
      );

      const absences = date
        ? await client.query<AbsenceRow>(
            `SELECT er.id, er.employee_id,
                    trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
                    er.request_type::text, er.start_date::text, er.end_date::text,
                    er.payment_rule, er.payment_percentage::float8,
                    er.incapacity_origin
               FROM hr.employee_requests er
               JOIN hr.employees e ON e.id = er.employee_id
              WHERE er.tenant_id = $1
                AND er.deleted_at IS NULL
                AND er.status = 'approved'
                AND er.request_type IN ('incapacidad', 'licencia', 'vacaciones', 'permiso', 'soat', 'calamidad')
                AND $2::date BETWEEN er.start_date AND COALESCE(er.end_date, er.start_date)
                AND ($3::uuid IS NULL OR e.area_id = $3::uuid)
              ORDER BY e.first_name, e.last_name`,
            [actor.tenantId, date, areaId ?? null],
          )
        : { rows: [] };

      const items = result.rows.map((row) => ({
        ...row,
        ...settleShift(row, settings),
        start_time: row.start_time.slice(0, 5),
        end_time: row.end_time.slice(0, 5),
      }));

      return {
        settings,
        items,
        absences: absences.rows,
        summary: {
          shifts: items.length,
          hours: round(items.reduce((total, item) => total + item.hours, 0)),
          transport_total: round(
            items.reduce((total, item) => total + item.transport_allowance, 0),
          ),
          estimated_total: round(
            items.reduce((total, item) => total + item.estimated_pay, 0),
          ),
          absences: absences.rows.length,
        },
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function assignShift(
  pool: Pool,
  actor: ShiftActor,
  input: ShiftAssignmentInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const employee = await client.query<{ id: string; site_id: string }>(
        `SELECT id, site_id FROM hr.employees
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [input.employee_id, actor.tenantId],
      );
      if (employee.rowCount === 0) {
        throw new AppError('bad_request', 'El colaborador no existe', 400);
      }
      await assertContractNotBlocked(client, input.employee_id);

      const absence = await client.query<{ id: string; request_type: string }>(
        `SELECT id, request_type::text
           FROM hr.employee_requests
          WHERE tenant_id = $1
            AND employee_id = $2
            AND deleted_at IS NULL
            AND status = 'approved'
            AND request_type IN ('incapacidad', 'licencia', 'vacaciones', 'permiso', 'soat', 'calamidad')
            AND $3::date BETWEEN start_date AND COALESCE(end_date, start_date)
          LIMIT 1`,
        [actor.tenantId, input.employee_id, input.shift_date],
      );
      if (absence.rowCount && absence.rows[0]) {
        throw new AppError(
          'conflict',
          `El colaborador tiene una ${absence.rows[0].request_type} aprobada para esa fecha. El cuadro de turnos ya está afectado.`,
          409,
        );
      }

      await client.query('SELECT app.refresh_compliance_statuses($1)', [actor.tenantId]);
      const blocked = await client.query<{ blocked: boolean }>(
        'SELECT app.employee_has_blocked_documents($1,$2) AS blocked',
        [actor.tenantId, input.employee_id],
      );
      if (blocked.rows[0]?.blocked) {
        throw new AppError(
          'conflict',
          'El colaborador tiene documentos vencidos. El responsable del área debe desbloquear el cronómetro antes de asignar turnos.',
          409,
        );
      }
      await assertEmployeeShiftReady(client, actor.tenantId, input.employee_id);

      let startTime = input.start_time;
      let endTime = input.end_time;
      let breakMinutes = input.break_minutes ?? 0;
      let shiftKind: string = input.shift_kind ?? 'oficina';
      let templateId = input.template_id ?? null;

      if (templateId) {
        const template = await client.query<{
          start_time: string;
          end_time: string;
          break_minutes: number;
          shift_kind: string;
        }>(
          `SELECT start_time::text, end_time::text, break_minutes, kind AS shift_kind
             FROM nm.shift_templates
            WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL AND is_active`,
          [templateId, actor.tenantId],
        );
        const row = template.rows[0];
        if (!row) {
          throw new AppError('bad_request', 'La plantilla de turno no existe', 400);
        }
        startTime = row.start_time.slice(0, 5);
        endTime = row.end_time.slice(0, 5);
        breakMinutes = row.break_minutes;
        shiftKind = row.shift_kind;
      } else {
        templateId = null;
      }

      const hours = calculateHours(startTime, endTime, breakMinutes);

      if (shiftKind === 'administrativo') {
        const weekday = new Date(`${input.shift_date}T00:00:00Z`).getUTCDay();
        const holiday =
          input.is_holiday ||
          isColombianHoliday(input.shift_date) ||
          weekday === 0;
        if (input.is_additional) {
          const isWeekend = weekday === 0 || weekday === 6;
          if (!isWeekend && !holiday) {
            throw new AppError(
              'bad_request',
              'El turno administrativo adicional solo se programa sábados, domingos o festivos',
              400,
            );
          }
        } else {
          if (weekday === 0 || weekday === 6) {
            throw new AppError(
              'bad_request',
              'El turno administrativo solo se programa de lunes a viernes',
              400,
            );
          }
          if (holiday) {
            throw new AppError(
              'bad_request',
              'El turno administrativo no se programa en festivos',
              400,
            );
          }
        }
        if ((input.extra_hours ?? 0) > 0) {
          throw new AppError(
            'bad_request',
            'El turno administrativo es fijo y no genera horas extra ni recargos',
            400,
          );
        }
      }

      const result = await client.query<{ id: string }>(
        `INSERT INTO nm.shift_assignments
           (tenant_id, employee_id, site_id, shift_date, start_time, end_time,
            status, notes, template_id, hours, break_minutes, shift_kind,
            is_holiday, is_additional, extra_hours, created_by)
         VALUES ($1,$2,$3,$4,$5::time,$6::time,'scheduled',$7,$8,$9,$10,$11,
                 $12,$13,$14,$15)
         RETURNING id`,
        [
          actor.tenantId,
          input.employee_id,
          input.site_id ?? employee.rows[0]!.site_id,
          input.shift_date,
          startTime,
          endTime,
          input.notes ?? null,
          templateId,
          hours,
          breakMinutes,
          shiftKind,
          input.is_holiday ?? false,
          input.is_additional ?? false,
          input.extra_hours ?? 0,
          actor.userId,
        ],
      );
      const shiftMonth = input.shift_date.slice(0, 7);
      await clearEmployeePublication(
        client,
        actor.tenantId,
        input.employee_id,
        shiftMonth,
      );
      await clearEmployeePayrollAcceptance(
        client,
        actor.tenantId,
        input.employee_id,
        shiftMonth,
      );
      return { id: result.rows[0]!.id, hours };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

function monthBounds(month: string): {
  start: string;
  end: string;
  days: string[];
} {
  const [yearPart, monthPart] = month.split('-').map(Number);
  const year = yearPart ?? 0;
  const monthNumber = monthPart ?? 1;
  const start = new Date(Date.UTC(year, monthNumber - 1, 1));
  const end = new Date(Date.UTC(year, monthNumber, 0));
  const days: string[] = [];
  for (let day = 1; day <= end.getUTCDate(); day += 1) {
    days.push(
      new Date(Date.UTC(year, monthNumber - 1, day))
        .toISOString()
        .slice(0, 10),
    );
  }
  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
    days,
  };
}

function templateCodeForSequence(code: string): string | null {
  if (code === 'M') return 'OFICINA-6H';
  if (code === 'T') return 'OFICINA-6H-T';
  if (code === 'N') return 'OFICINA-12H-N';
  return null;
}

function shiftGridCode(shift: {
  template_code: string | null;
  start_time: string;
  shift_kind: string;
}): 'M' | 'T' | 'N' | 'ADM' {
  if (shift.shift_kind === 'administrativo') return 'ADM';
  if (shift.template_code === 'OFICINA-6H') return 'M';
  if (shift.template_code === 'OFICINA-6H-T') return 'T';
  if (shift.template_code === 'OFICINA-12H-N') return 'N';
  const hour = Number(shift.start_time.slice(0, 2));
  return hour < 12 ? 'M' : hour < 19 ? 'T' : 'N';
}

export async function listShiftGroups(pool: Pool, actor: ShiftActor) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      await ensureGroups(client, actor.tenantId);
      const result = await client.query<ShiftGroupRow>(
        `SELECT g.id, g.code, g.name, g.sequence, g.start_offset, g.color,
                count(gm.id)::int AS member_count
           FROM nm.shift_groups g
           LEFT JOIN nm.shift_group_members gm
             ON gm.group_id = g.id AND gm.tenant_id = g.tenant_id
          WHERE g.tenant_id = $1
          GROUP BY g.id
          ORDER BY g.code`,
        [actor.tenantId],
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function autoAssignShiftGroups(
  pool: Pool,
  actor: ShiftActor,
  areaId?: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      await ensureGroups(client, actor.tenantId);
      if (areaId) {
        const area = await client.query(
          `SELECT 1 FROM core.areas
            WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
          [areaId, actor.tenantId],
        );
        if (area.rowCount === 0) {
          throw new AppError('not_found', 'Área no encontrada', 404);
        }
      }
      const groups = await client.query<{ id: string; code: string }>(
        `SELECT id, code FROM nm.shift_groups
          WHERE tenant_id = $1 ORDER BY code`,
        [actor.tenantId],
      );
      const employees = await client.query<{ id: string }>(
        `SELECT id FROM hr.employees
          WHERE tenant_id = $1
            AND deleted_at IS NULL
            AND employment_status NOT IN ('terminated', 'inactive')
            AND ($2::uuid IS NULL OR area_id = $2::uuid)
          ORDER BY first_name, last_name`,
        [actor.tenantId, areaId ?? null],
      );
      if (groups.rows.length === 0) {
        throw new AppError('bad_request', 'No hay grupos de turno configurados', 400);
      }
      if (areaId) {
        await client.query(
          `DELETE FROM nm.shift_group_members gm
            USING hr.employees e
            WHERE gm.tenant_id = $1
              AND gm.employee_id = e.id
              AND e.area_id = $2`,
          [actor.tenantId, areaId],
        );
      } else {
        await client.query(
          `DELETE FROM nm.shift_group_members WHERE tenant_id = $1`,
          [actor.tenantId],
        );
      }
      let assigned = 0;
      for (let index = 0; index < employees.rows.length; index += 1) {
        const group = groups.rows[index % groups.rows.length]!;
        await client.query(
          `INSERT INTO nm.shift_group_members (tenant_id, group_id, employee_id)
           VALUES ($1,$2,$3)
           ON CONFLICT (tenant_id, employee_id) DO UPDATE
             SET group_id = EXCLUDED.group_id`,
          [actor.tenantId, group.id, employees.rows[index]!.id],
        );
        assigned += 1;
      }
      return { assigned, groups: groups.rows.length, area_id: areaId ?? null };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function assignShiftGroup(
  pool: Pool,
  actor: ShiftActor,
  input: ShiftGroupAssignInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const employee = await client.query(
        `SELECT 1 FROM hr.employees
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [input.employee_id, actor.tenantId],
      );
      if (employee.rowCount === 0) {
        throw new AppError('not_found', 'Colaborador no encontrado', 404);
      }
      const group = await client.query(
        `SELECT 1 FROM nm.shift_groups
          WHERE id = $1 AND tenant_id = $2`,
        [input.group_id, actor.tenantId],
      );
      if (group.rowCount === 0) {
        throw new AppError('not_found', 'Grupo de turno no encontrado', 404);
      }
      await client.query(
        `INSERT INTO nm.shift_group_members
           (tenant_id, group_id, employee_id, rotation_start_date)
         VALUES ($1, $2, $3, coalesce($4::date, date_trunc('month', current_date)::date))
         ON CONFLICT (tenant_id, employee_id) DO UPDATE
           SET group_id = EXCLUDED.group_id,
               rotation_start_date = EXCLUDED.rotation_start_date`,
        [
          actor.tenantId,
          input.group_id,
          input.employee_id,
          input.rotation_start_date ?? null,
        ],
      );
      return { ok: true };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

interface ShiftGroupSequenceRow {
  id: string;
  code: string;
  sequence: string;
  start_offset: number;
}

async function clearEmployeePayrollAcceptance(
  client: PoolClient,
  tenantId: string,
  employeeId: string,
  month: string,
): Promise<void> {
  await client.query(
    `DELETE FROM nm.payroll_acceptances
      WHERE tenant_id = $1
        AND employee_id = $2
        AND month = $3::date`,
    [tenantId, employeeId, monthStart(month)],
  );
}

async function clearEmployeePublication(
  client: PoolClient,
  tenantId: string,
  employeeId: string,
  month: string,
): Promise<void> {
  await client.query(
    `DELETE FROM nm.shift_board_publications p
      USING hr.employees e
      WHERE p.tenant_id = $1
        AND p.month = $2::date
        AND e.id = $3
        AND e.tenant_id = p.tenant_id
        AND (
          (p.scope = 'employee' AND p.employee_id = e.id)
          OR (p.scope = 'area' AND p.area_id = e.area_id)
        )`,
    [tenantId, monthStart(month), employeeId],
  );
}

async function loadSequenceGroup(
  client: PoolClient,
  tenantId: string,
  employeeId: string,
  groupId?: string,
): Promise<ShiftGroupSequenceRow> {
  const result = groupId
    ? await client.query<ShiftGroupSequenceRow>(
        `SELECT id, code, sequence, start_offset
           FROM nm.shift_groups
          WHERE id = $1 AND tenant_id = $2`,
        [groupId, tenantId],
      )
    : await client.query<ShiftGroupSequenceRow>(
        `SELECT g.id, g.code, g.sequence, g.start_offset
           FROM nm.shift_group_members gm
           JOIN nm.shift_groups g ON g.id = gm.group_id
          WHERE gm.tenant_id = $1 AND gm.employee_id = $2`,
        [tenantId, employeeId],
      );
  const group = result.rows[0];
  if (!group) {
    throw new AppError(
      'bad_request',
      'Asigna primero el colaborador a un grupo de rotación',
      400,
    );
  }
  return group;
}

async function fillEmployeeSequence(
  client: PoolClient,
  actor: ShiftActor,
  employeeId: string,
  month: string,
  options: {
    groupId?: string;
    replaceGenerated: boolean;
  },
) {
  await assertContractNotBlocked(client, employeeId);
  await assertEmployeeShiftReady(client, actor.tenantId, employeeId);

  const group = await loadSequenceGroup(
    client,
    actor.tenantId,
    employeeId,
    options.groupId,
  );
  const anchorResult = await client.query<{ rotation_start_date: string | null }>(
    `SELECT rotation_start_date::text
       FROM nm.shift_group_members
      WHERE tenant_id = $1 AND employee_id = $2
      LIMIT 1`,
    [actor.tenantId, employeeId],
  );
  const anchor =
    anchorResult.rows[0]?.rotation_start_date ?? monthStart(month);
  const { start, end, days } = monthBounds(month);
  const templates = await client.query<{
    id: string;
    code: string;
    start_time: string;
    end_time: string;
    break_minutes: number;
    hours: number;
    kind: string;
  }>(
    `SELECT id, code, start_time::text, end_time::text, break_minutes,
            hours::float8, kind
       FROM nm.shift_templates
      WHERE tenant_id = $1
        AND code = ANY($2::text[])
        AND deleted_at IS NULL
        AND is_active`,
    [actor.tenantId, ['OFICINA-6H', 'OFICINA-6H-T', 'OFICINA-12H-N']],
  );
  const templateByCode = new Map(templates.rows.map((row) => [row.code, row]));

  const absences = await client.query<{
    start_date: string;
    end_date: string | null;
  }>(
    `SELECT start_date::text, end_date::text
       FROM hr.employee_requests
      WHERE tenant_id = $1
        AND employee_id = $2
        AND deleted_at IS NULL
        AND status = 'approved'
        AND request_type IN ('incapacidad', 'licencia', 'vacaciones', 'permiso', 'soat', 'calamidad')
        AND start_date <= $4::date
        AND COALESCE(end_date, start_date) >= $3::date`,
    [actor.tenantId, employeeId, start, end],
  );
  const absenceDates = new Set<string>();
  for (const absence of absences.rows) {
    const absenceStart = absence.start_date;
    const absenceEnd = absence.end_date ?? absence.start_date;
    for (const date of days) {
      if (date >= absenceStart && date <= absenceEnd) {
        absenceDates.add(date);
      }
    }
  }

  let replaced = 0;
  if (options.replaceGenerated) {
    const deleted = await client.query(
      `UPDATE nm.shift_assignments
          SET deleted_at = now(), updated_at = now()
        WHERE tenant_id = $1
          AND employee_id = $2
          AND shift_date BETWEEN $3::date AND $4::date
          AND deleted_at IS NULL
          AND is_additional = false
          AND (
            notes LIKE 'Secuencia %'
            OR notes LIKE 'Administrativo %'
          )`,
      [actor.tenantId, employeeId, start, end],
    );
    replaced = deleted.rowCount ?? 0;
  }

  const existing = await client.query<{ shift_date: string }>(
    `SELECT shift_date::text
       FROM nm.shift_assignments
      WHERE tenant_id = $1
        AND employee_id = $2
        AND shift_date BETWEEN $3::date AND $4::date
        AND deleted_at IS NULL
        AND is_additional = false`,
    [actor.tenantId, employeeId, start, end],
  );
  const existingDates = new Set(existing.rows.map((row) => row.shift_date));
  const sequence = group.sequence
    .split(',')
    .map((code) => code.trim().toUpperCase())
    .filter(Boolean);

  let created = 0;
  let skipped = 0;
  for (const date of days) {
    if (absenceDates.has(date) || existingDates.has(date)) {
      skipped += 1;
      continue;
    }
    const code =
      sequence[
        positiveModulo(
          dayOffset(anchor, date) + group.start_offset,
          sequence.length,
        )
      ];
    if (!code || code === 'L') {
      skipped += 1;
      continue;
    }
    const templateCode = templateCodeForSequence(code);
    const template = templateCode ? templateByCode.get(templateCode) : null;
    if (!template) {
      skipped += 1;
      continue;
    }
    const hours = calculateHours(
      template.start_time.slice(0, 5),
      template.end_time.slice(0, 5),
      template.break_minutes,
    );
    const inserted = await client.query(
      `INSERT INTO nm.shift_assignments
         (tenant_id, employee_id, shift_date, start_time, end_time,
          status, notes, template_id, hours, break_minutes, shift_kind,
          created_by)
       VALUES ($1,$2,$3::date,$4::time,$5::time,'scheduled',$6,$7,$8,$9,'oficina',$10)
       ON CONFLICT DO NOTHING`,
      [
        actor.tenantId,
        employeeId,
        date,
        template.start_time.slice(0, 5),
        template.end_time.slice(0, 5),
        `Secuencia ${group.code} ${month}`,
        template.id,
        hours,
        template.break_minutes,
        actor.userId,
      ],
    );
    if (inserted.rowCount) {
      created += 1;
    } else {
      skipped += 1;
    }
  }

  if (created > 0 || replaced > 0) {
    await clearEmployeePublication(client, actor.tenantId, employeeId, month);
    await clearEmployeePayrollAcceptance(
      client,
      actor.tenantId,
      employeeId,
      month,
    );
  }

  return {
    group: group.code,
    created,
    skipped,
    replaced,
    days: days.length,
    anchor,
  };
}

export async function fillShiftSequence(
  pool: Pool,
  actor: ShiftActor,
  input: ShiftSequenceFillInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      await ensureGroups(client, actor.tenantId);
      await ensureTemplates(client, actor.tenantId, actor.userId);
      return fillEmployeeSequence(
        client,
        actor,
        input.employee_id,
        input.month,
        {
          groupId: input.group_id,
          replaceGenerated: input.replace_generated,
        },
      );
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function fillAreaShiftSequences(
  pool: Pool,
  actor: ShiftActor,
  input: ShiftAreaSequenceFillInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      await ensureGroups(client, actor.tenantId);
      await ensureTemplates(client, actor.tenantId, actor.userId);
      const area = await client.query<{ id: string }>(
        `SELECT id FROM core.areas
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [input.area_id, actor.tenantId],
      );
      if (area.rowCount === 0) {
        throw new AppError('not_found', 'Área no encontrada', 404);
      }

      const employees = await client.query<{ id: string }>(
        `SELECT e.id
           FROM hr.employees e
           JOIN nm.shift_group_members gm
             ON gm.employee_id = e.id AND gm.tenant_id = e.tenant_id
          WHERE e.tenant_id = $1
            AND e.area_id = $2
            AND e.deleted_at IS NULL
            AND e.employment_status NOT IN ('terminated', 'inactive')
            AND (app.employee_shift_readiness(e.tenant_id, e.id)->>'ready')::boolean
            AND NOT app.employee_contract_blocked(e.id)
          ORDER BY e.first_name, e.last_name`,
        [actor.tenantId, input.area_id],
      );

      let created = 0;
      let skipped = 0;
      let replaced = 0;
      for (const employee of employees.rows) {
        const result = await fillEmployeeSequence(
          client,
          actor,
          employee.id,
          input.month,
          { replaceGenerated: input.replace_generated },
        );
        created += result.created;
        skipped += result.skipped;
        replaced += result.replaced;
      }

      return {
        area_id: input.area_id,
        month: input.month,
        employees: employees.rows.length,
        created,
        skipped,
        replaced,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateShiftGroup(
  pool: Pool,
  actor: ShiftActor,
  groupId: string,
  input: ShiftGroupUpdateInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const updated = await client.query<ShiftGroupSequenceRow>(
        `UPDATE nm.shift_groups
            SET name = coalesce($1, name),
                sequence = coalesce($2, sequence),
                start_offset = coalesce($3, start_offset),
                updated_at = now()
          WHERE id = $4 AND tenant_id = $5
          RETURNING id, code, sequence, start_offset`,
        [
          input.name ?? null,
          input.sequence ?? null,
          input.start_offset ?? null,
          groupId,
          actor.tenantId,
        ],
      );
      const group = updated.rows[0];
      if (!group) {
        throw new AppError('not_found', 'Grupo de turno no encontrado', 404);
      }
      return group;
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function publishShiftBoard(
  pool: Pool,
  actor: ShiftActor,
  input: ShiftPublicationInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      if (input.employee_id) {
        const employee = await client.query<{ id: string }>(
          `SELECT id FROM hr.employees
            WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
          [input.employee_id, actor.tenantId],
        );
        if (employee.rowCount === 0) {
          throw new AppError('not_found', 'Colaborador no encontrado', 404);
        }
      } else if (input.area_id) {
        const area = await client.query<{ id: string }>(
          `SELECT id FROM core.areas
            WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
          [input.area_id, actor.tenantId],
        );
        if (area.rowCount === 0) {
          throw new AppError('not_found', 'Área no encontrada', 404);
        }
      }

      const scope = input.employee_id ? 'employee' : 'area';
      await client.query(
        `DELETE FROM nm.shift_board_publications
          WHERE tenant_id = $1
            AND month = $2::date
            AND (
              (scope = 'employee' AND employee_id = $3)
              OR (scope = 'area' AND area_id = $4)
            )`,
        [
          actor.tenantId,
          monthStart(input.month),
          input.employee_id ?? null,
          input.area_id ?? null,
        ],
      );
      const inserted = await client.query<{
        id: string;
        published_at: string;
      }>(
        `INSERT INTO nm.shift_board_publications
           (tenant_id, month, scope, employee_id, area_id, published_by)
         VALUES ($1, $2::date, $3, $4, $5, $6)
         RETURNING id, published_at::text`,
        [
          actor.tenantId,
          monthStart(input.month),
          scope,
          input.employee_id ?? null,
          input.area_id ?? null,
          actor.userId,
        ],
      );
      return {
        id: inserted.rows[0]!.id,
        scope,
        month: input.month,
        employee_id: input.employee_id ?? null,
        area_id: input.area_id ?? null,
        published_at: inserted.rows[0]!.published_at,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function fillAdministrativeMonth(
  pool: Pool,
  actor: ShiftActor,
  input: AdministrativeFillInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      await ensureTemplates(client, actor.tenantId, actor.userId);
      const employee = await client.query(
        `SELECT 1 FROM hr.employees
          WHERE id = $1 AND tenant_id = $2
            AND deleted_at IS NULL
            AND employment_status NOT IN ('terminated', 'inactive')`,
        [input.employee_id, actor.tenantId],
      );
      if (employee.rowCount === 0) {
        throw new AppError(
          'bad_request',
          'El colaborador no existe o no está activo',
          400,
        );
      }
      await assertContractNotBlocked(client, input.employee_id);
      await assertEmployeeShiftReady(client, actor.tenantId, input.employee_id);

      const template = await client.query<{
        id: string;
        start_time: string;
        end_time: string;
        break_minutes: number;
        hours: number;
      }>(
        `SELECT id, start_time::text, end_time::text, break_minutes,
                hours::float8
           FROM nm.shift_templates
          WHERE tenant_id = $1
            AND code = 'ADMIN-8H'
            AND deleted_at IS NULL
            AND is_active
          LIMIT 1`,
        [actor.tenantId],
      );
      const adminTemplate = template.rows[0];
      if (!adminTemplate) {
        throw new AppError(
          'bad_request',
          'No está configurada la plantilla administrativa',
          400,
        );
      }

      const { start, end, days } = monthBounds(input.month);
      const absences = await client.query<{
        start_date: string;
        end_date: string | null;
      }>(
        `SELECT start_date::text, end_date::text
           FROM hr.employee_requests
          WHERE tenant_id = $1
            AND employee_id = $2
            AND deleted_at IS NULL
            AND status = 'approved'
            AND request_type IN ('incapacidad', 'licencia', 'vacaciones', 'permiso', 'soat', 'calamidad')
            AND start_date <= $4::date
            AND COALESCE(end_date, start_date) >= $3::date`,
        [actor.tenantId, input.employee_id, start, end],
      );
      const absenceDates = new Set<string>();
      for (const absence of absences.rows) {
        const absenceEnd = absence.end_date ?? absence.start_date;
        for (const date of days) {
          if (date >= absence.start_date && date <= absenceEnd) {
            absenceDates.add(date);
          }
        }
      }

      let replaced = 0;
      if (input.replace_generated) {
        const deleted = await client.query(
          `UPDATE nm.shift_assignments
              SET deleted_at = now(), updated_at = now()
            WHERE tenant_id = $1
              AND employee_id = $2
              AND shift_date BETWEEN $3::date AND $4::date
              AND deleted_at IS NULL
              AND is_additional = false
              AND (
                notes LIKE 'Secuencia %'
                OR notes LIKE 'Administrativo %'
              )`,
          [actor.tenantId, input.employee_id, start, end],
        );
        replaced = deleted.rowCount ?? 0;
      }

      const existing = await client.query<{ shift_date: string }>(
        `SELECT shift_date::text
           FROM nm.shift_assignments
          WHERE tenant_id = $1
            AND employee_id = $2
            AND shift_date BETWEEN $3::date AND $4::date
            AND deleted_at IS NULL
            AND is_additional = false`,
        [actor.tenantId, input.employee_id, start, end],
      );
      const existingDates = new Set(existing.rows.map((row) => row.shift_date));
      const startTime = adminTemplate.start_time.slice(0, 5);
      const endTime = adminTemplate.end_time.slice(0, 5);
      const hours = calculateHours(
        startTime,
        endTime,
        adminTemplate.break_minutes,
      );

      let created = 0;
      let skipped = 0;
      for (const date of days) {
        const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
        if (
          weekday === 0 ||
          weekday === 6 ||
          isColombianHoliday(date) ||
          absenceDates.has(date) ||
          existingDates.has(date)
        ) {
          skipped += 1;
          continue;
        }
        const inserted = await client.query(
          `INSERT INTO nm.shift_assignments
             (tenant_id, employee_id, shift_date, start_time, end_time,
              status, notes, template_id, hours, break_minutes, shift_kind,
              is_holiday, is_additional, extra_hours, created_by)
           VALUES ($1,$2,$3::date,$4::time,$5::time,'scheduled',$6,$7,$8,$9,
                   'administrativo',false,false,0,$10)
           ON CONFLICT DO NOTHING`,
          [
            actor.tenantId,
            input.employee_id,
            date,
            startTime,
            endTime,
            `Administrativo ${input.month}`,
            adminTemplate.id,
            hours,
            adminTemplate.break_minutes,
            actor.userId,
          ],
        );
        if (inserted.rowCount) {
          created += 1;
        } else {
          skipped += 1;
        }
      }

      if (created > 0 || replaced > 0) {
        await clearEmployeePublication(
          client,
          actor.tenantId,
          input.employee_id,
          input.month,
        );
        await clearEmployeePayrollAcceptance(
          client,
          actor.tenantId,
          input.employee_id,
          input.month,
        );
      }

      return {
        template: 'ADMIN-8H',
        created,
        skipped,
        replaced,
        days: days.length,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getEmployeeSettlement(
  pool: Pool,
  actor: ShiftActor,
  employeeId: string,
  month: string,
  areaId?: string,
  createSettings = true,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const settings = await ensureSettings(
        client,
        actor.tenantId,
        createSettings,
      );
      const { start, end } = monthBounds(month);

      const employeeResult = await client.query<{
        id: string;
        name: string;
        document_type: string;
        document_number: string;
        area_id: string | null;
        area_name: string | null;
        site_name: string | null;
        position_name: string | null;
        group_code: string | null;
        group_name: string | null;
        salary: number | null;
      }>(
        `SELECT e.id,
                trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS name,
                e.document_type::text, e.document_number,
                e.area_id, a.name AS area_name, si.name AS site_name,
                p.name AS position_name,
                g.code AS group_code, g.name AS group_name,
                contract.base_salary_cop::float8 AS salary
           FROM hr.employees e
           LEFT JOIN core.areas a
             ON a.id = e.area_id AND a.tenant_id = e.tenant_id
           LEFT JOIN core.sites si ON si.id = e.site_id
           LEFT JOIN core.positions p ON p.id = e.position_id
           LEFT JOIN nm.shift_group_members gm
             ON gm.employee_id = e.id AND gm.tenant_id = e.tenant_id
           LEFT JOIN nm.shift_groups g ON g.id = gm.group_id
           LEFT JOIN LATERAL (
             SELECT c.base_salary_cop
               FROM hr.contracts c
              WHERE c.tenant_id = e.tenant_id
                AND c.employee_id = e.id
                AND c.deleted_at IS NULL
                AND c.status = 'active'
              ORDER BY c.start_date DESC, c.created_at DESC
              LIMIT 1
           ) contract ON true
          WHERE e.id = $1
            AND e.tenant_id = $2
            AND e.deleted_at IS NULL
            AND ($3::uuid IS NULL OR e.area_id = $3::uuid)`,
        [employeeId, actor.tenantId, areaId ?? null],
      );
      const employee = employeeResult.rows[0];
      if (!employee) {
        throw new AppError(
          'not_found',
          'Colaborador no encontrado en el área seleccionada',
          404,
        );
      }

      const shifts = await client.query<ShiftRow>(
        `SELECT s.id, s.employee_id,
                trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
                s.site_id, s.shift_date::text, s.start_time::text, s.end_time::text,
                s.status, s.notes, s.template_id,
                t.name AS template_name, t.code AS template_code,
                s.hours::float8, s.break_minutes, s.shift_kind,
                s.absence_request_id, s.absence_type,
                s.is_holiday, s.is_additional, s.extra_hours::float8,
                contract.base_salary_cop::float8 AS salary,
                er.payment_rule, er.payment_percentage::float8,
                er.incapacity_origin, er.start_date::text AS request_start_date
           FROM nm.shift_assignments s
           JOIN hr.employees e ON e.id = s.employee_id
           LEFT JOIN nm.shift_templates t ON t.id = s.template_id
           LEFT JOIN LATERAL (
             SELECT c.base_salary_cop
               FROM hr.contracts c
              WHERE c.tenant_id = s.tenant_id
                AND c.employee_id = s.employee_id
                AND c.deleted_at IS NULL
                AND c.status = 'active'
              ORDER BY c.start_date DESC, c.created_at DESC
              LIMIT 1
           ) contract ON true
           LEFT JOIN hr.employee_requests er ON er.id = s.absence_request_id
          WHERE s.tenant_id = $1
            AND s.employee_id = $2
            AND s.deleted_at IS NULL
            AND s.shift_date BETWEEN $3::date AND $4::date
          ORDER BY s.shift_date, s.start_time, s.is_additional`,
        [actor.tenantId, employeeId, start, end],
      );

      const absences = await client.query<{
        id: string;
        request_type: string;
        start_date: string;
        end_date: string | null;
        payment_rule: string | null;
        payment_percentage: number | null;
        incapacity_origin: string | null;
        days: number;
      }>(
        `SELECT er.id, er.request_type::text, er.start_date::text,
                er.end_date::text, er.payment_rule,
                er.payment_percentage::float8, er.incapacity_origin,
                (LEAST(COALESCE(er.end_date, er.start_date), $4::date)
                 - GREATEST(er.start_date, $3::date) + 1)::int AS days
           FROM hr.employee_requests er
          WHERE er.tenant_id = $1
            AND er.employee_id = $2
            AND er.deleted_at IS NULL
            AND er.status = 'approved'
            AND er.request_type IN ('incapacidad', 'licencia', 'vacaciones', 'permiso', 'soat', 'calamidad')
            AND er.start_date <= $4::date
            AND COALESCE(er.end_date, er.start_date) >= $3::date
          ORDER BY er.start_date, er.request_type`,
        [actor.tenantId, employeeId, start, end],
      );

      const items = shifts.rows.map((row) => ({
        id: row.id,
        shift_date: row.shift_date,
        start_time: row.start_time.slice(0, 5),
        end_time: row.end_time.slice(0, 5),
        template_name: row.template_name,
        template_code: row.template_code,
        status: row.status,
        is_holiday: row.is_holiday,
        is_additional: row.is_additional,
        is_estimated_absence: false,
        shift_kind: row.shift_kind,
        extra_hours: row.extra_hours,
        notes: row.notes,
        hours: row.hours,
        ...settleShift(row, settings),
      }));

      const shiftDates = new Set(items.map((item) => item.shift_date));
      const estimatedDates = new Set<string>();
      const estimatedAbsences = [];
      for (const absence of absences.rows) {
        const absenceEnd = absence.end_date ?? absence.start_date;
        const from = absence.start_date > start ? absence.start_date : start;
        const to = absenceEnd < end ? absenceEnd : end;
        const cursor = new Date(`${from}T00:00:00Z`);
        const last = new Date(`${to}T00:00:00Z`);
        while (cursor <= last) {
          const date = cursor.toISOString().slice(0, 10);
          if (!shiftDates.has(date) && !estimatedDates.has(date)) {
            estimatedDates.add(date);
            const row: ShiftRow = {
              id: `absence-${absence.id}-${date}`,
              employee_id: employeeId,
              employee_name: employee.name,
              site_id: null,
              shift_date: date,
              start_time: '08:00',
              end_time: '17:00',
              status: absence.request_type,
              notes: 'Novedad aprobada sin turno programado',
              template_id: null,
              template_name: 'Novedad sin turno programado',
              template_code: null,
              hours: 8,
              break_minutes: 0,
              shift_kind: 'oficina',
              absence_request_id: absence.id,
              absence_type: absence.request_type,
              is_holiday: false,
              is_additional: false,
              extra_hours: 0,
              salary: employee.salary,
              payment_rule: absence.payment_rule,
              payment_percentage: absence.payment_percentage,
              incapacity_origin: absence.incapacity_origin,
              request_start_date: absence.start_date,
            };
            const settlement = settleShift(row, settings);
            estimatedAbsences.push({
              id: row.id,
              shift_date: row.shift_date,
              start_time: row.start_time,
              end_time: row.end_time,
              template_name: row.template_name,
              template_code: row.template_code,
              status: row.status,
              is_holiday: false,
              is_additional: false,
              is_estimated_absence: true,
              shift_kind: row.shift_kind,
              extra_hours: 0,
              notes: row.notes,
              hours: row.hours,
              ...settlement,
            });
          }
          cursor.setUTCDate(cursor.getUTCDate() + 1);
        }
      }

      const combinedItems = [...items, ...estimatedAbsences].sort(
        (a, b) =>
          a.shift_date.localeCompare(b.shift_date) ||
          a.start_time.localeCompare(b.start_time),
      );

      const totals = {
        shifts: items.length,
        absence_items: estimatedAbsences.length,
        absence_pay: 0,
        hours: round(
          combinedItems.reduce((total, item) => total + item.hours, 0),
        ),
        day_hours: round(
          combinedItems.reduce((total, item) => total + item.day_hours, 0),
        ),
        night_hours: round(
          combinedItems.reduce((total, item) => total + item.night_hours, 0),
        ),
        regular_day_hours: round(
          combinedItems.reduce(
            (total, item) => total + item.regular_day_hours,
            0,
          ),
        ),
        regular_night_hours: round(
          combinedItems.reduce(
            (total, item) => total + item.regular_night_hours,
            0,
          ),
        ),
        holiday_day_hours: round(
          combinedItems.reduce(
            (total, item) => total + item.holiday_day_hours,
            0,
          ),
        ),
        holiday_night_hours: round(
          combinedItems.reduce(
            (total, item) => total + item.holiday_night_hours,
            0,
          ),
        ),
        regular_day_pay: round(
          combinedItems.reduce(
            (total, item) => total + item.regular_day_pay,
            0,
          ),
        ),
        regular_night_pay: round(
          combinedItems.reduce(
            (total, item) => total + item.regular_night_pay,
            0,
          ),
        ),
        holiday_day_pay: round(
          combinedItems.reduce(
            (total, item) => total + item.holiday_day_pay,
            0,
          ),
        ),
        holiday_night_pay: round(
          combinedItems.reduce(
            (total, item) => total + item.holiday_night_pay,
            0,
          ),
        ),
        night_surcharge: round(
          combinedItems.reduce(
            (total, item) => total + item.night_surcharge,
            0,
          ),
        ),
        holiday_day_surcharge: round(
          combinedItems.reduce(
            (total, item) => total + item.holiday_day_surcharge,
            0,
          ),
        ),
        holiday_night_surcharge: round(
          combinedItems.reduce(
            (total, item) => total + item.holiday_night_surcharge,
            0,
          ),
        ),
        holiday_surcharge: round(
          combinedItems.reduce(
            (total, item) => total + item.holiday_surcharge,
            0,
          ),
        ),
        extra_hours: round(
          combinedItems.reduce((total, item) => total + item.extra_hours, 0),
        ),
        extra_day_hours: round(
          combinedItems.reduce(
            (total, item) => total + item.extra_day_hours,
            0,
          ),
        ),
        extra_night_hours: round(
          combinedItems.reduce(
            (total, item) => total + item.extra_night_hours,
            0,
          ),
        ),
        extra_day_pay: round(
          combinedItems.reduce(
            (total, item) => total + item.extra_day_pay,
            0,
          ),
        ),
        extra_night_pay: round(
          combinedItems.reduce(
            (total, item) => total + item.extra_night_pay,
            0,
          ),
        ),
        extra_regular_day_hours: round(
          combinedItems.reduce(
            (total, item) => total + item.extra_regular_day_hours,
            0,
          ),
        ),
        extra_regular_night_hours: round(
          combinedItems.reduce(
            (total, item) => total + item.extra_regular_night_hours,
            0,
          ),
        ),
        extra_holiday_day_hours: round(
          combinedItems.reduce(
            (total, item) => total + item.extra_holiday_day_hours,
            0,
          ),
        ),
        extra_holiday_night_hours: round(
          combinedItems.reduce(
            (total, item) => total + item.extra_holiday_night_hours,
            0,
          ),
        ),
        extra_regular_day_pay: round(
          combinedItems.reduce(
            (total, item) => total + item.extra_regular_day_pay,
            0,
          ),
        ),
        extra_regular_night_pay: round(
          combinedItems.reduce(
            (total, item) => total + item.extra_regular_night_pay,
            0,
          ),
        ),
        extra_holiday_day_pay: round(
          combinedItems.reduce(
            (total, item) => total + item.extra_holiday_day_pay,
            0,
          ),
        ),
        extra_holiday_night_pay: round(
          combinedItems.reduce(
            (total, item) => total + item.extra_holiday_night_pay,
            0,
          ),
        ),
        extra_regular_day_surcharge: round(
          combinedItems.reduce(
            (total, item) => total + item.extra_regular_day_surcharge,
            0,
          ),
        ),
        extra_regular_night_surcharge: round(
          combinedItems.reduce(
            (total, item) => total + item.extra_regular_night_surcharge,
            0,
          ),
        ),
        extra_holiday_day_surcharge: round(
          combinedItems.reduce(
            (total, item) => total + item.extra_holiday_day_surcharge,
            0,
          ),
        ),
        extra_holiday_night_surcharge: round(
          combinedItems.reduce(
            (total, item) => total + item.extra_holiday_night_surcharge,
            0,
          ),
        ),
        base_pay: round(
          combinedItems.reduce((total, item) => total + item.base_pay, 0),
        ),
        ordinary_pay: round(
          combinedItems.reduce((total, item) => total + item.ordinary_pay, 0),
        ),
        extra_pay: round(
          combinedItems.reduce((total, item) => total + item.extra_pay, 0),
        ),
        transport_allowance: round(
          combinedItems.reduce(
            (total, item) => total + item.transport_allowance,
            0,
          ),
        ),
        estimated_pay: round(
          combinedItems.reduce((total, item) => total + item.estimated_pay, 0),
        ),
        absences: absences.rows.length,
        absence_days: absences.rows.reduce((total, item) => total + item.days, 0),
      };

      // Las horas y recargos de la tabla superior son solo de los turnos
      // efectivamente trabajados. Las novedades se muestran aparte con su
      // valor ya liquidado según el porcentaje de la regla.
      const workedItems = combinedItems.filter((item) => !item.absence);
      const sumWorked = (
        key: keyof (typeof combinedItems)[number],
      ): number =>
        round(
          workedItems.reduce(
            (total, item) => total + Number(item[key] ?? 0),
            0,
          ),
        );
      const absencePay = round(
        combinedItems
          .filter((item) => item.absence)
          .reduce(
            (total, item) =>
              total + item.estimated_pay - item.transport_allowance,
            0,
          ),
      );

      totals.hours = sumWorked('hours');
      totals.day_hours = sumWorked('day_hours');
      totals.night_hours = sumWorked('night_hours');
      totals.regular_day_hours = sumWorked('regular_day_hours');
      totals.regular_night_hours = sumWorked('regular_night_hours');
      totals.holiday_day_hours = sumWorked('holiday_day_hours');
      totals.holiday_night_hours = sumWorked('holiday_night_hours');
      totals.regular_day_pay = sumWorked('regular_day_pay');
      totals.regular_night_pay = sumWorked('regular_night_pay');
      totals.holiday_day_pay = sumWorked('holiday_day_pay');
      totals.holiday_night_pay = sumWorked('holiday_night_pay');
      totals.night_surcharge = sumWorked('night_surcharge');
      totals.holiday_day_surcharge = sumWorked('holiday_day_surcharge');
      totals.holiday_night_surcharge = sumWorked('holiday_night_surcharge');
      totals.holiday_surcharge = sumWorked('holiday_surcharge');
      totals.extra_hours = sumWorked('extra_hours');
      totals.extra_day_hours = sumWorked('extra_day_hours');
      totals.extra_night_hours = sumWorked('extra_night_hours');
      totals.extra_regular_day_hours = sumWorked('extra_regular_day_hours');
      totals.extra_regular_night_hours = sumWorked('extra_regular_night_hours');
      totals.extra_holiday_day_hours = sumWorked('extra_holiday_day_hours');
      totals.extra_holiday_night_hours = sumWorked('extra_holiday_night_hours');
      totals.extra_regular_day_pay = sumWorked('extra_regular_day_pay');
      totals.extra_regular_night_pay = sumWorked('extra_regular_night_pay');
      totals.extra_holiday_day_pay = sumWorked('extra_holiday_day_pay');
      totals.extra_holiday_night_pay = sumWorked('extra_holiday_night_pay');
      totals.extra_regular_day_surcharge = sumWorked(
        'extra_regular_day_surcharge',
      );
      totals.extra_regular_night_surcharge = sumWorked(
        'extra_regular_night_surcharge',
      );
      totals.extra_holiday_day_surcharge = sumWorked(
        'extra_holiday_day_surcharge',
      );
      totals.extra_holiday_night_surcharge = sumWorked(
        'extra_holiday_night_surcharge',
      );
      totals.extra_day_pay = sumWorked('extra_day_pay');
      totals.extra_night_pay = sumWorked('extra_night_pay');
      totals.extra_pay = sumWorked('extra_pay');
      totals.transport_allowance = sumWorked('transport_allowance');
      totals.absence_pay = absencePay;
      totals.base_pay = round(
        totals.estimated_pay - totals.transport_allowance,
      );
      totals.ordinary_pay = round(totals.base_pay - totals.extra_pay);

      const acceptanceResult = await client.query<{
        id: string;
        accepted_at: string;
        accepted_by_name: string | null;
        totals: Record<string, unknown>;
      }>(
        `SELECT a.id, a.accepted_at::text,
                coalesce(m.full_name, m.email) AS accepted_by_name,
                a.totals
           FROM nm.payroll_acceptances a
           LEFT JOIN core.memberships m
             ON m.user_id = a.accepted_by AND m.tenant_id = a.tenant_id
          WHERE a.tenant_id = $1
            AND a.employee_id = $2
            AND a.month = $3::date
          LIMIT 1`,
        [actor.tenantId, employeeId, monthStart(month)],
      );

      return {
        employee,
        month,
        period: { start, end },
        items: combinedItems,
        absences: absences.rows,
        totals,
        settings: {
          night_start_time: settings.night_start_time,
          night_end_time: settings.night_end_time,
          night_surcharge_pct: settings.night_surcharge_pct,
          extra_day_pct: settings.extra_day_pct,
          extra_night_pct: settings.extra_night_pct,
          sunday_day_pct: settings.sunday_day_pct,
          sunday_night_pct: settings.sunday_night_pct,
          extra_sunday_day_pct: settings.extra_sunday_day_pct,
          extra_sunday_night_pct: settings.extra_sunday_night_pct,
        },
        acceptance: acceptanceResult.rows[0] ?? null,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function acceptPayrollSettlement(
  pool: Pool,
  actor: ShiftActor,
  input: PayrollAcceptanceInput,
) {
  try {
    const settlement = await getEmployeeSettlement(
      pool,
      actor,
      input.employee_id,
      input.month,
      undefined,
      false,
    );
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const result = await client.query<{
        id: string;
        accepted_at: string;
        accepted_by_name: string | null;
        totals: Record<string, unknown>;
      }>(
        `INSERT INTO nm.payroll_acceptances
           (tenant_id, employee_id, month, accepted_by, totals, updated_at)
         VALUES ($1, $2, $3::date, $4, $5::jsonb, now())
         ON CONFLICT (tenant_id, employee_id, month) DO UPDATE
           SET accepted_by = EXCLUDED.accepted_by,
               accepted_at = now(),
               totals = EXCLUDED.totals,
               updated_at = now()
         RETURNING id, accepted_at::text, totals`,
        [
          actor.tenantId,
          input.employee_id,
          monthStart(input.month),
          actor.userId,
          JSON.stringify(settlement.totals),
        ],
      );
      const membership = await client.query<{ name: string | null }>(
        `SELECT coalesce(full_name, email) AS name
           FROM core.memberships
          WHERE tenant_id = $1 AND user_id = $2
          ORDER BY created_at
          LIMIT 1`,
        [actor.tenantId, actor.userId],
      );
      return {
        ...result.rows[0]!,
        accepted_by_name: membership.rows[0]?.name ?? null,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getShiftGrid(
  pool: Pool,
  actor: ShiftActor,
  month: string,
  areaId?: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      await ensureGroups(client, actor.tenantId);
      const { start, end, days } = monthBounds(month);

      const employees = await client.query<{
        employee_id: string;
        employee_name: string;
        area_id: string | null;
        position_name: string | null;
        job_profile_name: string | null;
        group_id: string | null;
        group_code: string | null;
        group_name: string | null;
        rotation_start_date: string | null;
        contract_end_date: string | null;
        contract_days_remaining: number | null;
        contract_state: string;
        contract_blocked: boolean;
        shift_ready: boolean;
        shift_blockers: ShiftReadinessBlocker[];
      }>(
        `SELECT e.id AS employee_id,
                trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
                e.area_id,
                p.name AS position_name,
                jp.name AS job_profile_name,
                g.id AS group_id, g.code AS group_code, g.name AS group_name,
                gm.rotation_start_date::text AS rotation_start_date,
                contract.end_date::text AS contract_end_date,
                (contract.end_date - current_date)::int AS contract_days_remaining,
                CASE
                  WHEN contract.end_date IS NULL THEN 'indefinido'
                  WHEN contract.correction_status = 'exhausted' THEN 'bloqueado'
                  WHEN contract.end_date >= current_date THEN
                    CASE
                      WHEN contract.end_date <= current_date + contract.alert_days
                        THEN 'proximo_vencer'
                      ELSE 'vigente'
                    END
                  WHEN contract.correction_status = 'corrected' THEN 'corregido'
                  WHEN coalesce(contract.correction_deadline, contract.end_date + contract.correction_days) < current_date
                    THEN 'bloqueado'
                  ELSE 'vencido_correccion'
                END AS contract_state,
                CASE
                  WHEN contract.end_date IS NOT NULL
                    AND contract.end_date < current_date
                    AND contract.correction_status <> 'corrected'
                    AND (
                      contract.correction_status = 'exhausted'
                      OR coalesce(contract.correction_deadline, contract.end_date + contract.correction_days) < current_date
                    )
                    THEN true
                  ELSE false
                END AS contract_blocked,
                coalesce(
                  (readiness.readiness->>'ready')::boolean,
                  false
                ) AS shift_ready,
                coalesce(
                  readiness.readiness->'blockers',
                  '[]'::jsonb
                ) AS shift_blockers
           FROM hr.employees e
           LEFT JOIN core.positions p
             ON p.id = e.position_id
            AND p.tenant_id = e.tenant_id
            AND p.deleted_at IS NULL
           LEFT JOIN hr.job_profiles jp
             ON jp.id = e.job_profile_id
            AND jp.tenant_id = e.tenant_id
            AND jp.deleted_at IS NULL
           LEFT JOIN nm.shift_group_members gm
             ON gm.employee_id = e.id AND gm.tenant_id = e.tenant_id
           LEFT JOIN nm.shift_groups g ON g.id = gm.group_id
           LEFT JOIN LATERAL (
             SELECT c.end_date, c.correction_status, c.correction_deadline,
                    c.correction_days, c.alert_days
               FROM hr.contracts c
              WHERE c.tenant_id = e.tenant_id
                AND c.employee_id = e.id
                AND c.deleted_at IS NULL
                AND c.status IN ('active', 'expired', 'draft')
              ORDER BY c.start_date DESC, c.created_at DESC
              LIMIT 1
           ) contract ON true
           LEFT JOIN LATERAL (
             SELECT app.employee_shift_readiness(e.tenant_id, e.id) AS readiness
           ) readiness ON true
          WHERE e.tenant_id = $1
            AND e.deleted_at IS NULL
            AND e.employment_status NOT IN ('terminated', 'inactive')
            AND ($2::uuid IS NULL OR e.area_id = $2::uuid)
          ORDER BY e.first_name, e.last_name`,
        [actor.tenantId, areaId ?? null],
      );

      const shifts = await client.query<{
        id: string;
        employee_id: string;
        shift_date: string;
        start_time: string;
        status: string;
        template_code: string | null;
        shift_kind: string;
        is_holiday: boolean;
        is_additional: boolean;
        absence_type: string | null;
      }>(
        `SELECT s.id, s.employee_id, s.shift_date::text, s.start_time::text,
                s.status, t.code AS template_code, s.shift_kind, s.is_holiday,
                s.is_additional, s.absence_type
           FROM nm.shift_assignments s
           JOIN hr.employees e ON e.id = s.employee_id
           LEFT JOIN nm.shift_templates t ON t.id = s.template_id
          WHERE s.tenant_id = $1
            AND s.deleted_at IS NULL
            AND s.shift_date BETWEEN $2::date AND $3::date
            AND ($4::uuid IS NULL OR e.area_id = $4::uuid)
          ORDER BY s.shift_date, s.start_time`,
        [actor.tenantId, start, end, areaId ?? null],
      );

      const absences = await client.query<{
        id: string;
        employee_id: string;
        start_date: string;
        end_date: string | null;
        request_type: string;
      }>(
        `SELECT er.id, er.employee_id, er.start_date::text, er.end_date::text,
                er.request_type::text
           FROM hr.employee_requests er
           JOIN hr.employees e ON e.id = er.employee_id
          WHERE er.tenant_id = $1
            AND er.deleted_at IS NULL
            AND er.status = 'approved'
            AND er.request_type IN ('incapacidad', 'licencia', 'vacaciones', 'permiso', 'soat', 'calamidad')
            AND er.start_date <= $3::date
            AND COALESCE(er.end_date, er.start_date) >= $2::date
            AND ($4::uuid IS NULL OR e.area_id = $4::uuid)`,
        [actor.tenantId, start, end, areaId ?? null],
      );

      const publications = await client.query<{
        scope: string;
        employee_id: string | null;
        area_id: string | null;
        published_at: string;
      }>(
        `SELECT scope, employee_id, area_id, published_at::text
           FROM nm.shift_board_publications
          WHERE tenant_id = $1
            AND month = $2::date`,
        [actor.tenantId, monthStart(month)],
      );
      const employeePublications = new Map<string, string>();
      const areaPublications = new Map<string, string>();
      for (const publication of publications.rows) {
        if (publication.scope === 'employee' && publication.employee_id) {
          employeePublications.set(
            publication.employee_id,
            publication.published_at,
          );
        } else if (publication.area_id) {
          areaPublications.set(publication.area_id, publication.published_at);
        }
      }

      const shiftsByEmployeeDate = new Map<string, typeof shifts.rows>();
      for (const shift of shifts.rows) {
        const key = `${shift.employee_id}|${shift.shift_date}`;
        const list = shiftsByEmployeeDate.get(key) ?? [];
        list.push(shift);
        shiftsByEmployeeDate.set(key, list);
      }

      const rows: ShiftGridRow[] = employees.rows.map((employee) => {
        const cells: ShiftGridCell[] = days.map((date) => {
          const holiday =
            isColombianSunday(date) || isColombianHoliday(date);
          const absence = absences.rows.find(
            (item) =>
              item.employee_id === employee.employee_id &&
              date >= item.start_date &&
              date <= (item.end_date ?? item.start_date),
          );
          if (absence) {
            const code: ShiftGridCode =
              absence.request_type === 'incapacidad' ||
                absence.request_type === 'soat'
                ? 'I'
                : absence.request_type === 'licencia' ||
                    absence.request_type === 'calamidad'
                  ? 'LIC'
                  : absence.request_type === 'vacaciones'
                    ? 'VAC'
                    : 'PER';
            return {
              date,
              code,
              codes: [code],
              shift_id: null,
              absence_id: absence.id,
              status: absence.request_type,
              holiday,
              additional: false,
            };
          }
          const dayShifts =
            shiftsByEmployeeDate.get(`${employee.employee_id}|${date}`) ?? [];
          if (dayShifts.length === 0) {
            return {
              date,
              code: 'L',
              codes: ['L'],
              shift_id: null,
              absence_id: null,
              status: null,
              holiday,
              additional: false,
            };
          }
          const normalShifts = dayShifts.filter((shift) => !shift.is_additional);
          const additionalShifts = dayShifts.filter(
            (shift) => shift.is_additional,
          );
          const codes: ShiftGridCode[] = [];
          for (const shift of normalShifts) {
            const code = shiftGridCode(shift);
            if (!codes.includes(code)) codes.push(code);
          }
          if (normalShifts.length === 0) {
            for (const shift of additionalShifts) {
              const code = shiftGridCode(shift);
              if (!codes.includes(code)) codes.push(code);
            }
          }
          if (additionalShifts.length > 0) codes.push('A');
          if (codes.length === 0) codes.push('A');
          return {
            date,
            code: codes[0]!,
            codes,
            shift_id:
              normalShifts[0]?.id ?? additionalShifts[0]?.id ?? null,
            absence_id: null,
            status:
              normalShifts[0]?.status ?? additionalShifts[0]?.status ?? null,
            holiday: holiday || dayShifts.some((shift) => shift.is_holiday),
            additional: additionalShifts.length > 0,
          };
        });
        return {
          employee_id: employee.employee_id,
          employee_name: employee.employee_name,
          position_name: employee.position_name,
          job_profile_name: employee.job_profile_name,
          group_id: employee.group_id,
          group_code: employee.group_code,
          group_name: employee.group_name,
          rotation_start_date: employee.rotation_start_date,
          contract_end_date: employee.contract_end_date,
          contract_days_remaining: employee.contract_days_remaining,
          contract_state: employee.contract_state,
          contract_blocked: employee.contract_blocked,
          shift_ready: employee.shift_ready,
          shift_blockers: employee.shift_blockers,
          published_at:
            employeePublications.get(employee.employee_id) ??
            (employee.area_id
              ? areaPublications.get(employee.area_id) ?? null
              : null),
          cells,
        };
      });

      return {
        month,
        days,
        area_published_at: areaId
          ? areaPublications.get(areaId) ?? null
          : null,
        groups: (
          await client.query<ShiftGroupRow>(
            `SELECT g.id, g.code, g.name, g.sequence, g.start_offset, g.color,
                    (
                      SELECT count(*)::int
                        FROM nm.shift_group_members gm
                        JOIN hr.employees emp ON emp.id = gm.employee_id
                       WHERE gm.group_id = g.id
                         AND gm.tenant_id = g.tenant_id
                         AND emp.deleted_at IS NULL
                         AND ($2::uuid IS NULL OR emp.area_id = $2::uuid)
                    ) AS member_count
               FROM nm.shift_groups g
              WHERE g.tenant_id = $1
              ORDER BY g.code`,
            [actor.tenantId, areaId ?? null],
          )
        ).rows,
        rows,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

interface OwnEmployeeRow {
  employee_id: string;
  employee_name: string;
  area_id: string | null;
  area_name: string | null;
}

interface VisibleShiftRow {
  employee_id: string;
  employee_name: string;
  shift_date: string;
  start_time: string | null;
  end_time: string | null;
  status: string | null;
  shift_kind: string | null;
  template_code: string | null;
  is_additional: boolean;
  absence_type: string | null;
  is_absence: boolean;
}

async function resolveOwnEmployee(
  client: PoolClient,
  actor: ShiftActor,
): Promise<OwnEmployeeRow> {
  const result = await client.query<OwnEmployeeRow>(
    `SELECT e.id AS employee_id,
            trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
            e.area_id, a.name AS area_name
       FROM hr.employees e
       LEFT JOIN core.areas a
         ON a.id = e.area_id AND a.tenant_id = e.tenant_id
      WHERE e.tenant_id = $1
        AND e.user_id = $2
        AND e.deleted_at IS NULL
      ORDER BY e.created_at
      LIMIT 1`,
    [actor.tenantId, actor.userId],
  );
  const employee = result.rows[0];
  if (!employee) {
    throw new AppError(
      'not_found',
      'Tu usuario no está vinculado a un colaborador de la empresa',
      404,
    );
  }
  return employee;
}

function currentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

const ABSENCE_GRID_CODES: Record<string, ShiftGridCode> = {
  incapacidad: 'I',
  soat: 'I',
  licencia: 'LIC',
  calamidad: 'LIC',
  vacaciones: 'VAC',
  permiso: 'PER',
};

export async function getMyShiftBoard(
  pool: Pool,
  actor: ShiftActor,
  requestedMonth?: string,
): Promise<MyShiftBoardResponse> {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const me = await resolveOwnEmployee(client, actor);
      const scopeResult = await client.query<{ scope: ShiftBoardScope }>(
        `SELECT app.employee_shift_board_scope($1) AS scope`,
        [actor.tenantId],
      );
      const configuredScope =
        scopeResult.rows[0]?.scope ?? 'own_month';
      // Sin área asignada no es posible compartir el cuadro del área.
      const scope: ShiftBoardScope = me.area_id
        ? configuredScope
        : 'own_month';
      const canSelectMonth = scope === 'area_full';
      const month =
        canSelectMonth && requestedMonth ? requestedMonth : currentMonth();
      const { start, end, days } = monthBounds(month);

      const employees = await client.query<{
        employee_id: string;
        employee_name: string;
        position_name: string | null;
        group_code: string | null;
        group_name: string | null;
      }>(
        `SELECT employee_id, employee_name, position_name, group_code,
                group_name
           FROM app.employee_visible_shift_employees($1, $2)`,
        [actor.tenantId, me.employee_id],
      );

      const visible = await client.query<VisibleShiftRow>(
        `SELECT employee_id, employee_name, shift_date::text, start_time,
                end_time, status, shift_kind, template_code, is_additional,
                absence_type, is_absence
           FROM app.employee_visible_shift_rows($1, $2, $3::date, $4::date)
          ORDER BY shift_date, start_time NULLS LAST`,
        [actor.tenantId, me.employee_id, start, end],
      );

      const byEmployeeDate = new Map<string, VisibleShiftRow[]>();
      for (const row of visible.rows) {
        const key = `${row.employee_id}|${row.shift_date}`;
        const list = byEmployeeDate.get(key) ?? [];
        list.push(row);
        byEmployeeDate.set(key, list);
      }

      const rows: MyShiftBoardRow[] = employees.rows.map((employee) => {
        const cells: ShiftGridCell[] = days.map((date) => {
          const holiday =
            isColombianSunday(date) || isColombianHoliday(date);
          const dayRows =
            byEmployeeDate.get(`${employee.employee_id}|${date}`) ?? [];
          const absence = dayRows.find((row) => row.is_absence);
          if (absence) {
            const code =
              ABSENCE_GRID_CODES[absence.absence_type ?? ''] ?? 'PER';
            return {
              date,
              code,
              codes: [code],
              shift_id: null,
              absence_id: null,
              status: absence.absence_type,
              holiday,
              additional: false,
            };
          }

          const shifts = dayRows.filter((row) => !row.is_absence);
          if (shifts.length === 0) {
            return {
              date,
              code: 'L',
              codes: ['L'],
              shift_id: null,
              absence_id: null,
              status: null,
              holiday,
              additional: false,
            };
          }

          const normalShifts = shifts.filter((row) => !row.is_additional);
          const additionalShifts = shifts.filter(
            (row) => row.is_additional,
          );
          const codes: ShiftGridCode[] = [];
          for (const shift of normalShifts) {
            const code = shiftGridCode({
              template_code: shift.template_code,
              start_time: shift.start_time ?? '08:00',
              shift_kind: shift.shift_kind ?? 'oficina',
            });
            if (!codes.includes(code)) codes.push(code);
          }
          if (normalShifts.length === 0) {
            for (const shift of additionalShifts) {
              const code = shiftGridCode({
                template_code: shift.template_code,
                start_time: shift.start_time ?? '08:00',
                shift_kind: shift.shift_kind ?? 'oficina',
              });
              if (!codes.includes(code)) codes.push(code);
            }
          }
          if (additionalShifts.length > 0) codes.push('A');
          if (codes.length === 0) codes.push('A');

          return {
            date,
            code: codes[0]!,
            codes,
            shift_id: null,
            absence_id: null,
            status: normalShifts[0]?.status ?? additionalShifts[0]?.status ?? null,
            holiday,
            additional: additionalShifts.length > 0,
          };
        });

        return {
          employee_id: employee.employee_id,
          employee_name: employee.employee_name,
          position_name: employee.position_name,
          group_code: employee.group_code,
          group_name: employee.group_name,
          cells,
        };
      });

      return {
        scope,
        can_select_month: canSelectMonth,
        month,
        days,
        area_name: me.area_name,
        rows,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getMyPayroll(
  pool: Pool,
  actor: ShiftActor,
  month?: string,
) {
  try {
    const employee = await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      return resolveOwnEmployee(client, actor);
    });
    // La nómina visible siempre es la del propio colaborador, sin importar el
    // alcance del cuadro de turnos configurado por la empresa.
    return await getEmployeeSettlement(
      pool,
      actor,
      employee.employee_id,
      month ?? currentMonth(),
      undefined,
      false,
    );
  } catch (error) {
    throw mapPostgresError(error);
  }
}
