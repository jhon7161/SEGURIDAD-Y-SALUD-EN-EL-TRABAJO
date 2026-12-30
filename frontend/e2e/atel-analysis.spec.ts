import { expect, test } from './fixtures';

const CASE_ID = '11111111-1111-4111-8111-111111111111';

const record = {
  id: CASE_ID,
  record_type: 'atel',
  standard_codes: ['3.2.1'],
  title: 'AT de prueba',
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

const evidence = [
  {
    id: '21111111-1111-4111-8111-111111111111',
    standard_code: '3.2.1',
    title: 'FURAT soporte 1',
    entity_name: 'Ana Pérez',
    file_path: 'tenant/sst/furat-1.pdf',
    file_name: 'furat-1.pdf',
    mime_type: 'application/pdf',
    signed_date: '2026-05-12',
    source_type: 'atel',
    source_id: CASE_ID,
    notes: 'Reporte inicial',
    created_at: '2026-05-12T12:00:00.000Z',
  },
  {
    id: '21111111-1111-4111-8111-111111111112',
    standard_code: '3.2.1',
    title: 'FURAT soporte 2',
    entity_name: 'Ana Pérez',
    file_path: 'tenant/sst/furat-2.pdf',
    file_name: 'furat-2.pdf',
    mime_type: 'application/pdf',
    signed_date: '2026-05-13',
    source_type: 'atel',
    source_id: CASE_ID,
    notes: 'Reporte complementario',
    created_at: '2026-05-13T12:00:00.000Z',
  },
];

test('el análisis AT/EL agrupa los soportes del mismo caso sin inflar el indicador', async ({
  page,
}) => {
  await page.route('**/v1/tenant/sst/management-records*', (route) =>
    route.fulfill({ json: { items: [record] } }),
  );
  await page.route('**/v1/tenant/sst/standard-evidence*', (route) =>
    route.fulfill({ json: { items: evidence } }),
  );
  await page.goto('/app/sst?seccion=mediciones&year=2026#analisis-atel', {
    waitUntil: 'domcontentloaded',
  });
  const analysis = page.locator('#analisis-atel .atel-statistics');
  await expect(analysis).toBeVisible({ timeout: 30_000 });
  await expect(
    analysis.getByRole('heading', {
      name: 'Análisis estadístico de AT/EL',
      exact: true,
    }),
  ).toBeVisible();
  const stats = analysis.locator('.atel-stats-grid article');
  await expect(stats.nth(0).locator('strong')).toHaveText('1');
  await expect(stats.nth(1).locator('strong')).toHaveText('1');
  await expect(analysis.getByLabel('Año de análisis')).toHaveValue('2026');
  await expect(analysis.getByLabel('Comparar con')).toHaveValue('2025');
});
