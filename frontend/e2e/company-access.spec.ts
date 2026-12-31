import { expect, test } from '@playwright/test';
import { e2eCompanyName, e2eEmail, e2ePassword, e2eTenantSlug } from './config';

test.use({ storageState: { cookies: [], origins: [] } });

test('el portal mantiene el acceso de la empresa y verifica la membresía', { tag: '@auditoria-sst' }, async ({ page }) => {
  const portal = `/empresa/${e2eTenantSlug}`;
  await page.goto(portal);
  const link = page.getByRole('link', { name: 'Iniciar sesión' });
  await expect(link).toHaveAttribute('href', `${portal}/login`);
  await link.click();
  await expect(page.getByText(`Acceso a ${e2eCompanyName}`, { exact: true })).toBeVisible();
  await page.getByLabel('Correo electrónico').fill(e2eEmail);
  await page.getByLabel('Contraseña').fill(e2ePassword);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.locator('.header-surface')).toHaveText(e2eCompanyName);

  // Simular solo la marca pública del otro portal. La sesión sigue siendo de la demo.
  await page.route('**/v1/public/tenants/otra-empresa/login', route =>
    route.fulfill({ json: { slug: 'otra-empresa', display_name: 'Otra empresa' } }),
  );
  await page.goto('/empresa/otra-empresa/login');
  await expect(page.getByText(/No se pudo confirmar que tu sesión/)).toBeVisible();
  await expect(page).toHaveURL(/\/empresa\/otra-empresa\/login$/);
  await page.goto(`${portal}/login`);
  await expect(page.locator('.header-surface')).toHaveText(e2eCompanyName);
});

test('un acceso no disponible no solicita credenciales', { tag: '@auditoria-sst' }, async ({ page }) => {
  await page.goto('/empresa/empresa-inexistente-ci/login');
  await expect(page.getByRole('heading', { name: 'Acceso de empresa no disponible' })).toBeVisible();
  await expect(page.getByLabel('Contraseña')).toHaveCount(0);
  await page.getByRole('link', { name: 'Ir al acceso general' }).click();
  await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible();
});
