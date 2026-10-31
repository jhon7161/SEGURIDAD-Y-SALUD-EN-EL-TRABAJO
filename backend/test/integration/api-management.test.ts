import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createApiHarness,
  expectStatus,
  type ApiHarness,
} from './api-harness.js';

const RUN = process.env.RUN_DB_INTEGRATION === '1';
const describeDb = RUN ? describe : describe.skip;

function dateOffset(days: number): string {
  const now = new Date();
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

  it('completa el registro con evidencia y alimenta la autoevaluación', async () => {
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

    const year = new Date().getUTCFullYear();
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
      status: 'compliant',
      source: 'auto',
    });
    expect(byCode.get('7.1.4')).toMatchObject({
      status: 'compliant',
      source: 'auto',
    });
  });

  it('elimina el registro y deja de justificar el estándar', async () => {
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

    const year = new Date().getUTCFullYear();
    const recalculated = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/self-assessment/recalculate',
      200,
      { token: adminToken, body: { year } },
    );
    const item = recalculated.body.items.find(
      (row: { code: string }) => row.code === '2.4.1',
    );
    expect(item).toMatchObject({ status: 'non_compliant', source: 'auto' });
  });
});
