import { describe, expect, it } from "vitest";
import { createFakePool, ok } from "./helpers/fake-db.js";
import {
  saveStandardRecord,
  getStandardWorkspace,
} from "../src/modules/tenant/sst/workspace-service.js";
import { resourceApprovalSchema } from "../src/modules/tenant/sst/workspace-schemas.js";
import {
  resourceBudgetRows,
  resourceBudgetPayload,
  resourceBudgetView,
} from "../src/modules/tenant/sst/resource-budget.js";

const actor = {
  tenantId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  userId: "99999999-9999-4999-8999-999999999999",
  requestId: "budget-test",
};
const approval = {
  approved_by_name: "Dirección Prueba",
  approved_date: "2026-01-01",
  evidence_id: "11111111-1111-4111-8111-111111111111",
};
const manual = {
  id: "training",
  source: "manual" as const,
  category: "Capacitación",
  name: "Formación SST",
  approved: 1000000,
  executed: 100000,
  committed: 200000,
  responsible: "",
  start_date: "",
  end_date: "",
  evidence_path: "",
  notes: "",
};
const epp = {
  ...manual,
  id: "epp:2026",
  source: "epp" as const,
  category: "EPP",
  name: "EPP anual integrado",
  approved: 6000000,
  executed: 1000000,
  committed: 500000,
  start_date: "2026-01-01",
  end_date: "2026-12-31",
};
const input = {
  payload: {
    resources: [epp, manual],
    responsible_name: "Administración SST",
    inflation_pct: 5,
  },
  status: "in_progress" as const,
};
function database(
  options: {
    finalized?: boolean;
    missingEvidence?: boolean;
    noBudget?: boolean;
  } = {},
) {
  let stored: Record<string, unknown> | null = null;
  let eppAmount = 6000000;
  const history: Record<string, unknown>[] = [];
  const fake = createFakePool((sql, params) => {
    if (sql.includes("FROM sst.standard_workspace_definitions"))
      return ok([{ code: "1.1.3", required_fields: [], field_schema: [] }]);
    if (sql.includes("status = 'finalized'"))
      return ok(options.finalized ? [{ id: "closed" }] : []);
    if (sql.includes("FROM sst.standard_records"))
      return ok(stored ? [stored] : []);
    if (sql.includes("FROM sst.epp_budgets"))
      return ok(
        options.noBudget
          ? []
          : [
              {
                id: `budget:${params?.[1]}`,
                year: params?.[1],
                projected_amount: eppAmount,
                executed_amount: 1000000,
                notes: "EPP original",
              },
            ],
      );
    if (sql.includes("FROM sst.purchase_requests"))
      return ok([{ amount: 500000 }]);
    if (sql.includes("WITH active AS") && sql.includes("epp_position_matrix"))
      return ok([
        {
          active_workers: 1000,
          items: [
            {
              code: "GLOVES",
              name: "Guantes",
              quantity: 2000,
              workers: 1000,
              unit_cost: 10,
              total: 20000,
            },
          ],
        },
      ]);
    if (sql.includes("FROM sst.standard_evidence"))
      return ok(
        options.missingEvidence
          ? []
          : [
              {
                id: approval.evidence_id,
                year: 2026,
                signed_date: approval.approved_date,
                file_path: "test/budget.pdf",
              },
            ],
      );
    if (sql.includes("INSERT INTO sst.standard_records")) {
      stored = {
        id: "record-test",
        status: params?.[2],
        payload: JSON.parse(params?.[3] as string),
        summary: params?.[4],
        responsible_user_id: params?.[5],
        responsible_employee_id: params?.[6],
        due_date: params?.[7],
        manual_override: false,
        updated_at: String(history.length),
      };
      return ok([{ id: "record-test" }]);
    }
    if (sql.includes("INSERT INTO sst.standard_record_history"))
      history.push(JSON.parse(params?.[4] as string));
    return ok();
  });
  return {
    ...fake,
    history,
    seedLegacy: (payload: Record<string, unknown>) => {
      stored = {
        id: "legacy-test",
        payload,
        status: "in_progress",
        summary: null,
        responsible_user_id: null,
        responsible_employee_id: null,
        due_date: null,
        manual_override: false,
      };
    },
    changeEpp: (value: number) => {
      eppAmount = value;
    },
  };
}

