import { test, expect } from './fixtures';

const MAP_2026 = '/app/sst?seccion=mapa&year=2026';

async function openAssistant(page: import('@playwright/test').Page) {
  await page.goto(MAP_2026, { waitUntil: 'domcontentloaded' });
  await expect(
    page.getByRole('heading', { name: 'Los 60 estándares por ciclo PHVA' }),
  ).toBeVisible({ timeout: 30_000 });
  const launcher = page.getByRole('button', { name: 'Abrir Asistente SST' });
  await expect(launcher).toBeVisible();
  await launcher.click();
  const dialog = page.getByRole('dialog', { name: 'Asistente SST' });
  await expect(dialog).toBeVisible();
  return dialog;
}

async function ask(
  page: import('@playwright/test').Page,
  dialog: import('@playwright/test').Locator,
  question: string,
) {
  const input = dialog.getByLabel('Pregunta al Asistente SST');
  await input.fill(question);
  await input.press('Enter');
  await expect(dialog.locator('.sst-assistant-thinking')).toHaveCount(0, {
    timeout: 15_000,
  });
}

test('el Asistente SST abre desde el Mapa PHVA, explica la app y conserva la conversación', async ({
  page,
}) => {
  const dialog = await openAssistant(page);

  await expect(dialog.getByText('Local · sin API externa')).toBeVisible();
  await expect(
    dialog.getByText('Estás en: Mapa PHVA y autoevaluación 0312'),
  ).toBeVisible();
  await expect(dialog.locator('.sst-assistant-answer').first()).toContainText(
    '¿Cómo registro una capacitación?',
  );
  await expect(dialog.getByRole('button', { name: /¿Cómo vamos en el SG-SST\?/ })).toBeVisible();

  await ask(page, dialog, '¿Cómo registro una capacitación?');

  const answer = dialog.locator('.sst-assistant-answer').last();
  await expect(answer.getByRole('heading', { name: '¿Cómo registro una capacitación?' })).toBeVisible();
  await expect(answer).toContainText('Respuesta corta');
  await expect(answer).toContainText('Nuevo registro');
  await expect(
    answer.getByRole('link', { name: /Registrar capacitación/ }),
  ).toHaveAttribute('href', '/app/sst/mejora?new=1&type=capacitacion');
  await expect(answer).toContainText('Base legal');

  // La conversación persiste en sessionStorage durante la sesión de la pestaña.
  await dialog.getByRole('button', { name: 'Cerrar Asistente SST' }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole('button', { name: 'Abrir Asistente SST' }).click();
  await expect(
    page
      .getByRole('dialog', { name: 'Asistente SST' })
      .getByText('¿Cómo registro una capacitación?', { exact: true })
      .last(),
  ).toBeVisible();
});

test('el Asistente SST responde norma vigente, norma derogada, indicador y brechas reales', async ({
  page,
}) => {
  const dialog = await openAssistant(page);
  await expect(dialog.locator('.sst-assistant-contextbar')).toContainText(
    'Datos agregados',
    { timeout: 30_000 },
  );

  // Norma vigente.
  await ask(page, dialog, '¿Qué exige la Resolución 1843 de 2025?');
  let answer = dialog.locator('.sst-assistant-answer').last();
  await expect(answer.getByRole('heading', { name: 'Resolución 1843 de 2025' })).toBeVisible();
  await expect(answer).toContainText('Puntos clave');
  await expect(answer).toContainText('20 años');
  await expect(answer).toContainText('7/11/2025');
  await expect(answer.getByRole('link', { name: /Abrir módulo EMO/ })).toHaveAttribute(
    'href',
    '/app/sst/salud?seccion=emo',
  );
  await expect(answer.locator('.sst-assistant-sources a')).toHaveAttribute(
    'href',
    /funcionpublica\.gov\.co/,
  );

  // Norma derogada: no debe responder como vigente.
  await ask(page, dialog, '¿La Resolución 2346 de 2007 sigue vigente?');
  answer = dialog.locator('.sst-assistant-answer').last();
  await expect(answer.getByRole('heading', { name: /Normas derogadas o reemplazadas/ })).toBeVisible();
  await expect(answer).toContainText('Resolución 1843 de 2025');
  await expect(answer).toContainText('Derogadas o reemplazadas');

  // Norma reportada pero pendiente de verificar.
  await ask(page, dialog, 'Resolución 610 de 2026');
  answer = dialog.locator('.sst-assistant-answer').last();
  await expect(answer).toContainText('610 de 2026');
  await expect(answer).toContainText(/verificar/i);

  // Indicador con resultado real de la empresa demo.
  await ask(page, dialog, '¿Cómo se calcula la prevalencia de enfermedad laboral?');
  answer = dialog.locator('.sst-assistant-answer').last();
  await expect(answer.getByRole('heading', { name: 'Prevalencia de enfermedad laboral' })).toBeVisible();
  await expect(answer).toContainText('Fórmula, meta y fuente');
  await expect(answer).toContainText('100.000');
  await expect(answer).toContainText('Resultado actual');
  await expect(answer).toContainText('por cada 100.000');

  // Diagnóstico con brechas y alertas.
  await ask(page, dialog, '¿Qué brechas tengo?');
  answer = dialog.locator('.sst-assistant-answer').last();
  await expect(
    answer.getByRole('heading', { name: 'Cómo va el SG-SST de tu empresa en 2026' }),
  ).toBeVisible();
  await expect(answer).toContainText('Panorama general');
  await expect(answer).toContainText('Brechas prioritarias');
  await expect(answer).toContainText('Plazos, controles y alertas');
  await expect(answer).toContainText('Siguiente paso recomendado');
  await expect(answer.getByRole('link', { name: /Abrir \d\.\d\.\d/ }).first()).toBeVisible();

  // Nueva conversación limpia el hilo.
  await dialog.getByRole('button', { name: 'Nueva' }).click();
  await expect(dialog.locator('.sst-assistant-answer')).toHaveCount(1);
  await expect(dialog.locator('.sst-assistant-user')).toHaveCount(0);
});

test('el Asistente SST está disponible también fuera del módulo SST', async ({ page }) => {
  await page.goto('/app/colaboradores', { waitUntil: 'domcontentloaded' });
  const launcher = page.getByRole('button', { name: 'Abrir Asistente SST' });
  await expect(launcher).toBeVisible({ timeout: 30_000 });
  await launcher.click();
  const dialog = page.getByRole('dialog', { name: 'Asistente SST' });
  await expect(dialog).toBeVisible();
  await ask(page, dialog, '¿Cómo registro un colaborador?');
  const answer = dialog.locator('.sst-assistant-answer').last();
  await expect(answer.getByRole('heading', { name: 'Colaboradores y perfiles' })).toBeVisible();
  await expect(answer.getByRole('link', { name: /Abrir Colaboradores y perfiles/ })).toHaveAttribute(
    'href',
    '/app/colaboradores',
  );
});

test('el Asistente SST es usable en móvil y cierra con Escape', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const dialog = await openAssistant(page);
  await expect(dialog).toBeVisible();
  const box = await dialog.boundingBox();
  expect(box?.width).toBeGreaterThan(350);
  await expect(dialog.getByLabel('Pregunta al Asistente SST')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Abrir Asistente SST' })).toBeVisible();
});
