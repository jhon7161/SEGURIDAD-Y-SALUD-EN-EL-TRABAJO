import { expect, test } from './fixtures';

test('2.4.1 presenta el plan anual por meses con seguimiento y evidencia', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=2.4.1&tab=registro');
  await expect(
    page.getByRole('heading', { name: /Plan Anual de Trabajo \d{4}/ }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.annual-plan-month-card')).toHaveCount(12);
  await expect(
    page.getByRole('heading', { name: 'Cronograma mensual' }),
  ).toBeVisible();
  if ((await page.locator('.annual-plan-empty').count()) > 0) {
    await page
      .getByRole('button', { name: 'Cargar plan sugerido' })
      .first()
      .click();
    await expect(page.locator('.annual-plan-table tbody tr')).toHaveCount(10);
  }
  await expect(
    page.getByRole('columnheader', { name: 'Seguimiento' }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole('columnheader', { name: 'Evidencia' }).first(),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Nueva actividad' }).first().click();
  await expect(
    page.getByRole('heading', { name: 'Nueva actividad del plan anual' }),
  ).toBeVisible();
  await page.getByLabel('Actividad *').fill('Actividad de prueba E2E');
  await page.getByLabel('Responsable *').fill('Responsable E2E');
  await page.getByRole('button', { name: 'Enero: sin programar' }).click();
  await expect(
    page.getByRole('button', { name: 'Enero: Planificado' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.locator('.full-screen-view')).toHaveCount(0);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el Plan Anual se abre desde Planes, programas y mejora', async ({
  page,
}) => {
  await page.goto('/app/sst/mejora');
  await expect(page.getByText('Planes, programas y mejora')).toBeVisible({
    timeout: 20_000,
  });
  await page.getByLabel('Tipo de registro').selectOption('plan_anual');
  await expect(page.locator('.annual-plan')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.annual-plan-month-card')).toHaveCount(12);
  await expect(page.locator('.standard-workspace--embedded')).toBeVisible();

  await page.getByLabel('Tipo de registro').selectOption('capacitacion');
  await expect(page.locator('.annual-plan')).toHaveCount(0);
  await expect(
    page.getByRole('columnheader', { name: 'Registro' }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});
