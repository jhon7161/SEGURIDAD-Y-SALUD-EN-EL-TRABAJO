import { e2eEmployeeEmail, e2eEmployeePassword, e2eHrEmail, e2eHrPassword } from './config';
import { test, expect } from '@playwright/test';

async function login(page: import('@playwright/test').Page, email: string) {
  await page.goto('/login');
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(email === e2eHrEmail ? e2eHrPassword : e2eEmployeePassword);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/app(\/|$)/, { timeout: 20_000 });
}

test('el jefe de talento humano solo ve el estado de los exámenes', async ({
  page,
}) => {
  await login(page, e2eHrEmail);
  await page.goto('/app/sst/salud?seccion=emo');
  await expect(
    page.getByRole('heading', { name: 'Exámenes Médicos Ocupacionales' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByText('Acceso limitado al estado del examen'),
  ).toBeVisible();
  await expect(
    page.getByRole('columnheader', { name: 'Estado', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('columnheader', { name: 'Concepto', exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('columnheader', { name: 'Restricciones', exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('columnheader', { name: 'Documentos', exact: true }),
  ).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Nuevo EMO' })).toHaveCount(0);
  await expect(page.getByRole('tab')).toHaveCount(1);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el trabajador ve su propio expediente y su PDF', async ({ page }) => {
  await login(page, e2eEmployeeEmail);
  await page.goto('/app/mi-perfil');
  await expect(
    page.getByRole('heading', { name: 'Mis exámenes médicos' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole('button', { name: 'Ver informe' }).first(),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});
