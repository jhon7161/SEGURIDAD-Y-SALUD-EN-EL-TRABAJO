import { expect, test } from './fixtures';

test('1.1.2 agrupa miembros de comité y separa presidente y secretario', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=1.1.2&tab=registro');
  await expect(
    page.getByRole('heading', { name: 'Matriz de responsabilidades SST' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByText(
      'Funciones específicas del presidente, el secretario y los miembros del comité',
    ),
  ).toBeVisible();

  await expect(
    page.getByRole('button', { name: /Sincronizar comités|Reemplazar .*genérica/ }),
  ).toHaveCount(0);
  await expect(
    page.getByText(/La matriz se sincroniza automáticamente/),
  ).toBeVisible();

  // Las personas y comités autosincronizados viven en el desplegable.
  const people = page.locator('details.responsibility-people');
  await people.locator('summary').click();
  await expect(
    people.getByText('Presidente del COPASST', { exact: false }).first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    people.getByText('Secretario del COPASST', { exact: false }).first(),
  ).toBeVisible();
  await expect(
    people.locator('td').filter({ hasText: 'Miembros principales del COPASST' }),
  ).toHaveCount(1);
  await expect(
    people.locator('td').filter({ hasText: 'Miembros suplentes del COPASST' }),
  ).toHaveCount(1);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('1.1.2 precarga la matriz RACI base y permite agregar procesos propios', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const processName = `Mediciones SIEVERT ${Date.now()}`;
  await page.goto('/app/sst?seccion=estandares&estandar=1.1.2&tab=registro');
  await expect(
    page.getByRole('heading', { name: 'Matriz de responsabilidades SST' }),
  ).toBeVisible({ timeout: 20_000 });

  // La evidencia específica ya no ocupa el registro: un solo botón arriba.
  await expect(
    page.getByRole('region', { name: 'Evidencias específicas del estándar 1.1.2' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Cargar evidencia específica del estándar' }),
  ).toBeVisible();

  // Matriz base del Excel precargada (15 procesos) y botón al inicio.
  const matrix = page.getByRole('region', {
    name: 'Matriz RACI de responsabilidades del SG-SST',
  });
  await expect(matrix).toBeVisible();
  await expect(matrix.locator('.responsibility-raci-row--base')).toHaveCount(15);
  await expect(
    matrix.getByLabel('Política, objetivos y recursos · Alta dirección'),
  ).toHaveValue('A');
  await expect(
    matrix.getByLabel('Política, objetivos y recursos · Responsable SST'),
  ).toHaveValue('R');
  await expect(
    matrix.getByLabel(
      'Política, objetivos y recursos · Trabajadores y contratistas',
    ),
  ).toHaveValue('I');

  const assignButton = page.getByRole('button', {
    name: 'Asignar responsabilidad',
  });
  await expect(assignButton).toBeVisible();
  const assignBox = await assignButton.boundingBox();
  const tableBox = await matrix.boundingBox();
  expect(assignBox!.y).toBeLessThan(tableBox!.y);

  // Agregar un proceso propio con sus roles R y A desde el inicio de la matriz.
  await assignButton.click();
  await page
    .getByLabel('Proceso o responsabilidad específica *')
    .fill(processName);
  await page.getByLabel('Ejecuta (R)').selectOption('copasst');
  await page
    .getByLabel('Responde y aprueba (A)')
    .selectOption('alta_direccion');
  await page.getByRole('button', { name: 'Agregar a la matriz' }).click();

  const customRow = matrix
    .locator('.responsibility-raci-row--custom')
    .filter({ hasText: processName });
  await expect(customRow).toBeVisible();
  await expect(customRow.getByLabel(`${processName} · COPASST`)).toHaveValue(
    'R',
  );
  await expect(
    customRow.getByLabel(`${processName} · Alta dirección`),
  ).toHaveValue('A');
  await customRow.getByLabel(`${processName} · RR.HH.`).selectOption('C');
  await expect(page.locator('.standard-dirty-bar')).toBeVisible();

  // Guardar avance y recargar: el proceso propio persiste.
  const toolbar = page.locator('.responsibility-toolbar');
  await toolbar.getByRole('button', { name: 'Guardar avance' }).click();
  await expect(
    page.getByText('Matriz de responsabilidades guardada.'),
  ).toBeVisible();
  await page.reload();
  const persistedRow = page
    .locator('.responsibility-raci-row--custom')
    .filter({ hasText: processName });
  await expect(persistedRow).toBeVisible({ timeout: 20_000 });
  await expect(
    persistedRow.getByLabel(`${processName} · RR.HH.`),
  ).toHaveValue('C');

  // Retirar el proceso propio y guardar: no queda en la matriz.
  await persistedRow.getByRole('button', { name: 'Retirar' }).click();
  await expect(
    page
      .locator('.responsibility-raci-row--custom')
      .filter({ hasText: processName }),
  ).toHaveCount(0);
  await page
    .locator('.responsibility-toolbar')
    .getByRole('button', { name: 'Guardar avance' })
    .click();
  await expect(
    page.getByText('Matriz de responsabilidades guardada.'),
  ).toBeVisible();
  await page.reload();
  await expect(page.locator('.responsibility-raci-row--custom')).toHaveCount(0);

  // La evidencia específica se abre a pantalla completa desde el botón.
  await page
    .getByRole('button', { name: 'Cargar evidencia específica del estándar' })
    .click();
  const fullScreen = page.locator('.full-screen-view');
  await expect(
    fullScreen.getByRole('region', {
      name: 'Evidencias específicas del estándar 1.1.2',
    }),
  ).toBeVisible();
  await fullScreen.getByRole('button', { name: 'Volver' }).click();
  await expect(page.locator('.full-screen-view')).toHaveCount(0);
});
