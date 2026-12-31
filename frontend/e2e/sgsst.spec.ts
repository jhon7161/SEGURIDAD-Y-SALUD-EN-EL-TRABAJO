import { test, expect } from './fixtures';

test('el antiguo Dashboard redirige al Ciclo anual o al componente de gestión', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=dashboard', { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveURL(/\/app\/sst\?seccion=ciclo/);
  await expect(
    page.getByRole('heading', { name: /Ciclo SG-SST \d{4}/, level: 1 }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.sst-dashboard-component')).toHaveCount(0);
  await expect(
    page.locator('.module-tabs').getByRole('button', { name: /Consolidado/ }),
  ).toHaveCount(0);

  await page.goto(
    '/app/sst?seccion=dashboard&fase=verificar&etapa=auditoria&year=2026#estandares',
    { waitUntil: 'domcontentloaded' },
  );
  await expect(page).toHaveURL(/\/app\/sst\?seccion=ciclo&year=2026$/);
  await expect(
    page.getByRole('heading', { name: 'Ciclo SG-SST 2026', level: 1 }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('#ruta-sst')).toHaveCount(0);
  await expect(page.locator('.sst-route-stage-view')).toHaveCount(0);
  await expect(page.getByText('No se pudo cargar el ciclo SG-SST')).toHaveCount(0);

  await page.goto('/app/sst?seccion=dashboard&year=2026&componente=05', {
    waitUntil: 'domcontentloaded',
  });
  await expect(page).toHaveURL(
    /\/app\/sst\?seccion=mapa&year=2026&componente=05$/,
  );
  await expect(
    page.getByRole('heading', { name: /Componente 05 ·/ }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.sst-phva-table tbody tr')).toHaveCount(12);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el Mapa PHVA conserva la fuente de estándares y la botonera reemplaza al Dashboard', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=ciclo', { waitUntil: 'domcontentloaded' });
  await expect(
    page.getByRole('heading', { name: /Ciclo SG-SST \d{4}/, level: 1 }),
  ).toBeVisible({ timeout: 30_000 });
  await page
    .getByRole('navigation', { name: 'Componentes', exact: true })
    .getByRole('link', { name: 'PHVA', exact: true })
    .click();
  await expect(page).toHaveURL(/\/app\/sst\?seccion=mapa$/);
  await expect(
    page.getByRole('heading', {
      name: /Los 60 estándares por ciclo PHVA|Estándares aplicables por ciclo PHVA/,
    }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.sst-nav')).toBeVisible();
  await expect(
    page.locator('.sst-nav__component:not(.sst-nav__component--all)'),
  ).toHaveCount(10);
  await expect(page.locator('.sst-dashboard-component')).toHaveCount(0);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el estándar se abre incrustado en el mapa y vuelve sin pasar por el Dashboard', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=mapa&year=2026', {
    waitUntil: 'domcontentloaded',
  });
  await expect(
    page.getByRole('heading', {
      name: /Los 60 estándares por ciclo PHVA|Estándares aplicables por ciclo PHVA/,
    }),
  ).toBeVisible({ timeout: 30_000 });
  const nav = page.locator('.sst-nav');
  await expect(nav).toBeVisible();

  await page
    .locator('.sst-phva-table tbody tr')
    .filter({ hasText: '1.1.1' })
    .getByRole('link', { name: 'Abrir estándar' })
    .click();
  await expect(page).toHaveURL(
    /\/app\/sst\?seccion=estandares&estandar=1\.1\.1&year=2026/,
  );
  await expect(
    page.getByRole('heading', { name: 'Responsable del SG-SST' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole('tab', { name: 'Registro y evidencias' }),
  ).toHaveAttribute('aria-selected', 'true');
  await expect(nav).toBeVisible();
  await expect(nav.locator('.sst-nav__standard.is-active')).toContainText(
    '1.1.1',
  );
  await expect(page.getByRole('link', { name: /Volver al Dashboard/ })).toHaveCount(
    0,
  );

  await nav.locator('.sst-nav__back').click();
  await expect(page).toHaveURL(/\/app\/sst\?seccion=mapa&year=2026$/);
  await expect(
    page.getByRole('heading', {
      name: /Los 60 estándares por ciclo PHVA|Estándares aplicables por ciclo PHVA/,
    }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el componente de gestión 05 se explora desde la botonera y conserva el año', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=mapa&year=2026', {
    waitUntil: 'domcontentloaded',
  });
  await expect(page.locator('.sst-nav')).toBeVisible({ timeout: 30_000 });
  const nav = page.locator('.sst-nav');
  await nav
    .locator('.sst-nav__component')
    .filter({ has: page.locator('.sst-nav__component-num', { hasText: '05' }) })
    .click();
  await expect(page).toHaveURL(
    /\/app\/sst\?seccion=mapa&year=2026&componente=05$/,
  );
  await expect(
    page.getByRole('heading', { name: /Componente 05 ·/ }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.sst-nav__standard')).toHaveCount(12);
  await expect(page.locator('.sst-phva-table tbody tr')).toHaveCount(12);

  await nav.locator('.sst-nav__standard').filter({ hasText: '3.1.1' }).click();
  await expect(page).toHaveURL(/estandar=3\.1\.1/);
  await expect(page).toHaveURL(/year=2026/);
  await expect(
    page
      .getByRole('heading', {
        name: /Descripción sociodemográfica y diagnóstico de condiciones de salud/,
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });

  await nav.locator('.sst-nav__back').click();
  await expect(page).toHaveURL(
    /\/app\/sst\?seccion=mapa&year=2026&componente=05$/,
  );
  await expect(page.locator('.sst-phva-table tbody tr')).toHaveCount(12);
  await expect(
    nav.locator('.sst-nav__component[aria-pressed="true"]'),
  ).toHaveAttribute('title', /Componente 05/);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el módulo de afiliaciones abre la asignación de ARL', async ({ page }) => {
  await page.goto('/app/afiliaciones?action=arl', { waitUntil: 'networkidle' });
  await expect(
    page.getByRole('heading', { name: 'Asignar o cambiar ARL' }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.getByLabel('Colaborador *')).toBeVisible();
  await expect(page.getByLabel('ARL *')).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('las redirecciones de comunicación, casos y rendición siguen vigentes y Entorno saludable queda en Medicina laboral', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto('/app/sst/comunicacion', { waitUntil: 'networkidle' });
  await expect(
    page.getByRole('heading', { name: 'Canales de comunicación y casos' }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(
    page.getByRole('link', { name: 'Canales', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Casos', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', {
      name: 'Canales de comunicación y auto reporte',
    }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Reportes SST' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Casos por áreas' }),
  ).toHaveCount(0);

  await page.getByRole('link', { name: 'Casos', exact: true }).click();
  await expect(page).toHaveURL(
    /\/app\/sst\/comunicacion\?.*vista=casos/,
  );
  await expect(
    page.getByRole('heading', { name: 'Casos por áreas' }).first(),
  ).toBeVisible();
  await expect(page.locator('.sst-cases-toolbar')).toBeVisible();
  await expect(
    page.getByRole('heading', {
      name: 'Canales de comunicación y auto reporte',
    }),
  ).toHaveCount(0);

  await page.goto('/app/sst/casos?area=sst', { waitUntil: 'networkidle' });
  await expect(page).toHaveURL(
    /\/app\/sst\/comunicacion\?.*vista=casos/,
  );
  await expect(page).toHaveURL(/area=sst/);
  await expect(
    page.getByRole('heading', { name: 'Casos por áreas' }).first(),
  ).toBeVisible();

  await page.goto('/app/sst/salud?year=2026', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Entorno saludable' }).click();
  await expect(page).toHaveURL(/\/app\/sst\/salud\?.*seccion=entorno/);
  await expect(page).not.toHaveURL(/seccion=estandares/);
  await expect(
    page.locator('.healthy-env-workspace .panel-header h2'),
  ).toHaveText(
    'Agua potable, servicios sanitarios y disposición de basuras',
    { timeout: 30_000 },
  );
  await expect(
    page.getByRole('tab', { name: /Agua y saneamiento/ }),
  ).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: /Residuos/ })).toBeVisible();
  await expect(
    page.getByRole('tab', { name: /Estilos de vida/ }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);

  await page.goto('/app/sst/entorno-saludable?year=2026', {
    waitUntil: 'networkidle',
  });
  await expect(page).toHaveURL(/\/app\/sst\/salud\?.*seccion=entorno/);
  await expect(
    page.locator('.healthy-env-workspace .panel-header h2'),
  ).toHaveText(
    'Agua potable, servicios sanitarios y disposición de basuras',
    { timeout: 30_000 },
  );

  await page.goto('/app/sst/direccion/rendicion?year=2026', {
    waitUntil: 'networkidle',
  });
  await expect(page).toHaveURL(
    /\/app\/sst\/direccion\?.*seccion=rendicion/,
  );
  await expect(page).not.toHaveURL(/estandar=2\.6\.1/);
  await expect(
    page.getByRole('heading', { name: /Rendición de cuentas consolidada/ }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('Rendición de cuentas carga dentro de Dirección sin botones repetidos', async ({
  page,
}) => {
  await page.goto('/app/sst/direccion?year=2026');
  await expect(page).toHaveURL(/\/app\/sst\/direccion\?year=2026$/);
  await expect(
    page.getByRole('button', { name: 'Política del SG-SST' }),
  ).toHaveCount(1);
  await expect(page.getByRole('link', { name: /^Política/ })).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Rendición de cuentas' }),
  ).toHaveCount(1);
  await expect(
    page.getByRole('link', { name: 'Rendición de cuentas' }),
  ).toHaveCount(0);

  await page.getByRole('button', { name: 'Rendición de cuentas' }).click();
  await expect(page).toHaveURL(
    /\/app\/sst\/direccion\?.*seccion=rendicion/,
  );
  await expect(page).not.toHaveURL(/estandar=2\.6\.1/);
  await expect(
    page.getByRole('heading', { name: /Rendición de cuentas consolidada/ }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('Acta de rendición de cuentas')).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('emergencias muestra recursos y líneas de emergencia', async ({ page }) => {
  await page.goto('/app/sst/emergencias', { waitUntil: 'networkidle' });
  await expect(
    page.getByRole('heading', { name: 'Plan de emergencias y brigadas' }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(
    page.getByRole('heading', {
      name: 'Recursos y líneas para atender la emergencia',
    }),
  ).toBeVisible();
  await expect(page.getByText('Extintores', { exact: true })).toBeVisible();
  await expect(page.getByText('Botiquines', { exact: true })).toBeVisible();
  await expect(page.getByText('Camillas', { exact: true })).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Agregar línea' }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('EMO abre recomendaciones desde el consolidado', async ({ page }) => {
  await page.goto('/app/sst/salud?seccion=emo&tab=recommendations', {
    waitUntil: 'networkidle',
  });
  await expect(
    page.getByRole('heading', { name: 'Exámenes Médicos Ocupacionales' }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(
    page.getByRole('tab', { name: /Recomendaciones/ }),
  ).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByLabel('Buscar colaborador')).toBeVisible();
  await expect(page.getByLabel('Tipo de salida')).toBeVisible();
  await expect(page.getByLabel('Estado')).toBeVisible();
  await page.getByLabel('Buscar colaborador').fill('Natalia');
  await expect(
    page.locator('.table-wrap tbody tr').first(),
  ).toContainText('Natalia');
  await expect(
    page.getByRole('button', { name: 'Limpiar filtros' }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('EMO filtra exámenes con recomendaciones y restricciones', async ({
  page,
}) => {
  await page.goto('/app/sst/salud?seccion=emo', { waitUntil: 'networkidle' });
  await expect(
    page.getByRole('heading', { name: 'Exámenes Médicos Ocupacionales' }),
  ).toBeVisible({ timeout: 30_000 });

  const filterActions = page.locator('.emo-filter-actions');
  const recommendations = filterActions.getByRole('button', {
    name: 'Con recomendaciones',
  });
  const restrictions = filterActions.getByRole('button', {
    name: 'Con restricciones',
  });

  await expect(recommendations).toBeVisible();
  await expect(restrictions).toBeVisible();
  await recommendations.click();
  await expect(recommendations).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.alert--error')).toHaveCount(0);

  await restrictions.click();
  await expect(restrictions).toHaveAttribute('aria-pressed', 'true');
  await recommendations.click();
  await expect(recommendations).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('EMO busca por documento y elige un candidato en selección', async ({
  page,
}) => {
  await page.goto('/app/sst/salud?seccion=emo', { waitUntil: 'networkidle' });
  await expect(
    page.getByRole('heading', { name: 'Exámenes Médicos Ocupacionales' }),
  ).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Nuevo EMO' }).click();
  await expect(
    page.getByRole('heading', { name: 'Nuevo examen médico ocupacional' }),
  ).toBeVisible();

  const search = page.getByPlaceholder(
    'Escribe nombre o documento (mínimo 2 caracteres)',
  );
  await search.fill('30101002');
  const candidate = page.getByRole('option', { name: /Juan Salazar/ });
  await expect(candidate).toBeVisible({ timeout: 15_000 });
  await expect(candidate).toContainText('En selección');
  await candidate.click();

  await expect(
    page.getByText('No recibe aviso: aún no tiene cuenta'),
  ).toBeVisible();
  await expect(page.getByText(/Candidato en selección/)).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await expect(
    page.getByRole('heading', { name: 'Nuevo examen médico ocupacional' }),
  ).toBeHidden();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('EMO deja el listado a la vista sin bajar por el encabezado', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/app/sst/salud?seccion=emo', { waitUntil: 'networkidle' });
  await expect(
    page.getByRole('heading', { name: 'Exámenes Médicos Ocupacionales' }),
  ).toBeVisible({ timeout: 30_000 });
  const tableTop = await page
    .locator('.emo-page .table-wrap')
    .first()
    .evaluate((element) => element.getBoundingClientRect().top);
  expect(tableTop).toBeLessThan(800);
  await expect(page.getByLabel('Buscar trabajador')).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('los indicadores se sincronizan sin botones de precarga', { tag: '@auditoria-sst' }, async ({ page }) => {
  await page.goto('/app/sst?seccion=estandares&estandar=6.1.1&tab=registro', {
    waitUntil: 'networkidle',
  });
  await expect(
    page.getByRole('heading', { name: 'Definición de indicadores del SG-SST' }).first(),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('input[aria-label="Indicador"]')).toHaveCount(44);
  for (const name of [
    'Usar este mes en la matriz',
    'Cargar meses del año',
    'Cargar resultado anual',
    'Agregar ejemplo',
    'Quitar ejemplos',
  ]) {
    await expect(page.getByRole('button', { name })).toHaveCount(0);
  }
  await expect(page.locator('.matrix-editor__dirty')).toHaveCount(0);

  await page.goto('/app/sst?seccion=estandares&estandar=3.3.1&tab=registro', {
    waitUntil: 'networkidle',
  });
  await expect(
    page.getByRole('heading', { name: 'Medición de la frecuencia de accidentalidad' }).first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('input[aria-label="Periodo"]').first()).toHaveValue(/2026/);
  await expect(page.locator('.sst-indicator-result strong')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cargar meses del año' })).toHaveCount(0);

  await page.goto('/app/sst?seccion=mediciones', {
    waitUntil: 'networkidle',
  });
  await expect(
    page.getByRole('heading', { name: 'Indicadores 3.3: accidentalidad y ausentismo' }),
  ).toBeVisible({ timeout: 20_000 });
  const groups = page.getByRole('navigation', { name: 'Grupos de indicadores' });
  await page.getByRole('button', { name: 'Matriz anual', exact: true }).click();
  await groups.getByRole('button', { name: 'Estructura' }).click();
  await expect(page.locator('#estructura .measure-scroll tbody tr')).toHaveCount(11);
  await groups.getByRole('button', { name: 'Proceso', exact: true }).click();
  await expect(page.locator('#proceso .measure-scroll table[aria-label^="Indicadores de"] thead th:not(:first-child)')).toHaveCount(18);
  await expect(page.locator('#proceso')).not.toContainText('Por consolidar');
  await expect(page.locator('#proceso .sst-standard-link')).toHaveCount(18);
  const processLinks = await page
    .locator('#proceso .sst-standard-link')
    .evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('href') ?? ''),
    );
  expect(new Set(processLinks).size).toBe(18);
  await groups.getByRole('button', { name: 'Otros' }).click();
  await expect(page.locator('#resultado-decreto .measure-scroll table[aria-label^="Indicadores de"] thead th:not(:first-child)')).toHaveCount(9);
  await expect(page.locator('#resultado-decreto')).not.toContainText(
    'Por consolidar',
  );
  await expect(
    page.locator('#resultado-decreto .sst-standard-link'),
  ).toHaveCount(9);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('cada indicador de Mediciones abre su estándar fuente', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=mediciones&year=2026', {
    waitUntil: 'networkidle',
  });
  await expect(
    page.getByRole('heading', { name: 'Indicadores 3.3: accidentalidad y ausentismo' }),
  ).toBeVisible({ timeout: 30_000 });
  const standardHref = /\/app\/sst\?seccion=estandares&estandar=\d+\.\d+\.\d+(&|$)/;

  const groups = page.getByRole('navigation', { name: 'Grupos de indicadores' });
  await page.getByRole('button', { name: 'Matriz anual', exact: true }).click();
  await groups.getByRole('button', { name: 'Proceso', exact: true }).click();
  const processLinks = page.locator('#proceso .sst-standard-link');
  await expect(processLinks).toHaveCount(18);
  const processHrefs = await processLinks.evaluateAll((elements) =>
    elements.map((element) => element.getAttribute('href') ?? ''),
  );
  expect(new Set(processHrefs).size).toBe(18);
  expect(processHrefs.every((href) => standardHref.test(href))).toBe(true);

  await groups.getByRole('button', { name: 'Otros' }).click();
  const resultLinks = page.locator('#resultado-decreto .sst-standard-link');
  await expect(resultLinks).toHaveCount(9);
  const resultHrefs = await resultLinks.evaluateAll((elements) =>
    elements.map((element) => element.getAttribute('href') ?? ''),
  );
  expect(new Set(resultHrefs).size).toBe(9);

  await groups.getByRole('button', { name: 'Proceso', exact: true }).click();
  await processLinks.first().click();
  await expect(page).toHaveURL(
    /\/app\/sst\?seccion=estandares&estandar=\d\.\d+\.\d+&year=2026/,
  );
  await expect(page.locator('.sst-nav')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el Mapa PHVA abre los documentos exigidos del artículo 2.2.4.6.12', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto('/app/sst?seccion=mapa&year=2026', {
    waitUntil: 'domcontentloaded',
  });
  await expect(
    page.getByRole('heading', {
      name: /Los 60 estándares por ciclo PHVA|Estándares aplicables por ciclo PHVA/,
    }),
  ).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Documentos del SG-SST' }).click();
  const fullScreen = page.locator('.full-screen-view');
  await expect(fullScreen).toBeVisible();
  await expect(
    fullScreen.getByRole('heading', {
      level: 2,
      name: 'Documentos del SG-SST · Artículo 2.2.4.6.12',
    }),
  ).toBeVisible();
  await expect(fullScreen.locator('.sst-doc-card')).toHaveCount(16);
  await expect(fullScreen.locator('#documento-1')).toContainText(
    'Política y objetivos de SST firmados por el empleador',
  );
  await expect(fullScreen.locator('#documento-10')).toContainText(
    'Convocatoria, elección y conformación del COPASST o Vigía',
  );
  await expect(fullScreen.locator('#documento-16')).toContainText(
    'Evidencias de control de riesgos prioritarios',
  );
  await expect(fullScreen.locator('.sst-doc-summary')).toContainText('16');
  await expect(fullScreen.locator('.sst-doc-summary')).toContainText('Cumplen');
  await expect(
    fullScreen.locator('.sst-doc-card').first().locator('.badge'),
  ).toContainText(/Cumple|Parcial|Pendiente/);

  await expect(
    fullScreen.getByRole('heading', { name: 'Control documental y versiones' }),
  ).toBeVisible();
  const evidenceRows = fullScreen.getByRole('table', { name: 'Control de versiones' }).locator('tbody tr');
  await expect(evidenceRows.first()).toBeVisible({ timeout: 20_000 });
  for (const title of ['Acto de designación', 'Custodia de historias clínicas', 'Matriz de responsabilidades SST']) {
    await expect(evidenceRows.filter({ hasText: new RegExp(title, 'i') })).toBeVisible();
  }
  await expect(
    evidenceRows.filter({ hasText: 'Política de Seguridad y Salud en el Trabajo' }),
  ).toBeVisible();
  await expect(
    evidenceRows.filter({ hasText: 'Política de Seguridad' }).getByRole('button', { name: 'Abrir PDF' }),
  ).toBeVisible();

  await expect(
    fullScreen.getByRole('heading', { name: 'Actas de comités' }),
  ).toBeVisible();
  const actRows = fullScreen.locator('.sst-doc-acts-table tbody tr');
  await expect(actRows.first()).toBeVisible({ timeout: 20_000 });
  await expect(actRows.filter({ hasText: 'ACTA-COPASST-2026-002' })).toBeVisible();
  await expect(
    actRows.filter({ hasText: 'ACTA-COPASST-2026-VOTACION' }),
  ).toBeVisible();
  await expect(
    actRows.filter({ hasText: 'Acta generada · sin PDF firmado' }).first(),
  ).toBeVisible();
  await expect(fullScreen.locator('.sst-doc-acts-table a').first()).toBeVisible();

  await expect(
    fullScreen.getByRole('heading', {
      name: 'Notas legales del artículo 2.2.4.6.12',
    }),
  ).toBeVisible();
  await expect(
    fullScreen.getByRole('heading', { name: /Conservación de los documentos/ }),
  ).toBeVisible();
  await expect(fullScreen.locator('.sst-doc-retention-list li')).toHaveCount(5);
  await expect(fullScreen).toContainText('veinte (20) años');
  await expect(
    fullScreen.getByRole('link', { name: 'Volver al Mapa PHVA' }),
  ).toHaveAttribute('href', '/app/sst?seccion=mapa&year=2026');
  const links = await fullScreen
    .locator('.sst-documentary-view a[href]')
    .evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('href') ?? ''),
    );
  expect(new Set(links).size).toBe(links.length);
  await fullScreen.getByRole('button', { name: 'Volver', exact: true }).click();
  await expect(page.locator('.full-screen-view')).toHaveCount(0);
  await page.getByRole('button', { name: 'Documentos del SG-SST' }).click();
  await page
    .locator('.full-screen-view')
    .getByRole('link', { name: 'Volver al Mapa PHVA' })
    .click();
  await expect(page).toHaveURL(/\/app\/sst\?seccion=mapa&year=2026$/);
  await expect(
    page.getByRole('heading', {
      name: /Los 60 estándares por ciclo PHVA|Estándares aplicables por ciclo PHVA/,
    }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el Ciclo anual abre las alertas y vencimientos en pantalla completa', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto('/app/sst?seccion=ciclo&year=2026', {
    waitUntil: 'domcontentloaded',
  });
  await expect(
    page.getByRole('heading', { name: 'Ciclo SG-SST 2026', level: 1 }),
  ).toBeVisible({ timeout: 30_000 });
  const alertsButton = page.getByRole('button', {
    name: 'Alertas y vencimientos',
  });
  await expect(alertsButton).toBeVisible();
  await alertsButton.click();

  const fullScreen = page.locator('.full-screen-view');
  await expect(fullScreen).toBeVisible();
  await expect(
    fullScreen.getByRole('heading', {
      level: 2,
      name: 'Alertas y vencimientos del SG-SST',
    }),
  ).toBeVisible();
  const panel = fullScreen.locator('.sst-attention-view');
  await expect(panel.locator('.sst-attention-grid')).toBeVisible({
    timeout: 30_000,
  });
  await expect(panel.getByText('Cargando alertas y seguimiento…')).toHaveCount(
    0,
  );
  await expect(
    fullScreen.getByRole('link', { name: 'Volver al Ciclo SG-SST' }),
  ).toHaveAttribute('href', '/app/sst?seccion=ciclo&year=2026');

  const filters = panel.getByRole('group', {
    name: 'Filtrar alertas por severidad',
  });
  for (const label of ['Todas', 'Vencidas', 'Próximas', 'Pendientes']) {
    await expect(
      filters.getByRole('button', { name: new RegExp(`^${label} \\d+$`) }),
    ).toBeVisible();
  }
  await expect(filters.getByRole('button', { name: /^Todas/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  const alerts = panel.locator('.sst-alert-item');
  await expect(alerts).toHaveCount(8);
  const firstAlert = alerts.first();
  await expect(firstAlert).toHaveClass(/sst-alert-item--overdue/);
  await expect(firstAlert.locator('.badge').first()).toHaveText('Vencido');
  await expect(firstAlert.locator('.sst-alert-item__date')).toContainText(
    /Venció el \d{4}-\d{2}-\d{2}/,
  );
  const href = await firstAlert.locator('a.sst-standard-link').getAttribute('href');
  const target = new URL(href!, page.url());
  expect(target.pathname).toBe('/app/sst');
  expect(target.searchParams.get('seccion')).toBe('estandares');
  expect(target.searchParams.get('estandar')).toMatch(/^\d\.\d\.\d$/);
  expect(target.searchParams.get('tab')).toBe('registro');
  expect(target.searchParams.get('year')).toBe('2026');
  if (target.searchParams.has('accionTablero')) {
    expect(target.searchParams.get('accionTablero')).toMatch(/^[a-f0-9-]{36}$/);
  } else {
    expect(target.searchParams.get('section')).toMatch(/^alerta-/);
  }
  await expect(firstAlert.locator('a')).toHaveCount(1);

  const showAll = panel.getByRole('button', {
    name: /^Ver todas \(\d+\)$/,
  });
  await expect(showAll).toBeVisible();
  const totalAlerts = Number(
    (await showAll.textContent())?.match(/\((\d+)\)/)?.[1] ?? 0,
  );
  expect(totalAlerts).toBeGreaterThan(8);
  await showAll.click();
  await expect(alerts).toHaveCount(totalAlerts);
  await expect(
    panel.getByRole('button', { name: 'Mostrar menos' }),
  ).toHaveAttribute('aria-expanded', 'true');

  const actionAlert = alerts.filter({ hasText: 'Acción preventiva · Montacargas' });
  await expect(actionAlert).toContainText('Sin responsable informado');
  await expect(actionAlert.getByRole('link')).toHaveAttribute(
    'href', /estandar=7\.1\.1&tab=registro&year=2026&accionTablero=[a-f0-9-]{36}$/,
  );
  const controlAlert = alerts.filter({ hasText: 'Controles' }).first();
  await expect(controlAlert).toContainText(/Coordinador SST|Jefe de área/);
  await expect(controlAlert.getByRole('link')).toHaveAttribute(
    'href', /^\/app\/sst\/riesgos\?seccion=gtc45&anteriores=1&year=2026&revisionRiesgo=[a-f0-9-]{36}$/,
  );
  await expect(
    panel
      .locator('.sst-alert-item')
      .filter({ hasText: /Curso de 50 horas: \d+ persona/ }),
  ).toContainText('Abrir estándar 1.2.3');

  await filters.getByRole('button', { name: /^Vencidas/ }).click();
  await expect(
    filters.getByRole('button', { name: /^Vencidas/ }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(
    panel.locator('.sst-alert-item:not(.sst-alert-item--overdue)'),
  ).toHaveCount(0);
  expect(await alerts.count()).toBeGreaterThan(0);

  await filters.getByRole('button', { name: /^Pendientes/ }).click();
  await expect(
    panel.locator('.sst-alert-item:not(.sst-alert-item--pending)'),
  ).toHaveCount(0);
  expect(await alerts.count()).toBeGreaterThan(0);
  // La bandeja se vuelve a paginar al cambiar de filtro.
  await showAll.click();
  await expect(
    panel
      .locator('.sst-alert-item')
      .filter({ hasText: /Curso de 50 horas: \d+ persona/ }),
  ).toBeVisible();

  await filters.getByRole('button', { name: /^Todas/ }).click();
  await expect(alerts).toHaveCount(8);

  const cards = panel.locator('.sst-attention-card');
  await expect(cards.nth(1)).toContainText(
    'Plan, acciones, auditoría y revisión',
  );
  await expect(cards.nth(1)).toContainText('recomendaciones abiertas');
  await expect(cards.nth(1)).toContainText('Revisión alta dirección');
  await expect(
    cards.nth(1).getByRole('link', { name: 'Plan Anual 2.4.1' }),
  ).toHaveAttribute(
    'href',
    '/app/sst?seccion=estandares&estandar=2.4.1&year=2026&tab=registro&section=alertas-plan',
  );
  await expect(cards.nth(2)).toContainText('Riesgos críticos y controles');
  await expect(cards.nth(2)).toContainText('Controles verificados');
  await expect(cards.nth(2).locator('.sst-risk-list li').first()).toContainText(
    /Intolerable|Importante/,
  );
  await expect(cards.nth(2).locator('.sst-risk-list li').first()).toContainText(
    /pendientes|verificado/,
  );
  await expect(
    cards.nth(2).getByRole('link', { name: 'Controles 4.2.1' }),
  ).toHaveAttribute(
    'href',
    '/app/sst?seccion=estandares&estandar=4.2.1&year=2026&tab=registro&section=alertas-controles',
  );

  const panelLinks = await panel
    .locator('a[href]')
    .evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('href') ?? ''),
    );
  expect(new Set(panelLinks).size).toBe(panelLinks.length);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(panel.locator('.sst-attention-grid')).toBeVisible();
  const attentionOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(attentionOverflow).toBeLessThanOrEqual(1);
  await page.setViewportSize({ width: 1440, height: 1000 });

  await fullScreen.getByRole('button', { name: 'Volver', exact: true }).click();
  await expect(page.locator('.full-screen-view')).toHaveCount(0);
  await expect(
    page.getByRole('heading', { name: 'Ciclo SG-SST 2026', level: 1 }),
  ).toBeVisible({ timeout: 30_000 });
  await alertsButton.click();
  await expect(fullScreen).toBeVisible();
  await expect(panel.locator('.sst-attention-grid')).toBeVisible({
    timeout: 30_000,
  });
  await cards
    .nth(1)
    .getByRole('link', { name: 'Plan Anual 2.4.1' })
    .click();
  await expect(page).toHaveURL(
    /\/app\/sst\?seccion=estandares&estandar=2\.4\.1&year=2026&tab=registro&section=alertas-plan$/,
  );
  await expect(
    page.getByRole('heading', { name: 'Plan Anual de Trabajo' }).first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.sst-nav__standard.is-active')).toContainText(
    '2.4.1',
  );
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el Mapa PHVA abre el Glosario SST en pantalla completa', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto('/app/sst?seccion=mapa&year=2026', {
    waitUntil: 'domcontentloaded',
  });
  await expect(
    page.getByRole('heading', {
      name: /Los 60 estándares por ciclo PHVA|Estándares aplicables por ciclo PHVA/,
    }),
  ).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Glosario SST' }).click();
  const fullScreen = page.locator('.full-screen-view');
  await expect(fullScreen).toBeVisible();
  await expect(
    fullScreen.getByRole('heading', { level: 2, name: 'Glosario SST' }),
  ).toBeVisible();
  await expect(
    fullScreen.getByRole('link', { name: 'Volver al Mapa PHVA' }),
  ).toHaveAttribute('href', '/app/sst?seccion=mapa&year=2026');

  const cards = fullScreen.locator('.sst-glossary-card');
  await expect(cards).toHaveCount(37);
  await expect(fullScreen.locator('.sst-glossary-toolbar__note')).toContainText(
    '36 definiciones del artículo 2.2.4.6.2',
  );
  await expect(fullScreen.locator('.sst-glossary-toolbar__note')).toContainText(
    'artículo 2.2.4.6.4',
  );
  await expect(fullScreen.getByRole('status')).toContainText(
    '37 de 37 definiciones',
  );

  const search = fullScreen.getByLabel('Buscar definición');
  await search.fill('acción correctiva');
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('Acción correctiva');
  await expect(fullScreen.getByRole('status')).toContainText(
    'búsqueda “acción correctiva”',
  );
  const actionCard = fullScreen.locator('#accion-correctiva');
  await expect(
    actionCard.getByRole('link', { name: '7.1.1' }),
  ).toHaveAttribute(
    'href',
    '/app/sst?seccion=estandares&estandar=7.1.1&year=2026&tab=registro&section=glosario-accion-correctiva',
  );
  await fullScreen.getByRole('button', { name: 'Limpiar filtros' }).click();
  await expect(cards).toHaveCount(37);

  const letterNav = fullScreen.getByRole('navigation', {
    name: 'Filtrar definiciones por letra inicial',
  });
  await letterNav.getByRole('button', { name: 'V', exact: true }).click();
  await expect(cards).toHaveCount(2);
  await expect(
    letterNav.getByRole('button', { name: 'V', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(cards.first()).toContainText('Valoración del riesgo');
  await letterNav.getByRole('button', { name: 'Todas', exact: true }).click();

  const groupNav = fullScreen.getByRole('navigation', {
    name: 'Filtrar definiciones por grupo temático',
  });
  await groupNav
    .getByRole('button', { name: /^Riesgos, peligros y valoración/ })
    .click();
  await expect(cards).toHaveCount(11);
  await expect(fullScreen.getByRole('status')).toContainText(
    'Riesgos, peligros y valoración',
  );
  await groupNav.getByRole('button', { name: /^Todos \(37\)$/ }).click();
  await expect(cards).toHaveCount(37);

  const glossaryLinks = await fullScreen
    .locator('.sst-glossary-view a[href]')
    .evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('href') ?? ''),
    );
  expect(new Set(glossaryLinks).size).toBe(glossaryLinks.length);

  await page.setViewportSize({ width: 390, height: 844 });
  const mobileOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(mobileOverflow).toBeLessThanOrEqual(1);

  await fullScreen.getByRole('link', { name: 'Volver al Mapa PHVA' }).click();
  await expect(page.locator('.full-screen-view')).toHaveCount(0);
  await expect(page).toHaveURL(/\/app\/sst\?seccion=mapa&year=2026$/);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el Diseño SG-SST muestra responsabilidades por perfil y sus estándares', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto('/app/sst?seccion=diseno&year=2026', {
    waitUntil: 'domcontentloaded',
  });
  await expect(
    page.getByRole('heading', { name: 'Diseñar SG-SST 2026', level: 1 }),
  ).toBeVisible({ timeout: 30_000 });
  await page
    .locator('.eco-stepper')
    .getByRole('button', { name: /Dirección y RACI/ })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Matriz de responsabilidades' }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Responsabilidades por perfil (Cap. 6)' })
    .click();
  const fullScreen = page.locator('.full-screen-view');
  await expect(fullScreen).toBeVisible();
  await expect(
    fullScreen.getByRole('heading', {
      level: 2,
      name: 'Responsabilidades por perfil · SG-SST',
    }),
  ).toBeVisible();
  await expect(
    fullScreen.getByRole('link', { name: 'Volver al Diseño SG-SST' }),
  ).toHaveAttribute('href', '/app/sst?seccion=diseno&year=2026');

  const tabs = fullScreen.getByRole('tablist', {
    name: 'Perfiles de responsabilidad SST',
  });
  await expect(tabs.getByRole('tab')).toHaveCount(8);
  await expect(tabs.getByRole('tab')).toHaveText([
    'Empleador',
    'Alta dirección',
    'Responsable SST',
    'Trabajadores',
    'COPASST / Vigía',
    'ARL',
    'Contratistas y proveedores',
    'Servicios SST / médico',
  ]);
  const employerTab = tabs.getByRole('tab', { name: 'Empleador' });
  await expect(employerTab).toHaveAttribute('aria-selected', 'true');
  const panel = fullScreen.getByRole('tabpanel');
  await expect(panel).toContainText('Empleador o contratante');
  await expect(panel).toContainText('Base legal: Decreto 1072 de 2015');
  await expect(panel.locator('.sst-role-list > li')).toHaveCount(14);
  const firstStandard = panel.locator('.sst-role-item__standards a').first();
  await expect(firstStandard).toHaveText('1.1.1');
  await expect(firstStandard).toHaveAttribute(
    'href',
    '/app/sst?seccion=estandares&estandar=1.1.1&year=2026&tab=registro&section=perfil-empleador-0',
  );

  await employerTab.focus();
  await page.keyboard.press('ArrowRight');
  const managementTab = tabs.getByRole('tab', { name: 'Alta dirección' });
  await expect(managementTab).toHaveAttribute('aria-selected', 'true');
  await expect(managementTab).toBeFocused();
  await expect(panel).toContainText('Art. 2.2.4.6.31');
  await page.keyboard.press('End');
  await expect(
    tabs.getByRole('tab', { name: 'Servicios SST / médico' }),
  ).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Home');
  await expect(employerTab).toHaveAttribute('aria-selected', 'true');

  await tabs.getByRole('tab', { name: 'ARL' }).click();
  await expect(panel).toContainText('Administradora de Riesgos Laborales (ARL)');
  await expect(
    panel.locator('.sst-role-item__standards a').filter({ hasText: '1.1.7' }).first(),
  ).toBeVisible();

  const roleLinks = await fullScreen
    .locator('.sst-roles-view a[href]')
    .evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('href') ?? ''),
    );
  expect(new Set(roleLinks).size).toBe(roleLinks.length);

  await page.setViewportSize({ width: 390, height: 844 });
  const mobileOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(mobileOverflow).toBeLessThanOrEqual(1);

  await fullScreen.getByRole('button', { name: 'Volver', exact: true }).click();
  await expect(page.locator('.full-screen-view')).toHaveCount(0);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el espacio de estándares no desborda en móvil', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/app/sst?seccion=ciclo', { waitUntil: 'domcontentloaded' });
  await expect(
    page.getByRole('heading', { name: /Ciclo SG-SST \d{4}/, level: 1 }),
  ).toBeVisible({ timeout: 30_000 });
  let overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);

  await page.goto('/app/sst?seccion=mapa&year=2026', {
    waitUntil: 'domcontentloaded',
  });
  await expect(page.locator('.sst-nav')).toBeVisible({ timeout: 30_000 });
  overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});
