import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import type { TenantEmployee } from '../src/features/api/tenantApi';
import { expect, test } from './fixtures';

const employees: TenantEmployee[] = Array.from({ length: 1000 }, (_, index) => ({
  id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
  site_id: index % 2 ? 'north' : 'main',
  site_name: index % 2 ? 'Sede Norte' : 'Sede Principal',
  first_name: `Persona ${String(index + 1).padStart(4, '0')}`,
  last_name: 'Prueba',
  document_type: 'CC',
  document_number: String(90000000 + index),
  email: `persona${index + 1}@example.test`,
  phone: null,
  hire_date: '2026-01-01',
  employment_status: index % 5 === 0 ? 'terminated' : 'active',
  area_id: null,
  area_name: null,
  position_id: null,
  position_name: null,
  job_profile_id: index % 4 === 0 ? null : 'profile',
  job_profile_name: index % 4 === 0 ? null : 'Operaciones',
  coordinator_employee_id: null,
  coordinator_name: null,
  user_id: null,
  membership_status: null,
  pending_requirements: index % 3,
  has_auth_user: false,
  termination_date: null,
  termination_reason: null,
  created_at: '2026-01-01T00:00:00Z',
}));

async function mockDirectory(page: Page) {
  await page.route(/\/v1\/tenant\/employees(?:\?.*)?$/, async (route) => {
    const params = new URL(route.request().url()).searchParams;
    const search = params.get('search')?.toLowerCase() ?? '';
    const site = params.get('site_id');
    const items = employees.filter((employee) =>
      (!site || employee.site_id === site) &&
      `${employee.first_name} ${employee.last_name} ${employee.document_number} ${employee.email}`.toLowerCase().includes(search),
    );
    await route.fulfill({ json: { items, total: items.length } });
  });
  await page.route('**/v1/tenant/sites', (route) => route.fulfill({ json: {
    items: [{ id: 'main', name: 'Sede Principal' }, { id: 'north', name: 'Sede Norte' }],
  } }));
}

test('directorio de 1000 personas: paginación, filtros y ordenación', async ({ page }) => {
  await mockDirectory(page);
  await page.goto('/app/colaboradores');
  const rows = page.locator('.data-table--employees tbody tr');
  const pagination = page.getByRole('navigation', { name: 'Paginación de colaboradores' });
  await expect(rows).toHaveCount(25);
  await expect(pagination).toContainText('1–25 de 1.000');
  await expect(pagination.getByRole('button', { name: 'Anterior', exact: true })).toBeDisabled();
  await pagination.getByRole('button', { name: 'Siguiente', exact: true }).click();
  await expect(rows.first()).toContainText('Persona 0026');
  await pagination.getByRole('button', { name: 'Última página' }).click();
  await expect(rows.last()).toContainText('Persona 1000');
  await expect(pagination.getByRole('button', { name: 'Siguiente', exact: true })).toBeDisabled();
  await page.getByLabel('Por página').selectOption('100');
  await expect(rows).toHaveCount(100);
  await expect(pagination).toContainText('1–100 de 1.000');
  await page.getByLabel('Filtrar por estado laboral').selectOption('active');
  await expect(pagination).toContainText('de 800');
  await page.getByRole('button', { name: 'Sin perfil', exact: true }).click();
  await expect(pagination).toContainText('de 200');
  await page.getByRole('button', { name: 'Quitar filtros', exact: true }).click();
  await page.getByLabel('Ordenar colaboradores', { exact: true }).selectOption('name-desc');
  await expect(rows.first()).toContainText('Persona 1000');
  await page.getByLabel('Filtrar por sede').selectOption('north');
  await expect(pagination).toContainText('de 500');
  await page.getByLabel('Buscar colaboradores').fill('Persona 1000');
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(rows).toHaveCount(1);
  await expect(pagination).toContainText('1–1 de 1');
});

