import { eppTab } from './epp-url';
import { e2eEmail, e2ePassword, e2eEmployeeEmail, e2eEmployeePassword } from './config';
import { expect, test } from './fixtures';

test('el terminal de EPP usa una sola ruta y un flujo compacto', async ({
  page,
}) => {
  await page.goto('/app/sst/operacion/epp?tab=deliver&mode=remote&year=2026', {
    waitUntil: 'networkidle',
  });
  await expect(page).toHaveURL(eppTab('deliver', 2026), {
    timeout: 15_000,
  });
  await expect(
    page.getByRole('heading', { name: 'Entrega de EPP', exact: true }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(
    page.getByRole('heading', { name: '¿A quién le entregas el EPP?' }),
  ).toBeVisible();
  await expect(page.getByText('Paso 1 de 3')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Entrega para aceptación' }),
  ).toHaveCount(0);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('la entrega guía por pasos y exige motivo y EPP', async ({ page }) => {
  await page.goto('/app/sst/operacion/epp?tab=deliver', {
    waitUntil: 'networkidle',
  });
  await expect(
    page.getByRole('heading', { name: 'Entrega de EPP', exact: true }),
  ).toBeVisible({ timeout: 30_000 });

  await page.getByPlaceholder('Nombre o documento').fill('10101003');
  const workerCard = page.locator('.delivery-worker-card').first();
  await expect(workerCard).toBeVisible({ timeout: 30_000 });
  await workerCard.click();

  await expect(page.locator('.delivery-worker-strip')).toBeVisible({
    timeout: 30_000,
  });
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(
    page.getByRole('heading', { name: 'EPP, motivo y capacitación' }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(
    page.getByText('Selecciona el motivo de la entrega.'),
  ).toBeVisible();

  await page.getByLabel('Motivo de la entrega *').selectOption('dotacion');
  const available = page.locator(
    '.delivery-epp-card input[type="checkbox"]:not([disabled])',
  );
  await expect(available.first()).toBeVisible();
  await available.first().click();
  await expect(page.getByLabel('Cantidad a entregar')).toBeVisible();
  await expect(page.getByLabel('Cantidad a entregar')).toHaveValue(/^\d+$/);

  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(
    page.getByRole('heading', { name: 'Confirma la entrega' }),
  ).toBeVisible();
  await expect(page.getByText('Dotación periódica').first()).toBeVisible();

  await page
    .getByRole('radio', { name: /Aceptará desde su perfil/ })
    .check();
  await expect(page.getByLabel('Contraseña del trabajador')).toHaveCount(0);
  await page
    .getByRole('radio', { name: /Firmar ahora en este teléfono/ })
    .check();
  await expect(page.getByLabel('Contraseña del trabajador')).toBeVisible();

  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el componente 06 abre directo el terminal de entrega de EPP', async ({ page }) => {
  await page.goto('/app/sst?seccion=mapa&year=2026&componente=06', {
    waitUntil: 'domcontentloaded',
  });
  await expect(
    page.getByRole('heading', { name: /Componente 06 ·/ }),
  ).toBeVisible({ timeout: 30_000 });
  await page
    .locator('.sst-phva-table tbody tr')
    .filter({ hasText: '4.2.6' })
    .getByRole('link', { name: 'Abrir estándar' })
    .click();
  await expect(page).toHaveURL(/estandar=4\.2\.6/);
  const eppLink = page.getByRole('link', { name: 'Entregar EPP' });
  await expect(eppLink).toBeVisible({ timeout: 30_000 });
  await expect(eppLink).toHaveAttribute(
    'href',
    '/app/sst/operacion/epp?tab=deliver',
  );
  await eppLink.click();
  await expect(page).toHaveURL(eppTab('deliver'), {
    timeout: 20_000,
  });
  await expect(
    page.getByRole('heading', { name: 'Entrega de EPP', exact: true }),
  ).toBeVisible({ timeout: 30_000 });

  await page.goto('/app/sst/operacion/epp?tab=deliveries', {
    waitUntil: 'networkidle',
  });
  await expect(
    page.getByRole('link', { name: 'Entregar EPP' }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Entrega para aceptación' }),
  ).toHaveCount(0);
});

test('si el terminal se abre sin sesión, el login vuelve al terminal', async ({
  browser,
}) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('/app/sst/operacion/epp?tab=deliver', {
    waitUntil: 'networkidle',
  });
  await expect(page).toHaveURL(/\/login$/, { timeout: 20_000 });
  await page.getByLabel('Correo electrónico').fill(e2eEmail);
  await page.getByLabel('Contraseña').fill(e2ePassword);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(eppTab('deliver'), {
    timeout: 30_000,
  });
  await expect(
    page.getByRole('heading', { name: 'Entrega de EPP', exact: true }),
  ).toBeVisible({ timeout: 30_000 });
  await context.close();
});

test('el terminal se puede instalar como app y abre directo', async ({
  page,
  request,
}) => {
  const response = await request.get('/manifest.webmanifest');
  expect(response.ok()).toBeTruthy();
  const manifest = (await response.json()) as {
    start_url: string;
    display: string;
    icons: Array<{ sizes: string }>;
  };
  expect(manifest.start_url).toBe('/app/sst/operacion/epp?tab=deliver');
  expect(manifest.display).toBe('standalone');
  const sizes = manifest.icons.map((icon) => icon.sizes);
  expect(sizes).toContain('192x192');
  expect(sizes).toContain('512x512');

  await page.goto('/app/sst/operacion/epp?tab=deliver', {
    waitUntil: 'networkidle',
  });
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
    'href',
    '/manifest.webmanifest',
  );
  const hasServiceWorker = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return false;
    return Boolean(await navigator.serviceWorker.getRegistration());
  });
  expect(hasServiceWorker).toBe(true);
});

test('EPP permite consultar devoluciones y paz y salvo SST', async ({ page }) => {
  await page.goto('/app/sst/operacion/epp?tab=returns', {
    waitUntil: 'networkidle',
  });
  await expect(
    page.getByRole('heading', {
      name: 'Devoluciones y paz y salvo SST',
    }),
  ).toBeVisible({ timeout: 30_000 });
  await page.getByLabel('Buscar trabajador').fill('10101002');
  const worker = page.locator('.delivery-worker-card').first();
  await expect(worker).toBeVisible({ timeout: 30_000 });
  await worker.click();
  await expect(
    page.getByRole('heading', { name: 'EPP uniforme o dotación pendiente' }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(
    page.getByRole('heading', { name: 'Paz y salvo SST', exact: true }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el trabajador ve sus entregas de EPP en el perfil', async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.locator('input[type="email"]').fill(e2eEmployeeEmail);
  await page.locator('input[type="password"]').fill(e2eEmployeePassword);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.waitForURL(/\/app(\/|$)/, { timeout: 30_000 });

  await page.goto('/app/mi-perfil', { waitUntil: 'networkidle' });
  await expect(
    page.getByRole('heading', { name: 'Mis entregas de EPP' }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(
    page.getByText('No tienes entregas de EPP pendientes de aceptación.'),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
  await context.close();
});
