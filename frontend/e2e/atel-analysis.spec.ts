import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const CASE_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_CASE_ID = '11111111-1111-4111-8111-111111111112';

function record(id = CASE_ID, title = 'AT de prueba') {
  return {
    id,
    record_type: 'atel',
    standard_codes: ['3.2.1'],
    title,
    description: 'Investigación de accidente',
    site_id: null,
    site_name: null,
    responsible_user_id: null,
    responsible_employee_id: null,
    employee_name: 'Ana Pérez',
    document_number: '1001',
    user_email: null,
    user_name: null,
    start_date: '2026-05-10',
    due_date: null,
    status: 'in_progress',
    progress: 50,
    evidence_path: null,
    evidence_name: null,
    signed_date: null,
    metadata: { event_type: 'AT', severity: 'Leve', lost_days: 2 },
    created_at: '2026-05-11T12:00:00.000Z',
    updated_at: '2026-05-11T12:00:00.000Z',
  };
}

function evidence(input: {
  id: string;
  title?: string;
  signed_date?: string;
  source_id?: string | null;
}) {
  return {
    id: input.id,
    standard_code: '3.2.1',
    title: input.title ?? 'FURAT soporte',
    entity_name: 'Ana Pérez',
    file_path: `tenant/sst/${input.id}.pdf`,
    file_name: `${input.id}.pdf`,
    mime_type: 'application/pdf',
    signed_date: input.signed_date ?? '2026-05-12',
    source_type: input.source_id ? 'atel' : null,
    source_id: input.source_id ?? null,
    notes: 'Reporte',
    created_at: `${input.signed_date ?? '2026-05-12'}T12:00:00.000Z`,
  };
}

async function mockAnalysis(
  page: Page,
  records: ReturnType<typeof record>[],
  evidences: ReturnType<typeof evidence>[],
) {
  await page.route('**/v1/tenant/sst/management-records*', (route) =>
    route.fulfill({ json: { items: records } }),
  );
  await page.route('**/v1/tenant/sst/standard-evidence*', (route) =>
    route.fulfill({ json: { items: evidences } }),
  );
  await page.goto('/app/sst?seccion=mediciones&year=2026#analisis-atel', {
    waitUntil: 'domcontentloaded',
  });
  const analysis = page.locator('#analisis-atel .atel-statistics');
  await expect(analysis).toBeVisible({ timeout: 30_000 });
  return analysis;
}

test('el análisis AT/EL agrupa los soportes del mismo caso sin inflar el indicador', async ({
  page,
}) => {
  const analysis = await mockAnalysis(
    page,
    [record()],
    [
      evidence({
        id: '21111111-1111-4111-8111-111111111111',
        title: 'FURAT soporte 1',
        signed_date: '2026-05-12',
        source_id: CASE_ID,
      }),
      evidence({
        id: '21111111-1111-4111-8111-111111111112',
        title: 'FURAT soporte 2',
        signed_date: '2026-05-13',
        source_id: CASE_ID,
      }),
    ],
  );
  const stats = analysis.locator('.atel-stats-grid article');
  await expect(stats.nth(0).locator('strong')).toHaveText('1');
  await expect(stats.nth(1).locator('strong')).toHaveText('1');
  await expect(stats.nth(6).locator('strong')).toHaveText('2');
  await expect(
    analysis.getByText(/soporte\(s\) sin un caso coincidente/),
  ).toHaveCount(0);
  await expect(analysis.getByLabel('Año de análisis')).toHaveValue('2026');
  await expect(analysis.getByLabel('Comparar con')).toHaveValue('2025');
});

test('un soporte sin vínculo queda para conciliación y no crea otro evento', async ({
  page,
}) => {
  const analysis = await mockAnalysis(
    page,
    [record()],
    [
      evidence({
        id: '21111111-1111-4111-8111-111111111113',
        title: 'FURAT sin vínculo',
        signed_date: '2026-05-11',
        source_id: null,
      }),
    ],
  );
  const stats = analysis.locator('.atel-stats-grid article');
  await expect(stats.nth(0).locator('strong')).toHaveText('1');
  await expect(stats.nth(6).locator('strong')).toHaveText('1');
  await expect(
    analysis.getByText(
      /1 soporte\(s\) sin un caso coincidente en el periodo/,
    ),
  ).toBeVisible();
  await expect(
    analysis.getByRole('link', { name: 'Eventos AT/EL' }),
  ).toBeVisible();
});

test('dos soportes sin investigación quedan pendientes sin contar eventos', async ({
  page,
}) => {
  const analysis = await mockAnalysis(
    page,
    [],
    [
      evidence({
        id: '21111111-1111-4111-8111-111111111114',
        title: 'FURAT fuente A',
        signed_date: '2026-05-12',
        source_id: 'source-a',
      }),
      evidence({
        id: '21111111-1111-4111-8111-111111111115',
        title: 'FURAT fuente B',
        signed_date: '2026-05-12',
        source_id: 'source-b',
      }),
    ],
  );
  await expect(
    analysis.getByText(
      /Hay 2 soporte\(s\) pendientes de vincular\. No se han contabilizado como eventos\./,
    ),
  ).toBeVisible();
  await expect(analysis.locator('.atel-stats-grid')).toHaveCount(0);
});

test('dos investigaciones distintas con misma persona, fecha y tipo siguen siendo dos eventos', async ({
  page,
}) => {
  const analysis = await mockAnalysis(
    page,
    [record(CASE_ID, 'AT de prueba 1'), record(OTHER_CASE_ID, 'AT de prueba 2')],
    [],
  );
  const stats = analysis.locator('.atel-stats-grid article');
  await expect(stats.nth(0).locator('strong')).toHaveText('2');
  await expect(stats.nth(1).locator('strong')).toHaveText('2');
  await expect(analysis.getByText(/2 evento\(s\) histórico\(s\)/)).toBeVisible();
});
