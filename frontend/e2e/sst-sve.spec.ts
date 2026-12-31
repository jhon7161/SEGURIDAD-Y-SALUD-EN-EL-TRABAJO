import { expect, test } from './fixtures';

test('el SVE agrupa visual, cardiovascular y osteomuscular desde el profesiograma', { tag: '@auditoria-sst' }, async ({
  page,
}) => {
  const year = new Intl.DateTimeFormat('en-CA', {year: 'numeric', timeZone: 'America/Bogota'}).format(new Date());
  await page.goto('/app/sst/salud?seccion=sve&year=' + year);
  await expect(
    page.getByRole('heading', {
      name: 'Vigilancia epidemiológica',
      exact: true,
    }),
  ).toBeVisible({ timeout: 20_000 });

  const headerActions = page.locator(
    '#workspace-content .panel-header .row-actions',
  );
  await expect(
    headerActions.getByRole('link', { name: 'Profesiograma' }),
  ).toHaveCount(0);
  await expect(
    headerActions.getByRole('link', { name: 'Reubicaciones' }),
  ).toHaveCount(0);
  await expect(
    headerActions.getByRole('link', { name: 'Exámenes EMO' }),
  ).toHaveCount(0);
  const epiNav = page.getByRole('navigation', {
    name: 'Secciones de vigilancia epidemiológica',
  });
  await expect(
    epiNav.getByRole('link', { name: 'EMO', exact: true }),
  ).toHaveAttribute('href', '/app/sst/salud?seccion=emo&year=' + year);

  await expect(
    page.getByText('Vigilancia epidemiológica integral'),
  ).toBeVisible();
  await expect(page.getByText('Población caracterizada')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Personal expuesto y alto riesgo' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Perfil sociodemográfico' }),
  ).toBeVisible();

  const programCards = page.locator('.sve-programs');
  await expect(
    programCards.getByRole('button', { name: /SVE Visual/ }),
  ).toBeVisible();
  await expect(
    programCards.getByRole('button', { name: /SVE Cardiovascular/ }),
  ).toBeVisible();
  await expect(
    programCards.getByRole('button', { name: /SVE Osteomuscular/ }),
  ).toBeVisible();
  await expect(
    programCards.getByRole('button', { name: /SVE Psicosocial/ }),
  ).toBeVisible();
  await expect(page.getByText('Candidatos detectados')).toBeVisible();
  await expect(
    page.getByRole('button', { name: /Sincronizar candidatos/ }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Editar' }).first(),
  ).toBeVisible({ timeout: 20_000 });

  await programCards.getByRole('button', { name: /SVE Psicosocial/ }).click();
  await expect(
    page.getByRole('heading', { name: 'Batería de riesgo psicosocial' }),
  ).toBeVisible();
  await expect(
    page.getByText('Resultados agregados y confidencialidad'),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Registrar aplicación' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: /Sincronizar candidatos/ }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Registrar aplicación' }).click();
  const psychosocialForm = page.locator('.full-screen-view');
  await expect(psychosocialForm).toBeVisible();
  await expect(
    psychosocialForm.getByLabel('Fecha de aplicación'),
  ).toBeVisible();
  await expect(
    psychosocialForm.getByLabel('Cobertura (trabajadores)'),
  ).toBeVisible();
  await expect(psychosocialForm.getByLabel('Riesgo global')).toBeVisible();
  await expect(psychosocialForm.getByLabel('Periodicidad')).toBeVisible();
  await expect(
    psychosocialForm.getByLabel('Plan de intervención'),
  ).toBeVisible();

  const testArea = `Prueba E2E psicosocial ${Date.now()}`;
  await psychosocialForm.getByLabel('Cobertura (trabajadores)').fill('5');
  await psychosocialForm.getByLabel('Áreas evaluadas').fill(testArea);
  await psychosocialForm.getByLabel('Riesgo global').selectOption('alto');
  await expect(
    psychosocialForm.getByLabel('Periodicidad'),
  ).toHaveValue('annual');
  await psychosocialForm.getByLabel('Plan de intervención').fill(
    'Campaña de pausas activas y revisión de cargas.',
  );
  await psychosocialForm
    .getByRole('button', { name: 'Guardar aplicación' })
    .click();
  await expect(page.getByText(testArea).first()).toBeVisible({
    timeout: 20_000,
  });

  const psychosocialRow = page.locator('tr').filter({ hasText: testArea });
  await psychosocialRow.getByRole('button', { name: 'Editar' }).click();
  await page.getByRole('button', { name: 'Eliminar' }).click();
  await page.getByRole('button', { name: 'Confirmar' }).click();
  await expect(page.getByText(testArea)).toHaveCount(0, {
    timeout: 20_000,
  });

  await programCards.getByRole('button', { name: /SVE Cardiovascular/ }).click();
  await expect(
    page.getByText(/Electrocardiograma/).first(),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Editar' }).first(),
  ).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Editar' }).first().click();
  const modal = page.locator('.full-screen-view');
  await expect(modal).toBeVisible();
  await expect(modal.locator('select').first()).toBeVisible();
  await expect(modal.locator('input[type="date"]').first()).toBeVisible();
  await modal.getByRole('button', { name: 'Cancelar' }).click();

  await page.goto('/app/sst/salud?seccion=sve&program=psicosocial');
  await expect(
    page.getByRole('heading', { name: 'Batería de riesgo psicosocial' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('la navegación de vigilancia epidemiológica permanece visible entre módulos', async ({
  page,
}) => {
  await page.goto('/app/sst/salud?seccion=sve');
  const nav = page.getByRole('navigation', {
    name: 'Secciones de vigilancia epidemiológica',
  });
  const section = (name: string) =>
    nav.getByRole('link', { name: new RegExp(`^${name}(?: |$)`) });

  await expect(nav).toBeVisible({ timeout: 20_000 });
  await expect(section('Vigilancia')).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(
    page.getByText('Estás en Vigilancia', { exact: true }),
  ).toBeVisible();

  await section('Perfil sociodemográfico').click();
  await expect(page).toHaveURL(/\/app\/sst\/salud\?seccion=sociodemografico$/);
  await expect(nav).toBeVisible();
  await expect(section('Perfil sociodemográfico')).toHaveAttribute(
    'aria-current',
    'page',
  );

  await section('Alto riesgo').click();
  await expect(page).toHaveURL(/\/app\/sst\?seccion=estandares&estandar=1\.1\.5/);
  await expect(nav).toBeVisible();
  await expect(section('Alto riesgo')).toHaveAttribute(
    'aria-current',
    'page',
  );

  await section('Batería psicosocial').click();
  await expect(page).toHaveURL(/\/app\/sst\/salud\?seccion=sve&program=psicosocial$/);
  await expect(nav).toBeVisible();
  await expect(section('Batería psicosocial')).toHaveAttribute(
    'aria-current',
    'page',
  );

  await section('Vigilancia').click();
  await expect(page).toHaveURL(/\/app\/sst\/salud\?seccion=sve$/);
  await expect(section('Vigilancia')).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(
    page.locator('.sve-programs').getByRole('button', { name: /SVE Visual/ }),
  ).toHaveAttribute('aria-pressed', 'true');

  await section('Batería psicosocial').click();
  await expect(page).toHaveURL(/\/app\/sst\/salud\?seccion=sve&program=psicosocial$/);

  await section('EMO').click();
  await expect(page).toHaveURL(/\/app\/sst\/salud\?seccion=emo/);
  await expect(nav).toBeVisible();
  await expect(section('EMO')).toHaveAttribute('aria-current', 'page');

  await section('Vigilancia').click();
  await expect(page).toHaveURL(/\/app\/sst\/salud\?seccion=sve$/);
  await expect(nav).toBeVisible();
  await expect(section('Vigilancia')).toHaveAttribute(
    'aria-current',
    'page',
  );
});
