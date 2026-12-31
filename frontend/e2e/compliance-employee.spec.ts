import { test, expect } from '@playwright/test';

const EMPLOYEE_EMAIL = 'empleado@demo-integral.com';
const EMPLOYEE_PASSWORD = 'DemoVamostio2026!';

test('colaborador: mis pendientes, acceso restringido al comité y canal confidencial', async ({
  page,
}) => {
  await page.goto('/login', { waitUntil: 'domcontentloaded' });
  await page.getByLabel(/Correo/).fill(EMPLOYEE_EMAIL);
  await page.getByLabel(/Contrase/).fill(process.env.E2E_EMPLOYEE_PASSWORD || EMPLOYEE_PASSWORD);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/app(\/|$)/, { timeout: 30_000 });

  // Mi perfil muestra "Mis pendientes" (sin requerir permisos de cumplimiento).
  await page.goto('/app/mi-perfil', { waitUntil: 'domcontentloaded' });
  await expect(
    page.getByRole('heading', { name: 'Obligaciones asignadas a tu usuario' }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(
    page.getByRole('link', { name: 'Canal confidencial de convivencia' }),
  ).toHaveAttribute(
    'href',
    '/app/comites?seccion=convivencia&vista=gestion&canal=1',
  );

  // El rol empleado no puede abrir el tablero de cumplimiento.
  await page.goto('/app/cumplimiento', { waitUntil: 'domcontentloaded' });
  await expect(
    page.getByRole('heading', { level: 1, name: 'Cumplimiento anual 2027' }),
  ).toHaveCount(0);

  // Tampoco puede abrir el módulo PESV ni lo ve en la navegación.
  await page.goto('/app/pesv', { waitUntil: 'domcontentloaded' });
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: /Plan Estratégico de Seguridad Vial/,
    }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('link', { name: 'PESV · Seguridad vial' }),
  ).toHaveCount(0);

  // Convivencia: el canal de acoso sexual sí está disponible; reuniones,
  // actas y casos confidenciales quedan reservados.
  await page.goto('/app/comites?seccion=convivencia&year=2026', {
    waitUntil: 'domcontentloaded',
  });
  await expect(
    page.getByRole('heading', { level: 1, name: 'Comité de Convivencia Laboral' }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(
    page.getByRole('heading', { name: 'Canal confidencial de acoso sexual' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Información del comité reservada' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Reuniones ordinarias y extraordinarias' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('heading', {
      name: 'Casos del Comité de Convivencia Laboral',
    }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('heading', { name: 'Reportes de acoso sexual recibidos' }),
  ).toHaveCount(0);

  // El canal sí abre el formulario reservado para cualquier colaborador.
  await page
    .getByRole('button', { name: 'Radicar reporte confidencial' })
    .first()
    .click();
  await expect(
    page.getByRole('heading', {
      level: 2,
      name: 'Radicar reporte confidencial de acoso sexual',
    }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar' }).click();
});
