import { test, expect, type Page } from '@playwright/test';
import type { Session } from '@supabase/supabase-js';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import AxeBuilder from '@axe-core/playwright';

const MAP = '/app/sst?seccion=mapa';
const OTHER_TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_USER = '22222222-2222-4222-8222-222222222222';
const screenshotRoot = 'C:/Users/asus1/Documents/Qoder/2026-11-14/be5f1c8d';

type Preferences = Record<string, unknown>;
type AuthContext = { tenant_id: string; user_id: string; read_only: boolean };

async function mockPreferences(
  page: Page,
  options: {
    userId?: string;
    tenantId?: string;
    pins?: Preferences;
    fail?: boolean;
    readOnly?: boolean;
  } = {},
) {
  const stored = JSON.parse(
    fs.readFileSync(
      fileURLToPath(new URL('.auth/supabase-session.json', import.meta.url)),
      'utf8',
    ),
  ) as { key: string; value: string };
  const session = JSON.parse(stored.value) as Session;
  session.user.id = options.userId ?? session.user.id;
  session.user.user_metadata = {
    ...session.user.user_metadata,
    sst_pinned_standards: options.pins ?? {},
  };
  const state = {
    user: structuredClone(session.user),
    context: null as AuthContext | null,
    writes: [] as Array<{ data: { sst_pinned_standards: Preferences } }>,
  };
  await page.addInitScript(
    ({ key, value }) => {
      if (!sessionStorage.getItem(key)) sessionStorage.setItem(key, value);
    },
    { key: stored.key, value: JSON.stringify(session) },
  );
  await page.route('**/v1/auth/context', async (route) => {
    if (!state.context) {
      const response = await route.fetch();
      state.context = await response.json();
    }
    await route.fulfill({
      json: {
        ...state.context,
        user_id: state.user.id,
        tenant_id: options.tenantId ?? state.context!.tenant_id,
        read_only: options.readOnly ?? state.context!.read_only,
      },
    });
  });
  await page.route('**/auth/v1/user**', async (route) => {
    if (route.request().method() === 'PUT') {
      const body = route.request().postDataJSON() as {
        data: { sst_pinned_standards: Preferences };
      };
      state.writes.push(body);
      if (options.fail) {
        await route.fulfill({
          status: 403,
          json: { msg: 'No se pudo guardar la preferencia' },
        });
        return;
      }
      state.user.user_metadata = { ...state.user.user_metadata, ...body.data };
    } else {
      expect(route.request().method()).toBe('GET');
    }
    await route.fulfill({ json: state.user });
  });
  await page.route('**/v1/tenant/**', async (route) => {
    expect(route.request().method()).toBe('GET');
    await route.continue();
  });
  return state;
}

function pinnedList(page: Page) {
  return page.getByRole('region', { name: 'Mis estándares fijados' });
}

async function loadMap(page: Page) {
  await page.goto(MAP);
  await expect(
    page.getByRole('heading', { name: 'Los 60 estándares por ciclo PHVA' }),
  ).toBeVisible({ timeout: 20_000 });
}

test('SST abre el mapa PHVA y elimina tablero, dominios e indicadores repetidos', async ({
  page,
}) => {
  await mockPreferences(page);
  await page.goto('/app/sst?seccion=mapa');
  await expect(page).toHaveURL(/\/app\/sst\?seccion=mapa$/);
  await expect(
    page.getByRole('heading', { name: 'Los 60 estándares por ciclo PHVA' }),
  ).toBeVisible();
  await expect(
    page.locator(
      '.sst-domain-tabs, .sst-subnav, .sst-overview, .sst-metric, .sst-domain-card',
    ),
  ).toHaveCount(0);
  await expect(page.locator('.sst-phva-summary__item')).toHaveCount(4);
  await expect(page.locator('.sst-phva-table tbody tr')).toHaveCount(60);
  await expect(page.locator('.sst-phva-evaluation')).not.toHaveAttribute(
    'open',
  );
  await expect(page.locator('.self-assessment-planbar')).not.toBeVisible();
  await expect(pinnedList(page)).toContainText('Pulsa Fijar');
  await expect(
    page.locator('.workspace-group--sst .workspace-link'),
  ).toHaveCount(1);
  await expect(
    page.locator('.workspace-group--sst .workspace-link'),
  ).toHaveText(['Ciclo SG-SST']);
});

