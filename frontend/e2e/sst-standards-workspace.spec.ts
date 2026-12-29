import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures';

test('el mapa PHVA usa la botonera fija, incrusta el estándar y conserva filtros al volver', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/app/sst?seccion=mapa&year=2027');
  await expect(
    page.getByRole('heading', { name: 'Los 60 estándares por ciclo PHVA' }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(
    page
      .locator('.suite-links')
      .getByRole('link', { name: 'Estándares mínimos' }),
  ).toHaveAttribute('aria-current', 'page');
  await expect(
    page.locator('.module-tabs').getByRole('button', { name: /Consolidado/ }),
  ).toHaveCount(0);

  const nav = page.locator('.sst-nav');
  await expect(nav).toBeVisible();
  await expect(
    nav.locator('.sst-nav__component:not(.sst-nav__component--all)'),
  ).toHaveCount(10);
  expect(
    await nav
      .locator(
        '.sst-nav__component:not(.sst-nav__component--all) .sst-nav__component-name',
      )
      .allTextContents(),
  ).toEqual([
    'Direccionamiento',
    'Planificación legal',
    'Capacitación',
    'Participación',
    'Salud y vigilancia',
    'Peligros y riesgos',
    'Accidentes y enfermedades',
    'Emergencias',
    'Contratistas y compras',
    'Evaluación y mejora',
  ]);
  await expect(nav.locator('.sst-nav__focus')).toHaveCount(0);
  await expect(nav.locator('.sst-nav__component--all')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.locator('.sst-map-focus')).toContainText('Foco sugerido');
  await expect(page.locator('.sst-phva-table tbody tr')).toHaveCount(60);
  await expect(
    page.getByRole('link', { name: 'Abrir componente' }),
  ).toHaveCount(0);

  // Filtramos el mapa para comprobar que el estado se conserva al volver.
  const search = page.getByLabel('Buscar estándar en el mapa PHVA');
  await search.fill('4.1');
  const filteredCount = page.locator('.self-assessment-filter-count');
  await expect(filteredCount).not.toHaveText('60 de 60');

  await page
    .locator('.sst-phva-table tbody tr')
    .filter({ hasText: '4.1.2' })
    .first()
    .getByRole('link', { name: 'Abrir estándar' })
    .click();

  await expect(page).toHaveURL(
    /\/app\/sst\?seccion=estandares&estandar=4\.1\.2&year=2027/,
  );
  await expect(
    page
      .getByRole('heading', {
        name: /Identificación de peligros con participación/,
      })
      .first(),
  ).toBeVisible({ timeout: 30_000 });
  await expect(
    page
      .locator('.suite-links')
      .getByRole('link', { name: 'Estándares mínimos' }),
  ).toHaveAttribute('aria-current', 'page');
  await expect(nav).toBeVisible();
  await expect(nav.locator('.sst-nav__back')).toBeVisible();
  await expect(nav.locator('.sst-nav__standard.is-active')).toContainText(
    '4.1.2',
  );
  await expect(
    nav.locator('.sst-nav__component[aria-pressed="true"]'),
  ).toHaveAttribute('title', /Componente 06/);

  // La botonera sigue visible al hacer scroll dentro del estándar.
  const beforeScroll = await nav.boundingBox();
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight }));
  await expect(nav).toBeVisible();
  const box = await nav.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.y).toBeLessThanOrEqual((beforeScroll?.y ?? 0) + 1);

  // Cambiar de estándar desde la botonera sin salir de la página.
  await nav.locator('.sst-nav__standard').filter({ hasText: '4.1.3' }).click();
  await expect(page).toHaveURL(/estandar=4\.1\.3/);
  await expect(
    page
      .getByRole('heading', {
        name: /Identificación de sustancias carcinógenas/,
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });

  // La pestaña activa se conserva al cambiar de estándar.
  await page.getByRole('tab', { name: 'Conexiones' }).click();
  await expect(page).toHaveURL(/estandar=4\.1\.3.*tab=conexiones/);
  await nav.locator('.sst-nav__standard').filter({ hasText: '4.1.1' }).click();
  await expect(page).toHaveURL(/estandar=4\.1\.1/);
  await expect(page).toHaveURL(/tab=conexiones/);
  await expect(page.getByRole('tab', { name: 'Conexiones' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(
    page
      .getByRole('heading', {
        name: /Metodología de identificación de peligros/,
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });

  await nav.locator('.sst-nav__back').click();
  await expect(page).toHaveURL(/\/app\/sst\?seccion=mapa&year=2027$/);
  await expect(
    page.getByRole('heading', { name: 'Los 60 estándares por ciclo PHVA' }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(search).toHaveValue('4.1');
  await expect(filteredCount).not.toHaveText('60 de 60');
  await expect(nav.locator('.sst-nav__component--all')).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await page.screenshot({
    path: testInfo.outputPath('mapa-con-botonera.png'),
    fullPage: false,
  });
  expect(errors).toEqual([]);
});

test('los chips de componente filtran el mapa y el estándar vuelve al mismo componente', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/app/sst?seccion=mapa&year=2027');
  await expect(
    page.getByRole('heading', { name: 'Los 60 estándares por ciclo PHVA' }),
  ).toBeVisible({ timeout: 30_000 });
  const nav = page.locator('.sst-nav');
  await nav
    .locator('.sst-nav__component')
    .filter({ has: page.locator('.sst-nav__component-num', { hasText: '05' }) })
    .click();
  await expect(page).toHaveURL(/seccion=mapa&year=2027&componente=05/);
  await expect(
    page.getByRole('heading', {
      name: /Componente 05 · Gestión de la salud y vigilancia epidemiológica/,
    }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.sst-phva-table tbody tr')).toHaveCount(12);
  await expect(nav.locator('.sst-nav__component-title')).toContainText(
    'Componente 05',
  );
  await expect(nav.locator('.sst-nav__standard')).toHaveCount(12);
  await expect(
    nav.locator('.sst-nav__component[aria-pressed="true"]'),
  ).toHaveAttribute('title', /Componente 05/);

  await nav.locator('.sst-nav__standard').filter({ hasText: '3.1.1' }).click();
  await expect(page).toHaveURL(/estandar=3\.1\.1/);
  await expect(page).toHaveURL(/componente=05/);
  await expect(
    page
      .getByRole('heading', {
        name: /Descripción sociodemográfica y diagnóstico de condiciones de salud/,
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });

  await nav.locator('.sst-nav__back').click();
  await expect(page).toHaveURL(/seccion=mapa&year=2027&componente=05$/);
  await expect(
    page.getByRole('heading', { name: /Componente 05 ·/ }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.sst-phva-table tbody tr')).toHaveCount(12);
  await expect(
    nav.locator('.sst-nav__component[aria-pressed="true"]'),
  ).toHaveAttribute('title', /Componente 05/);

  await nav.locator('.sst-nav__component--all').click();
  await expect(page).toHaveURL(/\/app\/sst\?seccion=mapa&year=2027$/);
  await expect(
    page.getByRole('heading', { name: 'Los 60 estándares por ciclo PHVA' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.sst-phva-table tbody tr')).toHaveCount(60);
});

test('el antiguo Consolidado y los dominios redirigen a su nuevo destino', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=dashboard&year=2026', {
    waitUntil: 'domcontentloaded',
  });
  await expect(page).toHaveURL(/\/app\/sst\?seccion=ciclo&year=2026$/);
  await expect(
    page.getByRole('heading', { name: 'Ciclo SG-SST 2026', level: 1 }),
  ).toBeVisible({ timeout: 30_000 });

  await page.goto('/app/sst?seccion=dashboard&year=2026&componente=05', {
    waitUntil: 'domcontentloaded',
  });
  await expect(page).toHaveURL(
    /\/app\/sst\?seccion=mapa&year=2026&componente=05$/,
  );
  await expect(
    page.getByRole('heading', { name: /Componente 05 ·/ }),
  ).toBeVisible({ timeout: 30_000 });

  await page.goto('/app/sst/consolidado', {
    waitUntil: 'domcontentloaded',
  });
  await expect(page).toHaveURL(/\/app\/sst\?seccion=ciclo/);
  await expect(
    page.getByRole('heading', { name: /Ciclo SG-SST \d{4}/, level: 1 }),
  ).toBeVisible({ timeout: 30_000 });

  await page.goto('/app/sst/dominios/health', {
    waitUntil: 'domcontentloaded',
  });
  await expect(page).toHaveURL(/\/app\/sst\?seccion=mapa/);
  await expect(
    page.getByRole('heading', { name: 'Mapa PHVA' }),
  ).toHaveCount(0);
  await expect(page.locator('.sst-nav')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.sst-phva-table tbody tr')).toHaveCount(60);

  await page.goto('/app/sst/sgsst/05', { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveURL(/seccion=mapa/);
});

test('lo propio del Consolidado vive en Ciclo, Mapa y Diseño', async ({
  page,
}) => {
  page.on('pageerror', (error) => {
    throw new Error(error.message);
  });

  // Alertas y vencimientos → Ciclo anual.
  await page.goto('/app/sst?seccion=ciclo&year=2027');
  await expect(
    page.getByRole('heading', { name: 'Ciclo SG-SST 2027', level: 1 }),
  ).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Alertas y vencimientos' }).click();
  const fullScreen = page.locator('.full-screen-view');
  await expect(
    fullScreen.getByRole('heading', {
      name: 'Alertas y vencimientos del SG-SST',
    }),
  ).toBeVisible();
  await fullScreen.getByRole('button', { name: 'Volver' }).click();
  await expect(fullScreen).toHaveCount(0);

  // Documentos del SG-SST y Glosario → Mapa PHVA.
  await page.goto('/app/sst?seccion=mapa&year=2027');
  await expect(
    page.getByRole('heading', { name: 'Los 60 estándares por ciclo PHVA' }),
  ).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Documentos del SG-SST' }).click();
  await expect(
    page.getByRole('heading', {
      name: /Documentos del SG-SST · Artículo 2\.2\.4\.6\.12/,
    }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Volver al Mapa PHVA' }).click();
  await expect(page.locator('.full-screen-view')).toHaveCount(0);
  await expect(page).toHaveURL(/seccion=mapa&year=2027/);

  await page.getByRole('button', { name: 'Glosario SST' }).click();
  await expect(
    page.getByRole('heading', { name: 'Glosario SST', exact: true }),
  ).toBeVisible();
  await page
    .locator('.full-screen-view')
    .getByRole('link', { name: 'Volver al Mapa PHVA' })
    .click();
  await expect(page.locator('.full-screen-view')).toHaveCount(0);

  // Responsabilidades por perfil → Diseño SG-SST, paso Dirección y RACI.
  await page.goto('/app/sst?seccion=diseno&year=2027');
  await expect(
    page.getByRole('heading', { name: 'Diseñar SG-SST 2027', level: 1 }),
  ).toBeVisible({ timeout: 30_000 });
  await page
    .locator('.eco-stepper')
    .getByRole('button', { name: /Dirección y RACI/ })
    .click();
  await page
    .getByRole('button', { name: 'Responsabilidades por perfil (Cap. 6)' })
    .click();
  await expect(
    page.getByRole('heading', {
      name: 'Responsabilidades por perfil · SG-SST',
    }),
  ).toBeVisible();
  await page
    .getByRole('link', { name: 'Volver al Diseño SG-SST' })
    .click();
  await expect(page.locator('.full-screen-view')).toHaveCount(0);
  await expect(page).toHaveURL(/seccion=diseno&year=2027/);
});

test('el espacio de estándares es usable en móvil y accesible', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/app/sst?seccion=mapa&year=2027');
  await expect(
    page.getByRole('heading', { name: 'Los 60 estándares por ciclo PHVA' }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.sst-nav')).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();

  await page
    .locator('.sst-phva-table tbody tr')
    .filter({ hasText: '4.1.2' })
    .first()
    .getByRole('link', { name: 'Abrir estándar' })
    .click();
  await expect(page).toHaveURL(/estandar=4\.1\.2/);
  await expect(
    page
      .getByRole('heading', {
        name: /Identificación de peligros con participación/,
      })
      .first(),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.sst-nav')).toBeVisible();

  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBeTruthy();
  }
  await page.setViewportSize({ width: 1440, height: 1000 });

  const accessibility = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze();
  expect(
    accessibility.violations.filter(
      (item) => item.impact === 'serious' || item.impact === 'critical',
    ),
  ).toEqual([]);
});

test('la ficha concreta, los datos arriba y la guía completa quedan en su lugar', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(
    '/app/sst?seccion=estandares&estandar=4.2.1&year=2026&tab=registro',
  );
  const panel = page.locator('.standard-matrix-panel');
  await expect(panel).toBeVisible({ timeout: 30_000 });

  // Franja concreta: qué pide, evidencia, frecuencia y responsable.
  const concrete = page.locator('.standard-concrete');
  await expect(concrete).toBeVisible();
  for (const label of ['Qué pide', 'Evidencia', 'Frecuencia', 'Responsable']) {
    await expect(
      concrete.locator('.standard-concrete__label', { hasText: label }),
    ).toBeVisible();
  }
  await expect(concrete.getByRole('button', { name: 'Ver guía completa' })).toBeVisible();

  // El texto extenso se pliega y la base normativa sale del Registro.
  await expect(panel.locator('.standard-matrix-help summary')).toHaveText(
    '¿Qué pide este estándar?',
  );
  await expect(page.locator('.standard-legal')).toHaveCount(0);

  // Los datos del estándar suben arriba, entre la franja y la matriz.
  const meta = page.locator('#standard-meta-section');
  await expect(meta.getByRole('heading', { name: 'Datos del estándar' })).toBeVisible();
  await expect(meta).not.toContainText('Responsable del estándar');
  await expect(meta.getByRole('button', { name: 'Cambiar' })).toHaveCount(0);
  await expect(meta.getByLabel('Fecha compromiso')).toBeVisible();
  await expect(meta.getByLabel('Resumen para el paquete Ministerio')).toBeVisible();
  const matrix = panel.locator('.flex-matrix');
  await expect(matrix).toBeVisible();
  const concreteBox = await concrete.boundingBox();
  const metaBox = await meta.boundingBox();
  const matrixBox = await matrix.boundingBox();
  expect(concreteBox!.y).toBeLessThan(metaBox!.y);
  expect(metaBox!.y).toBeLessThan(matrixBox!.y);

  // En un componente dedicado los datos también quedan antes del registro.
  await page.goto(
    '/app/sst?seccion=estandares&estandar=2.4.1&year=2026&tab=registro',
  );
  const annualPlan = page.locator('.annual-plan');
  await expect(annualPlan).toBeVisible({ timeout: 30_000 });
  const annualMetaBox = await page.locator('#standard-meta-section').boundingBox();
  const annualBox = await annualPlan.boundingBox();
  expect(annualMetaBox!.y).toBeLessThan(annualBox!.y);

  // La guía conserva la base normativa y el texto completo.
  await page.goto(
    '/app/sst?seccion=estandares&estandar=4.2.1&year=2026&tab=registro',
  );
  await expect(page.locator('.standard-concrete')).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Ver guía completa' }).click();
  await expect(page).toHaveURL(/tab=guia/);
  await expect(page.getByRole('tab', { name: 'Guía' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(
    page.locator('.standard-legal summary', {
      hasText: 'Base normativa y criterio de verificación',
    }),
  ).toBeVisible();
});

test('la matriz usa columnas esenciales, ejemplos discretos y barra de guardado fija', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(
    '/app/sst?seccion=estandares&estandar=6.1.1&year=2026&tab=registro',
  );
  const panel = page.locator('.standard-matrix-panel');
  await expect(panel).toBeVisible({ timeout: 30_000 });
  await expect(
    panel.getByRole('heading', { name: 'Definición de indicadores del SG-SST' }),
  ).toBeVisible();

  const head = panel.locator('.flex-matrix__table thead');
  await expect(panel.locator('.flex-matrix__toolbar-info')).toContainText(
    /de 14 columnas/,
  );
  await expect(panel.locator('.flex-matrix__toolbar-info')).toContainText(
    /6 ocultas/,
  );
  await expect(head.getByText('Resultado', { exact: true })).toHaveCount(0);
  await expect(head.getByText('Fórmula', { exact: true })).toBeVisible();

  await panel.getByRole('button', { name: 'Ver todas (14)' }).click();
  await expect(head.getByText('Resultado', { exact: true })).toBeVisible();
  await expect(panel.locator('.flex-matrix__toolbar-info')).toContainText(
    /14 columnas/,
  );
  await panel.getByRole('button', { name: 'Ver esenciales (8)' }).click();
  await expect(head.getByText('Resultado', { exact: true })).toHaveCount(0);

  // La barra de guardado queda fija bajo la botonera y las pestañas al
  // desplazar el contenedor real de la aplicación.
  await page.evaluate(() => {
    const scroller = document.getElementById('workspace-content');
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
  });
  await page.waitForTimeout(300);
  const geometry = await page.evaluate(() => {
    const rect = (selector: string) => {
      const element = document.querySelector(selector);
      if (!element) return null;
      const box = element.getBoundingClientRect();
      return {
        top: Math.round(box.top),
        bottom: Math.round(box.bottom),
        height: Math.round(box.height),
      };
    };
    return {
      nav: rect('.sst-nav'),
      tabbar: rect('.standard-tabbar'),
      toolbar: rect('.standard-matrix-toolbar'),
      grid: rect('.flex-matrix__scroll'),
    };
  });
  expect(Math.abs(geometry.tabbar!.top - geometry.nav!.bottom)).toBeLessThanOrEqual(1);
  expect(Math.abs(geometry.toolbar!.top - geometry.tabbar!.bottom)).toBeLessThanOrEqual(1);
  expect(geometry.toolbar!.height).toBeLessThanOrEqual(70);
  expect(geometry.grid!.top).toBeLessThan(geometry.toolbar!.bottom);
  await expect(
    panel.getByRole('button', { name: 'Guardar avance' }),
  ).toBeInViewport();
  await expect(
    panel.getByRole('button', { name: 'Guardar como completo' }),
  ).toBeInViewport();

  // Ejemplos discretos en una sola franja.
  await page.goto(
    '/app/sst?seccion=estandares&estandar=1.2.1&year=2026&tab=registro',
  );
  const examples = page.locator('.standard-matrix-panel .example-manager--compact');
  await expect(examples).toBeVisible({ timeout: 30_000 });
  await expect(examples.locator('.example-manager__label')).toHaveText('Ejemplos');
  await expect(examples.getByRole('button', { name: 'Agregar ejemplo' })).toBeVisible();
});

test('en móvil la botonera, las pestañas y el guardado se apilan sin taparse', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(
    '/app/sst?seccion=estandares&estandar=3.1.9&year=2026&tab=registro',
  );
  await expect(page.locator('.standard-matrix-panel')).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.locator('.flex-matrix__table thead')).toBeVisible();
  await page.locator('.flex-matrix tbody tr').nth(4).scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const geometry = await page.evaluate(() => {
    const rect = (selector: string) => {
      const element = document.querySelector(selector);
      if (!element) return null;
      const box = element.getBoundingClientRect();
      return {
        top: Math.round(box.top),
        bottom: Math.round(box.bottom),
        height: Math.round(box.height),
      };
    };
    return {
      header: rect('.app-header'),
      nav: rect('.sst-nav'),
      tabbar: rect('.standard-tabbar'),
      toolbar: rect('.standard-matrix-toolbar'),
      noOverflow: document.documentElement.scrollWidth <= window.innerWidth,
    };
  });
  expect(geometry.noOverflow).toBeTruthy();
  expect(geometry.nav!.top).toBeGreaterThanOrEqual(geometry.header!.bottom - 1);
  expect(Math.abs(geometry.tabbar!.top - geometry.nav!.bottom)).toBeLessThanOrEqual(1);
  expect(Math.abs(geometry.toolbar!.top - geometry.tabbar!.bottom)).toBeLessThanOrEqual(1);
  expect(geometry.toolbar!.height).toBeLessThanOrEqual(70);
  const toolbar = page.locator('.standard-matrix-toolbar');
  await expect(toolbar.getByRole('button', { name: 'Guardar avance' })).toBeInViewport();
  await expect(
    toolbar.getByRole('button', { name: 'Guardar como completo' }),
  ).toBeInViewport();
});

test('en 1.1.1 la evidencia específica se abre desde un solo botón arriba', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(
    '/app/sst?seccion=estandares&estandar=1.1.1&year=2026&tab=registro',
  );
  await expect(
    page.getByRole('heading', {
      name: 'Responsable vigente del SG-SST',
      exact: true,
    }),
  ).toBeVisible({ timeout: 30_000 });

  const openButton = page.locator('.standard-concrete').getByRole(
    'button',
    { name: 'Agregar evidencia del estándar' },
  );
  await expect(openButton).toBeVisible();

  // El bloque de evidencias ya no ocupa el registro debajo del responsable.
  const region = page.getByRole('region', {
    name: 'Evidencias específicas del estándar 1.1.1',
  });
  await expect(region).toHaveCount(0);
  await expect(page.locator('.standard-workspace-body')).not.toContainText(
    'Soportes que el auditor espera para este estándar',
  );

  await openButton.click();
  const fullScreen = page.locator('.full-screen-view');
  await expect(
    fullScreen.getByRole('heading', {
      name: 'Evidencias específicas del estándar',
    }),
  ).toBeVisible();
  const evidence = fullScreen.getByRole('region', {
    name: 'Evidencias específicas del estándar 1.1.1',
  });
  await expect(evidence).toBeVisible();
  await expect(
    evidence.getByRole('button', { name: 'Cargar evidencia', exact: true }),
  ).toBeVisible();
  await expect(evidence.locator('table tbody tr').first()).toBeVisible();

  await fullScreen.getByRole('button', { name: 'Volver' }).click();
  await expect(page.locator('.full-screen-view')).toHaveCount(0);
  await expect(openButton).toBeVisible();
});

test('en 1.1.3 el gasto se agrega desde arriba de la matriz y sin campos opcionales', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const description = `E2E gasto ${Date.now()}`;
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(
    '/app/sst?seccion=estandares&estandar=1.1.3&year=2026&tab=registro',
  );
  await expect(
    page.getByRole('heading', {
      name: 'Presupuesto y gastos del SG-SST',
      exact: true,
    }),
  ).toBeVisible({ timeout: 30_000 });

  // Evidencia específica tras un solo botón superior y sin campos duplicados.
  await expect(
    page.getByRole('region', { name: 'Evidencias específicas del estándar 1.1.3' }),
  ).toHaveCount(0);
  const evidenceButton = page.getByRole('button', {
    name: 'Agregar evidencia del estándar',
  });
  await expect(evidenceButton).toBeVisible();
  await expect(
    page.getByText('Responsable, soporte y notas (opcional)'),
  ).toHaveCount(0);
  await expect(page.getByLabel('Responsable del presupuesto')).toHaveCount(0);
  await expect(page.getByLabel('Ruta o referencia del soporte')).toHaveCount(0);
  await expect(page.getByLabel('Notas del presupuesto')).toHaveCount(0);

  // Botón Agregar gasto arriba de la matriz y formulario plegado.
  const addExpense = page
    .locator('.standard-expense-toolbar')
    .getByRole('button', { name: 'Agregar gasto' });
  await expect(addExpense).toBeVisible();
  await expect(page.locator('#expense-quick-form')).toHaveCount(0);
  const table = page.locator('.standard-expense-matrix table');
  await expect(table).toBeVisible();
  const addBox = await addExpense.boundingBox();
  const tableBox = await table.boundingBox();
  expect(addBox!.y).toBeLessThan(tableBox!.y);

  // Agregar gasto desde el botón superior, editarlo y quitarlo.
  await addExpense.click();
  await expect(page.locator('#expense-quick-form')).toBeVisible();
  await page.getByLabel('Valor *').fill('12345');
  await page.getByLabel('Descripción *').fill(description);
  await page.getByRole('button', { name: 'Guardar gasto' }).click();
  await expect(page.locator('#expense-quick-form')).toHaveCount(0);
  const row = table.locator('tbody tr').filter({ hasText: description });
  await expect(row).toBeVisible();
  await expect(row).toContainText('12.345');
  await row.getByRole('button', { name: 'Editar' }).click();
  await expect(page.locator('#expense-quick-form')).toBeVisible();
  await expect(page.getByLabel('Descripción *')).toHaveValue(description);
  await page.getByLabel('Valor *').fill('23456');
  await page.getByRole('button', { name: 'Actualizar gasto' }).click();
  await expect(page.locator('#expense-quick-form')).toHaveCount(0);
  await expect(row).toContainText('23.456');
  await row.getByRole('button', { name: 'Quitar' }).click();
  await expect(
    table.locator('tbody tr').filter({ hasText: description }),
  ).toHaveCount(0);

  // La evidencia se abre a pantalla completa desde el botón superior.
  await evidenceButton.click();
  const fullScreen = page.locator('.full-screen-view');
  await expect(
    fullScreen.getByRole('region', {
      name: 'Evidencias específicas del estándar 1.1.3',
    }),
  ).toBeVisible();
  await fullScreen.getByRole('button', { name: 'Volver' }).click();
  await expect(page.locator('.full-screen-view')).toHaveCount(0);
});

test('en 1.1.4 no se pide responsable del estándar y la evidencia vive tras un botón', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(
    '/app/sst?seccion=estandares&estandar=1.1.4&year=2026&tab=registro',
  );
  await expect(
    page
      .getByRole('heading', {
        name: 'Afiliación al Sistema General de Riesgos Laborales',
        exact: true,
      })
      .first(),
  ).toBeVisible({ timeout: 30_000 });

  // Sin bloque de datos del estándar: el responsable es el encargado del SG-SST
  // (1.1.1) y la fecha compromiso vive en el plan de mejora, no en la ficha.
  await expect(page.locator('#standard-meta-section')).toHaveCount(0);
  await expect(page.getByText('Responsable del estándar')).toHaveCount(0);
  await expect(page.getByText('Fecha compromiso', { exact: true })).toHaveCount(0);

  // La evidencia específica se abre desde el botón superior.
  await expect(
    page.getByRole('region', { name: 'Evidencias específicas del estándar 1.1.4' }),
  ).toHaveCount(0);
  const openButton = page.getByRole('button', {
    name: 'Agregar evidencia del estándar',
  });
  await expect(openButton).toBeVisible();

  // El resumen para el paquete vive plegado y la ARL sigue disponible.
  await expect(
    page.getByRole('heading', { name: 'ARL de la empresa' }).first(),
  ).toBeVisible();
  const summary = page.locator('details.standard-114-summary');
  await expect(summary.locator('summary')).toHaveText(
    'Resumen que se guarda en el paquete Ministerio',
  );
  await expect(summary.locator('p')).toBeHidden();
  await summary.locator('summary').click();
  await expect(summary.locator('p')).toBeVisible();
  await expect(summary.locator('p')).toContainText('ARL de la empresa');

  await openButton.click();
  const fullScreen = page.locator('.full-screen-view');
  await expect(
    fullScreen.getByRole('region', {
      name: 'Evidencias específicas del estándar 1.1.4',
    }),
  ).toBeVisible();
  await fullScreen.getByRole('button', { name: 'Volver' }).click();
  await expect(page.locator('.full-screen-view')).toHaveCount(0);
});
