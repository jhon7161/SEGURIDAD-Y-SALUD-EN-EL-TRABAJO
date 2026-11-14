import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures';
import { STANDARD_DEFINITIONS } from '../src/features/tenant/sst/standardDefinitions.generated';

const specialCases = [
  {
    code: '1.1.1',
    heading: 'Responsable vigente del SG-SST',
    panel: 'Responsable vigente',
  },
  {
    code: '1.1.3',
    heading: 'Asignación de recursos para el SG-SST',
    panel: 'Proyección de EPP',
  },
  {
    code: '1.1.5',
    heading: 'Trabajadores de alto riesgo y pensión especial',
    panel: 'Mediciones',
  },
];

test('abre en registro y evidencias y deja la guía como opción', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/estandares/1.1.7');
  await expect(
    page.getByRole('heading', { name: 'Capacitación COPASST' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole('tab', { name: 'Registro y evidencias' }),
  ).toHaveAttribute('aria-selected', 'true');
  await expect(
    page.getByRole('heading', { name: 'Capacitación del COPASST' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Agregar ejemplo' }).click();
  const exampleRows = page.locator('.flex-matrix__row--example');
  await expect(
    exampleRows.first().locator('input[aria-label="Sesión"]'),
  ).toHaveValue('Sesión 1');
  await expect(
    exampleRows.locator('input[aria-label="Sesión"]'),
  ).toHaveCount(5);

  await page.getByRole('tab', { name: 'Guía' }).click();
  await expect(
    page.getByRole('heading', { name: 'Cómo implementar este estándar' }),
  ).toBeVisible();
  await expect(page.getByText('Evidencia mínima que debe existir')).toBeVisible();

  await page.getByRole('tab', { name: 'Paquete Ministerio' }).click();
  await expect(
    page.getByRole('heading', { name: 'Paquete Ministerio' }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

for (const special of specialCases) {
  test(`renderiza el componente especial ${special.code}`, async ({ page }) => {
    await page.goto(`/app/sst/cumplimiento/estandares/${special.code}?tab=registro`);
    await expect(
      page.getByRole('heading', { name: special.heading }).first(),
    ).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(special.panel).first()).toBeVisible();

    await page.getByRole('tab', { name: 'Auditoría', exact: true }).click();
    const override = page.locator('.standard-override');
    await expect(
      override.getByRole('heading', { name: 'Ajuste manual auditado' }),
    ).toBeVisible();
    await expect(override.locator('.standard-override-form')).toHaveCount(0);
    await override
      .getByRole('button', { name: 'Configurar ajuste' })
      .click();
    await expect(override.locator('.standard-override-form')).toBeVisible();
    await override.getByRole('button', { name: 'Ocultar' }).click();
    await expect(override.locator('.standard-override-form')).toHaveCount(0);

    await page.getByRole('tab', { name: 'Paquete Ministerio' }).click();
    await expect(
      page.getByRole('heading', { name: 'Paquete Ministerio' }),
    ).toBeVisible();
    await expect(page.locator('.alert--error')).toHaveCount(0);
  });
}

test('4.1.2 toma los participantes de los comités y los peligros de GTC 45', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/estandares/4.1.2?tab=registro');
  await expect(
    page
      .getByRole('heading', {
        name: 'Identificación de peligros con participación de todos los niveles',
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByText(/Matriz alimentada por la aplicación/),
  ).toBeVisible();
  const participants = page
    .locator('textarea[aria-label="Participantes"]')
    .first();
  await expect(participants).not.toHaveValue('');
  await expect(participants).toHaveValue(
    /COPASST|Comité de Convivencia|Felipe|Laura/,
  );
  await expect(
    page.locator('input[aria-label="Peligro"]').first(),
  ).not.toHaveValue('');
  await expect(
    page.getByRole('button', {
      name: /Cargar desde la matriz GTC 45 y los comités/,
    }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('1.1.5 agrega automáticamente trabajadores de alto riesgo por actividad y riesgo', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/estandares/1.1.5?tab=registro');
  await expect(
    page
      .getByRole('heading', {
        name: 'Trabajadores de alto riesgo y pensión especial',
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByText(/Se agregaron automáticamente \d+ trabajador\(es\) de alto riesgo/),
  ).toBeVisible();
  await expect(page.locator('.standard-risk-card').first()).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Agregar automáticamente desde riesgos' }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('1.1.1 busca el responsable por cédula o nombre', async ({ page }) => {
  await page.goto('/app/sst/cumplimiento/estandares/1.1.1?tab=registro');
  await expect(
    page.getByRole('heading', { name: 'Responsable vigente del SG-SST' }),
  ).toBeVisible({ timeout: 20_000 });

  await page.getByRole('button', { name: 'Cambiar' }).click();
  const search = page.getByLabel(
    'Buscar colaborador designado por nombre o cédula',
  );
  await search.fill('Camila');
  await expect(
    page.getByRole('option', { name: /Camila Ramírez/ }),
  ).toBeVisible();
  await page.getByRole('option', { name: /Camila Ramírez/ }).click();
  await expect(page.getByText('Camila Ramírez').first()).toBeVisible();
  await expect(page.getByText('10101004').first()).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el mapa PHVA filtra estándares y abre el componente', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/mapa');
  await expect(
    page.getByRole('heading', { name: 'Los 60 estándares por ciclo PHVA' }),
  ).toBeVisible({ timeout: 20_000 });
  const search = page.getByLabel('Buscar estándar en el mapa PHVA');
  await search.fill('1.1.1');
  await expect(
    page.getByRole('link', { name: 'Abrir componente' }),
  ).toHaveCount(1);
  await page.getByRole('link', { name: 'Abrir componente' }).click();
  await expect(page).toHaveURL(
    /\/app\/sst\/cumplimiento\/estandares\/1\.1\.1/,
  );
  await expect(
    page.getByRole('heading', { name: 'Responsable del SG-SST' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole('tab', { name: 'Registro y evidencias' }),
  ).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('1.1.2 asigna responsabilidades desde la matriz y las retira', async ({
  page,
}) => {
  const responsibility = `E2E responsabilidad ${Date.now()}`;
  await page.goto('/app/sst/cumplimiento/estandares/1.1.2?tab=registro');
  await expect(
    page.getByRole('heading', { name: 'Matriz de responsabilidades SST' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole('heading', {
      name: 'Evidencias específicas del estándar 1.1.2',
    }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', {
      name: 'Sincronizar comités y licencia SST',
    }),
  ).toBeVisible();
  await expect(
    page.getByText(/persona\(s\) detectada\(s\) en comités y licencia/),
  ).toBeVisible();
  await expect(
    page.getByText('Acto de designación, aprobación o asignación firmado'),
  ).toBeVisible();

  await page.getByLabel('Responsabilidad *').fill(responsibility);
  await page.getByRole('button', { name: 'Asignar responsabilidad' }).click();
  await expect(page.getByText(responsibility)).toBeVisible();

  page.once('dialog', (dialog) => void dialog.accept());
  const row = page.getByRole('row', { name: new RegExp(responsibility) });
  await row.getByRole('button', { name: 'Retirar' }).click();
  await expect(page.getByText(responsibility)).toHaveCount(0);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('1.1.4 toma la ARL y los contratos de las afiliaciones existentes', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/estandares/1.1.4?tab=registro');
  await expect(
    page
      .getByRole('heading', {
        name: 'Afiliación al Sistema General de Riesgos Laborales',
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole('heading', {
      name: 'Afiliaciones ARL de los trabajadores',
    }),
  ).toBeVisible();
  await expect(page.getByLabel('ARL (tomada del sistema)')).toHaveValue(
    /ARL/,
  );
  await expect(page.getByText('ARL Sura').first()).toBeVisible();
  await expect(page.getByText('CT-DEMO-004').first()).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('los estándares de matriz usan la hoja flexible con ejemplo', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/estandares/2.7.1?tab=registro');
  await expect(
    page.getByRole('heading', { name: 'Matriz legal SST' }),
  ).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Agregar ejemplo' }).click();
  const exampleRows = page.locator('.flex-matrix__row--example');
  await expect(
    exampleRows.locator('input[aria-label="Norma"]').first(),
  ).toHaveValue('Decreto 1072 de 2015');
  await expect(
    exampleRows.locator('input[aria-label="Norma"]').nth(1),
  ).toHaveValue('Resolución 0312 de 2019');
  await expect(
    exampleRows.locator('input[aria-label="Norma"]'),
  ).toHaveCount(9);
  await expect(
    page.getByRole('columnheader', { name: /Requisito aplicable/ }),
  ).toBeVisible();
  await expect(page.getByLabel('Cumplimiento').first()).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('los comités usan integrantes del módulo y una matriz de actas', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/estandares/1.1.6?tab=registro');
  await expect(
    page.getByRole('heading', { name: 'Actas y participación del COPASST' }),
  ).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Agregar ejemplo' }).click();
  const exampleRows = page.locator('.flex-matrix__row--example');
  await expect(
    exampleRows.locator('input[aria-label="Acta"]').first(),
  ).toHaveValue('Acta 001-2026');
  await expect(
    exampleRows.locator('input[aria-label="Acta"]'),
  ).toHaveCount(6);
  await expect(
    page.getByRole('button', {
      name: 'Imprimir acta Acta 001-2026',
    }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Representantes del empleador' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Representantes de los trabajadores' }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('1.2.2 integra cursos, cuestionarios y certificados de inducción', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/estandares/1.2.2?tab=registro');
  await expect(
    page
      .getByRole('heading', {
        name: 'Inducción y reinducción en SST',
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole('link', { name: 'Crear o editar curso y cuestionario' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Cursos y material de inducción' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', {
      name: 'Certificados de trabajadores aprobados',
    }),
  ).toBeVisible();
  await page.getByLabel('Filtro').selectOption('reinduccion');
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('2.8.1 configura canales y recibe reportes internos', async ({ page }) => {
  await page.goto('/app/sst/cumplimiento/estandares/2.8.1?tab=registro');
  await expect(
    page
      .getByRole('heading', {
        name: 'Canales de comunicación y auto reporte',
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('tab', { name: /Canales/ })).toBeVisible();
  await expect(
    page.getByText('Canal SST · Reporta y protege').first(),
  ).toBeVisible();
  await expect(
    page.getByRole('tab', { name: /Reportes internos/ }),
  ).toBeVisible();
  await page.getByRole('tab', { name: /Reportes internos/ }).click();
  await expect(page.locator('.communication-reports')).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('3.1.1 muestra datos agregados y no la lista de trabajadores', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/estandares/3.1.1?tab=registro');
  await expect(
    page
      .getByRole('heading', {
        name: 'Descripción sociodemográfica y diagnóstico de condiciones de salud',
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole('heading', { name: 'Distribución por sexo' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Rangos de edad' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', {
      name: 'Variables configuradas por la empresa',
    }),
  ).toBeVisible();
  await expect(page.locator('.sociodemographic-summary')).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('3.1.4 y 3.1.6 muestran exámenes y restricciones desde EMO', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/estandares/3.1.4?tab=registro');
  await expect(
    page
      .getByRole('heading', {
        name: 'Evaluaciones médicas ocupacionales',
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('IPS reportantes')).toBeVisible();
  await expect(page.getByText('Reporte por IPS')).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Abrir módulo EMO' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('link', { name: 'Ver restricciones' }),
  ).toHaveCount(0);

  await page.goto('/app/sst/cumplimiento/estandares/3.1.6?tab=registro');
  await expect(
    page
      .getByRole('heading', {
        name: 'Restricciones y recomendaciones médico-laborales',
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Recomendaciones activas')).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Abrir módulo EMO' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('link', { name: 'Ver evaluaciones médicas' }),
  ).toHaveCount(0);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('EMO muestra el informe IPS y el PDF de recomendaciones por trabajador', async ({
  page,
}) => {
  await page.goto('/app/sst/salud/emo');
  await expect(
    page.getByRole('heading', { name: 'Exámenes Médicos Ocupacionales' }),
  ).toBeVisible({ timeout: 20_000 });
  const examTable = page
    .locator('.data-table')
    .filter({ has: page.getByRole('columnheader', { name: 'Restricciones' }) })
    .first();
  await expect(
    examTable.getByRole('columnheader', { name: 'Documentos' }),
  ).toBeVisible();
  await expect(
    examTable.getByRole('button', { name: 'Informe IPS' }).first(),
  ).toBeVisible();
  await expect(
    examTable.getByRole('button', { name: 'Gestionar documentos' }).first(),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('permite ocultar el menú lateral y el componente ya no repite la lista de estándares', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/estandares/1.1.5?tab=registro');
  await expect(
    page.getByRole('heading', {
      name: 'Trabajadores de alto riesgo y pensión especial',
      level: 2,
    }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.standard-navigator')).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Ocultar buscador' }),
  ).toHaveCount(0);
  await page
    .getByRole('button', { name: 'Ocultar panel de empresa' })
    .click();
  await expect(page.locator('.workspace-sidebar')).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Mostrar menú' }),
  ).toBeVisible();
});

test('la matriz EPP se puede editar y el EPP especial tiene documentos', async ({
  page,
}) => {
  await page.goto('/app/sst/operacion/epp');
  await page.getByRole('button', { name: 'Matriz por cargo' }).click();
  await expect(
    page.getByRole('button', { name: 'Editar' }).first(),
  ).toBeVisible();
  await page.getByRole('button', { name: 'EPP especiales' }).click();
  await expect(
    page.getByRole('button', { name: 'Documentos' }).first(),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('2.1.1 publica la política y la divulga dentro de la app', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/estandares/2.1.1?tab=registro');
  await expect(
    page.getByRole('heading', { name: 'Política del SG-SST' }).first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('#standard-field-policy_summary')).toHaveAttribute(
    'rows',
    '7',
  );
  await expect(page.getByText('Publicada', { exact: true })).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Abrir vista del trabajador' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Abrir vista del trabajador' }).click();
  await expect(page).toHaveURL(/\/app\/sst\/direccion\/politica$/);
  await expect(
    page.getByRole('heading', { name: 'Política del SG-SST' }).first(),
  ).toBeVisible();
  await expect(
    page.getByText(/Clínica Demo Integral se compromete/),
  ).toBeVisible();
  await expect(
    page.getByText(/Ya registraste tu acuse|He leído y acepto la política/),
  ).toBeVisible();
  await page
    .getByRole('link', { name: 'Volver a la vista del administrador' })
    .click();
  await expect(page).toHaveURL(/\/app\/sst\/cumplimiento\/estandares\/2\.1\.1/);
  await expect(
    page.getByRole('tab', { name: 'Registro y evidencias' }),
  ).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('3.2.1 registra eventos y filtra soportes FURAT y FUREL', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/estandares/3.2.1?tab=registro');
  await expect(
    page
      .getByRole('heading', {
        name: 'Reporte de accidentes de trabajo y enfermedades laborales',
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Agregar ejemplo' }).click();
  const exampleRows = page.locator('.flex-matrix__row--example');
  await expect(
    exampleRows.locator('input[aria-label="Trabajador"]').first(),
  ).toHaveValue('Jorge Díaz');
  await expect(
    exampleRows.locator('input[aria-label="Trabajador"]'),
  ).toHaveCount(6);
  await expect(
    page.getByRole('heading', { name: 'Soportes FURAT y FUREL' }),
  ).toBeVisible();
  await page.getByLabel('Tipo de soporte').selectOption('FURAT');
  await expect(page.getByLabel('Buscar por trabajador o archivo')).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('3.2.1 y 3.2.2 muestran las investigaciones AT/EL cargadas por el usuario', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/estandares/3.2.2?tab=registro');
  await expect(
    page.getByRole('heading', {
      name: 'Investigación de incidentes, accidentes y enfermedades laborales',
    }).first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole('heading', {
      name: 'Investigaciones cargadas por el usuario',
    }),
  ).toBeVisible();
  await expect(page.getByText(/AT-2026-0142/).first()).toBeVisible();
  await expect(page.getByText(/EL-2026-0087/).first()).toBeVisible();
  await expect(
    page.getByText(/Se cargaron automáticamente \d+ fila\(s\) desde las investigaciones AT\/EL/),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Cargar o editar investigación' }),
  ).toHaveAttribute(
    'href',
    '/app/sst/mejora?type=atel&standard=3.2.2&new=1',
  );
  await expect(
    page.getByRole('columnheader', {
      name: 'PDF investigación / lección aprendida',
    }),
  ).toBeVisible();
  await expect(
    page.getByLabel(
      /Cargar PDF de investigación o lección aprendida/,
    ).first(),
  ).toBeAttached();
  const download = page.waitForResponse(
    (response) =>
      response.url().includes('/v1/tenant/storage/download-url') &&
      response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Ver PDF' }).first().click();
  expect((await download).status()).toBe(200);

  await page.goto('/app/sst/cumplimiento/estandares/3.2.1?tab=registro');
  await expect(
    page.getByRole('heading', {
      name: 'Investigaciones cargadas por el usuario',
    }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole('columnheader', {
      name: 'PDF investigación / lección aprendida',
    }),
  ).toBeVisible();
  await expect(
    page.getByLabel(
      /Cargar PDF de investigación o lección aprendida/,
    ).first(),
  ).toBeAttached();
  const atWithoutPdf = page
    .locator('.atel-investigations tbody tr')
    .filter({ hasText: 'AT-2026-0201' });
  await atWithoutPdf
    .getByLabel(/Cargar PDF de investigación o lección aprendida/)
    .setInputFiles({
      name: 'informe-investigacion-at-2026-0201.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF'),
    });
  await expect(
    page.getByText(/PDF de investigación y lección aprendida cargado/),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    atWithoutPdf.getByRole('button', { name: 'Ver PDF' }),
  ).toBeVisible();
  await expect(page.getByText(/AT-2026-0142/).first()).toBeVisible();
  await expect(
    page.getByText(/Se cargaron automáticamente \d+ fila\(s\) desde los soportes FURAT\/FUREL y las investigaciones AT\/EL/),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);

  await page.goto('/app/sst/cumplimiento/estandares/7.1.3?tab=registro');
  await expect(
    page.getByRole('heading', {
      name: 'Acciones preventivas y correctivas',
      level: 3,
    }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByText(/Acciones preventivas y correctivas con seguimiento/),
  ).toBeVisible();
  await expect(
    page.getByText(/Investigación AT\/EL/).first(),
  ).toBeVisible();
  await expect(
    page.locator('.improvement-plan__table tbody tr').first(),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('4.1.1 trae el resumen de la matriz GTC 45 y siembra la metodología', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/estandares/4.1.1?tab=registro');
  await expect(
    page
      .getByRole('heading', {
        name: 'Metodología de identificación de peligros y valoración de riesgos',
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByText('Metodología alimentada por la matriz GTC 45'),
  ).toBeVisible();
  await expect(page.locator('.gtc45-summary .stat-card')).toHaveCount(4);
  await expect(page.locator('.gtc45-table tbody tr').first()).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Abrir la matriz GTC 45' }),
  ).toHaveCount(1);
  await page
    .getByRole('button', { name: 'Cargar desde la matriz GTC 45' })
    .click();
  await expect(
    page.locator('input[aria-label="Paso"]').first(),
  ).toHaveValue('1. Identificar peligros');
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('5.1.1 y 5.1.2 muestran el plan y las brigadas de Emergencias', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/estandares/5.1.1?tab=registro');
  await expect(
    page
      .getByRole('heading', {
        name: 'Plan de prevención, preparación y respuesta ante emergencias',
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/Plan y simulacros desde Emergencias/)).toBeVisible();
  await expect(page.getByText('Plan vigente')).toBeVisible();
  await expect(page.locator('.emergency-standard-kpis')).toBeVisible();

  await page.goto('/app/sst/cumplimiento/estandares/5.1.2?tab=registro');
  await expect(
    page
      .getByRole('heading', {
        name: 'Brigada de prevención, preparación y respuesta ante emergencias',
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/Brigadas desde Emergencias/)).toBeVisible();
  await expect(page.getByText(/Brigada de evacuación/).first()).toBeVisible();
  await expect(
    page.getByRole('button', {
      name: /Cargar desde las brigadas y sus integrantes/,
    }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el tablero de EMO organiza exámenes, alto riesgo, recomendaciones y custodia', async ({
  page,
}) => {
  await page.goto('/app/sst/salud/emo');
  await expect(
    page.getByRole('heading', { name: 'Exámenes Médicos Ocupacionales' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('tab')).toHaveCount(4);
  await expect(page.locator('.emo-results-count')).toBeVisible();

  await page.getByRole('tab', { name: /Alto riesgo/ }).click();
  await expect(
    page.getByRole('heading', {
      name: 'Programa semestral de trabajadores de alto riesgo',
    }),
  ).toBeVisible();
  await expect(page.locator('.high-risk-emo tbody tr').first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'Abrir 1.1.5' })).toBeVisible();

  await page.getByRole('tab', { name: /Recomendaciones/ }).click();
  await expect(
    page.getByRole('heading', { name: 'Recomendaciones y restricciones' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', {
      name: 'Programa semestral de trabajadores de alto riesgo',
    }),
  ).toHaveCount(0);

  await page.getByRole('tab', { name: /Custodia/ }).click();
  await expect(
    page.getByRole('heading', { name: 'Custodia de historias clínicas' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Cargar documento IPS' }),
  ).toBeVisible();

  await page.getByRole('tab', { name: /Exámenes/ }).click();
  await expect(page.locator('.emo-results-count')).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('1.2.1 muestra el tablero de capacitación con estados y PDF por fila', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/estandares/1.2.1?tab=registro');
  await expect(
    page
      .getByRole('heading', {
        name: 'Programa de capacitación de promoción y prevención',
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByText('Tablero del programa de capacitación'),
  ).toBeVisible();
  const cardsBefore = await page.locator('.training-card').count();
  await page.getByRole('button', { name: 'Agregar ejemplo' }).click();
  await expect(page.locator('.training-board__column')).toHaveCount(4);
  await expect(page.locator('.training-card')).toHaveCount(cardsBefore + 8);
  await expect(page.locator('.training-card').first()).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('6.1.1 precarga los indicadores de la norma y permite agregar otro', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/estandares/6.1.1?tab=registro');
  await expect(
    page
      .getByRole('heading', { name: 'Definición de indicadores del SG-SST' })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByText(/Indicadores de la norma precargados/),
  ).toBeVisible();
  await page
    .getByRole('button', {
      name: 'Cargar desde los indicadores de la norma',
    })
    .click();
  const indicators = page.locator('input[aria-label="Indicador"]');
  await expect(indicators).toHaveCount(16);
  await expect(indicators.first()).toHaveValue('Frecuencia de accidentalidad');
  await expect(
    page.locator('input[aria-label="Fórmula"]').first(),
  ).toHaveValue('(N.º de AT / N.º de trabajadores) × 100');
  await page.getByRole('button', { name: '+ Fila', exact: true }).click();
  await expect(indicators).toHaveCount(17);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('los estándares convertidos a matriz renderizan sin errores', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const standards = [
    ['1.2.1', 'Programa de capacitación de promoción y prevención'],
    ['2.4.1', 'Plan Anual de Trabajo'],
    ['2.5.1', 'Archivo y retención documental'],
    ['3.1.3', 'Información al médico de los perfiles de cargo'],
    ['3.1.9', 'Eliminación de residuos y sistema globalmente armonizado'],
    ['3.3.1', 'Medición de la frecuencia de accidentalidad'],
  ] as const;
  for (const [code, title] of standards) {
    await page.goto(`/app/sst/cumplimiento/estandares/${code}?tab=registro`);
    await expect(
      page.getByRole('heading', { name: title }).first(),
    ).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('.alert--error')).toHaveCount(0);
  }
});

test('las matrices se alimentan de perfiles, peligros y mediciones existentes', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/estandares/3.1.3?tab=registro');
  await expect(
    page
      .getByRole('heading', {
        name: 'Información al médico de los perfiles de cargo',
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole('button', {
      name: /Cargar desde los perfiles de cargo y el profesiograma/,
    }),
  ).toBeVisible();
  await expect(page.getByText(/Se cargaron automáticamente/)).toBeVisible();

  await page.goto('/app/sst/cumplimiento/estandares/4.1.2?tab=registro');
  await expect(
    page
      .getByRole('heading', {
        name: 'Identificación de peligros con participación de todos los niveles',
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/Matriz alimentada por la aplicación/)).toBeVisible();
  await expect(
    page.getByRole('button', {
      name: /Cargar desde la matriz GTC 45 y los comités/,
    }),
  ).toBeVisible();

  await page.goto('/app/sst/cumplimiento/estandares/4.1.4?tab=registro');
  await expect(
    page
      .getByRole('heading', {
        name: 'Mediciones ambientales, químicas, físicas y biológicas',
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByText(/Matriz alimentada por Higiene ocupacional/),
  ).toBeVisible();
  await expect(
    page.getByRole('button', {
      name: /Cargar desde las mediciones de Higiene ocupacional/,
    }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('2.6.1 genera el informe de rendición desde el PHVA', async ({ page }) => {
  await page.goto('/app/sst/cumplimiento/estandares/2.6.1?tab=registro');
  await expect(
    page.getByRole('heading', { name: 'Rendición de cuentas' }).first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/Informe de rendición de cuentas/)).toBeVisible();
  await expect(page.locator('.flex-matrix__table textarea').first()).toHaveValue(
    /Cumplimiento del plan:/,
  );
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el estándar permite navegar al anterior y al siguiente', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/estandares/1.1.2?tab=registro');
  await expect(
    page.getByRole('heading', { name: 'Responsabilidades en el SG-SST' }).first(),
  ).toBeVisible({ timeout: 20_000 });
  await page.getByRole('link', { name: '← 1.1.1' }).click();
  await expect(page).toHaveURL(/estandares\/1\.1\.1/);
  await expect(
    page.getByRole('tab', { name: 'Registro y evidencias' }),
  ).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('link', { name: '1.1.2 →' }).click();
  await expect(page).toHaveURL(/estandares\/1\.1\.2/);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('una fila de matriz permite subir y conservar el PDF de la actividad', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/estandares/2.2.1?tab=registro');
  await expect(
    page.getByRole('heading', { name: 'Objetivos del SG-SST' }).first(),
  ).toBeVisible({ timeout: 20_000 });

  const fileInput = page.getByLabel(
    'Subir PDF de la actividad de la fila 1',
  );
  await fileInput.setInputFiles({
    name: 'actividad-objetivo.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF'),
  });
  await expect(
    page.getByRole('button', { name: 'Ver PDF' }).first(),
  ).toBeVisible({ timeout: 20_000 });

  await page.getByRole('button', { name: 'Guardar avance' }).click();
  await expect(page.getByText('Avance de la matriz guardado.')).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Ver PDF' }).first(),
  ).toBeVisible({ timeout: 20_000 });

  page.once('dialog', (dialog) => void dialog.accept());
  await page.getByLabel('Quitar PDF de la fila 1').click();
  await page.getByRole('button', { name: 'Guardar avance' }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Ver PDF' })).toHaveCount(0);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('3.3.1 toma los trabajadores del cuadro de turnos para el indicador', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/estandares/3.3.1?tab=registro');
  await expect(
    page
      .getByRole('heading', {
        name: 'Medición de la frecuencia de accidentalidad',
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole('heading', {
      name: 'Trabajadores y accidentes reportados',
    }),
  ).toBeVisible();
  await expect(
    page.getByText('IF = (número de AT / número de trabajadores) × 100').first(),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Usar este mes en la matriz' })
    .click();
  await expect(
    page.locator('input[aria-label="Número de trabajadores"]').first(),
  ).not.toHaveValue('');
  await expect(
    page.getByRole('button', { name: 'Cargar meses del año' }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Cargar resultado anual' })
    .click();
  await expect(
    page.locator('input[aria-label="Periodo"]').last(),
  ).toHaveValue('Año 2026');
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('los ejemplos se agregan, se quitan y se fijan sin tocar datos existentes', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/estandares/2.4.1?tab=registro');
  await expect(
    page.getByRole('heading', { name: 'Plan Anual de Trabajo' }).first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole('region', { name: 'Ejemplos de la matriz' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Ver ejemplos por tipo de empresa' }),
  ).toHaveCount(0);

  await page.getByRole('button', { name: 'Agregar ejemplo' }).click();
  await page.getByRole('button', { name: 'Agregar ejemplo' }).click();
  await expect(page.locator('.example-manager__list li')).toHaveCount(2);
  await expect(page.locator('.flex-matrix__row--example')).toHaveCount(16);
  await expect(
    page.getByText(/Las filas y datos existentes no se modificaron/),
  ).toBeVisible();

  page.once('dialog', (dialog) => void dialog.accept());
  await page
    .locator('.example-manager__list li')
    .nth(1)
    .getByRole('button', { name: 'Fijar y quitar los demás' })
    .click();
  await expect(page.locator('.flex-matrix__row--example')).toHaveCount(0);
  await expect(page.locator('.example-manager__batches')).toHaveCount(0);
  await expect(page.getByText(/Ejemplo fijado:/)).toBeVisible();

  await page.getByRole('button', { name: 'Agregar ejemplo' }).click();
  await expect(page.locator('.flex-matrix__row--example')).toHaveCount(8);
  page.once('dialog', (dialog) => void dialog.accept());
  await page.getByRole('button', { name: 'Quitar ejemplos' }).click();
  await expect(page.locator('.flex-matrix__row--example')).toHaveCount(0);
  await expect(
    page.getByText(/Se quitaron 8 fila\(s\) de ejemplo/),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('3.1.7 registra tamizajes y muestra los gráficos de IMC, tensión y glucometría', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/estandares/3.1.7?tab=registro');
  await expect(
    page.getByRole('heading', { name: 'Tamizajes de salud' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByText('Tensión arterial', { exact: true }).first(),
  ).toBeVisible();
  await expect(page.locator('.screening-chart')).toHaveCount(3);

  await page
    .getByLabel('Buscar colaborador del tamizaje por nombre o cédula')
    .fill('Paola');
  await page.getByRole('option', { name: /Paola Martínez/ }).click();
  await page.getByLabel('Fecha del tamizaje').fill('2026-11-14');
  await page.getByLabel('Peso (kg)').fill('70');
  await page.getByLabel('Talla (cm)').fill('170');
  await page.getByLabel('Tensión sistólica (mmHg)').fill('125');
  await page.getByLabel('Tensión diastólica (mmHg)').fill('82');
  await page.getByLabel('Glucometría (mg/dL)').fill('98');
  await page.getByLabel('Notas u observaciones').fill('Tamizaje E2E');
  await expect(page.getByText(/24,2 · Normal/)).toBeVisible();
  await page.getByRole('button', { name: 'Guardar tamizaje' }).click();
  await expect(page.getByText(/Tamizaje guardado/)).toBeVisible({
    timeout: 20_000,
  });
  const screeningRow = page
    .locator('.screening-history tbody tr')
    .filter({ hasText: 'Tamizaje E2E' });
  await expect(screeningRow).toHaveCount(1);
  await expect(page.locator('.screening-chart svg')).toHaveCount(3);

  page.once('dialog', (dialog) => void dialog.accept());
  await screeningRow.getByRole('button', { name: 'Eliminar' }).click();
  await expect(page.getByText(/Tamizaje eliminado/)).toBeVisible({
    timeout: 20_000,
  });
  await expect(
    page.locator('.screening-history tbody tr').filter({ hasText: 'Tamizaje E2E' }),
  ).toHaveCount(0);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('2.9.1 permite adjuntar contratos y facturas con su PDF', async ({
  page,
}) => {
  const documentNumber = `CT-E2E-${Date.now()}`;
  await page.goto('/app/sst/cumplimiento/estandares/2.9.1?tab=registro');
  await expect(
    page.getByRole('heading', { name: 'Contratos y facturas' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByLabel('Tipo de documento')).toBeVisible();
  await expect(
    page.getByLabel('PDF de Cámara de Comercio del proveedor'),
  ).toBeVisible();
  await expect(page.getByLabel('PDF de RUT del proveedor')).toBeVisible();
  await expect(
    page.getByLabel('PDF de Certificado SG-SST del proveedor'),
  ).toBeVisible();
  await page.getByLabel('Número o referencia').fill(documentNumber);
  await page.getByLabel('Proveedor o contratista').fill('Proveedor E2E');
  await page.getByLabel('Razón social').fill('Proveedor E2E S.A.S.');
  await page.getByLabel('NIT').fill('900123456-7');
  await page.getByLabel('Fecha del documento').fill('2026-11-14');
  await page.getByLabel('Valor (COP, opcional)').fill('1500000');
  await page.getByLabel('PDF del contrato o factura').setInputFiles({
    name: 'contrato-e2e.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF'),
  });
  for (const [label, name] of [
    ['PDF de Cámara de Comercio del proveedor', 'camara-comercio-e2e.pdf'],
    ['PDF de RUT del proveedor', 'rut-e2e.pdf'],
    ['PDF de Certificado SG-SST del proveedor', 'sgsst-e2e.pdf'],
  ] as const) {
    await page.getByLabel(label).setInputFiles({
      name,
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF'),
    });
  }
  await page.getByLabel('Estado de verificación').selectOption('Verificado');
  await page.getByLabel('Fecha de verificación').fill('2026-11-14');
  await page.getByRole('button', { name: 'Guardar documento' }).click();
  await expect(
    page.getByText(/Contrato o factura guardado con su verificación legal/),
  ).toBeVisible({ timeout: 20_000 });
  const documentRow = page
    .locator('.procurement-documents__list tbody tr')
    .filter({ hasText: documentNumber });
  await expect(documentRow).toHaveCount(1);
  await expect(documentRow).toContainText('Verificado');
  await expect(
    documentRow.getByText(/Ver documentos \(3\)/),
  ).toBeVisible();
  await expect(
    documentRow.getByRole('button', { name: 'Ver PDF' }),
  ).toBeVisible();

  page.once('dialog', (dialog) => void dialog.accept());
  await documentRow.getByRole('button', { name: 'Eliminar' }).click();
  await expect(page.getByText(/Documento eliminado/)).toBeVisible({
    timeout: 20_000,
  });
  await expect(
    page
      .locator('.procurement-documents__list tbody tr')
      .filter({ hasText: documentNumber }),
  ).toHaveCount(0);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('2.3.1 evalúa el SG-SST por ciclos PHVA con rol de evaluador', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/estandares/2.3.1?tab=registro');
  await expect(
    page.getByRole('heading', { name: 'Evaluación inicial del SG-SST', level: 3 }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByLabel('Rol de quien evalúa')).toBeVisible();
  await page.getByLabel('Rol de quien evalúa').selectOption('consultor');
  await page.getByLabel('Nombre del evaluador').fill('Consultor E2E');
  await page.getByLabel('Fecha de evaluación').fill('2026-11-14');
  await page.getByRole('button', { name: 'Guardar datos' }).click();
  await expect(page.getByText(/Datos de la evaluación inicial guardados/)).toBeVisible(
    { timeout: 20_000 },
  );
  await expect(
    page.getByRole('tab', { name: /II. Hacer/ }),
  ).toBeVisible();
  await page.getByRole('tab', { name: /II. Hacer/ }).click();
  await expect(page.locator('.initial-evaluation__item').first()).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Ver formato oficial 0312' }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('4.2.4 crea equipos, inspecciones y acciones que alimentan la matriz y 7.1.1', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/estandares/4.2.4?tab=registro');
  await expect(
    page.getByRole('heading', {
      name: 'Equipos, inspecciones y mantenimiento',
    }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.locator('.equipment-panel tbody tr').filter({ hasText: 'Montacargas' }),
  ).toBeVisible();
  await expect(
    page.locator('input[aria-label="Inspección"]').first(),
  ).toHaveValue(/Montacargas/);
  await expect(
    page.getByText(/Se agregaron \d+ registro\(s\) nuevo\(s\) desde las inspecciones de equipos/),
  ).toBeVisible();
  await page.getByRole('button', { name: /Nuevo equipo/ }).click();
  await expect(
    page.getByRole('heading', { name: 'Nuevo equipo' }),
  ).toBeVisible();
  await expect(page.getByLabel('Ficha técnica del equipo')).toBeVisible();
  await page
    .locator('.modal')
    .getByRole('button', { name: 'Cerrar', exact: true })
    .click();

  await page.goto('/app/sst/cumplimiento/estandares/7.1.1?tab=registro');
  await expect(
    page.getByRole('heading', {
      name: 'Acciones preventivas y correctivas',
      level: 3,
    }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByLabel('Filtrar por estándar')).toHaveValue('7.1.1');
  await expect(
    page.getByText(/Acción preventiva · Montacargas/).first(),
  ).toBeVisible();
  await expect(
    page.getByText(/Acción correctiva · Montacargas/).first(),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el plan de mejoramiento es único y filtra por estándar', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/estandares/7.1.1?tab=registro');
  await expect(
    page.getByLabel('Filtrar por estándar'),
  ).toHaveValue('7.1.1');
  await page.getByRole('button', { name: /Nueva acción/ }).click();
  const actionDialog = page.locator('.modal');
  await actionDialog
    .getByLabel('Acción de mejora', { exact: true })
    .fill('Acción E2E del plan unificado');
  await actionDialog.getByLabel('Origen', { exact: true }).fill('Auditoría E2E');
  await actionDialog
    .getByLabel('Responsable', { exact: true })
    .fill('SST E2E');
  await actionDialog
    .getByLabel('Fecha de compromiso', { exact: true })
    .fill('2026-12-15');
  await page.getByRole('button', { name: 'Guardar acción' }).click();
  await expect(page.getByText(/Acción creada y agregada al plan/)).toBeVisible({
    timeout: 20_000,
  });
  const actionRow = page
    .locator('.improvement-plan__table tbody tr')
    .filter({ hasText: 'Acción E2E del plan unificado' });
  await expect(actionRow).toHaveCount(1);

  await page.goto('/app/sst/cumplimiento/estandares/7.1.2?tab=registro');
  await expect(page.getByLabel('Filtrar por estándar')).toHaveValue('7.1.2');
  await expect(
    page.getByText('Acción E2E del plan unificado'),
  ).toHaveCount(0);

  await page.goto('/app/sst/cumplimiento/estandares/7.1.4?tab=registro');
  await expect(page.getByLabel('Filtrar por estándar')).toHaveValue('7.1.4');
  const planRow = page
    .locator('.improvement-plan__table tbody tr')
    .filter({ hasText: 'Acción E2E del plan unificado' });
  await expect(planRow).toHaveCount(1);
  page.once('dialog', (dialog) => void dialog.accept());
  await planRow.getByRole('button', { name: 'Eliminar' }).click();
  await expect(page.getByText(/Acción eliminada del plan/)).toBeVisible({
    timeout: 20_000,
  });
  await expect(
    page.getByText('Acción E2E del plan unificado'),
  ).toHaveCount(0);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('la entrega de EPP se acepta con usuario y contraseña en el teléfono de SST', async ({
  page,
}) => {
  await page.goto('/app/sst/operacion/entrega-epp');
  await expect(
    page.getByRole('heading', {
      name: 'Entrega de EPP con identificación biométrica',
    }),
  ).toBeVisible({ timeout: 20_000 });
  await page.getByLabel('Buscar trabajador').fill('Paola');
  await page
    .locator('.delivery-worker-card')
    .filter({ hasText: 'Paola' })
    .first()
    .click();
  await page
    .getByRole('button', { name: 'Capturar huella y verificar' })
    .click();
  await expect(page.getByText(/Identidad verificada: Paola/)).toBeVisible({
    timeout: 20_000,
  });
  await expect(
    page.getByRole('heading', { name: 'Aceptación del trabajador en el teléfono' }),
  ).toBeVisible({ timeout: 20_000 });
  await page
    .getByLabel('Correo o documento del trabajador')
    .fill('empleado@demo-integral.com');
  await page
    .getByLabel('Contraseña del trabajador')
    .fill('DemoVamostio2026!');
  await page
    .getByRole('button', { name: 'Aceptar con usuario y contraseña' })
    .click();
  await expect(
    page.getByText(/Aceptación registrada por Paola Martínez/),
  ).toBeVisible({ timeout: 20_000 });
  await page
    .getByRole('button', { name: 'Confirmar entrega y generar comprobante' })
    .click();
  await expect(
    page.getByText(/Entrega registrada y sellada con hash SHA-256/),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('las matrices permiten filtrar cualquier columna como una hoja de cálculo', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/estandares/3.3.1?tab=registro');
  await expect(
    page
      .getByRole('heading', {
        name: 'Medición de la frecuencia de accidentalidad',
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Agregar ejemplo' }).click();
  await expect(page.locator('.flex-matrix__row--example')).toHaveCount(12);
  const totalRows = await page
    .locator('.flex-matrix__table tbody tr')
    .count();

  const periodFilter = page.getByLabel('Filtrar Periodo');
  await expect(periodFilter).toBeVisible();
  await periodFilter.fill('Noviembre');
  await expect(page.locator('.flex-matrix__toolbar')).toContainText(
    `1 de ${totalRows} filas`,
  );
  await expect(page.locator('.flex-matrix__table tbody tr')).toHaveCount(1);

  await periodFilter.fill('Diciembre');
  await expect(page.locator('.flex-matrix__toolbar')).toContainText(
    `1 de ${totalRows} filas`,
  );
  await expect(page.locator('.flex-matrix__table tbody tr')).toHaveCount(1);

  await page.getByRole('button', { name: 'Limpiar filtros' }).first().click();
  await expect(page.locator('.flex-matrix__toolbar')).toContainText(
    `${totalRows} filas`,
  );
  await expect(page.locator('.flex-matrix__table tbody tr')).toHaveCount(
    totalRows,
  );
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('3.3.2 a 3.3.5 calculan los indicadores con AT/EL existentes', async ({
  page,
}) => {
  const cases = [
    {
      code: '3.3.2',
      heading: 'Medición de la severidad de accidentalidad',
      result: '36.36 %',
      event: 'AT-2026-0201',
    },
    {
      code: '3.3.3',
      heading: 'Medición de la mortalidad por accidentes de trabajo',
      result: '0.00 %',
      event: 'AT-2026-0142',
    },
    {
      code: '3.3.4',
      heading: 'Medición de la prevalencia de enfermedad laboral',
      result: '9.09 %',
      event: 'EL-2025-0004',
    },
    {
      code: '3.3.5',
      heading: 'Medición de la incidencia de enfermedad laboral',
      result: '4.55 %',
      event: 'EL-2026-0087',
    },
  ];

  for (const item of cases) {
    await page.goto(
      `/app/sst/cumplimiento/estandares/${item.code}?tab=registro`,
    );
    await expect(
      page.getByRole('heading', { name: item.heading }).first(),
    ).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('.sst-indicator-result strong')).toHaveText(
      item.result,
    );
    await expect(page.locator('.sst-indicator-process')).toBeVisible();
    await expect(
      page.getByRole('heading', {
        name: 'Cómo se construye el indicador',
      }),
    ).toBeVisible();
    await expect(page.getByText('Fuente de datos').first()).toBeVisible();
    await expect(page.locator('.sst-indicator-result-section')).toBeVisible();
    await expect(page.locator('.sst-indicator-events')).toContainText(
      item.event,
    );
    await expect(page.getByText('Fórmula del artículo 30').first()).toBeVisible();
    await expect(page.locator('.alert--error')).toHaveCount(0);
  }
});

test('3.3.6 toma las incapacidades de origen común del cuadro de turnos', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/estandares/3.3.6?tab=registro');
  await expect(
    page
      .getByRole('heading', {
        name: 'Medición del ausentismo por causa médica',
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByText('Ausentismo alimentado por el cuadro de turnos'),
  ).toBeVisible();
  await expect(
    page.getByText('Incapacidad común (EPS)').first(),
  ).toBeVisible();
  await expect(page.locator('.sst-indicator-process')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Cómo se construye el indicador' }),
  ).toBeVisible();
  await expect(page.locator('.sst-indicator-result-section')).toBeVisible();
  await expect(
    page.locator('input[aria-label="Periodo"]').first(),
  ).toHaveValue(/2026/);
  await expect(page.locator('.flex-matrix__table tbody tr').first()).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('la página de mediciones muestra las fuentes y el cuadro de turnos', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/mediciones');
  await expect(
    page.getByRole('heading', {
      name: 'Indicadores 3.3: accidentalidad y ausentismo',
    }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByText('Frecuencia de accidentalidad').first(),
  ).toBeVisible();
  await expect(
    page.getByText('Ausentismo por causa médica', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Cuadro de turnos · incapacidad común'),
  ).toBeVisible();
  await expect(
    page.getByText('Trabajadores (denominador)'),
  ).toBeVisible();
  await expect(page.getByText('9.09 %').first()).toBeVisible();
  await expect(page.getByText('36.36 %').first()).toBeVisible();
  await expect(page.getByText('4.55 %').first()).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Abrir cuadro de turnos' }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('4.2.5 muestra el componente de mantenimiento industrial', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/estandares/4.2.5?tab=registro');
  await expect(
    page
      .getByRole('heading', {
        name: 'Mantenimiento periódico de instalaciones, equipos, máquinas y herramientas',
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByText('Seguridad industrial · mantenimiento periódico'),
  ).toBeVisible();
  await expect(page.getByText('Registros de mantenimiento')).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Registrar mantenimiento' }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('4.2.3 permite crear y editar PON flexibles', async ({ page }) => {
  await page.goto('/app/sst/cumplimiento/estandares/4.2.3?tab=registro');
  await expect(
    page.getByRole('heading', {
      name: 'Procedimientos operativos normalizados (PON)',
    }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.pon-card').first()).toBeVisible();
  await page.getByRole('button', { name: 'Nuevo PON' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Nuevo PON' })).toBeVisible();
  await expect(dialog.getByLabel('Código del PON *')).toBeVisible();
  await expect(dialog.getByLabel('Desarrollo del procedimiento')).toBeVisible();
  await expect(dialog.locator('.pon-step-row')).toHaveCount(1);
  await page.getByRole('button', { name: 'Cancelar' }).last().click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el colaborador ve sus responsabilidades SST en Mi perfil', async ({
  browser,
}) => {
  const context = await browser.newContext({
    baseURL: 'http://localhost:5173',
  });
  const page = await context.newPage();
  try {
    await page.goto('/login');
    await page.locator('input[type="email"]').fill('empleado@demo-integral.com');
    await page
      .locator('input[type="password"]')
      .fill('DemoVamostio2026!');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page).toHaveURL(/\/app(\/|$)/, { timeout: 20_000 });
    await page.goto('/app/mi-perfil');
    await expect(page).toHaveURL(/\/app\/mi-perfil/, { timeout: 20_000 });
    await expect(
      page.getByRole('heading', { name: 'Mis responsabilidades en SST' }),
    ).toBeVisible();
    await expect(
      page.getByText(/Cumplir las normas de seguridad/),
    ).toBeVisible();
    await expect(
      page.getByText(/Participar en la identificación de peligros/),
    ).toBeVisible();
    await expect(page.locator('.alert--error')).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test('los 60 estándares abren su componente sin errores', async ({ page }) => {
  test.setTimeout(600_000);
  for (const standard of STANDARD_DEFINITIONS) {
    await page.goto(`/app/sst/cumplimiento/estandares/${standard.code}?tab=registro`);
    await expect(
      page.getByRole('heading', { name: standard.title }).first(),
    ).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('.alert--error')).toHaveCount(0);
  }
});

test('la autoevaluación muestra el formato oficial 0312 y el artículo 28', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/mapa');
  await expect(
    page.getByText('Artículo 28 · Planes de mejoramiento', { exact: true }),
  ).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Ver formato oficial 0312' }).click();
  await expect(
    page.getByText('Estándares mínimos del SG-SST', { exact: true }),
  ).toBeVisible();
  await expect(page.getByText('TOTALES', { exact: true })).toBeVisible();
  await expect(
    page.getByText('Firma del empleador o contratante', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Firma del responsable de la ejecución del SG-SST', {
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el mapa PHVA agrupa los 60 estándares sin duplicados', async ({
  page,
}) => {
  await page.goto('/app/sst/cumplimiento/mapa');
  await expect(
    page.getByRole('heading', {
      name: 'Los 60 estándares por ciclo PHVA',
    }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByLabel('Año de autoevaluación')).toBeVisible();
  await expect(page.locator('.self-assessment-planbar')).toBeVisible();
  await expect(page.locator('.sst-phva-summary__item')).toHaveCount(5);
  for (const cycle of [
    'I. Planear',
    'II. Hacer',
    'III. Verificar',
    'IV. Actuar',
  ]) {
    await expect(page.getByRole('heading', { name: cycle })).toBeVisible();
  }
  await expect(
    page.getByRole('link', { name: 'Abrir componente' }),
  ).toHaveCount(60);
  await expect(
    page.getByText(/Validación: los 60 estándares están presentes/),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el tablero SST organiza el sistema en una sola ruta por dominios', async ({
  page,
}) => {
  await page.goto('/app/sst');
  await expect(
    page.getByRole('heading', { name: 'Tablero del SG-SST' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole('heading', { name: 'Dirección y gobierno' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Riesgos y controles' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Salud ocupacional' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Cumplimiento y auditoría' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'SST · SG-SST' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'SST · Dirección' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('link', { name: 'Abrir mapa PHVA' }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Panel de auditoría' }),
  ).toBeVisible();
  await expect(
    page
      .locator('.sst-overview__responsible')
      .getByText('Responsable del SG-SST', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Ver responsable e historial' }),
  ).toBeVisible();
  await expect(page.locator('.sst-domain-card')).toHaveCount(8);
  await expect(page.locator('.sst-domain-card__standards-link')).toHaveCount(8);
  await expect(
    page
      .locator('.sst-domain-card')
      .filter({ hasText: 'Salud ocupacional' })
      .locator('.sst-domain-card__standards-link'),
  ).toContainText('18');

  await expect(page.locator('.sst-subnav')).toHaveCount(0);
  await expect(
    page
      .locator('.sst-domain-card')
      .filter({ hasText: 'Dirección y gobierno' })
      .getByRole('link', { name: 'Actividad económica' }),
  ).toBeVisible();
  const domains = page.getByRole('navigation', {
    name: 'Dominios del SG-SST',
  });
  await expect(domains.getByRole('link', { name: 'Dirección' })).toBeVisible();
  await expect(
    domains.getByRole('link', { name: 'Riesgos y controles' }),
  ).toBeVisible();
  await domains.getByRole('link', { name: 'Cumplimiento' }).click();
  await expect(page).toHaveURL(/\/app\/sst\/dominios\/compliance/);
  const complianceSubnav = page.getByRole('navigation', {
    name: 'Secciones de Cumplimiento',
  });
  await expect(
    complianceSubnav.getByRole('link', { name: 'Estándares del dominio' }),
  ).toBeVisible();
  await expect(
    complianceSubnav.getByRole('link', { name: 'Herramientas del dominio' }),
  ).toBeVisible();
  await expect(
    complianceSubnav.getByRole('link', { name: 'Mapa PHVA' }),
  ).toHaveCount(0);
  await expect(
    complianceSubnav.getByRole('link', { name: 'Tablero SST' }),
  ).toHaveCount(0);
  const complianceTools = page.locator('.sst-domain-tools');
  await complianceTools
    .getByRole('button', { name: /Herramientas del dominio/ })
    .click();
  await expect(
    complianceTools.getByRole('link', { name: 'Mapa PHVA' }),
  ).toBeVisible();
  await expect(
    complianceTools.getByRole('link', { name: 'Auditoría Ministerio' }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el dominio Salud ocupacional abre en pantalla completa con sus 18 estándares', async ({
  page,
}) => {
  await page.goto('/app/sst');
  const healthCard = page
    .locator('.sst-domain-card')
    .filter({ hasText: 'Salud ocupacional' });
  await expect(healthCard).toBeVisible({ timeout: 20_000 });
  await healthCard.locator('.sst-domain-card__standards-link').click();
  await expect(page).toHaveURL(/\/app\/sst\/dominios\/health/);
  await expect(
    page.getByRole('heading', { name: 'Salud ocupacional', level: 1 }),
  ).toBeVisible();
  const subnav = page.getByRole('navigation', {
    name: 'Secciones de Salud ocupacional',
  });
  await expect(
    subnav.getByRole('link', { name: 'Estándares del dominio' }),
  ).toBeVisible();
  await expect(
    subnav.getByRole('link', { name: 'Herramientas del dominio' }),
  ).toBeVisible();
  const sectionLinks = page.locator('.sst-domain-hero__quick-links a');
  await expect(sectionLinks).toHaveCount(3);
  await expect(sectionLinks.nth(0)).toContainText(
    'Medicina del trabajo y promoción',
  );
  await expect(sectionLinks.nth(1)).toContainText(
    'Reporte e investigación AT/EL',
  );
  await expect(sectionLinks.nth(2)).toContainText('Indicadores y medición');
  await expect(page.locator('.sst-domain-standard-card')).toHaveCount(0);
  await expect(
    page.getByText(
      'Elige un grupo para ver sus estándares y abrir el componente.',
    ),
  ).toBeVisible();

  const tools = page.locator('.sst-domain-tools');
  await expect(
    tools.getByRole('button', { name: /Herramientas del dominio/ }),
  ).toBeVisible();
  await tools.getByRole('button', { name: /Herramientas del dominio/ }).click();
  await expect(
    tools.getByRole('link', { name: 'Exámenes EMO' }),
  ).toBeVisible();

  const search = page.getByLabel('Buscar estándar');
  await search.fill('3.3.2');
  await expect(page.locator('.sst-domain-standard-card')).toHaveCount(1);
  await page.getByRole('button', { name: 'Limpiar filtros' }).click();
  await expect(page.locator('.sst-domain-standard-card')).toHaveCount(0);

  await sectionLinks.nth(2).click();
  await expect(page.locator('.sst-domain-standard-card')).toHaveCount(6);
  await expect(
    page.getByText('Medición de la severidad de accidentalidad'),
  ).toBeVisible();

  await page
    .locator('.sst-domain-standard-card')
    .filter({ hasText: '3.3.2' })
    .click();
  await expect(page).toHaveURL(/\/app\/sst\/dominios\/health/);
  await expect(page.locator('#sst-domain-workspace')).toBeVisible();
  await expect(
    page
      .getByRole('heading', {
        name: 'Medición de la severidad de accidentalidad',
      })
      .first(),
  ).toBeVisible();
  await expect(
    page.getByRole('tab', { name: 'Registro y evidencias' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: '← Volver a estándares' }),
  ).toBeVisible();
  await expect(page.locator('.standard-workspace-breadcrumb')).toHaveCount(0);
  await page.getByRole('button', { name: '← Volver a estándares' }).click();
  await expect(page.locator('.sst-domain-standard-card')).toHaveCount(6);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el dominio Dirección separa sus estándares de las herramientas', async ({
  page,
}) => {
  await page.goto('/app/sst/dominios/direction');
  await expect(
    page.getByRole('heading', { name: 'Dirección y gobierno', level: 1 }),
  ).toBeVisible({ timeout: 20_000 });

  const sectionLinks = page.locator('.sst-domain-hero__quick-links a');
  await expect(sectionLinks).toHaveCount(6);
  await expect(sectionLinks.nth(0)).toContainText(
    'Recursos y responsabilidades',
  );
  await expect(sectionLinks.nth(1)).toContainText('Política');
  await expect(sectionLinks.nth(2)).toContainText('Objetivos');
  await expect(sectionLinks.nth(3)).toContainText('Plan anual');
  await expect(sectionLinks.nth(4)).toContainText('Rendición de cuentas');
  await expect(sectionLinks.nth(5)).toContainText('Gestión del cambio');
  await expect(
    page.locator('.sst-domain-hero__quick-links').getByText('Actividad económica'),
  ).toHaveCount(0);

  await expect(page.locator('.sst-domain-standard-card')).toHaveCount(0);
  const tools = page.locator('.sst-domain-tools');
  await tools.getByRole('button', { name: /Herramientas del dominio/ }).click();
  await expect(
    tools.getByRole('link', { name: 'Actividad económica' }),
  ).toBeVisible();
  await expect(
    tools.getByRole('link', { name: 'Política SST' }),
  ).toHaveCount(0);
  await expect(
    tools.getByRole('link', { name: 'Responsable SST e historial' }),
  ).toHaveCount(0);
  await expect(
    tools.getByRole('link', { name: 'Responsabilidades SST' }),
  ).toHaveCount(0);

  const subnav = page.getByRole('navigation', {
    name: 'Secciones de Dirección',
  });
  await expect(
    subnav.getByRole('link', { name: 'Tablero SST' }),
  ).toHaveCount(0);
  await expect(
    subnav.getByRole('link', { name: 'Herramientas del dominio' }),
  ).toBeVisible();

  await sectionLinks.nth(4).click();
  await expect(page).toHaveURL(/\/app\/sst\/dominios\/direction/);
  await expect(page.locator('#sst-domain-workspace')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Rendición de cuentas' }).first(),
  ).toBeVisible();
  await page.getByRole('button', { name: '← Volver a estándares' }).click();
  await expect(sectionLinks).toHaveCount(6);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el dominio Personas abre los comités dentro del mismo espacio', async ({
  page,
}) => {
  await page.goto('/app/sst/dominios/people');
  await expect(
    page.getByRole('heading', { name: 'Personas y cultura', level: 1 }),
  ).toBeVisible({ timeout: 20_000 });
  const tools = page.locator('.sst-domain-tools');
  await tools.getByRole('button', { name: /Herramientas del dominio/ }).click();
  await tools
    .getByRole('button', { name: 'Comités y elecciones', exact: true })
    .click();
  await expect(page).toHaveURL(/\/app\/sst\/dominios\/people/);
  await expect(
    page.getByRole('heading', { name: 'Comités y elecciones' }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: '← Volver a estándares' }),
  ).toBeVisible();
  await page.getByRole('button', { name: '← Volver a estándares' }).click();
  await expect(page.locator('.sst-domain-toolbar')).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el dominio Riesgos abre higiene y mediciones ambientales dentro del mismo espacio', async ({
  page,
}) => {
  await page.goto('/app/sst/dominios/risks');
  await expect(
    page.getByRole('heading', { name: 'Riesgos y controles', level: 1 }),
  ).toBeVisible({ timeout: 20_000 });
  const tools = page.locator('.sst-domain-tools');
  await tools.getByRole('button', { name: /Herramientas del dominio/ }).click();
  await tools
    .getByRole('button', { name: 'Higiene ocupacional', exact: true })
    .click();
  await expect(page).toHaveURL(/\/app\/sst\/dominios\/risks/);
  await expect(
    page.getByRole('heading', {
      name: 'Higiene ocupacional y caracterización de áreas',
    }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Mediciones ambientales' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: '← Volver a estándares' }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('los espacios embebidos del dominio no desbordan en móvil', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });

  const expectNoOverflow = async () => {
    const metrics = await page.evaluate(() => ({
      viewport: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.viewport + 2);
  };

  await page.goto('/app/sst/dominios/people');
  await page
    .getByRole('button', { name: /Herramientas del dominio/ })
    .click();
  await page
    .getByRole('button', { name: 'Comités y elecciones', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Comités y elecciones' }).first(),
  ).toBeVisible({ timeout: 20_000 });
  await expectNoOverflow();

  await page.goto('/app/sst/dominios/risks');
  await page
    .getByRole('button', { name: /Herramientas del dominio/ })
    .click();
  await page
    .getByRole('button', { name: 'Higiene ocupacional', exact: true })
    .click();
  await expect(
    page.getByRole('heading', {
      name: 'Higiene ocupacional y caracterización de áreas',
    }),
  ).toBeVisible({ timeout: 20_000 });
  await expectNoOverflow();

  await page.goto('/app/sst/dominios/health');
  await page
    .locator('.sst-domain-hero__quick-links a')
    .filter({ hasText: 'Indicadores y medición' })
    .click();
  await page
    .locator('#grupo-3-3 .sst-domain-standard-card')
    .filter({ hasText: '3.3.2' })
    .click();
  await expect(page.locator('#sst-domain-workspace')).toBeVisible({
    timeout: 20_000,
  });
  await expectNoOverflow();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el dominio conserva las herramientas abiertas al volver', async ({
  page,
}) => {
  await page.goto('/app/sst/dominios/direction');
  const tools = page.locator('.sst-domain-tools');
  const toolsToggle = tools.getByRole('button', {
    name: /Herramientas del dominio/,
  });
  await expect(toolsToggle).toBeVisible({ timeout: 20_000 });
  await toolsToggle.click();
  await expect(
    tools.getByRole('link', { name: 'Actividad económica' }),
  ).toBeVisible();

  await tools.getByRole('link', { name: 'Actividad económica' }).click();
  await expect(page).toHaveURL(/\/app\/sst\/direccion\/actividad-economica/);
  await page
    .getByRole('navigation', { name: 'Secciones de Dirección' })
    .getByRole('link', { name: 'Herramientas del dominio' })
    .click();

  await expect(page).toHaveURL(
    /\/app\/sst\/dominios\/direction#herramientas/,
  );
  await expect(
    tools.getByRole('link', { name: 'Actividad económica' }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el botón superior Salud ocupacional abre el dominio completo', async ({
  page,
}) => {
  await page.goto('/app/sst');
  const domainNav = page.getByRole('navigation', {
    name: 'Dominios del SG-SST',
  });
  await domainNav
    .getByRole('link', { name: 'Salud ocupacional' })
    .click();
  await expect(page).toHaveURL(/\/app\/sst\/dominios\/health/);
  await expect(
    page.getByRole('heading', { name: 'Salud ocupacional', level: 1 }),
  ).toBeVisible();
  await expect(page.locator('.sst-domain-standard-card')).toHaveCount(0);
  await expect(
    page.getByRole('link', { name: 'Estándares del dominio' }),
  ).toBeVisible();
  const tools = page.locator('.sst-domain-tools');
  await tools.getByRole('button', { name: /Herramientas del dominio/ }).click();
  await expect(
    tools.getByRole('link', { name: 'Exámenes EMO' }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('las rutas antiguas redirigen a la ruta única del SG-SST', async ({
  page,
}) => {
  await page.goto('/app/politica-sst');
  await expect(page).toHaveURL(/\/app\/sst\/direccion\/politica$/);
  await page.goto('/app/sst/estandares/1.1.2?tab=guia');
  await expect(page).toHaveURL(
    /\/app\/sst\/cumplimiento\/estandares\/1\.1\.2\?tab=guia$/,
  );
  await page.goto('/app/sst/matrices');
  await expect(page).toHaveURL(/\/app\/sst\/riesgos\/matrices$/);
  await page.goto('/app/sst/cumplimiento/autoevaluacion');
  await expect(page).toHaveURL(/\/app\/sst\/cumplimiento\/mapa$/);
  await page.goto('/app/sst/cumplimiento/estandares');
  await expect(page).toHaveURL(/\/app\/sst\/cumplimiento\/mapa$/);
});


test('la empresa consulta la auditoría en modo solo lectura', async ({
  page,
}) => {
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
  ).toBeVisible();
  await expect(
    page.getByText(
      'Solo un usuario con el permiso sst.audit puede registrar evaluaciones.',
    ),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Nueva evaluación' }),
  ).toHaveCount(0);
});

for (const code of ['1.1.2', '1.1.3', '1.1.5']) {
  test(`accesibilidad WCAG AA del componente ${code}`, async ({ page }) => {
    await page.goto(`/app/sst/cumplimiento/estandares/${code}?tab=guia`);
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
