import { colombiaToday } from '../../src/lib/dates.js';
import { setTenantContext, withTransaction } from '../../src/lib/db.js';
import { listTenantAdmins, listTenantAuditors } from '../../src/modules/platform/tenants/service.js';
import { PLATFORM_ADMIN_ID } from './helpers.js';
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
  const now = new Date(colombiaToday() + 'T00:00:00Z');
  now.setUTCDate(now.getUTCDate() + days);
  return now.toISOString().slice(0, 10);
}

describeDb('integración HTTP: núcleo de empresa, TH y cumplimiento', () => {
  let h: ApiHarness;
  let adminToken: string;
  let secondSiteId: string;
  let areaId: string;
  let positionId: string;
  let jobProfileId: string;
  let requirementId: string;
  let employeeId: string;
  let employeeUserId: string;
  let employeeToken: string;
  let profileId: string;
  let requestId: string;
  const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;

  beforeAll(async () => {
    h = await createApiHarness();
    adminToken = await h.tokenFor();
  });

  afterAll(async () => {
    await h.close();
  });

  it('recalcula el contexto de autenticación desde la base', async () => {
    const response = await expectStatus(h, 'GET', '/v1/auth/context', 200, {
      token: adminToken,
    });
    expect(response.body.tenant_id).toBe(h.tenantA.tenantId);
    expect(response.body.tenant_slug).toBe(h.tenantA.slug);
    expect(response.body.permissions).toContain('sst.manage');
    expect(response.body.permissions).toContain('employee.read');
    expect(response.body.roles).toContain('company_admin');
    expect(response.body.employee_id).toBeNull();
  });

  it('plataforma lista solo las cuentas del rol y empresa elegidos', async () => {
    const actor = { userId: PLATFORM_ADMIN_ID, requestId: 'itest-platform-list' };
    for (const tenant of [h.tenantA, h.tenantB]) {
      const admins = await listTenantAdmins(h.pool, tenant.tenantId, actor);
      expect(admins.items).toEqual([
        expect.objectContaining({ user_id: tenant.userId, email: tenant.email, status: 'active' }),
      ]);
      const auditors = await listTenantAuditors(h.pool, tenant.tenantId, actor);
      expect(auditors.items).toEqual([]);
    }
  });

  it('bloquea la consulta de plataforma sin contexto y desde una empresa', async () => {
    await expectStatus(h, 'GET', `/v1/platform/tenants/${h.tenantA.tenantId}/admins`, 403, {
      token: adminToken,
    });
    const sql = "SELECT * FROM app.platform_tenant_accounts($1, 'company_admin')";
    await expect(h.pool.query(sql, [h.tenantA.tenantId])).rejects.toMatchObject({ code: '42501' });
    await expect(withTransaction(h.pool, async (client) => {
      await setTenantContext(client, h.tenantA.tenantId, h.tenantA.userId, 'itest-tenant');
      return client.query(sql, [h.tenantB.tenantId]);
    })).rejects.toMatchObject({ code: '42501' });
  });

  it('responde salud y páginas públicas de la empresa', async () => {
    const health = await expectStatus(h, 'GET', '/health', 200);
    expect(health.body.status).toBe('ok');

    const publicPage = await expectStatus(
      h,
      'GET',
      `/v1/public/tenants/${h.tenantA.slug}`,
      200,
    );
    expect(publicPage.body.slug).toBe(h.tenantA.slug);

    const loginPage = await expectStatus(
      h,
      'GET',
      `/v1/public/tenants/${h.tenantA.slug}/login`,
      200,
    );
    expect(loginPage.body.slug).toBe(h.tenantA.slug);
    expect(loginPage.body.login_path).toBe(`/empresa/${h.tenantA.slug}/login`);

    const plans = await expectStatus(h, 'GET', '/v1/public/plans', 200);
    expect(Array.isArray(plans.body.plans)).toBe(true);
  });

  it('lista usuarios y valida los esquemas de almacenamiento', async () => {
    const users = await expectStatus(h, 'GET', '/v1/tenant/users', 200, {
      token: adminToken,
    });
    expect(
      users.body.items.some(
        (user: { email: string }) => user.email === h.tenantA.email,
      ),
    ).toBe(true);

    const invalidUpload = await h.call(
      'POST',
      '/v1/tenant/storage/upload-url',
      {
        token: adminToken,
        body: { purpose: 'invalido' },
      },
    );
    expect(invalidUpload.statusCode).toBe(400);

    const invalidDownload = await h.call(
      'POST',
      '/v1/tenant/storage/download-url',
      {
        token: adminToken,
        body: { bucket: 'invalido', path: 'x.pdf' },
      },
    );
    expect(invalidDownload.statusCode).toBe(400);
  });

  it('consulta y actualiza la configuración de la empresa', async () => {
    const settings = await expectStatus(
      h,
      'GET',
      '/v1/tenant/settings',
      200,
      { token: adminToken },
    );
    expect(settings.body.company.id).toBe(h.tenantA.tenantId);

    const updated = await expectStatus(
      h,
      'PATCH',
      '/v1/tenant/settings',
      200,
      {
        token: adminToken,
        body: {
          display_name: 'ITest API Empresa',
          login_message: 'Portal de pruebas de integración',
          branding: { primary_color: '#123456' },
        },
      },
    );
    expect(updated.body.company.display_name).toBe('ITest API Empresa');
    expect(updated.body.settings.login_message).toBe(
      'Portal de pruebas de integración',
    );
  });

  it('crea y actualiza sedes', async () => {
    const created = await expectStatus(h, 'POST', '/v1/tenant/sites', 201, {
      token: adminToken,
      body: {
        code: `SUC${suffix.slice(-5)}`,
        name: 'Sucursal API',
        city: 'Bogotá',
        department: 'Cundinamarca',
        risk_level: 'II',
      },
    });
    secondSiteId = created.body.id;
    expect(secondSiteId).toBeTruthy();

    const list = await expectStatus(h, 'GET', '/v1/tenant/sites', 200, {
      token: adminToken,
    });
    expect(
      list.body.items.some((site: { id: string }) => site.id === secondSiteId),
    ).toBe(true);

    const updated = await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/sites/${secondSiteId}`,
      200,
      {
        token: adminToken,
        body: { name: 'Sucursal API actualizada', status: 'active' },
      },
    );
    expect(updated.body.name).toBe('Sucursal API actualizada');
  });

  it('gestiona roles y permisos', async () => {
    const permissions = await expectStatus(
      h,
      'GET',
      '/v1/tenant/roles/permissions',
      200,
      { token: adminToken },
    );
    expect(Array.isArray(permissions.body)).toBe(true);
    expect(
      permissions.body.some(
        (permission: { code: string }) => permission.code === 'sst.read',
      ),
    ).toBe(true);

    const created = await expectStatus(h, 'POST', '/v1/tenant/roles', 201, {
      token: adminToken,
      body: {
        code: `sst_reader_${suffix.slice(-6)}`,
        name: 'Lector SST API',
        description: 'Rol de prueba',
        scope: 'tenant',
        permission_codes: ['sst.read'],
      },
    });
    expect(created.body.id).toBeTruthy();

    const updated = await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/roles/${created.body.id}`,
      200,
      {
        token: adminToken,
        body: { name: 'Lector SST actualizado' },
      },
    );
    expect(updated.body.name).toBe('Lector SST actualizado');

    await expectStatus(
      h,
      'DELETE',
      `/v1/tenant/roles/${created.body.id}`,
      204,
      { token: adminToken },
    );
  });

  it('gestiona perfiles de cargo con requisitos', async () => {
    const created = await expectStatus(h, 'POST', '/v1/tenant/job-profiles', 201, {
      token: adminToken,
      body: {
        name: `Operario API ${suffix}`,
        description: 'Perfil de integración',
        requirements: [
          {
            name: 'Curso de trabajo seguro',
            kind: 'curso',
            is_required: true,
            validity_months: 24,
          },
        ],
      },
    });
    jobProfileId = created.body.id;
    expect(created.body.requirements).toHaveLength(1);
    requirementId = created.body.requirements[0].id;

    const list = await expectStatus(h, 'GET', '/v1/tenant/job-profiles', 200, {
      token: adminToken,
    });
    expect(Array.isArray(list.body)).toBe(true);
    expect(
      list.body.some((profile: { id: string }) => profile.id === jobProfileId),
    ).toBe(true);

    const detail = await expectStatus(
      h,
      'GET',
      `/v1/tenant/job-profiles/${jobProfileId}`,
      200,
      { token: adminToken },
    );
    expect(detail.body.requirements[0].name).toBe('Curso de trabajo seguro');

    const updated = await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/job-profiles/${jobProfileId}`,
      200,
      {
        token: adminToken,
        body: { description: 'Perfil actualizado por integración' },
      },
    );
    expect(updated.body.description).toBe('Perfil actualizado por integración');
  });

  it('gestiona áreas, cargos y necesidades de planta', async () => {
    const area = await expectStatus(h, 'POST', '/v1/tenant/th/areas', 201, {
      token: adminToken,
      body: {
        site_id: secondSiteId,
        code: 'PROD',
        name: `Producción API ${suffix}`,
        description: 'Área de integración',
      },
    });
    areaId = area.body.id;

    const position = await expectStatus(
      h,
      'POST',
      '/v1/tenant/th/positions',
      201,
      {
        token: adminToken,
        body: {
          code: 'OP',
          name: `Operario API ${suffix}`,
          risk_level: 'III',
          job_profile_id: jobProfileId,
        },
      },
    );
    positionId = position.body.id;

    const need = await expectStatus(
      h,
      'POST',
      '/v1/tenant/th/plant-needs',
      201,
      {
        token: adminToken,
        body: {
          area_id: areaId,
          position_id: positionId,
          required_count: 3,
          notes: 'Necesidad de prueba',
        },
      },
    );
    expect(need.body.id).toBeTruthy();

    const areas = await expectStatus(h, 'GET', '/v1/tenant/th/areas', 200, {
      token: adminToken,
    });
    expect(
      areas.body.items.some((item: { id: string }) => item.id === areaId),
    ).toBe(true);

    const positions = await expectStatus(
      h,
      'GET',
      '/v1/tenant/th/positions',
      200,
      { token: adminToken },
    );
    expect(
      positions.body.items.some(
        (item: { id: string }) => item.id === positionId,
      ),
    ).toBe(true);

    const needs = await expectStatus(
      h,
      'GET',
      '/v1/tenant/th/plant-needs',
      200,
      { token: adminToken },
    );
    expect(
      needs.body.items.some(
        (item: { area_id: string; position_id: string }) =>
          item.area_id === areaId && item.position_id === positionId,
      ),
    ).toBe(true);

    await expectStatus(h, 'PATCH', `/v1/tenant/th/areas/${areaId}`, 200, {
      token: adminToken,
      body: { description: 'Área actualizada' },
    });
    await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/th/positions/${positionId}`,
      200,
      {
        token: adminToken,
        body: { description: 'Cargo actualizado' },
      },
    );
  });

  it('crea, consulta y actualiza un colaborador', async () => {
    const created = await expectStatus(h, 'POST', '/v1/tenant/employees', 201, {
      token: adminToken,
      body: {
        site_id: secondSiteId,
        first_name: 'Ana',
        last_name: `Integración ${suffix}`,
        document_type: 'CC',
        document_number: `IT${suffix}`,
        email: `ana.${suffix}@example.com`,
        phone: '3000000000',
        hire_date: dateOffset(-30),
        area_id: areaId,
        position_id: positionId,
        job_profile_id: jobProfileId,
      },
    });
    employeeId = created.body.id;
    expect(created.body.employment_status).toBe('active');

    const list = await expectStatus(
      h,
      'GET',
      `/v1/tenant/employees?search=IT${suffix}`,
      200,
      { token: adminToken },
    );
    expect(
      list.body.items.some((item: { id: string }) => item.id === employeeId),
    ).toBe(true);

    profileId = (
      await expectStatus(
        h,
        'GET',
        `/v1/tenant/employees/${employeeId}/profile`,
        200,
        { token: adminToken },
      )
    ).body.employee.id;
    expect(profileId).toBe(employeeId);

    const updated = await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/employees/${employeeId}`,
      200,
      {
        token: adminToken,
        body: { phone: '3111111111' },
      },
    );
    expect(updated.body.phone).toBe('3111111111');
    expect(updated.body.pending_requirements).toBe(1);
  });

  it('vincula cuenta, registra documento propio y consulta su perfil', async () => {
    employeeUserId = await linkEmployeeAccount(
      h,
      employeeId,
      secondSiteId,
      `emp-${suffix}`,
    );
    employeeToken = await h.tokenFor({
      userId: employeeUserId,
      employeeId,
      tenantWide: false,
    });

    const mine = await expectStatus(
      h,
      'GET',
      '/v1/tenant/employees/me/profile',
      200,
      { token: employeeToken },
    );
    expect(mine.body.employee.id).toBe(profileId);
    expect(mine.body.requirements).toHaveLength(1);

    const document = await expectStatus(
      h,
      'POST',
      '/v1/tenant/employees/me/documents',
      201,
      {
        token: employeeToken,
        body: {
          requirement_id: requirementId,
          file_name: 'curso.pdf',
          storage_path: `${h.tenantA.tenantId}/${secondSiteId}/${employeeId}/requirements/curso.pdf`,
          mime_type: 'application/pdf',
          size_bytes: 1024,
          issued_at: dateOffset(-30),
        },
      },
    );
    expect(document.body.requirement_id).toBe(requirementId);

    const refreshed = await expectStatus(
      h,
      'GET',
      '/v1/tenant/employees/me/profile',
      200,
      { token: employeeToken },
    );
    expect(refreshed.body.requirements[0].document_id).toBeTruthy();
    expect(refreshed.body.requirements[0].expires_at).toBeTruthy();
    expect(refreshed.body.requirements[0].expiry_status).toBe('valid');
    expect(refreshed.body.shift_readiness.ready).toBe(false);
  });

  it('mantiene un canal interno por empresa y respeta su desactivación al reportar', async () => {
    const route = '/v1/tenant/sst/communication';
    const list = await expectStatus(h, 'GET', `${route}/channels`, 200, { token: employeeToken });
    const defaults = list.body.items.filter((c: { is_default: boolean }) => c.is_default);
    expect(defaults).toHaveLength(1);
    expect(defaults[0]).toMatchObject({ kind: 'internal', is_active: true });
    const id = defaults[0].id;
    const other = await h.superuser.query<{ id: string }>(
      `SELECT id FROM sst.communication_channels
        WHERE tenant_id = $1 AND is_default AND deleted_at IS NULL`,
      [h.tenantB.tenantId],
    );
    expect(other.rows).toHaveLength(1);
    const foreignId = other.rows[0]!.id;
    expect(list.body.items).not.toContainEqual(expect.objectContaining({ id: foreignId }));

    const report = { subject: 'Inspección', description: 'Señalización de prueba' };
    const send = (expected: number, channel_id?: string) =>
      expectStatus(h, 'POST', `${route}/reports`, expected, {
        token: employeeToken, body: { ...report, channel_id },
      });
    const patch = (body: { kind?: string; is_active?: boolean }, expected: number) =>
      expectStatus(h, 'PATCH', `${route}/channels/${id}`, expected, { token: adminToken, body });

    await send(400, foreignId);
    await patch({ kind: 'email' }, 400);
    const external = await expectStatus(h, 'POST', `${route}/channels`, 201, {
      token: adminToken,
      body: { kind: 'email', label: 'Correo de prueba', value: 'sst@example.invalid' },
    });
    await send(400, external.body.id);
    await patch({ is_active: false }, 200);
    try {
      await send(400);
      await send(400, id);
    } finally {
      await patch({ is_active: true }, 200);
    }
    const created = await send(201);
    expect(created.body).toMatchObject({ channel_id: id, employee_id: employeeId, status: 'open' });
    const mine = await expectStatus(h, 'GET', `${route}/my-reports`, 200, { token: employeeToken });
    expect(mine.body.items).toContainEqual(expect.objectContaining({ id: created.body.id }));
  });

  it('completa el ciclo de egreso y reingreso con contrato', async () => {
    const terminated = await expectStatus(
      h,
      'POST',
      `/v1/tenant/employees/${employeeId}/terminate`,
      200,
      {
        token: adminToken,
        body: {
          termination_date: dateOffset(-1),
          termination_reason: 'Prueba de integración',
        },
      },
    );
    expect(terminated.body.employment_status).toBe('terminated');

    const rehired = await expectStatus(
      h,
      'POST',
      `/v1/tenant/employees/${employeeId}/rehire`,
      201,
      {
        token: adminToken,
        body: {
          site_id: secondSiteId,
          area_id: areaId,
          position_id: positionId,
          job_profile_id: jobProfileId,
          contract_type: 'indefinido',
          start_date: dateOffset(0),
          salary: 1_750_905,
          contract_file_path: `${h.tenantA.tenantId}/${secondSiteId}/${employeeId}/contracts/contrato.pdf`,
          contract_file_name: 'contrato.pdf',
        },
      },
    );
    expect(rehired.body.employment_status ?? 'active').toBeTruthy();

    const profile = await expectStatus(
      h,
      'GET',
      `/v1/tenant/employees/${employeeId}/profile`,
      200,
      { token: adminToken },
    );
    expect(profile.body.contracts.length).toBeGreaterThan(0);
    expect(
      profile.body.lifecycle.some(
        (event: { event_type: string }) => event.event_type === 'rehire',
      ),
    ).toBe(true);
    expect(profile.body.shift_readiness.ready).toBe(false);

    const blockedShift = await h.call('POST', '/v1/tenant/nm/shifts', {
      token: adminToken,
      body: {
        employee_id: employeeId,
        site_id: secondSiteId,
        shift_date: dateOffset(1),
        start_time: '08:00',
        end_time: '17:00',
      },
    });
    expect(blockedShift.statusCode).toBe(409);
  });

  it('consulta y gestiona afiliaciones de seguridad social', async () => {
    const affiliations = await expectStatus(
      h,
      'GET',
      `/v1/tenant/affiliations?employee_id=${employeeId}`,
      200,
      { token: adminToken },
    );
    expect(affiliations.body.items.length).toBeGreaterThanOrEqual(4);

    for (const entityType of ['eps', 'arl', 'pension']) {
      const affiliation = affiliations.body.items.find(
        (item: { entity_type: string; status: string }) =>
          item.entity_type === entityType && item.status === 'active',
      );
      expect(affiliation).toBeTruthy();
      const updated = await expectStatus(
        h,
        'PATCH',
        `/v1/tenant/affiliations/${affiliation.id}`,
        200,
        {
          token: adminToken,
          body: {
            entity_name: `Entidad ${entityType.toUpperCase()} de prueba`,
            affiliation_number: `AFF-${entityType.toUpperCase()}`,
          },
        },
      );
      expect(updated.body.id).toBe(affiliation.id);
    }

    const epsAffiliation = affiliations.body.items.find(
      (item: { entity_type: string }) => item.entity_type === 'eps',
    );
    const certificatePath = `${h.tenantA.tenantId}/${secondSiteId}/${employeeId}/affiliations/afiliacion-eps.pdf`;
    await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/affiliations/${epsAffiliation.id}`,
      200,
      {
        token: adminToken,
        body: { document_path: certificatePath },
      },
    );
    const affiliationsWithCertificate = await expectStatus(
      h,
      'GET',
      `/v1/tenant/affiliations?employee_id=${employeeId}`,
      200,
      { token: adminToken },
    );
    expect(
      affiliationsWithCertificate.body.items.find(
        (item: { entity_type: string }) => item.entity_type === 'eps',
      ).document_path,
    ).toBe(certificatePath);

    const compensationFund = affiliations.body.items.find(
      (item: { entity_type: string }) =>
        item.entity_type === 'compensation_fund',
    );
    expect(compensationFund).toBeTruthy();
    const terminated = await expectStatus(
      h,
      'POST',
      `/v1/tenant/affiliations/${compensationFund.id}/terminate`,
      200,
      {
        token: adminToken,
        body: { notes: 'Terminación de prueba' },
      },
    );
    expect(terminated.body.status).toBe('terminated');

    const profile = await expectStatus(
      h,
      'GET',
      `/v1/tenant/employees/${employeeId}/profile`,
      200,
      { token: adminToken },
    );
    expect(profile.body.shift_readiness.ready).toBe(true);

    const mine = await expectStatus(
      h,
      'GET',
      '/v1/tenant/affiliations/me',
      200,
      { token: employeeToken },
    );
    expect(mine.body.items.length).toBeGreaterThanOrEqual(4);
    expect(
      mine.body.items.every((item: { entity_type: string }) =>
        ['eps', 'arl', 'pension', 'compensation_fund'].includes(
          item.entity_type,
        ),
      ),
    ).toBe(true);
  });

  it('gestiona documentos de cumplimiento y turnos', async () => {
    const created = await expectStatus(h, 'POST', '/v1/tenant/compliance', 201, {
      token: adminToken,
      body: {
        employee_id: employeeId,
        document_type: 'course',
        responsible_area: 'sst',
        is_required: true,
        title: 'Curso de integración',
        file_path: `${h.tenantA.tenantId}/${secondSiteId}/${employeeId}/compliance/curso.pdf`,
        issued_at: dateOffset(-10),
        expires_at: dateOffset(30),
        notes: 'Documento de prueba',
      },
    });
    expect(created.body.id).toBeTruthy();

    const list = await expectStatus(
      h,
      'GET',
      `/v1/tenant/compliance?employee_id=${employeeId}`,
      200,
      { token: adminToken },
    );
    expect(
      list.body.items.some(
        (item: { id: string }) => item.id === created.body.id,
      ),
    ).toBe(true);

    const ownList = await expectStatus(
      h,
      'GET',
      '/v1/tenant/compliance',
      200,
      { token: employeeToken },
    );
    expect(ownList.body.items.length).toBeGreaterThan(0);
    expect(
      ownList.body.items.every(
        (item: { employee_id: string }) => item.employee_id === employeeId,
      ),
    ).toBe(true);

    const selfDocument = await expectStatus(
      h,
      'POST',
      '/v1/tenant/compliance',
      201,
      {
        token: adminToken,
        body: {
          employee_id: employeeId,
          document_type: 'certificate',
          responsible_area: 'th',
          is_required: false,
          title: 'Documento para autoservicio',
        },
      },
    );
    const selfPath = `${h.tenantA.tenantId}/${secondSiteId}/${employeeId}/compliance/autoservicio.pdf`;
    await expectStatus(
      h,
      'POST',
      `/v1/tenant/compliance/${selfDocument.body.id}/self-upload`,
      200,
      {
        token: employeeToken,
        body: { file_path: selfPath, issued_at: dateOffset(0) },
      },
    );
    const ownListAfterUpload = await expectStatus(
      h,
      'GET',
      '/v1/tenant/compliance',
      200,
      { token: employeeToken },
    );
    expect(
      ownListAfterUpload.body.items.find(
        (item: { id: string }) => item.id === selfDocument.body.id,
      ).file_path,
    ).toBe(selfPath);

    const updated = await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/compliance/${created.body.id}`,
      200,
      {
        token: adminToken,
        body: { title: 'Curso de integración actualizado' },
      },
    );
    expect(updated.body.id).toBe(created.body.id);

    const unlocked = await expectStatus(
      h,
      'POST',
      `/v1/tenant/compliance/${created.body.id}/unlock`,
      200,
      {
        token: adminToken,
        body: {
          expires_at: dateOffset(60),
          notes: 'Ampliación de vigencia',
        },
      },
    );
    expect(unlocked.body.id).toBe(created.body.id);

    const templates = await expectStatus(
      h,
      'GET',
      '/v1/tenant/nm/shift-templates',
      200,
      { token: adminToken },
    );
    expect(
      templates.body.items.some(
        (item: { code: string; hours: number }) =>
          item.code === 'OFICINA-8H' && item.hours === 8,
      ),
    ).toBe(true);
    const template8 = templates.body.items.find(
      (item: { code: string }) => item.code === 'OFICINA-8H',
    );

    const settings = await expectStatus(
      h,
      'GET',
      '/v1/tenant/nm/shift-settings',
      200,
      { token: adminToken },
    );
    expect(settings.body.settings.smmlv).toBeGreaterThan(0);
    expect(settings.body.settings.monthly_hours).toBe(210);
    expect(settings.body.settings.eps_incapacity_pct).toBeGreaterThan(0);
    expect(settings.body.settings.incapacity_rules.length).toBe(5);

    const groups = await expectStatus(
      h,
      'GET',
      '/v1/tenant/nm/shift-groups',
      200,
      { token: adminToken },
    );
    expect(groups.body.items).toHaveLength(4);
    const autoGroups = await expectStatus(
      h,
      'POST',
      '/v1/tenant/nm/shift-groups/auto-assign',
      200,
      { token: adminToken, body: { area_id: areaId } },
    );
    expect(autoGroups.body.assigned).toBeGreaterThan(0);

    const month = dateOffset(60).slice(0, 7);
    const filled = await expectStatus(
      h,
      'POST',
      '/v1/tenant/nm/shifts/fill',
      200,
      {
        token: adminToken,
        body: { employee_id: employeeId, month },
      },
    );
    expect(filled.body.created).toBeGreaterThanOrEqual(0);
    const grid = await expectStatus(
      h,
      'GET',
      `/v1/tenant/nm/shifts/grid?month=${month}&area_id=${areaId}`,
      200,
      { token: adminToken },
    );
    expect(grid.body.groups).toHaveLength(4);
    expect(grid.body.rows.length).toBeGreaterThan(0);
    expect(grid.body.rows[0].cells.length).toBeGreaterThanOrEqual(28);
    const employeeRow = grid.body.rows.find(
      (row: { employee_id: string }) => row.employee_id === employeeId,
    );
    expect(employeeRow.rotation_start_date).toBeTruthy();
    expect(employeeRow.published_at).toBeNull();

    const employeeGroup = groups.body.items.find(
      (group: { id: string }) => group.id === employeeRow.group_id,
    );
    expect(employeeGroup).toBeTruthy();
    await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/nm/shift-groups/${employeeGroup.id}`,
      200,
      {
        token: adminToken,
        body: { sequence: 'M,T,N,L,L', start_offset: 0 },
      },
    );
    const updatedGroups = await expectStatus(
      h,
      'GET',
      '/v1/tenant/nm/shift-groups',
      200,
      { token: adminToken },
    );
    expect(
      updatedGroups.body.items.find(
        (group: { id: string }) => group.id === employeeGroup.id,
      ).sequence,
    ).toBe('M,T,N,L,L');

    const refilled = await expectStatus(
      h,
      'POST',
      '/v1/tenant/nm/shifts/fill',
      200,
      {
        token: adminToken,
        body: {
          employee_id: employeeId,
          month,
          replace_generated: true,
        },
      },
    );
    expect(refilled.body.replaced).toBeGreaterThan(0);

    const adminFilled = await expectStatus(
      h,
      'POST',
      '/v1/tenant/nm/shifts/admin-fill',
      200,
      {
        token: adminToken,
        body: {
          employee_id: employeeId,
          month,
          replace_generated: true,
        },
      },
    );
    expect(adminFilled.body.created).toBeGreaterThan(0);
    const rotationAfterAdmin = await expectStatus(
      h,
      'POST',
      '/v1/tenant/nm/shifts/fill',
      200,
      {
        token: adminToken,
        body: {
          employee_id: employeeId,
          month,
          replace_generated: true,
        },
      },
    );
    expect(rotationAfterAdmin.body.replaced).toBeGreaterThan(0);

    const nextMonth = dateOffset(90).slice(0, 7);
    const nextFilled = await expectStatus(
      h,
      'POST',
      '/v1/tenant/nm/shifts/fill',
      200,
      {
        token: adminToken,
        body: {
          employee_id: employeeId,
          month: nextMonth,
          replace_generated: true,
        },
      },
    );
    expect(nextFilled.body.anchor).toBe(refilled.body.anchor);
    expect(nextFilled.body.created).toBeGreaterThan(0);

    const publishedEmployee = await expectStatus(
      h,
      'POST',
      '/v1/tenant/nm/shifts/publish',
      201,
      {
        token: adminToken,
        body: { month, employee_id: employeeId },
      },
    );
    expect(publishedEmployee.body.scope).toBe('employee');
    const publishedArea = await expectStatus(
      h,
      'POST',
      '/v1/tenant/nm/shifts/publish',
      201,
      {
        token: adminToken,
        body: { month, area_id: areaId },
      },
    );
    expect(publishedArea.body.scope).toBe('area');
    const publishedGrid = await expectStatus(
      h,
      'GET',
      `/v1/tenant/nm/shifts/grid?month=${month}&area_id=${areaId}`,
      200,
      { token: adminToken },
    );
    expect(publishedGrid.body.area_published_at).toBeTruthy();
    expect(
      publishedGrid.body.rows.find(
        (row: { employee_id: string }) => row.employee_id === employeeId,
      ).published_at,
    ).toBeTruthy();

    await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/nm/shift-groups/${employeeGroup.id}`,
      200,
      {
        token: adminToken,
        body: { sequence: 'M,T,N,L', start_offset: employeeGroup.start_offset },
      },
    );

    const emptyGrid = await expectStatus(
      h,
      'GET',
      `/v1/tenant/nm/shifts/grid?month=${month}&area_id=00000000-0000-4000-8000-000000000000`,
      200,
      { token: adminToken },
    );
    expect(emptyGrid.body.rows).toHaveLength(0);

    const shift = await expectStatus(h, 'POST', '/v1/tenant/nm/shifts', 201, {
      token: adminToken,
      body: {
        employee_id: employeeId,
        site_id: secondSiteId,
        shift_date: dateOffset(1),
        template_id: template8.id,
        start_time: template8.start_time.slice(0, 5),
        end_time: template8.end_time.slice(0, 5),
        break_minutes: template8.break_minutes,
        shift_kind: template8.kind,
        notes: 'Turno de prueba',
      },
    });
    expect(shift.body.id).toBeTruthy();
    expect(shift.body.hours).toBe(8);

    const shifts = await expectStatus(
      h,
      'GET',
      `/v1/tenant/nm/shifts?date=${dateOffset(1)}`,
      200,
      { token: adminToken },
    );
    expect(
      shifts.body.items.some(
        (item: { id: string }) => item.id === shift.body.id,
      ),
    ).toBe(true);
    expect(shifts.body.summary.hours).toBeGreaterThanOrEqual(8);
    expect(shifts.body.settings.smmlv).toBeGreaterThan(0);

    const shiftsByArea = await expectStatus(
      h,
      'GET',
      `/v1/tenant/nm/shifts?date=${dateOffset(1)}&area_id=${areaId}`,
      200,
      { token: adminToken },
    );
    expect(
      shiftsByArea.body.items.some(
        (item: { id: string }) => item.id === shift.body.id,
      ),
    ).toBe(true);
    const shiftsEmptyArea = await expectStatus(
      h,
      'GET',
      `/v1/tenant/nm/shifts?date=${dateOffset(1)}&area_id=00000000-0000-4000-8000-000000000000`,
      200,
      { token: adminToken },
    );
    expect(shiftsEmptyArea.body.items).toHaveLength(0);

    const overlayDate = dateOffset(120);
    const overlayMonth = overlayDate.slice(0, 7);
    const nightTemplate = templates.body.items.find(
      (item: { code: string }) => item.code === 'OFICINA-12H-N',
    );
    const morningTemplate = templates.body.items.find(
      (item: { code: string }) => item.code === 'OFICINA-6H',
    );
    await expectStatus(h, 'POST', '/v1/tenant/nm/shifts', 201, {
      token: adminToken,
      body: {
        employee_id: employeeId,
        site_id: secondSiteId,
        shift_date: overlayDate,
        template_id: nightTemplate.id,
        start_time: nightTemplate.start_time.slice(0, 5),
        end_time: nightTemplate.end_time.slice(0, 5),
        break_minutes: nightTemplate.break_minutes,
        shift_kind: nightTemplate.kind,
        notes: 'Noche normal con adicional',
      },
    });
    await expectStatus(h, 'POST', '/v1/tenant/nm/shifts', 201, {
      token: adminToken,
      body: {
        employee_id: employeeId,
        site_id: secondSiteId,
        shift_date: overlayDate,
        template_id: morningTemplate.id,
        start_time: morningTemplate.start_time.slice(0, 5),
        end_time: morningTemplate.end_time.slice(0, 5),
        break_minutes: morningTemplate.break_minutes,
        shift_kind: morningTemplate.kind,
        is_additional: true,
        notes: 'Mañana adicional sobre la noche',
      },
    });
    const overlayGrid = await expectStatus(
      h,
      'GET',
      `/v1/tenant/nm/shifts/grid?month=${overlayMonth}`,
      200,
      { token: adminToken },
    );
    const overlayRow = overlayGrid.body.rows.find(
      (row: { employee_id: string }) => row.employee_id === employeeId,
    );
    const overlayCell = overlayRow.cells.find(
      (cell: { date: string }) => cell.date === overlayDate,
    );
    expect(overlayCell.code).toBe('N');
    expect(overlayCell.codes).toEqual(expect.arrayContaining(['N', 'A']));
    expect(overlayCell.additional).toBe(true);
  });

  it('afecta el cuadro de turnos cuando se aprueba una incapacidad', async () => {
    const shiftDate = dateOffset(3);
    const template = await expectStatus(
      h,
      'GET',
      '/v1/tenant/nm/shift-templates',
      200,
      { token: adminToken },
    );
    const template8 = template.body.items.find(
      (item: { code: string }) => item.code === 'OFICINA-8H',
    );
    const shift = await expectStatus(h, 'POST', '/v1/tenant/nm/shifts', 201, {
      token: adminToken,
      body: {
        employee_id: employeeId,
        site_id: secondSiteId,
        shift_date: shiftDate,
        template_id: template8.id,
        start_time: template8.start_time.slice(0, 5),
        end_time: template8.end_time.slice(0, 5),
        break_minutes: template8.break_minutes,
        shift_kind: template8.kind,
        notes: 'Turno afectado por incapacidad',
      },
    });

    const created = await expectStatus(
      h,
      'POST',
      '/v1/tenant/employee-requests',
      201,
      {
        token: employeeToken,
        body: {
          request_type: 'incapacidad',
          subject: 'Incapacidad de prueba',
          description: 'Incapacidad que debe afectar el cuadro de turnos',
          start_date: shiftDate,
          end_date: shiftDate,
          document_path: `${h.tenantA.tenantId}/${secondSiteId}/${employeeId}/requests/incapacidad.pdf`,
          document_name: 'incapacidad.pdf',
          document_mime: 'application/pdf',
          document_size: 2048,
        },
      },
    );

    const reviewed = await expectStatus(
      h,
      'POST',
      `/v1/tenant/employee-requests/${created.body.id}/review`,
      200,
      {
        token: adminToken,
        body: {
          decision: 'approved',
          payment_rule: 'eps_66',
          review_notes: 'Incapacidad aprobada en prueba',
        },
      },
    );
    expect(reviewed.body.payment_rule).toBe('eps_66');
    expect(reviewed.body.payment_percentage).toBeGreaterThan(0);

    const board = await expectStatus(
      h,
      'GET',
      `/v1/tenant/nm/shifts?date=${shiftDate}`,
      200,
      { token: adminToken },
    );
    const affected = board.body.items.find(
      (item: { id: string }) => item.id === shift.body.id,
    );
    expect(affected.status).toBe('incapacidad');
    expect(affected.absence_request_id).toBe(created.body.id);
    expect(affected.transport_allowance).toBe(0);
    expect(affected.payment_percentage).toBeGreaterThan(0);

    const settlement = await expectStatus(
      h,
      'GET',
      `/v1/tenant/nm/shifts/settlement?employee_id=${employeeId}&month=${shiftDate.slice(0, 7)}&area_id=${areaId}`,
      200,
      { token: adminToken },
    );
    expect(settlement.body.employee.id).toBe(employeeId);
    expect(settlement.body.totals.absences).toBeGreaterThan(0);
    expect(settlement.body.totals.absence_pay).toBeGreaterThan(0);
    expect(
      Math.abs(
        settlement.body.totals.ordinary_pay +
          settlement.body.totals.extra_pay +
          settlement.body.totals.transport_allowance -
          settlement.body.totals.estimated_pay,
      ),
    ).toBeLessThan(0.05);
    expect(settlement.body.totals.ordinary_pay).toBeGreaterThanOrEqual(
      settlement.body.totals.absence_pay,
    );
    expect(settlement.body.totals.regular_day_hours).toBeGreaterThanOrEqual(0);
    expect(settlement.body.totals.night_surcharge).toBeGreaterThanOrEqual(0);
    expect(settlement.body.totals.holiday_surcharge).toBeGreaterThanOrEqual(0);
    expect(settlement.body.settings.night_surcharge_pct).toBeGreaterThan(0);
    expect(settlement.body.settings.night_start_time).toBeTruthy();
    expect(
      settlement.body.totals.extra_regular_day_surcharge,
    ).toBeGreaterThanOrEqual(0);
    expect(
      settlement.body.items.some(
        (item: { id: string }) => item.id === shift.body.id,
      ),
    ).toBe(true);

    const acceptance = await expectStatus(
      h,
      'POST',
      '/v1/tenant/nm/shifts/settlement/accept',
      201,
      {
        token: adminToken,
        body: {
          employee_id: employeeId,
          month: shiftDate.slice(0, 7),
        },
      },
    );
    expect(acceptance.body.accepted_at).toBeTruthy();
    const acceptedSettlement = await expectStatus(
      h,
      'GET',
      `/v1/tenant/nm/shifts/settlement?employee_id=${employeeId}&month=${shiftDate.slice(0, 7)}&area_id=${areaId}`,
      200,
      { token: adminToken },
    );
    expect(acceptedSettlement.body.acceptance.id).toBe(acceptance.body.id);

    await expectStatus(h, 'POST', '/v1/tenant/nm/shifts', 409, {
      token: adminToken,
      body: {
        employee_id: employeeId,
        shift_date: shiftDate,
        start_time: '08:00',
        end_time: '17:00',
      },
    });
  });

  it('registra una novedad, la revisa y gestiona notificaciones', async () => {
    const created = await expectStatus(
      h,
      'POST',
      '/v1/tenant/employee-requests',
      201,
      {
        token: employeeToken,
        body: {
          request_type: 'permiso',
          subject: 'Cita médica',
          description: 'Permiso de prueba de integración',
          start_date: dateOffset(2),
          end_date: dateOffset(2),
          document_path: `${h.tenantA.tenantId}/${secondSiteId}/${employeeId}/requests/soporte.pdf`,
          document_name: 'soporte.pdf',
          document_mime: 'application/pdf',
          document_size: 2048,
        },
      },
    );
    requestId = created.body.id;

    const mine = await expectStatus(
      h,
      'GET',
      '/v1/tenant/employee-requests/mine',
      200,
      { token: employeeToken },
    );
    expect(
      mine.body.items.some((item: { id: string }) => item.id === requestId),
    ).toBe(true);

    const inbox = await expectStatus(
      h,
      'GET',
      '/v1/tenant/employee-requests/inbox',
      200,
      { token: adminToken },
    );
    expect(
      inbox.body.items.some((item: { id: string }) => item.id === requestId),
    ).toBe(true);

    const requestMonth = created.body.start_date.slice(0, 7);
    const monthOnly = await expectStatus(
      h,
      'GET',
      `/v1/tenant/employee-requests/inbox?month=${requestMonth}`,
      200,
      { token: adminToken },
    );
    expect(
      monthOnly.body.items.some(
        (item: { id: string }) => item.id === requestId,
      ),
    ).toBe(true);

    const absencesOnly = await expectStatus(
      h,
      'GET',
      `/v1/tenant/employee-requests/inbox?month=${requestMonth}&request_types=incapacidad,licencia`,
      200,
      { token: adminToken },
    );
    expect(
      absencesOnly.body.items.every(
        (item: { request_type: string }) =>
          item.request_type === 'incapacidad' || item.request_type === 'licencia',
      ),
    ).toBe(true);
    expect(
      absencesOnly.body.items.some(
        (item: { id: string }) => item.id === requestId,
      ),
    ).toBe(false);

    const mineAbsences = await expectStatus(
      h,
      'GET',
      `/v1/tenant/employee-requests/mine?month=${requestMonth}&request_types=incapacidad,licencia`,
      200,
      { token: employeeToken },
    );
    expect(
      mineAbsences.body.items.every(
        (item: { request_type: string }) =>
          item.request_type === 'incapacidad' || item.request_type === 'licencia',
      ),
    ).toBe(true);

    const emptyMonth = await expectStatus(
      h,
      'GET',
      '/v1/tenant/employee-requests/inbox?month=1999-01&request_types=incapacidad,licencia',
      200,
      { token: adminToken },
    );
    expect(emptyMonth.body.items).toHaveLength(0);

    const reviewed = await expectStatus(
      h,
      'POST',
      `/v1/tenant/employee-requests/${requestId}/review`,
      200,
      {
        token: adminToken,
        body: { decision: 'approved', review_notes: 'Aprobado en prueba' },
      },
    );
    expect(reviewed.body.status).toBe('approved');

    const notifications = await expectStatus(
      h,
      'GET',
      '/v1/tenant/notifications',
      200,
      { token: employeeToken },
    );
    expect(notifications.body.items.length).toBeGreaterThan(0);
    const notificationId = notifications.body.items[0].id;
    await expectStatus(
      h,
      'POST',
      `/v1/tenant/notifications/${notificationId}/read`,
      204,
      { token: employeeToken },
    );
    const readAll = await expectStatus(
      h,
      'POST',
      '/v1/tenant/notifications/read-all',
      200,
      { token: employeeToken },
    );
    expect(readAll.body.updated).toBeGreaterThanOrEqual(0);
  });

  it('SST registra novedades a nombre del colaborador y sincroniza eventos AT/EL con turnos', async () => {
    const start = dateOffset(400);
    const end = dateOffset(401);
    const onBehalf = await expectStatus(
      h,
      'POST',
      '/v1/tenant/employee-requests',
      201,
      {
        token: adminToken,
        body: {
          employee_id: employeeId,
          request_type: 'incapacidad',
          subject: 'Incapacidad registrada por SST',
          description: 'Registro directo sin documento del colaborador',
          start_date: start,
          end_date: end,
          incapacity_origin: 'arl',
        },
      },
    );
    expect(onBehalf.body.status).toBe('approved');
    expect(onBehalf.body.payment_rule).toBe('arl_100');
    expect(onBehalf.body.payment_percentage).toBeGreaterThan(0);
    expect(onBehalf.body.document_path).toBeNull();

    const eventStart = dateOffset(402);
    const event = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/management-records',
      201,
      {
        token: adminToken,
        body: {
          record_type: 'atel',
          standard_codes: ['3.2.1'],
          title: 'Evento sincronizado con turnos',
          responsible_employee_id: employeeId,
          start_date: eventStart,
          status: 'planned',
          metadata: {
            event_type: 'AT',
            lost_days: 2,
            report_date: eventStart,
            causes: 'Prueba de integración',
            actions: 'Prueba de integración',
          },
        },
      },
    );

    const inbox = await expectStatus(
      h,
      'GET',
      '/v1/tenant/employee-requests/inbox',
      200,
      { token: adminToken },
    );
    const generated = inbox.body.items.find(
      (item: { sst_event_id: string | null }) =>
        item.sst_event_id === event.body.id,
    );
    expect(generated).toBeTruthy();
    expect(generated.request_type).toBe('incapacidad');
    expect(generated.status).toBe('approved');
    expect(generated.incapacity_origin).toBe('arl');
    expect(generated.payment_rule).toBe('arl_100');
    expect(generated.start_date).toBe(eventStart);
    expect(generated.end_date).toBe(dateOffset(403));

    await expectStatus(
      h,
      'DELETE',
      `/v1/tenant/sst/management-records/${event.body.id}`,
      200,
      { token: adminToken },
    );
    const inboxAfter = await expectStatus(
      h,
      'GET',
      '/v1/tenant/employee-requests/inbox',
      200,
      { token: adminToken },
    );
    expect(
      inboxAfter.body.items.some(
        (item: { sst_event_id: string | null }) =>
          item.sst_event_id === event.body.id,
      ),
    ).toBe(false);
  });

  it('programa turno administrativo y liquida licencias no remuneradas', async () => {
    // Lejos de los meses usados por las pruebas de turnos superpuestos y licencias.
    const adminMonth = dateOffset(300).slice(0, 7);
    const adminFill = await expectStatus(
      h,
      'POST',
      '/v1/tenant/nm/shifts/admin-fill',
      200,
      {
        token: adminToken,
        body: { employee_id: employeeId, month: adminMonth },
      },
    );
    expect(adminFill.body.created).toBeGreaterThan(0);

    const grid = await expectStatus(
      h,
      'GET',
      `/v1/tenant/nm/shifts/grid?month=${adminMonth}&area_id=${areaId}`,
      200,
      { token: adminToken },
    );
    const row = grid.body.rows.find(
      (item: { employee_id: string }) => item.employee_id === employeeId,
    );
    expect(
      row.cells.some(
        (cell: { codes: string[] }) => cell.codes.includes('ADM'),
      ),
    ).toBe(true);

    const settlement = await expectStatus(
      h,
      'GET',
      `/v1/tenant/nm/shifts/settlement?employee_id=${employeeId}&month=${adminMonth}&area_id=${areaId}`,
      200,
      { token: adminToken },
    );
    expect(settlement.body.totals.shifts).toBeGreaterThan(0);
    expect(settlement.body.totals.extra_pay).toBe(0);
    expect(settlement.body.totals.night_hours).toBe(0);
    expect(
      settlement.body.items.every(
        (item: { shift_kind: string }) => item.shift_kind === 'administrativo',
      ),
    ).toBe(true);

    const adminTemplates = await expectStatus(
      h,
      'GET',
      '/v1/tenant/nm/shift-templates',
      200,
      { token: adminToken },
    );
    const adminTemplate = adminTemplates.body.items.find(
      (item: { code: string }) => item.code === 'ADMIN-8H',
    );
    const sunday = '2030-01-06';
    await expectStatus(h, 'POST', '/v1/tenant/nm/shifts', 201, {
      token: adminToken,
      body: {
        employee_id: employeeId,
        site_id: secondSiteId,
        shift_date: sunday,
        template_id: adminTemplate.id,
        start_time: '08:00',
        end_time: '17:00',
        break_minutes: 60,
        shift_kind: 'administrativo',
        is_additional: true,
        notes: 'Administrativo adicional dominical',
      },
    });
    await expectStatus(h, 'POST', '/v1/tenant/nm/shifts', 400, {
      token: adminToken,
      body: {
        employee_id: employeeId,
        site_id: secondSiteId,
        shift_date: sunday,
        template_id: adminTemplate.id,
        start_time: '08:00',
        end_time: '17:00',
        break_minutes: 60,
        shift_kind: 'administrativo',
        notes: 'Administrativo normal en domingo',
      },
    });
    const sundaySettlement = await expectStatus(
      h,
      'GET',
      `/v1/tenant/nm/shifts/settlement?employee_id=${employeeId}&month=2030-01&area_id=${areaId}`,
      200,
      { token: adminToken },
    );
    const sundayItem = sundaySettlement.body.items.find(
      (item: { shift_date: string }) => item.shift_date === sunday,
    );
    expect(sundayItem.is_additional).toBe(true);
    expect(sundayItem.holiday).toBe(true);
    expect(sundayItem.extra_pay).toBe(0);
    expect(sundayItem.payment_percentage).toBe(100);

    const leaveDate = dateOffset(180);
    const leave = await expectStatus(
      h,
      'POST',
      '/v1/tenant/employee-requests',
      201,
      {
        token: employeeToken,
        body: {
          request_type: 'licencia',
          subject: 'Licencia no remunerada de prueba',
          description: 'Licencia sin pago para validar la liquidación',
          start_date: leaveDate,
          end_date: leaveDate,
          document_path: `${h.tenantA.tenantId}/${secondSiteId}/${employeeId}/requests/licencia.pdf`,
          document_name: 'licencia.pdf',
          document_mime: 'application/pdf',
          document_size: 1024,
        },
      },
    );
    const reviewed = await expectStatus(
      h,
      'POST',
      `/v1/tenant/employee-requests/${leave.body.id}/review`,
      200,
      {
        token: adminToken,
        body: {
          decision: 'approved',
          payment_rule: 'license_unpaid',
          review_notes: 'Licencia no remunerada aprobada',
        },
      },
    );
    expect(reviewed.body.payment_rule).toBe('license_unpaid');
    expect(reviewed.body.payment_percentage).toBe(0);

    const leaveSettlement = await expectStatus(
      h,
      'GET',
      `/v1/tenant/nm/shifts/settlement?employee_id=${employeeId}&month=${leaveDate.slice(0, 7)}&area_id=${areaId}`,
      200,
      { token: adminToken },
    );
    const leaveItem = leaveSettlement.body.items.find(
      (item: { status: string }) => item.status === 'licencia',
    );
    expect(leaveItem).toBeTruthy();
    expect(leaveItem.payment_rule).toBe('license_unpaid');
    expect(leaveItem.estimated_pay).toBe(0);
    expect(leaveItem.transport_allowance).toBe(0);
  });

  it('permite que un coordinador apruebe una novedad y afecte el turno', async () => {
    const shiftDate = dateOffset(5);
    const shift = await expectStatus(h, 'POST', '/v1/tenant/nm/shifts', 201, {
      token: adminToken,
      body: {
        employee_id: employeeId,
        site_id: secondSiteId,
        shift_date: shiftDate,
        start_time: '08:00',
        end_time: '16:00',
        break_minutes: 0,
        shift_kind: 'oficina',
        notes: 'Turno para aprobación del coordinador',
      },
    });
    const request = await expectStatus(
      h,
      'POST',
      '/v1/tenant/employee-requests',
      201,
      {
        token: employeeToken,
        body: {
          request_type: 'incapacidad',
          subject: 'Incapacidad aprobada por coordinador',
          description: 'Debe afectar el turno sin permiso de turnos',
          start_date: shiftDate,
          end_date: shiftDate,
          document_path: `${h.tenantA.tenantId}/${secondSiteId}/${employeeId}/requests/incapacidad-coordinador.pdf`,
          document_name: 'incapacidad-coordinador.pdf',
          document_mime: 'application/pdf',
          document_size: 1024,
        },
      },
    );

    const membership = await h.superuser.query<{ id: string }>(
      `SELECT id FROM core.memberships
        WHERE tenant_id = $1 AND user_id = $2 AND deleted_at IS NULL`,
      [h.tenantA.tenantId, h.tenantA.userId],
    );
    const membershipId = membership.rows[0]!.id;
    const platformAdmin = await h.superuser.query<{ user_id: string }>(
      `SELECT user_id FROM core.platform_admins
        WHERE status = 'active' LIMIT 1`,
    );
    await h.superuser.query(
      "SELECT set_config('app.current_user_id', $1, false)",
      [platformAdmin.rows[0]!.user_id],
    );
    const reviewerRole = await h.superuser.query<{ id: string }>(
      `INSERT INTO core.roles (tenant_id, code, name, scope)
       VALUES ($1, $2, 'Revisor de novedades', 'tenant')
       RETURNING id`,
      [h.tenantA.tenantId, `itest_reviewer_${suffix}`],
    );
    const reviewerRoleId = reviewerRole.rows[0]!.id;
    await h.superuser.query(
      `INSERT INTO core.role_permissions (role_id, permission_code)
       VALUES ($1, 'employee_request.review'),
              ($1, 'employee_request.read'),
              ($1, 'employee.read')`,
      [reviewerRoleId],
    );
    await h.superuser.query("SELECT set_config('app.system_update', 'true', false)");
    await h.superuser.query(
      'DELETE FROM core.membership_roles WHERE membership_id = $1',
      [membershipId],
    );
    await h.superuser.query(
      `INSERT INTO core.membership_roles
         (tenant_id, membership_id, role_id, site_id)
       VALUES ($1, $2, $3, NULL)`,
      [h.tenantA.tenantId, membershipId, reviewerRoleId],
    );
    await h.superuser.query("SELECT set_config('app.system_update', 'false', false)");

    const reviewerToken = await h.tokenFor({
      userId: h.tenantA.userId,
      permissions: [
        'employee_request.review',
        'employee_request.read',
        'employee.read',
      ],
      tenantWide: true,
    });
    const reviewed = await expectStatus(
      h,
      'POST',
      `/v1/tenant/employee-requests/${request.body.id}/review`,
      200,
      {
        token: reviewerToken,
        body: { decision: 'approved', payment_rule: 'eps_66' },
      },
    );
    expect(reviewed.body.status).toBe('approved');

    const affected = await h.superuser.query<{
      status: string;
      absence_request_id: string;
    }>(
      `SELECT status, absence_request_id
         FROM nm.shift_assignments
        WHERE id = $1`,
      [shift.body.id],
    );
    expect(affected.rows[0]?.status).toBe('incapacidad');
    expect(affected.rows[0]?.absence_request_id).toBe(request.body.id);

    const companyAdminRole = await h.superuser.query<{ id: string }>(
      `SELECT id FROM core.roles
        WHERE code = 'company_admin' AND tenant_id IS NULL
        LIMIT 1`,
    );
    await h.superuser.query("SELECT set_config('app.system_update', 'true', false)");
    await h.superuser.query(
      'DELETE FROM core.membership_roles WHERE membership_id = $1',
      [membershipId],
    );
    await h.superuser.query(
      `INSERT INTO core.membership_roles
         (tenant_id, membership_id, role_id, site_id)
       VALUES ($1, $2, $3, NULL)`,
      [h.tenantA.tenantId, membershipId, companyAdminRole.rows[0]!.id],
    );
    await h.superuser.query("SELECT set_config('app.system_update', 'false', false)");
  });

  it('gestiona contratos jurídicos, vencimientos y bloqueo de turnos', async () => {
    const legalEmployee = await expectStatus(
      h,
      'POST',
      '/v1/tenant/employees',
      201,
      {
        token: adminToken,
        body: {
          site_id: secondSiteId,
          first_name: 'Legal',
          last_name: `Contrato ${suffix}`,
          document_type: 'CC',
          document_number: `LG${suffix}`,
          email: `legal.${suffix}@example.com`,
          hire_date: dateOffset(-60),
          area_id: areaId,
          position_id: positionId,
          job_profile_id: jobProfileId,
        },
      },
    );
    const legalEmployeeId = legalEmployee.body.id as string;

    await expectStatus(
      h,
      'POST',
      '/v1/tenant/legal/contracts',
      400,
      {
        token: adminToken,
        body: {
          employee_id: legalEmployeeId,
          contract_type_code: 'indefinido',
          start_date: dateOffset(-1),
          end_date: dateOffset(30),
        },
      },
    );

    const types = await expectStatus(
      h,
      'GET',
      '/v1/tenant/legal/contract-types',
      200,
      { token: adminToken },
    );
    expect(types.body.items.length).toBeGreaterThanOrEqual(7);

    const customType = await expectStatus(
      h,
      'POST',
      '/v1/tenant/legal/contract-types',
      201,
      {
        token: adminToken,
        body: {
          code: `consultoria_${suffix}`,
          name: 'Consultoría de prueba',
          category: 'otro',
          requires_end_date: true,
          max_term_months: 6,
        },
      },
    );
    expect(customType.body.id).toBeTruthy();

    const expired = await expectStatus(
      h,
      'POST',
      '/v1/tenant/legal/contracts',
      201,
      {
        token: adminToken,
        body: {
          employee_id: legalEmployeeId,
          contract_type_code: `consultoria_${suffix}`,
          contract_number: `LEGAL-${suffix}`,
          start_date: dateOffset(-30),
          end_date: dateOffset(-10),
          base_salary_cop: 3_500_000,
          alert_days: 30,
          correction_days: 5,
        },
      },
    );
    expect(expired.body.blocked).toBe(true);

    const contracts = await expectStatus(
      h,
      'GET',
      `/v1/tenant/legal/contracts?employee_id=${legalEmployeeId}`,
      200,
      { token: adminToken },
    );
    const current = contracts.body.items[0];
    expect(current.expiry_state).toBe('bloqueado');
    expect(current.blocks_shifts).toBe(true);
    expect(current.contract_type_code).toBe(`consultoria_${suffix}`);

    const blockedShift = await h.call('POST', '/v1/tenant/nm/shifts', {
      token: adminToken,
      body: {
        employee_id: legalEmployeeId,
        shift_date: dateOffset(200),
        start_time: '08:00',
        end_time: '16:00',
        break_minutes: 0,
      },
    });
    expect(blockedShift.statusCode).toBe(409);

    const exhausted = await expectStatus(
      h,
      'POST',
      `/v1/tenant/legal/contracts/${expired.body.id}/exhaust`,
      200,
      { token: adminToken },
    );
    expect(exhausted.body.blocked).toBe(true);
    const blockedAgain = await h.call('POST', '/v1/tenant/nm/shifts', {
      token: adminToken,
      body: {
        employee_id: legalEmployeeId,
        shift_date: dateOffset(201),
        start_time: '08:00',
        end_time: '16:00',
        break_minutes: 0,
      },
    });
    expect(blockedAgain.statusCode).toBe(409);

    const reopened = await expectStatus(
      h,
      'POST',
      `/v1/tenant/legal/contracts/${expired.body.id}/reopen`,
      200,
      { token: adminToken },
    );
    expect(reopened.body.blocked).toBe(false);

    const renewed = await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/legal/contracts/${expired.body.id}`,
      200,
      {
        token: adminToken,
        body: { end_date: dateOffset(60) },
      },
    );
    expect(renewed.body.blocked).toBe(false);

    const legalAffiliations = await expectStatus(
      h,
      'GET',
      `/v1/tenant/affiliations?employee_id=${legalEmployeeId}`,
      200,
      { token: adminToken },
    );
    for (const entityType of ['eps', 'arl', 'pension']) {
      const affiliation = legalAffiliations.body.items.find(
        (item: { entity_type: string; status: string }) =>
          item.entity_type === entityType && item.status === 'active',
      );
      expect(affiliation).toBeTruthy();
      await expectStatus(
        h,
        'PATCH',
        `/v1/tenant/affiliations/${affiliation.id}`,
        200,
        {
          token: adminToken,
          body: {
            entity_name: `Entidad ${entityType.toUpperCase()} legal`,
            affiliation_number: `LEGAL-${entityType.toUpperCase()}`,
          },
        },
      );
    }
    await expectStatus(
      h,
      'POST',
      `/v1/tenant/employees/${legalEmployeeId}/documents`,
      201,
      {
        token: adminToken,
        body: {
          requirement_id: requirementId,
          file_name: 'curso-legal.pdf',
          storage_path: `${h.tenantA.tenantId}/${secondSiteId}/${legalEmployeeId}/requirements/curso-legal.pdf`,
          mime_type: 'application/pdf',
          size_bytes: 1024,
          issued_at: dateOffset(-30),
        },
      },
    );

    const allowedShift = await expectStatus(
      h,
      'POST',
      '/v1/tenant/nm/shifts',
      201,
      {
        token: adminToken,
        body: {
          employee_id: legalEmployeeId,
          shift_date: dateOffset(200),
          start_time: '08:00',
          end_time: '16:00',
          break_minutes: 0,
        },
      },
    );
    expect(allowedShift.body.id).toBeTruthy();

    const finalized = await expectStatus(
      h,
      'POST',
      `/v1/tenant/legal/contracts/${expired.body.id}/finalize`,
      200,
      {
        token: adminToken,
        body: { end_date: dateOffset(0), notes: 'Finalización de prueba' },
      },
    );
    expect(finalized.body.end_date).toBe(dateOffset(0));
    const finalizedContracts = await expectStatus(
      h,
      'GET',
      `/v1/tenant/legal/contracts?employee_id=${legalEmployeeId}`,
      200,
      { token: adminToken },
    );
    expect(finalizedContracts.body.items[0].end_date).toBe(dateOffset(0));

    await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/legal/contract-types/${customType.body.id}`,
      200,
      {
        token: adminToken,
        body: { name: 'Consultoría actualizada', is_active: false },
      },
    );
    const updatedTypes = await expectStatus(
      h,
      'GET',
      '/v1/tenant/legal/contract-types',
      200,
      { token: adminToken },
    );
    const updatedType = updatedTypes.body.items.find(
      (item: { id: string }) => item.id === customType.body.id,
    );
    expect(updatedType.category).toBe('otro');
    expect(updatedType.is_active).toBe(false);
  });

  it('gestiona plan de emergencias, brigadas jerárquicas y evidencias', async () => {
    const plan = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/emergency/plans',
      201,
      {
        token: adminToken,
        body: {
          site_id: secondSiteId,
          title: 'Plan de emergencias de prueba',
          version: '1.0',
          status: 'active',
          review_date: dateOffset(180),
        },
      },
    );

    const brigade = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/emergency/brigades',
      201,
      {
        token: adminToken,
        body: {
          site_id: secondSiteId,
          plan_id: plan.body.id,
          name: 'Brigada integral de prueba',
          brigade_type: 'mixta',
          status: 'active',
          formed_at: dateOffset(-10),
        },
      },
    );

    const member = await expectStatus(
      h,
      'POST',
      `/v1/tenant/sst/emergency/brigades/${brigade.body.id}/members`,
      201,
      {
        token: adminToken,
        body: {
          employee_id: employeeId,
          role: 'jefe_brigada',
          hierarchy_level: 1,
          status: 'active',
        },
      },
    );

    const drill = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/emergency/drills',
      201,
      {
        token: adminToken,
        body: {
          site_id: secondSiteId,
          plan_id: plan.body.id,
          brigade_id: brigade.body.id,
          drill_type: 'simulacro',
          title: 'Simulacro integral de prueba',
          scheduled_date: dateOffset(-5),
          status: 'executed',
          participants_count: 40,
          objective: 'Evacuar en menos de cuatro minutos',
          response_time_seconds: 45,
          evacuation_time_seconds: 120,
          expected_participants: 50,
        },
      },
    );

    const evidence = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/emergency/evidence',
      201,
      {
        token: adminToken,
        body: {
          plan_id: plan.body.id,
          evidence_type: 'plan_document',
          title: 'Plan firmado',
          file_path: `${h.tenantA.tenantId}/emergency/plan/${plan.body.id}/plan-emergencias.pdf`,
          file_name: 'plan-emergencias.pdf',
        },
      },
    );
    expect(evidence.body.id).toBeTruthy();

    await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/sst/emergency/plans/${plan.body.id}`,
      200,
      {
        token: adminToken,
        body: { review_date: dateOffset(200), notes: 'Plan actualizado' },
      },
    );
    await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/sst/emergency/brigades/${brigade.body.id}`,
      200,
      {
        token: adminToken,
        body: { name: 'Brigada integral actualizada' },
      },
    );
    await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/sst/emergency/brigades/${brigade.body.id}/members/${member.body.id}`,
      200,
      {
        token: adminToken,
        body: { hierarchy_level: 2, notes: 'Actualizado' },
      },
    );
    await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/sst/emergency/drills/${drill.body.id}`,
      200,
      {
        token: adminToken,
        body: { findings: 'Sin novedades', status: 'executed' },
      },
    );

    const overview = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/emergency?site_id=${secondSiteId}`,
      200,
      { token: adminToken },
    );
    expect(overview.body.plans).toHaveLength(1);
    expect(overview.body.brigades).toHaveLength(1);
    expect(overview.body.members).toHaveLength(1);
    expect(overview.body.drills).toHaveLength(1);
    expect(overview.body.drills[0].objective).toBe(
      'Evacuar en menos de cuatro minutos',
    );
    expect(overview.body.drills[0].response_time_seconds).toBe(45);
    expect(overview.body.drills[0].evacuation_time_seconds).toBe(120);
    expect(overview.body.drills[0].expected_participants).toBe(50);
    expect(overview.body.evidence).toHaveLength(1);
    expect(overview.body.brigades[0].name).toBe('Brigada integral actualizada');
    expect(overview.body.members[0].role).toBe('jefe_brigada');
    expect(overview.body.members[0].hierarchy_level).toBe(2);
    expect(overview.body.summary.certificates).toBe(0);
    expect(overview.body.summary.executed_drills).toBe(1);

    await expectStatus(
      h,
      'DELETE',
      `/v1/tenant/sst/emergency/evidence/${evidence.body.id}`,
      200,
      { token: adminToken },
    );
    await expectStatus(
      h,
      'DELETE',
      `/v1/tenant/sst/emergency/brigades/${brigade.body.id}/members/${member.body.id}`,
      200,
      { token: adminToken },
    );
    await expectStatus(
      h,
      'DELETE',
      `/v1/tenant/sst/emergency/drills/${drill.body.id}`,
      200,
      { token: adminToken },
    );
  });

  it('consulta el equipo y el historial mensual del colaborador', async () => {
    const team = await expectStatus(
      h,
      'GET',
      `/v1/tenant/employees/team?search=IT${suffix}`,
      200,
      { token: adminToken },
    );
    expect(
      team.body.items.some(
        (item: { id: string }) => item.id === employeeId,
      ),
    ).toBe(true);

    const months = [
      new Date(Date.UTC(Number(dateOffset(0).slice(0, 4)), Number(dateOffset(0).slice(5, 7)) - 2, 1))
        .toISOString().slice(0, 7),
      dateOffset(0).slice(0, 7),
    ].join(',');
    const history = await expectStatus(
      h,
      'GET',
      `/v1/tenant/employees/${employeeId}/monthly-history?months=${months}`,
      200,
      { token: adminToken },
    );
    expect(history.body.employee.id).toBe(employeeId);
    expect(history.body.months).toHaveLength(2);
    expect(
      history.body.months.some(
        (month: { events: Array<{ category: string }> }) =>
          month.events.some(
            (event) =>
              event.category === 'affiliation' ||
              event.category === 'contract' ||
              event.category === 'lifecycle',
          ),
      ),
    ).toBe(true);
  });

  it('impide que otra empresa acceda a los datos', async () => {
    const otherToken = await h.tokenFor({
      tenantId: h.tenantB.tenantId,
      userId: h.tenantB.userId,
    });
    const list = await expectStatus(
      h,
      'GET',
      '/v1/tenant/employees',
      200,
      { token: otherToken },
    );
    expect(list.body.items).toHaveLength(0);

    const forbidden = await h.call(
      'GET',
      `/v1/tenant/employees/${employeeId}/profile`,
      { token: otherToken },
    );
    expect([403, 404]).toContain(forbidden.statusCode);
  });
});
