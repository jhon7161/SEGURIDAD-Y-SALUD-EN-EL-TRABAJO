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
});