test('estados vacíos, error recuperable y acciones bajo demanda', async ({ page }) => {
  await mockDirectory(page);
  await page.goto('/app/colaboradores');
  await expect(page.locator('.data-table--employees tbody tr')).toHaveCount(25);
  const first = page.locator('.data-table--employees tbody tr').first();
  await expect(first.getByRole('button', { name: 'Editar', exact: true })).toBeHidden();
  await first.locator('.employee-actions summary').click();
  await expect(first.getByRole('button', { name: 'Editar', exact: true })).toBeVisible();
  await first.locator('.employee-contact summary').click();
  await expect(first.getByText('persona1@example.test', { exact: true })).toBeVisible();
  await page.getByLabel('Buscar colaboradores').fill('no existe');
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'No encontramos colaboradores con esos filtros' })).toBeVisible();
  await page.getByRole('button', { name: 'Quitar filtros', exact: true }).first().click();
  await expect(page.locator('.data-table--employees tbody tr')).toHaveCount(25);
  await page.route(/\/v1\/tenant\/employees(?:\?.*)?$/, (route) => route.fulfill({ status: 500, json: { message: 'Error de prueba' } }), { times: 1 });
  await page.getByLabel('Buscar colaboradores').fill('Persona 0500');
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'No pudimos consultar el directorio' })).toBeVisible();
  await page.getByRole('button', { name: 'Reintentar', exact: true }).click();
  await expect(page.locator('.data-table--employees tbody tr')).toHaveCount(1);
});

test('navegación móvil y búsqueda de módulos sin desbordar la pantalla', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockDirectory(page);
  await page.goto('/app/colaboradores');
  await expect(page.getByRole('heading', { name: 'Equipo de trabajo' })).toBeVisible();
  await expect(page.locator('.workspace-sidebar')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Menú de módulos' })).toBeVisible();
  await page.getByRole('button', { name: 'Menú de módulos' }).click();
  await page.getByLabel('Buscar módulo', { exact: true }).fill('nomina');
  await expect(page.locator('.workspace-nav').getByRole('link', { name: 'Nómina mensual' })).toBeVisible();
  await page.getByLabel('Buscar módulo', { exact: true }).fill('inexistente');
  await expect(page.getByText('No hay módulos con ese nombre.')).toBeVisible();
  await page.getByLabel('Buscar módulo', { exact: true }).fill('colaboradores');
  await page.locator('.workspace-nav').getByRole('link', { name: 'Colaboradores', exact: true }).click();
  await expect(page.locator('.workspace-sidebar')).toBeHidden();
  await expect(page.locator('.data-table--employees tbody tr')).toHaveCount(25);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  expect(await page.locator('.employees-directory .panel-header > div').first().evaluate((element) => element.getBoundingClientRect().height)).toBeLessThan(140);
  await page.screenshot({ path: testInfo.outputPath('mobile-directory.png'), fullPage: true });
  const results = await new AxeBuilder({ page }).include('.employees-directory').analyze();
  expect(results.violations).toEqual([]);
});

test('modo solo lectura conserva consulta y oculta las acciones de edición', async ({ page }) => {
  await mockDirectory(page);
  await page.route('**/v1/auth/context', async (route) => {
    const response = await route.fetch();
    const context = await response.json();
    await route.fulfill({ response, json: { ...context, read_only: true } });
  });
  await page.goto('/app/colaboradores');
  await expect(page.locator('.data-table--employees tbody tr')).toHaveCount(25);
  await expect(page.getByRole('button', { name: 'Nuevo colaborador', exact: true })).toHaveCount(0);
  await expect(page.locator('.employee-actions')).toHaveCount(0);
  await expect(page.locator('.data-table--employees').getByRole('button', { name: 'Perfil', exact: true })).toHaveCount(25);
});

test('escritorio conserva perfiles reales y muestra el directorio compacto', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/app/colaboradores');
  await expect(page.locator('.data-table--employees tbody tr').first()).toBeVisible();
  await expect(page.locator('.workspace-sidebar')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await page.screenshot({ path: testInfo.outputPath('desktop-directory.png'), fullPage: true });
  await page.locator('.data-table--employees').getByRole('button', { name: 'Perfil', exact: true }).first().click();
  await expect(page.locator('.full-screen-view').last()).toBeVisible();
  await expect(page.locator('.full-screen-view').last()).not.toContainText('Algo salió mal');
});

test('PHVA mantiene los componentes y sus indicadores sin accesos duplicados', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/app/sst?seccion=mapa');
  await expect(page.getByRole('heading', { name: 'Los 60 estándares por ciclo PHVA' })).toBeVisible();
  await expect(page.locator('.sst-metric, .sst-domain-tabs')).toHaveCount(0);
  await expect(page.locator('.sst-phva-summary__item')).toHaveCount(4);
  await page.getByLabel('Buscar estándar en el mapa PHVA').fill('3.3.1');
  await page.getByRole('link', { name: 'Abrir estándar' }).click();
  await expect(page).toHaveURL(/estandar=3\.3\.1/);
  await expect(page.getByRole('heading', { name: 'Medición de la frecuencia de accidentalidad' }).first()).toBeVisible();
  expect(errors).toEqual([]);
  await page.goto('/app/sst?seccion=mapa');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.sst-phva-summary__item')).toHaveCount(4);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await page.screenshot({ path: testInfo.outputPath('mobile-sst.png'), fullPage: true });
});

