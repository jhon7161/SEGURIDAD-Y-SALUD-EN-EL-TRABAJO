import { expect, test } from './fixtures';

test('EPP mantiene la misma vigencia en URL, filtros y presupuesto', async ({
  page,
}) => {
  await page.goto('/app/sst/operacion/epp?tab=deliveries&year=2027', {
    waitUntil: 'networkidle',
  });
  await expect(
    page.getByRole('heading', { name: 'EPP', exact: true }),
  ).toBeVisible({ timeout: 20_000 });
  const deliveryYear = page.getByLabel('Año de entregas');
  await expect(deliveryYear).toHaveValue('2027');
  await deliveryYear.selectOption('2026');
  await expect(page).toHaveURL(/[?&]year=2026(?:&|$)/);
  await expect(deliveryYear).toHaveValue('2026');
  await page.getByRole('button', { name: 'Limpiar filtros' }).click();
  await expect(page).toHaveURL(/[?&]year=2026(?:&|$)/);
  await expect(deliveryYear).toHaveValue('2026');
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.getByLabel('Año de entregas')).toHaveValue('2026');
  await page.getByRole('button', { name: 'Compras y presupuesto' }).click();
  await expect(page).toHaveURL(/[?&]year=2026(?:&|$)/);
  await expect(page.getByLabel('Vigencia del presupuesto EPP')).toHaveValue(
    '2026',
  );
  await expect(page.locator('.alert--error')).toHaveCount(0);
});
