import { expect, test } from './fixtures';

test('la ruta de planeación anual conecta política, objetivos, evaluación y plan', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto('/app/sst?seccion=estandares&estandar=2.1.1&tab=registro');
  await expect(
    page.getByRole('heading', { name: 'Ruta de planeación anual SST' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole('heading', { name: 'Objetivos que desarrollan esta política' }),
  ).toBeVisible();
  await expect(page.locator('.policy-legal-checklist')).toBeVisible();

  await page.goto('/app/sst?seccion=estandares&estandar=2.2.1&tab=registro');
  await expect(
    page.getByText('Objetivos mínimos de la política'),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.objectives-context__policy')).toBeVisible();

  await page.goto('/app/sst?seccion=estandares&estandar=2.3.1&tab=registro');
  await expect(
    page.getByRole('heading', {
      name: 'De la evaluación inicial al Plan Anual de Trabajo',
    }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole('button', { name: /Convertir brechas en plan/ }),
  ).toBeVisible();

  await page.goto('/app/sst?seccion=estandares&estandar=2.4.1&tab=registro');
  await expect(page.locator('.annual-plan-context')).toBeVisible({
    timeout: 20_000,
  });
  await expect(
    page.getByPlaceholder('Representante legal o empleador'),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Ruta de planeación anual SST' }),
  ).toBeVisible();
});

test('los componentes 09 y 02 abren sus estándares desde la botonera del mapa', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=mapa&year=2026&componente=09', {
    waitUntil: 'domcontentloaded',
  });
  await expect(
    page.getByRole('heading', { name: /Componente 09 ·/ }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.sst-nav__standard')).toHaveCount(3);
  await expect(page.locator('.sst-phva-table tbody tr')).toHaveCount(3);
  await expect(
    page.locator('.sst-phva-table tbody tr').filter({ hasText: '2.9.1' }),
  ).toContainText(/Compras|adquisiciones|Contratistas/i);

  await page.goto('/app/sst?seccion=mapa&year=2026&componente=02', {
    waitUntil: 'domcontentloaded',
  });
  await expect(
    page.getByRole('heading', { name: /Componente 02 ·/ }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.sst-nav__standard')).toHaveCount(4);
  await expect(page.locator('#ruta-sst')).toHaveCount(0);
  await page.goto('/app/sst?seccion=mapa');
  await expect(
    page.getByRole('heading', {
      name: 'Ruta de planeación dentro de Planear',
    }),
  ).toBeVisible({ timeout: 20_000 });
});
