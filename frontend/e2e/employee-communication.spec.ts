import { e2eEmployeeEmail, e2eEmployeePassword } from './config';
import { expect, test } from './fixtures';

test('el colaborador ve canales y puede reportar por el canal interno', async ({
  browser,
}) => {
  const subject = `Extintor sin señalización ${Date.now()}`;
  const context = await browser.newContext({
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:5173',
  });
  const page = await context.newPage();
  await page.goto('/login');
  await page
    .getByLabel('Correo electrónico')
    .fill(e2eEmployeeEmail);
  await page.getByLabel('Contraseña').fill(e2eEmployeePassword);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/app\/mi-perfil/, { timeout: 20_000 });
  await expect(
    page.getByRole('heading', {
      name: 'Canales de comunicación y auto reporte',
    }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Correo SST')).toBeVisible();
  await expect(page.getByText('WhatsApp SST')).toBeVisible();
  await expect(page.getByText('Canal SST · Reporta y protege').first()).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Enviar un reporte interno' }),
  ).toBeVisible();
  await page
    .getByPlaceholder('Ej. Cable suelto en el pasillo')
    .fill(subject);
  await page
    .getByPlaceholder(
      'Describe la condición o acto inseguro y el lugar.',
    )
    .fill('El extintor del pasillo de Urgencias no tiene señalización visible.');
  await page.getByRole('button', { name: 'Enviar reporte' }).click();
  await expect(page.getByText(/Reporte enviado/)).toBeVisible();
  await expect(page.getByText(subject).first()).toBeVisible();
  await context.close();
});
