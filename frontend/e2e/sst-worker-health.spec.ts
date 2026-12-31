import { e2eHealthEmployeeId } from './config';
import { expect, test } from './fixtures';

const EMPLOYEE_ID = e2eHealthEmployeeId;
const EMPLOYEE_NAME = 'Natalia Vargas';

test('la ficha individual integra EMO, SVE y exposición y filtra el SVE', async ({
  page,
}) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`/app/colaboradores?colaborador=${EMPLOYEE_ID}`);
  await expect(page.getByText(EMPLOYEE_NAME).first()).toBeVisible({
    timeout: 30_000,
  });
  const summary = page.getByText(
    'SST · Salud ocupacional individual · EMO · SVE · exposición',
  );
  await expect(summary).toBeVisible({ timeout: 30_000 });
  await summary.click();
  await expect(
    page.getByRole('region', { name: 'Resumen ocupacional individual' }),
  ).toBeVisible({ timeout: 30_000 });
  const panel = page.locator('.worker-health__body');
  await expect(panel).toContainText(EMPLOYEE_NAME);
  await expect(panel).toContainText('Último EMO');
  await expect(panel).toContainText('Programas SVE activos');
  await expect(panel).toContainText('Exámenes médicos ocupacionales');
  await expect(panel).toContainText('Programas SVE y seguimiento');
  await expect(
    panel.getByRole('link', { name: 'Abrir SVE del colaborador' }),
  ).toHaveAttribute('href', new RegExp(`empleado=${EMPLOYEE_ID}`));

  const sveLink = panel.getByRole('link', { name: 'Ver en SVE' }).first();
  await expect(sveLink).toBeVisible();
  await sveLink.click();
  await expect(
    page.getByRole('heading', {
      name: 'Vigilancia epidemiológica',
      exact: true,
    }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page).toHaveURL(new RegExp(`empleado=${EMPLOYEE_ID}`));
  await expect(
    page.getByText(/Mostrando el seguimiento individual de/),
  ).toBeVisible();
  await expect(
    page.getByText(/Seguimiento seleccionado desde EMO/),
  ).toBeVisible();
  await expect(
    page.locator('table tbody tr').first().getByText(EMPLOYEE_NAME),
  ).toBeVisible();

  await page
    .getByRole('button', { name: 'Ver todo el programa' })
    .click();
  await expect(
    page.getByText(/Mostrando el seguimiento individual de/),
  ).toHaveCount(0);
  await expect(page).not.toHaveURL(/empleado=/);
  expect(errors).toEqual([]);
});
