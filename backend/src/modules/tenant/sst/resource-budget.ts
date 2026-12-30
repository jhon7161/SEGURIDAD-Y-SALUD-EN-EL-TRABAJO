import { evidenceBlockSql, evidenceYearSql } from './evidence-policy.js';
import { isDeepStrictEqual } from 'node:util';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { AppError } from '../../../lib/errors.js';
import type { SaveStandardRecordInput } from './workspace-schemas.js';
import { assertCycleEditable } from './year.js';

const amount = z.number().finite().min(0).max(999999999999.99).multipleOf(0.01);
const resourceRowSchema = z
  .object({
    id: z.string().min(1).max(100),
    source: z.enum(['manual', 'epp']).default('manual'),
    category: z.string().trim().min(1).max(100),
    name: z.string().trim().min(1).max(200),
    approved: amount,
    executed: amount.default(0),
    committed: amount.default(0),
    responsible: z.string().trim().max(200).default(''),
    start_date: z.union([z.iso.date(), z.literal('')]).default(''),
    end_date: z.union([z.iso.date(), z.literal('')]).default(''),
    evidence_path: z.string().trim().max(2000).default(''),
    notes: z.string().trim().max(4000).default(''),
  })
  .refine(
    (row) => !row.start_date || !row.end_date || row.end_date >= row.start_date,
    'La fecha de fin del rubro no puede ser anterior al inicio',
  );
const rowsSchema = z
  .array(resourceRowSchema)
  .max(500)
  .refine(
    (rows) => new Set(rows.map((row) => row.id)).size === rows.length,
    'No se permiten rubros duplicados',
  );
export type ResourceBudgetRow = z.infer<typeof resourceRowSchema>;

const simpleBudgetSchema = z.object({
  approved_total: amount.default(0),
  approved_date: z.union([z.iso.date(), z.literal('')]).default(''),
  responsible_name: z.string().trim().max(200).default(''),
  evidence_path: z.string().trim().max(2000).default(''),
  notes: z.string().trim().max(4000).default(''),
});

const expenseSchema = z.object({
  id: z.string().min(1).max(100),
  date: z.union([z.iso.date(), z.literal('')]).default(''),
  category: z.string().trim().min(1).max(100),
  description: z.string().trim().min(1).max(300),
  amount,
  provider: z.string().trim().max(200).default(''),
  support_path: z.string().trim().max(2000).default(''),
  invoice_path: z.string().trim().max(2000).default(''),
  invoice_name: z.string().trim().max(300).default(''),
  contract_path: z.string().trim().max(2000).default(''),
  contract_name: z.string().trim().max(300).default(''),
  notes: z.string().trim().max(2000).default(''),
});

const expensesSchema = z
  .array(expenseSchema)
  .max(2000)
  .refine(
    (items) => new Set(items.map((item) => item.id)).size === items.length,
    'No se permiten gastos duplicados',
  );

const nextYearSchema = z.object({
  base: z.enum(['approved', 'executed', 'epp']).default('approved'),
  adjustment_pct: z.number().finite().min(0).max(100).default(5),
});

export type SimpleBudget = z.infer<typeof simpleBudgetSchema>;
export type ResourceExpense = z.infer<typeof expenseSchema>;
export type ResourceNextYear = z.infer<typeof nextYearSchema>;

function hasSimpleBudget(payload: Record<string, unknown>): boolean {
  return (
    Boolean(payload.budget) ||
    (Array.isArray(payload.expenses) && payload.expenses.length > 0)
  );
}

export function simpleExpensesTotal(
  expenses: ResourceExpense[],
): number {
  return expenses.reduce((sum, item) => sum + Number(item.amount), 0);
}

