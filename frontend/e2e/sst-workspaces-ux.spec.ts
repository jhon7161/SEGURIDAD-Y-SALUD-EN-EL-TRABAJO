import { eppTab } from './epp-url';
import { expect, test } from './fixtures';

test('higiene: las tarjetas abren el detalle y las áreas muestran su ficha', async ({
  page,
}) => {
  await page.goto('/app/sst/riesgos?seccion=higiene', { waitUntil: 'networkidle' });
  await expect(
    page.getByRole('heading', { name: 'Higiene ocupacional y caracterización de áreas' }),
  ).toBeVisible({ timeout: 20_000 });

  const cards = page.locator('.hygiene-chart-card');
  await expect(cards.first()).toBeVisible();
  expect(await cards.count()).toBeGreaterThan(0);
  await cards.first().click();
  await expect(page.locator('.hygiene-chart-detail')).toBeVisible();
  await expect(page.locator('.hygiene-chart-detail table')).toBeVisible();
  await page
    .locator('.full-screen-view')
    .getByRole('button', { name: 'Volver' })
    .first()
    .click();
  await expect(page.locator('.hygiene-chart-detail')).toHaveCount(0);

  await page.getByRole('button', { name: 'Áreas y evidencia' }).click();
  await expect(page.getByRole('button', { name: 'Ver ficha' }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Ver ficha' }).first().click();
  await expect(page.locator('.full-screen-view')).toContainText(
    'Descripción del proceso',
  );
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('EPP: entregas con filtros y acceso directo al terminal', async ({ page }) => {
  await page.goto('/app/sst/operacion/epp?tab=deliveries', {
    waitUntil: 'networkidle',
  });
  await expect(
    page.getByRole('heading', { name: 'EPP', exact: true }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('button', { name: 'Entregas', exact: true })).toBeVisible();
  await expect(
    page.getByLabel('Buscar trabajador o comprobante'),
  ).toBeVisible();
  await expect(page.getByLabel('Mes')).toBeVisible();
  await expect(page.getByLabel('Año')).toBeVisible();
  await expect(page.getByLabel('Área')).toBeVisible();
  await expect(page.getByLabel('Cargo')).toBeVisible();

  const workerLink = page
    .locator('.data-table .table-link')
    .filter({ hasText: 'Paola' })
    .first();
  await expect(workerLink).toBeVisible();
  await workerLink.click();
  await expect(page).toHaveURL(/\/app\/colaboradores\?colaborador=.+#epp-history$/);
  await expect(
    page.getByRole('heading', { name: 'Historial de EPP' }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(
    page.getByRole('columnheader', { name: 'EPP entregado' }),
  ).toBeVisible();
  const firstHistoryItem = page
    .locator('.employee-epp-history .epp-history-items li')
    .first();
  await expect(firstHistoryItem).toBeVisible();
  await expect(firstHistoryItem).not.toHaveText('Sin ítems');

  await page.goto('/app/sst?seccion=estandares&estandar=4.2.6&tab=registro', {
    waitUntil: 'networkidle',
  });
  await expect(
    page.getByRole('link', { name: 'Entregar EPP' }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Inspecciones de EPP' }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('EMO: filtra por área, cargo, fecha y diagnóstico, y compara hallazgos', async ({
  page,
}) => {
  await page.goto('/app/sst/salud?seccion=emo', { waitUntil: 'networkidle' });
  await expect(
    page.getByRole('heading', { name: 'Exámenes Médicos Ocupacionales' }),
  ).toBeVisible({ timeout: 20_000 });

  const healthNav = page.locator('.emo-module-nav');
  const relocationLink = healthNav.getByRole('link', {
    name: 'Reubicaciones',
  });
  const profesiogramLink = healthNav.getByRole('link', {
    name: 'Profesiograma',
  });
  await expect(healthNav.getByRole('link', { name: 'SVE' })).toHaveCount(0);
  const epiNav = page.getByRole('navigation', {
    name: 'Secciones de vigilancia epidemiológica',
  });
  await expect(epiNav.getByRole('link', { name: 'Vigilancia' })).toHaveAttribute(
    'href',
    '/app/sst/salud?seccion=sve',
  );
  await expect(relocationLink).toHaveAttribute(
    'href',
    '/app/sst/salud?seccion=reubicaciones',
  );
  await expect(profesiogramLink).toHaveAttribute(
    'href',
    '/app/sst/salud?seccion=profesiograma',
  );
  const [relocationBox, profesiogramBox] = await Promise.all([
    relocationLink.boundingBox(),
    profesiogramLink.boundingBox(),
  ]);
  expect(relocationBox?.y).toBe(profesiogramBox?.y);

  await expect(page.getByLabel('Área')).toBeVisible();
  await expect(page.getByLabel('Cargo')).toBeVisible();
  await expect(page.getByLabel('Desde')).toBeVisible();
  await expect(page.getByLabel('Hasta')).toBeVisible();
  await expect(page.getByLabel('Diagnóstico o hallazgo')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Comparación por diagnóstico o hallazgo' }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('mediciones: la estructura muestra avance, responsables y evidencia', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=mediciones#estructura', {
    waitUntil: 'networkidle',
  });
  const section = page.locator('#estructura');
  await expect(section).toBeVisible({ timeout: 20_000 });
  await expect(
    section.getByRole('heading', { name: 'Indicadores de estructura' }),
  ).toBeVisible();
  await expect(section.getByText('Cumplen').first()).toBeVisible();
  await expect(
    section.getByRole('button', { name: 'Exportar estructura CSV' }),
  ).toBeVisible();
  const progress = section.getByRole('progressbar', { name: 'Cumplimiento de estructura' });
  await expect(progress).toBeVisible();
  await expect(progress).toHaveAttribute('max', '100');
  await expect(progress).toHaveAttribute('value', /^\d+(\.\d+)?$/);
  await section.getByRole('button', { name: 'Matriz anual', exact: true }).click();
  await expect(section.getByRole('columnheader', { name: 'Responsable' })).toBeVisible();
  await expect(
    section.getByRole('columnheader', { name: 'Última evaluación' }),
  ).toBeVisible();
  await expect(section.getByRole('table', { name: 'Estructura anual' })).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('indicadores 3.3 filtran por mes y muestran SOAT, licencias y calamidad', { tag: '@operacion-demo' }, async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=mediciones&year=2026', {
    waitUntil: 'networkidle',
  });
  await expect(
    page.getByRole('heading', {
      name: 'Indicadores 3.3: accidentalidad y ausentismo',
    }),
  ).toBeVisible({ timeout: 20_000 });
  const monthSelect = page.getByLabel('Periodo mensual');
  await expect(monthSelect).toBeVisible();
  await monthSelect.selectOption('11');
  await expect(page).toHaveURL(/year=2026&mes=11/);
  await expect(monthSelect).toHaveValue('11');
  await expect(page.getByText('Mensual · noviembre de 2026').first()).toBeVisible();
  await expect(page.locator('.measure-cards [data-indicator="3.3.6"] > strong')).toHaveText('6,25 %');
  await expect(
    page.getByRole('columnheader', { name: 'Casos SOAT' }),
  ).toBeVisible();
  await expect(
    page.getByRole('columnheader', { name: 'Licencias' }),
  ).toBeVisible();
  await expect(
    page.getByRole('columnheader', { name: 'Calamidad' }),
  ).toBeVisible();
  await expect(page.getByText('Anual · 2026').first()).toBeVisible();
  await monthSelect.selectOption('todo');
  await expect(page).toHaveURL(/year=2026&mes=todo/);
  await expect(monthSelect).toHaveValue('todo');
  const cards = page.locator('.measure-cards');
  await expect(cards.locator('[data-indicator="3.3.1"] > strong')).toHaveText('14,29 %');
  await expect(cards.locator('[data-indicator="3.3.2"] > strong')).toHaveText('47,62 %');
  const disease = cards.locator('[data-indicator="3.3.4"]');
  await disease.getByText('Ver cálculo').click();
  await expect(disease.getByText(/28\.571,43 por cada 100\.000/)).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('la población adicional para indicadores se guarda sin crear usuarios', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=mediciones&year=2026', {
    waitUntil: 'networkidle',
  });
  const panel = page.locator('.sst-population-panel');
  await expect(panel).toBeVisible({ timeout: 20_000 });
  await expect(
    panel.getByRole('heading', { name: 'Población adicional para indicadores' }),
  ).toBeVisible();
  const fields = [
    'Trabajadores independientes',
    'Trabajadores cooperados',
    'Estudiantes',
    'Trabajadores en misión',
    'Contratistas',
  ];
  const active = panel.locator('.stat-value').first();
  await expect(active).toHaveText(/^\d+$/);
  const base = Number(await active.innerText());
  expect(base).toBeGreaterThan(0);
  const save = panel.getByRole('button', { name: 'Guardar población' });
  const students = panel.getByLabel('Estudiantes', { exact: true });
  await students.fill('2.5');
  await expect(save).toBeDisabled();
  await students.fill('1000001');
  await expect(save).toBeDisabled();
  for (const label of fields) {
    await panel.getByLabel(label, { exact: true }).fill('1');
  }
  await panel.getByRole('button', { name: 'Guardar población' }).click();
  await expect(panel.getByText(/Población adicional guardada/)).toBeVisible({
    timeout: 20_000,
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(students).toHaveValue('1');
  await expect(active).toHaveText(String(base));
  await expect(panel.locator('.stat-value').nth(2)).toHaveText(String(base + 5));
  for (const label of fields) {
    await panel.getByLabel(label, { exact: true }).fill('0');
  }
  await panel.getByRole('button', { name: 'Guardar población' }).click();
  await expect(panel.getByText(/Población adicional guardada/)).toBeVisible({
    timeout: 20_000,
  });
  await expect(panel.locator('.stat-value').nth(2)).toHaveText(String(base));
  await expect(active).toHaveText(String(base));
  await students.fill('42');
  const year = page.locator('.measure-tools label.field').filter({ hasText: 'Vigencia' }).locator('select');
  await year.selectOption('2025');
  await expect(page).toHaveURL(/year=2025/);
  await expect(students).toHaveValue('0', { timeout: 20_000 });
  await expect(panel.getByText(/Población adicional guardada/)).toHaveCount(0);
  await year.selectOption('2026');
  await expect(students).toHaveValue('0', { timeout: 20_000 });
  await expect(panel.locator('.stat-value').nth(2)).toHaveText(String(base));
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('la página de requisitos condicionales muestra PESV, industrias mayores, UPA y acreditación', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=condicionales&year=2026', {
    waitUntil: 'domcontentloaded',
  });
  await expect(
    page.getByRole('heading', { name: 'Requisitos condicionales del SG-SST' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole('link', { name: 'Abrir módulo PESV' }),
  ).toHaveAttribute('href', '/app/pesv?year=2026');
  for (const title of [
    'Prevención de accidentes en industrias mayores',
    'Unidades de producción agropecuaria (UPA)',
    'Acreditación en Seguridad y Salud en el Trabajo',
  ]) {
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
  }
  await expect(
    page.getByRole('heading', { name: 'Plan Estratégico de Seguridad Vial (PESV)' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('link', { name: 'Volver al Ciclo SG-SST' }),
  ).toHaveAttribute('href', '/app/sst?seccion=ciclo&year=2026');
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('EPP incluye la lista de tallas y dotación', async ({ page }) => {
  await page.goto('/app/sst/operacion/epp?tab=sizes', {
    waitUntil: 'networkidle',
  });
  await expect(
    page.getByRole('heading', {
      name: 'EPP',
      exact: true,
    }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole('heading', { name: 'Lista de tallas y dotación' }),
  ).toBeVisible();
  await expect(
    page.getByRole('columnheader', { name: 'Camisa' }),
  ).toBeVisible();
  await expect(
    page.getByPlaceholder('Nombre o documento'),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
  await expect(
    page.getByRole('link', { name: 'Tallas y dotación' }),
  ).toHaveCount(0);

  await page.getByRole('button', { name: 'Inventario', exact: true }).click();
  await page.getByRole('button', { name: 'Lista de tallas y dotación' }).click();
  await expect(
    page.getByRole('heading', { name: 'Lista de tallas y dotación' }),
  ).toBeVisible();

  await page.goto('/app/tallas', { waitUntil: 'networkidle' });
  await expect(page).toHaveURL(eppTab('sizes'));
  await expect(
    page.getByRole('heading', { name: 'Lista de tallas y dotación' }),
  ).toBeVisible();

  await page.goto('/app/sst/salud?seccion=sociodemografico', {
    waitUntil: 'networkidle',
  });
  await expect(
    page.getByRole('heading', { name: 'Perfil sociodemográfico y tallas' }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Lista de tallas' }),
  ).toHaveCount(0);
});

test('EPP especial: Inspección a EPP abre el historial del serial', async ({
  page,
}) => {
  await page.goto('/app/sst/operacion/epp?tab=special', {
    waitUntil: 'networkidle',
  });
  await expect(
    page.getByRole('heading', {
      name: 'EPP',
      exact: true,
    }),
  ).toBeVisible({ timeout: 20_000 });

  const firstRow = page.locator('.epp-special-row').first();
  await expect(firstRow).toBeVisible({ timeout: 20_000 });
  const eppName = (await firstRow.locator('.table-link').innerText()).trim();
  const serial = (
    await firstRow.locator('.table-secondary').first().innerText()
  )
    .split(' · ')[0]
    .trim();

  await expect(
    page.getByRole('button', { name: 'Hoja de vida' }),
  ).toHaveCount(0);
  await page
    .getByRole('button', { name: 'Inspección a EPP' })
    .first()
    .click();

  await expect(
    page.getByRole('heading', { name: `Inspecciones de ${eppName}` }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole('heading', { name: 'Historial de inspecciones' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByText(`Solo se muestran las inspecciones de`),
  ).toBeVisible();
  await expect(page.getByText(serial).first()).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);

  await page
    .locator('.full-screen-view')
    .getByRole('button', { name: 'Volver' })
    .click();
  await expect(
    page.getByRole('heading', { name: `Inspecciones de ${eppName}` }),
  ).toHaveCount(0);
  await firstRow.locator('td').nth(1).click();
  await expect(
    page.getByRole('heading', { name: `Inspecciones de ${eppName}` }),
  ).toBeVisible({ timeout: 20_000 });
});

test('EMO: las nueve acciones de salud ocupacional quedan en una fila', async ({
  page,
}) => {
  await page.goto('/app/sst/salud?seccion=emo', { waitUntil: 'networkidle' });
  await expect(
    page.getByRole('heading', { name: /Ex.menes M.dicos Ocupacionales/ }),
  ).toBeVisible({ timeout: 20_000 });

  const actions = page.locator('.emo-action-bar > *');
  await expect(actions).toHaveCount(9);
  const boxes = await actions.evaluateAll((elements) =>
    elements.map((element) => Math.round(element.getBoundingClientRect().top)),
  );
  expect(new Set(boxes).size).toBe(1);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('Inspecciones: sin boton de EPP y con kits de derrames', async ({
  page,
}) => {
  await page.goto('/app/sst/inspecciones', { waitUntil: 'networkidle' });
  await expect(
    page.getByRole('heading', { name: 'Inspecciones del mes' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('link', { name: 'Entregar EPP' })).toHaveCount(0);
  await expect(
    page.getByRole('tab', { name: /Kits de derrames/ }),
  ).toBeVisible();
  await page.getByRole('tab', { name: /Kits de derrames/ }).click();
  await expect(
    page.getByRole('heading', { name: /Inspecci.n de kits de derrames/ }).first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole('button', { name: /Nuevo kit de derrames/ }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('Alto riesgo: muestra alertas de higiene con registro mensual', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=1.1.5', {
    waitUntil: 'networkidle',
  });
  await expect(
    page.getByText('Alertas de higiene y registro mensual'),
  ).toBeVisible({ timeout: 30_000 });
  await expect(
    page.getByRole('columnheader', { name: 'Registro mensual' }),
  ).toBeVisible();
  await expect(
    page.getByText('Alertas de higiene del periodo'),
  ).toBeVisible();
});

test('Comites: reunion, acta, capacitacion e inspeccion en un solo panel', async ({
  page,
}) => {
  await page.goto('/app/comites', { waitUntil: 'networkidle' });
  await expect(page.getByText(/Operaci.n del comit./)).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByText('Cumplimiento de reuniones')).toBeVisible();
  const conformationButton = page
    .locator('.panel-header')
    .getByRole('button', {
      name: 'Mostrar u ocultar conformación y elecciones',
    });
  await expect(conformationButton).toBeVisible();
  await expect(page.getByText(/ruta de conformaci.n/i)).toHaveCount(0);
  await conformationButton.click();
  await expect(page.getByText(/ruta de conformaci.n/i)).toBeVisible();
  await conformationButton.click();
  await expect(page.getByText(/ruta de conformaci.n/i)).toHaveCount(0);
  const headerMeeting = page
    .locator('.committee-operations-top')
    .getByRole('button', { name: /Registrar reuni.n/ });
  await expect(headerMeeting).toBeVisible();
  await headerMeeting.click();
  await expect(page.locator('.full-screen-view')).toContainText(
    /Orden del d.a/,
  );
  await page
    .locator('.full-screen-view')
    .getByRole('button', { name: 'Volver' })
    .first()
    .click();
  await expect(page.locator('.full-screen-view')).toHaveCount(0);
  await expect(page.getByText('Reuniones y actas')).toBeVisible();
  await expect(page.getByRole('tab', { name: /Capacitaci.n/ })).toBeVisible();
  await expect(page.getByRole('tab', { name: /Inspecciones/ })).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('Comites: COPASST y Convivencia comparten botones en Comit. y elecciones', { tag: '@operacion-demo' }, async ({
  page,
}) => {
  for (const section of ['copasst', 'convivencia']) {
    await page.goto(`/app/comites?seccion=${section}&vista=comite`, {
      waitUntil: 'networkidle',
    });
    await expect(
      page.getByRole('tab', { name: /Reuniones y actas/ }),
    ).toBeVisible();
    await expect(
      page.getByRole('tab', { name: /Capacitaci.n/ }),
    ).toBeVisible();
    await expect(page.getByRole('tab', { name: /Inspecciones/ })).toBeVisible();
    await expect(
      page.locator('.committee-operations-top').getByRole('button', {
        name: /Registrar reuni.n/,
      }),
    ).toBeVisible();
    const subnav = page.locator('.module-tabs').nth(1);
    await expect(subnav.getByRole('button')).toHaveCount(2);
    await expect(
      subnav.getByRole('button', { name: /Comit. y elecciones/ }),
    ).toHaveAttribute('aria-current', 'page');
    await expect(
      page.locator('.panel-header').getByRole('button', {
        name: 'Mostrar u ocultar conformación y elecciones',
      }),
    ).toBeVisible();
    await expect(page.locator('.alert--error')).toHaveCount(0);
  }
});

test('Induccion: lista de personas certificadas y su certificado', async ({
  page,
}) => {
  await page.goto('/app/sst/personas/induccion', { waitUntil: 'networkidle' });
  await expect(
    page.getByRole('heading', { name: /Personas con inducci.n o reinducci.n/ }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(
    page.getByRole('columnheader', { name: 'Certificado' }),
  ).toBeVisible();
  const rows = page.locator('.form-section .data-table tbody tr');
  expect(await rows.count()).toBeGreaterThan(0);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el componente 09 agrupa compras, proveedores y gestión del cambio en el mapa', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=mapa&year=2026&componente=09', {
    waitUntil: 'domcontentloaded',
  });
  await expect(
    page.getByRole('heading', {
      name: /Componente 09 · Contratistas, compras y cambios/,
    }),
  ).toBeVisible({ timeout: 30_000 });
  const nav = page.locator('.sst-nav');
  await expect(
    nav.locator('.sst-nav__component[aria-pressed="true"]'),
  ).toHaveAttribute('title', /Componente 09/);
  await expect(nav.locator('.sst-nav__standard')).toHaveCount(3);
  const rows = page.locator('.sst-phva-table tbody tr');
  await expect(rows).toHaveCount(3);
  await expect(
    rows.filter({ hasText: '2.9.1' }).getByRole('link', { name: 'Abrir estándar' }),
  ).toHaveAttribute('href', /estandar=2\.9\.1/);
  await expect(
    rows.filter({ hasText: '2.10.1' }).getByRole('link', { name: 'Abrir estándar' }),
  ).toHaveAttribute('href', /estandar=2\.10\.1/);
  await expect(
    rows.filter({ hasText: '2.11.1' }).getByRole('link', { name: 'Abrir estándar' }),
  ).toHaveAttribute('href', /estandar=2\.11\.1/);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el componente 03 abre inducción desde el estándar 1.2.2', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=mapa&year=2026&componente=03', {
    waitUntil: 'domcontentloaded',
  });
  await expect(
    page.getByRole('heading', {
      name: /Componente 03 · Capacitación y competencias/,
    }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.sst-nav__standard')).toHaveCount(2);
  await page
    .locator('.sst-phva-table tbody tr')
    .filter({ hasText: '1.2.2' })
    .getByRole('link', { name: 'Abrir estándar' })
    .click();
  await expect(page).toHaveURL(/estandar=1\.2\.2/);
  const induction = page.getByRole('link', {
    name: 'Crear o editar curso y cuestionario',
  });
  await expect(induction).toBeVisible({ timeout: 30_000 });
  await expect(induction).toHaveAttribute(
    'href',
    '/app/sst/personas/induccion',
  );
  await induction.click();
  await expect(page).toHaveURL(/\/app\/sst\/personas\/induccion$/);
  await expect(
    page.getByRole('heading', { name: /Inducción y reinducción/ }).first(),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('Emergencias: organiza planes, brigadas, simulacros y emergencias reales por secciones', async ({
  page,
}) => {
  await page.goto('/app/sst/emergencias', { waitUntil: 'networkidle' });
  const topActions = page.locator('.emergency-top-actions');
  await expect(
    topActions.getByRole('button', { name: 'Nuevo plan' }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(
    topActions.getByRole('button', { name: 'Nueva brigada' }),
  ).toBeVisible();
  await expect(
    topActions.getByRole('button', { name: 'Registrar simulacro' }),
  ).toBeVisible();
  await expect(
    topActions.getByRole('button', { name: 'Registrar evento real' }),
  ).toBeVisible();
  // Las acciones viven en la barra superior junto a las pestañas, no repetidas
  // dentro de cada sección.
  await expect(
    page
      .locator('.form-section')
      .getByRole('button', { name: 'Nuevo plan' }),
  ).toHaveCount(0);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('Emergencias: cada brigada se abre en pantalla completa y se cierra', { tag: '@operacion-demo' }, async ({
  page,
}) => {
  await page.goto('/app/sst/emergencias', { waitUntil: 'networkidle' });
  await expect(
    page.getByRole('heading', {
      name: 'Brigadas y conformación jerárquica',
      exact: true,
    }),
  ).toBeVisible({ timeout: 30_000 });
  const openButton = page
    .getByRole('button', { name: 'Abrir brigada' })
    .first();
  await expect(openButton).toBeVisible();
  await expect(page.locator('.emergency-brigade-grid table')).toHaveCount(0);
  await openButton.click();
  const view = page.locator('.full-screen-view');
  await expect(view).toBeVisible();
  await expect(view.locator('.emergency-brigade-view')).toBeVisible();
  await expect(
    view.getByRole('button', { name: 'Cerrar brigada' }),
  ).toBeVisible();
  await expect(
    view.getByRole('button', { name: 'Editar brigada' }),
  ).toBeVisible();
  await expect(
    view.getByRole('button', { name: 'Agregar integrante' }),
  ).toBeVisible();
  await expect(
    view.getByRole('button', { name: 'Acta de conformación' }),
  ).toBeVisible();
  await expect(
    view.getByRole('button', { name: 'Certificado', exact: true }).first(),
  ).toBeVisible();
  const horizontalOverflow = await view
    .locator('.emergency-brigade-view .table-wrap')
    .evaluate((element) => element.scrollWidth - element.clientWidth);
  expect(horizontalOverflow).toBeLessThanOrEqual(1);
  await view.getByRole('button', { name: 'Cerrar brigada' }).click();
  await expect(page.locator('.full-screen-view')).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Abrir brigada' }).first(),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('Emergencias: permite registrar eventos reales ademas de simulacros', async ({
  page,
}) => {
  await page.goto('/app/sst/emergencias', { waitUntil: 'networkidle' });
  await expect(
    page.getByRole('heading', { name: 'Emergencias reales', exact: true }),
  ).toBeVisible({
    timeout: 20_000,
  });
  await page.getByRole('button', { name: 'Registrar evento real' }).click();
  const dialog = page.locator('.full-screen-view');
  await expect(
    dialog.getByRole('heading', { name: 'Registrar emergencia real' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(dialog.getByLabel('Tipo')).toHaveValue('emergencia_real');
  await expect(dialog.getByLabel('Estado')).toHaveValue('executed');
  const executedAt = dialog.locator('input[type="datetime-local"]');
  await expect(executedAt).not.toHaveValue('');
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(dialog).toHaveCount(0);
});

test('Emergencias: mide desempeño del simulacro y muestra los indicadores por grupo', async ({
  page,
}) => {
  await page.goto('/app/sst/emergencias', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Registrar simulacro' }).click();
  const dialog = page.locator('.full-screen-view');
  await expect(
    dialog.getByRole('heading', { name: 'Registrar simulacro' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(dialog.getByLabel('Objetivo del simulacro')).toBeVisible();
  await expect(
    dialog.getByLabel('Tiempo de respuesta (segundos)'),
  ).toBeVisible();
  await expect(
    dialog.getByLabel('Tiempo de evacuación (segundos)'),
  ).toBeVisible();
  await expect(dialog.getByLabel('Participantes esperados')).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(dialog).toHaveCount(0);

  await page.goto('/app/sst?seccion=mediciones&year=2026', {
    waitUntil: 'networkidle',
  });
  const panel = page.locator('.emergency-indicators');
  await expect(panel).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Estructura', exact: true }).click();
  await expect(
    panel.getByText('Cobertura de brigadas', { exact: true }),
  ).toBeVisible();
  await expect(
    panel.getByText('Cobertura de amenazas', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Proceso', exact: true }).click();
  await expect(
    panel.getByText('Amenazas simuladas', { exact: true }),
  ).toBeVisible();
  await expect(
    panel.getByText('Intervenciones ejecutadas', { exact: true }),
  ).toBeVisible();
  await expect(
    panel.getByText('Capacitación ejecutada', { exact: true }),
  ).toBeVisible();
  await expect(
    panel.getByText('Simulacros con seguimiento', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Resultado', exact: true }).click();
  await expect(
    panel.getByText('Acciones verificadas como eficaces', { exact: true }),
  ).toBeVisible();
  await expect(
    panel.locator('[data-indicator="performance"]'),
  ).toContainText('Desempeño de simulacros');
});

test('Botiquines: formulario propio sin campos de equipo generico', async ({
  page,
}) => {
  await page.goto('/app/sst/inspecciones?type=botiquines', {
    waitUntil: 'networkidle',
  });
  await page.getByRole('button', { name: /Nuevo botiqu.n/i }).click();
  const dialog = page.locator('.full-screen-view');
  await expect(
    dialog.getByRole('heading', { name: 'Datos del botiquín' }),
  ).toBeVisible({ timeout: 20_000 });
  for (const label of [
    'Nombre del botiquín',
    'Código o placa',
    'Tipo de botiquín',
    'Responsable',
    'Sede',
    'Área',
    'Ubicación específica',
    'Fecha de dotación',
    'Estado',
    'Observaciones',
  ]) {
    await expect(dialog.getByText(label, { exact: false }).first()).toBeVisible();
  }
  await expect(dialog.getByText('Marca', { exact: false })).toHaveCount(0);
  await expect(dialog.getByText('Modelo', { exact: false })).toHaveCount(0);
  await expect(dialog.getByText('Serial', { exact: false })).toHaveCount(0);
  await expect(dialog.getByText('Vida útil', { exact: false })).toHaveCount(0);
  await expect(
    dialog.getByText('Riesgos o factores', { exact: false }),
  ).toHaveCount(0);
  await expect(
    dialog.getByText('Contenido inicial', { exact: true }),
  ).toBeVisible();
  await expect(
    dialog.getByRole('button', { name: 'Agregar elemento' }),
  ).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(dialog).toHaveCount(0);
});

test('Extintores y especiales usan formularios propios', async ({ page }) => {
  await page.goto('/app/sst/inspecciones?type=extintores', {
    waitUntil: 'networkidle',
  });
  await page.getByRole('button', { name: /Nuevo extintor/i }).click();
  const extinguisherDialog = page.locator('.full-screen-view');
  await expect(
    extinguisherDialog.getByText('Tipo / agente extintor', { exact: true }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    extinguisherDialog.getByText('Color del collarín', { exact: true }),
  ).toBeVisible();
  await expect(
    extinguisherDialog.getByText('Vida útil', { exact: false }),
  ).toHaveCount(0);
  await expect(
    extinguisherDialog.getByText('Riesgos o factores', { exact: false }),
  ).toHaveCount(0);
  await extinguisherDialog.getByRole('button', { name: 'Cancelar' }).click();

  await page.goto('/app/sst/inspecciones?type=especiales', {
    waitUntil: 'networkidle',
  });
  await page.getByRole('button', { name: /Nuevo equipo especial/i }).click();
  const specialDialog = page.locator('.full-screen-view');
  await expect(
    specialDialog.getByText('Tipo de equipo especial', { exact: true }),
  ).toBeVisible({ timeout: 20_000 });
  await specialDialog
    .getByLabel('Tipo de equipo especial')
    .selectOption('dea');
  await expect(
    specialDialog.getByText('Vencimiento de parches / electrodos', {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    specialDialog.getByText('Riesgos o factores', { exact: false }),
  ).toHaveCount(0);
  await specialDialog.getByRole('button', { name: 'Cancelar' }).click();
});

test('Eventos AT/EL sincroniza novedades con turnos y SST registra a nombre del colaborador', { tag: '@operacion-demo' }, async ({
  page,
}) => {
  await page.goto('/app/sst/eventos?year=2026', { waitUntil: 'networkidle' });
  await expect(
    page.getByRole('heading', {
      name: 'Novedades del colaborador y cuadro de turnos',
    }),
  ).toBeVisible({ timeout: 30_000 });
  const yearSelect = page
    .locator('.compliance-filter-grid label.field')
    .filter({ hasText: 'Año' })
    .locator('select');
  await expect(yearSelect).toHaveValue('2026');
  const panel = page.locator('.atel-requests-panel');
  await expect(panel.getByText('En cuadro de turnos').first()).toBeVisible();
  await expect(
    panel.getByRole('link', { name: 'Abrir cuadro de turnos' }),
  ).toHaveAttribute('href', '/app/turnos');
  await expect(
    panel.getByRole('button', { name: 'Registrar novedad' }),
  ).toBeVisible();

  await panel.getByRole('button', { name: 'Registrar novedad' }).click();
  const dialog = page.locator('.full-screen-view');
  await expect(
    dialog.getByRole('heading', { name: 'Registrar novedad de colaborador' }),
  ).toBeVisible();
  await expect(dialog.getByText('Colaborador *')).toBeVisible();
  await expect(dialog.getByText('Origen de la incapacidad')).toBeVisible();
  await expect(
    dialog.getByText('Documento de soporte (opcional)'),
  ).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

