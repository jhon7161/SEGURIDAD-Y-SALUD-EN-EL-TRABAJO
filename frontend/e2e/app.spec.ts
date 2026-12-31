import AxeBuilder from '@axe-core/playwright';
import { e2eApiUrl, e2eCompanyName, e2eTenantSlug } from './config';
import { expect, test } from './fixtures';

test('carga el panel principal de la empresa', async ({ page }) => {
  await page.goto('/app');
  await expect(page.locator('.header-surface')).toHaveText(
    e2eCompanyName,
  );
  await expect(page.locator('.app-header .header-surface')).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('muestra el cuadro de turnos y la programación mensual', async ({
  page,
}) => {
  await page.goto('/app/turnos');
  await expect(
    page.getByRole('heading', { name: 'Cuadro de turnos y liquidación' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: /Programación mensual/ }),
  ).toBeVisible();
  await expect(page.locator('.shift-grid-table tbody tr').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Secuencias' })).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Publicar malla del área' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Secuencias' }).click();
  await expect(
    page.getByRole('heading', { name: 'Secuencias de rotación' }),
  ).toBeVisible();
  await page
    .locator('.full-screen-view')
    .last()
    .getByRole('button', { name: 'Cancelar' })
    .click();
  await page.getByRole('button', { name: 'Ver liquidación' }).first().click();
  await expect(page.getByText('Horas trabajadas y recargos')).toBeVisible({
    timeout: 15_000,
  });
  await expect(
    page
      .locator('.full-screen-view')
      .last()
      .getByRole('columnheader', { name: 'Horario' }),
  ).toBeVisible();
  await expect(
    page
      .locator('.full-screen-view')
      .last()
      .getByRole('columnheader', { name: '% recargo' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: /Aceptar liquidación del mes/ }),
  ).toBeVisible();
  await page
    .locator('.full-screen-view')
    .last()
    .getByRole('button', { name: 'Volver', exact: true })
    .last()
    .click();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('muestra el historial mensual del equipo', async ({ page }) => {
  await page.goto('/app/colaboradores?seccion=historial');
  await expect(
    page.getByRole('heading', { name: 'Historial del equipo' }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(
    page.getByRole('button', { name: 'Agregar mes anterior' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Ver historial' }).first().click();
  await expect(page.getByLabel('Categoría')).toBeVisible({
    timeout: 15_000,
  });
});

test('filtra incapacidades y licencias por mes en novedades', async ({
  page,
}) => {
  await page.goto('/app/novedades');
  await expect(
    page.getByRole('heading', {
      name: 'Incapacidades, licencias, casos SOAT y calamidad',
    }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(page.getByLabel('Filtrar por mes')).not.toHaveValue('');
  await page.getByLabel('Filtrar por tipo').selectOption('absence');
  await expect(page.getByLabel('Filtrar por tipo')).toHaveValue('absence');
  await page.getByRole('button', { name: 'Mes actual' }).click();
  await expect(page.getByLabel('Filtrar por mes')).not.toHaveValue('');
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el perfil del colaborador muestra contrato y salario', async ({
  page,
}) => {
  await page.goto('/app/colaboradores');
  await page.locator('.data-table--employees').getByRole('button', { name: 'Perfil', exact: true }).first().click();
  await expect(
    page.getByRole('heading', { name: 'Contratos y salario' }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(
    page.getByRole('button', { name: 'Iniciar nuevo contrato' }),
  ).toBeVisible();
});

test('muestra la nómina mensual y el detalle del periodo', async ({ page }) => {
  await page.goto('/app/nomina');
  await expect(
    page.getByRole('heading', { name: 'Nómina mensual' }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(
    page.getByRole('heading', { name: 'Periodos de nómina' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Abrir', exact: true }).first().click();
  await expect(
    page.getByRole('button', { name: 'Ver líneas' }).first(),
  ).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Ver líneas' }).first().click();
  await expect(
    page.getByRole('heading', { name: 'Detalle de líneas' }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('muestra la actividad económica y el perfil SST', async ({ page }) => {
  await page.goto('/app/sst/direccion?seccion=actividad-economica');
  await expect(
    page.getByRole('heading', {
      name: 'Actividad económica y adaptación SST',
    }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('Perfil sugerido:')).toBeVisible();
  await expect(page.getByText('60 estándares').first()).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
  await page.getByRole('button', { name: 'Configurar' }).first().click();
  await expect(
    page
      .locator('.full-screen-view')
      .getByRole('heading', { name: 'Configurar sede' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Volver', exact: true }).click();
  await expect(page.locator('.full-screen-view')).toHaveCount(0);
  await page
    .getByPlaceholder('Ej.: 8610, hospital, construcción')
    .fill('8610');
  await expect(page.getByText('3861001').first()).toBeVisible({
    timeout: 15_000,
  });
});

test('guarda la actividad principal desde el buscador CIIU', async ({
  page,
}) => {
  await page.goto('/app/sst/direccion?seccion=actividad-economica');
  await expect(
    page.getByRole('heading', {
      name: 'Actividad económica y adaptación SST',
    }),
  ).toBeVisible({ timeout: 15_000 });
  await page
    .getByPlaceholder('Ej.: 8610, hospital, construcción')
    .fill('8610');
  const row = page.getByRole('row', { name: /3861001/ }).first();
  await expect(row).toBeVisible({ timeout: 15_000 });
  await row.getByRole('button', { name: 'Usar como principal' }).click();
  await page.getByRole('button', { name: 'Guardar configuración' }).click();
  await expect(
    page.getByText('Configuración de actividad guardada y perfil SST recalculado.'),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('carga las actividades críticas del perfil sin ampliar el set legal', async ({
  page,
}) => {
  await page.goto('/app/sst/direccion?seccion=actividad-economica');
  await expect(
    page.getByRole('heading', {
      name: 'Actividad económica y adaptación SST',
    }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/Set legal aplicable:/)).toBeVisible();
  await expect(
    page.getByRole('heading', {
      name: 'Cargar el plan sugerido del perfil',
    }),
  ).toBeVisible();
  const applyButton = page.getByRole('button', {
    name: 'Cargar actividades críticas',
  });
  await expect(applyButton).toBeVisible();
  await applyButton.click();
  await expect(page.locator('.alert--success').first()).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.locator('.alert--error')).toHaveCount(0);
  await expect(
    page.getByText(/No se cargan automáticamente para no convertir/),
  ).toHaveCount(0);
});

test('lleva al contrato ARL de la empresa en 1.1.4', async ({ page }) => {
  await page.goto('/app/sst/direccion?seccion=actividad-economica');
  await expect(
    page.getByRole('heading', { name: 'Contrato ARL de la empresa' }),
  ).toBeVisible({ timeout: 20_000 });
  await page.getByRole('link', { name: 'Gestionar contrato ARL' }).click();
  await expect(page).toHaveURL(/estandar=1\.1\.4/);
  await expect(
    page.getByRole('heading', { name: 'ARL de la empresa' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('muestra las sedes de la empresa en el mapa PHVA', async ({ page }) => {
  await page.goto('/app/sst?seccion=mapa');
  await expect(
    page.getByRole('heading', {
      name: /Los 60 estándares por ciclo PHVA|Estándares aplicables por ciclo PHVA/,
    }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.sst-sites-strip')).toBeVisible();
  await expect(page.locator('.sst-site-card').first()).toBeVisible();
  await expect(
    page.getByText(/El cumplimiento legal se consolida por empresa/),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('muestra Mi día SST con pendientes y acciones abiertas', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=mapa');
  await expect(page.getByText('Mi día SST')).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.locator('.sst-my-day__card')).toHaveCount(3);
  await expect(page.getByText('Estándares vencidos')).toBeVisible();
  await expect(page.getByText('Acciones abiertas', { exact: true })).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('abre el SG-SST operativo de una sede', async ({ page }) => {
  await page.goto('/app/sst?seccion=mapa');
  await page
    .locator('.sst-site-card')
    .filter({ hasText: 'Sede Administrativa' })
    .click();
  await expect(
    page.getByRole('heading', { name: /SG-SST de Sede Administrativa/ }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Actividades críticas').first()).toBeVisible();
  await expect(page.getByText('Acciones abiertas', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Casos por áreas').first()).toBeVisible();
  await expect(page.getByText('Equipos e inspecciones').first()).toBeVisible();
  await expect(page.getByText('EMO de la sede').first()).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);

  await page.getByRole('link', { name: 'Ver casos' }).first().click();
  await expect(page).toHaveURL(/\/app\/sst\/comunicacion\?site=/);
  await expect(
    page.getByRole('heading', { name: 'Casos por áreas' }).first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.locator('.sst-cases-toolbar').getByLabel('Sede'),
  ).not.toHaveValue('');
});

test('el dashboard de sede abre EMO filtrado por sede', async ({ page }) => {
  await page.goto('/app/sst?seccion=mapa');
  await page
    .locator('.sst-site-card')
    .filter({ hasText: 'Sede Administrativa' })
    .click();
  await page.getByRole('link', { name: 'Abrir EMO' }).click();
  await expect(page).toHaveURL(/\/app\/sst\/salud\?seccion=emo&site=/);
  await expect(
    page.getByRole('heading', { name: 'Exámenes Médicos Ocupacionales' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('muestra el módulo jurídico y los contratos', async ({ page }) => {
  await page.goto('/app/juridica');
  await expect(
    page.getByRole('heading', { name: 'Control contractual y vencimientos' }),
  ).toBeVisible();
  await expect(page.getByText('Contratos activos')).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('actualiza las notificaciones automáticamente al abrir el panel', async ({
  page,
}) => {
  await page.goto('/app');
  const response = page.waitForResponse(
    (res) =>
      res.url().includes('/v1/tenant/notifications') && res.status() === 200,
  );
  await page.getByRole('button', { name: 'Notificaciones' }).click();
  const panel = page.locator('#notifications-list');
  await expect(panel).toBeVisible();
  await expect(
    panel.getByRole('button', { name: 'Actualizar', exact: true }),
  ).toHaveCount(0);
  await response;
});

test('muestra el plan de emergencias, brigadas y simulacros', async ({
  page,
}) => {
  await page.goto('/app/sst/emergencias');
  await expect(
    page.getByRole('heading', { name: 'Plan de emergencias y brigadas' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Planes de emergencias' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Brigadas y conformación jerárquica' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Simulacros', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Emergencias reales', exact: true }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('contrato HTTP: endpoints críticos mantienen su forma', async ({
  page,
  request,
}) => {
  await page.goto('/app');
  const token = await page.evaluate(() => {
    const accounts = JSON.parse(
      window.localStorage.getItem('vamostio-accounts-v1') ?? '[]',
    ) as Array<{ session?: { access_token?: string } }>;
    return accounts[0]?.session?.access_token ?? '';
  });
  expect(token).not.toBe('');
  const headers = { authorization: `Bearer ${token}` };
  const api = e2eApiUrl;

  const health = await request.get(`${api}/health`);
  expect(health.status()).toBe(200);
  expect(await health.json()).toMatchObject({ status: 'ok' });

  const settings = await request.get(`${api}/v1/tenant/settings`, {
    headers,
  });
  expect(settings.status()).toBe(200);
  const settingsBody = await settings.json();
  expect(settingsBody.company).toBeTruthy();
  expect(settingsBody.settings).toBeTruthy();

  const shifts = await request.get(`${api}/v1/tenant/nm/shift-settings`, {
    headers,
  });
  expect(shifts.status()).toBe(200);
  const shiftsBody = await shifts.json();
  expect(typeof shiftsBody.settings.smmlv).toBe('number');
  expect(typeof shiftsBody.settings.monthly_hours).toBe('number');
  expect(Array.isArray(shiftsBody.settings.incapacity_rules)).toBe(true);

  const contracts = await request.get(`${api}/v1/tenant/legal/contracts`, {
    headers,
  });
  expect(contracts.status()).toBe(200);
  const contractsBody = await contracts.json();
  expect(Array.isArray(contractsBody.items)).toBe(true);
  expect(contractsBody.summary).toBeTruthy();

  const emergency = await request.get(`${api}/v1/tenant/sst/emergency`, {
    headers,
  });
  expect(emergency.status()).toBe(200);
  const emergencyBody = await emergency.json();
  expect(Array.isArray(emergencyBody.plans)).toBe(true);
  expect(Array.isArray(emergencyBody.brigades)).toBe(true);
  expect(Array.isArray(emergencyBody.members)).toBe(true);
  expect(Array.isArray(emergencyBody.drills)).toBe(true);
});

test('el contrato indefinido no solicita fecha de terminación', async ({
  page,
}) => {
  await page.goto('/app/juridica');
  await page.getByRole('button', { name: 'Nuevo contrato' }).click();
  const modal = page.locator('.full-screen-view').last();
  await expect(
    modal.getByRole('heading', { name: 'Nuevo contrato' }),
  ).toBeVisible({ timeout: 15_000 });
  await modal.getByLabel('Tipo de contrato').selectOption('indefinido');
  await expect(
    modal.getByText('El contrato indefinido no lleva fecha de terminación.'),
  ).toBeVisible();
  await expect(
    modal.getByLabel('Fecha de terminación *'),
  ).toHaveCount(0);
  await modal.getByRole('button', { name: 'Cancelar' }).click();
});

test('muestra los indicadores mensuales de TH', async ({ page }) => {
  await page.goto('/app/reclutamiento?seccion=metricas');
  await expect(
    page.getByRole('heading', { name: 'Indicadores del mes' }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('Por renuncia').first()).toBeVisible();
  await expect(page.getByText('Áreas con renuncia').first()).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Indicadores mensuales' }),
  ).toBeVisible();
});

test('vencimientos permite delegar el documento por área', async ({
  page,
}) => {
  await page.goto('/app/vencimientos');
  await expect(
    page.getByRole('heading', { name: 'Documentos y cronómetros' }),
  ).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Subir documento' }).first().click();
  const modal = page.locator('.full-screen-view').last();
  await expect(
    modal.getByRole('heading', { name: 'Actualizar documento' }),
  ).toBeVisible();
  await expect(modal.getByLabel('Área responsable')).toBeVisible();
  await modal.getByRole('button', { name: 'Cancelar' }).click();
});

test('configura el alcance del cuadro de turnos del colaborador', async ({
  page,
}) => {
  await page.goto('/app/configuracion');
  await expect(
    page.getByRole('heading', { name: 'Identidad y preferencias' }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(
    page.locator('select[name="employee_shift_board_scope"]'),
  ).toBeVisible();
  await expect(
    page.getByRole('option', {
      name: 'Todo el cuadro del área con selector de mes',
    }),
  ).toBeAttached();
});

test('muestra el módulo de inducción y reinducción', async ({ page }) => {
  await page.goto('/app/sst/personas/induccion');
  await expect(
    page.getByRole('heading', { name: 'Inducción y reinducción' }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(
    page.getByRole('button', { name: 'Nuevo curso' }),
  ).toBeVisible();
});

test('el formulario público solicita referencias laborales', async ({
  page,
}) => {
  await page.goto(`/empresa/${e2eTenantSlug}`);
  await page.getByRole('button', { name: 'Postularse' }).first().click();
  await expect(page.getByText('Referencias laborales')).toBeVisible();
  await expect(page.getByText('Referencia principal *')).toBeVisible();
  await expect(
    page.getByText('Referencia adicional').first(),
  ).toBeVisible();
  await expect(page.getByLabel('Nombre completo').first()).toBeVisible();
  await expect(page.getByLabel('Teléfono').last()).toBeVisible();
});

const accessiblePages = [
  { path: '/app', name: 'panel' },
  { path: '/app/turnos', name: 'turnos' },
  { path: '/app/juridica', name: 'jurídica' },
  { path: '/app/sst/emergencias', name: 'emergencias' },
  { path: '/app/sst/direccion?seccion=actividad-economica', name: 'actividad económica' },
];

test('los filtros de EMO cambian la lista de exámenes', async ({ page }) => {
  await page.goto('/app/sst/salud?seccion=emo');
  await expect(
    page.getByRole('heading', { name: 'Exámenes Médicos Ocupacionales' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('tab')).toHaveCount(4);
  await expect(
    page.getByRole('heading', {
      name: 'Programa semestral de trabajadores de alto riesgo',
    }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('heading', { name: 'Recomendaciones y restricciones' }),
  ).toHaveCount(0);
  const count = page.locator('.emo-results-count');
  await expect(count).toBeVisible();
  await expect(count).not.toHaveText(/^0 resultados/);
  const initial = (await count.textContent())?.trim() ?? '';
  expect(initial).toMatch(/\d+ resultado/);

  await page
    .getByPlaceholder('Nombre o documento')
    .fill('trabajador-sin-resultados');
  await expect(count).toHaveText(/^0 resultados/);
  await expect(
    page.getByText('No hay exámenes que coincidan con los filtros.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Ver todos los exámenes' }).click();
  await expect(count).toHaveText(initial);

  await page.getByLabel('Tipo de examen').selectOption('ingreso');
  await expect(count).not.toHaveText(initial);
  const examTable = page
    .locator('table')
    .filter({ has: page.getByRole('columnheader', { name: 'Sede / Área' }) });
  await expect(examTable.locator('tbody')).toContainText('Ingreso');

  const stateFilter = page.getByLabel('Estado / resultado');
  await stateFilter.selectOption('concept:apto');
  await expect(count).not.toHaveText(initial);
  await expect(examTable.locator('tbody')).toContainText('Apto');

  await stateFilter.selectOption('pending:true');
  await expect(stateFilter).toHaveValue('pending:true');
  await page.getByLabel('Tipo de examen').selectOption('periodica');
  await expect(count).not.toHaveText(/^0 resultados/);
  await expect(examTable.locator('tbody')).toContainText(
    /Programad|Programaci/i,
  );

  const filterForm = page
    .locator('.form-section')
    .filter({ has: page.getByLabel('Estado / resultado') });
  await expect(filterForm.getByLabel('Concepto', { exact: true })).toHaveCount(0);
  await expect(
    filterForm.getByLabel('Estado del examen', { exact: true }),
  ).toHaveCount(0);

  await page.getByRole('button', { name: 'Limpiar filtros' }).click();
  await expect(count).toHaveText(initial);

  await page.getByLabel('Sede').selectOption({ label: 'Sede Sur' });
  await expect(count).not.toHaveText(initial);
  await page.getByRole('button', { name: 'Limpiar filtros' }).click();
  await expect(count).toHaveText(initial);
  await expect(page.getByLabel('Sede')).toHaveValue('');
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

for (const accessiblePage of accessiblePages) {
  test(`accesibilidad WCAG AA: ${accessiblePage.name}`, async ({ page }) => {
    await page.goto(accessiblePage.path);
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
