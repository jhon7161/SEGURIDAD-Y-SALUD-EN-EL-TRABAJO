import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import type {
  SstResourceBudget,
  SstResourceBudgetRow,
  SstStandardWorkspaceResponse,
} from "../src/features/api/tenantApi";

const URL = "/app/sst?seccion=estandares&estandar=1.1.3&year=2026&tab=registro";
const evidenceId = "11111111-1111-4111-8111-111111111111";
const manual: SstResourceBudgetRow = {
  id: "training",
  source: "manual",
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
async function mockBudget(
  page: Page,
  options: {
    withManual?: boolean;
    noEvidence?: boolean;
    readonly?: boolean;
    failSave?: boolean;
    failUploadUrl?: boolean;
    failUpload?: boolean;
    failEvidence?: boolean;
    uploadGate?: Promise<void>;
  } = {},
) {
  const state = {
    rows: options.withManual ? [structuredClone(manual)] : [],
    approval: null as SstResourceBudget["approval"],
    writes: [] as Record<string, unknown>[],
    uploadRequests: [] as Record<string, unknown>[],
    uploads: 0,
    evidenceWrites: [] as Record<string, unknown>[],
    evidence: (options.noEvidence
      ? []
      : [
          {
            id: evidenceId,
            standard_code: "1.1.3",
            title: "Presupuesto firmado de prueba",
            entity_name: "Dirección Prueba",
            file_path: "test/budget.pdf",
            file_name: "budget.pdf",
            signed_date: "2026-01-01",
            notes: null,
            created_at: "2026-01-01T00:00:00Z",
          },
        ]) as SstStandardWorkspaceResponse["evidence"],
    amount: 6000000,
    revision: 0,
  };
  let template: SstStandardWorkspaceResponse | null = null;
  const epp = (year: number): SstResourceBudgetRow => ({
    ...manual,
    id: `epp:${year}`,
    source: "epp",
    category: "EPP",
    name: "EPP anual integrado",
    approved: state.amount,
    executed: 1000000,
    committed: 500000,
    start_date: `${year}-01-01`,
    end_date: `${year}-12-31`,
    notes: "EPP integrado",
  });
  const plan = (
    rows: SstResourceBudgetRow[],
    responsible: string,
    year: number,
  ) => ({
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
  });
  let responsible = "Administración SST";
  let inflation = 0;
  function response(year: number) {
    const rows = [epp(year), ...state.rows];
    const current = Boolean(
      state.approval &&
      JSON.stringify(state.approval.plan) ===
        JSON.stringify(plan(rows, responsible, year)),
    );
    const approval = state.approval
      ? {
          ...state.approval,
          plan: {
            resources: state.approval.plan.resources.map((row) => ({
              end_date: row.end_date,
              start_date: row.start_date,
              responsible: row.responsible,
              approved: row.approved,
              name: row.name,
              category: row.category,
              id: row.id,
            })),
            responsible_name: state.approval.plan.responsible_name,
            year: state.approval.plan.year,
          },
        }
      : null;
    const workspace = structuredClone(template!);
    workspace.year = year;
    workspace.can_edit = !options.readonly;
    workspace.assessment_finalized = Boolean(options.readonly);
    workspace.effective_status = current ? "compliant" : "partial";
    workspace.record = {
      ...(workspace.record ?? {}),
      id: "budget-test",
      status: current ? "complete" : "in_progress",
      payload: {
        resources: rows,
        responsible_name: responsible,
        inflation_pct: inflation,
        budget_approval: approval,
      },
      updated_at: String(state.revision),
    } as SstStandardWorkspaceResponse["record"];
    workspace.resource_budget = {
      mode: "legacy",
      rows,
      epp_budget: {
        id: "epp-budget",
        year,
        projected_amount: state.amount,
        executed_amount: 1000000,
        notes: "EPP integrado",
      },
      epp_committed: 500000,
      projection: {
        active_workers: 1000,
        total: 6303000,
        items: [
          {
            code: "GUANTES",
            name: "Guantes de protección",
            quantity: 1000,
            workers: 1000,
            unit_cost: 6303,
            total: 6303000,
          },
        ],
      },
      approval,
      approval_current: current,
    };
    workspace.evidence = structuredClone(state.evidence);
    return workspace;
  }
  await page.route("**/v1/tenant/**", async (route) => {
    if (route.request().method() !== "GET")
      throw new Error("No se permiten escrituras reales durante esta prueba");
    await route.fallback();
  });
  await page.route("**/storage/v1/**", async (route) => {
    if (route.request().method() !== "GET") {
      await route.abort();
      throw new Error("No se permiten cargas reales al almacenamiento");
    }
    await route.fallback();
  });
  await page.route("**/v1/tenant/storage/upload-url", async (route) => {
    state.uploadRequests.push(route.request().postDataJSON());
    if (options.failUploadUrl) {
      await route.fulfill({
        status: 503,
        json: { error: { message: "No se pudo preparar la carga" } },
      });
      return;
    }
    await route.fulfill({
      json: {
        signed_url: new globalThis.URL(
          "/__e2e__/budget.pdf",
          route.request().url(),
        ).href,
        path: "test/new-budget.pdf",
      },
    });
  });
  await page.route("**/__e2e__/budget.pdf", async (route) => {
    expect(route.request().method()).toBe("PUT");
    expect(route.request().headers()["content-type"]).toBe("application/pdf");
    state.uploads++;
    await options.uploadGate;
    await route.fulfill({ status: options.failUpload ? 503 : 200, body: "" });
  });
  await page.route("**/v1/tenant/sst/standard-evidence", async (route) => {
    expect(route.request().method()).toBe("POST");
    const body = route.request().postDataJSON();
    state.evidenceWrites.push(body);
    if (options.failEvidence) {
      await route.fulfill({
        status: 503,
        json: { error: { message: "No se pudo registrar el soporte" } },
      });
      return;
    }
    const id = "22222222-2222-4222-8222-222222222222";
    state.evidence.push({
      ...body,
      id,
      notes: null,
      created_at: "2026-11-15T00:00:00Z",
    });
    await route.fulfill({ json: { id } });
  });
  await page.route(
    "**/v1/tenant/sst/standards/1.1.3/workspace**",
    async (route) => {
      if (!template) {
        const fetched = await route.fetch();
        template = await fetched.json();
      }
      await route.fulfill({
        json: response(
          Number(
            new globalThis.URL(route.request().url()).searchParams.get(
              "year",
            ) ?? 2026,
          ),
        ),
      });
    },
  );
  await page.route(
    "**/v1/tenant/sst/standards/1.1.3/record**",
    async (route) => {
      const body = route.request().postDataJSON();
      state.writes.push(body);
      if (options.failSave) {
        await route.fulfill({
          status: 503,
          json: {
            error: { message: "Presupuesto no disponible; prueba de error" },
          },
        });
        return;
      }
      const payload = body.payload;
      responsible = payload.responsible_name;
      inflation = payload.inflation_pct;
      state.rows = payload.resources.filter(
        (row: SstResourceBudgetRow) => row.source === "manual",
      );
      if (body.resource_approval) {
        state.approval = {
          ...body.resource_approval,
          registered_by: "test-user",
          registered_at: "2026-11-14T00:00:00Z",
          approved_total: payload.resources.reduce(
            (sum: number, row: SstResourceBudgetRow) => sum + row.approved,
            0,
          ),
          plan: plan(payload.resources, responsible, 2026),
        };
      }
      state.revision++;
      await route.fulfill({ json: response(2026) });
    },
  );
  return state;
}
async function approve(page: Page) {
  await page
    .getByRole("button", { name: "Registrar aprobación", exact: true })
    .click();
  await page
    .getByLabel("Aprobado por (alta dirección) *", { exact: true })
    .fill("Dirección Prueba");
  await page.getByLabel("Usar evidencia ya cargada").selectOption(evidenceId);
  await page
    .getByRole("button", { name: "Confirmar aprobación", exact: true })
    .click();
  await expect(
    page.getByText("Aprobación registrada con soporte y trazabilidad."),
  ).toBeVisible();
}

test("EPP se integra automáticamente y la proyección no aparece aprobada", async ({
  page,
}) => {
  const state = await mockBudget(page);
  await page.goto(URL);
  await expect(
    page.getByRole("article", { name: "EPP anual integrado" }),
  ).toHaveCount(1);
  await expect(
    page.getByRole("button", {
      name: /Incorporar EPP|Vincular presupuesto EPP/,
    }),
  ).toHaveCount(0);
  const stats = page.locator(".standard-budget-stats");
  await expect(stats.locator("div").nth(0)).toContainText("6.000.000");
  await expect(stats.locator("div").nth(1)).toContainText(
    "Sin aprobación registrada",
  );
  await page.locator(".standard-budget-projection summary").click();
  await expect(
    page.getByText(/todos los 1000 trabajadores activos/),
  ).toBeVisible();
  await page.getByLabel("Inflación estimada (%)").fill("10");
  await expect(page.locator(".standard-projection__total")).toContainText(
    "6.933.300",
  );
  expect(state.writes).toHaveLength(0);
});

test("guarda y recarga conservando un solo EPP y los rubros adicionales", async ({
  page,
}) => {
  const state = await mockBudget(page);
  await page.goto(URL);
  await page
    .getByLabel("Nombre del rubro *", { exact: true })
    .fill("Capacitación anual");
  await page.getByLabel("Monto solicitado del nuevo rubro").fill("1000000");
  await page
    .getByRole("button", { name: "Agregar rubro", exact: true })
    .click();
  await expect(
    page.locator(".standard-budget-stats").locator("div").nth(0),
  ).toContainText("7.000.000");
  await page
    .getByRole("button", { name: "Guardar presupuesto", exact: true })
    .click();
  await expect(
    page.getByText(
      "Presupuesto guardado. EPP permanece integrado sin duplicar rubros.",
    ),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("article", { name: "EPP anual integrado" }),
  ).toHaveCount(1);
  await expect(
    page.getByRole("article", { name: "Capacitación anual" }),
  ).toHaveCount(1);
  expect(state.writes).toHaveLength(1);
  expect(state.writes[0]?.resource_approval).toBeUndefined();
  expect(
    (state.writes[0]!.payload as { resources: unknown[] }).resources,
  ).toHaveLength(2);
  expect(state.approval).toBeNull();
});

test("conserva la aprobación al recargar JSONB y actualizar ejecución", async ({
  page,
}) => {
  const state = await mockBudget(page, { withManual: true });
  await page.goto(URL);
  await approve(page);
  await expect(
    page.getByText("Aprobado con soporte", { exact: true }),
  ).toBeVisible();
  await expect(
    page.locator(".standard-budget-stats").locator("div").nth(1),
  ).toContainText("7.000.000");
  await expect(
    page.locator(".standard-budget-stats").locator("div").nth(4),
  ).toContainText("5.200.000");
  await page.reload();
  await expect(
    page.getByText("Aprobado con soporte", { exact: true }),
  ).toBeVisible();
  const training = page.getByRole("article", { name: "Formación SST" });
  await training.getByLabel("Ejecutado", { exact: true }).fill("200000");
  await page
    .getByRole("button", { name: "Guardar presupuesto", exact: true })
    .click();
  await expect(
    page.getByText(
      "Presupuesto guardado. EPP permanece integrado sin duplicar rubros.",
    ),
  ).toBeVisible();
  await expect(
    page.getByText("Aprobado con soporte", { exact: true }),
  ).toBeVisible();
  expect(state.approval?.approved_total).toBe(7000000);
  expect(state.writes).toHaveLength(2);
});

test("los cambios en la propuesta no alteran la aprobación histórica", async ({
  page,
}) => {
  const state = await mockBudget(page, { withManual: true });
  await page.goto(URL);
  await approve(page);
  await page
    .getByRole("article", { name: "Formación SST" })
    .getByLabel("Monto solicitado", { exact: true })
    .fill("2000000");
  await expect(
    page.getByText("Cambios por aprobar", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/La aprobación anterior de/)).toBeVisible();
  await page
    .getByRole("button", { name: "Guardar presupuesto", exact: true })
    .click();
  await expect(
    page.getByText(
      "Presupuesto guardado. EPP permanece integrado sin duplicar rubros.",
    ),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByText("Cambios por aprobar", { exact: true }),
  ).toBeVisible();
  expect(state.approval?.approved_total).toBe(7000000);
});

test("el cambio de EPP se actualiza sin crear otro rubro ni aprobar el nuevo valor", async ({
  page,
}) => {
  const state = await mockBudget(page);
  await page.goto(URL);
  await approve(page);
  state.amount = 8000000;
  await page.reload();
  await expect(
    page.getByRole("article", { name: "EPP anual integrado" }),
  ).toHaveCount(1);
  await expect(
    page.getByText("Cambios por aprobar", { exact: true }),
  ).toBeVisible();
  await expect(
    page.locator(".standard-budget-stats").locator("div").nth(0),
  ).toContainText("8.000.000");
  await expect(
    page.locator(".standard-budget-stats").locator("div").nth(1),
  ).toContainText("6.000.000");
});

const supportPdf = {
  name: "presupuesto-firmado.pdf",
  mimeType: "application/pdf",
  buffer: Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\n%%EOF"),
};
const uploadedEvidenceId = "22222222-2222-4222-8222-222222222222";

async function prepareSupport(page: Page) {
  await page
    .getByRole("button", { name: "Registrar aprobación", exact: true })
    .click();
  await page
    .getByLabel("Aprobado por (alta dirección) *", { exact: true })
    .fill("Dirección Prueba");
  await page
    .getByLabel("Fecha de aprobación *", { exact: true })
    .fill("2026-01-01");
  await page
    .getByLabel("Soporte firmado de aprobación *", { exact: true })
    .setInputFiles(supportPdf);
}

test("carga el PDF desde aprobación, conserva los rubros y exige confirmar por separado", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const state = await mockBudget(page, { noEvidence: true, withManual: true });
  await page.goto(URL);
  await page
    .getByRole("article", { name: "Formación SST" })
    .getByLabel("Monto solicitado", { exact: true })
    .fill("2000000");
  await page
    .getByLabel("Responsable de la asignación", { exact: true })
    .fill("Responsable nuevo");
  await prepareSupport(page);
  const confirm = page.getByRole("button", {
    name: "Confirmar aprobación",
    exact: true,
  });
  await expect(confirm).toBeDisabled();
  await page
    .getByRole("button", { name: "Cargar soporte firmado", exact: true })
    .click();
  await expect(
    page.getByText(
      "Soporte cargado y seleccionado. Revisa los datos y confirma la aprobación.",
    ),
  ).toBeVisible();
  await expect(page.getByLabel("Usar evidencia ya cargada")).toHaveValue(
    uploadedEvidenceId,
  );
  await expect(
    page.getByLabel("Aprobado por (alta dirección) *", { exact: true }),
  ).toHaveValue("Dirección Prueba");
  await expect(
    page.getByLabel("Fecha de aprobación *", { exact: true }),
  ).toHaveValue("2026-01-01");
  await expect(
    page.getByLabel("Responsable de la asignación", { exact: true }),
  ).toHaveValue("Responsable nuevo");
  await expect(
    page
      .getByRole("article", { name: "Formación SST" })
      .getByLabel("Monto solicitado", { exact: true }),
  ).toHaveValue("2000000");
  await expect(
    page.getByRole("button", { name: "Cargar soporte firmado", exact: true }),
  ).toBeDisabled();
  expect(state.uploadRequests).toEqual([
    {
      purpose: "standard_evidence",
      file_name: supportPdf.name,
      mime_type: supportPdf.mimeType,
      size_bytes: supportPdf.buffer.length,
    },
  ]);
  expect(state.uploads).toBe(1);
  expect(state.evidenceWrites).toEqual([
    {
      standard_code: "1.1.3",
      year: 2026,
      title: `Presupuesto SST 2026 aprobado — ${supportPdf.name}`,
      entity_name: "Dirección Prueba",
      file_path: "test/new-budget.pdf",
      file_name: supportPdf.name,
      signed_date: "2026-01-01",
    },
  ]);
  expect(state.evidence).toHaveLength(1);
  expect(state.writes).toHaveLength(0);
  expect(state.approval).toBeNull();
  await confirm.click();
  await expect(
    page.getByText("Aprobación registrada con soporte y trazabilidad."),
  ).toBeVisible();
  expect(state.approval?.evidence_id).toBe(uploadedEvidenceId);
  expect(state.approval?.approved_total).toBe(8000000);
  await page.reload();
  await expect(
    page.getByText("Aprobado con soporte", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("cell", { name: new RegExp(supportPdf.name) }),
  ).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("rechaza archivos inválidos y fechas futuras sin iniciar una carga", async ({
  page,
}) => {
  const state = await mockBudget(page, { noEvidence: true });
  await page.goto(URL);
  await prepareSupport(page);
  const input = page.getByLabel("Soporte firmado de aprobación *", {
    exact: true,
  });
  const upload = page.getByRole("button", {
    name: "Cargar soporte firmado",
    exact: true,
  });
  await page
    .getByLabel("Aprobado por (alta dirección) *", { exact: true })
    .fill("");
  await upload.click();
  await expect(
    page.getByText(
      "Indica quién aprobó y la fecha de firma del documento antes de cargarlo.",
    ),
  ).toBeVisible();
  await page
    .getByLabel("Aprobado por (alta dirección) *", { exact: true })
    .fill("Dirección Prueba");
  await page
    .getByLabel("Fecha de aprobación *", { exact: true })
    .fill("2099-01-01");
  await upload.click();
  await expect(
    page.getByText(
      "Indica quién aprobó y la fecha de firma del documento antes de cargarlo.",
    ),
  ).toBeVisible();
  await page
    .getByLabel("Fecha de aprobación *", { exact: true })
    .fill("2026-01-01");
  await input.setInputFiles({
    name: "soporte.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("No es PDF"),
  });
  await upload.click();
  await expect(
    page.getByText("El soporte firmado debe ser un archivo PDF."),
  ).toBeVisible();
  for (const size of [0, 10_485_761]) {
    await input.setInputFiles({ ...supportPdf, buffer: Buffer.alloc(size) });
    await upload.click();
    await expect(
      page.getByText("Selecciona un PDF no vacío de máximo 10 MB."),
    ).toBeVisible();
  }
  expect(state.uploadRequests).toHaveLength(0);
  expect(state.uploads).toBe(0);
  expect(state.evidenceWrites).toHaveLength(0);
  expect(state.writes).toHaveLength(0);
});

for (const failure of [
  "failUploadUrl",
  "failUpload",
  "failEvidence",
] as const) {
  test(`permite reintentar ${failure} sin perder datos ni duplicar una subida completada`, async ({
    page,
  }) => {
    const options = { noEvidence: true, [failure]: true };
    const state = await mockBudget(page, options);
    await page.goto(URL);
    await prepareSupport(page);
    const upload = page.getByRole("button", {
      name: "Cargar soporte firmado",
      exact: true,
    });
    await upload.click();
    const message =
      failure === "failUploadUrl"
        ? "No se pudo preparar la carga"
        : failure === "failUpload"
          ? "No se pudo subir el PDF al almacenamiento."
          : "No se pudo registrar el soporte";
    await expect(page.getByText(message)).toBeVisible();
    await expect(
      page.getByLabel("Aprobado por (alta dirección) *", { exact: true }),
    ).toHaveValue("Dirección Prueba");
    expect(
      await page
        .getByLabel("Soporte firmado de aprobación *", { exact: true })
        .evaluate((element: HTMLInputElement) =>
          Array.from(element.files ?? [], (file) => file.name),
        ),
    ).toEqual([supportPdf.name]);
    await expect(
      page.getByRole("button", { name: "Confirmar aprobación", exact: true }),
    ).toBeDisabled();
    expect(state.approval).toBeNull();
    options[failure] = false;
    await upload.click();
    await expect(page.getByLabel("Usar evidencia ya cargada")).toHaveValue(
      uploadedEvidenceId,
    );
    expect(state.uploads).toBe(failure === "failUpload" ? 2 : 1);
    expect(state.uploadRequests).toHaveLength(
      failure === "failEvidence" ? 1 : 2,
    );
    expect(state.evidence).toHaveLength(1);
    expect(state.writes).toHaveLength(0);
  });
}

test("bloquea acciones durante toda la subida y al seleccionar un archivo nuevo", async ({
  page,
}) => {
  let release!: () => void;
  const uploadGate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const state = await mockBudget(page, { uploadGate });
  await page.goto(URL);
  await prepareSupport(page);
  await page.getByLabel("Usar evidencia ya cargada").selectOption(evidenceId);
  const confirm = page.getByRole("button", {
    name: "Confirmar aprobación",
    exact: true,
  });
  await expect(confirm).toBeEnabled();
  await page
    .getByLabel("Soporte firmado de aprobación *", { exact: true })
    .setInputFiles(supportPdf);
  await expect(confirm).toBeDisabled();
  await page
    .getByRole("button", { name: "Cargar soporte firmado", exact: true })
    .click();
  try {
    await expect.poll(() => state.uploads).toBe(1);
    await expect(
      page.getByRole("button", { name: "Subiendo PDF…", exact: true }),
    ).toBeDisabled();
    await expect(confirm).toBeDisabled();
    await expect(
      page.getByRole("button", { name: "Guardar presupuesto", exact: true }),
    ).toBeDisabled();
    await expect(
      page.getByLabel("Soporte firmado de aprobación *", { exact: true }),
    ).toBeDisabled();
    await expect(
      page.getByLabel("Aprobado por (alta dirección) *", { exact: true }),
    ).toBeDisabled();
    expect(state.evidenceWrites).toHaveLength(0);
  } finally {
    release();
  }
  await expect(page.getByLabel("Usar evidencia ya cargada")).toHaveValue(
    uploadedEvidenceId,
  );
  expect(state.uploads).toBe(1);
  expect(state.evidenceWrites).toHaveLength(1);
  expect(state.writes).toHaveLength(0);
});

test("un error de guardado conserva el formulario sin reportar aprobación exitosa", async ({
  page,
}) => {
  const state = await mockBudget(page, { failSave: true });
  await page.goto(URL);
  await page
    .getByLabel("Responsable de la asignación", { exact: true })
    .fill("Responsable de prueba");
  await page
    .getByRole("button", { name: "Guardar presupuesto", exact: true })
    .click();
  await expect(
    page.getByText("Presupuesto no disponible; prueba de error"),
  ).toBeVisible();
  await expect(
    page.getByLabel("Responsable de la asignación", { exact: true }),
  ).toHaveValue("Responsable de prueba");
  expect(state.approval).toBeNull();
});

test("finalizado queda en solo lectura y la integración se mantiene visible", async ({
  page,
}) => {
  const state = await mockBudget(page, { readonly: true, withManual: true });
  await page.goto(URL);
  await expect(
    page.getByRole("article", { name: "EPP anual integrado" }),
  ).toBeVisible();
  await expect(
    page.getByLabel("Responsable de la asignación", { exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", {
      name: /Registrar aprobación|Guardar presupuesto|Agregar rubro|Cargar soporte firmado/,
    }),
  ).toHaveCount(0);
  await expect(
    page.getByLabel("Soporte firmado de aprobación *", { exact: true }),
  ).toHaveCount(0);
  expect(state.uploadRequests).toHaveLength(0);
  expect(state.writes).toHaveLength(0);
});

test("presupuesto adaptable sin desbordamiento y sin errores graves de accesibilidad", async ({
  page,
}, testInfo) => {
  await mockBudget(page, { withManual: true, noEvidence: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(URL);
  await expect(
    page.getByRole("article", { name: "EPP anual integrado" }),
  ).toBeVisible();
  await prepareSupport(page);
  await page
    .getByLabel("Soporte firmado de aprobación *", { exact: true })
    .setInputFiles({
      ...supportPdf,
      name: `presupuesto-${"firmado-".repeat(16)}2026.pdf`,
    });
  await page
    .getByRole("button", { name: "Cargar soporte firmado", exact: true })
    .click();
  await expect(page.getByLabel("Usar evidencia ya cargada")).toHaveValue(
    uploadedEvidenceId,
  );
  await page.locator(".standard-budget-approval").scrollIntoViewIfNeeded();
  await page.screenshot({
    path: testInfo.outputPath("approval-upload-mobile.png"),
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  const audit = await new AxeBuilder({ page }).analyze();
  expect(
    audit.violations.filter(
      (item) => item.impact === "serious" || item.impact === "critical",
    ),
  ).toEqual([]);
});
