import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures';

test('la entrada /app/sst abre el ciclo anual como centro del SG-SST', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/app/sst');
  await expect(page).toHaveURL(/\/app\/sst$/);
  await expect(
    page.getByRole('heading', { name: /Ciclo SG-SST \d{4}/, level: 1 }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('navigation', { name: 'Ubicación actual' }).locator('[aria-current=page]')).toContainText('Ciclo anual');
  const components = page.getByRole('navigation', { name: 'Componentes' });
  await expect(components.locator('[aria-current=true]')).toHaveText('Inicio');
  await expect(components.getByRole('link', { name: 'PHVA' })).toHaveCount(1);
  await expect(page.getByText('No se pudo cargar el ciclo SG-SST')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('el ciclo 2027 muestra puntaje verificado vs declarado, PHVA, diseño y cierre', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const overview = page.waitForResponse((r) =>
    r.url().includes('/sst/ecosystem/overview?year=2027') && r.ok(),
  );
  await page.goto('/app/sst?seccion=ciclo&year=2027');
  const { summary } = await (await overview).json();
  expect(summary.totalStandards).toBe(60);
  expect(summary.verifiedPct).toBeGreaterThan(0);
  // 4.1.2 y 4.2.2 aportan 6,5 puntos declarados sin evidencia vigente.
  expect(summary.declaredPct - summary.verifiedPct).toBeCloseTo(6.5);

  await expect(
    page.getByRole('heading', { name: 'Ciclo SG-SST 2027', level: 1 }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('navigation', { name: 'Ubicación actual' }).locator('[aria-current=page]')).toContainText('Ciclo anual');
  await expect(
    page.locator('.eco-hero .badge').filter({ hasText: 'Ciclo activo' }),
  ).toBeVisible();

  // El puntaje oficial es el verificado con evidencia; el declarado es la
  // segunda métrica.
  const kpis = page.locator('.eco-kpi');
  await expect(kpis.nth(0)).toContainText('Puntaje verificado con evidencia');
  await expect(kpis.nth(0).locator('.progress-dial strong')).toHaveText(`${summary.verifiedPct}%`);
  await expect(kpis.nth(1)).toContainText('Puntaje declarado');
  await expect(kpis.nth(1).locator('.progress-dial strong')).toHaveText(`${summary.declaredPct}%`);
  await expect(kpis.nth(0)).toContainText(summary.verifiedRatingLabel);

  await expect(
    page.getByRole('heading', { name: 'Avance por ciclo PHVA' }),
  ).toBeVisible();
  await expect(page.locator('.eco-phase-card')).toHaveCount(4);

  await expect(
    page.getByRole('heading', { name: 'Diseño del SG-SST' }),
  ).toBeVisible();
  await expect(page.locator('.eco-checklist li.is-complete')).toHaveCount(6);
  await expect(page.locator('.eco-checklist')).toContainText('33 actividad(es)');
  await expect(page.locator('.eco-checklist')).toContainText('13 tema(s)');

  await expect(
    page.getByRole('heading', { name: 'Estándares por verificar' }),
  ).toBeVisible();
  const attention = page.locator('.eco-attention-table tbody tr');
  await expect(attention.first()).toBeVisible();
  await expect(
    page
      .locator('.eco-attention-table tbody tr')
      .filter({ hasText: '4.1.2' })
      .first(),
  ).toContainText('Declarado sin evidencia vigente');

  await expect(
    page.getByRole('heading', { name: 'Cierre y continuidad' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Cerrar ciclo 2027 y preparar 2028' }),
  ).toBeEnabled();
  await expect(page.locator('.eco-alert-list')).toContainText(
    '2 estándar(es) sin evidencia vigente',
  );
  await expect(page.locator('.eco-alert-list')).toContainText(
    '3 evidencia(s) vencida(s)',
  );
  await expect(page.locator('.eco-alert-list')).toContainText(
    '3 evidencia(s) por vencer',
  );
  await expect(
    page.locator('.eco-alert-list .alert--error'),
  ).toContainText('1 acción(es) vencida(s)');

  const accessibility = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze();
  expect(
    accessibility.violations.filter(
      (item) => item.impact === 'serious' || item.impact === 'critical',
    ),
  ).toEqual([]);

  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBeTruthy();
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({
    path: testInfo.outputPath('ciclo-2027.png'),
    fullPage: true,
  });
  expect(errors).toEqual([]);
});

test('el ciclo 2026 cerrado conserva su foto y enlaza al ciclo siguiente', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=ciclo&year=2026');
  await expect(
    page.getByRole('heading', { name: 'Ciclo SG-SST 2026', level: 1 }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(
    page.locator('.eco-hero .badge').filter({ hasText: 'Ciclo cerrado' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Cierre y continuidad' }),
  ).toBeVisible();
  await expect(
    page.getByText('Ciclo 2026 cerrado', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Abrir ciclo 2027' }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: /Cerrar ciclo 2026/ }),
  ).toHaveCount(0);
  await expect(page.getByText('Detalle histórico incompleto')).toBeVisible();
  await expect(
    page.getByText(/Solo se muestran los datos conservados al cierre/),
  ).toBeVisible();
  await expect(
    page.getByText(/El cierre no conserva el desglose por estándar/),
  ).toBeVisible();
  await expect(page.getByText('No se pudo cargar el ciclo SG-SST')).toHaveCount(0);
});

test('el diseño guiado del ciclo 2027 precarga contexto, política, plan, capacitación y RACI', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/app/sst?seccion=diseno&year=2027');
  await expect(
    page.getByRole('heading', { name: 'Diseñar SG-SST 2027', level: 1 }),
  ).toBeVisible({ timeout: 30_000 });
  const stepper = page.locator('.eco-stepper');
  await expect(stepper.locator('.eco-step')).toHaveCount(4);

  // Paso 1: contexto, alcance y paquetes sectoriales.
  await expect(
    page.getByRole('heading', { name: 'Contexto y alcance del SG-SST' }),
  ).toBeVisible();
  await expect(page.getByLabel('Alcance del SG-SST *')).toHaveValue(/Clínica/);
  await expect(page.locator('.eco-package')).toHaveCount(9);
  await expect(page.locator('.eco-package--active')).toHaveCount(6);

  // Paso 2: política, objetivos y matriz RACI.
  await stepper.getByRole('button', { name: /Dirección y RACI/ }).click();
  await expect(
    page.getByRole('heading', { name: 'Política, objetivos y recursos' }),
  ).toBeVisible();
  await expect(
    page.getByLabel('Política de Seguridad y Salud en el Trabajo *'),
  ).toHaveValue(/Seguridad y Salud en el Trabajo para 2027/);
  await expect(page.locator('.eco-edit-item')).toHaveCount(4);
  await expect(
    page.getByRole('heading', { name: 'Matriz de responsabilidades' }),
  ).toBeVisible();
  await expect(page.locator('.eco-raci-table tbody tr')).toHaveCount(15);

  // Paso 3: plan de trabajo anual con las 33 actividades sugeridas.
  await stepper.getByRole('button', { name: /Plan de trabajo/ }).click();
  await expect(
    page.getByRole('heading', { name: 'Plan de trabajo anual 2027' }),
  ).toBeVisible();
  await expect(page.locator('.eco-edit-item')).toHaveCount(33);
  await expect(page.locator('.eco-plan-summary')).toContainText(
    '33 actividad(es)',
  );

  // La capacitación tiene una vista independiente que se abre desde la revisión.
  await stepper.getByRole('button', { name: /Revisar y publicar/ }).click();
  await expect(
    page.getByRole('heading', { name: 'Revisar y publicar el ciclo 2027' }),
  ).toBeVisible();
  await expect(page.locator('.eco-review-card')).toHaveCount(4);
  await expect(
    page.getByRole('heading', { name: 'Documentos clave del SG-SST' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Flujos conectados del ecosistema' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Publicar ciclo' }).first(),
  ).toBeEnabled();
  await expect(page.locator('.alert--error')).toHaveCount(0);

  await page.getByRole('button', { name: 'Editar capacitación' }).click();
  await expect(page.getByRole('heading', { name: 'Plan de capacitación 2027' })).toBeVisible();
  await expect(page.locator('.eco-edit-item')).toHaveCount(13);

  await page.screenshot({
    path: testInfo.outputPath('diseno-2027.png'),
    fullPage: false,
  });
  expect(errors).toEqual([]);
});

test('la ficha del estándar 4.1.2 muestra conexiones vivas, brecha y evidencias', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(
    '/app/sst?seccion=estandares&estandar=4.1.2&year=2027&tab=conexiones',
  );
  await expect(
    page.getByRole('heading', {
      name: /Identificación de peligros con participación/,
    }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(
    page.getByRole('navigation', { name: 'Componentes' }).locator('a[aria-current=true][aria-label=PHVA]'),
  ).toBeVisible();
  await expect(page.locator('.sst-nav__standard.is-active')).toContainText(
    '4.1.2',
  );
  await expect(page.getByRole('tab', { name: 'Conexiones' })).toHaveAttribute(
    'aria-selected',
    'true',
  );

  await expect(
    page.getByRole('heading', { name: 'Estado verificado del estándar' }),
  ).toBeVisible();
  await expect(page.locator('.eco-detail-card--status')).toContainText(
    'Declarado sin evidencia vigente',
  );
  await expect(page.locator('.eco-detail-card--status')).toContainText(
    'Cumple (100% del peso 4)',
  );

  await expect(
    page.getByRole('heading', { name: 'Conexiones vivas' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Se alimenta de' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Alimenta a' }),
  ).toBeVisible();
  await expect(
    page.locator('.eco-connection-panel').first().locator('.eco-link-list li'),
  ).not.toHaveCount(0);
  await expect(
    page.getByRole('heading', {
      name: 'Flujos del ecosistema donde participa',
    }),
  ).toBeVisible();
  await expect(page.locator('.eco-flow-card').first()).toBeVisible();

  await expect(
    page.getByRole('heading', { name: 'Diseño del ciclo conectado' }),
  ).toBeVisible();
  await expect(page.locator('.eco-mention-list').first()).toContainText(
    'Matriz de peligros con participación',
  );

  // La acción conectada al estándar aparece en la ficha.
  await expect(
    page.getByRole('heading', { name: 'Acciones conectadas' }),
  ).toBeVisible();
  await expect(page.locator('.eco-link-list').last()).toContainText(
    'Actualizar la matriz de peligros',
  );
  await expect(page.locator('.alert--error')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('el registro de evidencias admite vencimiento y califica la vigencia', async ({
  page,
}) => {
  await page.goto(
    '/app/sst?seccion=estandares&estandar=1.2.1&year=2027&tab=registro',
  );
  await expect(
    page.getByRole('tab', { name: 'Registro y evidencias' }),
  ).toHaveAttribute('aria-selected', 'true', { timeout: 30_000 });
  await page.getByRole('button', { name: 'Agregar evidencia del estándar' }).click();
  await expect(page.getByLabel('Vence el (opcional)')).toBeVisible();
  await expect(page.locator('.standard-evidence-panel').getByText('Vigencia', { exact: true })).toBeVisible();
  await expect(
    page.locator('.standard-evidence-panel').getByRole('cell', { name: /^Vencida Vence/ }).first(),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el enlace histórico del estándar redirige a la ruta canónica con conexiones', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/estandares/4.1.2');
  await expect(page).toHaveURL(
    /\/app\/sst\?seccion=estandares&estandar=4\.1\.2/,
  );
  await expect(
    page.getByRole('heading', {
      name: /Identificación de peligros con participación/,
    }),
  ).toBeVisible({ timeout: 30_000 });
});
