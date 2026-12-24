import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures';

test('afiliaciones permite separar afiliados y desafiliados', async ({ page }) => {
  await page.goto('/app/afiliaciones');
  await expect(
    page.getByRole('heading', { name: 'Afiliaciones y desafiliaciones' }),
  ).toBeVisible({ timeout: 20_000 });
  const content = page.locator('#workspace-content');
  await expect(
    content.getByRole('link', { name: 'Ciclo SG-SST' }),
  ).toBeVisible();
  await expect(
    content.getByRole('link', { name: 'Mapa PHVA' }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);

  await expect(
    page.getByRole('heading', { name: 'ARL de la empresa' }),
  ).toBeVisible();
  const companyArlButton = page.getByRole('button', {
    name: 'Asignar ARL a empresa',
  });
  await companyArlButton.click();
  await expect(
    page.getByRole('heading', {
      name: /Asignar ARL de la empresa|Cambiar ARL de la empresa/,
    }),
  ).toBeVisible();
  await expect(
    page.getByLabel('ARL con contrato con la empresa *'),
  ).toBeVisible();
  await expect(page.getByLabel('Número de contrato *')).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar' }).click();

  const filters = page.getByRole('group', {
    name: 'Filtrar por estado de afiliación',
  });
  await expect(filters).toBeVisible();
  await expect(
    filters.getByRole('button', { name: /^Todos/ }),
  ).toBeVisible();
  await expect(
    filters.getByRole('button', { name: /^Afiliados/ }),
  ).toBeVisible();
  await expect(
    filters.getByRole('button', { name: /^Desafiliados/ }),
  ).toBeVisible();

  const affiliated = filters.getByRole('button', { name: /^Afiliados/ });
  await affiliated.click();
  await expect(affiliated).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.affiliation-matrix tbody tr')).not.toHaveCount(0);

  const terminated = filters.getByRole('button', { name: /^Desafiliados/ });
  await expect(terminated.locator('.affiliation-filter__count')).toHaveText(
    /^\d+$/,
  );
  const terminatedCount = Number(
    await terminated.locator('.affiliation-filter__count').innerText(),
  );
  await terminated.click();
  await expect(terminated).toHaveAttribute('aria-pressed', 'true');

  if (terminatedCount > 0) {
    await expect(page.locator('.affiliation-matrix tbody tr')).not.toHaveCount(0);
    await expect(page.getByText('Terminada').first()).toBeVisible();
  } else {
    await expect(
      page.getByText(
        'No hay colaboradores con todas sus afiliaciones terminadas para este filtro.',
      ),
    ).toBeVisible();
  }

  await filters.getByRole('button', { name: /^Todos/ }).click();
  await expect(
    filters.getByRole('button', { name: /^Todos/ }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.alert--error')).toHaveCount(0);

  const accessibility = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze();
  expect(
    accessibility.violations.filter(
      (item) => item.impact === 'serious' || item.impact === 'critical',
    ),
  ).toEqual([]);

  for (const width of [390, 768]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBeTruthy();
  }
});
