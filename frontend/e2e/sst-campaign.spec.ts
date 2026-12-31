import { expect, test } from './fixtures';

test('el espacio de estándares reúne los 60 estándares, 10 componentes y 4 fases PHVA', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=mapa', { waitUntil: 'domcontentloaded' });
  await expect(
    page.getByRole('heading', {
      name: /Los 60 estándares por ciclo PHVA|Estándares aplicables por ciclo PHVA/,
    }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.sst-nav')).toBeVisible();
  await expect(
    page.locator('.sst-nav__component:not(.sst-nav__component--all)'),
  ).toHaveCount(10);
  await expect(page.locator('.sst-phva-summary__item')).toHaveCount(4);
  await expect(page.locator('.sst-dashboard-component')).toHaveCount(0);
  await expect(page.locator('#ruta-sst')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'SG-SST del día' })).toHaveCount(0);
  await expect(page.locator('.sst-route-tabs, .sst-route-stage-view')).toHaveCount(0);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('las rutas antiguas de campaña, ruta y ronda redirigen al Ciclo anual', async ({
  page,
}) => {
  await page.goto('/app/sst/campana', { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveURL(/\/app\/sst\?seccion=ciclo/);
  await expect(
    page.getByRole('heading', { name: /Ciclo SG-SST \d{4}/, level: 1 }),
  ).toBeVisible({ timeout: 30_000 });

  await page.goto('/app/sst/ronda-mensual', { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveURL(/\/app\/sst\?seccion=ciclo/);
  await expect(
    page.getByRole('heading', { name: /Ciclo SG-SST \d{4}/, level: 1 }),
  ).toBeVisible({ timeout: 30_000 });

  await page.goto('/app/sst/ruta?vista=progreso&year=2026', {
    waitUntil: 'domcontentloaded',
  });
  await expect(page).toHaveURL(/\/app\/sst\?seccion=ciclo&year=2026/);
  await expect(
    page.getByRole('heading', { name: 'Ciclo SG-SST 2026', level: 1 }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('#ruta-sst')).toHaveCount(0);
  await expect(page.getByText('No se pudo cargar el ciclo SG-SST')).toHaveCount(0);
});

test('la ronda de inspecciones reutiliza áreas y abre el checklist', async ({
  page,
}) => {
  await page.goto('/app/sst/inspecciones?type=extintores', {
    waitUntil: 'networkidle',
  });
  await expect(
    page.getByRole('heading', { name: 'Inspección de extintores' }).first(),
  ).toBeVisible({ timeout: 30_000 });
  await expect(
    page.getByRole('tab', { name: /Extintores/ }),
  ).toHaveAttribute('aria-selected', 'true');

  await page.getByRole('tab', { name: /Áreas de trabajo/ }).click();
  await expect(
    page.getByRole('heading', { name: 'Inspección de áreas' }).first(),
  ).toBeVisible();
  await expect(page.getByText('Administración').first()).toBeVisible();

  await page.getByRole('button', { name: 'Inspeccionar' }).first().click();
  await expect(
    page.getByRole('heading', { name: 'Checklist del área' }),
  ).toBeVisible();
  await expect(page.getByText('Orden y aseo').first()).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el inicio de la empresa ofrece el Ciclo SG-SST', async ({ page }) => {
  await page.goto('/app', { waitUntil: 'networkidle' });
  await expect(
    page.getByRole('heading', { name: 'Actividad preventiva' }),
  ).toBeVisible({ timeout: 30_000 });
  const cycleLink = page
    .getByRole('link', { name: 'Ciclo anual' })
    .first();
  await expect(cycleLink).toBeVisible();
  await expect(cycleLink).toHaveAttribute(
    'href',
    '/app/sst?seccion=ciclo',
  );
  await expect(
    page.getByRole('region', { name: 'Actividad preventiva' }).getByText('Siguiente paso'),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el espacio de estándares y las inspecciones no desbordan en móvil', async ({
  page,
}) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const views = [
    {
      path: '/app/sst?seccion=ciclo&year=2026',
      heading: /Ciclo SG-SST 2026/,
    },
    {
      path: '/app/sst/inspecciones?type=areas',
      heading: /Inspecci.n de .reas/,
    },
  ];
  for (const view of views) {
    await page.goto(view.path, { waitUntil: 'domcontentloaded' });
    await expect(
      page.getByRole('heading', { name: view.heading }).first(),
    ).toBeVisible({ timeout: 30_000 });
    if (view.path.startsWith('/app/sst?seccion=ciclo')) {
      await expect(page).toHaveURL(/\/app\/sst\?seccion=ciclo&year=2026$/);
      await expect(page.locator('.sst-dashboard-component')).toHaveCount(0);
    }
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  }
});
