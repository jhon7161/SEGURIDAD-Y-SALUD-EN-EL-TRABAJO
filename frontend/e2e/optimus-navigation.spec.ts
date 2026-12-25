import { expect, test } from './fixtures';

// Checks only the interface. No records are created or edited.
for (const width of [390, 1440]) {
  test(`navegación SST y filtros a ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/app');
    const quick = page.getByRole('navigation', { name: 'Trabajo en SST' });
    await quick.getByRole('link', { name: 'Matriz de peligros' }).click();
    const nav = page.getByRole('navigation', {
      name: 'Secciones de gestión de riesgos',
    });
    await expect(nav.locator('[aria-current="page"]')).toHaveText('GTC 45');
    await page.getByRole('button', { name: 'Más filtros' }).click();
    await expect(
      page.getByRole('combobox', { name: 'Nivel de riesgo' }),
    ).toBeVisible();
    await nav.getByRole('button', { name: 'Matrices flexibles' }).click();
    await expect(
      page.getByRole('heading', { name: 'Matrices flexibles' }),
    ).toBeVisible();
    await expect(
      page.getByRole('navigation', { name: 'Ubicación actual' }),
    ).toContainText('Matrices flexibles');
    await expect(page).toHaveTitle(/Matrices flexibles/);
    await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width + 1);
  });
}
