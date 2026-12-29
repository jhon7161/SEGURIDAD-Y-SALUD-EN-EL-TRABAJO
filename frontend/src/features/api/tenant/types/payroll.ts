export interface PayrollSettings {
  year: number;
  smmlv: number;
  transport_allowance: number;
  uvt: number;
  health_employee_pct: number;
  pension_employee_pct: number;
  solidarity_pct: number;
  solidarity_threshold_smmlv: number;
  health_employer_pct: number;
  pension_employer_pct: number;
  arl_rates: Record<string, number>;
  sena_pct: number;
  icbf_pct: number;
  caja_pct: number;
  prima_pct: number;
  cesantias_pct: number;
  intereses_cesantias_pct: number;
  vacaciones_pct: number;
  ibc_min_smmlv: number;
  ibc_max_smmlv: number;
  payroll_day: number;
  bank_format: string;
}

export type PayrollConceptType =
  | 'earning'
  | 'deduction'
  | 'employer_contribution'
  | 'provision';

export interface PayrollConcept {
  id: string;
  code: string;
  name: string;
  concept_type: PayrollConceptType;
  formula_type: 'fixed' | 'percentage' | 'quantity' | 'system';
  base: string | null;
  rate: number;
  amount: number;
  is_ibc: boolean;
  is_taxable: boolean;
  account_code: string | null;
  is_active: boolean;
}

export type PayrollPeriodStatus =
  | 'draft'
  | 'calculated'
  | 'reviewed'
  | 'approved'
  | 'paid'
  | 'closed';

export interface PayrollPeriod {
  id: string;
  year: number;
  month: number;
  status: PayrollPeriodStatus;
  start_date: string;
  end_date: string;
  calculated_at: string | null;
  reviewed_at: string | null;
  approved_at: string | null;
  paid_at: string | null;
  closed_at: string | null;
  totals: {
    employees?: number;
    total_earnings?: number;
    total_deductions?: number;
    total_employer_contributions?: number;
    total_provisions?: number;
    net_pay?: number;
    employer_cost?: number;
  };
  version: number;
}

export interface PayrollItem {
  id: string;
  employee_id: string;
  employee_name: string;
  document_number: string;
  contract_id: string | null;
  site_id: string | null;
  area_id: string | null;
  salary_base: number;
  days_worked: number;
  ibc: number;
  total_earnings: number;
  total_deductions: number;
  total_employer_contributions: number;
  total_provisions: number;
  net_pay: number;
  employer_cost: number;
  status: string;
}

export interface PayrollLine {
  id: string;
  item_id: string;
  concept_code: string;
  concept_name: string;
  concept_type: PayrollConceptType;
  quantity: number;
  rate: number;
  base: number;
  amount: number;
  source: string | null;
  metadata: Record<string, unknown>;
}

export interface PayrollAdjustment {
  id: string;
  employee_id: string;
  concept_code: string;
  amount: number;
  reason: string;
  evidence_path: string | null;
  status: string;
  created_at: string;
}

export interface PayrollApproval {
  id: string;
  action: string;
  from_status: string | null;
  to_status: string;
  user_id: string | null;
  notes: string | null;
  created_at: string;
}

export interface PayrollPeriodDetail {
  period: PayrollPeriod;
  items: PayrollItem[];
  lines: PayrollLine[];
  adjustments: PayrollAdjustment[];
  approvals: PayrollApproval[];
}
