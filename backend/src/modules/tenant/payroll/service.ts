import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { getEmployeeSettlement } from '../shifts/service.js';
import {
  calculatePayroll,
  conceptForAbsence,
  type PayrollConcept,
  type PayrollInput,
  type PayrollInputLine,
  type PayrollSettings,
} from './calculation.js';
import type {
  PayrollAdjustmentInput,
  PayrollConceptInput,
  PayrollConceptUpdateInput,
  PayrollPeriodCreateInput,
  PayrollSettingsInput,
} from './schemas.js';

export interface PayrollActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

type Settlement = Awaited<ReturnType<typeof getEmployeeSettlement>>;

interface SettingsRow {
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

interface ConceptRow extends PayrollConcept {
  id: string;
  is_active: boolean;
  account_code: string | null;
}

interface EmployeeRow {
  id: string;
  contract_id: string;
  site_id: string | null;
  area_id: string | null;
  salary: number;
  risk_level: string;
}

interface AdjustmentRow {
  id: string;
  employee_id: string;
  concept_code: string;
  amount: number;
  reason: string;
  evidence_path: string | null;
}

function monthBounds(year: number, month: number): { start: string; end: string } {
  const start = `${year}-${String(month).padStart(2, '0')}-01`;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const end = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  return { start, end };
}

function mapSettings(row: SettingsRow): PayrollSettings {
  return {
    smmlv: Number(row.smmlv),
    transport_allowance: Number(row.transport_allowance),
    health_employee_pct: Number(row.health_employee_pct),
    pension_employee_pct: Number(row.pension_employee_pct),
    solidarity_pct: Number(row.solidarity_pct),
    solidarity_threshold_smmlv: Number(row.solidarity_threshold_smmlv),
    health_employer_pct: Number(row.health_employer_pct),
    pension_employer_pct: Number(row.pension_employer_pct),
    arl_rates: row.arl_rates ?? {},
    sena_pct: Number(row.sena_pct),
    icbf_pct: Number(row.icbf_pct),
    caja_pct: Number(row.caja_pct),
    prima_pct: Number(row.prima_pct),
    cesantias_pct: Number(row.cesantias_pct),
    intereses_cesantias_pct: Number(row.intereses_cesantias_pct),
    vacaciones_pct: Number(row.vacaciones_pct),
    ibc_min_smmlv: Number(row.ibc_min_smmlv),
    ibc_max_smmlv: Number(row.ibc_max_smmlv),
  };
}

async function ensureSettings(
  client: PoolClient,
  tenantId: string,
  year: number,
): Promise<SettingsRow> {
  await client.query('SELECT app.seed_payroll_defaults($1, $2)', [tenantId, year]);
  const result = await client.query<SettingsRow>(
    `SELECT year, smmlv::float8, transport_allowance::float8, uvt::float8,
            health_employee_pct::float8, pension_employee_pct::float8,
            solidarity_pct::float8, solidarity_threshold_smmlv::float8,
            health_employer_pct::float8, pension_employer_pct::float8,
            arl_rates, sena_pct::float8, icbf_pct::float8, caja_pct::float8,
            prima_pct::float8, cesantias_pct::float8,
            intereses_cesantias_pct::float8, vacaciones_pct::float8,
            ibc_min_smmlv::float8, ibc_max_smmlv::float8,
            payroll_day, bank_format
       FROM nm.payroll_settings
      WHERE tenant_id = $1 AND year = $2`,
    [tenantId, year],
  );
  const row = result.rows[0];
  if (!row) {
    throw new AppError(
      'internal_error',
      'No se pudo inicializar la configuración de nómina',
      500,
    );
  }
  return row;
}

async function loadConcepts(
  client: PoolClient,
  tenantId: string,
): Promise<ConceptRow[]> {
  const result = await client.query<ConceptRow>(
    `SELECT id, code, name, concept_type, formula_type, base, rate::float8,
            amount::float8, is_ibc, is_taxable, account_code, is_active
       FROM nm.payroll_concepts
      WHERE tenant_id = $1 AND deleted_at IS NULL AND is_active
      ORDER BY concept_type, code`,
    [tenantId],
  );
  return result.rows;
}

function buildInput(
  employee: EmployeeRow,
  settlement: Settlement,
  adjustments: AdjustmentRow[],
): PayrollInput {
  const lines: PayrollInputLine[] = [];
  const workedDates = new Set<string>();
  let transport = 0;

  for (const item of settlement.items) {
    if (item.absence) {
      const amount = Math.max(
        Number(item.estimated_pay) - Number(item.transport_allowance),
        0,
      );
      if (amount > 0) {
        lines.push({
          concept_code: conceptForAbsence(item.status),
          quantity: 1,
          rate: Number(item.payment_percentage ?? 0),
          base: amount,
          amount,
          source: 'absence',
          metadata: {
            shift_date: item.shift_date,
            status: item.status,
            rule: item.payment_rule,
          },
        });
      }
      continue;
    }

    workedDates.add(item.shift_date);
    const base = Math.max(
      Number(item.ordinary_pay) -
        Number(item.night_surcharge) -
        Number(item.holiday_surcharge),
      0,
    );
    const surcharges =
      Number(item.night_surcharge) + Number(item.holiday_surcharge);
    const extra = Number(item.extra_pay);
    if (base > 0) {
      lines.push({
        concept_code: 'SALARIO_BASE',
        quantity: item.hours,
        rate: Number(item.hourly_rate),
        base,
        amount: base,
        source: 'shift',
        metadata: { shift_date: item.shift_date },
      });
    }
    if (surcharges > 0) {
      lines.push({
        concept_code: 'RECARGOS',
        quantity: item.hours,
        rate: 0,
        base,
        amount: surcharges,
        source: 'shift',
        metadata: { shift_date: item.shift_date },
      });
    }
    if (extra > 0) {
      lines.push({
        concept_code: 'HORAS_EXTRA',
        quantity: item.extra_hours,
        rate: 0,
        base,
        amount: extra,
        source: 'shift',
        metadata: { shift_date: item.shift_date },
      });
    }
    transport += Number(item.transport_allowance);
  }

  if (lines.length === 0 && settlement.absences.length === 0) {
    lines.push({
      concept_code: 'SALARIO_BASE',
      quantity: 30,
      rate: 0,
      base: employee.salary,
      amount: employee.salary,
      source: 'contract',
    });
  }

  if (transport > 0) {
    lines.push({
      concept_code: 'AUXILIO_TRANSPORTE',
      quantity: 1,
      rate: 0,
      base: transport,
      amount: transport,
      source: 'shift',
    });
  }

  for (const adjustment of adjustments) {
    lines.push({
      concept_code: adjustment.concept_code,
      quantity: 1,
      rate: 0,
      base: Math.abs(Number(adjustment.amount)),
      amount: Number(adjustment.amount),
      source: 'adjustment',
      metadata: {
        adjustment_id: adjustment.id,
        reason: adjustment.reason,
        evidence_path: adjustment.evidence_path,
      },
    });
  }

  const daysWorked =
    workedDates.size > 0
      ? workedDates.size
      : Math.max(0, 30 - Number(settlement.totals.absence_days ?? 0));

  return {
    employee_id: employee.id,
    contract_id: employee.contract_id,
    salary_base: Number(employee.salary),
    days_worked: daysWorked,
    risk_level: employee.risk_level || 'I',
    lines,
  };
}

export async function getPayrollSettings(
  pool: Pool,
  actor: PayrollActor,
  year: number,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const settings = await ensureSettings(client, actor.tenantId, year);
      return { settings };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updatePayrollSettings(
  pool: Pool,
  actor: PayrollActor,
  input: PayrollSettingsInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      await ensureSettings(client, actor.tenantId, input.year);
      const result = await client.query<SettingsRow>(
        `UPDATE nm.payroll_settings
            SET smmlv = $3,
                transport_allowance = $4,
                uvt = $5,
                health_employee_pct = $6,
                pension_employee_pct = $7,
                solidarity_pct = $8,
                solidarity_threshold_smmlv = $9,
                health_employer_pct = $10,
                pension_employer_pct = $11,
                arl_rates = $12::jsonb,
                sena_pct = $13,
                icbf_pct = $14,
                caja_pct = $15,
                prima_pct = $16,
                cesantias_pct = $17,
                intereses_cesantias_pct = $18,
                vacaciones_pct = $19,
                ibc_min_smmlv = $20,
                ibc_max_smmlv = $21,
                payroll_day = $22,
                bank_format = $23,
                updated_at = now()
          WHERE tenant_id = $1 AND year = $2
          RETURNING year, smmlv::float8, transport_allowance::float8, uvt::float8,
                    health_employee_pct::float8, pension_employee_pct::float8,
                    solidarity_pct::float8, solidarity_threshold_smmlv::float8,
                    health_employer_pct::float8, pension_employer_pct::float8,
                    arl_rates, sena_pct::float8, icbf_pct::float8, caja_pct::float8,
                    prima_pct::float8, cesantias_pct::float8,
                    intereses_cesantias_pct::float8, vacaciones_pct::float8,
                    ibc_min_smmlv::float8, ibc_max_smmlv::float8,
                    payroll_day, bank_format`,
        [
          actor.tenantId,
          input.year,
          input.smmlv,
          input.transport_allowance,
          input.uvt ?? 0,
          input.health_employee_pct,
          input.pension_employee_pct,
          input.solidarity_pct,
          input.solidarity_threshold_smmlv,
          input.health_employer_pct,
          input.pension_employer_pct,
          JSON.stringify(input.arl_rates),
          input.sena_pct,
          input.icbf_pct,
          input.caja_pct,
          input.prima_pct,
          input.cesantias_pct,
          input.intereses_cesantias_pct,
          input.vacaciones_pct,
          input.ibc_min_smmlv,
          input.ibc_max_smmlv,
          input.payroll_day ?? 30,
          input.bank_format ?? 'csv_generic',
        ],
      );
      return { settings: result.rows[0] };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function listPayrollConcepts(
  pool: Pool,
  actor: PayrollActor,
  filters: { concept_type?: string; include_inactive?: boolean } = {},
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const params: unknown[] = [actor.tenantId];
      const where = ['tenant_id = $1', 'deleted_at IS NULL'];
      if (filters.concept_type) {
        params.push(filters.concept_type);
        where.push(`concept_type = $${params.length}`);
      }
      if (!filters.include_inactive) {
        where.push('is_active');
      }
      const result = await client.query<ConceptRow>(
        `SELECT id, code, name, concept_type, formula_type, base, rate::float8,
                amount::float8, is_ibc, is_taxable, account_code, is_active
           FROM nm.payroll_concepts
          WHERE ${where.join(' AND ')}
          ORDER BY concept_type, code`,
        params,
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createPayrollConcept(
  pool: Pool,
  actor: PayrollActor,
  input: PayrollConceptInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const result = await client.query<{ id: string }>(
        `INSERT INTO nm.payroll_concepts
           (tenant_id, code, name, concept_type, formula_type, base, rate,
            amount, is_ibc, is_taxable, account_code, is_active)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
         RETURNING id`,
        [
          actor.tenantId,
          input.code,
          input.name,
          input.concept_type,
          input.formula_type,
          input.base ?? null,
          input.rate ?? 0,
          input.amount ?? 0,
          input.is_ibc ?? false,
          input.is_taxable ?? false,
          input.account_code ?? null,
          input.is_active ?? true,
        ],
      );
      return { id: result.rows[0]!.id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updatePayrollConcept(
  pool: Pool,
  actor: PayrollActor,
  id: string,
  input: PayrollConceptUpdateInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const current = await client.query<ConceptRow>(
        `SELECT id, code, name, concept_type, formula_type, base, rate::float8,
                amount::float8, is_ibc, is_taxable, account_code, is_active
           FROM nm.payroll_concepts
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [id, actor.tenantId],
      );
      const row = current.rows[0];
      if (!row) {
        throw new AppError('not_found', 'Concepto de nómina no encontrado', 404);
      }
      await client.query(
        `UPDATE nm.payroll_concepts
            SET code = $3, name = $4, concept_type = $5, formula_type = $6,
                base = $7, rate = $8, amount = $9, is_ibc = $10,
                is_taxable = $11, account_code = $12, is_active = $13,
                updated_at = now()
          WHERE id = $1 AND tenant_id = $2`,
        [
          id,
          actor.tenantId,
          input.code ?? row.code,
          input.name ?? row.name,
          input.concept_type ?? row.concept_type,
          input.formula_type ?? row.formula_type,
          input.base === undefined ? row.base : input.base,
          input.rate ?? row.rate,
          input.amount ?? row.amount,
          input.is_ibc ?? row.is_ibc,
          input.is_taxable ?? row.is_taxable,
          input.account_code === undefined ? row.account_code : input.account_code,
          input.is_active ?? row.is_active,
        ],
      );
      return { ok: true };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function listPayrollPeriods(
  pool: Pool,
  actor: PayrollActor,
  filters: { year?: number } = {},
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const params: unknown[] = [actor.tenantId];
      let where = 'tenant_id = $1';
      if (filters.year) {
        params.push(filters.year);
        where += ` AND year = $${params.length}`;
      }
      const result = await client.query(
        `SELECT id, year, month, status, start_date::text, end_date::text,
                calculated_at, reviewed_at, approved_at, paid_at, closed_at,
                totals, version
           FROM nm.payroll_periods
          WHERE ${where}
          ORDER BY year DESC, month DESC`,
        params,
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createPayrollPeriod(
  pool: Pool,
  actor: PayrollActor,
  input: PayrollPeriodCreateInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      await ensureSettings(client, actor.tenantId, input.year);
      const { start, end } = monthBounds(input.year, input.month);
      const result = await client.query<{ id: string }>(
        `INSERT INTO nm.payroll_periods
           (tenant_id, year, month, start_date, end_date, created_by)
         VALUES ($1,$2,$3,$4::date,$5::date,$6)
         RETURNING id`,
        [actor.tenantId, input.year, input.month, start, end, actor.userId],
      );
      return { id: result.rows[0]!.id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getPayrollPeriod(
  pool: Pool,
  actor: PayrollActor,
  id: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const period = await client.query(
        `SELECT id, year, month, status, start_date::text, end_date::text,
                calculated_at, reviewed_at, approved_at, paid_at, closed_at,
                reopen_reason, totals, snapshot, version
           FROM nm.payroll_periods
          WHERE id = $1 AND tenant_id = $2`,
        [id, actor.tenantId],
      );
      if (!period.rows[0]) {
        throw new AppError('not_found', 'Periodo de nómina no encontrado', 404);
      }
      const items = await client.query(
        `SELECT i.id, i.employee_id,
                trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
                e.document_number, i.contract_id, i.site_id, i.area_id,
                i.salary_base::float8, i.days_worked::float8, i.ibc::float8,
                i.total_earnings::float8, i.total_deductions::float8,
                i.total_employer_contributions::float8, i.total_provisions::float8,
                i.net_pay::float8, i.employer_cost::float8, i.status
           FROM nm.payroll_items i
           JOIN hr.employees e ON e.id = i.employee_id
          WHERE i.period_id = $1
          ORDER BY e.first_name, e.last_name`,
        [id],
      );
      const lines = await client.query(
        `SELECT l.id, l.item_id, l.concept_code, l.concept_name, l.concept_type,
                l.quantity::float8, l.rate::float8, l.base::float8,
                l.amount::float8, l.source, l.metadata
           FROM nm.payroll_lines l
           JOIN nm.payroll_items i ON i.id = l.item_id
          WHERE i.period_id = $1
          ORDER BY l.item_id, l.concept_type, l.concept_code`,
        [id],
      );
      const adjustments = await client.query(
        `SELECT id, employee_id, concept_code, amount::float8, reason,
                evidence_path, status, created_at
           FROM nm.payroll_adjustments
          WHERE period_id = $1 AND deleted_at IS NULL
          ORDER BY created_at`,
        [id],
      );
      const approvals = await client.query(
        `SELECT id, action, from_status, to_status, user_id, notes, created_at
           FROM nm.payroll_approvals
          WHERE period_id = $1
          ORDER BY created_at`,
        [id],
      );
      return {
        period: period.rows[0],
        items: period.rows[0].status === 'draft' ? [] : items.rows,
        lines: period.rows[0].status === 'draft' ? [] : lines.rows,
        adjustments: adjustments.rows,
        approvals: approvals.rows,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function calculatePayrollPeriod(
  pool: Pool,
  actor: PayrollActor,
  id: string,
) {
  try {
    const context = await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const periodResult = await client.query<{
        version: number;
        started_at: string;
        year: number;
        month: number;
        status: string;
      }>(
        `SELECT year, month, status, version, now()::text AS started_at
           FROM nm.payroll_periods
          WHERE id = $1 AND tenant_id = $2`,
        [id, actor.tenantId],
      );
      const period = periodResult.rows[0];
      if (!period) {
        throw new AppError('not_found', 'Periodo de nómina no encontrado', 404);
      }
      if (['approved', 'paid', 'closed'].includes(period.status)) {
        throw new AppError(
          'conflict',
          'El periodo está aprobado, pagado o cerrado; reábrelo para recalcular',
          409,
        );
      }
      const settings = await ensureSettings(client, actor.tenantId, period.year);
      const concepts = await loadConcepts(client, actor.tenantId);
      const { start, end } = monthBounds(period.year, period.month);
      const employees = await client.query<EmployeeRow>(
        `SELECT e.id, c.id AS contract_id, e.site_id, e.area_id,
                c.base_salary_cop::float8 AS salary,
                coalesce(p.risk_level::text, tp.risk_level::text, 'I') AS risk_level
           FROM hr.employees e
           JOIN hr.contracts c
             ON c.employee_id = e.id
            AND c.tenant_id = e.tenant_id
            AND c.deleted_at IS NULL
            AND c.status = 'active'
            AND c.start_date <= $3::date
            AND (c.end_date IS NULL OR c.end_date >= $2::date)
           LEFT JOIN core.positions p ON p.id = e.position_id
           LEFT JOIN sst.tenant_profiles tp ON tp.tenant_id = e.tenant_id
          WHERE e.tenant_id = $1
            AND e.deleted_at IS NULL
            AND e.employment_status NOT IN ('terminated', 'inactive')
          ORDER BY e.first_name, e.last_name`,
        [actor.tenantId, start, end],
      );
      const adjustments = await client.query<AdjustmentRow>(
        `SELECT id, employee_id, concept_code, amount::float8, reason, evidence_path
           FROM nm.payroll_adjustments
          WHERE period_id = $1 AND tenant_id = $2
            AND status = 'active' AND deleted_at IS NULL`,
        [id, actor.tenantId],
      );
      return {
        period,
        settings,
        concepts,
        employees: employees.rows,
        adjustments: adjustments.rows,
      };
    });

    const inputs: Array<{
      employee: EmployeeRow;
      result: ReturnType<typeof calculatePayroll>;
    }> = [];

    const employees = new Set(context.employees.map(employee => employee.id));
    if (context.adjustments.some(item => !employees.has(item.employee_id))) {
      throw new AppError('conflict', 'Hay ajustes de colaboradores fuera de la liquidación. Revisa sus contratos y ajustes.', 409);
    }
    for (const employee of context.employees) {
      const settlement = await getEmployeeSettlement(
        pool,
        actor,
        employee.id,
        `${context.period.year}-${String(context.period.month).padStart(2, '0')}`,
      );
      const employeeAdjustments = context.adjustments.filter(
        (item) => item.employee_id === employee.id,
      );
      const input = buildInput(employee, settlement, employeeAdjustments);
      inputs.push({
        employee,
        result: calculatePayroll(
          input,
          mapSettings(context.settings),
          context.concepts,
        ),
      });
    }

    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const current = await client.query<{ status: string; version: number }>(
        `SELECT status, version FROM nm.payroll_periods
          WHERE id = $1 AND tenant_id = $2 FOR UPDATE`,
        [id, actor.tenantId],
      );
      if (!current.rows[0]) {
        throw new AppError('not_found', 'Periodo de nómina no encontrado', 404);
      }
      if (['approved', 'paid', 'closed'].includes(current.rows[0].status)) {
        throw new AppError('conflict', 'El periodo cambió de estado', 409);
      }

      if (
        current.rows[0].version !== context.period.version ||
        await payrollSourcesChanged(client, actor.tenantId, id, context.period.year,
          context.period.month, context.period.started_at)
      ) {
        throw new AppError('conflict', 'Los datos cambiaron durante el cálculo. Vuelve a calcular la nómina.', 409);
      }

      await client.query(
        'DELETE FROM nm.payroll_items WHERE period_id = $1 AND tenant_id = $2',
        [id, actor.tenantId],
      );

      for (const { employee, result } of inputs) {
        const item = await client.query<{ id: string }>(
          `INSERT INTO nm.payroll_items
             (period_id, tenant_id, employee_id, contract_id, site_id, area_id,
              salary_base, days_worked, ibc, total_earnings, total_deductions,
              total_employer_contributions, total_provisions, net_pay,
              employer_cost, status)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'calculated')
           RETURNING id`,
          [
            id,
            actor.tenantId,
            employee.id,
            employee.contract_id,
            employee.site_id,
            employee.area_id,
            result.salary_base,
            result.days_worked,
            result.ibc,
            result.total_earnings,
            result.total_deductions,
            result.total_employer_contributions,
            result.total_provisions,
            result.net_pay,
            result.employer_cost,
          ],
        );
        const itemId = item.rows[0]!.id;
        for (const line of result.lines) {
          await client.query(
            `INSERT INTO nm.payroll_lines
               (item_id, tenant_id, concept_code, concept_name, concept_type,
                quantity, rate, base, amount, source, metadata)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb)`,
            [
              itemId,
              actor.tenantId,
              line.concept_code,
              line.concept_name,
              line.concept_type,
              line.quantity,
              line.rate,
              line.base,
              line.amount,
              line.source,
              JSON.stringify(line.metadata ?? {}),
            ],
          );
          if (line.concept_type === 'provision') {
            await client.query(
              `INSERT INTO nm.payroll_provisions
                 (period_id, item_id, tenant_id, employee_id, concept_code,
                  base, rate, amount)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
               ON CONFLICT (period_id, employee_id, concept_code) DO UPDATE
                 SET base = EXCLUDED.base,
                     rate = EXCLUDED.rate,
                     amount = EXCLUDED.amount`,
              [
                id,
                itemId,
                actor.tenantId,
                employee.id,
                line.concept_code,
                line.base,
                line.rate,
                line.amount,
              ],
            );
          }
        }
      }

      const totals = {
        employees: inputs.length,
        total_earnings: inputs.reduce(
          (total, item) => total + item.result.total_earnings,
          0,
        ),
        total_deductions: inputs.reduce(
          (total, item) => total + item.result.total_deductions,
          0,
        ),
        total_employer_contributions: inputs.reduce(
          (total, item) => total + item.result.total_employer_contributions,
          0,
        ),
        total_provisions: inputs.reduce(
          (total, item) => total + item.result.total_provisions,
          0,
        ),
        net_pay: inputs.reduce((total, item) => total + item.result.net_pay, 0),
        employer_cost: inputs.reduce(
          (total, item) => total + item.result.employer_cost,
          0,
        ),
      };

      await client.query(
        `UPDATE nm.payroll_periods
            SET status = 'calculated', calculated_at = $5::timestamptz, calculated_by = $3,
                reviewed_at = NULL, reviewed_by = NULL,
                totals = $4::jsonb, version = version + 1, updated_at = now()
          WHERE id = $1 AND tenant_id = $2`,
        [id, actor.tenantId, actor.userId, JSON.stringify(totals), context.period.started_at],
      );
      await client.query(
        `INSERT INTO nm.payroll_approvals
           (period_id, tenant_id, action, from_status, to_status, user_id, notes)
         VALUES ($1,$2,'calculated',$3,'calculated',$4,'Cálculo de nómina')`,
        [id, actor.tenantId, current.rows[0].status, actor.userId],
      );
      return { ok: true, totals };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

async function transitionPeriod(
  pool: Pool,
  actor: PayrollActor,
  id: string,
  from: string[],
  to: string,
  action: string,
  notes?: string,
) {
  return withTransaction(pool, async (client) => {
    await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
    const current = await client.query<{ status: string }>(
      `SELECT status FROM nm.payroll_periods
        WHERE id = $1 AND tenant_id = $2 FOR UPDATE`,
      [id, actor.tenantId],
    );
    const row = current.rows[0];
    if (!row) {
      throw new AppError('not_found', 'Periodo de nómina no encontrado', 404);
    }
    if (!from.includes(row.status)) {
      throw new AppError(
        'conflict',
        `El periodo está en estado ${row.status} y no permite ${action}`,
        409,
      );
    }
    const timestampColumn =
      to === 'reviewed'
        ? 'reviewed'
        : to === 'approved'
          ? 'approved'
          : to === 'paid'
            ? 'paid'
            : 'closed';
    await client.query(
      `UPDATE nm.payroll_periods
          SET status = $3,
              ${timestampColumn}_at = now(),
              ${timestampColumn}_by = $4,
              updated_at = now()
        WHERE id = $1 AND tenant_id = $2`,
      [id, actor.tenantId, to, actor.userId],
    );
    await client.query(
      `INSERT INTO nm.payroll_approvals
         (period_id, tenant_id, action, from_status, to_status, user_id, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [id, actor.tenantId, action, row.status, to, actor.userId, notes ?? null],
    );
    return { status: to };
  });
}

export async function reviewPayrollPeriod(
  pool: Pool,
  actor: PayrollActor,
  id: string,
) {
  try {
    return await transitionPeriod(pool, actor, id, ['calculated'], 'reviewed', 'reviewed');
  } catch (error) {
    throw mapPostgresError(error);
  }
}

async function payrollSourcesChanged(
  client: PoolClient,
  tenantId: string,
  periodId: string,
  year: number,
  month: number,
  since: string,
): Promise<boolean> {
  const { start, end } = monthBounds(year, month);
  // Comparar en PostgreSQL para conservar microsegundos e incluir bajas lógicas.
  const result = await client.query<{ changed: boolean }>(
    `SELECT EXISTS (
       SELECT 1 FROM nm.shift_assignments
        WHERE tenant_id = $1 AND shift_date BETWEEN $2::date AND $3::date
          AND greatest(updated_at, deleted_at) > $4::timestamptz
       UNION ALL
       SELECT 1 FROM hr.contracts c
        WHERE c.tenant_id = $1 AND greatest(c.updated_at, c.deleted_at) > $4::timestamptz
          AND ((c.start_date <= $3::date AND (c.end_date IS NULL OR c.end_date >= $2::date))
               OR EXISTS (
                 SELECT 1 FROM nm.payroll_items i
                  WHERE i.tenant_id = $1 AND i.period_id = $5 AND i.contract_id = c.id
               ))
       UNION ALL
       SELECT 1 FROM hr.employee_requests
        WHERE tenant_id = $1 AND start_date <= $3::date
          AND coalesce(end_date, start_date) >= $2::date
          AND greatest(updated_at, deleted_at) > $4::timestamptz
       UNION ALL
       SELECT 1 FROM nm.payroll_adjustments
        WHERE tenant_id = $1 AND period_id = $5
          AND greatest(updated_at, deleted_at) > $4::timestamptz
       UNION ALL
       SELECT 1 FROM nm.payroll_settings
        WHERE tenant_id = $1 AND year = $6 AND updated_at > $4::timestamptz
       UNION ALL
       SELECT 1 FROM nm.payroll_concepts
        WHERE tenant_id = $1 AND greatest(updated_at, deleted_at) > $4::timestamptz
     ) AS changed`,
    [tenantId, start, end, since, periodId, year],
  );
  return result.rows[0]!.changed;
}

async function invalidateCalculation(client: PoolClient, tenantId: string, id: string) {
  await client.query(
    `UPDATE nm.payroll_periods
        SET status = 'draft', calculated_at = NULL, calculated_by = NULL,
            reviewed_at = NULL, reviewed_by = NULL, totals = '{}'::jsonb,
            version = version + 1, updated_at = now()
      WHERE id = $1 AND tenant_id = $2 AND status IN ('draft','calculated','reviewed')`,
    [id, tenantId],
  );
}

export async function approvePayrollPeriod(
  pool: Pool,
  actor: PayrollActor,
  id: string,
) {
  try {
    const approved = await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const period = await client.query<{
        id: string;
        status: string;
        year: number;
        month: number;
        calculated_at: string | null;
        totals: Record<string, unknown>;
      }>(
        `SELECT id, status, year, month, calculated_at::text AS calculated_at, totals
           FROM nm.payroll_periods
          WHERE id = $1 AND tenant_id = $2 FOR UPDATE`,
        [id, actor.tenantId],
      );
      const row = period.rows[0];
      if (!row) {
        throw new AppError('not_found', 'Periodo de nómina no encontrado', 404);
      }
      if (!['calculated', 'reviewed'].includes(row.status)) {
        throw new AppError('conflict', 'El periodo no está listo para aprobar', 409);
      }

      if (!row.calculated_at || await payrollSourcesChanged(
        client, actor.tenantId, id, row.year, row.month, row.calculated_at,
      )) {
        await invalidateCalculation(client, actor.tenantId, id);
        return null;
      }
      const items = await client.query(
        `SELECT * FROM nm.payroll_items WHERE period_id = $1 AND tenant_id = $2`,
        [id, actor.tenantId],
      );
      if (items.rows.length === 0) {
        throw new AppError('conflict', 'No hay colaboradores calculados', 409);
      }
      const lines = await client.query(
        `SELECT l.* FROM nm.payroll_lines l
          JOIN nm.payroll_items i ON i.id = l.item_id
         WHERE i.period_id = $1 AND i.tenant_id = $2 AND l.tenant_id = $2`,
        [id, actor.tenantId],
      );
      const snapshot = JSON.stringify({
        period: row,
        items: items.rows,
        lines: lines.rows,
      });
      await client.query(
        `UPDATE nm.payroll_periods
            SET status = 'approved', approved_at = now(), approved_by = $3,
                snapshot = $4::jsonb, updated_at = now()
          WHERE id = $1 AND tenant_id = $2`,
        [id, actor.tenantId, actor.userId, snapshot],
      );
      await client.query(
        `INSERT INTO nm.payroll_approvals
           (period_id, tenant_id, action, from_status, to_status, user_id, notes)
         VALUES ($1,$2,'approved',$3,'approved',$4,'Aprobación de nómina')`,
        [id, actor.tenantId, row.status, actor.userId],
      );
      return { status: 'approved' };
    });
    // El borrador debe quedar confirmado antes de devolver el conflicto.
    if (!approved) {
      throw new AppError('conflict', 'La nómina cambió desde el cálculo. Recalcula antes de aprobar.', 409);
    }
    return approved;
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function payPayrollPeriod(
  pool: Pool,
  actor: PayrollActor,
  id: string,
) {
  try {
    return await transitionPeriod(pool, actor, id, ['approved'], 'paid', 'paid');
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function closePayrollPeriod(
  pool: Pool,
  actor: PayrollActor,
  id: string,
) {
  try {
    return await transitionPeriod(pool, actor, id, ['paid'], 'closed', 'closed');
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function reopenPayrollPeriod(
  pool: Pool,
  actor: PayrollActor,
  id: string,
  reason: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const current = await client.query<{ status: string }>(
        `SELECT status FROM nm.payroll_periods
          WHERE id = $1 AND tenant_id = $2 FOR UPDATE`,
        [id, actor.tenantId],
      );
      const row = current.rows[0];
      if (!row) {
        throw new AppError('not_found', 'Periodo de nómina no encontrado', 404);
      }
      if (!['approved', 'paid', 'closed'].includes(row.status)) {
        throw new AppError('conflict', 'El periodo no requiere reapertura', 409);
      }
      await client.query(
        `UPDATE nm.payroll_periods
            SET status = 'calculated', approved_at = NULL, approved_by = NULL,
                paid_at = NULL, paid_by = NULL, closed_at = NULL, closed_by = NULL,
                reopen_reason = $3, version = version + 1, updated_at = now()
          WHERE id = $1 AND tenant_id = $2`,
        [id, actor.tenantId, reason],
      );
      await client.query(
        `INSERT INTO nm.payroll_approvals
           (period_id, tenant_id, action, from_status, to_status, user_id, notes)
         VALUES ($1,$2,'reopened',$3,'calculated',$4,$5)`,
        [id, actor.tenantId, row.status, actor.userId, reason],
      );
      return { status: 'calculated' };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function addPayrollAdjustment(
  pool: Pool,
  actor: PayrollActor,
  periodId: string,
  input: PayrollAdjustmentInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const period = await client.query<{ status: string }>(
        `SELECT status FROM nm.payroll_periods
          WHERE id = $1 AND tenant_id = $2 FOR UPDATE`,
        [periodId, actor.tenantId],
      );
      const row = period.rows[0];
      if (!row) {
        throw new AppError('not_found', 'Periodo de nómina no encontrado', 404);
      }
      if (!['draft', 'calculated', 'reviewed'].includes(row.status)) {
        throw new AppError('conflict', 'El periodo no admite ajustes', 409);
      }
      const concept = await client.query<{ concept_type: string }>(
        `SELECT concept_type FROM nm.payroll_concepts
          WHERE tenant_id = $1 AND code = $2 AND deleted_at IS NULL AND is_active`,
        [actor.tenantId, input.concept_code],
      );
      if (!concept.rows[0]) {
        throw new AppError('bad_request', 'El concepto no existe o está inactivo', 400);
      }
      if (!['earning', 'deduction'].includes(concept.rows[0].concept_type)) {
        throw new AppError(
          'bad_request',
          'Solo se pueden ajustar devengos o deducciones',
          400,
        );
      }
      const employee = await client.query(
        `SELECT 1 FROM hr.employees
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [input.employee_id, actor.tenantId],
      );
      if (!employee.rowCount) {
        throw new AppError('bad_request', 'El colaborador no pertenece a la empresa', 400);
      }
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO nm.payroll_adjustments
           (period_id, tenant_id, employee_id, concept_code, amount, reason,
            evidence_path, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         RETURNING id`,
        [
          periodId,
          actor.tenantId,
          input.employee_id,
          input.concept_code,
          input.amount,
          input.reason,
          input.evidence_path ?? null,
          actor.userId,
        ],
      );
      await invalidateCalculation(client, actor.tenantId, periodId);
      return { id: inserted.rows[0]!.id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getPayrollItem(
  pool: Pool,
  actor: PayrollActor,
  id: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const item = await client.query(
        `SELECT i.id, i.period_id, i.employee_id,
                trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
                e.document_number, i.salary_base::float8, i.days_worked::float8,
                i.ibc::float8, i.total_earnings::float8, i.total_deductions::float8,
                i.total_employer_contributions::float8, i.total_provisions::float8,
                i.net_pay::float8, i.employer_cost::float8
           FROM nm.payroll_items i
           JOIN hr.employees e ON e.id = i.employee_id
          JOIN nm.payroll_periods p ON p.id = i.period_id AND p.tenant_id = i.tenant_id
          WHERE i.id = $1 AND i.tenant_id = $2 AND p.status <> 'draft'`,
        [id, actor.tenantId],
      );
      const row = item.rows[0];
      if (!row) {
        throw new AppError('not_found', 'Ítem de nómina no encontrado', 404);
      }
      const lines = await client.query(
        `SELECT id, concept_code, concept_name, concept_type,
                quantity::float8, rate::float8, base::float8,
                amount::float8, source, metadata
           FROM nm.payroll_lines
          WHERE item_id = $1
          ORDER BY concept_type, concept_code`,
        [id],
      );
      return { item: row, lines: lines.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
