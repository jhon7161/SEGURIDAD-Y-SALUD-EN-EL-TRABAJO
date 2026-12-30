import { expect, test } from '@playwright/test';

test('una investigación abre una acción y exige confirmar la revisión residual antes del cierre', async ({
  page,
  baseURL,
}) => {
  const risk = '08000000-0000-4000-8000-00000000000a';
  const event = {
    id: '08000000-0000-4000-8000-00000000000b',
    record_type: 'atel',
    status: 'completed',
    start_date: '2026-02-09',
    employee_name: 'Persona afectada',
    title: 'Información del caso',
    metadata: {
      event_type: 'AT',
      causes: 'Falta resguardo',
      actions: 'Instalar resguardo',
      event_links: [{ key: 'risk:' + risk, label: 'Corte', association: 'Confirmada' }],
    },
  };
  const records: object[] = [];
  const changes: object[] = [];
  const requests: (string | null)[] = [];
  const path = 'demo/standards/soporte.pdf';
  let uploaded = false;
  await page.route('**/*', (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== baseURL) return route.abort();
    if (!url.pathname.startsWith('/api/')) return route.continue();
    if (url.pathname.endsWith('/storage/upload-url')) {
      return route.fulfill({ json: { path, signed_url: baseURL + '/api/soporte' } });
    }
    if (url.pathname.endsWith('/soporte') && request.method() === 'PUT') {
      uploaded = request.headers()['content-type'] === 'application/pdf';
      return route.fulfill({ status: 200 });
    }
    if (url.pathname.endsWith('/risk-matrix')) {
      requests.push(url.searchParams.get('assessment_id'));
      const evaluations = [
        {
          year: 2026,
          revision: 2,
          nr: 40,
          level: 'III',
          reason: 'Resguardo instalado',
          controls: [{ id: 'control', description: 'Barrera fija' }],
        },
      ];
      return route.fulfill({ json: { assessments: [{ id: risk, evaluations }] } });
    }
    if (url.pathname.endsWith('/management-records') && request.method() === 'POST') {
      const body = request.postDataJSON();
      changes.push(body);
      records.push({
        ...body,
        id: 'mejora',
        metadata: { ...body.metadata, baseline_revision: 1, baseline_nr: 120, risk_year: 2026 },
      });
      return route.fulfill({ json: { id: 'mejora' } });
    }
    if (url.pathname.endsWith('/management-records/mejora') && request.method() === 'PATCH') {
      changes.push(request.postDataJSON());
      return route.fulfill({ json: { id: 'mejora' } });
    }
    const type = url.searchParams.get('record_type');
    const items = type === 'atel' ? [event] : type === 'mejora' ? records : [];
    return route.fulfill({ json: { items } });
  });

  await page.goto('/sst-check/?atel');
  await page.getByText('Prevención · 1 asociaciones').press('Enter');
  await page.getByRole('link', { name: /Acciones correctivas/ }).click();
  await expect(page).toHaveURL(new RegExp('investigacionAtel=' + event.id));
  const create = page.getByRole('button', { name: 'Crear acción correctiva' });
  await create.press('Enter');
  const dialog = page.locator('.full-screen-view');
  await expect(dialog.getByLabel('Acción de mejora', { exact: true })).toHaveValue(
    event.metadata.actions,
  );
  const owner = dialog.getByLabel('Responsable', { exact: true });
  await expect(owner).toHaveValue('');
  await owner.fill('Coordinación SST');
  await dialog.getByLabel('Fecha de inicio').fill('2026-02-10');
  await dialog.getByLabel('Fecha de compromiso').fill('2026-02-15');
  await dialog.getByRole('button', { name: 'Guardar acción' }).click();
  const follow = page.getByRole('button', { name: 'Seguimiento', exact: true });
  await expect(follow).toBeVisible();
  await expect(create).toHaveCount(0);
  expect(changes).toMatchObject([
    {
      status: 'planned',
      standard_codes: ['7.1.3', '7.1.4'],
      metadata: {
        atel_event_id: event.id,
        risk_assessment_id: risk,
        responsible: 'Coordinación SST',
        year: 2026,
      },
    },
  ]);
  expect(requests).toEqual([]);
  await follow.press('Enter');
  await expect(dialog.getByRole('heading', { name: 'Actualizar acción de mejora' })).toBeVisible();
  await dialog.getByRole('combobox', { name: /^Estado/ }).selectOption('verified');
  await expect(dialog.getByText('Barrera fija')).toBeVisible();
  expect(requests).toEqual([risk]);
  const update = dialog.getByRole('button', { name: 'Actualizar acción', exact: true });
  await update.click();
  await expect(dialog.getByText(/Confirma la revisión residual/)).toBeVisible();
  expect(changes).toHaveLength(1);
  await dialog.getByLabel(/Confirmo que esta reevaluación/).check();
  await dialog.getByRole('combobox', { name: /^Eficacia/ }).selectOption('Eficaz');
  await dialog.getByLabel('Seguimiento y verificación de eficacia').fill('Se verificó la barrera.');
  await dialog.locator('input[type=file]').setInputFiles({
    name: 'soporte.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4\n%%EOF'),
  });
  await update.click();
  await expect(dialog).toHaveCount(0);
  expect(uploaded).toBe(true);
  expect(changes).toHaveLength(2);
  expect(changes[1]).toMatchObject({
    status: 'verified',
    evidence_path: path,
    metadata: { residual_revision: 2, effectiveness: 'Eficaz', risk_assessment_id: risk },
  });
});
