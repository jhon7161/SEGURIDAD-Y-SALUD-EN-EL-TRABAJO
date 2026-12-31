import { e2eEmployeeEmail, e2eEmployeePassword } from './config';
import { expect, test } from './fixtures';

test('1.2.3 llena la lista desde el responsable SST, los comités y las responsabilidades', { tag: '@operacion-demo' }, async ({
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

  const matrix = page.locator('section.standard-courses');
  await expect(matrix.getByText('Diego Quintero').first()).toBeVisible();
  await expect(matrix.getByText('Paola Martínez').first()).toBeVisible();
  await expect(matrix.getByText(/COPASST/).first()).toBeVisible();
  await expect(matrix.getByText(/Comité de Convivencia/).first()).toBeVisible();
  // Una sola matriz: diseño de revisión con la aprobación SST integrada.
  await expect(page.locator('.standard-workspace-body table')).toHaveCount(1);
  for (const header of [
    'Persona',
    'Origen',
    'Curso',
    'Certificado',
    'Aprobación SST',
    'Revisión SST',
  ]) {
    await expect(
      matrix.getByRole('columnheader', { name: header, exact: true }),
    ).toBeVisible();
  }
  await expect(page.getByText('Personas requeridas').first()).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el colaborador ve en Mi capacitación el curso que le asignaron', { tag: '@operacion-demo' }, async ({
  browser,
}) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.locator('input[type="email"]').fill(e2eEmployeeEmail);
  await page.locator('input[type="password"]').fill(e2eEmployeePassword);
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