test('SST no presenta un fallo de consulta como cumplimiento cero', async ({ page }) => {
  await page.route('**/v1/tenant/sst/self-assessment?*', (route) => route.fulfill({ status: 500, json: { message: 'Error de prueba' } }));
  await page.goto('/app/sst?seccion=mapa');
  await expect(page.getByText('No se pudo cargar el mapa PHVA.', { exact: false })).toBeVisible();
  await expect(page.locator('.sst-phva-summary__item')).toHaveCount(0);
});

test('dashboard colorido: empresa, sedes y accesos sin scroll de página', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/app');
  await expect(page.getByRole('heading', { name: 'Datos de la empresa' })).toBeVisible();
  await expect(page.locator('.home-dashboard .stat-card')).toHaveCount(4);
  await expect(page.locator('.home-dashboard .stat-card__head svg')).toHaveCount(4);
  await expect(page.locator('.home-dashboard .stat-label').first()).toHaveCSS('font-size', '12px');
  await expect(page.locator('.home-dashboard h1')).toHaveCSS('text-shadow', 'none');
  await expect(page.locator('.workspace-group-toggle svg').first()).toBeVisible();
  await expect(page.locator('.workspace-company__avatar')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Accesos rápidos de gestión' }).getByRole('link')).toHaveCount(4);
  await expect(page.locator('.home-dashboard .stat-value').first()).not.toHaveText('—');
  await expect(page.locator('.home-dashboard .stat-value').nth(1)).toHaveCSS('color', 'rgb(15, 23, 42)');
  await expect(page.locator('.home-dashboard .stat-value').nth(2)).toHaveCSS('color', 'rgb(15, 23, 42)');
  await expect(page.locator('.dashboard-shortcut--health .dashboard-shortcut__icon')).toHaveCSS('color', 'rgb(79, 70, 229)');
  const headerPalette = await page.locator('.app-header').evaluate((element) => ({
    stripe: getComputedStyle(element, '::before').display,
    mark: getComputedStyle(element.querySelector('.brand-mark')!).backgroundImage,
    avatar: getComputedStyle(element.querySelector('.avatar')!).backgroundColor,
  }));
  expect(headerPalette.stripe).toBe('none');
  expect(headerPalette.mark).toContain('rgb(79, 70, 229)');
  expect(headerPalette.mark).toContain('rgb(99, 102, 241)');
  expect(headerPalette.avatar).toBe('rgb(238, 242, 255)');
  const illustration = page.locator('.dashboard-hero__art');
  await expect(illustration).toHaveAttribute('src', '/images/dashboard-talento-humano-azul-v2.webp');
  await expect(illustration).toBeVisible();
  await expect.poll(() => illustration.evaluate((element) => (element as HTMLImageElement).naturalWidth)).toBe(640);
  const fits = () => page.evaluate(() => {
    const main = document.querySelector('.workspace-main')!;
    return document.documentElement.scrollHeight <= innerHeight + 2 && main.scrollHeight <= main.clientHeight + 2;
  });
  expect(await fits()).toBeTruthy();
  await page.screenshot({ path: testInfo.outputPath('color-dashboard-home.png'), fullPage: true });
  const views = page.getByRole('group', { name: 'Vistas del resumen' });
  await views.getByRole('button', { name: 'Sedes', exact: true }).click();
  await expect(page.locator('.site-mini-card').first()).toBeVisible();
  expect(await fits()).toBeTruthy();
  await views.getByRole('button', { name: 'Accesos', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Accesos', exact: true })).toBeVisible();
  await expect(page.locator('.access-list .copy-value')).toHaveCount(3);
  expect(await fits()).toBeTruthy();
  await views.getByRole('button', { name: 'Empresa', exact: true }).focus();
  await page.keyboard.press('Enter');
  await page.locator('.dashboard-message summary').click();
  await expect(page.getByText('Texto visible al iniciar sesión.')).toBeVisible();
  await page.locator('.dashboard-message summary').click();
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(results.violations.filter((item) => item.impact === 'serious' || item.impact === 'critical')).toEqual([]);
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    await expect(illustration).toBeVisible();
    if (width <= 760) {
      const cards = await page.locator('.home-dashboard .stat-card').evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().top));
      expect(cards[0]).toBe(cards[1]);
      expect(cards[2]).toBeGreaterThan(cards[0]);
    }
    const overlap = await page.locator('.dashboard-hero').evaluate((element) => {
      const text = element.querySelector('h1')!.getBoundingClientRect();
      const image = element.querySelector('img')!.getBoundingClientRect();
      return text.right > image.left && text.left < image.right && text.bottom > image.top && text.top < image.bottom;
    });
    expect(overlap).toBeFalsy();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await views.getByRole('button', { name: 'Sedes', exact: true }).click();
  await expect(page.locator('.site-mini-card').first()).toBeVisible();
});

