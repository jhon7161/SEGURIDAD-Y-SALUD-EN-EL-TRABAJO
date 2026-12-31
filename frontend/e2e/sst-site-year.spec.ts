import { expect, test } from './fixtures';

test('la sede conserva la vigencia del mapa en la API, las acciones y los casos', async ({ page }) => {
  const year = '2027';
  await page.goto(`/app/sst?seccion=mapa&year=${year}`);
  const response = page.waitForResponse((res) => {
    const url = new URL(res.url());
    return url.pathname === '/v1/tenant/sst/management-records'
      && url.searchParams.has('site_id')
      && url.searchParams.get('year') === year
      && res.request().method() === 'GET';
  });
  await page.locator('.sst-site-card').filter({ hasText: 'Sede Administrativa' }).click();
  expect((await response).status()).toBe(200);
  const panel = page.locator('.site-dashboard');
  await expect(panel.getByText(`Acciones abiertas · ${year}`)).toBeVisible();
  await expect(panel.getByText(`Casos abiertos · ${year}`)).toBeVisible();
  await expect(panel.getByRole('link', { name: 'Ver casos' })).toHaveAttribute(
    'href', /[?&]year=2027(?:&|$)/,
  );
  await expect(panel.locator('.alert--error')).toHaveCount(0);
});
