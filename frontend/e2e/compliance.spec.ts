import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures';
import type { Page } from '@playwright/test';
import type { ComplianceListResponse, ComplianceSummaryResponse } from '../src/features/api/tenant/types/compliance';

function obligations(page: Page, year: number): Promise<ComplianceListResponse> {
  return page.waitForResponse((r) => {
    const url = new URL(r.url());
    return r.ok() && url.pathname.endsWith('/compliance/instances') &&
      url.searchParams.get('year') === String(year);
  }).then((r) => r.json());
}


const BOARD_2027 = '/app/cumplimiento?year=2027';
const CALENDAR_2027 = '/app/cumplimiento?seccion=calendario&year=2027';

test.describe('Cumplimiento anual, PESV, AT/EL y convivencia', () => {
  test('el tablero 2027 muestra KPIs, comparativo con 2026 y próximos vencimientos', { tag: '@auditoria-sst' }, async ({
    page,
  }) => {
    const response = page.waitForResponse((r) =>
      r.url().includes('/compliance/summary?year=2027') && r.ok(),
    );
    await page.goto(BOARD_2027, { waitUntil: 'domcontentloaded' });
    await expect(
      page.getByRole('heading', { level: 1, name: 'Cumplimiento anual 2027' }),
    ).toBeVisible({ timeout: 30_000 });

    const { counts, previousYear, selfAssessment }: ComplianceSummaryResponse = await (await response).json();
    expect(previousYear?.year).toBe(2026);
    const prior = previousYear!.counts;
    expect(prior.done).toBeGreaterThanOrEqual(12);
    const pct = (x: number) => Math.round(x * 10) / 10;
    // PostgreSQL redondea a centésimas. La vista redondea ese valor a décimas.
    for (const period of [prior, counts]) {
      const applicable = period.total - period.not_applicable;
      const apiPct = applicable ? Math.round(10000 * period.done / applicable) / 100 : 0;
      expect(period.completion_pct).toBe(apiPct);
    }
    const delta = pct(pct(counts.completion_pct) - pct(prior.completion_pct));
    const kpis = page.locator('.compliance-kpi');
    const value = (label: string) => kpis.filter({ hasText: label }).locator('strong');
    await expect(value('Vencidas')).toHaveText(String(counts.overdue));
    await expect(value('En los próximos 15 días')).toHaveText(String(counts.due_soon));
    await expect(value('Cumplidas')).toHaveText(`${counts.done} / ${counts.total - counts.not_applicable}`);
    await expect(value('Autoevaluación')).toHaveText(
      selfAssessment ? `${pct(selfAssessment.compliance_pct)}%` : '—',
    );

    await expect(
      page.getByRole('heading', { name: 'Comparativo de vigencias' }),
    ).toBeVisible();
    const compare = page.locator('.compliance-compare');
    await expect(compare).toContainText('2026');
    await expect(compare).toContainText(`${pct(prior.completion_pct)}%`);
    await expect(compare).toContainText(
      delta === 0 ? 'Sin variación frente a 2026' : `${delta > 0 ? '+' : ''}${delta}% frente a 2026`,
    );

    await expect(
      page.getByRole('heading', { name: 'Próximos vencimientos' }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Reporte y actualización del PESV' }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Abrir calendario', exact: true }),
    ).toBeVisible();

    // Navegación principal y pestañas del módulo.
    const mainNav = page.getByRole('navigation', { name: 'Componentes' });
    await expect(
      mainNav.getByRole('link', { name: 'Cumplimiento' }),
    ).toBeVisible();
    await expect(
      mainNav.getByRole('link', { name: 'Calendario de obligaciones' }),
    ).toHaveCount(0);
    await expect(
      mainNav.getByRole('link', { name: 'Cierre anual' }),
    ).toHaveCount(0);
    const sectionTabs = page.getByRole('navigation', { name: 'Secciones de cumplimiento anual' });
    await expect(sectionTabs.getByRole('button', { name: 'Tablero' })).toBeVisible();
    await expect(sectionTabs.getByRole('button', { name: 'Calendario' })).toBeVisible();
    await expect(sectionTabs.getByRole('button', { name: 'Cierre anual' })).toBeVisible();
  });

  test('el calendario guarda filtros en la URL, cambia de vista y exporta .ics y CSV', { tag: '@auditoria-sst' }, async ({
    page,
  }) => {
    const current = obligations(page, 2027);
    await page.goto(CALENDAR_2027, { waitUntil: 'domcontentloaded' });
    const { items } = await current;
    const total = items.length;
    expect(total).toBeGreaterThanOrEqual(150);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Calendario de obligaciones' }),
    ).toBeVisible({ timeout: 30_000 });
    await expect(
      page.getByRole('heading', { name: 'enero de 2027' }),
    ).toBeVisible();
    await expect(page.locator('.compliance-calendar-desktop')).toBeVisible();

    // Filtro de área en URL y listado.
    await page.getByLabel('Área').selectOption('convivencia');
    await expect(page).toHaveURL(/area=convivencia/);
    await page.getByRole('button', { name: 'Lista' }).click();
    await expect(page).toHaveURL(/view=list/);
    await expect(page.locator('.compliance-filter-status')).toContainText(
      `12 de ${total} obligaciones de 2027`,
    );
    await expect(
      page.getByText('Reunión mensual del Comité de Convivencia Laboral · enero'),
    ).toBeVisible();

    // Filtro de estado y responsable en URL.
    await page.getByLabel('Estado').selectOption('pending');
    await expect(page).toHaveURL(/status=pending/);
    await page
      .getByRole('searchbox', { name: 'Buscar', exact: true })
      .fill('febrero');
    await page.getByRole('button', { name: 'Buscar', exact: true }).click();
    await expect(page).toHaveURL(/q=febrero/);
    await expect(page.locator('.compliance-filter-status')).toContainText(
      `1 de ${total} obligaciones de 2027`,
    );

    // Exportaciones desde el calendario filtrado.
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Descargar .ics' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe(
      'calendario-cumplimiento-2027.ics',
    );

    const csvPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Exportar CSV' }).click();
    const csv = await csvPromise;
    expect(csv.suggestedFilename()).toBe('calendario-cumplimiento-2027.csv');

    // Limpiar filtros y ver la vista anual.
    await page.getByRole('button', { name: 'Limpiar filtros' }).click();
    await expect(page).not.toHaveURL(/area=convivencia/);
    await page.getByRole('button', { name: 'Año' }).click();
    await expect(page).toHaveURL(/view=year/);
    await expect(page.locator('.compliance-year-grid')).toBeVisible();
    await expect(page.locator('.compliance-month-card')).toHaveCount(12);
  });

  test('una búsqueda inmediata conserva la vista de lista y la vigencia', { tag: '@auditoria-sst' }, async ({ page }) => {
    const current = obligations(page, 2027);
    await page.goto(CALENDAR_2027, { waitUntil: 'domcontentloaded' });
    await current;
    await page.getByRole('searchbox', { name: 'Buscar', exact: true }).fill('COPASST');
    const list = page.getByRole('button', { name: 'Lista', exact: true });
    // Las dos acciones se ejecutan antes del siguiente render de la ruta.
    await list.evaluate(button => {
      (button as HTMLButtonElement).click();
      document.querySelector<HTMLFormElement>('form.compliance-search')!.requestSubmit();
    });
    await expect(page).toHaveURL(url =>
      url.searchParams.get('view') === 'list' &&
      url.searchParams.get('year') === '2027' &&
      url.searchParams.get('q') === 'COPASST',
    );
    await expect(list).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.compliance-table tbody tr').first()).toBeVisible();
  });

  test('el calendario sincroniza COPASST, elecciones, EMO e inspecciones y permite crear tareas manuales', { tag: '@auditoria-sst' }, async ({
    page,
  }) => {
    const current = obligations(page, 2027);
    await page.goto(CALENDAR_2027, { waitUntil: 'domcontentloaded' });
    const { items } = await current;
    const total = items.length;
    expect(total).toBeGreaterThanOrEqual(150);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Calendario de obligaciones' }),
    ).toBeVisible({ timeout: 30_000 });
    await page.getByRole('button', { name: 'Lista' }).click();

    // Fuentes SGSST sincronizadas en 2027.
    for (const [term, expected] of [
      ['Reunión mensual del COPASST', 12],
      ['Preparar elecciones', 1],
      ['Examen médico periódico', 3],
      ['Inspecciones planeadas del mes', 12],
      ['Mantenimiento programado', 3],
      ['Renovar SOAT', 2],
      ['Revisar matriz de riesgo de ruta', 2],
    ] as const) {
      expect(items.filter((item) => item.title.includes(term))).toHaveLength(expected);
      // El buscador también incluye la descripción y la categoría de PESV.
      const matches = items.filter((item) =>
        [item.title, item.description, item.category].some((field) =>
          field?.toLowerCase().includes(term.toLowerCase()),
        ),
      );
      await page
        .getByRole('searchbox', { name: 'Buscar', exact: true })
        .fill(term);
      await page.getByRole('button', { name: 'Buscar', exact: true }).click();
      await expect(page.locator('.compliance-filter-status')).toContainText(
        `${matches.length} de ${total} obligaciones de 2027`,
      );
      await expect(
        page.locator('.compliance-table tbody tr').first(),
      ).toBeVisible();
    }
    await page.getByRole('button', { name: 'Limpiar filtros' }).click();

    // En 2026 las reuniones mensuales del COPASST ya registradas se marcan cumplidas.
    const past = obligations(page, 2026);
    await page.goto(
      '/app/cumplimiento?seccion=calendario&year=2026&view=list&status=done',
      { waitUntil: 'domcontentloaded' },
    );
    await expect(
      page.getByRole('heading', { level: 1, name: 'Calendario de obligaciones' }),
    ).toBeVisible({ timeout: 30_000 });
    await page
      .getByRole('searchbox', { name: 'Buscar', exact: true })
      .fill('Reunión mensual del COPASST');
    await page.getByRole('button', { name: 'Buscar', exact: true }).click();
    await expect(page.locator('.compliance-filter-status')).toContainText(
      `12 de ${(await past).items.length} obligaciones de 2026`,
    );

    // Crear una tarea manual desde el calendario, abrir su detalle y eliminarla.
    const manualTitle = `Tarea manual E2E ${Date.now()}`;
    await page.goto(
      '/app/cumplimiento?seccion=calendario&year=2027&view=list',
      { waitUntil: 'domcontentloaded' },
    );
    await page.getByRole('button', { name: 'Nueva tarea' }).click();
    await expect(
      page.getByRole('heading', { level: 2, name: 'Nueva tarea en el calendario' }),
    ).toBeVisible();
    await page.getByLabel('Título de la tarea *').fill(manualTitle);
    await page.getByLabel('Área *').selectOption('general');
    await page.getByLabel('Categoría', { exact: true }).fill('Campaña');
    await page.getByLabel('Fecha de vencimiento *').fill('2027-06-15');
    await page
      .getByLabel('Descripción', { exact: true })
      .fill('Jornada de promoción de la salud y prevención.');
    await page
      .getByLabel('Pasos sugeridos (uno por línea)')
      .fill('Convocar a los colaboradores.\nRealizar la jornada.\nAdjuntar la evidencia.');
    await page.getByRole('button', { name: 'Crear tarea' }).click();
    await expect(page.getByText(/Tarea «.*» creada para el/)).toBeVisible();
    const manualLink = page
      .getByRole('link', { name: manualTitle, exact: true })
      .first();
    await expect(manualLink).toBeVisible();
    await manualLink.click();
    await expect(
      page.getByRole('heading', { level: 1, name: manualTitle }),
    ).toBeVisible();
    await expect(page.locator('.compliance-detail-meta')).toContainText(
      'Tarea manual del calendario',
    );
    await page.getByRole('button', { name: 'Eliminar tarea' }).click();
    await page.getByRole('button', { name: 'Confirmar' }).click();
    await expect(page).toHaveURL(
      /\/app\/cumplimiento\?seccion=calendario&year=2027/,
    );
    await expect(
      page.getByRole('link', { name: manualTitle, exact: true }),
    ).toHaveCount(0);
  });

  test('en móvil el calendario muestra la lista mensual en lugar de la cuadrícula', { tag: '@auditoria-sst' }, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${CALENDAR_2027}&month=1`, {
      waitUntil: 'domcontentloaded',
    });
    await expect(
      page.getByRole('heading', { level: 1, name: 'Calendario de obligaciones' }),
    ).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('.compliance-calendar-desktop')).toBeHidden();
    await expect(page.locator('.compliance-calendar-mobile')).toBeVisible();
    await expect(
      page.locator('.compliance-mobile-month-list').getByRole('link', {
        name: 'Reporte y actualización del PESV',
      }),
    ).toBeVisible();
  });

  test('el detalle permite consultar pasos, actualizar estado y conserva el historial', { tag: '@auditoria-sst' }, async ({
    page,
  }) => {
    await page.goto(
      '/app/cumplimiento?seccion=calendario&year=2027&view=list&area=pesv',
      { waitUntil: 'domcontentloaded' },
    );
    await expect(
      page.getByRole('heading', { level: 1, name: 'Calendario de obligaciones' }),
    ).toBeVisible({ timeout: 30_000 });
    await page
      .getByRole('link', { name: 'Reporte y actualización del PESV' })
      .first()
      .click();
    await expect(page).toHaveURL(
      /\/app\/cumplimiento\?obligacion=[^&]+$/,
    );
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Reporte y actualización del PESV',
      }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Cómo cumplir esta obligación' }),
    ).toBeVisible();
    await expect(page.locator('.compliance-steps li')).toHaveCount(3);
    await expect(
      page.getByRole('heading', { name: 'Evidencias', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Historial y comentarios', exact: true }),
    ).toBeVisible();

    const form = page.locator('.compliance-status-form');
    await form.locator('select').first().selectOption('in_progress');
    await form.getByRole('button', { name: 'Guardar avance' }).click();
    await expect(
      page.getByText('Avance guardado. El tablero y las alertas quedan actualizados.'),
    ).toBeVisible();
    await expect(page.locator('.compliance-detail-badges')).toContainText(
      'En progreso',
    );

    // Restaurar el estado base de la demo para mantener idempotencia.
    await form.locator('select').first().selectOption('pending');
    await form.getByRole('button', { name: 'Guardar avance' }).click();
    await expect(
      page.getByText('Avance guardado. El tablero y las alertas quedan actualizados.'),
    ).toBeVisible();
    await expect(page.locator('.compliance-detail-badges')).toContainText(
      'Pendiente',
    );
  });

  test('el cierre anual bloquea el avance mientras existan obligaciones abiertas', async ({
    page,
  }) => {
    await page.goto('/app/cumplimiento?seccion=cierre&year=2027', {
      waitUntil: 'domcontentloaded',
    });
    await expect(
      page.getByRole('heading', { level: 1, name: 'Cierre anual 2027' }),
    ).toBeVisible({ timeout: 30_000 });
    await expect(
      page.getByText('Aún no se puede cerrar la vigencia'),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Continuar a autoevaluación' }),
    ).toBeDisabled();
    await expect(
      page.getByRole('button', { name: /Autoevaluación e indicadores/ }),
    ).toBeDisabled();
    await expect(page.locator('.compliance-closure-steps li')).toHaveCount(4);
    await expect(
      page.getByRole('button', { name: 'Descargar paquete de cierre' }),
    ).toBeEnabled();

    await page.goto('/app/cumplimiento?seccion=cierre&year=2026', {
      waitUntil: 'domcontentloaded',
    });
    await expect(
      page.getByRole('heading', { level: 1, name: 'Cierre anual 2026' }),
    ).toBeVisible({ timeout: 30_000 });
    await expect(
      page.getByText('Aún no se puede cerrar la vigencia'),
    ).toBeVisible();
  });

  test('PESV completo: tablero, plan, conductores y demás módulos operativos', { tag: '@auditoria-sst' }, async ({
    page,
  }) => {
    await page.goto('/app/pesv?year=2027', { waitUntil: 'domcontentloaded' });
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Plan Estratégico de Seguridad Vial 2027',
      }),
    ).toBeVisible({ timeout: 30_000 });
    await expect(
      page
        .getByRole('navigation', { name: 'Componentes' })
        .getByRole('link', { name: 'Seguridad vial' }),
    ).toBeVisible();
    await expect(page.getByText(/Ley 1503 de 2011/)).toBeVisible();

    const tabs = page.getByRole('navigation', { name: 'Secciones PESV' });
    await expect(tabs.getByRole('button', { name: 'Tablero' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(
      page.getByRole('heading', { name: 'Pendientes de seguridad vial' }),
    ).toBeVisible();
    await expect(
      page.locator('.compliance-kpi').filter({ hasText: 'Avance del plan' }),
    ).toContainText('%');
    await expect(
      page.locator('.compliance-kpi').filter({ hasText: 'Rutas y operación' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Documentos por vencer' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Mantenimientos y actividades' }),
    ).toBeVisible();

    // Plan PESV con cronograma y actividades sincronizadas.
    await tabs.getByRole('button', { name: 'Plan PESV' }).click();
    await expect(page).toHaveURL(/tab=plan/);
    await expect(
      page.getByRole('heading', { name: 'Plan y alcance de la vigencia 2027' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Cronograma y presupuesto' }),
    ).toBeVisible();
    await expect(
      page.getByText('Diagnóstico de movilidad y caracterización vial'),
    ).toBeVisible();

    // Conductores: alta, verificación y eliminación desde la interfaz.
    await tabs.getByRole('button', { name: 'Conductores' }).click();
    await expect(
      page.getByRole('heading', { name: 'Habilitación de conductores' }),
    ).toBeVisible();
    await expect(page.getByText('Camila Ramírez').first()).toBeVisible();

    const driverName = `Conductor E2E ${Date.now() % 100000}`;
    await page.getByRole('button', { name: 'Nuevo conductor' }).click();
    await expect(
      page.getByRole('heading', { name: 'Nuevo conductor' }),
    ).toBeVisible();
    await page.getByLabel('Nombre completo *').fill(driverName);
    await page.getByLabel('Número de licencia').fill('LIC-E2E');
    await page
      .getByLabel('Fecha de vencimiento', { exact: true })
      .fill('2028-06-30');
    await page.getByRole('button', { name: 'Registrar conductor' }).click();
    await expect(page.getByText(`Conductor ${driverName} registrado.`)).toBeVisible();
    await expect(page.getByText(driverName).first()).toBeVisible();

    await page
      .getByRole('button', { name: `Eliminar conductor ${driverName}` })
      .click();
    await page.getByRole('button', { name: 'Confirmar' }).click();
    await expect(page.getByText(`Conductor ${driverName} eliminado.`)).toBeVisible();
    await expect(
      page.getByRole('button', { name: `Eliminar conductor ${driverName}` }),
    ).toHaveCount(0);

    // Resto de módulos del PESV.
    const sections: Array<[string, string, string]> = [
      ['Vehículos', 'Vehículos y modelos', 'AMB-101'],
      ['Documentos', 'SOAT, tecnomecánica y seguros', 'AMB-101'],
      ['Mantenimiento', 'Preventivos, correctivos e inspecciones', 'AMB-101'],
      ['Inspecciones', 'Preoperacionales y periódicas', 'AMB-101'],
      ['Rutas', 'Rutas de operación', 'RUTA-NORTE'],
      ['Viajes', 'Programación y seguimiento de viajes', 'Sede principal → Clínica aliada norte'],
      ['Capacitación', 'Formación de conductores', 'Manejo defensivo y seguridad vial'],
      ['Siniestros', 'Reporte e investigación de siniestros', 'Sin siniestros viales'],
    ];
    for (const [tabName, heading, content] of sections) {
      await tabs.getByRole('button', { name: tabName }).click();
      await expect(
        page.getByRole('heading', { level: 2, name: heading }),
      ).toBeVisible();
      const contentScope =
        tabName === 'Siniestros'
          ? page.locator('.empty-state')
          : page.locator('.pesv-table');
      await expect(
        contentScope.getByText(content, { exact: true }).first(),
      ).toBeVisible();
    }
  });

  test('PESV cumple WCAG AA en sus pestañas y no desborda en móvil', { tag: '@auditoria-sst' }, async ({
    page,
  }) => {
    await page.goto('/app/pesv?year=2027', { waitUntil: 'domcontentloaded' });
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Plan Estratégico de Seguridad Vial 2027',
      }),
    ).toBeVisible({ timeout: 30_000 });
    await page.waitForLoadState('networkidle');

    const tabs = page.getByRole('navigation', { name: 'Secciones PESV' });
    for (const tabName of [
      'Tablero',
      'Plan PESV',
      'Conductores',
      'Vehículos',
      'Rutas',
      'Siniestros',
    ]) {
      await tabs.getByRole('button', { name: tabName }).click();
      await expect(
        tabs.getByRole('button', { name: tabName }),
      ).toHaveAttribute('aria-current', 'page');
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
        `${tabName}: ${blocking
          .map(
            (violation) =>
              `${violation.id}: ${violation.help} (${violation.nodes.length} nodos)`,
          )
          .join('\n')}`,
      ).toEqual([]);
    }

    await tabs.getByRole('button', { name: 'Tablero' }).click();
    await expect(
      page.getByRole('heading', { name: 'Pendientes de seguridad vial' }),
    ).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBeTruthy();
    await expect(
      page.getByRole('navigation', { name: 'Secciones PESV' }),
    ).toBeVisible();
  });

  test('AT/EL muestra contadores, avisos graves pendientes y el formulario de reporte', { tag: '@operacion-demo' }, async ({
    page,
  }) => {
    await page.goto('/app/sst/eventos', { waitUntil: 'domcontentloaded' });
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Accidentes de trabajo y enfermedades laborales',
      }),
    ).toBeVisible({ timeout: 30_000 });

    const stats = page.locator('.atel-stats .compliance-kpi');
    await expect(stats.filter({ hasText: 'Eventos registrados' })).toContainText(
      '8',
    );
    await expect(stats.filter({ hasText: 'Graves o mortales' })).toContainText(
      '1',
    );
    await expect(
      stats.filter({ hasText: 'Avisos graves pendientes' }),
    ).toContainText('1');
    await expect(
      page.getByText('AT-2026-0225 · Sobreesfuerzo en movilización de paciente'),
    ).toBeVisible();
    await expect(page.getByText('Aviso MinTrabajo pendiente').first()).toBeVisible();

    await page.getByRole('button', { name: 'Reportar evento AT/EL' }).click();
    await expect(
      page.getByRole('heading', { level: 2, name: 'Reportar evento AT/EL' }),
    ).toBeVisible();
    await expect(page.getByText('Trabajador afectado *')).toBeVisible();
    await expect(
      page.getByText('Fecha de aviso a la Dirección Territorial del Ministerio de Trabajo'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Cancelar' }).click();
    await expect(
      page.getByRole('heading', { level: 2, name: 'Reportar evento AT/EL' }),
    ).toHaveCount(0);
  });

  test('convivencia muestra canal independiente, reuniones, actas y casos confidenciales', { tag: '@operacion-demo' }, async ({
    page,
  }) => {
    await page.goto('/app/comites?seccion=convivencia&year=2026', {
      waitUntil: 'domcontentloaded',
    });
    await expect(
      page.getByRole('heading', { level: 1, name: 'Comité de Convivencia Laboral' }),
    ).toBeVisible({ timeout: 30_000 });
    await expect(
      page.getByRole('heading', { name: 'Canal confidencial de acoso sexual' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Reuniones ordinarias y extraordinarias' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Actas de reunión' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', {
        name: 'Casos del Comité de Convivencia Laboral',
      }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Reportes de acoso sexual recibidos' }),
    ).toBeVisible();
    await expect(page.getByText(/no se incluyen nombres en notificaciones/i).first()).toBeVisible();

    // Canal de acoso sexual: validación y cierre sin radicar datos de prueba.
    await page
      .getByRole('button', { name: 'Radicar reporte confidencial' })
      .first()
      .click();
    await expect(
      page.getByRole('heading', {
        level: 2,
        name: 'Radicar reporte confidencial de acoso sexual',
      }),
    ).toBeVisible();
    await page
      .getByRole('button', { name: 'Radicar reporte confidencial' })
      .last()
      .click();
    await expect(
      page.getByText('Describe la situación en al menos 10 caracteres.'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Cancelar' }).click();

    // Formulario de reunión con tipo ordinaria/extraordinaria.
    await page.getByRole('button', { name: 'Registrar reunión' }).click();
    await expect(
      page.getByRole('heading', { level: 2, name: 'Registrar reunión del comité' }),
    ).toBeVisible();
    await expect(page.getByLabel('Tipo de reunión *')).toHaveValue('ordinary');
    await expect(page.getByLabel('Tipo de reunión *').locator('option')).toHaveText([
      'Ordinaria (mensual)',
      'Extraordinaria',
    ]);
    await page.getByRole('button', { name: 'Cancelar' }).click();

    // Formulario de caso confidencial.
    await page.getByRole('button', { name: 'Registrar caso confidencial' }).click();
    await expect(
      page.getByRole('heading', { level: 2, name: 'Registrar caso confidencial' }),
    ).toBeVisible();
    await expect(
      page.getByText(/No escribas nombres de trabajadores en la descripción/),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Cancelar' }).click();
  });
});
