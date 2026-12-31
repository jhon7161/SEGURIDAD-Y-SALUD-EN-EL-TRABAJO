import { expect, test } from './fixtures';

// Checks only the interface. No records are created or edited.
for (const width of [390, 1440]) {
  test(`navegación SST y filtros a ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/app');
    if (width <= 800) await page.getByRole('button', { name: 'Ver componentes' }).click();
    const components = page.getByRole('navigation', { name: 'Componentes', exact: true });
    await components.getByRole('link', { name: 'Gestión de riesgos' }).click();
    const nav = page.getByRole('navigation', {
      name: 'Secciones de gestión de riesgos',
    });
    await expect(nav.locator('[aria-current="page"]')).toHaveText('GTC 45');
    await page.getByRole('button', { name: 'Más filtros' }).click();
    await expect(
      page.getByRole('combobox', { name: 'Nivel de riesgo' }),
    ).toBeVisible();
    await page.getByRole('link', { name: 'Crear matriz flexible' }).click();
    const dialog = page.locator('.full-screen-view');
    await expect(dialog.getByRole('heading', { name: 'Nueva matriz flexible' })).toBeVisible();
    await dialog.getByRole('button', { name: 'Volver', exact: true }).first().click();
    await expect(dialog).toHaveCount(0);
    await expect(
      page.getByRole('heading', { name: 'Matrices flexibles', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('navigation', { name: 'Ubicación actual' }),
    ).toContainText('Matrices flexibles');
    await expect(page).toHaveTitle(/Matrices flexibles/);
    await expect(page).toHaveURL(/seccion=matrices/);
    await expect(page).not.toHaveURL(/source=/);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Matrices flexibles', level: 2 })).toBeVisible();
    await expect(dialog).toHaveCount(0);
    await expect(page.locator('.suite-side nav a[aria-current]')).toHaveCount(1);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width + 1);
  });
}