test('fijar guarda en la cuenta, conserva filtros y persiste tras recargar y abrir otra sesión', async ({
  page,
  browser,
}) => {
  const state = await mockPreferences(page);
  await loadMap(page);
  const search = page.getByLabel('Buscar estándar en el mapa PHVA');
  await search.fill('1.1.1');
  await page
    .getByRole('button', { name: 'Fijar estándar 1.1.1', exact: true })
    .click();
  await expect(pinnedList(page).getByRole('link')).toContainText(
    'Responsable del SG-SST',
  );
  await expect(search).toHaveValue('1.1.1');
  await expect(
    page
      .getByRole('button', { name: 'Quitar estándar 1.1.1 de fijados' })
      .last(),
  ).toHaveAttribute('aria-pressed', 'true');
  expect(state.writes).toHaveLength(1);
  expect(Object.keys(state.writes[0].data)).toEqual(['sst_pinned_standards']);
  expect(
    state.writes[0].data.sst_pinned_standards[state.context!.tenant_id],
  ).toEqual(['1.1.1']);
  await page.reload();
  await expect(pinnedList(page).getByRole('link')).toHaveCount(1);
  await pinnedList(page).getByRole('link').click();
  await expect(page).toHaveURL(/estandar=1\.1\.1.*tab=registro/);
  await expect(
    page.getByRole('heading', { name: 'Responsable vigente del SG-SST' }),
  ).toBeVisible();
  await expect(
    page.getByRole('tab', { name: 'Registro y evidencias' }),
  ).toHaveAttribute('aria-selected', 'true');
  const freshContext = await browser.newContext({
    baseURL: 'http://localhost:5173',
  });
  try {
    const freshPage = await freshContext.newPage();
    await mockPreferences(freshPage, {
      pins: state.user.user_metadata.sst_pinned_standards,
    });
    await loadMap(freshPage);
    await expect(pinnedList(freshPage).getByRole('link')).toHaveCount(1);
    await expect(pinnedList(freshPage)).toContainText('1.1.1');
  } finally {
    await freshContext.close();
  }
});

