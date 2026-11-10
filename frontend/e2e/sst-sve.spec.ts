import { expect, test } from './fixtures';

test('el SVE agrupa visual, cardiovascular y osteomuscular desde el profesiograma', async ({
  page,
}) => {
  await page.goto('/app/sst/salud/sve');
  await expect(
    page.getByRole('heading', { name: 'SVE · Vigilancia epidemiológica' }),
  ).toBeVisible({ timeout: 20_000 });

  await expect(page.getByRole('button', { name: /SVE Visual/ })).toBeVisible();
  await expect(
    page.getByRole('button', { name: /SVE Cardiovascular/ }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: /SVE Osteomuscular/ }),
  ).toBeVisible();
  await expect(page.getByText('Candidatos detectados')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Sincronizar candidatos del programa' }),
  ).toBeVisible();

  await page.getByRole('button', { name: /SVE Cardiovascular/ }).click();
  await expect(
    page.getByText(/Electrocardiograma/).first(),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Editar' }).first(),
  ).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Editar' }).first().click();
  const modal = page.locator('.modal-backdrop');
  await expect(modal).toBeVisible();
  await expect(modal.locator('select').first()).toBeVisible();
  await expect(modal.locator('input[type="date"]').first()).toBeVisible();
  await modal.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});