describe("presupuesto SST integrado", () => {
  it("calcula el presupuesto simple, el saldo y la proyección del próximo año", () => {
    const sources = {
      epp_budget: null,
      epp_committed: 0,
      projection: {
        items: [],
        total: 6000000,
        active_workers: 10,
      },
    };
    const view = resourceBudgetView(
      {
        budget: {
          approved_total: 50000000,
          approved_date: "2026-01-15",
          responsible_name: "Gerencia",
          evidence_path: "",
          notes: "",
        },
        expenses: [
          {
            id: "g1",
            date: "2026-02-01",
            category: "EPP",
            description: "Botas mensajero",
            amount: 100000,
            provider: "",
            support_path: "",
            notes: "",
          },
          {
            id: "g2",
            date: "2026-02-05",
            category: "Extintores",
            description: "Recarga de extintores",
            amount: 250000,
            provider: "",
            support_path: "",
            notes: "",
          },
        ],
        next_year: { base: "approved", adjustment_pct: 5 },
      },
      sources,
      2026,
    );
    expect(view.mode).toBe("simple");
    expect(view.approved_total).toBe(50000000);
    expect(view.executed_total).toBe(350000);
    expect(view.remaining_total).toBe(49650000);
    expect(view.next_year?.projected_total).toBe(52500000);

    const eppView = resourceBudgetView(
      {
        budget: {
          approved_total: 50000000,
          approved_date: "",
          responsible_name: "",
          evidence_path: "",
          notes: "",
        },
        expenses: [],
        next_year: { base: "epp", adjustment_pct: 10 },
      },
      sources,
      2026,
    );
    expect(eppView.next_year?.projected_total).toBe(6600000);
  });

  it("integra EPP al abrir sin escrituras ni aprobación automática", async () => {
    const fake = database();
    const workspace = await getStandardWorkspace(
      fake.pool,
      actor,
      "1.1.3",
      2026,
    );
    expect(workspace.resource_budget?.rows).toHaveLength(1);
    expect(workspace.resource_budget?.rows[0]?.approved).toBe(6000000);
    expect(workspace.resource_budget?.approval_current).toBe(false);
    expect(
      fake.queries.some((q) => /INSERT INTO|UPDATE sst\./.test(q.sql)),
    ).toBe(false);
  });
  it("guarda tres veces sin duplicar EPP, rubros ni trazabilidad", async () => {
    const fake = database();
    for (let count = 0; count < 3; count++)
      await saveStandardRecord(fake.pool, actor, "1.1.3", input, 2026);
    expect(fake.history).toHaveLength(1);
    const saved = resourceBudgetPayload(fake.history[0]!, 2026);
    expect(saved.resources).toHaveLength(2);
    expect(saved.budget_approval).toBeNull();
  });
  it("registra una aprobación con identidad del actor y evidencia del mismo tenant", async () => {
    const fake = database();
    const result = await saveStandardRecord(
      fake.pool,
      actor,
      "1.1.3",
      { ...input, resource_approval: approval },
      2026,
    );
    expect(result.resource_budget?.approval_current).toBe(true);
    expect(result.effective_status).toBe("compliant");
    expect(result.record?.payload.budget_approval).toMatchObject({
      ...approval,
      registered_by: actor.userId,
      approved_total: 7000000,
    });
    const check = fake.queries.find(
      (q) =>
        q.sql.includes("WHERE id = $1 AND tenant_id = $2") &&
        q.sql.includes("signed_date IS NOT NULL"),
    )!;
    expect(check.params).toEqual([
      approval.evidence_id,
      actor.tenantId,
      approval.approved_date,
      2026,
    ]);
    expect(check.sql).toContain("standard_code = '1.1.3'");
  });
  it("reintentar la misma aprobación no genera nuevas revisiones", async () => {
    const fake = database();
    for (let count = 0; count < 3; count++)
      await saveStandardRecord(
        fake.pool,
        actor,
        "1.1.3",
        { ...input, resource_approval: approval },
        2026,
      );
    expect(fake.history).toHaveLength(1);
  });
  it("no permite falsificar la aprobación mediante payload ni guardar completo sin ella", async () => {
    const fake = database();
    await expect(
      saveStandardRecord(
        fake.pool,
        actor,
        "1.1.3",
        {
          ...input,
          status: "complete",
          payload: {
            ...input.payload,
            budget_approval: { ...approval, approved_total: 9999999 },
          },
        },
        2026,
      ),
    ).rejects.toThrow("aprobación");
    expect(fake.history).toHaveLength(0);
    expect(fake.queries.at(-1)?.sql).toBe("ROLLBACK");
  });
  it("conserva el monto aprobado aunque EPP cambie y exige revisar la nueva propuesta", async () => {
    const fake = database();
    await saveStandardRecord(
      fake.pool,
      actor,
      "1.1.3",
      { ...input, resource_approval: approval },
      2026,
    );
    fake.changeEpp(8000000);
    const workspace = await getStandardWorkspace(
      fake.pool,
      actor,
      "1.1.3",
      2026,
    );
    expect(workspace.resource_budget?.rows[0]?.approved).toBe(8000000);
    expect(workspace.resource_budget?.approval?.approved_total).toBe(7000000);
    expect(workspace.resource_budget?.approval_current).toBe(false);
    expect(workspace.effective_status).toBe("partial");
    await expect(
      saveStandardRecord(
        fake.pool,
        actor,
        "1.1.3",
        { ...input, resource_approval: approval },
        2026,
      ),
    ).rejects.toThrow("EPP cambió");
  });
  it("la ejecución no cambia la aprobación de los montos", async () => {
    const fake = database();
    await saveStandardRecord(
      fake.pool,
      actor,
      "1.1.3",
      { ...input, resource_approval: approval },
      2026,
    );
    const result = await saveStandardRecord(
      fake.pool,
      actor,
      "1.1.3",
      {
        ...input,
        payload: {
          ...input.payload,
          resources: [epp, { ...manual, executed: 200000 }],
        },
      },
      2026,
    );
    expect(result.resource_budget?.approval_current).toBe(true);
    expect(result.record?.status).toBe("complete");
    expect(result.resource_budget?.approval?.approved_total).toBe(7000000);
  });
  it("un cambio manual conserva la aprobación anterior pero queda pendiente", async () => {
    const fake = database();
    await saveStandardRecord(
      fake.pool,
      actor,
      "1.1.3",
      { ...input, resource_approval: approval },
      2026,
    );
    const result = await saveStandardRecord(
      fake.pool,
      actor,
      "1.1.3",
      {
        ...input,
        payload: {
          ...input.payload,
          resources: [epp, { ...manual, approved: 2000000 }],
        },
      },
      2026,
    );
    expect(result.resource_budget?.approval_current).toBe(false);
    expect(result.resource_budget?.approval?.approved_total).toBe(7000000);
    expect(result.record?.status).toBe("in_progress");
  });
  it("rechaza soporte ajeno, eliminado, sin firma o con otra fecha", async () => {
    const fake = database({ missingEvidence: true });
    await expect(
      saveStandardRecord(
        fake.pool,
        actor,
        "1.1.3",
        { ...input, resource_approval: approval },
        2026,
      ),
    ).rejects.toThrow("soporte firmado");
    expect(fake.history).toHaveLength(0);
  });
  it("respeta autoevaluación finalizada antes de cualquier escritura", async () => {
    const fake = database({ finalized: true });
    await expect(
      saveStandardRecord(fake.pool, actor, "1.1.3", input, 2026),
    ).rejects.toThrow("solo lectura");
    expect(fake.history).toHaveLength(0);
  });
  it("separa años y no reutiliza el presupuesto ni la aprobación del año anterior", async () => {
    const fake = database();
    await saveStandardRecord(
      fake.pool,
      actor,
      "1.1.3",
      { ...input, resource_approval: approval },
      2026,
    );
    await saveStandardRecord(
      fake.pool,
      actor,
      "1.1.3",
      {
        payload: { resources: [], responsible_name: "Administración 2027" },
        status: "in_progress",
      },
      2027,
    );
    const older = await getStandardWorkspace(fake.pool, actor, "1.1.3", 2026);
    const newer = await getStandardWorkspace(fake.pool, actor, "1.1.3", 2027);
    expect(older.resource_budget?.approval_current).toBe(true);
    expect(older.record?.status).toBe("complete");
    expect(older.record?.summary).toBe(
      "Presupuesto SST 2026: solicitado 7000000 COP; aprobado 7000000 COP.",
    );
    expect(older.record?.completed_at).toBe(
      older.resource_budget?.approval?.registered_at,
    );
    expect(older.resource_budget?.rows).toHaveLength(2);
    expect(newer.record?.status).toBe("in_progress");
    expect(newer.record?.summary).toBe(
      "Presupuesto SST 2027: solicitado 6000000 COP; aprobado 0 COP.",
    );
    expect(newer.record?.completed_at).toBeNull();
    expect(newer.resource_budget?.approval).toBeNull();
    expect(newer.resource_budget?.rows).toHaveLength(1);
    expect(newer.record?.payload.responsible_name).toBe("Administración 2027");
    const budgetYears = fake.queries
      .filter((q) => q.sql.includes("FROM sst.epp_budgets"))
      .map((q) => q.params?.[1]);
    expect(budgetYears).toContain(2026);
    expect(budgetYears).toContain(2027);
  });
  it("calcula con todos los activos sin paginación y evita solapar cargo y área para el mismo EPP", async () => {
    const fake = database({ noBudget: true });
    const workspace = await getStandardWorkspace(
      fake.pool,
      actor,
      "1.1.3",
      2026,
    );
    expect(workspace.resource_budget?.projection.active_workers).toBe(1000);
    expect(workspace.resource_budget?.rows[0]?.approved).toBe(20000);
    const sql = fake.queries.find((q) =>
      q.sql.includes("epp_position_matrix"),
    )!.sql;
    expect(sql).not.toMatch(/LIMIT|OFFSET/);
    expect(sql).toContain("max(m.quantity");
    expect(sql).toContain("GROUP BY a.id, e.id");
    expect(sql).toContain("employment_status = 'active'");
  });
  it("no cuenta solicitudes sin aprobar ni compras recibidas como nuevos compromisos", async () => {
    const fake = database();
    await getStandardWorkspace(fake.pool, actor, "1.1.3", 2026);
    const sql = fake.queries.find((q) =>
      q.sql.includes("FROM sst.purchase_requests"),
    )!.sql;
    expect(sql).toContain("pr.status IN ('aprobado', 'comprado')");
    expect(sql).toContain(
      "COALESCE(b.year, EXTRACT(year FROM pr.created_at)::int) = $2",
    );
  });
  it("actualiza el rubro EPP legado sin duplicarlo ni eliminar otros EPP manuales", () => {
    const result = resourceBudgetRows(
      {
        resources: [
          {
            ...epp,
            source: undefined,
            name: "Presupuesto EPP del módulo",
            notes: "Conservar soporte",
            evidence_path: "old.pdf",
          },
          { ...manual, category: "EPP", name: "EPP adicional" },
        ],
        epp_budget_reference: { id: "old-budget" },
      },
      {
        epp_budget: null,
        epp_committed: 0,
        projection: { items: [], active_workers: 1000, total: 3000000 },
      },
      2026,
    );
    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({
      id: epp.id,
      source: "epp",
      approved: 3000000,
      notes: "Conservar soporte",
      evidence_path: "old.pdf",
    });
    expect(result[1]?.name).toBe("EPP adicional");
  });
  it.each([
    { approved: -1 },
    { approved: Infinity },
    { start_date: "2026-02-30" },
    { start_date: "2026-02-01", end_date: "2026-01-01" },
  ])("rechaza valores inválidos: %j", async (patch) => {
    const fake = database();
    await expect(
      saveStandardRecord(
        fake.pool,
        actor,
        "1.1.3",
        {
          ...input,
          payload: { ...input.payload, resources: [{ ...manual, ...patch }] },
        },
        2026,
      ),
    ).rejects.toMatchObject({ statusCode: 400 });
    expect(fake.history).toHaveLength(0);
  });
  it("rechaza fechas futuras de aprobación sin escrituras", async () => {
    const fake = database();
    await expect(
      saveStandardRecord(
        fake.pool,
        actor,
        "1.1.3",
        {
          ...input,
          resource_approval: { ...approval, approved_date: "2099-01-01" },
        },
        2026,
      ),
    ).rejects.toMatchObject({ statusCode: 400 });
    expect(fake.history).toHaveLength(0);
  });
  it("conserva los rubros legados al guardar el presupuesto de un año nuevo", async () => {
    const fake = database();
    fake.seedLegacy({
      resources: [manual],
      responsible_name: "Administración antigua",
      epp_budget_reference: { year: 2026 },
    });
    await saveStandardRecord(
      fake.pool,
      actor,
      "1.1.3",
      {
        payload: { resources: [], responsible_name: "Administración nueva" },
        status: "in_progress",
      },
      2027,
    );
    const older = await getStandardWorkspace(fake.pool, actor, "1.1.3", 2026);
    expect(
      older.resource_budget?.rows.some((row) => row.name === manual.name),
    ).toBe(true);
    expect(older.record?.payload.responsible_name).toBe(
      "Administración antigua",
    );
  });
  it("no devuelve datos legados de EPP de otro año", () => {
    const legacy = {
      resources: [manual],
      epp_budget_reference: { year: 2026 },
    };
    expect(resourceBudgetPayload(legacy, 2027)).toEqual({});
    expect(resourceBudgetPayload(legacy, 2026)).toEqual(legacy);
  });
  it("valida identidad y fechas reales en el límite de la API", () => {
    expect(
      resourceApprovalSchema.safeParse({
        ...approval,
        approved_date: "2026-02-30",
      }).success,
    ).toBe(false);
    expect(
      resourceApprovalSchema.safeParse({ ...approval, evidence_id: "invalid" })
        .success,
    ).toBe(false);
    expect(
      resourceApprovalSchema.safeParse({ ...approval, approved_by_name: "" })
        .success,
    ).toBe(false);
  });
});