test('se puede fijar desde el componente y quitarlo sin borrar datos del estándar', async ({
  page,
}) => {
  const state = await mockPreferences(page);
  await page.goto(
    '/app/sst?seccion=estandares&estandar=1.1.1&year=2026&tab=registro',
  );
  await expect(
    page.getByRole('heading', { name: 'Responsable vigente del SG-SST' }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Fijar estándar 1.1.1', exact: true })
    .click();
  await expect(pinnedList(page).getByRole('link')).toHaveCount(1);
  await pinnedList(page)
    .getByRole('button', { name: 'Quitar estándar 1.1.1 de fijados' })
    .click();
  await expect(pinnedList(page).getByRole('link')).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Fijar estándar 1.1.1', exact: true }),
  ).toHaveAttribute('aria-pressed', 'false');
  await expect(
    page.getByRole('heading', { name: 'Responsable vigente del SG-SST' }),
  ).toBeVisible();
  expect(state.writes).toHaveLength(2);
  await page.reload();
  await expect(pinnedList(page).getByRole('link')).toHaveCount(0);
});

test('la lista es independiente por usuario y empresa y conserva las otras preferencias', async ({
  page,
  browser,
}) => {
  const state = await mockPreferences(page);
  await loadMap(page);
  await page.getByLabel('Buscar estándar en el mapa PHVA').fill('1.1.1');
  await page
    .getByRole('button', { name: 'Fijar estándar 1.1.1', exact: true })
    .click();
  await expect(pinnedList(page).getByRole('link')).toHaveCount(1);
  const companyContext = await browser.newContext({
    baseURL: 'http://localhost:5173',
  });
  const userContext = await browser.newContext({
    baseURL: 'http://localhost:5173',
  });
  try {
    const companyPage = await companyContext.newPage();
    const companyState = await mockPreferences(companyPage, {
      tenantId: OTHER_TENANT,
      pins: state.user.user_metadata.sst_pinned_standards,
    });
    await loadMap(companyPage);
    await expect(pinnedList(companyPage).getByRole('link')).toHaveCount(0);
    await companyPage
      .getByLabel('Buscar estándar en el mapa PHVA')
      .fill('3.3.1');
    await companyPage
      .getByRole('button', { name: 'Fijar estándar 3.3.1', exact: true })
      .click();
    await expect(pinnedList(companyPage).getByRole('link')).toHaveCount(1);
    expect(
      companyState.writes[0].data.sst_pinned_standards[
        state.context!.tenant_id
      ],
    ).toEqual(['1.1.1']);
    expect(
      companyState.writes[0].data.sst_pinned_standards[OTHER_TENANT],
    ).toEqual(['3.3.1']);
    expect(companyState.user.user_metadata.full_name).toEqual(
      state.user.user_metadata.full_name,
    );
    const userPage = await userContext.newPage();
    await mockPreferences(userPage, { userId: OTHER_USER });
    await loadMap(userPage);
    await expect(pinnedList(userPage).getByRole('link')).toHaveCount(0);
    await expect(pinnedList(page)).toContainText('1.1.1');
  } finally {
    await companyContext.close();
    await userContext.close();
  }
});

test('un error al guardar no simula fijados y permite reintentar', async ({
  page,
}) => {
  const state = await mockPreferences(page, { fail: true });
  await loadMap(page);
  await page.getByLabel('Buscar estándar en el mapa PHVA').fill('1.1.1');
  await page
    .getByRole('button', { name: 'Fijar estándar 1.1.1', exact: true })
    .click();
  await expect(pinnedList(page).getByRole('alert')).toContainText(
    'No se pudo guardar tu lista',
  );
  await expect(pinnedList(page).getByRole('link')).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Fijar estándar 1.1.1', exact: true }),
  ).toBeEnabled();
  expect(state.writes).toHaveLength(1);
  await page.reload();
  await expect(pinnedList(page).getByRole('link')).toHaveCount(0);
});

test('móvil muestra fijados y acceso al estándar sin desplazamiento horizontal', async ({
  page,
}) => {
  await mockPreferences(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await loadMap(page);
  await page.getByLabel('Buscar estándar en el mapa PHVA').fill('1.1.1');
  await page
    .getByRole('button', { name: 'Fijar estándar 1.1.1', exact: true })
    .click();
  await expect(pinnedList(page).getByRole('link')).toBeVisible();
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
    expect(
      await page
        .locator('.sst-phva-table')
        .evaluate((element) => element.scrollWidth <= element.clientWidth + 1),
    ).toBeTruthy();
  }
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze();
  expect(
    results.violations.filter(
      (item) => item.impact === 'serious' || item.impact === 'critical',
    ),
  ).toEqual([]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: `${screenshotRoot}/sst-phva-fijados-movil.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.screenshot({
    path: `${screenshotRoot}/sst-phva-fijados-escritorio.png`,
    fullPage: true,
  });
});

test('la lista personal sigue disponible en modo de consulta', async ({
  page,
}) => {
  await mockPreferences(page, { readOnly: true });
  await loadMap(page);
  await page.getByLabel('Buscar estándar en el mapa PHVA').fill('1.1.1');
  await page
    .getByRole('button', { name: 'Fijar estándar 1.1.1', exact: true })
    .click();
  await expect(pinnedList(page).getByRole('link')).toHaveCount(1);
});
