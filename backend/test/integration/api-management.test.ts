import { colombiaToday, colombiaYear } from '../../src/lib/dates.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createApiHarness,
  expectStatus,
  type ApiHarness,
} from './api-harness.js';

const RUN = process.env.RUN_DB_INTEGRATION === '1';
const describeDb = RUN ? describe : describe.skip;

function dateOffset(days: number): string {
  const now = new Date(colombiaToday() + 'T00:00:00Z');
  now.setUTCDate(now.getUTCDate() + days);
  return now.toISOString().slice(0, 10);
}

describeDb('integración HTTP: planes, programas y mejora SST', () => {
  let h: ApiHarness;
  let adminToken: string;
  let employeeId: string;
  let recordId: string;
  const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;

  beforeAll(async () => {
    h = await createApiHarness();
    adminToken = await h.tokenFor();
    await h.superuser.query(
      `UPDATE billing.subscriptions SET plan_code = 'premium'
        WHERE tenant_id = $1`,
      [h.tenantA.tenantId],
    );
    await h.superuser.query(
      `UPDATE sst.tenant_profiles
          SET risk_level = 'V', worker_count = 25,
              standard_set = 'large_60', applicable_standard_count = 60,
              rationale = 'Fixture de integración'
        WHERE tenant_id = $1`,
      [h.tenantA.tenantId],
    );
    await h.superuser.query('SELECT app.refresh_tenant_standards($1)', [
      h.tenantA.tenantId,
    ]);
  });

  afterAll(async () => {
    await h.close();
  });

  it('crea el colaborador responsable', async () => {
    const employee = await expectStatus(
      h,
      'POST',
      '/v1/tenant/employees',
      201,
      {
        token: adminToken,
        body: {
          site_id: h.tenantA.siteId,
          first_name: 'Marta',
          last_name: `Gestión ${suffix}`,
          document_type: 'CC',
          document_number: `GES${suffix}`,
          hire_date: dateOffset(-30),
        },
      },
    );
    employeeId = employee.body.id;
    expect(employeeId).toBeTruthy();
  });

  it('crea un plan anual vinculado a varios estándares', async () => {
    const created = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/management-records',
      201,
      {
        token: adminToken,
        body: {
          record_type: 'plan_anual',
          standard_codes: ['2.4.1', '7.1.4'],
          title: `Plan Anual de Trabajo ${suffix}`,
          description: 'Actividades, responsables y presupuesto del año.',
          site_id: h.tenantA.siteId,
          responsible_employee_id: employeeId,
          start_date: dateOffset(-20),
          due_date: dateOffset(120),
          metadata: { year: colombiaYear() },
          status: 'planned',
          progress: 10,
        },
      },
    );
    recordId = created.body.id;

    const list = await expectStatus(
      h,
      'GET',
      '/v1/tenant/sst/management-records?record_type=plan_anual',
      200,
      { token: adminToken },
    );
    expect(list.body.items).toHaveLength(1);
    expect(list.body.items[0]).toMatchObject({
      id: recordId,
      record_type: 'plan_anual',
      standard_codes: ['2.4.1', '7.1.4'],
      employee_name: expect.stringContaining('Marta'),
      site_name: 'Sede A',
    });

    const byStandard = await expectStatus(
      h,
      'GET',
      '/v1/tenant/sst/management-records?standard_code=7.1.4',
      200,
      { token: adminToken },
    );
    expect(byStandard.body.items).toHaveLength(1);
    expect(byStandard.body.items[0].id).toBe(recordId);
  });

  it('filtra el plan por vigencia explícita y mantiene la consulta sin filtro', async () => {
    const year = colombiaYear();
    const path = '/v1/tenant/sst/management-records?year=';
    const current = await expectStatus(h, 'GET', path + year, 200, { token: adminToken });
    const future = await expectStatus(h, 'GET', path + (year + 1), 200, { token: adminToken });
    expect(current.body.items.map((row: { id: string }) => row.id)).toContain(recordId);
    expect(future.body.items).toHaveLength(0);
    await expectStatus(h, 'GET', path + 'no-valido', 400, { token: adminToken });
  });

  it('valida estándares y referencias del tenant', async () => {
    await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/management-records',
      400,
      {
        token: adminToken,
        body: {
          record_type: 'plan_anual',
          standard_codes: ['9.9.9'],
          title: 'Registro con estándar inexistente',
        },
      },
    );

    await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/management-records',
      400,
      {
        token: adminToken,
        body: {
          record_type: 'objetivo',
          standard_codes: ['2.2.1'],
          title: 'Registro con colaborador de otra empresa',
          responsible_employee_id: crypto.randomUUID(),
        },
      },
    );
  });

  it('aísla los registros entre empresas', async () => {
    const tenantBToken = await h.tokenFor({
      tenantId: h.tenantB.tenantId,
      userId: h.tenantB.userId,
    });
    const listB = await expectStatus(
      h,
      'GET',
      '/v1/tenant/sst/management-records',
      200,
      { token: tenantBToken },
    );
    expect(listB.body.items).toHaveLength(0);

    await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/sst/management-records/${recordId}`,
      404,
      { token: tenantBToken, body: { status: 'completed' } },
    );
    await expectStatus(
      h,
      'DELETE',
      `/v1/tenant/sst/management-records/${recordId}`,
      404,
      { token: tenantBToken },
    );
  });

  it('el soporte genérico alimenta la mejora sin sustituir el plan anual', async () => {
    const updated = await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/sst/management-records/${recordId}`,
      200,
      {
        token: adminToken,
        body: {
          status: 'completed',
          evidence_path: `${h.tenantA.tenantId}/management/plan-${suffix}.pdf`,
          evidence_name: 'plan-anual.pdf',
          signed_date: dateOffset(-3),
        },
      },
    );
    expect(updated.body.id).toBe(recordId);

    const list = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/management-records?standard_code=2.4.1`,
      200,
      { token: adminToken },
    );
    expect(list.body.items[0]).toMatchObject({
      status: 'completed',
      progress: 100,
      evidence_name: 'plan-anual.pdf',
    });

    const year = colombiaYear();
    const assessment = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/self-assessment?year=${year}`,
      200,
      { token: adminToken },
    );
    expect(assessment.body.assessment.standard_set).toBe('large_60');

    const recalculated = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/self-assessment/recalculate',
      200,
      { token: adminToken, body: { year } },
    );
    const byCode = new Map(
      recalculated.body.items.map((item: { code: string }) => [
        item.code,
        item,
      ]),
    );
    expect(byCode.get('2.4.1')).toMatchObject({
      status: 'non_compliant',
      source: 'auto',
    });
    expect(byCode.get('7.1.4')).toMatchObject({
      status: 'compliant',
      source: 'auto',
    });
  });

  it('elimina el registro y deja de justificar la acción de mejora', async () => {
    await expectStatus(
      h,
      'DELETE',
      `/v1/tenant/sst/management-records/${recordId}`,
      200,
      { token: adminToken },
    );

    const list = await expectStatus(
      h,
      'GET',
      '/v1/tenant/sst/management-records',
      200,
      { token: adminToken },
    );
    expect(list.body.items).toHaveLength(0);

    const year = colombiaYear();
    const recalculated = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/self-assessment/recalculate',
      200,
      { token: adminToken, body: { year } },
    );
    const item = recalculated.body.items.find(
      (row: { code: string }) => row.code === '7.1.4',
    );
    expect(item).toMatchObject({ status: 'non_compliant', source: 'auto' });
  });

  it('registra una investigación AT/EL con metadatos y la expone por estándar', async () => {
    const created = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/management-records',
      201,
      {
        token: adminToken,
        body: {
          record_type: 'atel',
          standard_codes: ['3.2.1', '3.2.2'],
          title: `Investigación AT ${suffix}`,
          description: 'Caída en área administrativa con lesión leve.',
          site_id: h.tenantA.siteId,
          responsible_employee_id: employeeId,
          start_date: dateOffset(-5),
          due_date: dateOffset(10),
          status: 'completed',
          progress: 100,
          signed_date: dateOffset(-1),
          metadata: {
            event_type: 'AT',
            arl_report_number: `ARL-${suffix}`,
            causes: 'Piso húmedo sin señalización.',
            actions: 'Señalizar y ajustar la rutina de limpieza.',
            copasst: 'Sí',
            investigation_date: dateOffset(-2),
            severity: 'Leve',
            lost_days: 3,
          },
        },
      },
    );

    const list = await expectStatus(
      h,
      'GET',
      '/v1/tenant/sst/management-records?record_type=atel&standard_code=3.2.2',
      200,
      { token: adminToken },
    );
    expect(list.body.items).toHaveLength(1);
    expect(list.body.items[0]).toMatchObject({
      id: created.body.id,
      record_type: 'atel',
      standard_codes: ['3.2.1', '3.2.2'],
      employee_name: expect.stringContaining('Marta'),
      metadata: {
        event_type: 'AT',
        arl_report_number: `ARL-${suffix}`,
        copasst: 'Sí',
        severity: 'Leve',
        lost_days: 3,
      },
    });

    await expectStatus(
      h,
      'DELETE',
      `/v1/tenant/sst/management-records/${created.body.id}`,
      200,
      { token: adminToken },
    );
  });

  it('el SVE conserva el año de inscripción aunque el control sea posterior', async () => {
    const year = colombiaYear();
    const endpoint = '/v1/tenant/sst/management-records';
    const created = await expectStatus(h, 'POST', endpoint, 201, {
      token: adminToken, body: {
        record_type: 'otro', standard_codes: ['3.1.4'], title: 'Seguimiento SVE',
        start_date: `${year}-02-01`, due_date: `${year + 1}-02-01`,
        metadata: { sve: true, sve_program: 'visual' },
      },
    });
    const id = created.body.id;
    const find = async (y: number) => {
      const list = await expectStatus(h, 'GET', `${endpoint}?record_type=otro&year=${y}`, 200,
        { token: adminToken });
      return list.body.items.find((r: { id: string }) => r.id === id);
    };
    expect(await find(year)).toMatchObject({ year, metadata: { year } });
    expect(await find(year + 1)).toBeUndefined();
    await expectStatus(h, 'PATCH', `${endpoint}/${id}`, 200, {
      token: adminToken, body: {
        due_date: `${year + 2}-03-01`, metadata: { sve: true, sve_program: 'visual' },
      },
    });
    expect(await find(year)).toMatchObject({ year, metadata: { year } });
    expect(await find(year + 2)).toBeUndefined();
    await expectStatus(h, 'PATCH', `${endpoint}/${id}`, 400, {
      token: adminToken, body: { metadata: { year, sve_year: year + 1 } },
    });
    await expectStatus(h, 'DELETE', `${endpoint}/${id}`, 200, { token: adminToken });
  });

  it('la ficha del trabajador y el SVE mantienen la misma vigencia tras reprogramar', async () => {
    const year = colombiaYear();
    const path = '/v1/tenant/sst/management-records';
    const created = await expectStatus(h, 'POST', path, 201, {
      token: adminToken, body: {
        record_type: 'otro', standard_codes: ['3.1.4'], title: 'Caso de vigencia SVE',
        responsible_employee_id: employeeId, start_date: `${year}-04-01`, status: 'in_progress',
        metadata: { sve: true, sve_program: 'visual', employee_id: employeeId, year },
      },
    });
    const { id } = created.body;
    try {
      await expectStatus(h, 'PATCH', `${path}/${id}`, 200, {
        token: adminToken, body: { start_date: `${year + 1}-02-01`, due_date: `${year + 1}-02-20` },
      });
      const read = async (y: number) => (await expectStatus(h, 'GET',
        `/v1/tenant/sst/workers/${employeeId}/occupational-health?view=year&year=${y}`,
        200, { token: adminToken })).body;
      const coverage = await expectStatus(h, 'GET', `/v1/tenant/sst/surveillance-coverage/${year}`, 200,
        { token: adminToken });
      expect(coverage.body.year).toBe(year);
      const initial = await read(year);
      expect(initial.sve.records).toMatchObject([{ id, sve_year: year }]);
      expect(initial.summary.sve_active).toBe(1);
      const following = await read(year + 1);
      expect(following.sve.records).toHaveLength(0);
      expect(following.summary.sve_active).toBe(0);
      expect(following.views.history.sve.total).toBe(1);
      await expect(h.superuser.query(
        `UPDATE sst.management_records SET metadata = metadata || jsonb_build_object('sve_year', $2::int)
          WHERE id=$1`, [id, year + 1],
      )).rejects.toMatchObject({ code: '23514', constraint: 'sst_sve_consistent_year' });
    } finally {
      await expectStatus(h, 'DELETE', `${path}/${id}`, 200, { token: adminToken });
    }
  });

  it('solo una de dos altas SVE simultáneas crea la inscripción y permite reingreso tras retirar', async () => {
    const year = colombiaYear();
    const path = '/v1/tenant/sst/management-records';
    const enroll = () => h.call('POST', path, {
      token: adminToken,
      body: {
        record_type: 'otro', standard_codes: ['3.1.4'], title: 'Inscripción SVE',
        responsible_employee_id: employeeId, start_date: `${year}-01-01`,
        metadata: { sve: true, sve_program: 'visual', employee_id: employeeId, year },
      },
    });
    const results = await Promise.all([enroll(), enroll()]);
    expect(results.map(r => r.statusCode).sort()).toEqual([201, 409]);
    expect(results.find(r => r.statusCode === 409)?.body.error.code).toBe('sve_already_enrolled');
    const first = results.find(r => r.statusCode === 201)!.body.id;
    const remove = (id: string) => expectStatus(h, 'DELETE', `${path}/${id}`, 200, { token: adminToken });
    await remove(first);
    const second = await enroll();
    expect(second.statusCode).toBe(201);
    expect(second.body.id).not.toBe(first);
    await remove(second.body.id);
  });
});
