import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures';

test('la matriz de cobertura cruza los 60 estándares con sus fuentes', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/app/sst?seccion=mapa&year=2027');
  const matrixButton = page.getByRole('link', { name: 'Matriz de cobertura' });
  await expect(matrixButton).toBeVisible({ timeout: 30_000 });
  await matrixButton.click();
  await expect(page).toHaveURL(/vista=cobertura/);
  await expect(
    page.getByRole('heading', {
      name: 'Matriz de cobertura de los 60 estándares',
    }),
  ).toBeVisible({ timeout: 30_000 });

  await expect(page.locator('[data-standard-code]')).toHaveCount(60);
  await expect(page.locator('.sst-coverage-group')).toHaveCount(10);
  await expect(page.locator('.sst-coverage-summary')).toContainText(
    '60 / 60',
  );
  await expect(page.locator('.sst-coverage-summary')).toContainText(
    'Componentes dedicados',
  );
  await expect(
    page.locator('tr[data-standard-code="2.4.1"]'),
  ).toContainText(/Plan Anual de Trabajo/i);
  const plan = page.locator('tr[data-standard-code="2.4.1"] td[data-label="Plan anual"]');
  await expect(plan.getByRole('link', { name: 'Ver plan' })).toHaveAttribute(
    'href', '/app/sst?seccion=diseno&paso=plan&year=2027',
  );
  await expect(
    page.locator('tr[data-standard-code="2.4.1"]'),
  ).toContainText('Abrir estándar');

  const search = page.getByLabel('Buscar en la matriz de cobertura');
  await search.fill('Plan Anual de Trabajo');
  await expect(page.locator('[data-standard-code="2.4.1"]')).toBeVisible();
  await expect(page.getByText('1 de 60 estándares')).toBeVisible();
  await search.fill('');

  await page.getByLabel('Filtrar por componente').selectOption('02');
  await expect(page.locator('.sst-coverage-group')).toHaveCount(1);
  await expect(page.locator('.sst-coverage-group')).toContainText(
    'Componente 02',
  );
  await page.getByLabel('Filtrar por componente').selectOption('all');
  await expect(page.locator('[data-standard-code]')).toHaveCount(60);

  const accessibility = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze();
  expect(
    accessibility.violations.filter(
      (item) => item.impact === 'serious' || item.impact === 'critical',
    ),
  ).toEqual([]);

  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
  ).toBeTruthy();
  await page.setViewportSize({ width: 1440, height: 1000 });

  await page.getByRole('button', { name: 'Volver al mapa PHVA' }).click();
  await expect(
    page.getByRole('heading', {
      name: 'Los 60 estándares por ciclo PHVA',
    }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page).not.toHaveURL(/vista=cobertura/);
  expect(errors).toEqual([]);
});

test('un cierre antiguo sin matriz no reconstruye cobertura con datos vivos', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=mapa&year=2026&vista=cobertura');
  await expect(
    page.getByText('Cierre histórico sin matriz de cobertura'),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByText(/no conserva una matriz de cobertura/),
  ).toBeVisible();
  await expect(page.locator('.sst-coverage-summary')).toHaveCount(0);
  await expect(page.locator('[data-standard-code]')).toHaveCount(0);
  await expect(
    page.getByRole('link', { name: 'Ver resumen del ciclo 2026' }),
  ).toBeVisible();
});
