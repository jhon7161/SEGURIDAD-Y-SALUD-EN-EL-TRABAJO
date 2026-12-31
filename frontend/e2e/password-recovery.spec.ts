import { expect, test } from '@playwright/test';

const USER = {
  id: '11111111-1111-4111-8111-111111111111',
  aud: 'authenticated',
  role: 'authenticated',
  email: 'persona@ejemplo.com',
  app_metadata: {},
  user_metadata: {},
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
};

test('solicita recuperación con redirección a /restablecer-contrasena', async ({
  page,
  baseURL,
}) => {
  test.skip(!baseURL, 'Requiere baseURL de la aplicación');
  let capturedUrl = '';
  await page.route('**/auth/v1/recover**', async (route) => {
    capturedUrl = route.request().url();
    expect(route.request().postDataJSON()).toMatchObject({
      email: 'persona@ejemplo.com',
    });
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: '{}',
    });
  });

  await page.goto('/login');
  await page.getByRole('button', { name: '¿Olvidaste tu contraseña?' }).click();
  await page
    .getByLabel('Correo electrónico')
    .fill('persona@ejemplo.com');
  await page
    .getByRole('button', { name: 'Enviar enlace de recuperación' })
    .click();

  await expect(page.getByText('Revisa tu correo')).toBeVisible();
  await expect(
    page.getByText(/Si el correo está registrado, recibirás un enlace/),
  ).toBeVisible();
  const requestUrl = new URL(capturedUrl);
  expect(requestUrl.pathname).toBe('/auth/v1/recover');
  expect(requestUrl.searchParams.get('redirect_to')).toBe(
    `${baseURL}/restablecer-contrasena`,
  );
});

test('muestra aviso cuando el enlace de recuperación no tiene sesión válida', async ({
  page,
}) => {
  await page.goto('/restablecer-contrasena');
  await expect(
    page.getByRole('heading', { name: 'Restablece tu contraseña' }),
  ).toBeVisible();
  await expect(page.getByText('Enlace no disponible')).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Solicitar un nuevo enlace' }),
  ).toHaveAttribute('href', '/login?recuperar=1');
});

test('actualiza la contraseña con el token de recuperación', async ({
  page,
}) => {
  let updatedPassword: unknown;
  await page.route('**/v1/auth/context**', (route) =>
    route.fulfill({
      status: 401,
      contentType: 'application/json',
      body: JSON.stringify({ error: { code: 'unauthorized', message: 'Sesión de recuperación' } }),
    }),
  );
  await page.route('**/auth/v1/logout**', (route) =>
    route.fulfill({ status: 204, body: '' }),
  );
  await page.route('**/auth/v1/user**', async (route) => {
    if (route.request().method() === 'PUT') {
      updatedPassword = route.request().postDataJSON()?.password;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(USER),
    });
  });

  await page.goto(
    '/restablecer-contrasena#access_token=token-recuperacion&refresh_token=refresh-recuperacion&expires_in=3600&token_type=bearer&type=recovery',
  );
  await expect(
    page.getByRole('heading', { name: 'Restablece tu contraseña' }),
  ).toBeVisible({ timeout: 20_000 });
  await page.getByLabel('Nueva contraseña').fill('NuevaClave2026!');
  await page.getByLabel('Confirmar contraseña').fill('NuevaClave2026!');
  await page.getByRole('button', { name: 'Guardar contraseña' }).click();

  await expect(page.getByText('Contraseña actualizada')).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Ir a iniciar sesión' }),
  ).toHaveAttribute('href', '/login');
  expect(updatedPassword).toBe('NuevaClave2026!');
});
