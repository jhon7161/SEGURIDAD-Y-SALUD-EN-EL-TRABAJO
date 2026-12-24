import fs from 'node:fs';
import { expect, test } from './fixtures';

test('el profesiograma exporta todos los perfiles para la IPS y permite volver', async ({
  page,
}) => {
  await page.goto('/app/sst/salud?seccion=emo', { waitUntil: 'networkidle' });
  await expect(
    page.getByRole('heading', { name: 'Exámenes Médicos Ocupacionales' }),
  ).toBeVisible({ timeout: 20_000 });

  await page
    .locator('.emo-module-nav')
    .getByRole('link', { name: 'Profesiograma' })
    .click();
  await expect(page).toHaveURL(/\/app\/sst\/salud\?seccion=profesiograma/);
  await expect(
    page.getByRole('heading', {
      name: 'Profesiograma por cargo y vigilancia médica',
    }),
  ).toBeVisible({ timeout: 20_000 });

  const exportSection = page.locator('.profesiogram-export');
  await expect(exportSection).toBeVisible();
  await expect(
    exportSection.getByRole('heading', {
      name: 'Descargar el profesiograma de todos los perfiles',
    }),
  ).toBeVisible();
  await expect(exportSection).toContainText(
    'No incluye diagnósticos ni datos clínicos individuales.',
  );

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    exportSection.getByRole('button', { name: 'Descargar Excel' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(
    /^profesiograma-\d{4}-\d{2}-\d{2}\.csv$/,
  );
  const downloadPath = await download.path();
  expect(downloadPath).toBeTruthy();
  const csv = fs.readFileSync(downloadPath!, 'utf8');
  expect(csv).toContain('Empresa;NIT;Cargo');
  expect(csv).toContain('Tipo de EMO');
  expect(csv).toContain('Paraclínico');
  expect(csv.split('\r\n').length).toBeGreaterThan(1);

  const [popup] = await Promise.all([
    page.waitForEvent('popup'),
    exportSection
      .getByRole('button', { name: 'Descargar PDF para IPS' })
      .click(),
  ]);
  await popup.waitForLoadState('domcontentloaded');
  await expect(popup.locator('h1')).toHaveText('Profesiograma por cargo');
  await expect(popup.locator('body')).toContainText(
    'Solicitud de exámenes médicos ocupacionales para la IPS',
  );
  await expect(popup.locator('body')).toContainText(
    'no contiene diagnósticos ni datos clínicos individuales',
  );
  expect(await popup.locator('.profile').count()).toBeGreaterThan(1);
  await expect(popup.locator('.summary')).toContainText('cargos');
  await expect(popup.locator('.profile').first()).toBeVisible();

  await page.getByRole('button', { name: 'Volver atrás' }).click();
  await expect(page).toHaveURL(/\/app\/sst\/salud\?seccion=emo/);

  await page
    .locator('.emo-module-nav')
    .getByRole('link', { name: 'Profesiograma' })
    .click();
  await expect(page).toHaveURL(/\/app\/sst\/salud\?seccion=profesiograma/);
  await page.getByRole('link', { name: 'Volver al Ciclo SG-SST' }).click();
  await expect(page).toHaveURL(/\/app\/sst\?seccion=ciclo/);
});
