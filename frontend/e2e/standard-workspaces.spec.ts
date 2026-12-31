import { e2eEmployeeEmail, e2eEmployeePassword } from './config';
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
  await page.goto('/app/sst?seccion=estandares&estandar=1.1.7');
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
    await page.goto(`/app/sst?seccion=estandares&estandar=${special.code}&tab=registro`);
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

test('4.1.2 muestra la participación sin repetir la matriz GTC 45', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=4.1.2&tab=registro');
  await expect(
    page
      .getByRole('heading', {
        name: 'Identificación de peligros con participación de todos los niveles',
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.standard-412-participation')).toContainText(
    'Participación de todos los niveles',
  );
  await expect(
    page.getByRole('link', { name: 'Abrir matriz GTC 45' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: /Cargar desde la matriz GTC 45/ }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('columnheader', { name: 'Peligro', exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('heading', {
      name: 'Participantes en la identificación de peligros',
    }),
  ).toBeVisible();
  await expect(page.locator('.standard-risk-live__participants')).toContainText(
    /Participación detectada/i,
  );
  await expect(
    page.locator('.standard-412-participants tbody tr').first(),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('1.1.5 agrega automáticamente trabajadores de alto riesgo por actividad y riesgo', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=1.1.5&tab=registro');
  await expect(
    page
      .getByRole('heading', {
        name: 'Trabajadores de alto riesgo y pensión especial',
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  await page
    .getByRole('button', { name: 'Seleccionar trabajadores de alto riesgo' })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Seleccionar trabajadores de alto riesgo' }),
  ).toBeVisible();

  const candidate = page.locator('.standard-risk5-item input[type="checkbox"]').first();
  if ((await candidate.count()) > 0) {
    await candidate.check();
    await page.getByRole('button', { name: /Agregar \d+ trabajador\(es\)/ }).click();
    await expect(
      page.getByText(/Se agregaron \d+ trabajador\(es\) de alto riesgo/),
    ).toBeVisible();
  } else {
    await expect(
      page.getByText('No hay trabajadores de alto riesgo nuevos para agregar.'),
    ).toBeVisible();
    await page
      .locator('.full-screen-view')
      .getByRole('button', { name: 'Cancelar' })
      .click();
    await expect(page.locator('.full-screen-view')).toHaveCount(0);
  }

  // La matriz superior lista a los trabajadores y el detalle se abre aparte.
  const matrix = page.locator('.standard-risk-matrix');
  await expect(matrix).toBeVisible();
  for (const header of [
    'Trabajador',
    'Cargo / área',
    'Actividad crítica',
    'Riesgo',
    'Exposición',
    'Pensión especial',
    'Mediciones',
    'Alertas higiene',
    'Acciones',
  ]) {
    await expect(
      matrix.getByRole('columnheader', { name: header, exact: true }),
    ).toBeVisible();
  }
  await expect(matrix.locator('tbody tr').first()).toBeVisible();
  const detailToggle = page.getByRole('button', {
    name: /Ver detalle por trabajador/,
  });
  await expect(detailToggle).toBeVisible();
  await detailToggle.click();
  await expect(page.locator('.standard-risk-card').first()).toBeVisible();
  await expect(workspaceErrors(page, '1.1.5')).toHaveCount(0);
});

test('1.1.1 busca el responsable por cédula o nombre', async ({ page }) => {
  await page.route('**/v1/tenant/sst/responsibilities**', async (route) => {
    if (route.request().method() !== 'GET') throw new Error('Esta prueba no debe modificar designaciones');
    await route.fulfill({ json: { items: [] } });
  });
  await page.goto('/app/sst?seccion=estandares&estandar=1.1.1&tab=registro');
  await expect(
    page.getByRole('heading', { name: 'Responsable vigente del SG-SST' }),
  ).toBeVisible({ timeout: 20_000 });

  await page.getByRole('button', { name: 'Designar nuevo responsable' }).click();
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
  await page.goto('/app/sst?seccion=mapa');
  await expect(
    page.getByRole('heading', { name: 'Los 60 estándares por ciclo PHVA' }),
  ).toBeVisible({ timeout: 20_000 });
  const search = page.getByLabel('Buscar estándar en el mapa PHVA');
  await search.fill('1.1.1');
  await expect(
    page.getByRole('link', { name: 'Abrir estándar' }),
  ).toHaveCount(1);
  await page.getByRole('link', { name: 'Abrir estándar' }).click();
  await expect(page).toHaveURL(
    /\/app\/sst\?seccion=estandares&estandar=1\.1\.1/,
  );
  await expect(
    page.getByRole('heading', { name: 'Responsable del SG-SST' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole('tab', { name: 'Registro y evidencias' }),
  ).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('1.1.2 asigna y retira un proceso propio desde la matriz única', async ({
  page,
}) => {
  const responsibility = `E2E responsabilidad ${Date.now()}`;
  await page.goto('/app/sst?seccion=estandares&estandar=1.1.2&tab=registro');
  await expect(
    page.getByRole('heading', { name: 'Matriz de responsabilidades SST' }),
  ).toBeVisible({ timeout: 20_000 });
  // La evidencia específica vive tras un solo botón superior.
  await expect(
    page.getByRole('region', { name: 'Evidencias específicas del estándar 1.1.2' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Agregar evidencia del estándar' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', {
      name: /Sincronizar comités|Reemplazar .*genérica/,
    }),
  ).toHaveCount(0);

  // Una sola matriz: sin tabla aparte de personas ni obligaciones duplicadas.
  await expect(page.getByRole('table')).toHaveCount(1);
  await expect(page.locator('details.responsibility-people')).toHaveCount(0);
  await expect(
    page.getByText('Obligaciones del empleador y responsabilidades de los trabajadores'),
  ).toHaveCount(0);

  await page.getByRole('button', { name: 'Asignar responsabilidad' }).click();
  await page.getByLabel('Proceso o responsabilidad específica *').fill(responsibility);
  await page.getByRole('button', { name: 'Agregar a la matriz' }).click();
  const row = page
    .locator('.responsibility-raci-row--custom')
    .filter({ hasText: responsibility });
  await expect(row).toBeVisible();
  await expect(row.getByRole('button', { name: 'Retirar' })).toBeAttached();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('1.1.4 toma la ARL y los contratos de las afiliaciones existentes', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=1.1.4&tab=registro');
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
  await expect(
    page.getByRole('heading', { name: 'ARL de la empresa' }),
  ).toBeVisible();
  await expect(page.getByText('ARL Sura').first()).toBeVisible();
  await expect(page.getByText('CT-DEMO-004').first()).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('la matriz legal organiza el normograma al lado y agrega normas base', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/app/sst?seccion=estandares&estandar=2.7.1&tab=registro');
  await expect(
    page.getByRole('heading', { name: 'Matriz legal SST' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole('heading', { name: 'Agrega normas a la matriz legal' }),
  ).toBeVisible();

  // Normograma a la izquierda y matriz legal a la derecha.
  const catalogBox = await page
    .locator('.standard-matrix-split__side .legal-catalog')
    .boundingBox();
  const matrixBox = await page
    .locator('.standard-matrix-split__main .flex-matrix')
    .boundingBox();
  expect(catalogBox!.x).toBeLessThan(matrixBox!.x);

  await expect(
    page.getByText(
      'Nuevo Comité de Convivencia Laboral: Resolución 3461 de 2025',
    ),
  ).toBeVisible();
  await expect(
    page.getByText('RETIE vigente: Resolución 40284 de 2026'),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', {
      name: 'Actividades peligrosas y sectores',
    }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Fuente oficial' }).first(),
  ).toBeVisible();

  // Cada norma aparece una sola vez en el normograma (sin repetir por artículo).
  const normTitles = await page
    .locator('.legal-catalog__item-title strong')
    .allTextContents();
  expect(normTitles).toContain('Decreto 1072 de 2015');
  expect(new Set(normTitles).size).toBe(normTitles.length);

  await page.getByRole('button', { name: /Agregar normas base/ }).click();
  const normInputs = page.locator('input[aria-label="Norma"]');
  await expect(normInputs.first()).toHaveValue('Decreto 1072 de 2015');
  expect(await normInputs.count()).toBeGreaterThanOrEqual(17);
  const matrixNorms = await normInputs.evaluateAll((fields) =>
    fields.map((field) => (field as HTMLInputElement).value),
  );
  expect(new Set(matrixNorms).size).toBe(matrixNorms.length);
  await expect(
    page.getByRole('columnheader', { name: /Requisito aplicable/ }),
  ).toBeVisible();
  await expect(page.getByLabel('Cumplimiento').first()).toBeVisible();
  await expect(page.getByText('En la matriz').first()).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);

  // El mapa de obligaciones y las definiciones viven en la pestaña Guía.
  await page.getByRole('tab', { name: 'Guía' }).click();
  await expect(page.locator('.legal-reference-panels')).toBeVisible();
  await page.locator('.legal-catalog__map > summary').click();
  await expect(page.locator('.legal-catalog__map')).toContainText(
    'Artículo 2.2.4.6.1',
  );
  await expect(page.locator('.legal-catalog__map')).toContainText(
    'Artículo 2.2.4.6.4',
  );
  await page.locator('.legal-catalog__glossary > summary').click();
  const glossarySearch = page.getByLabel('Buscar definición');
  await expect(glossarySearch).toBeVisible();
  await glossarySearch.fill('Acción correctiva');
  await expect(
    page
      .locator('.legal-catalog__glossary-item')
      .filter({ hasText: 'Acción correctiva' })
      .first(),
  ).toBeVisible();
  await glossarySearch.fill('matriz legal');
  await expect(
    page
      .locator('.legal-catalog__glossary-item')
      .filter({ hasText: 'Matriz legal' })
      .first(),
  ).toBeVisible();
});

test('los comités usan integrantes del módulo y una matriz de actas', { tag: '@operacion-demo' }, async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=1.1.6&tab=registro');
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
    page.getByRole('columnheader', { name: 'Parte' }),
  ).toBeVisible();
  await expect(
    page.getByRole('columnheader', { name: 'Integrante' }),
  ).toBeVisible();
  await expect(page.getByText('Felipe Torres').first()).toBeVisible();
  await expect(page.getByText('Empleador').first()).toBeVisible();
  await expect(page.getByText('Trabajadores').first()).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Rol' })).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);

  await page.goto('/app/sst?seccion=estandares&estandar=1.1.8&tab=registro');
  await expect(
    page.getByRole('heading', { name: /Comité de Convivencia/ }).first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole('columnheader', { name: 'Parte' }),
  ).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Tipo' })).toBeVisible();

  // Funcionamiento, capacitación y evaluación del Comité de Convivencia.
  await expect(
    page.getByRole('heading', {
      name: 'Capacitación, funcionamiento y evaluación del Comité de Convivencia Laboral',
    }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', {
      name: 'Evaluación del funcionamiento del comité',
    }),
  ).toBeVisible();
  await expect(page.getByText('Cumplimiento de reuniones')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Registrar reunión' }),
  ).toBeVisible();
  await page.getByRole('tab', { name: /Capacitación/ }).click();
  await expect(
    page
      .locator('.committee-activity')
      .getByRole('columnheader', { name: 'Tema', exact: true }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Registrar capacitación' })
    .click();
  const fullScreen = page.locator('.full-screen-view');
  await expect(
    fullScreen.getByRole('heading', {
      level: 2,
      name: 'Registrar capacitación',
    }),
  ).toBeVisible();
  await fullScreen.getByRole('button', { name: 'Cancelar' }).click();
  await expect(fullScreen).toHaveCount(0);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('los comités explican su conformación, las actas y la próxima elección', { tag: '@operacion-demo' }, async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=1.1.6&tab=registro');
  await expect(
    page.getByRole('heading', {
      name: 'Cómo se conformó y cuándo se elige de nuevo',
    }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Próxima elección').first()).toBeVisible();
  await expect(
    page.getByText(/La próxima elección debe realizarse antes del/),
  ).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Origen' })).toBeVisible();
  await expect(
    page.getByText('Designado por el empleador').first(),
  ).toBeVisible();
  await expect(page.getByText(/Elegido · 1 voto/).first()).toBeVisible();
  await expect(page.getByText('Si cambia el responsable SST')).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);

  await page.goto('/app/sst?seccion=estandares&estandar=1.1.8&tab=registro');
  await expect(
    page.getByRole('heading', {
      name: 'Cómo se conformó y cuándo se elige de nuevo',
    }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByText(/La plataforma no registra una votación digital/).first(),
  ).toHaveCount(0);
  await expect(
    page.getByText(/10 de 21 trabajadores votaron/).first(),
  ).toBeVisible();
  await expect(
    page.getByText(/ACTA-CONV-2026-VOTACION/).first(),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);

  await page.goto(
    '/app/sst?seccion=estandares&estandar=1.1.6&year=2027&tab=registro',
  );
  await expect(
    page.getByRole('heading', {
      name: 'Cómo se conformó y cuándo se elige de nuevo',
    }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Próxima elección').first()).toBeVisible();

  await page
    .getByRole('link', { name: 'Gestionar comité', exact: true })
    .click();
  await expect(page).toHaveURL(/\/app\/comites\?year=2027/);
  await expect(page.getByLabel('Año del comité')).toHaveValue('2027');
  await expect(
    page.getByRole('heading', {
      name: 'Cómo se conformó y cuándo se elige de nuevo',
    }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Periodo vigente').first()).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('1.2.2 integra cursos, cuestionarios y certificados de inducción', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=1.2.2&tab=registro');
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
  await page.goto('/app/sst?seccion=estandares&estandar=2.8.1&tab=registro');
  await expect(
    page
      .getByRole('heading', {
        name: 'Canales de comunicación y auto reporte',
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByText('Canal SST · Reporta y protege').first(),
  ).toBeVisible();
  await expect(page.getByRole('tab', { name: /Reportes SST/ })).toHaveCount(0);
  await expect(page.locator('.communication-reports')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Reportes SST' }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('3.1.1 muestra datos agregados y no la lista de trabajadores', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=3.1.1&tab=registro');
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
  await expect(
    page.getByRole('heading', {
      name: 'Grupos de protección y estabilidad laboral',
    }),
  ).toBeVisible();
  const groups = page.locator('.standard-311-groups');
  for (const label of [
    'Embarazo',
    'Lactancia',
    'Pre-pensión / fuero de pensión',
    'Discapacidad',
    'Grupos de vulnerabilidad',
    'Estabilidad laboral reforzada',
  ]) {
    await expect(groups).toContainText(label);
  }
  await expect(
    page.getByRole('heading', {
      name: '¿Te encuentras en estado de embarazo?',
    }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', {
      name: 'Grupo de vulnerabilidad o protección especial',
    }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('3.1.4 y 3.1.6 muestran exámenes y restricciones desde EMO', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=3.1.4&tab=registro');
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

  await page.goto('/app/sst?seccion=estandares&estandar=3.1.6&tab=registro');
  await expect(
    page
      .getByRole('heading', {
        name: 'Restricciones y recomendaciones médico-laborales',
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Recomendaciones activas')).toBeVisible();
  await expect(
    page.getByText(/Reubicación · IPS Demo Integral/).first(),
  ).toBeVisible();
  await expect(
    page.getByRole('columnheader', { name: 'Es restricción' }).first(),
  ).toBeVisible();
  await expect(page.locator('.standard-316-next-exam').first()).toBeVisible();
  await expect(
    page.getByText(/En \d+ (mes|meses|día|días)/).first(),
  ).toBeVisible();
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
  await page.goto('/app/sst/salud?seccion=emo');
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
  await page.goto('/app/sst?seccion=estandares&estandar=1.1.5&tab=registro');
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
    .getByRole('button', { name: 'Contraer componentes' })
    .click();
  await expect(page.locator('.suite-side input')).toBeHidden();
  await expect(page.locator('.suite-side nav')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Ver componentes' }),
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

test('2.1.1 publica la política y la divulga dentro de la app', { tag: '@operacion-demo' }, async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=2.1.1&tab=registro');
  await expect(
    page.getByRole('heading', { name: 'Política del SG-SST' }).first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('#standard-field-policy_summary')).toHaveAttribute(
    'rows',
    '7',
  );
  const status = page.locator('.policy-publication > div').filter({
    has: page.getByText('Estado', { exact: true }),
  });
  await expect(status.locator('strong')).toHaveText('Publicada');
  await expect(status.locator('strong')).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Abrir vista del trabajador' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Abrir vista del trabajador' }).click();
  await expect(page).toHaveURL(/\/app\/sst\/direccion\?seccion=politica$/);
  await expect(
    page.getByRole('heading', { name: 'Política del SG-SST' }).first(),
  ).toBeVisible();
  await expect(
    page
      .locator('p')
      .filter({ hasText: /Clínica Demo Integral se compromete/ })
      .first(),
  ).toBeVisible();
  await expect(
    page.getByText(/Ya registraste tu acuse|He leído y acepto la política/),
  ).toBeVisible();
  await page
    .getByRole('link', { name: 'Volver a la vista del administrador' })
    .click();
  await expect(page).toHaveURL(/\/app\/sst\?seccion=estandares&estandar=2\.1\.1/);
  await expect(
    page.getByRole('tab', { name: 'Registro y evidencias' }),
  ).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('3.2.1 registra eventos y filtra soportes FURAT y FUREL', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=3.2.1&tab=registro');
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
  await expect(
    page.getByText(/^Los soportes FURAT y FUREL son evidencias y no crean eventos por sí solos/),
  ).toBeVisible();
  await page.getByLabel('Tipo de soporte').selectOption('FURAT');
  await expect(page.getByLabel('Buscar por trabajador o archivo')).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('3.2.1 y 3.2.2 muestran las investigaciones AT/EL cargadas por el usuario', { tag: '@operacion-demo' }, async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=3.2.2&tab=registro');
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

  await page.goto('/app/sst?seccion=estandares&estandar=3.2.1&tab=registro');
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
    page.getByText(/Se cargaron automáticamente \d+ fila\(s\) desde las investigaciones AT\/EL/),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);

  await page.goto('/app/sst?seccion=estandares&estandar=7.1.3&tab=registro');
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

test('4.1.1 muestra la matriz GTC 45 integrada y una sola matriz', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=4.1.1&tab=registro');
  await expect(
    page
      .getByRole('heading', {
        name: 'Metodología de identificación de peligros y valoración de riesgos',
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.risk-matrix-live')).toBeVisible();
  await expect(
    page.getByRole('columnheader', { name: 'Peligro', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Nuevo peligro' }),
  ).toBeVisible();
  await expect(page.getByRole('textbox', { name: /^Metodología/ })).toBeVisible();
  await expect(page.getByRole('textbox', { name: /^Alcance/ })).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Abrir la matriz GTC 45' }),
  ).toHaveCount(0);
  await expect(page.locator('.gtc45-table')).toHaveCount(0);
  await expect(
    page.locator('.risk-matrix-live table.data-table'),
  ).toHaveCount(1);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('GTC 45: Usar peligro cierra el catálogo y mantiene el formulario de registro', async ({
  page,
}) => {
  await page.goto('/app/sst/riesgos?seccion=gtc45', {
    waitUntil: 'domcontentloaded',
  });
  await page
    .getByRole('button', { name: 'Nuevo peligro', exact: true })
    .click();
  const dialog = page.locator('.full-screen-view');
  await dialog
    .getByRole('button', { name: /Abrir catálogo de peligros/ })
    .click();
  await expect(
    dialog.locator('[aria-label="Catálogo de prevención"]'),
  ).toBeVisible({ timeout: 30_000 });
  const hazardSelect = dialog
    .locator('label')
    .filter({ hasText: 'Peligro GTC 45' })
    .locator('select');
  await expect(hazardSelect).toHaveValue('');

  await page.evaluate(() => {
    const body = document.querySelector('.full-screen-view__body');
    if (body) body.scrollTop = 420;
  });
  await dialog.getByRole('button', { name: 'Usar peligro' }).first().click();

  await expect(
    dialog.locator('[aria-label="Catálogo de prevención"]'),
  ).toHaveCount(0);
  await expect(
    dialog.getByRole('button', { name: /Abrir catálogo de peligros/ }),
  ).toBeVisible();
  await expect(hazardSelect).not.toHaveValue('');
  await expect(
    dialog.getByRole('heading', { name: 'Ubicación y peligro' }),
  ).toBeInViewport();
  await expect(hazardSelect).toBeInViewport();
  expect(
    await page.evaluate(
      () => document.querySelector('.full-screen-view__body')?.scrollTop ?? 0,
    ),
  ).toBeLessThan(80);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('4.1.3 muestra la matriz demo de sustancias carcinógenas', { tag: '@operacion-demo' }, async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=4.1.3&tab=registro');
  await expect(
    page
      .getByRole('heading', {
        name: 'Identificación de sustancias carcinógenas o de toxicidad aguda',
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  const matrix = page.locator('.flex-matrix__table');
  await expect(matrix.locator('tbody tr')).toHaveCount(4);
  const substances = page.locator('input[aria-label="Sustancia"]');
  await expect(substances).toHaveCount(4);
  await expect(substances.nth(0)).toHaveValue('Formaldehído');
  await expect(substances.nth(1)).toHaveValue('Benceno');
  await expect(substances.nth(3)).toHaveValue('Medicamentos citostáticos');
  await expect(matrix).toContainText('Carcinógeno y toxicidad aguda');
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('5.1.1 y 5.1.2 muestran el plan y las brigadas de Emergencias', { tag: '@operacion-demo' }, async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=5.1.1&tab=registro');
  await expect(
    page
      .getByRole('heading', {
        name: 'Plan de prevención, preparación y respuesta ante emergencias',
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/Plan y simulacros desde Emergencias/)).toBeVisible();
  const plan = page.locator('.emergency-standard-summary');
  await expect(plan.getByText('Plan vigente', { exact: true })).toBeVisible();
  await expect(plan.getByText('Plan anual de emergencias', { exact: true })).toBeVisible();
  await expect(page.locator('.emergency-standard-kpis')).toBeVisible();
  await expect(
    page.getByText('Contenido mínimo del plan de emergencias'),
  ).toBeVisible();

  await page.goto('/app/sst?seccion=estandares&estandar=5.1.2&tab=registro');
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
  ).toHaveCount(0);
  await expect(
    page.locator('input[aria-label="Integrante"]').first(),
  ).not.toHaveValue('');
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el tablero de EMO organiza exámenes, alto riesgo, recomendaciones y custodia', async ({
  page,
}) => {
  await page.goto('/app/sst/salud?seccion=emo');
  await expect(
    page.getByRole('heading', { name: 'Exámenes Médicos Ocupacionales' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('tab')).toHaveCount(4);
  await expect(page.locator('.emo-results-count')).toBeVisible();

  await page.getByRole('tab', { name: /Alto riesgo/ }).click();
  await expect(
    page.getByRole('heading', {
      name: 'Seguimiento de exámenes periódicos',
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
      name: 'Seguimiento de exámenes periódicos',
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

test('1.2.1 usa la matriz de capacitación como registro principal', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=1.2.1&tab=registro');
  await expect(
    page
      .getByRole('heading', {
        name: 'Programa de capacitación de promoción y prevención',
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByText('Tablero del programa de capacitación'),
  ).toHaveCount(0);
  await expect(
    page.locator('thead').getByText('Actividad', { exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.locator('thead').getByText('Población', { exact: true }).first(),
  ).toBeVisible();
  await expect(
    page
      .locator('thead')
      .getByText('Peligro / riesgo priorizado (GTC 45)', { exact: true })
      .first(),
  ).toBeVisible();
  await expect(
    page.locator('thead').getByText('Control esperado', { exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.locator('thead').getByText('PDF actividad', { exact: true }).first(),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Agregar ejemplo' }).click();
  await expect(page.locator('.flex-matrix__row--example').first()).toBeVisible();
  await expect(page.locator('.training-card')).toHaveCount(0);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('6.1.1 sincroniza los indicadores base y permite agregar otro', async ({ page }) => {
  await page.goto('/app/sst?seccion=estandares&estandar=6.1.1&tab=registro', {
    waitUntil: 'networkidle',
  });
  await expect(
    page.getByRole('heading', { name: 'Definición de indicadores del SG-SST' }).first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Indicadores sincronizados')).toBeVisible();
  await expect(page.locator('thead').getByText('Definición', { exact: true }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Agregar ejemplo' })).toHaveCount(0);
  await expect(
    page.getByRole('button', {
      name: /Cargar desde|Usar este mes|Cargar meses|Cargar resultado/,
    }),
  ).toHaveCount(0);
  const indicators = page.locator('input[aria-label="Indicador"]');
  await expect(indicators).toHaveCount(44);
  await expect(indicators.first()).toHaveValue('Política de SST comunicada');
  await expect(page.locator('select[aria-label="Tipo"]').first()).toHaveValue('Estructura');
  await expect(page.locator('input[aria-label="Fórmula"]').first()).not.toHaveValue('');
  await expect(page.locator('.matrix-editor__dirty')).toHaveCount(0);
  await page.getByRole('button', { name: '+ Fila', exact: true }).click();
  await expect(indicators).toHaveCount(45);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('6.1.1 compara los indicadores con el año anterior', async ({ page }) => {
  await page.goto('/app/sst?seccion=estandares&estandar=6.1.1&year=2026&tab=registro', {
    waitUntil: 'domcontentloaded',
  });
  await expect(
    page.getByRole('heading', { name: 'Definición de indicadores del SG-SST' }).first(),
  ).toBeVisible({ timeout: 30_000 });
  const section = page.locator('.sst-indicator-comparison--matrix');
  await expect(section).toBeVisible();
  await section.getByRole('button', { name: 'Comparar con 2025' }).click();
  const fullScreen = page.locator('.full-screen-view');
  await expect(fullScreen).toBeVisible();
  await expect(
    fullScreen.getByRole('heading', {
      name: 'Comparación de indicadores · 2025 vs 2026',
    }),
  ).toBeVisible();
  await expect(
    fullScreen.getByRole('link', { name: 'Volver a Mediciones' }),
  ).toHaveAttribute('href', '/app/sst?seccion=mediciones&year=2026');
  const comparison = fullScreen.locator('.sst-indicator-comparison__table');
  await expect(comparison.locator('tbody tr')).toHaveCount(15);
  await expect(comparison).toContainText('Frecuencia de accidentalidad');
  const tabs = fullScreen.getByRole('tablist', {
    name: 'Familia de indicadores para comparar',
  });
  await tabs.getByRole('tab', { name: /Proceso/ }).click();
  await expect(comparison.locator('tbody tr')).toHaveCount(18);
  await expect(comparison).toContainText(
    'Cumplimiento del Plan Anual de Trabajo',
  );
  await tabs.getByRole('tab', { name: /Estructura/ }).click();
  await expect(comparison.locator('tbody tr')).toHaveCount(11);
  await fullScreen.getByRole('button', { name: 'Volver', exact: true }).click();
  await expect(page.locator('.full-screen-view')).toHaveCount(0);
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
    ['3.1.9', 'Eliminación de residuos sólidos, líquidos o gaseosos'],
    ['3.3.1', 'Medición de la frecuencia de accidentalidad'],
  ] as const;
  for (const [code, title] of standards) {
    await page.goto(`/app/sst?seccion=estandares&estandar=${code}&tab=registro`);
    await expect(
      page.getByRole('heading', { name: title }).first(),
    ).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('.alert--error')).toHaveCount(0);
  }
});

test('las matrices se alimentan de perfiles, peligros y mediciones existentes', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=3.1.3&tab=registro');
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
  ).toHaveCount(0);
  await expect(
    page.locator('.profile-info-table tbody tr').first(),
  ).toBeVisible();

  await page.goto('/app/sst?seccion=estandares&estandar=4.1.2&tab=registro');
  await expect(
    page
      .getByRole('heading', {
        name: 'Identificación de peligros con participación de todos los niveles',
      })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.standard-412-participation')).toContainText(
    'Participación de todos los niveles',
  );
  await expect(
    page.getByRole('columnheader', { name: 'Peligro', exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: /Cargar desde la matriz GTC 45/ }),
  ).toHaveCount(0);

  await page.goto('/app/sst?seccion=estandares&estandar=4.1.4&tab=registro');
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
  ).toHaveCount(0);
  await expect(
    page.locator('select[aria-label="Tipo de medición"]').first(),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('2.6.1 genera el informe de rendición desde el PHVA', async ({ page }) => {
  await page.goto('/app/sst?seccion=estandares&estandar=2.6.1&tab=registro');
  await expect(
    page.getByRole('heading', { name: 'Rendición de cuentas' }).first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Acta de rendición de cuentas')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: /Rendición de cuentas consolidada/ }),
  ).toBeVisible();
  await expect(page.locator('.flex-matrix__table textarea').first()).toHaveValue(
    /Cumplimiento del PHVA:/,
  );
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el estándar permite navegar al anterior y al siguiente', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=1.1.2&tab=registro');
  await expect(
    page.getByRole('heading', { name: 'Responsabilidades en el SG-SST' }).first(),
  ).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Estándar anterior 1.1.1' }).click();
  await expect(page).toHaveURL(/estandar=1\.1\.1/);
  await expect(
    page.getByRole('tab', { name: 'Registro y evidencias' }),
  ).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: 'Estándar siguiente 1.1.2' }).click();
  await expect(page).toHaveURL(/estandar=1\.1\.2/);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('una fila de matriz permite subir y conservar el PDF de la actividad', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=2.2.1&tab=registro');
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

  await page.getByLabel('Quitar PDF de la fila 1').click();
  await page
    .locator('.full-screen-view')
    .getByRole('button', { name: 'Confirmar' })
    .click();
  await page.getByRole('button', { name: 'Guardar avance' }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Ver PDF' })).toHaveCount(0);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('3.3.1 sincroniza trabajadores y accidentes sin botones de precarga', async ({ page }) => {
  await page.goto('/app/sst?seccion=estandares&estandar=3.3.1&tab=registro&year=2026', {
    waitUntil: 'networkidle',
  });
  await expect(
    page.getByRole('heading', { name: 'Medición de la frecuencia de accidentalidad' }).first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole('heading', { name: 'Trabajadores y accidentes reportados' }),
  ).toBeVisible();
  await expect(
    page.getByText('IF = (número de AT / número de trabajadores) × 100').first(),
  ).toBeVisible();
  for (const name of [
    'Usar este mes en la matriz',
    'Cargar meses del año',
    'Cargar resultado anual',
    'Agregar ejemplo',
    'Quitar ejemplos',
  ]) {
    await expect(page.getByRole('button', { name })).toHaveCount(0);
  }
  await expect(page.locator('input[aria-label="Periodo"]').first()).toHaveValue(/2026/);
  await expect(
    page.locator('input[aria-label="Número de trabajadores"]').first(),
  ).not.toHaveValue('');
  await expect(page.locator('.flex-matrix__table tbody tr').first()).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('los ejemplos se agregan y se quitan sin tocar datos existentes', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=2.5.1&tab=registro');
  await expect(
    page.getByRole('heading', { name: 'Archivo y retención documental' }).first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByText('Documentos mínimos del SG-SST'),
  ).toBeVisible();
  const docsPanel = page.locator('.standard-251-documents');
  await expect(docsPanel.locator('.sst-doc-card')).toHaveCount(16);
  await expect(
    docsPanel.locator('#standard-251-documento-1'),
  ).toContainText('Política y objetivos de SST firmados por el empleador');
  await expect(
    docsPanel.locator('#standard-251-documento-1 .sst-doc-card__head .badge'),
  ).toHaveText(/Cumple|Parcial|Pendiente/);
  await expect(
    docsPanel
      .locator('#standard-251-documento-1')
      .getByRole('button', { name: 'Abrir PDF' })
      .first(),
  ).toBeVisible();
  await expect(
    docsPanel.locator('#standard-251-documento-5').getByRole('link', {
      name: '2.4.1',
    }),
  ).toBeVisible();
  await expect(docsPanel.locator('.standard-doc-checklist')).toHaveCount(0);
  await expect(
    page.getByText('Conservación mínima de 20 años'),
  ).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Ejemplos de la matriz' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Ver ejemplos por tipo de empresa' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Fijar y quitar los demás' }),
  ).toHaveCount(0);

  await page.getByRole('button', { name: 'Agregar ejemplo' }).click();
  await page.getByRole('button', { name: 'Agregar ejemplo' }).click();
  await expect(page.locator('.flex-matrix__row--example')).toHaveCount(16);
  await expect(
    page.getByText(/Las filas y datos existentes no se modificaron/),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Quitar ejemplos' }).click();
  await page
    .locator('.full-screen-view')
    .getByRole('button', { name: 'Confirmar' })
    .click();
  await expect(page.locator('.flex-matrix__row--example')).toHaveCount(0);
  await expect(
    page.getByText(/Se quitaron 16 fila\(s\) de ejemplo/),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('3.1.7 registra tamizajes y muestra los gráficos de IMC, tensión y glucometría', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=3.1.7&tab=registro');
  await expect(
    page.getByRole('heading', { name: 'Tamizajes de salud' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page
      .locator('.screening-chart')
      .getByText('Tensión arterial', { exact: true }),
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

  const filters = page.locator('.screening-filters');
  await filters.getByLabel('Variable').selectOption('pressure');
  await filters.getByLabel('Riesgo').selectOption('warning');
  await expect(screeningRow).toHaveCount(1);
  await filters.getByLabel('Riesgo').selectOption('critical');
  await expect(screeningRow).toHaveCount(0);
  await filters.getByRole('button', { name: 'Limpiar filtros' }).click();
  await expect(screeningRow).toHaveCount(1);

  await screeningRow.getByRole('button', { name: 'Eliminar' }).click();
  await page
    .locator('.full-screen-view')
    .getByRole('button', { name: 'Confirmar' })
    .click();
  await expect(page.getByText(/Tamizaje eliminado/)).toBeVisible({
    timeout: 20_000,
  });
  await expect(
    page.locator('.screening-history tbody tr').filter({ hasText: 'Tamizaje E2E' }),
  ).toHaveCount(0);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('2.11.1 clasifica el cambio con listas y 3.1.2 carga actividades básicas editables', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=2.11.1&tab=registro');
  await expect(
    page.getByRole('heading', { name: 'Gestión del cambio' }).first(),
  ).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Agregar ejemplo' }).click();
  const changeRows = page.locator('.flex-matrix__row--example');
  await expect(changeRows).toHaveCount(5);
  await expect(changeRows.first().getByLabel('Tipo de cambio')).toHaveValue(
    'Equipo',
  );
  await expect(
    changeRows.first().getByLabel('Estado de aprobación'),
  ).toHaveValue('Aprobado');
  await expect(changeRows.first().getByLabel('Nivel de impacto')).toHaveValue(
    'Medio',
  );
  await expect(page.locator('.standard-2111-summary')).toContainText(
    'Cambios registrados',
  );

  await page.goto('/app/sst?seccion=estandares&estandar=3.1.2&tab=registro');
  await expect(
    page.getByText('Actividades básicas de ley', { exact: false }).first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByText(/Se cargaron automáticamente 15 fila/),
  ).toBeVisible();
  const activityRows = page.locator('.flex-matrix tbody tr');
  await expect(activityRows).toHaveCount(15);
  await expect(
    activityRows.first().getByLabel('Tipo de actividad'),
  ).toHaveValue('Medicina del trabajo');
  await expect(activityRows.first().getByLabel('Estado')).toHaveValue(
    'Programada',
  );
  await expect(page.locator('.standard-312-summary')).toContainText(
    'Actividades registradas',
  );
  await expect(
    page.getByRole('button', {
      name: /Cargar desde las actividades básicas exigidas por ley/,
    }),
  ).toHaveCount(0);
  await activityRows
    .first()
    .getByRole('button', { name: 'Eliminar fila 1' })
    .click();
  await page
    .locator('.full-screen-view')
    .getByRole('button', { name: 'Confirmar' })
    .click();
  await expect(activityRows).toHaveCount(14);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('la precarga automática de matrices y empresas no pide confirmación al cambiar de estándar', async ({
  page,
}) => {
  test.setTimeout(90_000);

  await page.goto('/app/sst?seccion=estandares&estandar=3.1.2&tab=registro');
  await expect(page.getByText(/Se cargaron automáticamente 15 fila/)).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.locator('.matrix-editor__dirty')).toHaveCount(0);
  await page
    .getByRole('group', { name: 'Componentes de gestión' })
    .getByRole('button', { name: /03/ })
    .click();
  await expect(page).toHaveURL(/seccion=mapa&year=.*componente=03/, {
    timeout: 10_000,
  });
  await expect(page.locator('.full-screen-view')).toHaveCount(0);

  await page.goto('/app/sst?seccion=estandares&estandar=3.1.3&tab=registro');
  await expect(
    page.getByText(/Se cargaron automáticamente \d+ perfil\(es\)/),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/Hay cambios sin guardar/)).toHaveCount(0);
  await page.getByRole('button', { name: '← Mapa PHVA' }).click();
  await expect(page).toHaveURL(/seccion=mapa/, { timeout: 10_000 });
  await expect(page.locator('.full-screen-view')).toHaveCount(0);

  await page.goto('/app/sst?seccion=estandares&estandar=3.1.9&tab=registro');
  await expect(
    page.getByText(/Se cargaron automáticamente \d+ fila/),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByText(/Se cargaron empresas de ejemplo/),
  ).toBeVisible();
  await expect(page.locator('.matrix-editor__dirty')).toHaveCount(0);
  await page.getByRole('button', { name: '← Mapa PHVA' }).click();
  await expect(page).toHaveURL(/seccion=mapa/, { timeout: 10_000 });
  await expect(page.locator('.full-screen-view')).toHaveCount(0);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('3.1.9 registra residuos con color, tipo y empresas recolectoras', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=3.1.9&tab=registro');
  await expect(
    page
      .getByRole('heading', { name: /Eliminación de residuos/ })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: /Ver todas/ }).click();
  await expect(
    page.getByText(/Se cargaron automáticamente 15 fila/),
  ).toBeVisible();
  const rows = page.locator('.flex-matrix tbody tr');
  await expect(rows).toHaveCount(15);
  await expect(
    rows.first().getByLabel('Color de caneca o bolsa'),
  ).toHaveValue('Verde');
  await expect(rows.nth(1).getByLabel('Color de caneca o bolsa')).toHaveValue(
    'Azul',
  );
  await expect(rows.nth(4).getByLabel('Color de caneca o bolsa')).toHaveValue(
    'Roja',
  );
  await expect(rows.nth(8).getByLabel('Clase de residuo')).toHaveValue(
    'Electrónico (RAEE)',
  );
  await expect(page.locator('.waste-companies tbody tr')).toHaveCount(6);
  await expect(page.locator('.waste-summary__grid')).toContainText(
    'Residuos registrados',
  );
  await expect(page.locator('.waste-color-chip').first()).toContainText('Roja');

  await page.getByRole('button', { name: 'Agregar empresa' }).click();
  await page
    .getByLabel('Nombre de la empresa *')
    .fill('Gestor E2E de residuos');
  await page
    .getByLabel('Tipo de gestor')
    .selectOption('Gestor de residuos peligrosos');
  await page.getByRole('checkbox', { name: 'Peligroso' }).check();
  await page
    .getByLabel('Residuos que recoge')
    .fill('Biosanitarios, cortopunzantes y anatomopatológicos');
  await page
    .getByRole('button', { name: 'Guardar empresa', exact: true })
    .click();
  await expect(page.locator('.waste-companies tbody tr')).toHaveCount(7);
  const newCompanyRow = page
    .locator('.waste-companies tbody tr')
    .filter({ hasText: 'Gestor E2E de residuos' });
  await expect(newCompanyRow).toHaveCount(1);

  await newCompanyRow.getByRole('button', { name: 'Editar' }).click();
  await page
    .getByLabel('Nombre de la empresa *')
    .fill('Gestor E2E actualizado');
  await page
    .getByRole('button', { name: 'Guardar empresa', exact: true })
    .click();
  await expect(
    page
      .locator('.waste-companies tbody tr')
      .filter({ hasText: 'Gestor E2E actualizado' }),
  ).toHaveCount(1);

  await page.getByRole('button', { name: '+ Fila', exact: true }).click();
  await expect(rows).toHaveCount(16);
  const lastRow = rows.last();
  await lastRow.getByLabel('Grupo').selectOption('Peligroso');
  await lastRow.getByLabel('Clase de residuo').selectOption('Infeccioso');
  await lastRow.getByLabel('Estado físico').selectOption('Sólido');
  await lastRow
    .getByLabel('Color de caneca o bolsa')
    .selectOption('Roja');
  await lastRow
    .getByLabel('Empresa recolectora')
    .selectOption('Gestor E2E actualizado');
  await expect(lastRow.getByLabel('Color de caneca o bolsa')).toHaveValue(
    'Roja',
  );
  await expect(lastRow.getByLabel('Empresa recolectora')).toHaveValue(
    'Gestor E2E actualizado',
  );

  await page
    .locator('.waste-companies tbody tr')
    .filter({ hasText: 'Gestor E2E actualizado' })
    .getByRole('button', { name: 'Eliminar' })
    .click();
  await page
    .locator('.full-screen-view')
    .getByRole('button', { name: 'Confirmar' })
    .click();
  await expect(page.locator('.waste-companies tbody tr')).toHaveCount(6);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('3.2.1 mantiene el registro AT/EL limpio y el análisis vive en Mediciones', { tag: '@operacion-demo' }, async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto('/app/sst?seccion=estandares&estandar=3.2.1&tab=registro');
  await expect(
    page.getByRole('link', { name: /Cargar o editar investigación/ }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.atel-statistics')).toHaveCount(0);
  await expect(
    page.getByRole('heading', {
      name: 'Análisis estadístico de AT/EL',
      exact: true,
    }),
  ).toHaveCount(0);
  const analysisLink = page.getByRole('link', {
    name: 'Indicadores · Análisis estadístico de AT/EL',
  });
  await expect(analysisLink).toHaveAttribute(
    'href',
    '/app/sst?seccion=mediciones&year=2026#analisis-atel',
  );

  await page
    .getByRole('link', { name: /Cargar o editar investigación/ })
    .click();
  await expect(
    page.getByPlaceholder('Buscar por nombre o cédula…'),
  ).toBeVisible();
  await expect(page.getByText('Estándares vinculados')).toBeVisible();
  await expect(page.getByText('Estándares que justifica')).toHaveCount(0);
  await page.getByRole('button', { name: 'Cancelar' }).click();

  await page.goto('/app/sst?seccion=estandares&estandar=3.2.3&tab=registro');
  await expect(page.locator('.atel-statistics')).toHaveCount(0);
  await expect(
    page.getByRole('link', {
      name: 'Indicadores · Análisis estadístico de AT/EL',
    }),
  ).toHaveAttribute(
    'href',
    '/app/sst?seccion=mediciones&year=2026#analisis-atel',
  );

  await page.goto('/app/sst?seccion=mediciones&year=2026#analisis-atel', {
    waitUntil: 'domcontentloaded',
  });
  const analysis = page.locator('#analisis-atel .atel-statistics');
  await expect(analysis).toBeVisible({ timeout: 30_000 });
  await expect(
    analysis.getByRole('heading', {
      name: 'Análisis estadístico de AT/EL',
      exact: true,
    }),
  ).toBeVisible();
  await expect(analysis.locator('.atel-stats-grid article')).toHaveCount(7);
  await expect(analysis.locator('.atel-charts .screening-chart')).toHaveCount(2);
  await expect(analysis.locator('.atel-period-table tbody tr')).toHaveCount(12);
  await expect(analysis.getByLabel('Año de análisis')).toHaveValue('2026');
  await expect(analysis.getByLabel('Comparar con')).toHaveValue('2025');

  await page.goto('/app/sst?seccion=estandares&estandar=4.1.2&tab=registro&year=2026');
  await page.getByRole('link', { name: /Abrir matriz GTC 45/ }).click();
  await expect(page).toHaveURL(/standard=4\.1\.2&year=2026/);
  await expect(
    page.getByRole('link', { name: 'Volver al estándar 4.1.2' }),
  ).toBeVisible();
  await page.getByRole('region', { name: 'Peligros valorados y controles' })
    .getByRole('row').filter({ hasText: 'Trabajo en alturas' })
    .getByRole('button', { name: 'Controles', exact: true }).click();
  await expect(page.getByText('Controles por jerarquía')).toBeVisible();
  await expect(
    page.locator('select[aria-label^="Estado del control"]').first(),
  ).toBeVisible();
  await page
    .locator('.full-screen-view')
    .getByRole('button', { name: 'Volver' })
    .click();
  await page.getByRole('link', { name: 'Volver al estándar 4.1.2' }).click();
  await page.waitForURL(/estandar=4\.1\.2&tab=registro&year=2026/);

  await page.goto('/app/sst?seccion=estandares&estandar=4.2.1&tab=registro');
  await expect(
    page.getByText('Controles de la GTC 45', { exact: true }),
  ).toBeVisible();
  await expect(page.locator('.flex-matrix tbody tr').first()).toBeVisible();
  await page.goto('/app/sst?seccion=estandares&estandar=4.2.2&tab=registro');
  await expect(
    page.getByText('Verificación de los controles de la GTC 45', {
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.locator('.flex-matrix tbody tr').first()).toBeVisible();

  await page.goto('/app/sst?seccion=estandares&estandar=4.2.3&tab=registro');
  await page.getByRole('button', { name: 'Nuevo PON' }).click();
  await expect(page.getByLabel('Tipo de documento')).toBeVisible();
  await expect(
    page.locator('select[aria-label^="Fase del paso"]'),
  ).toHaveCount(3);
  await expect(
    page.getByRole('button', { name: /Cargar plantilla sugerida/ }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar' }).click();

  await page.goto('/app/sst?seccion=estandares&estandar=4.2.4&tab=registro');
  await expect(
    page.getByRole('link', {
      name: /abrir programa de seguridad industrial/,
    }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('2.9.1 evalúa la compra con criterios SST y no gestiona proveedores', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=2.9.1&tab=registro');
  await expect(
    page.getByRole('heading', { name: 'Valoración de la adquisición' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByText('Criterios mínimos de SST para compras'),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', {
      name: 'Contratos, facturas y verificación del proveedor',
    }),
  ).toHaveCount(0);
  await expect(
    page.getByText('Proveedor o contratista', { exact: true }),
  ).toHaveCount(0);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('2.10.1 permite adjuntar contratos y facturas con su PDF', async ({
  page,
}) => {
  const documentNumber = `CT-E2E-${Date.now()}`;
  await page.goto('/app/sst?seccion=estandares&estandar=2.10.1&tab=registro');
  await expect(
    page.getByRole('heading', {
      name: 'Contratos, facturas y verificación del proveedor',
    }),
  ).toBeVisible({ timeout: 20_000 });
  const documentsPanel = page.locator('.procurement-documents');
  await expect(documentsPanel.getByLabel('Tipo de documento')).toBeVisible();
  await expect(
    documentsPanel.getByLabel('PDF de Cámara de Comercio del proveedor'),
  ).toBeVisible();
  await expect(
    documentsPanel.getByLabel('PDF de RUT del proveedor'),
  ).toBeVisible();
  await expect(
    documentsPanel.getByLabel('PDF de Certificado SG-SST del proveedor'),
  ).toBeVisible();
  await documentsPanel.getByLabel('Número o referencia').fill(documentNumber);
  await documentsPanel
    .getByLabel('Proveedor o contratista')
    .fill('Proveedor E2E');
  await documentsPanel.getByLabel('Tipo de tercero').selectOption('Contratista');
  await documentsPanel.getByLabel('Razón social').fill('Proveedor E2E S.A.S.');
  await documentsPanel.getByLabel('NIT').fill('900123456-7');
  await documentsPanel.getByLabel('Fecha del documento').fill('2026-11-14');
  await documentsPanel.getByLabel('Valor (COP, opcional)').fill('1500000');
  await documentsPanel.getByLabel('PDF del contrato o factura').setInputFiles({
    name: 'contrato-e2e.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF'),
  });
  await documentsPanel
    .getByLabel('Plan de trabajo del contratista')
    .setInputFiles({
      name: 'plan-trabajo-e2e.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF'),
    });
  await documentsPanel
    .getByLabel('Afiliaciones de seguridad social')
    .setInputFiles({
      name: 'afiliaciones-e2e.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF'),
    });
  for (const [label, name] of [
    ['PDF de Cámara de Comercio del proveedor', 'camara-comercio-e2e.pdf'],
    ['PDF de RUT del proveedor', 'rut-e2e.pdf'],
    ['PDF de Certificado SG-SST del proveedor', 'sgsst-e2e.pdf'],
    ['PDF de Certificado ARL del proveedor', 'arl-e2e.pdf'],
  ] as const) {
    await documentsPanel.getByLabel(label).setInputFiles({
      name,
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF'),
    });
  }
  await documentsPanel
    .getByLabel('Estado de verificación')
    .selectOption('Verificado');
  await documentsPanel
    .getByLabel('Fecha de verificación')
    .fill('2026-11-14');
  await documentsPanel
    .getByRole('button', { name: 'Guardar documento' })
    .click();
  await expect(
    page.getByText(/Contrato o factura guardado con su verificación legal/),
  ).toBeVisible({ timeout: 20_000 });
  const documentRow = page
    .locator('.procurement-documents__list tbody tr')
    .filter({ hasText: documentNumber });
  await expect(documentRow).toHaveCount(1);
  await expect(documentRow).toContainText('Verificado');
  await expect(documentRow).toContainText('Plan de trabajo');
  await expect(documentRow).toContainText('Requisitos completos');
  await expect(
    documentRow.getByText(/Ver documentos \(4\)/),
  ).toBeVisible();
  await expect(
    documentRow.getByRole('button', { name: 'Ver PDF' }),
  ).toBeVisible();

  await documentRow.getByRole('button', { name: 'Eliminar' }).click();
  await page
    .locator('.full-screen-view')
    .getByRole('button', { name: 'Confirmar' })
    .click();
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
  await page.goto('/app/sst?seccion=estandares&estandar=2.3.1&tab=registro');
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

test('2.3.1 compara indicadores de los dos últimos años sin tablero AT/EL', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=2.3.1&year=2026&tab=registro', {
    waitUntil: 'domcontentloaded',
  });
  await expect(
    page.getByRole('heading', { name: 'Evaluación inicial del SG-SST', level: 3 }),
  ).toBeVisible({ timeout: 30_000 });
  const section = page.locator('.initial-evaluation__two-year');
  await expect(section).toBeVisible();
  await expect(
    section.getByRole('heading', {
      name: /Resultados de indicadores de los dos últimos años/,
    }),
  ).toBeVisible();
  await expect(section.locator('.atel-statistics')).toHaveCount(0);
  await expect(
    section.getByRole('heading', {
      name: 'Análisis estadístico de AT/EL',
      exact: true,
    }),
  ).toHaveCount(0);
  await expect(
    section.getByRole('link', {
      name: 'Indicadores · Análisis estadístico de AT/EL',
    }),
  ).toHaveAttribute(
    'href',
    '/app/sst?seccion=mediciones&year=2026#analisis-atel',
  );

  const openComparison = section.getByRole('button', {
    name: 'Comparar los 2 últimos años',
  });
  await expect(openComparison).toBeVisible();
  await openComparison.click();
  const fullScreen = page.locator('.full-screen-view');
  await expect(fullScreen).toBeVisible();
  await expect(
    fullScreen.getByRole('heading', {
      name: 'Comparación de indicadores · 2025 vs 2026',
    }),
  ).toBeVisible();
  const comparison = fullScreen.locator('.sst-indicator-comparison__table');
  await expect(comparison.locator('tbody tr')).toHaveCount(15);
  await expect(comparison).toContainText('Frecuencia de accidentalidad');
  const tabs = fullScreen.getByRole('tablist', {
    name: 'Familia de indicadores para comparar',
  });
  await tabs.getByRole('tab', { name: /Proceso/ }).click();
  await expect(comparison.locator('tbody tr')).toHaveCount(18);
  await expect(comparison).toContainText(
    'Cumplimiento del Plan Anual de Trabajo',
  );
  await expect(
    fullScreen.getByRole('link', { name: 'Volver a Mediciones' }),
  ).toHaveAttribute('href', '/app/sst?seccion=mediciones&year=2026');
  await fullScreen.getByRole('button', { name: 'Volver', exact: true }).click();
  await expect(page.locator('.full-screen-view')).toHaveCount(0);
  await openComparison.click();
  await page.locator('.full-screen-view').getByRole('link', {
    name: 'Volver a Mediciones',
  }).click();
  await expect(page).toHaveURL(/\/app\/sst\?seccion=mediciones&year=2026$/);
  await expect(
    page.getByRole('heading', { name: 'Indicadores 3.3: accidentalidad y ausentismo' }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('4.2.4 crea equipos, inspecciones y acciones que alimentan la matriz y 7.1.1', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=4.2.4&tab=registro');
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
    .locator('.full-screen-view')
    .getByRole('button', { name: 'Volver', exact: true })
    .click();

  await page.goto('/app/sst?seccion=estandares&estandar=7.1.1&tab=registro&year=2026');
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
  // El mantenimiento y la inspección tienen vigencias distintas.
  await expect(page.getByText(/Acción correctiva · Montacargas/)).toHaveCount(0);
  await page.goto('/app/sst?seccion=estandares&estandar=7.1.1&tab=registro&year=2027');
  await expect(
    page.getByText(/Acción correctiva · Montacargas/).first(),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el plan de mejoramiento es único y filtra por estándar', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=7.1.1&tab=registro');
  await expect(
    page.getByLabel('Filtrar por estándar'),
  ).toHaveValue('7.1.1');
  await page.getByRole('button', { name: /Nueva acción/ }).click();
  const actionDialog = page.locator('.full-screen-view');
  await actionDialog
    .getByLabel('Acción de mejora', { exact: true })
    .fill('Acción E2E del plan unificado');
  await actionDialog.getByLabel('Origen', { exact: true }).fill('Auditoría E2E');
  await actionDialog
    .getByLabel('Responsable', { exact: true })
    .fill('SST E2E');
  await actionDialog
    .getByLabel('Recursos administrativos y financieros')
    .fill('Presupuesto E2E y talento humano');
  await actionDialog
    .getByLabel('Fecha de compromiso', { exact: true })
    .fill('2026-12-31');
  await page.getByRole('button', { name: 'Guardar acción' }).click();
  await expect(page.getByText(/Acción creada y agregada al plan/)).toBeVisible({
    timeout: 20_000,
  });
  const actionRow = page
    .locator('.improvement-plan__table tbody tr')
    .filter({ hasText: 'Acción E2E del plan unificado' });
  await expect(actionRow).toHaveCount(1);
  await expect(actionRow).toContainText(
    'Recursos: Presupuesto E2E y talento humano',
  );

  await page.goto('/app/sst?seccion=estandares&estandar=7.1.2&tab=registro');
  await expect(page.getByLabel('Filtrar por estándar')).toHaveValue('7.1.2');
  await expect(
    page.getByText('Acción E2E del plan unificado'),
  ).toHaveCount(0);

  await page.goto('/app/sst?seccion=estandares&estandar=7.1.4&tab=registro');
  await expect(page.getByLabel('Filtrar por estándar')).toHaveValue('7.1.4');
  await expect(
    page.getByRole('heading', { name: 'Reportes a la ARL e informe de julio' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Registrar envío' }).first().click();
  await expect(
    page
      .locator('.full-screen-view')
      .getByRole('heading', { name: 'Registrar reporte a la ARL' }),
  ).toBeVisible();
  await page
    .locator('.full-screen-view')
    .getByRole('button', { name: 'Cancelar' })
    .click();
  const planRow = page
    .locator('.improvement-plan__table tbody tr')
    .filter({ hasText: 'Acción E2E del plan unificado' });
  await expect(planRow).toHaveCount(1);
  await planRow.getByRole('button', { name: 'Eliminar' }).click();
  await page
    .locator('.full-screen-view')
    .getByRole('button', { name: 'Confirmar' })
    .click();
  await expect(page.getByText(/Acción eliminada del plan/)).toBeVisible({
    timeout: 20_000,
  });
  await expect(
    page.getByText('Acción E2E del plan unificado'),
  ).toHaveCount(0);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('la entrega de EPP se firma con usuario y contraseña en el teléfono de SST', async ({
  page,
}) => {
  await page.goto('/app/sst/operacion/epp?tab=deliver');
  await expect(
    page.getByRole('heading', { name: 'Entrega de EPP', exact: true }),
  ).toBeVisible({ timeout: 20_000 });
  await page.getByLabel('Buscar trabajador').fill('Paola');
  await page
    .locator('.delivery-worker-card')
    .filter({ hasText: 'Paola' })
    .first()
    .click();
  await expect(page.locator('.delivery-worker-strip')).toBeVisible({
    timeout: 20_000,
  });
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByLabel('Motivo de la entrega *').selectOption('dotacion');
  await page
    .getByRole('checkbox', { name: /Guantes de protección/ })
    .check();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(
    page.getByRole('heading', { name: 'Confirma la entrega' }),
  ).toBeVisible();
  await page
    .getByLabel('Correo o documento del trabajador')
    .fill(e2eEmployeeEmail);
  await page
    .getByLabel('Contraseña del trabajador')
    .fill(e2eEmployeePassword);
  await page.getByRole('button', { name: 'Registrar entrega' }).click();
  await expect(
    page.getByText(/Entrega registrada y sellada con hash SHA-256/),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('las matrices permiten filtrar cualquier columna como una hoja de cálculo', { tag: '@operacion-demo' }, async ({ page }) => {
  await page.goto('/app/sst?seccion=estandares&estandar=3.3.1&tab=registro&year=2026', {
    waitUntil: 'networkidle',
  });
  await expect(
    page.getByRole('heading', { name: 'Medición de la frecuencia de accidentalidad' }).first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('button', { name: 'Agregar ejemplo' })).toHaveCount(0);
  await expect(page.locator('input[aria-label="Periodo"]').first()).toHaveValue(/2026/);
  await page
    .locator('.flex-matrix')
    .getByRole('button', { name: 'Filtrar', exact: true })
    .click();
  const totalRows = await page
    .locator('.flex-matrix__table tbody tr')
    .count();
  expect(totalRows).toBeGreaterThan(1);

  const periodFilter = page.getByLabel('Filtrar Periodo');
  await expect(periodFilter).toBeVisible();
  await periodFilter.fill('noviembre');
  await expect(page.locator('.flex-matrix__toolbar')).toContainText(
    `1 de ${totalRows} filas`,
  );
  await expect(page.locator('.flex-matrix__table tbody tr')).toHaveCount(1);

  await periodFilter.fill('octubre');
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

  await page.getByLabel('Buscar en la matriz').fill('noviembre');
  await expect(page.locator('.flex-matrix__table tbody tr')).toHaveCount(1);
  await page.getByLabel('Buscar en la matriz').fill('');
  await expect(page.locator('.flex-matrix__table tbody tr')).toHaveCount(
    totalRows,
  );
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('3.3.1 a 3.3.6 muestran la matriz consolidada por mes con AT y EL', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=3.3.1&tab=registro&year=2026');
  await expect(
    page.getByRole('heading', { name: 'Matriz consolidada por mes' }),
  ).toBeVisible({ timeout: 20_000 });
  const matrix = page.locator('.indicator-consolidated__table');
  await expect(
    matrix.getByRole('columnheader', { name: 'AT', exact: true }),
  ).toBeVisible();
  await expect(
    matrix.getByRole('columnheader', { name: 'EL', exact: true }),
  ).toBeVisible();
  await expect(
    matrix.getByRole('columnheader', { name: 'Incapacidad común (EPS)' }),
  ).toBeVisible();
  await expect(
    matrix.getByRole('columnheader', { name: 'Incapacidad laboral (ARL)' }),
  ).toBeVisible();
  await expect(matrix.locator('tbody tr')).toHaveCount(12);
  await expect(matrix).toContainText('Enero');
  await expect(matrix).toContainText('Total 2026');

  await page.goto('/app/sst?seccion=estandares&estandar=3.3.6&tab=registro&year=2026');
  await expect(
    page.getByRole('heading', { name: 'Matriz consolidada por mes' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.locator('.indicator-consolidated__table'),
  ).toContainText('Incapacidad común (EPS)');
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('3.3.2 a 3.3.5 calculan los indicadores con AT/EL existentes', { tag: '@operacion-demo' }, async ({
  page,
}) => {
  const cases = [
    {
      code: '3.3.2',
      heading: 'Medición de la severidad de accidentalidad',
      result: '47.62 %',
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
      result: '28.571,43 por cada 100.000',
      event: 'EL-2025-0004',
    },
    {
      code: '3.3.5',
      heading: 'Medición de la incidencia de enfermedad laboral',
      result: '14.285,71 por cada 100.000',
      event: 'EL-2026-0087',
    },
  ];

  for (const item of cases) {
    await page.goto(
      `/app/sst?seccion=estandares&estandar=${item.code}&tab=registro&year=2026`,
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
    await expect(
      page.locator('.indicator-formula').getByText('Fórmula del artículo 30'),
    ).toBeVisible();
    await expect(page.locator('.alert--error')).toHaveCount(0);
  }
});

test('3.3.6 suma las incapacidades de origen laboral y común del cuadro de turnos', { tag: '@operacion-demo' }, async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=3.3.6&tab=registro&year=2026');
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
  await expect(
    page.getByText('Incapacidad laboral (ARL)').first(),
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

test('la página de mediciones muestra las fuentes y el cuadro de turnos', { tag: '@operacion-demo' }, async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=mediciones&year=2026&mes=todo', {
    waitUntil: 'networkidle',
  });
  await expect(
    page.getByRole('heading', {
      name: 'Indicadores 3.3: accidentalidad y ausentismo',
    }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByText('Frecuencia de accidentalidad').first(),
  ).toBeVisible();
  await expect(
    page.getByText('Ausentismo por causa médica', { exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Cuadro de turnos · incapacidad ARL y común' }),
  ).toBeVisible();
  await expect(
    page.getByText('Trabajadores (denominador) · 21', { exact: true }),
  ).toBeVisible();
  const cards = page.locator('.measure-cards');
  await expect(cards.locator('[data-indicator="3.3.1"] > strong')).toHaveText('14,29 %');
  await expect(cards.locator('[data-indicator="3.3.2"] > strong')).toHaveText('47,62 %');
  const disease = cards.locator('[data-indicator="3.3.5"]');
  await disease.getByText('Ver cálculo').click();
  await expect(disease.getByText(/14\.285,71 por cada 100\.000/)).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Abrir cuadro de turnos' }),
  ).toHaveAttribute('href', '/app/turnos');
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('mediciones selecciona el año y compara con el año anterior', { tag: '@operacion-demo' }, async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=mediciones&year=2026', {
    waitUntil: 'domcontentloaded',
  });
  await expect(page.getByRole('heading', { name: 'Indicadores 3.3: accidentalidad y ausentismo' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Vigencia', exact: true })).toHaveValue('2026');
  await page.getByRole('button', { name: 'Comparar con 2025' }).click();
  const fullScreen = page.locator('.full-screen-view');
  await expect(fullScreen).toBeVisible();
  await expect(
    fullScreen.getByRole('heading', {
      name: 'Comparación de indicadores · 2025 vs 2026',
    }),
  ).toBeVisible();
  await expect(
    fullScreen.getByRole('link', { name: 'Volver a Mediciones' }),
  ).toHaveAttribute('href', '/app/sst?seccion=mediciones&year=2026');
  const comparison = fullScreen.locator('.sst-indicator-comparison__table');
  await expect(comparison.locator('tbody tr')).toHaveCount(15);
  const tabs = fullScreen.getByRole('tablist', {
    name: 'Familia de indicadores para comparar',
  });
  await tabs.getByRole('tab', { name: /Proceso/ }).click();
  await expect(comparison.locator('tbody tr')).toHaveCount(18);
  const firstProcessRow = comparison.locator('tbody tr').first();
  await expect(firstProcessRow).not.toContainText('Cargando');
  await expect(firstProcessRow).toContainText('16.67 %');
  await fullScreen.getByRole('button', { name: 'Volver', exact: true }).click();
  await expect(page.locator('.full-screen-view')).toHaveCount(0);

  await page.getByRole('combobox', { name: 'Vigencia', exact: true }).selectOption('2025');
  await expect(page).toHaveURL(/year=2025/);
  await expect(page.getByRole('combobox', { name: 'Vigencia', exact: true })).toHaveValue('2025');
  await expect(page.getByRole('button', { name: 'Comparar con 2024' })).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('mediciones compara cada vigencia con el año inmediatamente anterior', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=mediciones&year=2026&grupo=resultado', {
    waitUntil: 'networkidle',
  });
  await expect(
    page.getByRole('button', { name: 'Comparar con 2025' }),
  ).toBeVisible({ timeout: 30_000 });
  const yearSelect = page
    .locator('.measure-tools label.field')
    .filter({ hasText: 'Vigencia' })
    .locator('select');
  await yearSelect.selectOption('2027');
  await expect(page).toHaveURL(/year=2027/);
  await expect(yearSelect).toHaveValue('2027');
  await expect(
    page.getByRole('button', { name: 'Comparar con 2026' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Comparar con 2026' }).click();
  const fullScreen = page.locator('.full-screen-view');
  await expect(fullScreen).toBeVisible();
  await expect(
    fullScreen.getByRole('heading', {
      name: 'Comparación de indicadores · 2026 vs 2027',
    }),
  ).toBeVisible();
  await expect(
    fullScreen.getByRole('link', { name: 'Volver a Mediciones' }),
  ).toHaveAttribute('href', '/app/sst?seccion=mediciones&year=2027');
  await fullScreen.getByRole('link', { name: 'Volver a Mediciones' }).click();
  await expect(page).toHaveURL(/\/app\/sst\?seccion=mediciones&year=2027/);
  await expect(
    page.getByRole('button', { name: 'Comparar con 2026' }),
  ).toBeVisible();
  await page.locator('.measure-tools label.field').filter({ hasText: 'Vigencia' }).locator('select').selectOption('2025');
  await expect(
    page.getByRole('button', { name: 'Comparar con 2024' }),
  ).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el formulario AT/EL registra la fecha de reporte del evento', async ({
  page,
}) => {
  await page.goto('/app/sst/mejora?type=atel&standard=3.2.1&new=1');
  await expect(
    page.getByRole('heading', { name: 'Nuevo registro de gestión' }),
  ).toBeVisible({ timeout: 20_000 });
  const reportDate = page.getByLabel('Fecha de reporte del evento');
  await expect(reportDate).toBeVisible();
  await expect(reportDate).toHaveValue(/^\d{4}-\d{2}-\d{2}$/);
  await expect(
    page.getByLabel('Fecha de la investigación'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar' }).last().click();
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('4.2.5 muestra el componente de mantenimiento industrial', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=estandares&estandar=4.2.5&tab=registro');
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

test('4.2.3 permite crear y editar PON flexibles', { tag: '@operacion-demo' }, async ({ page }) => {
  await page.goto('/app/sst?seccion=estandares&estandar=4.2.3&tab=registro');
  await expect(
    page.getByRole('heading', {
      name: 'Procedimientos operativos normalizados (PON)',
    }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.pon-card').first()).toBeVisible();
  await page.getByRole('button', { name: 'Nuevo PON' }).click();
  const dialog = page.locator('.full-screen-view');
  await expect(dialog.getByRole('heading', { name: 'Nuevo PON' })).toBeVisible();
  await expect(dialog.getByLabel('Código del PON *')).toBeVisible();
  await expect(dialog.getByLabel('Desarrollo del procedimiento')).toBeVisible();
  await expect(dialog.locator('.pon-step-row')).toHaveCount(3);
  await expect(
    dialog.getByRole('button', {
      name: /Cargar plantilla sugerida de procedimiento/,
    }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar' }).last().click();
  await expect(page.locator('.full-screen-view')).toHaveCount(0);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('el colaborador ve sus responsabilidades SST en Mi perfil', { tag: '@operacion-demo' }, async ({
  browser,
}) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  try {
    await page.goto('/login');
    await page.locator('input[type="email"]').fill(e2eEmployeeEmail);
    await page
      .locator('input[type="password"]')
      .fill(e2eEmployeePassword);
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

test('el colaborador completa su cuestionario sociodemográfico y ve sus grupos de protección', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const context = await browser.newContext();
  const page = await context.newPage();
  try {
    await page.goto('/login');
    await page.locator('input[type="email"]').fill(e2eEmployeeEmail);
    await page.locator('input[type="password"]').fill(e2eEmployeePassword);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page).toHaveURL(/\/app(\/|$)/, { timeout: 20_000 });
    await page.goto(
      '/app/sst?seccion=estandares&year=2026&estandar=3.1.1&componente=05&tab=registro',
    );
    await expect(
      page.getByRole('heading', { name: 'Mi reporte sociodemográfico' }),
    ).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('Mis grupos de protección')).toBeVisible();
    await page
      .getByRole('button', {
        name: /Actualizar mi reporte sociodemográfico|Realizar mi reporte sociodemográfico/,
      })
      .click();
    const fullScreen = page.locator('.full-screen-view');
    await expect(
      fullScreen.getByRole('heading', {
        level: 2,
        name: 'Mi reporte sociodemográfico',
      }),
    ).toBeVisible();
    await expect(
      fullScreen.getByRole('checkbox', {
        name: /periodo de lactancia materna/,
      }),
    ).toBeVisible();
    await expect(
      fullScreen.getByRole('checkbox', {
        name: /tres años o menos para cumplir la edad de pensión/,
      }),
    ).toBeVisible();
    await expect(
      fullScreen.getByLabel('Grupo de vulnerabilidad o protección especial'),
    ).toBeVisible();
    await expect(
      fullScreen.getByRole('checkbox', { name: /estado de embarazo/ }),
    ).toBeVisible();
    await fullScreen.getByRole('button', { name: 'Volver' }).first().click();
    await expect(fullScreen).toHaveCount(0);
    await expect(page.locator('.alert--error')).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test('3.1.5 registra IPS encargada, contrato y custodia de historias clínicas', async ({
  page,
}) => {
  await page.goto(
    '/app/sst?seccion=estandares&year=2026&estandar=3.1.5&componente=05&tab=registro',
  );
  await expect(
    page.getByRole('heading', { name: 'IPS encargada, contrato y custodia' }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(
    page.getByRole('link', { name: 'Custodia en EMO' }),
  ).toHaveAttribute('href', '/app/sst/salud?seccion=emo&tab=custody');
  const registration = page.locator('.standard-315-registration');
  await expect(
    registration.getByLabel(/Nombre o razón social de la IPS/),
  ).toBeVisible();
  await expect(
    registration.getByLabel(/Número de contrato u orden/),
  ).toBeVisible();
  await expect(
    registration.getByLabel(/Custodio o entidad responsable/),
  ).toBeVisible();
  await expect(registration.getByLabel(/Fecha del acuerdo/)).toBeVisible();
  await expect(
    registration.getByLabel(/Ubicación física o digital/),
  ).toBeVisible();
  await expect(
    registration.getByLabel(/Política de acceso y confidencialidad/),
  ).toBeVisible();

  await registration
    .getByLabel(/Nombre o razón social de la IPS/)
    .fill('IPS Salud Ocupacional E2E');
  await registration.getByLabel(/^NIT$/).fill('900123456-7');
  await registration
    .getByLabel(/Número de contrato u orden/)
    .fill('CT-E2E-2026');
  await registration.getByLabel(/Inicio del contrato/).fill('2026-02-01');
  await registration
    .getByLabel(/Terminación o vigencia/)
    .fill('2025-12-31');
  await registration
    .getByLabel('Estado del contrato')
    .selectOption('Vigente');
  await registration
    .getByLabel(/Custodio o entidad responsable/)
    .fill('IPS Salud Ocupacional E2E');
  await registration
    .getByLabel('Tipo de custodia')
    .selectOption('IPS de salud ocupacional');
  await registration.getByLabel(/Fecha del acuerdo/).fill('2026-01-30');
  await registration
    .getByLabel(/Ubicación física o digital/)
    .fill('Archivo clínico confidencial de la IPS');
  await registration
    .getByLabel(/Política de acceso y confidencialidad/)
    .fill('Acceso restringido al médico ocupacional y personal autorizado.');

  const summary = registration.locator('.standard-315-registration__summary');
  await expect(summary.getByText('IPS: registrada')).toBeVisible();
  await expect(summary.getByText('Contrato: registrado')).toBeVisible();
  await expect(summary.getByText('Custodia: registrada')).toBeVisible();

  // Con fechas incoherentes se bloquea el guardado completo sin enviar el registro.
  await page.getByRole('button', { name: 'Guardar como completo' }).click();
  await expect(page.locator('.alert--error')).toContainText(
    'La fecha de terminación del contrato no puede ser anterior a la fecha de inicio.',
  );
  await expect(page.locator('.alert--error')).toHaveCount(1);
});

// Los avisos clínicos críticos de 1.1.5 se muestran en rojo incluso con una carga correcta.
function workspaceErrors(page: import('@playwright/test').Page, code: string) {
  const alerts = page.locator('.alert--error');
  if (code !== '1.1.5') return alerts;
  return alerts.filter({ hasNot: page.locator('strong').filter({
    hasText: /^(Dosimetría pendiente o en alerta|Mediciones vencidas|Alertas de higiene del periodo)$/,
  }) });
}

test('los 60 estándares abren su componente sin errores', async ({ page }) => {
  test.setTimeout(600_000);
  for (const standard of STANDARD_DEFINITIONS) {
    await page.goto(`/app/sst?seccion=estandares&estandar=${standard.code}&tab=registro`);
    await expect(
      page.getByRole('heading', { name: standard.title }).first(),
    ).toBeVisible({ timeout: 20_000 });
    await expect(workspaceErrors(page, standard.code), `Error al abrir ${standard.code}`).toHaveCount(0);
  }
});

test('la autoevaluación muestra el formato oficial 0312 y el artículo 28', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=mapa');
  await page.getByText('Autoevaluación 0312 y reportes', { exact: true }).click();
  await expect(
    page.getByText('Artículo 28 · Planes de mejoramiento', { exact: true }),
  ).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Ver formato oficial 0312' }).click();
  await expect(
    page.getByText('Estándares mínimos del SG-SST', { exact: true }),
  ).toBeVisible();
  await expect(page.getByText('TOTALES', { exact: true })).toBeVisible();
  await expect(page.locator('.official-form__table tbody tr')).toHaveCount(61);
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
  await page.goto('/app/sst?seccion=mapa');
  await expect(
    page.getByRole('heading', {
      name: 'Los 60 estándares por ciclo PHVA',
    }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByLabel('Año de autoevaluación')).toBeVisible();
  await expect(page.locator('.self-assessment-planbar')).not.toBeVisible();
  await expect(page.locator('.sst-phva-summary__item')).toHaveCount(4);
  for (const cycle of [
    'I. Planear',
    'II. Hacer',
    'III. Verificar',
    'IV. Actuar',
  ]) {
    await expect(page.getByRole('heading', { name: cycle })).toBeVisible();
  }
  await expect(
    page.getByRole('link', { name: 'Abrir estándar' }),
  ).toHaveCount(60);
  const codes = await page.locator('.sst-phva-table tbody tr td:first-child').allTextContents();
  expect(new Set(codes).size).toBe(60);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('SST mantiene una sola entrada al mapa PHVA con estándares fijados', async ({ page }) => {
  await page.goto('/app/sst?seccion=mapa');
  await expect(page).toHaveURL(/\/app\/sst\?seccion=mapa$/);
  await expect(page.getByRole('heading', { name: 'Los 60 estándares por ciclo PHVA' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Mis estándares fijados' })).toBeVisible();
  await expect(page.locator('.sst-overview, .sst-domain-card, .sst-domain-tabs, .sst-subnav')).toHaveCount(0);
  const sstLinks = page.locator('.suite-side nav a[aria-current]');
  await expect(sstLinks).toHaveCount(1);
  await expect(sstLinks.filter({ hasText: 'PHVA' })).toHaveCount(1);
  await expect(sstLinks.filter({ hasText: 'Consolidado SG-SST' })).toHaveCount(0);
  await expect(
    sstLinks.filter({
      hasText: /Ruta SST|Inspecciones|Comunicación|Entorno saludable|Rendición de cuentas|Casos por áreas/,
    }),
  ).toHaveCount(0);
  await expect(page.locator('.sst-phva-table tbody tr')).toHaveCount(60);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('las rutas de dominios redirigen al espacio de estándares', async ({ page }) => {
  for (const domain of ['health', 'direction', 'people', 'risks']) {
    await page.goto(`/app/sst/dominios/${domain}`, { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/app\/sst\?seccion=mapa/);
    await expect(page.locator('.sst-nav')).toBeVisible({ timeout: 30_000 });
    await expect(
      page.locator('.sst-domain-tabs, .sst-domain-hero, .sst-domain-tools'),
    ).toHaveCount(0);
  }
  await expect(page.locator('.sst-phva-table tbody tr')).toHaveCount(60);
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('las herramientas que vivían en dominios siguen disponibles en sus módulos', async ({ page }) => {
  await page.goto('/app/comites');
  await expect(
    page.getByRole('heading', { name: 'Comités y elecciones' }).first(),
  ).toBeVisible({ timeout: 30_000 });

  await page.goto('/app/sst/riesgos?seccion=higiene');
  await expect(
    page.getByRole('heading', { name: /Higiene ocupacional/ }).first(),
  ).toBeVisible({ timeout: 30_000 });
  await expect(
    page.getByRole('button', { name: 'Mediciones ambientales' }),
  ).toBeVisible();

  await page.goto('/app/sst/salud?seccion=emo');
  await expect(
    page.getByRole('heading', { name: /EMO|exámenes/i }).first(),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.alert--error')).toHaveCount(0);
});

test('las rutas antiguas redirigen a la ruta única del SG-SST', async ({
  page,
}) => {
  await page.goto('/app/politica-sst');
  await expect(page).toHaveURL(/\/app\/sst\/direccion\?seccion=politica$/);
  await page.goto('/app/sst/estandares/1.1.2?tab=guia');
  await expect(page).toHaveURL(
    /\/app\/sst\?seccion=estandares&estandar=1\.1\.2&tab=guia$/,
  );
  await page.goto('/app/sst/matrices');
  await expect(page).toHaveURL(/\/app\/sst\/riesgos\?seccion=matrices$/);
  await page.goto('/app/sst?seccion=mapa');
  await expect(page).toHaveURL(/\/app\/sst\?seccion=mapa$/);
  await page.goto('/app/sst/cumplimiento/estandares');
  await expect(page).toHaveURL(/\/app\/sst\?seccion=mapa$/);
});

test('la empresa consulta la auditoría en modo solo lectura', async ({
  page,
}) => {
  await page.goto('/app/sst?seccion=auditoria');
  await expect(
    page.getByRole('heading', { name: 'Panel de auditoría del SG-SST' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Estándares evaluados')).toBeVisible();
  await expect(page.locator('.alert--error')).toHaveCount(0);

  await page.goto('/app/sst?seccion=estandares&estandar=1.1.2&tab=auditoria');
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
    await page.goto(`/app/sst?seccion=estandares&estandar=${code}&tab=guia`);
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
