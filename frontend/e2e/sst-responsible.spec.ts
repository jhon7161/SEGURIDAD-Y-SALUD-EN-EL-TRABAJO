import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import type { SstResponsibility } from '../src/features/api/tenantApi';

const URL = '/app/sst?seccion=estandares&estandar=1.1.1&tab=registro&year=2026';
const oldId = '11111111-1111-4111-8111-111111111111';
const employeeId = '22222222-2222-4222-8222-222222222222';
const initial: SstResponsibility = {
  id: oldId,
  standard_code: null,
  audience: 'sst_responsible',
  employee_id: employeeId,
  user_id: null,
  position_id: null,
  full_name: 'Diana Prueba',
  employee_name: 'Diana Prueba',
  document_number: 'TEST-001',
  position_name: 'Profesional SST',
  responsibility: 'Responsable del SG-SST: Diana Prueba.',
  evidence_path: 'tenant/test/diana-act.pdf',
  signed_date: '2026-01-01',
  status: 'active',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  site_name: null,
  user_name: null,
  user_email: null,
  license_number: 'LIC-DIANA',
  license_expires_at: '2030-01-01',
  license_file_path: 'tenant/test/diana-license.pdf',
  course_date: '2025-06-01',
  course_expires_at: '2027-06-01',
  course_file_path: 'tenant/test/diana-course.pdf',
  end_date: null,
  change_reason: null,
  change_notes: null,
};
async function mockResponsible(
  page: Page,
  options: {
    readonly?: boolean;
    failRetirement?: boolean;
    stalePerson?: boolean;
    failQuery?: boolean;
  } = {},
) {
  const state = {
    items: [structuredClone(initial)],
    writes: [] as Record<string, unknown>[],
    retired: false,
  };
  if (options.stalePerson)
    state.items[0] = {
      ...initial,
      id: '33333333-3333-4333-8333-333333333333',
      employee_id: '44444444-4444-4444-8444-444444444444',
      full_name: 'Camila Prueba',
      employee_name: 'Camila Prueba',
      document_number: 'TEST-002',
      license_number: null,
      license_expires_at: null,
      license_file_path: null,
      course_date: null,
      course_expires_at: null,
      course_file_path: null,
      evidence_path: null,
    };
  await page.route('**/v1/tenant/sst/responsibilities**', async (route) => {
    const request = route.request();
    if (request.method() === 'GET') {
      await route.fulfill({
        status: options.failQuery ? 500 : 200,
        json: options.failQuery
          ? { error: { message: 'Consulta no disponible' } }
          : { items: state.items },
      });
      return;
    }
    const body = request.postDataJSON() as Record<string, unknown>;
    state.writes.push(body);
    if (request.method() === 'PATCH') {
      const current = state.items.find((item) =>
        request.url().endsWith(item.id),
      )!;
      if (body.retirement) {
        if (options.failRetirement) {
          await route.fulfill({
            status: 500,
            json: { error: { message: 'No se pudo registrar el retiro' } },
          });
          return;
        }
        const retirement = body.retirement as {
          end_date: string;
          reason: string;
          notes: string;
        };
        Object.assign(current, {
          status: 'inactive',
          end_date: retirement.end_date,
          change_reason: retirement.reason,
          change_notes: retirement.notes,
        });
        state.retired = true;
      } else Object.assign(current, body, body.designation);
      await route.fulfill({ json: { id: current.id } });
      return;
    }
    if (request.method() === 'POST') {
      const designation = body.designation as Record<string, unknown>;
      const next = {
        ...structuredClone(initial),
        ...body,
        ...designation,
        id: '55555555-5555-4555-8555-555555555555',
        employee_name: null,
        user_name: null,
        end_date: null,
        change_reason: null,
        change_notes: null,
      } as SstResponsibility;
      state.items.unshift(next);
      await route.fulfill({ status: 201, json: { id: next.id } });
      return;
    }
    await route.fulfill({
      status: 405,
      json: { error: { message: 'No borrar historial' } },
    });
  });
  let workspaceTemplate: {
    record: Record<string, unknown> | null;
    can_edit: boolean;
    assessment_finalized: boolean;
    effective_status: string;
  } | null = null;
  await page.route(
    '**/v1/tenant/sst/standards/1.1.1/workspace**',
    async (route) => {
      if (!workspaceTemplate) {
        const response = await route.fetch();
        workspaceTemplate = await response.json();
      }
      const workspace = structuredClone(workspaceTemplate!);
      const current = state.items.find((item) => item.status === 'active');
      const payload =
        current && current.id !== oldId && !options.stalePerson
          ? { ...current }
          : {
              assignment_id: oldId,
              employee_id: employeeId,
              full_name: 'Diana Prueba',
              responsible_name: 'Diana Prueba',
              designation_date: '2026-01-01',
              document_number: 'TEST-001',
              position_name: 'Profesional SST',
              act_file_path: initial.evidence_path,
              license_file_path: initial.license_file_path,
              course_file_path: initial.course_file_path,
              license_number: 'LIC-DIANA',
              course_date: '2025-06-01',
            };
      workspace.record = {
        ...(workspace.record ?? {}),
        id: oldId,
        payload: current ? payload : {},
        status: current ? 'in_progress' : 'draft',
        responsible_employee_id: current?.employee_id ?? null,
        summary: current
          ? `Responsable: ${current.full_name}`
          : 'Sin responsable vigente',
        updated_at: new Date().toISOString(),
      };
      workspace.effective_status = current
        ? current.evidence_path
          ? 'compliant'
          : 'partial'
        : 'non_compliant';
      workspace.can_edit = !options.readonly;
      workspace.assessment_finalized = Boolean(options.readonly);
      await route.fulfill({ json: workspace });
    },
  );
  return state;
}
async function retire(page: Page, reason = 'Renuncia') {
  await page
    .getByRole('button', { name: 'Retirar responsable', exact: true })
    .click();
  await page
    .getByLabel('Fecha de retiro *', { exact: true })
    .fill('2026-11-14');
  await page
    .getByRole('combobox', { name: 'Motivo del retiro *', exact: true })
    .selectOption(reason);
  if (reason === 'Otra causa')
    await page
      .getByLabel('Observaciones del retiro *', { exact: true })
      .fill('Fin de la prestación del servicio');
  await page
    .getByRole('button', { name: 'Confirmar retiro', exact: true })
    .click();
}

