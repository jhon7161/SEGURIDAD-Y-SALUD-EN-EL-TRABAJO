import { expect, test } from './fixtures';

test('crea una matriz desde riesgos, agrega columnas y guarda', async ({
  page,
}) => {
  const matrixName = `Matriz E2E ${Date.now()}`;
  await page.goto('/app/sst/riesgos?seccion=matrices');
  await expect(
    page.getByRole('heading', { name: 'Matrices flexibles', level: 2, exact: true }),
  ).toBeVisible({ timeout: 20_000 });

  await page.getByRole('button', { name: 'Nueva matriz' }).click();
  let dialog = page.locator('.full-screen-view');
  await expect(
    dialog.getByRole('heading', { name: 'Nueva matriz flexible' }),
  ).toBeVisible();

  await dialog.getByRole('button', { name: /Matriz GTC 45/ }).click();
  await expect(
    dialog.getByText('Columnas que quieres traer'),
  ).toBeVisible();
  await dialog.getByLabel('Nombre de la matriz *').fill(matrixName);
  await dialog
    .getByRole('button', { name: 'Generar vista previa' })
    .click();

  await expect(dialog.getByText('Fuente')).toBeVisible();
  await dialog.getByRole('button', { name: 'Crear matriz' }).click();

  await expect(page).toHaveURL(/\/app\/sst\/riesgos\?seccion=matrices&matriz=[0-9a-f-]{36}$/, {
    timeout: 20_000,
  });
  const nameInput = page.getByLabel('Nombre de la matriz');
  await expect(nameInput).toHaveValue(matrixName);

  await page.getByRole('button', { name: '+ Columna' }).click();
  dialog = page.locator('.full-screen-view');
  await expect(
    dialog.getByRole('heading', { name: 'Nueva columna' }),
  ).toBeVisible();
  await dialog.getByLabel('Nombre de la columna *').fill('Nivel de exposición');
  await dialog.getByLabel('Tipo de dato *').selectOption('select');
  await dialog
    .getByLabel('Opciones de la lista *')
    .fill('Alto\nMedio\nBajo');
  await dialog.getByRole('button', { name: 'Agregar columna' }).click();

  await expect(
    page.getByRole('columnheader', { name: /Nivel de exposición/ }),
  ).toBeVisible();
  await expect(page.getByText('Sin guardar')).toBeVisible();
  await page
    .getByLabel('Nivel de exposición', { exact: true })
    .first()
    .selectOption('Alto');

  await page.getByRole('button', { name: '+ Columna' }).click();
  dialog = page.locator('.full-screen-view');
  await dialog.getByLabel('Nombre de la columna *').fill('Puntaje');
  await dialog.getByLabel('Tipo de dato *').selectOption('formula');
  await dialog
    .getByLabel('Fórmula *')
    .fill('{probability} * {consequence}');
  await dialog.getByRole('button', { name: 'Agregar columna' }).click();

  const firstFormula = page.locator('.flex-matrix__formula').first();
  await expect(firstFormula).toBeVisible();
  await expect(firstFormula).not.toHaveText('—');

  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByText('Matriz guardada.')).toBeVisible();

  await page.reload();
  await expect(page.getByLabel('Nombre de la matriz')).toHaveValue(matrixName, {
    timeout: 20_000,
  });
  await expect(
    page.getByRole('columnheader', { name: /Nivel de exposición/ }),
  ).toBeVisible();
  await expect(
    page.getByRole('columnheader', { name: /Puntaje/ }),
  ).toBeVisible();
  await expect(
    page.getByLabel('Nivel de exposición', { exact: true }).first(),
  ).toHaveValue('Alto');

  await page.getByRole('button', { name: 'Eliminar', exact: true }).click();
  await page
    .locator('.full-screen-view')
    .getByRole('button', { name: 'Confirmar' })
    .click();
  await expect(page).toHaveURL(/\/app\/sst\/riesgos\?seccion=matrices$/, { timeout: 20_000 });
  await expect(page.getByText(matrixName)).toHaveCount(0);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('la Matriz GTC 45 abre el creador de matrices con riesgos preseleccionados', async ({
  page,
}) => {
  await page.goto('/app/sst/riesgos');
  await expect(
    page.getByRole('heading', {
      name: 'Matriz de identificación de peligros y valoración de riesgos',
    }),
  ).toBeVisible({ timeout: 20_000 });
  await page.getByRole('link', { name: 'Crear matriz flexible' }).click();
  await expect(page).toHaveURL(/\/app\/sst\/riesgos\?seccion=matrices&source=risks$/);
  await expect(
    page.locator('.full-screen-view').getByRole('heading', {
      name: 'Nueva matriz flexible',
    }),
  ).toBeVisible();
  await expect(
    page.locator('.full-screen-view').getByText('Columnas que quieres traer'),
  ).toBeVisible();
});
