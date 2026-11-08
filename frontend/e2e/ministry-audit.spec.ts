import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import {
  e2eAuditorEmail,
  e2eAuditorPassword,
  e2eCompanyName,
} from './config';

test('el auditor del Ministerio evalúa un estándar y deja recomendación', async ({
  page,
}) => {
  await page.goto('/login');
  await page.getByLabel('Correo electrónico').fill(e2eAuditorEmail);
  await page.getByLabel('Contraseña').fill(e2eAuditorPassword);
  await page.getByRole('button', { name: 'Entrar' }).click();

  await expect(page).toHaveURL(/\/app\/sst\/cumplimiento\/auditoria/, { timeout: 20_000 });
  await expect(page.locator('.workspace-company strong')).toHaveText(
    e2eCompanyName,
  );
  await expect(
    page.getByRole('link', { name: 'Panel de auditoría' }),
  ).toBeVisible();

  await page.goto('/app/sst/cumplimiento/auditoria');
  await expect(
    page.getByRole('heading', { name: 'Panel de auditoría del SG-SST' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Estándares evaluados')).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);

  await page.goto('/app/sst/cumplimiento/estandares/1.1.2?tab=auditoria');
  await expect(
    page.getByRole('heading', {
      name: 'Evaluación del auditor del Ministerio',
    }),
  ).toBeVisible({ timeout: 20_000 });

  await page.getByLabel('Resultado').selectOption('conforme_con_observaciones');
  await page.getByLabel('Severidad').selectOption('media');
  await page
    .getByLabel('Hallazgos *')
    .fill(
      'La matriz de responsabilidades está firmada, pero la evidencia no permite verificar la divulgación a todos los niveles.',
    );
  await page
    .getByLabel('Recomendación *')
    .fill(
      'Adjuntar el acta de divulgación firmada y actualizar la matriz con los responsables por cargo antes del cierre.',
    );
  await page.getByLabel('Fecha compromiso de la empresa').fill('2026-12-15');
  await page.getByRole('button', { name: 'Registrar evaluación' }).click();
  await expect(
    page.getByText(
      'Evaluación de auditoría registrada y visible para la empresa.',
    ),
  ).toBeVisible({ timeout: 15_000 });

  await page.goto('/app/sst/cumplimiento/auditoria');
  await expect(
    page.getByRole('heading', { name: 'Panel de auditoría del SG-SST' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Recomendaciones abiertas')).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('accesibilidad WCAG AA del panel y la guía de auditoría', async ({
  page,
}) => {
  await page.goto('/login');
  await page.getByLabel('Correo electrónico').fill(e2eAuditorEmail);
  await page.getByLabel('Contraseña').fill(e2eAuditorPassword);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/app(\/|$)/, { timeout: 20_000 });

  for (const path of [
    '/app/sst/cumplimiento/auditoria',
    '/app/sst/cumplimiento/estandares/1.1.2?tab=guia',
  ]) {
    await page.goto(path);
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
  }
});
