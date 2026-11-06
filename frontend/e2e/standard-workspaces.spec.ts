import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures';

const specialCases = [
  {
    code: '1.1.1',
    heading: 'Responsable vigente del SG-SST',
    panel: 'Responsable vigente',
  },
  {
    code: '1.1.3',
    heading: 'Asignación de recursos para el SG-SST',
    panel: 'Proyección de EPP',
  },
  {
    code: '1.1.5',
    heading: 'Trabajadores de alto riesgo y pensión especial',
    panel: 'Mediciones',
  },
];

test('la autoevaluación enlaza los 60 componentes dedicados', async ({
  page,
}) => {
  await page.goto('/app/sst/autoevaluacion');
  await expect(
    page.getByRole('heading', { name: 'Autoevaluación de estándares mínimos' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('link', { name: 'Abrir componente' })).toHaveCount(
    60,
  );
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('renderiza un componente de registro con campos propios', async ({
  page,
}) => {
  await page.goto('/app/sst/estandares/1.1.2');
  await expect(
    page.getByRole('heading', { name: 'Responsabilidades en el SG-SST' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole('heading', { name: 'Evidencia específica del estándar' }),
  ).toBeVisible();
  await expect(
    page.getByLabel(
      /Niveles, cargos o procesos con responsabilidad asignada/,
    ),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Paquete Ministerio' }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

for (const special of specialCases) {
  test(`renderiza el componente especial ${special.code}`, async ({ page }) => {
    await page.goto(`/app/sst/estandares/${special.code}`);
    await expect(
      page.getByRole('heading', { name: special.heading }).first(),
    ).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(special.panel).first()).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Paquete Ministerio' }),
    ).toBeVisible();
    await expect(page.locator('.alert--error')).toHaveCount(0);
  });
}

for (const code of ['1.1.2', '1.1.3', '1.1.5']) {
  test(`accesibilidad WCAG AA del componente ${code}`, async ({ page }) => {
    await page.goto(`/app/sst/estandares/${code}`);
    await page.waitForLoadState('networkidle');
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    const blocking = results.violations.filter(
      (violation) =>
        violation.impact === 'serious' || violation.impact === 'critical',
    );
    expect(
      blocking,
      blocking
        .map(
          (violation) =>
            `${violation.id}: ${violation.help} (${violation.nodes.length} nodos)`,
        )
        .join('\n'),
    ).toEqual([]);
  });
}