interface ProjectionItem {
  code: string;
  name: string;
  quantity: number;
  workers: number;
  unit_cost: number;
  total: number;
}
interface EppBudget {
  id: string;
  year: number;
  projected_amount: number;
  executed_amount: number;
  notes: string | null;
}
export interface ResourceBudgetSources {
  epp_budget: EppBudget | null;
  epp_committed: number;
  projection: {
    items: ProjectionItem[];
    total: number;
    active_workers: number;
  };
}
interface BudgetPlan {
  year: number;
  responsible_name: string;
  resources: {
    id: string;
    category: string;
    name: string;
    approved: number;
    responsible: string;
    start_date: string;
    end_date: string;
  }[];
}
export interface ResourceBudgetApproval {
  approved_by_name: string;
  approved_date: string;
  evidence_id: string;
  registered_by: string;
  registered_at: string;
  approved_total: number;
  plan: BudgetPlan;
}
const money = (value: number) => Math.round(value * 100) / 100;

export async function loadResourceBudgetSources(
  client: PoolClient,
  tenantId: string,
  year: number,
): Promise<ResourceBudgetSources> {
  const budget = await client.query<EppBudget>(
    `SELECT id, year, projected_amount::float8, executed_amount::float8, notes
       FROM sst.epp_budgets
      WHERE tenant_id = $1 AND year = $2 AND category = 'epp'`,
    [tenantId, year],
  );
  const commitments = await client.query<{ amount: number }>(
    `SELECT COALESCE(sum(pr.total), 0)::float8 AS amount
       FROM sst.purchase_requests pr
       LEFT JOIN sst.epp_budgets b ON b.id = pr.budget_id AND b.tenant_id = pr.tenant_id
      WHERE pr.tenant_id = $1 AND pr.status IN ('aprobado', 'comprado')
        AND COALESCE(b.year, EXTRACT(year FROM pr.created_at)::int) = $2`,
    [tenantId, year],
  );
  const projection = await client.query<{
    items: ProjectionItem[];
    active_workers: number;
  }>(
    `WITH active AS (
       SELECT id, position_id, area_id FROM hr.employees
        WHERE tenant_id = $1 AND deleted_at IS NULL AND employment_status = 'active'
     ), needs AS (
       SELECT a.id AS employee_id, e.id, e.code, e.name, e.reference_unit_cost,
              max(m.quantity * CASE WHEN m.replacement_frequency_days > 0
                THEN GREATEST(1, ceil(365.0 / m.replacement_frequency_days)) ELSE 1 END) AS quantity
         FROM active a
         JOIN sst.epp_position_matrix m ON m.position_id = a.position_id
          AND m.tenant_id = $1 AND (m.area_id IS NULL OR m.area_id = a.area_id)
         JOIN sst.epp_catalog e ON e.id = m.epp_id AND e.tenant_id = $1 AND e.deleted_at IS NULL
        GROUP BY a.id, e.id, e.code, e.name, e.reference_unit_cost
     ), items AS (
       SELECT code, name, sum(quantity)::float8 AS quantity, count(*)::int AS workers,
              reference_unit_cost::float8 AS unit_cost,
              (sum(quantity) * reference_unit_cost)::float8 AS total
         FROM needs GROUP BY code, name, reference_unit_cost
     )
     SELECT COALESCE((SELECT jsonb_agg(items ORDER BY name) FROM items), '[]'::jsonb) AS items,
            (SELECT count(*)::int FROM active) AS active_workers`,
    [tenantId],
  );
  const items = projection.rows[0]?.items ?? [];
  return {
    epp_budget: budget.rows[0] ?? null,
    epp_committed: money(commitments.rows[0]?.amount ?? 0),
    projection: {
      items,
      total: money(items.reduce((sum, item) => sum + item.total, 0)),
      active_workers: projection.rows[0]?.active_workers ?? 0,
    },
  };
}

export function resourceBudgetPayload(
  payload: Record<string, unknown>,
  year: number,
): Record<string, unknown> {
  const budgets = payload.budgets as
    Record<string, Record<string, unknown>> | undefined;
  if (budgets) return budgets[String(year)] ?? {};
  const legacyYear = (
    payload.epp_budget_reference as { year?: number } | undefined
  )?.year;
  return legacyYear && legacyYear !== year ? {} : payload;
}

