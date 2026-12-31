import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('vigilancia conserva la vigencia sin trasladar la ficha del trabajador', async ({ page }) => {
  await page.route(url => url.pathname.startsWith('/api/'), route => route.fulfill({ json: { items: [], unread_count: 0 } }));
  await page.goto('/sst-check/');
  await expect(page.getByRole('button', { name: /Notificaciones/ })).toBeVisible();
  await page.evaluate(() => {
    history.pushState({}, '', '/app/sst?seccion=estandares&estandar=1.1.5&year=2026&empleado=demo');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  const nav = page.getByRole('navigation', { name: 'Secciones de vigilancia epidemiológica' });
  await expect(nav.getByRole('link', { name: 'Alto riesgo' })).toHaveAttribute('aria-current', 'page');
  await expect(nav.getByRole('link')).toHaveCount(5);
  for (const link of await nav.getByRole('link').all()) {
    const url = new URL((await link.getAttribute('href'))!, page.url());
    expect(url.searchParams.getAll('year')).toEqual(['2026']);
    expect(url.searchParams.has('empleado')).toBe(false);
  }
  const audit = await new AxeBuilder({ page }).include('.sst-epi-nav')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(audit.violations.flatMap(v => v.nodes.map(n => [v.id, n.target, n.failureSummary]))).toEqual([]);
  await nav.getByRole('link', { name: 'Batería psicosocial' }).press('Enter');
  await expect(page).toHaveURL('/app/sst/salud?seccion=sve&program=psicosocial&year=2026');
});

test('un visitante que intenta cambiar su contraseña recibe ayuda en el inicio de sesión', async ({ page }) => {
  await page.goto('/cambiar-contrasena');
  await expect(page).toHaveURL('/login');
  await page.getByText('¿Necesitas ayuda para ingresar?').click();
  const help = page.locator('.login-help');
  await expect(help).toContainText('contraseña temporal al administrador');
  await expect(help).toContainText('Cambiar contraseña');
  await expect(page.locator('input[autocomplete="new-password"]')).toHaveCount(0);
});
