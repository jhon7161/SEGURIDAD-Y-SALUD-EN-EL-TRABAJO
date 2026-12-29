export interface ShiftAssignment {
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
  salary: number;
  hourly_rate: number;
  base_pay: number;
  ordinary_pay: number;
  extra_pay: number;
  day_hours: number;
  night_hours: number;
  extra_day_hours: number;
  extra_night_hours: number;
  holiday: boolean;
  payment_rule: string | null;
  payment_percentage: number;
  payer: string;
  day_number: number | null;
  minimum_wage_floor_applied: boolean;
  transport_allowance: number;
  estimated_pay: number;
  absence: boolean;
}

export interface IncapacityRule {
  from_day: number;
  to_day: number | null;
  payer: 'Empleador' | 'EPS' | 'Fondo de pensiones' | 'ARL';
  percentage: number;
}

export interface ShiftSettings {
  tenant_id?: string;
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

export interface ShiftTemplate {
  id: string;
  code: string;
  name: string;
  kind: 'oficina' | 'operativo' | 'especial' | 'administrativo';
  start_time: string;
  end_time: string;
  break_minutes: number;
  hours: number;
  days_of_week: string;
  legal_basis: string | null;
  notes: string | null;
  is_active: boolean;
}

export interface ShiftAbsence {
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

export interface ShiftBoardResponse {
  settings: ShiftSettings;
  items: ShiftAssignment[];
  absences: ShiftAbsence[];
  summary: {
    shifts: number;
    hours: number;
    transport_total: number;
    estimated_total: number;
    absences: number;
  };
}

export interface ShiftGroup {
  id: string;
  code: string;
  name: string;
  sequence: string;
  start_offset: number;
  color: string | null;
  member_count: number;
}

export type ShiftGridCode =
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

export interface ShiftGridCell {
  date: string;
  code: ShiftGridCode;
  codes?: ShiftGridCode[];
  shift_id: string | null;
  absence_id: string | null;
  status: string | null;
  holiday: boolean;
  additional: boolean;
}

export interface ShiftGridRow {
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
  shift_blockers: Array<{ code: string; label: string }>;
  published_at: string | null;
  cells: ShiftGridCell[];
}

export interface ShiftGridResponse {
  month: string;
  days: string[];
  area_published_at: string | null;
  groups: ShiftGroup[];
  rows: ShiftGridRow[];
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

export interface EmployeeSettlementItem {
  id: string;
  shift_date: string;
  start_time: string;
  end_time: string;
  template_name: string | null;
  template_code: string | null;
  status: string;
  is_holiday: boolean;
  is_additional: boolean;
  is_estimated_absence: boolean;
  shift_kind: string;
  extra_hours: number;
  notes: string | null;
  hours: number;
  salary: number;
  hourly_rate: number;
  base_pay: number;
  ordinary_pay: number;
  extra_pay: number;
  day_hours: number;
  night_hours: number;
  regular_day_hours: number;
  regular_night_hours: number;
  holiday_day_hours: number;
  holiday_night_hours: number;
  regular_day_pay: number;
  regular_night_pay: number;
  holiday_day_pay: number;
  holiday_night_pay: number;
  night_surcharge: number;
  holiday_day_surcharge: number;
  holiday_night_surcharge: number;
  holiday_surcharge: number;
  extra_day_hours: number;
  extra_night_hours: number;
  extra_regular_day_hours: number;
  extra_regular_night_hours: number;
  extra_holiday_day_hours: number;
  extra_holiday_night_hours: number;
  extra_regular_day_pay: number;
  extra_regular_night_pay: number;
  extra_holiday_day_pay: number;
  extra_holiday_night_pay: number;
  extra_regular_day_surcharge: number;
  extra_regular_night_surcharge: number;
  extra_holiday_day_surcharge: number;
  extra_holiday_night_surcharge: number;
  extra_day_pay: number;
  extra_night_pay: number;
  holiday: boolean;
  payment_rule: string | null;
  payment_percentage: number;
  payer: string;
  day_number: number | null;
  minimum_wage_floor_applied: boolean;
  transport_allowance: number;
  estimated_pay: number;
  absence: boolean;
}

export interface EmployeeSettlementAbsence {
  id: string;
  request_type: string;
  start_date: string;
  end_date: string | null;
  payment_rule: string | null;
  payment_percentage: number | null;
  incapacity_origin: string | null;
  days: number;
}

export interface EmployeeSettlementResponse {
  employee: {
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
  };
  month: string;
  period: { start: string; end: string };
  items: EmployeeSettlementItem[];
  absences: EmployeeSettlementAbsence[];
  totals: {
    shifts: number;
    absence_items: number;
    hours: number;
    day_hours: number;
    night_hours: number;
    regular_day_hours: number;
    regular_night_hours: number;
    holiday_day_hours: number;
    holiday_night_hours: number;
    regular_day_pay: number;
    regular_night_pay: number;
    holiday_day_pay: number;
    holiday_night_pay: number;
    night_surcharge: number;
    holiday_day_surcharge: number;
    holiday_night_surcharge: number;
    holiday_surcharge: number;
    extra_hours: number;
    extra_day_hours: number;
    extra_night_hours: number;
    extra_regular_day_hours: number;
    extra_regular_night_hours: number;
    extra_holiday_day_hours: number;
    extra_holiday_night_hours: number;
    extra_regular_day_pay: number;
    extra_regular_night_pay: number;
    extra_holiday_day_pay: number;
    extra_holiday_night_pay: number;
    extra_regular_day_surcharge: number;
    extra_regular_night_surcharge: number;
    extra_holiday_day_surcharge: number;
    extra_holiday_night_surcharge: number;
    extra_day_pay: number;
    extra_night_pay: number;
    base_pay: number;
    ordinary_pay: number;
    extra_pay: number;
    absence_pay: number;
    transport_allowance: number;
    estimated_pay: number;
    absences: number;
    absence_days: number;
  };
  settings: {
    night_start_time: string;
    night_end_time: string;
    night_surcharge_pct: number;
    extra_day_pct: number;
    extra_night_pct: number;
    sunday_day_pct: number;
    sunday_night_pct: number;
    extra_sunday_day_pct: number;
    extra_sunday_night_pct: number;
  };
  acceptance: {
    id: string;
    accepted_at: string;
    accepted_by_name: string | null;
    totals: Record<string, unknown>;
  } | null;
}