export function resourceBudgetRows(
  payload: Record<string, unknown>,
  sources: ResourceBudgetSources,
  year: number,
): ResourceBudgetRow[] {
  const parsed = rowsSchema.safeParse(payload.resources ?? []);
  if (!parsed.success)
    throw new AppError(
      'bad_request',
      `Revisa los rubros del presupuesto: ${parsed.error.issues[0]?.message}`,
      400,
    );
  const stored = parsed.data;
  const reference = payload.epp_budget_reference as { id?: string } | undefined;
  const managed = stored.filter(
    (row) =>
      row.source === 'epp' ||
      (reference?.id &&
        row.category === 'EPP' &&
        row.name === 'Presupuesto EPP del módulo'),
  );
  if (managed.length > 1)
    throw new AppError(
      'bad_request',
      'Solo puede existir un rubro automático de EPP.',
      400,
    );
  const old = managed[0];
  const manual = stored.filter((row) => !managed.includes(row));
  if (
    manual.length >= 500 ||
    manual.some((row) => row.id === (old?.id ?? `epp:${year}`))
  )
    throw new AppError(
      'bad_request',
      'Revisa la cantidad y los identificadores de los rubros adicionales.',
      400,
    );
  return [
    {
      id: old?.id ?? `epp:${year}`,
      source: 'epp',
      category: 'EPP',
      name: 'EPP anual integrado',
      approved: money(
        sources.epp_budget?.projected_amount ?? sources.projection.total,
      ),
      executed: money(sources.epp_budget?.executed_amount ?? 0),
      committed: sources.epp_committed,
      responsible: old?.responsible ?? '',
      start_date: old?.start_date ?? `${year}-01-01`,
      end_date: old?.end_date ?? `${year}-12-31`,
      evidence_path: old?.evidence_path ?? '',
      notes: old?.notes ?? sources.epp_budget?.notes ?? '',
    },
    ...manual,
  ];
}

function budgetPlan(
  rows: ResourceBudgetRow[],
  responsible: string,
  year: number,
): BudgetPlan {
  return {
    year,
    responsible_name: responsible.trim(),
    resources: rows
      .map(
        ({
          id,
          category,
          name,
          approved,
          responsible,
          start_date,
          end_date,
        }) => ({
          id,
          category,
          name,
          approved,
          responsible,
          start_date,
          end_date,
        }),
      )
      .sort((a, b) => a.id.localeCompare(b.id)),
  };
}

export function resourceBudgetView(
  payload: Record<string, unknown>,
  sources: ResourceBudgetSources,
  year: number,
) {
  if (hasSimpleBudget(payload)) {
    const budget = simpleBudgetSchema.safeParse(payload.budget ?? {});
    const expenses = expensesSchema.safeParse(payload.expenses ?? []);
    const nextYear = nextYearSchema.safeParse(payload.next_year ?? {});
    if (!budget.success || !expenses.success || !nextYear.success) {
      throw new AppError(
        'bad_request',
        'Revisa el presupuesto aprobado, los gastos y la proyección del próximo año.',
        400,
      );
    }
    const approved = money(budget.data.approved_total);
    const executed = money(simpleExpensesTotal(expenses.data));
    const baseAmount =
      nextYear.data.base === 'executed'
        ? executed
        : nextYear.data.base === 'epp'
          ? money(sources.projection.total)
          : approved;
    return {
      ...sources,
      mode: 'simple' as const,
      budget: budget.data,
      expenses: expenses.data,
      approved_total: approved,
      executed_total: executed,
      remaining_total: money(approved - executed),
      execution_pct:
        approved > 0
          ? Number(((executed / approved) * 100).toFixed(2))
          : 0,
      next_year: {
        ...nextYear.data,
        base_amount: baseAmount,
        projected_total: money(
          baseAmount * (1 + nextYear.data.adjustment_pct / 100),
        ),
      },
      rows: [] as ResourceBudgetRow[],
      approval: null,
      approval_current: false,
    };
  }

  const rows = resourceBudgetRows(payload, sources, year);
  const approval =
    (payload.budget_approval as ResourceBudgetApproval | null | undefined) ??
    null;
  const approvalCurrent = Boolean(
    approval &&
    isDeepStrictEqual(
      approval.plan,
      budgetPlan(rows, String(payload.responsible_name ?? ''), year),
    ),
  );
  const approvedTotal = money(
    approval?.approved_total ?? rows.reduce((sum, row) => sum + row.approved, 0),
  );
  const executedTotal = money(
    rows.reduce((sum, row) => sum + row.executed, 0),
  );
  return {
    ...sources,
    mode: 'legacy' as const,
    budget: null,
    expenses: [] as ResourceExpense[],
    approved_total: approvedTotal,
    executed_total: executedTotal,
    remaining_total: money(approvedTotal - executedTotal),
    execution_pct:
      approvedTotal > 0
        ? Number(((executedTotal / approvedTotal) * 100).toFixed(2))
        : 0,
    next_year: null,
    rows,
    approval,
    approval_current: approvalCurrent,
  };
}

