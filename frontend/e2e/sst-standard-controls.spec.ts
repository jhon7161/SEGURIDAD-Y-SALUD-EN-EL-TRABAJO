import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { STANDARD_DEFINITIONS } from '../src/features/tenant/sst/standardDefinitions.generated';
import type { SstStandardWorkspaceResponse } from '../src/features/api/tenantApi';

const pdf = {
  name: 'soporte-control-sst.pdf',
  mimeType: 'application/pdf',
  buffer: Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\n%%EOF'),
};
const evidenceId = '33333333-3333-4333-8333-333333333333';

async function isolateStandard(page: Page, code: string) {
  const state = {
    readonly: false,
    failSave: false,
    failLinkOnce: false,
    record: null as SstStandardWorkspaceResponse['record'],
    evidence: [] as SstStandardWorkspaceResponse['evidence'],
    writes: [] as Record<string, unknown>[],
    evidenceWrites: [] as Record<string, unknown>[],
    uploads: 0,
    downloads: [] as Record<string, unknown>[],
    deletes: 0,
    unexpectedWrites: [] as string[],
  };
  let template: SstStandardWorkspaceResponse | undefined;
  const context = page.context();
  await context.route('**/v1/tenant/**', async (route) => {
    if (route.request().method() !== 'GET') {
      state.unexpectedWrites.push(`${route.request().method()} ${new URL(route.request().url()).pathname}`);
      await route.abort();
      return;
    }
    await route.fallback();
  });
  await context.route('**/storage/v1/**', async (route) => {
    if (route.request().method() !== 'GET') {
      state.unexpectedWrites.push('Storage real');
      await route.abort();
      return;
    }
    await route.fallback();
  });
  function workspace() {
    const result = structuredClone(template!);
    result.evidence = structuredClone(state.evidence);
    result.can_edit = !state.readonly;
    result.assessment_finalized = state.readonly;
    if (state.record) result.record = structuredClone(state.record);
    return result;
  }
  await context.route(`**/v1/tenant/sst/standards/${code}/workspace**`, async (route) => {
    if (!template) {
      const response = await route.fetch();
      expect(response.ok()).toBe(true);
      template = await response.json();
    }
    await route.fulfill({ json: workspace() });
  });
  await context.route(`**/v1/tenant/sst/standards/${code}/record**`, async (route) => {
    expect(route.request().method()).toBe('PUT');
    const body = route.request().postDataJSON();
    state.writes.push(body);
    if (state.failSave) {
      await route.fulfill({ status: 503, json: { error: { message: 'Error simulado de guardado SST' } } });
      return;
    }
    state.record = {
      ...(template?.record ?? {}),
      ...body,
      id: 'test-record',
      standard_code: code,
      updated_at: `2026-11-15T12:00:${String(state.writes.length).padStart(2, '0')}Z`,
    } as SstStandardWorkspaceResponse['record'];
    await route.fulfill({ json: workspace() });
  });
  await context.route('**/v1/tenant/storage/upload-url', async (route) => {
    const body = route.request().postDataJSON();
    expect(body.purpose).toBe('standard_evidence');
    expect(body.mime_type).toBe('application/pdf');
    await route.fulfill({ json: {
      signed_url: new URL('/__sst_test__/support.pdf', route.request().url()).href,
      path: `test/${code}/support.pdf`,
    } });
  });
  await context.route('**/__sst_test__/support.pdf', async (route) => {
    expect(route.request().method()).toBe('PUT');
    state.uploads++;
    await route.fulfill({ status: 200, body: '' });
  });
  await context.route('**/v1/tenant/storage/download-url', async (route) => {
    state.downloads.push(route.request().postDataJSON());
    await route.fulfill({ json: { signed_url: 'about:blank', expires_in: 60 } });
  });
  await context.route('**/v1/tenant/sst/standard-evidence', async (route) => {
    if (route.request().method() === 'GET') {
      await route.fulfill({ json: { items: state.evidence } });
      return;
    }
    expect(route.request().method()).toBe('POST');
    const body = route.request().postDataJSON();
    expect(body.standard_code).toBe(code);
    state.evidenceWrites.push(body);
    if (state.failLinkOnce) {
      state.failLinkOnce = false;
      await route.fulfill({ status: 422, json: { error: { message: 'Vinculación pendiente de prueba' } } });
      return;
    }
    state.evidence.push({ ...body, id: evidenceId, created_at: '2026-11-15T12:00:00Z' });
    await route.fulfill({ json: { id: evidenceId } });
  });
  await context.route(`**/v1/tenant/sst/standard-evidence/${evidenceId}`, async (route) => {
    expect(route.request().method()).toBe('DELETE');
    state.deletes++;
    state.evidence = [];
    await route.fulfill({ json: { ok: true } });
  });
  return state;
}

