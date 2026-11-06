import { describe, expect, it } from 'vitest';
import {
  calculatePayroll,
  type PayrollConcept,
  type PayrollInput,
  type PayrollSettings,
} from '../src/modules/tenant/payroll/calculation.js';

const settings: PayrollSettings = {
  smmlv: 1_750_905,
  transport_allowance: 200_000,
  health_employee_pct: 4,
  pension_employee_pct: 4,
  solidarity_pct: 1,
  solidarity_threshold_smmlv: 4,
  health_employer_pct: 8.5,
  pension_employer_pct: 12,
  arl_rates: { I: 0.522, II: 1.044, III: 2.436, IV: 4.35, V: 6.96 },
  sena_pct: 2,
  icbf_pct: 3,
  caja_pct: 4,
  prima_pct: 8.33,
  cesantias_pct: 8.33,
  intereses_cesantias_pct: 1,
  vacaciones_pct: 4.17,
  ibc_min_smmlv: 1,
  ibc_max_smmlv: 25,
};

function concept(
  code: string,
  name: string,
  type: PayrollConcept['concept_type'],
  rate = 0,
  isIbc = false,
): PayrollConcept {
  return {
    code,
    name,
    concept_type: type,
    formula_type: 'percentage',
    base: 'ibc',
    rate,
    amount: 0,
    is_ibc: isIbc,
    is_taxable: false,
  };
}

const concepts: PayrollConcept[] = [
  concept('SALARIO_BASE', 'Salario base', 'earning', 0, true),
  concept('RECARGOS', 'Recargos', 'earning', 0, true),
  concept('HORAS_EXTRA', 'Horas extra', 'earning', 0, true),
  concept('AUXILIO_TRANSPORTE', 'Auxilio de transporte', 'earning', 0, false),
  concept('DED_SALUD', 'Salud', 'deduction', 4),
  concept('DED_PENSION', 'Pensión', 'deduction', 4),
  concept('DED_SOLIDARIDAD', 'Solidaridad', 'deduction', 1),
  concept('APORTE_SALUD_EMPLEADOR', 'Salud empleador', 'employer_contribution', 8.5),
  concept('APORTE_PENSION_EMPLEADOR', 'Pensión empleador', 'employer_contribution', 12),
  concept('APORTE_ARL', 'ARL', 'employer_contribution', 0.522),
  concept('APORTE_SENA', 'SENA', 'employer_contribution', 2),
  concept('APORTE_ICBF', 'ICBF', 'employer_contribution', 3),
  concept('APORTE_CAJA', 'Caja', 'employer_contribution', 4),
  concept('PROV_PRIMA', 'Prima', 'provision', 8.33),
  concept('PROV_CESANTIAS', 'Cesantías', 'provision', 8.33),
  concept('PROV_INTERESES_CESANTIAS', 'Intereses', 'provision', 1),
  concept('PROV_VACACIONES', 'Vacaciones', 'provision', 4.17),
  concept('RETENCION', 'Retención', 'deduction', 0),
];

function input(overrides: Partial<PayrollInput> = {}): PayrollInput {
  return {
    employee_id: 'employee',
    contract_id: 'contract',
    salary_base: 1_750_905,
    days_worked: 30,
    risk_level: 'I',
    lines: [
      {
        concept_code: 'SALARIO_BASE',
        quantity: 30,
        rate: 0,
        base: 1_750_905,
        amount: 1_750_905,
        source: 'contract',
      },
    ],
    ...overrides,
  };
}

describe('calculatePayroll', () => {
  it('calcula aportes y provisiones sobre el salario mínimo', () => {
    const result = calculatePayroll(input(), settings, concepts);

    expect(result.ibc).toBe(1_750_905);
    expect(result.total_earnings).toBe(1_750_905);
    expect(result.total_deductions).toBe(140_072.4);
    expect(result.net_pay).toBe(1_610_832.6);
    expect(result.total_employer_contributions).toBeGreaterThan(0);
    expect(result.total_provisions).toBeGreaterThan(0);
    expect(result.lines.some((line) => line.concept_code === 'DED_SALUD')).toBe(
      true,
    );
    expect(
      result.lines.some(
        (line) => line.concept_code === 'PROV_INTERESES_CESANTIAS',
      ),
    ).toBe(true);
  });

  it('excluye el auxilio de transporte del IBC', () => {
    const result = calculatePayroll(
      input({
        lines: [
          ...input().lines,
          {
            concept_code: 'AUXILIO_TRANSPORTE',
            quantity: 1,
            rate: 0,
            base: 200_000,
            amount: 200_000,
            source: 'shift',
          },
        ],
      }),
      settings,
      concepts,
    );

    expect(result.total_earnings).toBe(1_950_905);
    expect(result.ibc).toBe(1_750_905);
  });

  it('aplica el mínimo de IBC proporcional a los días trabajados', () => {
    const result = calculatePayroll(
      input({
        days_worked: 10,
        lines: [
          {
            concept_code: 'SALARIO_BASE',
            quantity: 10,
            rate: 0,
            base: 100_000,
            amount: 100_000,
            source: 'contract',
          },
        ],
      }),
      settings,
      concepts,
    );

    expect(result.ibc).toBeCloseTo(583_635, 2);
  });

  it('aplica el máximo de 25 SMMLV al IBC', () => {
    const result = calculatePayroll(
      input({
        lines: [
          {
            concept_code: 'SALARIO_BASE',
            quantity: 30,
            rate: 0,
            base: 50_000_000,
            amount: 50_000_000,
            source: 'contract',
          },
        ],
      }),
      settings,
      concepts,
    );

    expect(result.ibc).toBe(43_772_625);
  });

  it('incluye deducciones manuales y calcula solidaridad sobre 4 SMMLV', () => {
    const result = calculatePayroll(
      input({
        lines: [
          {
            concept_code: 'SALARIO_BASE',
            quantity: 30,
            rate: 0,
            base: 7_003_620,
            amount: 7_003_620,
            source: 'contract',
          },
          {
            concept_code: 'RETENCION',
            quantity: 1,
            rate: 0,
            base: 100_000,
            amount: 100_000,
            source: 'adjustment',
          },
        ],
      }),
      settings,
      concepts,
    );

    expect(
      result.lines.some((line) => line.concept_code === 'DED_SOLIDARIDAD'),
    ).toBe(true);
    expect(
      result.lines.some((line) => line.concept_code === 'RETENCION'),
    ).toBe(true);
    expect(result.total_deductions).toBeGreaterThan(100_000);
  });
});