test('renuncia retira a Diana y conserva el período tras recargar y volver del mapa', async ({
  page,
}) => {
  const state = await mockResponsible(page);
  await page.goto(URL);
  await expect(page.locator('.standard-responsible-card')).toContainText(
    'Diana Prueba',
  );
  await retire(page);
  await expect(
    page.getByRole('heading', { name: 'Sin responsable vigente', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Designar nuevo responsable' }),
  ).toBeVisible();
  const history = page.getByRole('region', {
    name: 'Historial de responsables del SG-SST',
  });
  await expect(history).toContainText('Diana Prueba');
  await expect(history).toContainText('Renuncia');
  await expect(history).toContainText('14/11/2026');
  expect(state.writes).toHaveLength(1);
  expect(state.writes[0]).toEqual({
    retirement: {
      year: 2026,
      end_date: '2026-11-14',
      reason: 'Renuncia',
      notes: '',
    },
  });
  await page.reload();
  await expect(page.locator('.standard-responsible-card')).toHaveCount(0);
  await expect(history).toContainText('Diana Prueba');
  await page.goto('/app/sst?seccion=mapa');
  await page.getByLabel('Buscar estándar en el mapa PHVA').fill('1.1.1');
  await page.getByRole('link', { name: 'Abrir estándar' }).click();
  await expect(
    page.getByText('Sin responsable vigente', { exact: true }).first(),
  ).toBeVisible();
});

test('designa al nuevo responsable externo sin heredar la documentación de Diana', async ({
  page,
}) => {
  const state = await mockResponsible(page);
  await page.goto(URL);
  await retire(page, 'Cambio de responsable');
  await page
    .getByRole('button', { name: 'Designar nuevo responsable' })
    .click();
  await expect(
    page.getByLabel('Nombre completo *', { exact: true }),
  ).toHaveValue('');
  await expect(
    page.getByLabel(/Número de licencia SST/),
  ).toHaveValue('');
  await page
    .getByLabel('Nombre completo *', { exact: true })
    .fill('Camila Externa');
  await page.getByLabel('Documento', { exact: true }).fill('TEST-002');
  await page
    .getByLabel('Fecha del acto de designación *', { exact: true })
    .fill('2026-11-14');
  await page
    .getByRole('button', { name: 'Guardar designación', exact: true })
    .click();
  await expect(page.getByText(/Registra el número y la vigencia de la licencia SST/)).toBeVisible();
  expect(state.writes).toHaveLength(1); // Solo el retiro de Diana.
  await page.getByLabel(/Número de licencia SST/).fill('LIC-CAMILA');
  await page.getByLabel('Vigencia de la licencia *').fill('2030-11-14');
  await page.getByLabel('Fecha del curso de 50 horas *').fill('2026-11-01');
  await page.getByLabel('Vigencia del curso *').fill('2028-11-01');
  await page.getByRole('button', { name: 'Guardar designación' }).click();
  await expect(page.getByText(/Carga los tres PDF/)).toBeVisible();
  expect(state.writes).toHaveLength(1);

  const uploaded: string[] = [];
  const linked: string[] = [];
  await page.route('**/v1/tenant/storage/upload-url', route => {
    const { file_name } = route.request().postDataJSON();
    return route.fulfill({ json: {
      signed_url: new globalThis.URL('/__test__/' + file_name, page.url()).href,
      path: 'tenant/test/' + file_name,
    } });
  });
  await page.route('**/__test__/*.pdf', route => {
    expect(route.request().method()).toBe('PUT');
    uploaded.push(route.request().url().split('/').pop()!);
    return route.fulfill({ status: 200, body: '' });
  });
  await page.route('**/v1/tenant/sst/standard-evidence', route => {
    if (route.request().method() !== 'POST') return route.fallback();
    const body = route.request().postDataJSON();
    expect(body.standard_code).toBe('1.1.1');
    linked.push(body.file_path);
    return route.fulfill({ status: 201, json: { id: crypto.randomUUID() } });
  });
  const files = ['camila-act.pdf', 'camila-license.pdf', 'camila-course.pdf'];
  const fields = page.locator('.standard-responsible-editor input[type=file]');
  await expect(fields).toHaveCount(3);
  for (const [i, name] of files.entries()) {
    await fields.nth(i).setInputFiles({
      name, mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%%EOF'),
    });
  }
  await page.getByRole('button', { name: 'Guardar designación' }).click();
  await expect(page.locator('.standard-responsible-card')).toContainText(
    'Camila Externa',
  );
  await expect(page.locator('.standard-responsible-history')).toContainText(
    'Diana Prueba',
  );
  const created = state.writes[1];
  expect(created.employee_id).toBeNull();
  expect(uploaded).toEqual(files);
  expect(linked).toEqual(files.map(name => 'tenant/test/' + name));
  expect(created.evidence_path).toBe('tenant/test/camila-act.pdf');
  expect(created.designation).toMatchObject({
    full_name: 'Camila Externa',
    license_file_path: 'tenant/test/camila-license.pdf',
    course_file_path: 'tenant/test/camila-course.pdf',
    license_number: 'LIC-CAMILA',
  });
  await page.reload();
  await expect(page.locator('.standard-responsible-card')).toContainText(
    'Camila Externa',
  );
  await page.goto('/app/sst?seccion=mapa');
  await page.getByLabel('Buscar estándar en el mapa PHVA').fill('1.1.1');
  await page.getByRole('link', { name: 'Abrir estándar' }).click();
  await expect(
    page.getByText('Camila Externa', { exact: true }).first(),
  ).toBeVisible();
});

test('otra causa requiere observaciones y permite cancelar sin escrituras', async ({
  page,
}) => {
  const state = await mockResponsible(page);
  await page.goto(URL);
  await page
    .getByRole('button', { name: 'Retirar responsable', exact: true })
    .click();
  await page
    .getByRole('combobox', { name: 'Motivo del retiro *', exact: true })
    .selectOption('Otra causa');
  await page
    .getByRole('button', { name: 'Confirmar retiro', exact: true })
    .click();
  expect(state.writes).toHaveLength(0);
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(page.locator('.standard-responsible-card')).toContainText(
    'Diana Prueba',
  );
  await retire(page, 'Otra causa');
  await expect(page.locator('.standard-responsible-history')).toContainText(
    'Fin de la prestación del servicio',
  );
});

test('un error al retirar mantiene la persona vigente y no inventa historial', async ({
  page,
}) => {
  await mockResponsible(page, { failRetirement: true });
  await page.goto(URL);
  await retire(page);
  await expect(page.locator('.alert--error')).toContainText(
    'No se pudo registrar el retiro',
  );
  await expect(page.locator('.standard-responsible-card')).toContainText(
    'Diana Prueba',
  );
  await expect(page.locator('.standard-responsible-history')).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Designar nuevo responsable' }),
  ).toHaveCount(0);
});

test('la identidad vigente prevalece sobre el payload anterior y no toma documentos ajenos', async ({
  page,
}) => {
  await mockResponsible(page, { stalePerson: true });
  await page.goto(URL);
  await expect(page.locator('.standard-responsible-card')).toContainText(
    'Camila Prueba',
  );
  await expect(page.locator('.standard-responsible-card')).not.toContainText(
    'Diana Prueba',
  );
  await page.getByRole('button', { name: 'Editar documentación' }).click();
  await expect(
    page.getByLabel('Nombre completo *', { exact: true }),
  ).toHaveValue('Camila Prueba');
  await expect(
    page.getByLabel('Nombre completo *', { exact: true }),
  ).toHaveAttribute('readonly', '');
  await expect(
    page.getByLabel(/Número de licencia SST/),
  ).toHaveValue('');
  await expect(
    page.getByText('PDF registrado; carga otro solo para reemplazarlo.'),
  ).toHaveCount(0);
});

test('tres intentos sin cambios no guardan ni permiten designar sobre el responsable vigente', async ({
  page,
}) => {
  const state = await mockResponsible(page);
  await page.goto(URL);
  await expect(
    page.getByRole('button', { name: 'Designar nuevo responsable' }),
  ).toHaveCount(0);
  for (let attempt = 0; attempt < 3; attempt++) {
    await page.getByRole('button', { name: 'Editar documentación' }).click();
    const save = page.getByRole('button', { name: 'Guardar documentación' });
    await expect(save).toBeDisabled();
    await expect(
      page.getByText(
        'Sin cambios en la documentación. Modifica un dato o adjunta un PDF para guardar.',
      ),
    ).toBeVisible();
    const license = page.getByLabel(/Número de licencia SST/);
    await license.fill('LIC-DIANA   ');
    await expect(save).toBeDisabled();
    await license.fill('LIC-NUEVA');
    await expect(save).toBeEnabled();
    await license.fill('LIC-DIANA');
    await expect(save).toBeDisabled();
    await page.locator('.standard-responsible-editor').evaluate((form) => {
      form.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      );
    });
    expect(state.writes).toHaveLength(0);
    await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  }
  await page.reload();
  await expect(page.locator('.standard-responsible-card')).toContainText(
    'Diana Prueba',
  );
  await expect(
    page.getByRole('button', { name: 'Designar nuevo responsable' }),
  ).toHaveCount(0);
  expect(state.items).toHaveLength(1);
  expect(state.writes).toHaveLength(0);
});

