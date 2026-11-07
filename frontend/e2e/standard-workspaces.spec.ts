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

test('renderiza un componente de registro con guía y campos propios', async ({
  page,
}) => {
  await page.goto('/app/sst/estandares/1.1.2');
  await expect(
    page.getByRole('heading', { name: 'Responsabilidades en el SG-SST' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole('heading', { name: 'Cómo implementar este estándar' }),
  ).toBeVisible();
  await expect(page.getByText('Evidencia mínima que debe existir')).toBeVisible();

  await page.getByRole('tab', { name: '2. Registro y evidencias' }).click();
  await expect(
    page.getByRole('heading', { name: 'Evidencia específica del estándar' }),
  ).toBeVisible();
  await expect(
    page.getByLabel(
      /Niveles, cargos o procesos con responsabilidad asignada/,
    ),
  ).toBeVisible();

  await page.getByRole('tab', { name: '5. Paquete Ministerio' }).click();
  await expect(
    page.getByRole('heading', { name: 'Paquete Ministerio' }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

for (const special of specialCases) {
  test(`renderiza el componente especial ${special.code}`, async ({ page }) => {
    await page.goto(`/app/sst/estandares/${special.code}?tab=registro`);
    await expect(
      page.getByRole('heading', { name: special.heading }).first(),
    ).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(special.panel).first()).toBeVisible();

    await page.getByRole('tab', { name: '5. Paquete Ministerio' }).click();
    await expect(
      page.getByRole('heading', { name: 'Paquete Ministerio' }),
    ).toBeVisible();
    await expect(page.locator('.alert--error')).toHaveCount(0);
  });
}

test('los integrantes se buscan y agregan desde el directorio de colaboradores', async ({
  page,
}) => {
  await page.goto('/app/sst/estandares/1.1.6?tab=registro');
  await expect(
    page.getByRole('heading', { name: 'Conformación COPASST' }).first(),
  ).toBeVisible({ timeout: 20_000 });

  const search = page.getByLabel('Buscar colaborador para Integrantes y cargos');
  await search.fill('Camila');
  await expect(
    page.getByRole('option', { name: /Camila Ramírez/ }),
  ).toBeVisible();
  await page.getByRole('option', { name: /Camila Ramírez/ }).click();

  const selected = page
    .locator('.standard-people-list li')
    .filter({ hasText: 'Camila Ramírez' });
  await expect(selected).toBeVisible();
  await expect(selected).toContainText('10101004');
  await selected.getByRole('button', { name: /Quitar/ }).click();
  await expect(selected).toHaveCount(0);

  const manual = page.getByLabel('Agregar texto manual a Integrantes y cargos');
  await manual.fill('Asesor externo del COPASST');
  await page.getByRole('button', { name: 'Agregar', exact: true }).click();
  await expect(
    page.locator('.standard-people-list li').filter({
      hasText: 'Asesor externo del COPASST',
    }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('1.1.5 busca por cédula o nombre y configura alto riesgo', async ({
  page,
}) => {
  await page.goto('/app/sst/estandares/1.1.5?tab=registro');
  await expect(
    page
      .getByRole('heading', {
        name: 'Trabajadores de alto riesgo y pensión especial',
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole('heading', { name: 'Agregar trabajador de alto riesgo' }),
  ).toBeVisible();

  const search = page.getByLabel('Buscar trabajador por nombre o cédula');
  await search.fill('Camila');
  await expect(page.getByText('Camila Ramírez').first()).toBeVisible();
  await page.getByRole('button', { name: 'Agregar', exact: true }).first().click();

  const dialog = page.getByRole('dialog');
  await expect(
    dialog.getByRole('heading', {
      name: 'Configurar trabajador de alto riesgo',
    }),
  ).toBeVisible();
  await expect(dialog.getByLabel('Actividad crítica *')).toBeVisible();
  await expect(
    dialog.getByRole('combobox', { name: /Pensión especial/ }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar' }).last().click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('1.1.1 busca el responsable por cédula o nombre', async ({ page }) => {
  await page.goto('/app/sst/estandares/1.1.1?tab=registro');
  await expect(
    page.getByRole('heading', { name: 'Responsable vigente del SG-SST' }),
  ).toBeVisible({ timeout: 20_000 });

  await page.getByRole('button', { name: 'Cambiar' }).click();
  const search = page.getByLabel(
    'Buscar colaborador designado por nombre o cédula',
  );
  await search.fill('Camila');
  await expect(
    page.getByRole('option', { name: /Camila Ramírez/ }),
  ).toBeVisible();
  await page.getByRole('option', { name: /Camila Ramírez/ }).click();
  await expect(page.getByText('Camila Ramírez').first()).toBeVisible();
  await expect(page.getByText('10101004').first()).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('asignar responsabilidad busca personas y usuarios sin listas completas', async ({
  page,
}) => {
  await page.goto('/app/sst/estandares');
  await expect(
    page.getByRole('heading', { name: 'Asignar responsabilidad SST' }),
  ).toBeVisible({ timeout: 20_000 });

  await expect(
    page.getByRole('combobox', { name: 'Colaborador' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('combobox', { name: 'Usuario del sistema' }),
  ).toHaveCount(0);

  const employeeSearch = page.getByLabel(
    'Buscar colaborador por nombre o cédula',
  );
  await employeeSearch.fill('Camila');
  await expect(
    page.getByRole('option', { name: /Camila Ramírez/ }),
  ).toBeVisible();
  await page.getByRole('option', { name: /Camila Ramírez/ }).click();
  await expect(page.getByText('Camila Ramírez').first()).toBeVisible();

  const userSearch = page.getByLabel('Buscar usuario por nombre o correo');
  await userSearch.fill('admin@demo-integral.com');
  await expect(
    page.getByRole('option', { name: /admin@demo-integral\.com/ }),
  ).toBeVisible();
  await page.getByRole('option', { name: /admin@demo-integral\.com/ }).click();
  await expect(
    page.getByText('admin@demo-integral.com').first(),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('la empresa consulta la auditoría en modo solo lectura', async ({
  page,
}) => {
  await page.goto('/app/sst/auditoria');
  await expect(
    page.getByRole('heading', { name: 'Panel de auditoría del SG-SST' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Estándares evaluados')).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);

  await page.goto('/app/sst/estandares/1.1.2?tab=auditoria');
  await expect(
    page.getByRole('heading', {
      name: 'Evaluación del auditor del Ministerio',
    }),
  ).toBeVisible();
  await expect(
    page.getByText(
      'Solo un usuario con el permiso sst.audit puede registrar evaluaciones.',
    ),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Nueva evaluación' }),
  ).toHaveCount(0);
});

for (const code of ['1.1.2', '1.1.3', '1.1.5']) {
  test(`accesibilidad WCAG AA del componente ${code}`, async ({ page }) => {
    await page.goto(`/app/sst/estandares/${code}?tab=guia`);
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