async function fillMatrixRow(row: Locator, marker: string) {
  const fields = row.locator('td input:not([type="file"]), td textarea, td select');
  const values: Array<{ label: string; value: string | boolean }> = [];
  for (const field of await fields.all()) {
    const tag = await field.evaluate((element) => element.tagName);
    const type = await field.getAttribute('type');
    const label = await field.getAttribute('aria-label');
    if (tag === 'SELECT') {
      const option = await field.locator('option').evaluateAll((options) => options.map((option) => (option as HTMLOptionElement).value).find(Boolean));
      if (option) {
        await field.selectOption(option);
        values.push({ label: label!, value: option });
      }
    } else if (type === 'checkbox') {
      await field.check();
      values.push({ label: label!, value: true });
    } else {
      const value = type === 'date' ? '2026-01-15' : type === 'number' ? '12' : marker;
      await field.fill(value);
      await expect(field).toHaveValue(value);
      values.push({ label: label!, value });
    }
  }
  expect(values.length).toBeGreaterThan(0);
  return values;
}

for (const standard of STANDARD_DEFINITIONS) {
  test(`${standard.code} ingreso, botones, evidencias y consulta @grupo${standard.code[0]}`, async ({ page }, testInfo) => {
    test.setTimeout(90_000);
    const state = await isolateStandard(page, standard.code);
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    const url = `/app/sst?seccion=estandares&estandar=${standard.code}&year=2026&tab=registro`;
    await page.goto(url);
    await expect(page.getByRole('heading', { name: standard.title, level: 2 })).toBeVisible();
    const evidence = page.getByRole('region', { name: `Evidencias específicas del estándar ${standard.code}` });
    // La evidencia específica ya no está incrustada: se abre desde el botón superior.
    await expect(evidence).toHaveCount(0);
    await page
      .locator('.standard-concrete')
      .getByRole('button', { name: 'Agregar evidencia del estándar' })
      .click();
    await expect(evidence).toBeVisible();
    // En 1.1.5 los avisos críticos de higiene también usan el color de error.
    // Solo se distinguen por sus títulos. Un fallo de carga o guardado sigue fallando.
    const errors = page.locator('.alert--error');
    const hygieneTitle = page.locator('.alert-content > strong').filter({
      hasText: /^(Alertas de higiene del periodo|Mediciones vencidas|Dosimetría pendiente o en alerta)$/,
    });
    await expect(standard.code === '1.1.5' ? errors.filter({ hasNot: hygieneTitle }) : errors)
      .toHaveCount(0);
    const controls = await page.locator('.standard-workspace-body button, .standard-workspace-body input, .standard-workspace-body select, .standard-workspace-body textarea').evaluateAll((elements) => elements.map((element) => ({
      tag: element.tagName,
      type: element.getAttribute('type'),
      label: element.getAttribute('aria-label') ?? element.closest('label')?.textContent?.trim() ?? element.textContent?.trim(),
    })));
    const matrix = page.locator('.flex-matrix').first();
    const hasMatrix = await matrix.count() > 0;
    if (hasMatrix) {
      // Cierra la evidencia para trabajar la matriz y la reabre después.
      await page
        .locator('.full-screen-view')
        .getByRole('button', { name: 'Volver' })
        .click();
      await expect(page.locator('.full-screen-view')).toHaveCount(0);
    }
    const marker = `CONTROL-${standard.code}`;
    if (hasMatrix) {
      await matrix.getByRole('button', { name: '+ Fila', exact: true }).click();
      const row = matrix.locator('tbody tr').last();
      const values = await fillMatrixRow(row, marker);
      const textField = values.find((field) => field.value === marker)!;
      expect(textField).toBeTruthy();
      await row.locator('input[type="file"]').setInputFiles(pdf);
      await expect(row.getByRole('button', { name: 'Ver PDF', exact: true })).toBeVisible();
      await page.getByRole('button', { name: 'Guardar avance', exact: true }).click();
      await expect(
        standard.code === '3.1.5'
          ? page.getByText('Avance de IPS, contrato y custodia guardado.', { exact: true })
          : page.getByText(/Avance (de la matriz|del indicador) guardado\./),
      ).toBeVisible();
      expect(state.writes).toHaveLength(1);
      await page.reload();
      const saved = matrix.locator('tbody tr').filter({ has: page.getByLabel(textField.label, { exact: true }).filter({ visible: true }) });
      const markerInput = matrix.getByLabel(textField.label, { exact: true });
      await expect.poll(async () => markerInput.evaluateAll((fields, expected) => fields.some((field) => (field as HTMLInputElement).value === expected), marker)).toBe(true);
      await matrix
        .getByRole('button', { name: 'Filtrar', exact: true })
        .click();
      const filter = matrix.getByLabel(`Filtrar ${textField.label}`, { exact: true });
      await filter.fill(marker);
      await expect(matrix.locator('tbody tr')).toHaveCount(1);
      await expect(matrix.getByRole('button', { name: 'Ver PDF', exact: true })).toBeVisible();
      await filter.fill('');
      const csvPromise = page.waitForEvent('download');
      await page.locator('.standard-matrix-toolbar')
        .getByRole('button', { name: 'Exportar CSV', exact: true }).click();
      expect((await csvPromise).suggestedFilename()).toMatch(/\.csv$/);
      await matrix.getByRole('button', { name: '+ Columna', exact: true }).click();
      await expect(page.locator('.full-screen-view')).toBeVisible();
      await page
        .locator('.full-screen-view')
        .getByRole('button', { name: 'Cancelar', exact: true })
        .click();
      await expect(page.locator('.full-screen-view')).toHaveCount(0);
      expect(await saved.count()).toBeGreaterThan(0);
      await page
        .locator('.standard-concrete')
        .getByRole('button', { name: 'Agregar evidencia del estándar' })
        .click();
      await expect(evidence).toBeVisible();
    }
    await evidence.getByRole('button', { name: 'Cargar evidencia', exact: true }).click();
    await expect(evidence.getByText('Selecciona el PDF firmado que soporta este estándar.')).toBeVisible();
    await evidence.getByLabel('Título de la evidencia *', { exact: true }).fill(marker);
    await evidence.getByLabel('Entidad, IPS o persona que firma', { exact: true }).fill('Auditoría de prueba');
    await evidence.getByLabel('Fecha de firma', { exact: true }).fill('2026-01-15');
    await evidence.getByLabel('Notas de la evidencia', { exact: true }).fill('Prueba aislada, sin almacenamiento real');
    await evidence.getByLabel('PDF firmado *', { exact: true }).setInputFiles(pdf);
    await evidence.getByRole('button', { name: 'Cargar evidencia', exact: true }).click();
    await expect(evidence.getByText('Evidencia vinculada al estándar en la vigencia 2026.')).toBeVisible();
    await expect(evidence.locator('input[type="file"]')).toHaveValue('');
    await expect(evidence.getByRole('cell', { name: new RegExp(marker) })).toHaveCount(1);
    expect(state.evidenceWrites).toHaveLength(1);
    expect(state.evidenceWrites[0]).toMatchObject({ title: marker, signed_date: '2026-01-15', standard_code: standard.code, year: 2026 });
    const popupPromise = page.waitForEvent('popup');
    await evidence.getByRole('button', { name: 'Abrir PDF', exact: true }).click();
    const popup = await popupPromise;
    await expect.poll(() => state.downloads.length).toBe(1);
    await popup.close();
    expect(state.downloads[0]).toEqual({ bucket: 'sst-evidence', path: `test/${standard.code}/support.pdf` });
    await evidence.getByRole('button', { name: 'Eliminar', exact: true }).click();
    await page
      .locator('.full-screen-view')
      .getByRole('button', { name: 'Cancelar' })
      .click();
    expect(state.deletes).toBe(0);
    await evidence.getByRole('button', { name: 'Eliminar', exact: true }).click();
    await page
      .locator('.full-screen-view')
      .getByRole('button', { name: 'Confirmar' })
      .click();
    await expect(evidence.getByText('Evidencia eliminada del expediente.')).toBeVisible();
    expect(state.deletes).toBe(1);
    await expect(evidence.getByRole('cell', { name: new RegExp(marker) })).toHaveCount(0);
    state.readonly = true;
    await page.reload();
    await page
      .getByRole('button', { name: 'Ver evidencias del estándar' })
      .click();
    await expect(evidence.getByText('La autoevaluación está finalizada: las evidencias quedaron en solo lectura.')).toBeVisible();
    await expect(evidence.locator('input, textarea, select')).toHaveCount(0);
    if (hasMatrix) {
      await expect(matrix.getByRole('button', { name: '+ Fila', exact: true })).toHaveCount(0);
      await expect(matrix.locator('tbody input:enabled, tbody textarea:enabled, tbody select:enabled')).toHaveCount(0);
    }
    expect(state.unexpectedWrites).toEqual([]);
    expect(pageErrors).toEqual([]);
    await testInfo.attach(`controles-${standard.code}`, { body: JSON.stringify({ code: standard.code, matrix: hasMatrix, controls, checked: ['render', ...(hasMatrix ? ['matrix-input', 'matrix-pdf', 'save-reload', 'filters', 'csv', 'column-cancel'] : []), 'evidence-validation', 'evidence-upload', 'open-pdf', 'cancel-delete', 'delete', 'readonly'] }, null, 2), contentType: 'application/json' });
  });
}