test('editar documentación no crea un período nuevo ni cambia la persona', async ({
  page,
}) => {
  const state = await mockResponsible(page);
  await page.goto(URL);
  await page.getByRole('button', { name: 'Editar documentación' }).click();
  await page.locator('.standard-responsible-workspace').screenshot({
    path: test.info().outputPath('responsable-sgst-escritorio.png'),
  });
  await page
    .getByLabel(/Número de licencia SST/)
    .fill('LIC-ACTUALIZADA');
  await page.getByRole('button', { name: 'Guardar documentación' }).click();
  await expect(
    page.getByText('Documentación actualizada sin cambiar al responsable.'),
  ).toBeVisible();
  expect(state.items).toHaveLength(1);
  expect(state.items[0].employee_id).toBe(employeeId);
  expect(state.writes[0]).not.toHaveProperty('employee_id');
  expect(state.writes[0].designation).toMatchObject({
    full_name: 'Diana Prueba',
    license_number: 'LIC-ACTUALIZADA',
  });
});

test('solo lectura no permite retiros y una consulta fallida no muestra una vacante falsa', async ({
  page,
}) => {
  const state = await mockResponsible(page, { readonly: true });
  await page.goto(URL);
  await expect(page.locator('.standard-responsible-card')).toContainText(
    'Diana Prueba',
  );
  await expect(
    page.getByRole('button', { name: 'Retirar responsable', exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Editar documentación' }),
  ).toHaveCount(0);
  expect(state.writes).toHaveLength(0);
});

test('el retiro y el historial se adaptan a móvil sin desbordamiento ni problemas graves de accesibilidad', async ({
  page,
}) => {
  await mockResponsible(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(URL);
  await retire(page, 'Terminación del contrato');
  await expect(page.locator('.standard-responsible-history')).toContainText(
    'Terminación del contrato',
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBe(true);
  const history = page.locator('.standard-responsible-history');
  await expect(history.locator('[data-label="Hasta"]')).toContainText(
    '14/11/2026',
  );
  expect(
    await history.evaluate(
      (element) => element.scrollWidth <= element.clientWidth + 1,
    ),
  ).toBe(true);
  const axe = await new AxeBuilder({ page })
    .include('.standard-responsible-workspace')
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze();
  expect(
    axe.violations.filter(
      (item) => item.impact === 'serious' || item.impact === 'critical',
    ),
  ).toEqual([]);
  await page.screenshot({
    path: test.info().outputPath('responsable-sgst-movil.png'),
    fullPage: true,
  });
});

test('un error de consulta no habilita designar sobre un responsable desconocido', async ({
  page,
}) => {
  await mockResponsible(page, { failQuery: true });
  await page.goto(URL);
  await expect(
    page.getByText('No se pudo consultar al responsable'),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Sin responsable vigente', exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Designar nuevo responsable' }),
  ).toHaveCount(0);
});