export const budgetSupportSql = `SELECT id FROM sst.standard_evidence e
  WHERE id = $1 AND tenant_id = $2 AND standard_code = '1.1.3'
    AND deleted_at IS NULL AND signed_date IS NOT NULL AND signed_date = $3::date
    AND ${evidenceYearSql} = $4 AND (${evidenceBlockSql}) IS NULL`;

export async function prepareResourceBudget(
  client: PoolClient,
  actor: { tenantId: string; userId: string },
  input: SaveStandardRecordInput,
  previous: Record<string, unknown> | null,
  year: number,
) {
  await assertCycleEditable(client, actor.tenantId, year);
  const finalized = await client.query(
    `SELECT 1 FROM sst.self_assessments WHERE tenant_id = $1 AND year = $2 AND status = 'finalized'`,
    [actor.tenantId, year],
  );
  if (finalized.rowCount)
    throw new AppError(
      'conflict',
      'La autoevaluación está finalizada; el presupuesto está en solo lectura.',
      409,
    );
  const sources = await loadResourceBudgetSources(client, actor.tenantId, year);
  const todayIso = new Date().toISOString().slice(0, 10);

  if (hasSimpleBudget(input.payload)) {
    const budget = simpleBudgetSchema.safeParse(input.payload.budget ?? {});
    const expenses = expensesSchema.safeParse(input.payload.expenses ?? {});
    const nextYear = nextYearSchema.safeParse(input.payload.next_year ?? {});
    if (!budget.success || !expenses.success || !nextYear.success) {
      throw new AppError(
        'bad_request',
        'Revisa el presupuesto aprobado, los gastos y la proyección del próximo año.',
        400,
      );
    }
    if (budget.data.approved_date && budget.data.approved_date > todayIso) {
      throw new AppError(
        'bad_request',
        'La fecha de aprobación del presupuesto no puede estar en el futuro.',
        400,
      );
    }
    const approved = money(budget.data.approved_total);
    const executed = money(simpleExpensesTotal(expenses.data));
    return {
      ...input,
      status: approved > 0 ? ('complete' as const) : ('in_progress' as const),
      summary: `Presupuesto SST ${year}: aprobado ${approved} COP; ejecutado ${executed} COP; saldo ${money(approved - executed)} COP.`,
      payload: {
        budgets: {
          ...((previous?.budgets as
            | Record<string, Record<string, unknown>>
            | undefined) ?? {}),
          [String(year)]: {
            ...input.payload,
            budget: budget.data,
            expenses: expenses.data,
            next_year: nextYear.data,
          },
        },
      },
    };
  }

  const rows = resourceBudgetRows(input.payload, sources, year);
  const fields = z
    .object({
      responsible_name: z.string().trim().max(200).default(''),
      inflation_pct: z.number().finite().min(0).max(100).default(0),
    })
    .safeParse(input.payload);
  if (!fields.success)
    throw new AppError(
      'bad_request',
      'Revisa el responsable y la inflación (entre 0 y 100 %).',
      400,
    );
  const responsibleName = fields.data.responsible_name;
  const inflation = fields.data.inflation_pct;
  const plan = budgetPlan(rows, responsibleName, year);
  const previousYear = resourceBudgetPayload(previous ?? {}, year);
  let approval =
    (previousYear.budget_approval as
      ResourceBudgetApproval | null | undefined) ?? null;
  if (input.resource_approval) {
    if (!responsibleName)
      throw new AppError(
        'bad_request',
        'Indica quién administra el presupuesto.',
        400,
      );
    const total = money(rows.reduce((sum, row) => sum + row.approved, 0));
    if (total <= 0)
      throw new AppError(
        'bad_request',
        'El presupuesto solicitado debe ser mayor a cero.',
        400,
      );
    const submittedEpp = rowsSchema
      .parse(input.payload.resources ?? [])
      .find((row) => row.source === 'epp');
    if (!submittedEpp || submittedEpp.approved !== rows[0]!.approved)
      throw new AppError(
        'conflict',
        'La estimación de EPP cambió. Recarga y revisa los valores antes de aprobar.',
        409,
      );
    const today = new Date().toISOString().slice(0, 10);
    if (input.resource_approval.approved_date > today)
      throw new AppError(
        'bad_request',
        'La fecha de aprobación no puede estar en el futuro.',
        400,
      );
    const evidence = await client.query(
      budgetSupportSql,
      [
        input.resource_approval.evidence_id,
        actor.tenantId,
        input.resource_approval.approved_date, year,
      ],
    );
    if (!evidence.rowCount)
      throw new AppError(
        'bad_request',
        'Selecciona un soporte firmado y vigente de este estándar y año, con la misma fecha de aprobación.',
        400,
      );
    if (
      !approval ||
      !isDeepStrictEqual(approval.plan, plan) ||
      approval.approved_by_name !== input.resource_approval.approved_by_name ||
      approval.approved_date !== input.resource_approval.approved_date ||
      approval.evidence_id !== input.resource_approval.evidence_id
    ) {
      approval = {
        ...input.resource_approval,
        registered_by: actor.userId,
        registered_at: new Date().toISOString(),
        approved_total: total,
        plan,
      };
    }
  }
  const support = approval
    ? await client.query(
        budgetSupportSql,
        [approval.evidence_id, actor.tenantId, approval.approved_date, year],
      )
    : null;
  const current = Boolean(
    approval && support?.rowCount && isDeepStrictEqual(approval.plan, plan),
  );
  if (!current && (input.status === 'complete' || input.status === 'verified'))
    throw new AppError(
      'bad_request',
      'Registra la aprobación de la alta dirección para completar este presupuesto.',
      400,
    );
  return {
    ...input,
    status: current ? ('complete' as const) : ('in_progress' as const),
    summary: `Presupuesto SST ${year}: solicitado ${money(rows.reduce((sum, row) => sum + row.approved, 0))} COP; aprobado ${approval?.plan.year === year ? approval.approved_total : 0} COP.`,
    payload: {
      budgets: {
        ...((previous?.budgets as
          Record<string, Record<string, unknown>> | undefined) ??
          (previous &&
          (previous.epp_budget_reference as { year?: number } | undefined)?.year
            ? {
                [String(
                  (previous.epp_budget_reference as { year: number }).year,
                )]: previous,
              }
            : {})),
        [String(year)]: {
          ...input.payload,
          resources: rows,
          responsible_name: responsibleName,
          inflation_pct: inflation,
          budget_approval: approval,
          epp_budget_reference: sources.epp_budget,
          epp_projection: {
            ...sources.projection,
            year: year + 1,
            inflation_pct: inflation,
            projected_total: money(
              sources.projection.total * (1 + inflation / 100),
            ),
          },
        },
      },
    },
  };
}
