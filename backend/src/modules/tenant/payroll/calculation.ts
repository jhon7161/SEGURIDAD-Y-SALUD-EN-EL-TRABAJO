export type PayrollConceptType =
  | 'earning'
  | 'deduction'
  | 'employer_contribution'
  | 'provision';

export interface PayrollSettings {
  smmlv: number;
  transport_allowance: number;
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
}

export interface PayrollConcept {
  code: string;
  name: string;
  concept_type: PayrollConceptType;
  formula_type: string;
  base: string | null;
  rate: number;
  amount: number;
  is_ibc: boolean;
  is_taxable: boolean;
}

export interface PayrollInputLine {
  concept_code: string;
  quantity: number;
  rate: number;
  base: number;
  amount: number;
  source: string;
  metadata?: Record<string, unknown>;
}

export interface PayrollInput {
  employee_id: string;
  contract_id: string | null;
  salary_base: number;
  days_worked: number;
  risk_level: string;
  lines: PayrollInputLine[];
}

export interface PayrollLine extends PayrollInputLine {
  concept_name: string;
  concept_type: PayrollConceptType;
}

export interface PayrollResult {
  salary_base: number;
  days_worked: number;
  ibc: number;
  total_earnings: number;
  total_deductions: number;
  total_employer_contributions: number;
  total_provisions: number;
  net_pay: number;
  employer_cost: number;
  lines: PayrollLine[];
}

export interface PayrollAdjustmentInput {
  concept_code: string;
  amount: number;
  reason?: string;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function amountFor(
  concept: PayrollConcept,
  base: number,
): number {
  if (concept.formula_type === 'percentage') {
    return round(base * (concept.rate / 100));
  }
  if (concept.formula_type === 'fixed') {
    return round(concept.amount);
  }
  return 0;
}

/**
 * Motor puro de nómina. No consulta base de datos: recibe el insumo
 * normalizado y devuelve las líneas y totales del colaborador.
 */
export function calculatePayroll(
  input: PayrollInput,
  settings: PayrollSettings,
  concepts: PayrollConcept[],
): PayrollResult {
  const byCode = new Map(concepts.map((concept) => [concept.code, concept]));

  const normalized: PayrollLine[] = input.lines.map((line) => {
    const concept = byCode.get(line.concept_code);
    if (!concept) {
      throw new Error(`Concepto de nómina no encontrado: ${line.concept_code}`);
    }
    return {
      ...line,
      concept_name: concept.name,
      concept_type: concept.concept_type,
    };
  });

  const earnings = normalized.filter(
    (line) => line.concept_type === 'earning',
  );
  const manualDeductions = normalized.filter(
    (line) => line.concept_type === 'deduction',
  );

  const ibcBase = round(
    earnings
      .filter((line) => byCode.get(line.concept_code)?.is_ibc)
      .reduce((total, line) => total + line.amount, 0),
  );
  const proportion = Math.min(Math.max(input.days_worked / 30, 0), 1);
  const minIbc = round(settings.smmlv * settings.ibc_min_smmlv * proportion);
  const maxIbc = round(settings.smmlv * settings.ibc_max_smmlv);
  const ibc = round(Math.min(Math.max(ibcBase, minIbc), maxIbc));

  const deductions: PayrollLine[] = [...manualDeductions];
  const addDeduction = (code: string, amount: number, base: number) => {
    if (amount <= 0 || deductions.some((line) => line.concept_code === code)) {
      return;
    }
    const concept = byCode.get(code);
    if (!concept) return;
    deductions.push({
      concept_code: code,
      concept_name: concept.name,
      concept_type: 'deduction',
      quantity: 1,
      rate: concept.rate,
      base,
      amount: round(amount),
      source: 'system',
    });
  };

  addDeduction(
    'DED_SALUD',
    ibc * (settings.health_employee_pct / 100),
    ibc,
  );
  addDeduction(
    'DED_PENSION',
    ibc * (settings.pension_employee_pct / 100),
    ibc,
  );
  const solidarityThreshold =
    settings.smmlv * settings.solidarity_threshold_smmlv;
  addDeduction(
    'DED_SOLIDARIDAD',
    ibc >= solidarityThreshold ? ibc * (settings.solidarity_pct / 100) : 0,
    ibc,
  );

  const employer: PayrollLine[] = [];
  const addEmployer = (code: string, ratePct: number, base: number) => {
    const concept = byCode.get(code);
    if (!concept) return;
    employer.push({
      concept_code: code,
      concept_name: concept.name,
      concept_type: 'employer_contribution',
      quantity: 1,
      rate: ratePct,
      base,
      amount: round(base * (ratePct / 100)),
      source: 'system',
    });
  };

  addEmployer('APORTE_SALUD_EMPLEADOR', settings.health_employer_pct, ibc);
  addEmployer('APORTE_PENSION_EMPLEADOR', settings.pension_employer_pct, ibc);
  const arlRate = settings.arl_rates[input.risk_level] ?? settings.arl_rates.I ?? 0;
  addEmployer('APORTE_ARL', arlRate, ibc);
  addEmployer('APORTE_SENA', settings.sena_pct, ibc);
  addEmployer('APORTE_ICBF', settings.icbf_pct, ibc);
  addEmployer('APORTE_CAJA', settings.caja_pct, ibc);

  const provisions: PayrollLine[] = [];
  const addProvision = (code: string, ratePct: number, base: number) => {
    const concept = byCode.get(code);
    if (!concept) return;
    provisions.push({
      concept_code: code,
      concept_name: concept.name,
      concept_type: 'provision',
      quantity: 1,
      rate: ratePct,
      base,
      amount: round(base * (ratePct / 100)),
      source: 'system',
    });
  };

  addProvision('PROV_PRIMA', settings.prima_pct, ibc);
  addProvision('PROV_CESANTIAS', settings.cesantias_pct, ibc);
  addProvision(
    'PROV_INTERESES_CESANTIAS',
    settings.intereses_cesantias_pct,
    ibc,
  );
  addProvision('PROV_VACACIONES', settings.vacaciones_pct, ibc);

  const totalEarnings = round(
    earnings.reduce((total, line) => total + line.amount, 0),
  );
  const totalDeductions = round(
    deductions.reduce((total, line) => total + line.amount, 0),
  );
  const totalEmployer = round(
    employer.reduce((total, line) => total + line.amount, 0),
  );
  const totalProvisions = round(
    provisions.reduce((total, line) => total + line.amount, 0),
  );

  return {
    salary_base: round(input.salary_base),
    days_worked: input.days_worked,
    ibc,
    total_earnings: totalEarnings,
    total_deductions: totalDeductions,
    total_employer_contributions: totalEmployer,
    total_provisions: totalProvisions,
    net_pay: round(totalEarnings - totalDeductions),
    employer_cost: round(totalEarnings + totalEmployer + totalProvisions),
    lines: [...earnings, ...deductions, ...employer, ...provisions],
  };
}

export function conceptForAbsence(requestType: string): string {
  switch (requestType) {
    case 'incapacidad':
    case 'soat':
      return 'INCAPACIDAD';
    case 'vacaciones':
      return 'VACACIONES';
    case 'permiso':
      return 'PERMISO';
    default:
      return 'LICENCIA';
  }
}

export function conceptAmount(
  concept: PayrollConcept,
  base: number,
): number {
  return amountFor(concept, base);
}