test('SST muestra PHVA y fijados sin tablero redundante en escritorio y móvil', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/app/sst?seccion=mapa');
  await expect(page).toHaveURL(/\/app\/sst\?seccion=mapa$/);
  await expect(page.getByRole('heading', { name: 'Los 60 estándares por ciclo PHVA' })).toBeVisible();
  await expect(page.locator('.sst-metric, .sst-domain-card, .sst-domain-tabs, .sst-subnav, .sst-overview')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Mis estándares fijados' })).toBeVisible();
  await expect(page.locator('.sst-phva-summary__item')).toHaveCount(4);
  await expect(page.locator('.workspace-group--sst .workspace-link--active')).toHaveCSS('color', 'rgb(67, 56, 202)');
  await expect(page.locator('.workspace-group--sst .workspace-link--active')).toHaveCSS('background-color', 'rgb(238, 242, 255)');
  await page.getByLabel('Buscar estándar en el mapa PHVA').fill('1.1.1');
  await expect(page.getByRole('link', { name: 'Abrir estándar' })).toHaveCount(1);
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(results.violations.filter((item) => item.impact === 'serious' || item.impact === 'critical')).toEqual([]);
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  }
  await page.screenshot({ path: testInfo.outputPath('sst-phva-mobile.png'), fullPage: true });
  await page.getByRole('link', { name: 'Abrir estándar' }).click();
  await expect(page.getByRole('heading', { name: 'Responsable vigente del SG-SST' })).toBeVisible();
  await expect(page.locator('.sst-domain-tabs, .sst-subnav')).toHaveCount(0);
});

test('directorio mantiene filtros y paginación fijos con scroll solo en la tabla', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await mockDirectory(page);
  await page.goto('/app/colaboradores');
  await expect(page.locator('.data-table--employees tbody tr')).toHaveCount(25);
  const pagination = page.getByRole('navigation', { name: 'Paginación de colaboradores' });
  expect(await pagination.evaluate((element) => element.getBoundingClientRect().bottom <= innerHeight)).toBeTruthy();
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 2)).toBeTruthy();
  const table = page.locator('.employees-table-scroll');
  expect(await table.evaluate((element) => element.scrollHeight > element.clientHeight)).toBeTruthy();
  await page.getByLabel('Por página').selectOption('100');
  await expect(page.locator('.data-table--employees tbody tr')).toHaveCount(100);
  await table.evaluate((element) => { element.scrollTop = element.scrollHeight; });
  await pagination.getByRole('button', { name: 'Siguiente', exact: true }).click();
  expect(await table.evaluate((element) => element.scrollTop)).toBe(0);
  await expect(pagination).toContainText('101–200 de 1.000');
  await page.screenshot({ path: testInfo.outputPath('color-dashboard-directory.png'), fullPage: true });
});

test('talento humano y turnos conservan botones en la paleta azul, verde y violeta', async ({ page }, testInfo) => {
  await mockDirectory(page);
  await page.goto('/app/colaboradores');
  await expect(page.getByRole('button', { name: 'Nuevo colaborador', exact: true })).toHaveCSS('background-color', 'rgb(79, 70, 229)');
  await page.goto('/app/turnos');
  await expect(page.getByRole('heading', { name: 'Cuadro de turnos y liquidación' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Publicar malla del área', exact: true })).toHaveCSS('background-color', 'rgb(79, 70, 229)');
  await page.screenshot({ path: testInfo.outputPath('blue-violet-shifts.png'), fullPage: true });
});

test('el directorio se adapta a móvil pequeño y tablet', async ({ page }) => {
  await mockDirectory(page);
  await page.goto('/app/colaboradores');
  await expect(page.locator('.data-table--employees tbody tr')).toHaveCount(25);
  for (const width of [320, 768, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    await expect(page.locator('.workspace-sidebar')).toBeHidden();
  }
});
