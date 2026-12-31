import { test, expect } from './fixtures';

test('1.1.1 muestra el historial y el paquete sin JSON crudo', { tag: '@operacion-demo' }, async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=1.1.1&tab=historial');
  await expect(
    page.getByRole('heading', { name: 'Responsable del SG-SST' }).first(),
  ).toBeVisible({ timeout: 20_000 });
  const details = page
    .locator('summary', { hasText: 'Ver datos guardados' })
    .first();
  await expect(details).toBeVisible();
  await details.click();
  await expect(
    page.getByText('Usuario: Administrador Demo Integral').first(),
  ).toBeVisible();
  const historyPayload = page
    .locator('.standard-history__details .standard-payload')
    .first();
  await expect(historyPayload).toContainText('Documento');
  await expect(historyPayload).toContainText('Número de licencia SST');
  await expect(historyPayload).toContainText('Vigencia del curso de 50 horas');
  await expect(historyPayload).not.toContainText('"full_name"');
  await expect(historyPayload).not.toContainText('employee_id');
  await expect(
    page.getByRole('button', { name: 'Abrir acta de designación' }),
  ).toBeVisible();

  await page.goto('/app/sst?seccion=estandares&estandar=1.1.1&tab=paquete');
  await page.getByRole('button', { name: 'Ver paquete de evidencia' }).click();
  await expect(
    page.getByRole('heading', { name: 'Datos del registro' }),
  ).toBeVisible({ timeout: 20_000 });
  const packagePayload = page
    .locator('.standard-package__record .standard-payload')
    .first();
  await expect(packagePayload).toContainText('Número de licencia SST');
  await expect(packagePayload).toContainText('Fecha de designación');
  await expect(packagePayload).not.toContainText('"full_name"');
  await expect(
    page.getByRole('button', { name: 'Abrir licencia sst' }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el módulo de riesgos tiene regreso al Ciclo SG-SST', async ({ page }) => {
  await page.goto('/app/sst/riesgos');
  await page.getByRole('navigation', { name: 'Componentes', exact: true })
    .getByRole('link', { name: 'Inicio', exact: true }).click();
  const back = page.getByRole('navigation', { name: 'Opciones de Inicio' })
    .getByRole('link', { name: 'Ciclo anual' });
  await expect(back).toBeVisible({ timeout: 20_000 });
  await expect(back).toHaveAttribute('href', '/app/sst?seccion=ciclo');
});

test('el historial de designaciones muestra licencia, curso y archivos', { tag: '@operacion-demo' }, async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=1.1.1&tab=registro');
  await expect(
    page.getByRole('heading', { name: 'Responsable del SG-SST' }).first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole('columnheader', { name: 'Licencia y curso' }),
  ).toBeVisible();
  const history = page.getByRole('region', {
    name: 'Historial de responsables del SG-SST',
  });
  const documents = history
    .getByRole('button', { name: /Ver documentos/ })
    .first();
  await expect(documents).toBeVisible();
  await documents.click();
  await expect(
    page.getByRole('heading', { name: /Documentos ·/ }),
  ).toBeVisible();
  const documentList = page.locator('.responsible-documents');
  await expect(
    documentList.getByRole('button', { name: 'Abrir PDF' }),
  ).toHaveCount(3);
  await expect(
    documentList.getByText('Acto de designación', { exact: true }),
  ).toBeVisible();
  await expect(
    documentList.getByText('Licencia SST', { exact: true }),
  ).toBeVisible();
  await expect(
    documentList.getByText('Curso de 50 horas', { exact: true }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});
