import { expect, test } from './fixtures';

const PASSWORD = 'DemoVamostio2026!';

test('1.2.3 llena la lista desde el responsable SST, los comités y las responsabilidades', async ({
  page,
}) => {
  await page.goto(
    '/app/sst?seccion=estandares&estandar=1.2.3&tab=registro',
    { waitUntil: 'networkidle' },
  );
  await expect(
    page
      .getByRole('heading', {
        name: 'Responsables del SG-SST con curso de 50 horas',
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });

  await expect(page.getByText('Lista automática de personas').first()).toBeVisible();
  await expect(
    page
      .locator('.standard-status__item--done')
      .filter({ hasText: 'Responsable definido' })
      .first(),
  ).toBeVisible();

  const review = page.locator('section', {
    has: page.getByRole('heading', { name: 'Revisión de certificados' }),
  });
  await expect(review.getByText('Diego Quintero').first()).toBeVisible();
  await expect(review.getByText('Paola Martínez').first()).toBeVisible();
  await expect(review.getByText(/COPASST/).first()).toBeVisible();
  await expect(review.getByText(/Comité de Convivencia/).first()).toBeVisible();
  await expect(
    page.locator('.flex-matrix input').first(),
  ).toBeVisible();
  await expect(page.getByText('Personas requeridas').first()).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el colaborador ve en Mi capacitación el curso que le asignaron', async ({
  browser,
}) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.locator('input[type="email"]').fill('empleado@demo-integral.com');
  await page.locator('input[type="password"]').fill(PASSWORD);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.waitForURL(/\/app(\/|$)/, { timeout: 30_000 });

  await page.goto('/app/mi-perfil?seccion=capacitacion', { waitUntil: 'networkidle' });
  await expect(
    page.getByRole('heading', { name: 'Mi capacitación' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole('heading', { name: 'Certificado de Paola Martínez' }),
  ).toBeVisible();
  await expect(page.getByText(/Asignado por:/).first()).toBeVisible();
  await expect(page.getByText('Cargar certificado').first()).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);

  await context.close();
});
