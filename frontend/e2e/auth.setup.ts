import { test as setup, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { e2eCompanyName, e2eEmail, e2ePassword } from './config';

const authDir = path.dirname(
  fileURLToPath(new URL('.auth/supabase-session.json', import.meta.url)),
);
const stateFile = path.join(authDir, 'state.json');
const sessionFile = path.join(authDir, 'supabase-session.json');

setup('autentica al administrador de la demo', async ({ page }) => {
  await page.goto('/login');
  await expect(page.locator('.prime-claim')).toBeVisible();
  await page.getByLabel('Correo electrónico').fill(e2eEmail);
  await page.getByLabel('Contraseña').fill(e2ePassword);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/app(\/|$)/);
  await expect(page.locator('.workspace-company strong')).toHaveText(
    e2eCompanyName,
  );

  // El cliente de Supabase guarda la sesión en sessionStorage (una pestaña,
  // una cuenta), que storageState no serializa. Se guarda aparte para que el
  // fixture la restaure antes de que arranque la aplicación.
  const session = await page.evaluate(() => {
    const key = Object.keys(window.sessionStorage).find((item) =>
      /^sb-.+-auth-token$/.test(item),
    );
    return key
      ? { key, value: window.sessionStorage.getItem(key) ?? '' }
      : null;
  });
  expect(session?.value).toBeTruthy();

  fs.mkdirSync(authDir, { recursive: true });
  fs.writeFileSync(sessionFile, JSON.stringify(session));
  await page.context().storageState({ path: stateFile });
});