test('reintenta vincular el PDF sin repetir la subida ni cambiar de vigencia', async ({ page }) => {
  const state = await isolateStandard(page, '2.8.1');
  state.failLinkOnce = true;
  await page.goto('/app/sst?seccion=estandares&estandar=2.8.1&year=2026&tab=registro');
  await page.getByRole('button', { name: 'Agregar evidencia del estándar' }).click();
  const panel = page.getByRole('region', { name: 'Evidencias específicas del estándar 2.8.1' });
  const submit = panel.getByRole('button', { name: 'Cargar evidencia', exact: true });
  const title = panel.getByLabel('Título de la evidencia *', { exact: true });
  const file = panel.locator('input[type="file"]');
  await title.fill('Canal de reportes');
  await panel.getByLabel('Fecha de firma', { exact: true }).fill('2025-12-30');
  await file.setInputFiles(pdf);
  await submit.click();
  await expect(panel.locator('.alert--error')).toBeVisible();
  await expect(title).toHaveValue('Canal de reportes');
  await submit.click();
  await expect(panel.getByText('Evidencia vinculada al estándar en la vigencia 2026.')).toBeVisible();
  await expect(file).toHaveValue('');
  expect(state.uploads).toBe(1);
  expect(state.evidenceWrites).toHaveLength(2);
  expect(state.evidenceWrites[0]).toEqual(state.evidenceWrites[1]);
  expect(state.evidenceWrites[1]).toMatchObject({ standard_code: '2.8.1', year: 2026, signed_date: '2025-12-30' });
  expect(state.evidence).toHaveLength(1);
  expect(state.unexpectedWrites).toEqual([]);
});

