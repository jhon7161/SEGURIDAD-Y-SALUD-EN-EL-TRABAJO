import { currentYear } from '../src/lib/year';
import { e2eHealthEmployeeId } from './config';
import { expect, test } from './fixtures';

const EMPLOYEE_ID = e2eHealthEmployeeId;
const EMPLOYEE_NAME = 'Natalia Vargas';

test.describe('Consolidación arquitectónica SST', () => {
  test('permite ajustar criterios de cobertura por estándar y restaurar la regla global', { tag: '@ecosistema-demo' }, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const url = '/app/sst?seccion=mapa&year=2027&vista=cobertura';
    const row = page.locator('tr[data-standard-code="1.1.1"]');
    await page.goto(url);
    await expect(page.getByRole('heading', { name: /Matriz de cobertura/ }))
      .toBeVisible({ timeout: 30_000 });
    await expect(row).toBeVisible({ timeout: 30_000 });
    await expect(row).toContainText('Criterios:');
    const badge = row.locator('td[data-label="Cobertura"] .badge');
    const initialCoverage = await badge.innerText();
    const initialCriteria = await row.locator('td[data-label="Cobertura"] .table-secondary').innerText();
    expect(initialCriteria).not.toContain('Actividad de capacitación');
    const initialHasTrainingGap = await row
      .getByText('Sin tema en el plan de capacitación')
      .count();
    expect(initialHasTrainingGap).toBe(0);

    try {
      await row.getByRole('button', { name: 'Ajustar criterios' }).click();
      const editor = page.locator('.sst-coverage-rule-editor');
      await expect(editor).toBeVisible();
      await expect(editor).toContainText('1.1.1');
      const training = editor.getByLabel('Actividad de capacitación', {
        exact: true,
      });
      await expect(training).not.toBeChecked();
      await training.check();
      await editor.getByRole('button', { name: 'Guardar criterios' }).click();
      await expect(
        editor.getByText(/Criterios de 1\.1\.1 actualizados/),
      ).toBeVisible({ timeout: 30_000 });
      await expect(row).toContainText('Sin tema en el plan de capacitación', {
        timeout: 30_000,
      });
      // El porcentaje inicial también depende de la evidencia verificada.
      const met = (initialCriteria.match(/✓/g) ?? []).length;
      const total = (initialCriteria.match(/[✓○]/g) ?? []).length;
      expect(total).toBeGreaterThan(0);
      const pct = Math.round(100 * met / (total + 1));
      await expect(badge).toHaveText(
        `${pct >= 50 ? 'Cobertura parcial' : 'Brecha de cobertura'} · ${pct}%`,
      );
      await editor
        .getByRole('button', { name: 'Volver a la regla global' })
        .click();
      await expect(row).not.toContainText(
        'Sin tema en el plan de capacitación',
        { timeout: 30_000 },
      );
      await expect(badge).toHaveText(initialCoverage);
      await expect(row.locator('td[data-label="Cobertura"] .table-secondary')).toHaveText(initialCriteria);
    } finally {
      try {
        const restore = page
          .locator('.sst-coverage-rule-editor')
          .getByRole('button', { name: 'Volver a la regla global' });
        if (await restore.count()) await restore.click();
      } catch {
        // La limpieza no debe ocultar el resultado original.
      }
    }
  });

  test('distingue vigencia, historial, estado actual y próximos vencimientos en salud ocupacional', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.goto(`/app/colaboradores?colaborador=${EMPLOYEE_ID}`);
    await expect(page.getByText(EMPLOYEE_NAME).first()).toBeVisible({
      timeout: 30_000,
    });
    await page.locator('.worker-health__summary').click();
    await expect(page.locator('.worker-health__body')).toBeVisible({
      timeout: 30_000,
    });
    const panel = page.locator('.worker-health__body');
    const views = panel.getByRole('navigation', {
      name: 'Vistas de salud ocupacional',
    });
    await expect(views).toBeVisible();
    await expect(
      views.getByRole('button', { name: 'Vigencia' }),
    ).toHaveAttribute('aria-pressed', 'true');
    const year = views.getByLabel('Vigencia');
    await expect(year).toHaveValue(String(currentYear));
    await year.selectOption(String(currentYear - 1));
    await expect(year).toHaveValue(String(currentYear - 1));
    await year.selectOption(String(currentYear));
    await expect(year).toHaveValue(String(currentYear));
    await expect(
      panel.getByRole('heading', { name: 'Exámenes médicos ocupacionales' }),
    ).toBeVisible();
    await expect(
      panel.getByRole('heading', { name: 'Programas SVE y seguimiento' }),
    ).toBeVisible();

    await views.getByRole('button', { name: 'Historial' }).click();
    await expect(panel.getByText(/Página 1/)).toBeVisible({
      timeout: 30_000,
    });
    await expect(
      panel.getByRole('button', { name: 'Siguiente' }),
    ).toBeVisible();

    await views.getByRole('button', { name: 'Estado actual' }).click();
    await expect(
      panel.getByText('Restricciones y recomendaciones vigentes'),
    ).toBeVisible({ timeout: 30_000 });
    await expect(
      panel.getByRole('heading', { name: 'Exámenes médicos ocupacionales' }),
    ).toHaveCount(0);

    await views.getByRole('button', { name: 'Próximos vencimientos' }).click();
    await expect(
      panel.getByRole('heading', { name: 'Exámenes médicos ocupacionales' }),
    ).toBeVisible({ timeout: 30_000 });
    await expect(
      panel.getByRole('heading', { name: 'Programas SVE y seguimiento' }),
    ).toBeVisible();

    await views.getByRole('button', { name: 'Vigencia' }).click();
    await expect(
      panel.getByRole('heading', { name: 'Exposición confirmada' }),
    ).toBeVisible({ timeout: 30_000 });
  });
});
