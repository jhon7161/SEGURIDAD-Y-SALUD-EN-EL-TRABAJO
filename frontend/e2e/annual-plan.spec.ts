import { expect, test } from './fixtures';

test('2.4.1 maneja el plan anual en la matriz superior editable', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=2.4.1&tab=registro');
  await expect(
    page.getByRole('heading', { name: /Plan Anual de Trabajo \d{4}/ }),
  ).toBeVisible({ timeout: 20_000 });
  const matrix = page.locator('.annual-plan-matrix');
  await expect(matrix).toBeVisible();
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

  // La matriz superior administra el plan y queda antes de los datos del plan.
  const matrixBox = await matrix.boundingBox();
  const metaBox = await page.locator('.annual-plan-meta').boundingBox();
  expect(matrixBox!.y).toBeLessThan(metaBox!.y);

  // Agrega una actividad desde el formulario rápido superior.
  await matrix.getByRole('button', { name: /Agregar actividad/ }).click();
  const quickForm = page.locator('#annual-plan-quick-form');
  await expect(quickForm).toBeVisible();
  await quickForm.getByLabel('Actividad *').fill('Actividad de prueba E2E');
  await quickForm.getByLabel('Responsable *').fill('Responsable E2E');
  await quickForm
    .getByRole('button', { name: 'Enero: sin programar' })
    .click();
  await expect(
    quickForm.getByRole('button', { name: 'Enero: Planificado' }),
  ).toBeVisible();
  await quickForm.getByRole('button', { name: 'Agregar a la matriz' }).click();
  await expect(quickForm).toHaveCount(0);
  await expect(matrix.locator('.annual-plan-matrix__dirty')).toHaveText(
    'Cambios sin guardar',
  );

  const newRow = matrix.locator('tbody tr').last();
  await expect(newRow.getByLabel(/^Actividad \d+$/)).toHaveValue(
    'Actividad de prueba E2E',
  );

  // Edición directa en la matriz y apertura de la ficha completa.
  await newRow.getByLabel(/^Actividad \d+$/).fill('Actividad E2E editada');
  await expect(newRow.getByLabel(/^Actividad \d+$/)).toHaveValue(
    'Actividad E2E editada',
  );
  await newRow.getByRole('button', { name: 'Editar' }).click();
  await expect(
    page.getByRole('heading', { name: 'Editar actividad del plan anual' }),
  ).toBeVisible();
  await expect(page.getByLabel('Actividad *')).toHaveValue(
    'Actividad E2E editada',
  );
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
