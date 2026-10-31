import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createApiHarness,
  expectStatus,
  linkEmployeeAccount,
  type ApiHarness,
} from './api-harness.js';

const RUN = process.env.RUN_DB_INTEGRATION === '1';
const describeDb = RUN ? describe : describe.skip;

function dateOffset(days: number): string {
  const now = new Date();
  now.setUTCDate(now.getUTCDate() + days);
  return now.toISOString().slice(0, 10);
}

describeDb('integración HTTP: perfil sociodemográfico, tallas y estabilidad', () => {
  let h: ApiHarness;
  let adminToken: string;
  let employeeId: string;
  let employeeUserId: string;
  let selfToken: string;
  let fieldId: string;
  let stabilityId: string;
  const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;

  beforeAll(async () => {
    h = await createApiHarness();
    adminToken = await h.tokenFor();
    const employee = await expectStatus(
      h,
      'POST',
      '/v1/tenant/employees',
      201,
      {
        token: adminToken,
        body: {
          site_id: h.tenantA.siteId,
          first_name: 'Elena',
          last_name: `Perfil ${suffix}`,
          document_type: 'CC',
          document_number: `PER${suffix}`,
          hire_date: dateOffset(-60),
        },
      },
    );
    employeeId = employee.body.id;
    employeeUserId = await linkEmployeeAccount(
      h,
      employeeId,
      h.tenantA.siteId,
      `perfil-${suffix}`,
    );
    selfToken = await h.tokenFor({
      userId: employeeUserId,
      employeeId,
      permissions: ['employee_request.read', 'sst.read'],
    });
  });

  afterAll(async () => {
    await h.close();
  });

  it('trae los campos sociodemográficos por defecto de la empresa', async () => {
    const fields = await expectStatus(
      h,
      'GET',
      '/v1/tenant/employees/sociodemographic-fields',
      200,
      { token: adminToken },
    );
    expect(fields.body.items.length).toBeGreaterThanOrEqual(10);
    expect(
      fields.body.items.some(
        (field: { code: string }) => field.code === 'education_level',
      ),
    ).toBe(true);
  });

  it('permite configurar un campo propio de la empresa', async () => {
    const created = await expectStatus(
      h,
      'POST',
      '/v1/tenant/employees/sociodemographic-fields',
      201,
      {
        token: adminToken,
        body: {
          code: 'practica_deporte',
          label: '¿Practica algún deporte?',
          field_type: 'select',
          options: ['futbol', 'ciclismo', 'ninguno'],
          is_required: false,
          sort_order: 120,
        },
      },
    );
    fieldId = created.body.id;
    expect(fieldId).toBeTruthy();
  });

  it('actualiza el perfil completo desde administración', async () => {
    const updated = await expectStatus(
      h,
      'PUT',
      `/v1/tenant/employees/${employeeId}/sociodemographic`,
      200,
      {
        token: adminToken,
        body: {
          core: {
            birth_date: '1994-05-12',
            gender: 'F',
            phone: '+57 300 111 2233',
            home_address: 'Calle 10 # 20-30',
            city: 'Bogotá',
            department: 'Cundinamarca',
            emergency_contact_name: 'Contacto Elena',
            emergency_contact_phone: '+57 310 444 5566',
          },
          data: {
            marital_status: 'union_libre',
            education_level: 'universitario',
            stratum: 3,
            ethnicity: 'mestizo',
            disability: false,
            disability_type: null,
            dependents_count: 1,
            housing_type: 'arriendo',
            blood_type: 'O+',
            allergies: null,
            practica_deporte: 'ciclismo',
          },
          shirt_size: 'M',
          pants_size: '32',
          boot_size: '39',
        },
      },
    );
    expect(updated.body.completion_pct).toBe(100);
    expect(updated.body.data.practica_deporte).toBe('ciclismo');
    expect(updated.body.shirt_size).toBe('M');
  });

  it('el colaborador consulta y actualiza su propio perfil', async () => {
    const mine = await expectStatus(
      h,
      'GET',
      '/v1/tenant/employees/me/sociodemographic',
      200,
      { token: selfToken },
    );
    expect(mine.body.employee_id).toBe(employeeId);
    expect(mine.body.completion_pct).toBe(100);

    const updated = await expectStatus(
      h,
      'PUT',
      '/v1/tenant/employees/me/sociodemographic',
      200,
      {
        token: selfToken,
        body: {
          core: { phone: '+57 300 999 8877' },
          data: { practica_deporte: 'futbol' },
          shirt_size: 'L',
        },
      },
    );
    expect(updated.body.phone).toBe('+57 300 999 8877');
    expect(updated.body.data.practica_deporte).toBe('futbol');
    expect(updated.body.shirt_size).toBe('L');
  });

  it('rechaza valores que no corresponden al campo configurado', async () => {
    await expectStatus(
      h,
      'PUT',
      `/v1/tenant/employees/${employeeId}/sociodemographic`,
      400,
      {
        token: adminToken,
        body: { data: { practica_deporte: 'ajedrez' } },
      },
    );
  });

  it('genera indicadores y lista de tallas', async () => {
    const list = await expectStatus(
      h,
      'GET',
      '/v1/tenant/employees/sociodemographic',
      200,
      { token: adminToken },
    );
    expect(list.body.summary.total).toBeGreaterThan(0);
    expect(list.body.summary.complete).toBeGreaterThan(0);
    expect(
      list.body.items.some(
        (item: { employee_id: string }) => item.employee_id === employeeId,
      ),
    ).toBe(true);

    const sizes = await expectStatus(
      h,
      'GET',
      '/v1/tenant/employees/sizes',
      200,
      { token: adminToken },
    );
    const row = sizes.body.items.find(
      (item: { employee_id: string }) => item.employee_id === employeeId,
    );
    expect(row).toMatchObject({
      employee_name: expect.stringContaining('Elena'),
      gender: 'F',
      shirt_size: 'L',
      pants_size: '32',
      boot_size: '39',
      sizes_complete: true,
    });
  });

  it('aísla perfiles y tallas entre empresas', async () => {
    const tenantBToken = await h.tokenFor({
      tenantId: h.tenantB.tenantId,
      userId: h.tenantB.userId,
    });
    const listB = await expectStatus(
      h,
      'GET',
      '/v1/tenant/employees/sociodemographic',
      200,
      { token: tenantBToken },
    );
    expect(listB.body.items).toHaveLength(0);

    const sizesB = await expectStatus(
      h,
      'GET',
      '/v1/tenant/employees/sizes',
      200,
      { token: tenantBToken },
    );
    expect(sizesB.body.items).toHaveLength(0);

    await expectStatus(
      h,
      'PUT',
      `/v1/tenant/employees/${employeeId}/sociodemographic`,
      404,
      {
        token: tenantBToken,
        body: { shirt_size: 'XXL' },
      },
    );
  });

  it('el colaborador reporta y consulta su caso de estabilidad', async () => {
    await expectStatus(
      h,
      'POST',
      '/v1/tenant/stability-cases/mine',
      400,
      {
        token: selfToken,
        body: {
          case_type: 'discapacidad',
          description: 'Soporte con ruta de otra empresa',
          support_document_path: 'otra-empresa/archivo.pdf',
        },
      },
    );

    const created = await expectStatus(
      h,
      'POST',
      '/v1/tenant/stability-cases/mine',
      201,
      {
        token: selfToken,
        body: {
          case_type: 'discapacidad',
          description: 'Discapacidad visual con ajustes de puesto.',
          start_date: dateOffset(-10),
          disability_type: 'visual',
          disability_percentage: 20,
        },
      },
    );
    stabilityId = created.body.id;

    const mine = await expectStatus(
      h,
      'GET',
      '/v1/tenant/stability-cases/mine',
      200,
      { token: selfToken },
    );
    expect(
      mine.body.items.some((item: { id: string }) => item.id === stabilityId),
    ).toBe(true);
  });

  it('administración revisa el caso y activa la protección', async () => {
    const list = await expectStatus(
      h,
      'GET',
      '/v1/tenant/stability-cases',
      200,
      { token: adminToken },
    );
    expect(list.body.summary.total).toBeGreaterThan(0);
    expect(
      list.body.items.some((item: { id: string }) => item.id === stabilityId),
    ).toBe(true);

    await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/stability-cases/${stabilityId}`,
      200,
      {
        token: adminToken,
        body: {
          status: 'protected',
          protection_start_date: dateOffset(-10),
          review_notes: 'Caso validado con soporte médico.',
        },
      },
    );

    const refreshed = await expectStatus(
      h,
      'GET',
      '/v1/tenant/stability-cases',
      200,
      { token: adminToken },
    );
    const item = refreshed.body.items.find(
      (row: { id: string }) => row.id === stabilityId,
    );
    expect(item).toMatchObject({ status: 'protected' });
    expect(item.reviewed_by).toBeTruthy();
    expect(item.review_notes).toContain('validado');
  });

  it('el colaborador no puede modificar un caso ya protegido', async () => {
    await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/stability-cases/mine/${stabilityId}`,
      409,
      {
        token: selfToken,
        body: { description: 'Intento de cambio posterior' },
      },
    );
  });

  it('aísla los casos de estabilidad entre empresas', async () => {
    const tenantBToken = await h.tokenFor({
      tenantId: h.tenantB.tenantId,
      userId: h.tenantB.userId,
    });
    const listB = await expectStatus(
      h,
      'GET',
      '/v1/tenant/stability-cases',
      200,
      { token: tenantBToken },
    );
    expect(listB.body.items).toHaveLength(0);

    await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/stability-cases/${stabilityId}`,
      404,
      {
        token: tenantBToken,
        body: { status: 'closed' },
      },
    );
  });

  it('desactiva el campo propio sin borrar datos existentes', async () => {
    await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/employees/sociodemographic-fields/${fieldId}`,
      200,
      { token: adminToken, body: { is_active: false } },
    );
    const profile = await expectStatus(
      h,
      'GET',
      `/v1/tenant/employees/${employeeId}/profile`,
      200,
      { token: adminToken },
    );
    expect(profile.body.sociodemographic.data.practica_deporte).toBe('futbol');
    expect(
      profile.body.sociodemographic.fields.some(
        (field: { code: string }) => field.code === 'practica_deporte',
      ),
    ).toBe(false);
  });
});
