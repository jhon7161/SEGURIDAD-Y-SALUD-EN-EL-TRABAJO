import { expect, test } from './fixtures';

test('3.1.3 muestra los perfiles de cargo como una tabla profesional', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=3.1.3&tab=registro');
  await expect(
    page
      .getByRole('heading', {
        name: 'Información al médico de los perfiles de cargo',
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/Se cargaron automáticamente/)).toBeVisible();
  await expect(page.locator('.profile-info-table tbody tr')).toHaveCount(16);
  await expect(
    page.getByRole('columnheader', { name: 'Perfil de cargo' }),
  ).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Riesgos' })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'EPP' })).toBeVisible();
  await expect(
    page.getByRole('columnheader', { name: 'Envío al médico' }),
  ).toBeVisible();
  await expect(
    page.getByRole('columnheader', { name: 'Acciones' }).first(),
  ).toBeVisible();
  await expect(page.locator('.profile-chip').first()).toBeVisible();

  const firstRow = page.locator('.profile-info-table tbody tr').first();
  await firstRow.getByRole('button', { name: 'Ver' }).click();
  await expect(
    page.getByRole('heading', { name: 'Perfil de cargo' }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Guardar perfil' })).toHaveCount(
    0,
  );
  await expect(page.getByLabel('Cargo *')).toBeDisabled();
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await expect(page.locator('.full-screen-view')).toHaveCount(0);

  await firstRow.getByRole('button', { name: 'Editar' }).click();
  await expect(
    page.getByRole('heading', { name: 'Editar perfil de cargo' }),
  ).toBeVisible();
  await expect(page.getByLabel('Cargo *')).toBeVisible();
  await expect(page.getByLabel('Riesgos del cargo')).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.locator('.full-screen-view')).toHaveCount(0);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});