test('advierte un ajuste sin justificar en la vigencia abierta y conserva el histórico', async ({ page }) => {
  const state = await isolateStandard(page, '4.1.2');
  let reason: string | null = null;
  let closed = false;
  await page.route('**/v1/tenant/sst/standards/4.1.2/workspace**', async route => {
    const response = await route.fetch();
    expect(response.ok()).toBe(true);
    const workspace = await response.json();
    workspace.cycle_closed = closed;
    workspace.can_edit = !closed;
    workspace.assessment_finalized = false;
    workspace.assessment_item = {
      ...workspace.assessment_item, status: 'compliant', manual_override: true, override_reason: reason,
    };
    await route.fulfill({ json: workspace });
  });
  const url = '/app/sst?seccion=estandares&estandar=4.1.2&year=2027&tab=guia';
  const warning = page.getByText('Ajuste de autoevaluación sin justificación');
  await page.goto(url);
  await expect(warning).toBeVisible();
  await expect(page.getByText(/El estándar 4\.1\.2 tiene una calificación manual en 2027/)).toBeVisible();
  reason = 'Revisión de soportes por SST';
  await page.reload();
  await expect(page.locator('.standard-workspace .module-chip').filter({ hasText: 'Estándar 4.1.2' })).toBeVisible();
  await expect(warning).toHaveCount(0);
  closed = true;
  reason = null;
  await page.reload();
  await expect(page.getByText('Vigencia 2027 · Solo lectura')).toBeVisible();
  await expect(warning).toHaveCount(0);
  expect(state.unexpectedWrites).toEqual([]);
  expect(state.writes).toHaveLength(0);
});

test('la política distingue el ajuste heredado de una decisión explícita', { tag: '@auditoria-sst' }, async ({ page }) => {
  const state = await isolateStandard(page, '2.1.1');
  let reason = 'Evidencia registrada en el componente 2.1.1';
  let closed = true;
  await page.route('**/v1/tenant/sst/standards/2.1.1/workspace**', async route => {
    const response = await route.fetch();
    expect(response.ok()).toBe(true);
    const workspace = await response.json();
    workspace.cycle_closed = closed;
    workspace.can_edit = !closed;
    workspace.assessment_finalized = false;
    workspace.assessment_item = {
      ...workspace.assessment_item, manual_override: true, override_reason: reason,
    };
    await route.fulfill({ json: workspace });
  });
  await page.goto('/app/sst?seccion=estandares&estandar=2.1.1&year=2026&tab=guia');
  const warning = page.getByText('Calificación anterior de la política por revisar');
  await expect(warning).toBeVisible();
  await expect(page.getByText(/Se conserva el resultado histórico/)).toBeVisible();
  closed = false;
  await page.reload();
  await expect(page.getByText(/El recálculo conserva ese valor/)).toBeVisible();
  reason = 'Revisión de política y documento firmado';
  await page.reload();
  await expect(page.locator('.standard-workspace .module-chip').filter({ hasText: 'Estándar 2.1.1' })).toBeVisible();
  await expect(warning).toHaveCount(0);
  expect(state.unexpectedWrites).toEqual([]);
  expect(state.writes).toHaveLength(0);
});
