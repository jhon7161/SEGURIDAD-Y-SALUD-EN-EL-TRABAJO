import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures';

test('el responsable del SG-SST se hereda sin pedirlo en los estándares', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=2.9.1&tab=registro');
  const meta = page.locator('#standard-meta-section');
  await expect(meta).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByText(
      'Asignado por defecto desde el responsable vigente del SG-SST (1.1.1).',
      { exact: false },
    ),
  ).toHaveCount(0);
  await expect(meta).not.toContainText('Responsable del estándar');
  await expect(meta.getByRole('button', { name: 'Cambiar' })).toHaveCount(0);
  await expect(meta.getByLabel('Fecha compromiso')).toBeVisible();
  await expect(
    meta.getByLabel('Resumen para el paquete Ministerio'),
  ).toBeVisible();
  await expect(page.locator('.standard-dirty-bar')).toHaveCount(0);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});


test('la Ruta por fases redirige al Ciclo anual y el componente 05 se explora en el mapa', async ({
  page,
}) => {
  await page.goto('/app/sst/ruta?vista=preparacion');
  await expect(page).toHaveURL(/\/app\/sst\?seccion=ciclo/);
  await expect(
    page.getByRole('heading', { name: /Ciclo SG-SST \d{4}/, level: 1 }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('#ruta-sst')).toHaveCount(0);
  await expect(
    page.getByRole('heading', { name: 'Ruta SST', exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('heading', { name: 'Ruta de planeación anual' }),
  ).toHaveCount(0);
  await expect(
    page.locator('.sst-route-tabs, .sst-route-stage-view'),
  ).toHaveCount(0);
  await expect(page.locator('.sst-dashboard-component')).toHaveCount(0);
  await expect(page.getByText('No se pudo cargar el ciclo SG-SST')).toHaveCount(0);

  const accessibility = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze();
  expect(
    accessibility.violations.filter(
      (item) => item.impact === 'serious' || item.impact === 'critical',
    ),
  ).toEqual([]);

  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBeTruthy();
  }
  await page.setViewportSize({ width: 1440, height: 1000 });

  await page.goto('/app/sst?seccion=mapa&year=2026&componente=05');
  await expect(
    page.getByRole('heading', {
      name: /Componente 05 · Gestión de la salud y vigilancia epidemiológica/,
    }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.sst-nav')).toBeVisible();
  await expect(page.locator('.sst-phva-table tbody tr')).toHaveCount(12);
  await expect(
    page.locator('.sst-nav__component[aria-pressed="true"]'),
  ).toHaveAttribute('title', /Componente 05/);
  await expect(page.locator('.alert--error')).toHaveCount(0);

  await page.goto('/app/sst?seccion=mapa&year=2026');
  await expect(page.locator('.sst-nav')).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole('link', { name: 'Abrir Dashboard SG-SST' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Documentos del SG-SST' }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});
