import { e2eHealthEmployeeId } from './config';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures';

test.describe('Consistencia de experiencia SST', () => {
  test('los enlaces profundos de indicadores abren el grupo correspondiente', async ({
    page,
  }) => {
    await page.goto('/app/sst?seccion=mediciones&year=2026#estructura');
    await expect(page.locator('#estructura')).toBeVisible({
      timeout: 30_000,
    });
    const groups = page.getByRole('navigation', {
      name: 'Grupos de indicadores',
    });
    await expect(
      groups.getByRole('button', { name: 'Estructura' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(
      page.getByRole('button', { name: 'Exportar estructura CSV' }),
    ).toBeVisible();
  });

  test('la barra de guardado del estándar usa la altura real de las pestañas', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(
      '/app/sst?seccion=estandares&estandar=6.1.1&year=2026&tab=registro',
    );
    await expect(page.locator('.standard-matrix-panel')).toBeVisible({
      timeout: 30_000,
    });
    const geometry = await page.evaluate(() => {
      const root = document.querySelector('.sst-standards-workspace')!;
      const nav = document.querySelector('.sst-nav')!.getBoundingClientRect();
      const tabbar = document
        .querySelector('.standard-tabbar')!
        .getBoundingClientRect();
      const toolbar = document.querySelector('.standard-matrix-toolbar')!;
      const styles = getComputedStyle(root);
      return {
        navHeight: Math.round(nav.height),
        tabbarHeight: Math.round(tabbar.height),
        cssNavHeight: parseFloat(styles.getPropertyValue('--sst-nav-height')),
        cssTabbarHeight: parseFloat(
          styles.getPropertyValue('--sst-tabbar-height'),
        ),
        navTop: parseFloat(styles.getPropertyValue('--sst-nav-top')),
        toolbarTop: parseFloat(getComputedStyle(toolbar).top),
        toolbarHeight: Math.round(toolbar.getBoundingClientRect().height),
      };
    });
    expect(geometry.cssNavHeight).toBe(geometry.navHeight);
    expect(geometry.cssTabbarHeight).toBe(geometry.tabbarHeight);
    expect(
      Math.round(
        geometry.toolbarTop -
          (geometry.navTop + geometry.navHeight + geometry.tabbarHeight),
      ),
    ).toBe(0);
    expect(geometry.toolbarHeight).toBeLessThanOrEqual(70);
  });

  test('las vistas nuevas son accesibles y no desbordan en móvil', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const views = [
      {
        name: 'cobertura',
        url: '/app/sst?seccion=mapa&year=2027&vista=cobertura',
        ready: () => page.locator('.sst-coverage-matrix'),
      },
      {
        name: 'motor normativo',
        url: '/app/sst?seccion=estandares&estandar=2.7.1&tab=registro&year=2027',
        ready: () => page.locator('.legal-catalog__applicability').first(),
      },
      {
        name: 'salud ocupacional individual',
        url: `/app/colaboradores?colaborador=${e2eHealthEmployeeId}`,
        ready: () => page.locator('.worker-health__summary'),
        prepare: async () => {
          await page.locator('.worker-health__summary').click();
          await expect(page.locator('.worker-health__body')).toBeVisible({
            timeout: 30_000,
          });
        },
      },
      {
        name: 'plan anual',
        url: '/app/sst?seccion=diseno&paso=plan&year=2027',
        ready: () =>
          page.getByRole('heading', { name: /Plan de trabajo anual 2027/ }),
        prepare: async () => {
          await page
            .locator('.eco-edit-item')
            .first()
            .locator('.plan-activity-extras summary')
            .first()
            .click();
        },
      },
    ];

    for (const view of views) {
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.goto(view.url, { waitUntil: 'networkidle' });
      await expect(view.ready()).toBeVisible({ timeout: 30_000 });
      if (view.prepare) await view.prepare();
      const accessibility = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze();
      expect(
        accessibility.violations
          .filter(
            (item) => item.impact === 'serious' || item.impact === 'critical',
          )
          .map((item) => `${view.name}: ${item.id}`),
      ).toEqual([]);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(200);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        ),
        `${view.name} no debe desbordar en móvil`,
      ).toBeLessThanOrEqual(1);
    }
  });
});
