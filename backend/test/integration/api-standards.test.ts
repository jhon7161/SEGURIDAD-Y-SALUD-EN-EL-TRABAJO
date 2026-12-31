import { evidenceFiles } from './storage-fixture.js';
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

describeDb('integración HTTP: responsables y evidencias de estándares SST', () => {
  let h: ApiHarness;
  const files = evidenceFiles();
  let adminToken: string;
  let employeeId: string;
  let responsibilityId: string;
  let evidenceId: string;
  let policyEvidenceId: string;
  const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;

  beforeAll(async () => {
    h = await createApiHarness();
    adminToken = await h.tokenFor();
    // El set completo exige plan premium y un perfil de riesgo alto.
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
    try { await files.cleanup(); } finally { await h.close(); }
  });

  it('crea el colaborador que recibirá las responsabilidades', async () => {
    const employee = await expectStatus(
      h,
      'POST',
      '/v1/tenant/employees',
      201,
      {
        token: adminToken,
        body: {
          site_id: h.tenantA.siteId,
          first_name: 'Laura',
          last_name: `Estándares ${suffix}`,
          document_type: 'CC',
          document_number: `EST${suffix}`,
          hire_date: dateOffset(-10),
        },
      },
    );
    employeeId = employee.body.id;
    expect(employeeId).toBeTruthy();
  });

  it('registra responsable SST, gerente, trabajadores y por estándar', async () => {
    const sst = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/responsibilities',
      201,
      {
        token: adminToken,
        body: {
          audience: 'sst_responsible',
          employee_id: employeeId,
          responsibility:
            'Implementar y mantener el SG-SST y rendir cuentas anualmente.',
          evidence_path: `test/${suffix}/acta-designacion.pdf`,
          signed_date: dateOffset(0),
          designation: {
            year: colombiaYear(),
            full_name: `Laura Estándares ${suffix}`,
            document_number: `EST${suffix}`,
            position_name: 'Responsable SST',
            license_number: `LIC-${suffix}`,
            license_expires_at: dateOffset(365),
            license_file_path: `test/${suffix}/licencia-sst.pdf`,
            course_date: dateOffset(-30),
            course_expires_at: dateOffset(365),
            course_file_path: `test/${suffix}/curso-50-horas.pdf`,
            notes: 'Designación creada por la prueba de integración.',
          },
        },
      },
    );
    responsibilityId = sst.body.id;

    await expectStatus(h, 'POST', '/v1/tenant/sst/responsibilities', 201, {
      token: adminToken,
      body: {
        audience: 'manager',
        employee_id: employeeId,
        responsibility:
          'Aprobar los recursos y revisar el desempeño anual del SG-SST.',
      },
    });

    await expectStatus(h, 'POST', '/v1/tenant/sst/responsibilities', 201, {
      token: adminToken,
      body: {
        audience: 'all_workers',
        responsibility:
          'Cumplir las normas, reportar actos inseguros y usar los EPP.',
      },
    });

    const perStandard = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/responsibilities',
      201,
      {
        token: adminToken,
        body: {
          audience: 'standard',
          standard_code: '1.1.2',
          employee_id: employeeId,
          responsibility:
            'Mantener actualizada la matriz de responsabilidades y divulgarla.',
        },
      },
    );
    expect(perStandard.body.id).toBeTruthy();

    const list = await expectStatus(
      h,
      'GET',
      '/v1/tenant/sst/responsibilities',
      200,
      { token: adminToken },
    );
    expect(list.body.items).toHaveLength(4);
    expect(
      list.body.items.find(
        (item: { id: string }) => item.id === responsibilityId,
      ),
    ).toMatchObject({
      audience: 'sst_responsible',
      employee_name: expect.stringContaining('Laura'),
      document_number: `EST${suffix}`,
    });

    const filtered = await expectStatus(
      h,
      'GET',
      '/v1/tenant/sst/responsibilities?standard_code=1.1.2',
      200,
      { token: adminToken },
    );
    expect(filtered.body.items).toHaveLength(1);
    expect(filtered.body.items[0].audience).toBe('standard');
  });

  it('exige el código cuando la responsabilidad es por estándar', async () => {
    await expectStatus(h, 'POST', '/v1/tenant/sst/responsibilities', 400, {
      token: adminToken,
      body: {
        audience: 'standard',
        employee_id: employeeId,
        responsibility: 'Responsabilidad sin estándar asociado.',
      },
    });

    await expectStatus(h, 'POST', '/v1/tenant/sst/responsibilities', 400, {
      token: adminToken,
      body: {
        audience: 'standard',
        standard_code: '9.9.9',
        employee_id: employeeId,
        responsibility: 'Responsabilidad con estándar inexistente.',
      },
    });
  });

  it('aísla las responsabilidades entre empresas', async () => {
    const tenantBToken = await h.tokenFor({
      tenantId: h.tenantB.tenantId,
      userId: h.tenantB.userId,
    });
    const listB = await expectStatus(
      h,
      'GET',
      '/v1/tenant/sst/responsibilities',
      200,
      { token: tenantBToken },
    );
    expect(listB.body.items).toHaveLength(0);

    await expectStatus(
      h,
      'DELETE',
      `/v1/tenant/sst/responsibilities/${responsibilityId}`,
      404,
      { token: tenantBToken },
    );

    await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/sst/responsibilities/${responsibilityId}`,
      404,
      {
        token: tenantBToken,
        body: { responsibility: 'Intento de cambio entre empresas.' },
      },
    );
  });

  it('carga evidencias firmadas y las filtra por estándar', async () => {
    const evidence = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/standard-evidence',
      201,
      {
        token: adminToken,
        body: {
          standard_code: '1.1.1',
          title: 'Acto de designación del responsable SST',
          entity_name: 'Asamblea de socios',
          file_path: await files.upload(`${h.tenantA.tenantId}/standards/1.1.1-${suffix}.pdf`),
          file_name: 'acto-designacion.pdf',
          signed_date: dateOffset(0),
        },
      },
    );
    evidenceId = evidence.body.id;

    const policy = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/standard-evidence',
      201,
      {
        token: adminToken,
        body: {
          standard_code: '2.1.1',
          title: 'Política SST firmada',
          file_path: await files.upload(`${h.tenantA.tenantId}/standards/2.1.1-${suffix}.pdf`),
          file_name: 'politica.pdf',
          signed_date: dateOffset(0),
        },
      },
    );
    policyEvidenceId = policy.body.id;

    await expectStatus(h, 'POST', '/v1/tenant/sst/standard-evidence', 201, {
      token: adminToken,
      body: {
        standard_code: '1.1.2',
        title: 'Matriz de responsabilidades SST firmada',
        file_path: await files.upload(`${h.tenantA.tenantId}/standards/1.1.2-${suffix}.pdf`),
        file_name: 'matriz-responsabilidades.pdf',
        signed_date: dateOffset(0),
      },
    });

    const filtered = await expectStatus(
      h,
      'GET',
      '/v1/tenant/sst/standard-evidence?standard_code=1.1.1',
      200,
      { token: adminToken },
    );
    expect(filtered.body.items).toHaveLength(1);
    expect(filtered.body.items[0]).toMatchObject({
      id: evidenceId,
      standard_code: '1.1.1',
      entity_name: 'Asamblea de socios',
    });

    const tenantBToken = await h.tokenFor({
      tenantId: h.tenantB.tenantId,
      userId: h.tenantB.userId,
    });
    const listB = await expectStatus(
      h,
      'GET',
      '/v1/tenant/sst/standard-evidence',
      200,
      { token: tenantBToken },
    );
    expect(listB.body.items).toHaveLength(0);

    await expectStatus(
      h,
      'DELETE',
      `/v1/tenant/sst/standard-evidence/${evidenceId}`,
      404,
      { token: tenantBToken },
    );
  });

  it('la autoevaluación detecta responsables y evidencias automáticamente', async () => {
    const year = colombiaYear();
    const assessment = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/self-assessment?year=${year}`,
      200,
      { token: adminToken },
    );
    expect(assessment.body.assessment.standard_set).toBe('large_60');
    expect(assessment.body.items.length).toBe(60);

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
    expect(byCode.get('1.1.1')).toMatchObject({
      status: 'compliant',
      source: 'auto',
    });
    expect(byCode.get('1.1.2')).toMatchObject({
      status: 'compliant',
      source: 'auto',
    });
    // Un archivo aislado no sustituye la publicación de la política.
    expect(byCode.get('2.1.1')).toMatchObject({
      status: 'non_compliant',
      source: 'auto',
    });
    await expectStatus(h, 'PUT', `/v1/tenant/sst/standards/2.1.1/record?year=${year}`, 200, {
      token: adminToken,
      body: { payload: { policy_summary: 'Borrador privado' }, status: 'in_progress' },
    });
    const draft = await expectStatus(h, 'GET', '/v1/tenant/sst/policies/current', 200, { token: adminToken });
    expect(draft.body.policy.exists).toBe(false);
    await expectStatus(h, 'POST', '/v1/tenant/sst/policies/acknowledge', 404, {
      token: adminToken, body: {},
    });
    const beforePublication = await expectStatus(
      h, 'POST', '/v1/tenant/sst/self-assessment/recalculate', 200,
      { token: adminToken, body: { year } },
    );
    expect(beforePublication.body.items.find((row: { code: string }) => row.code === '2.1.1')).toMatchObject({
      status: 'non_compliant', source: 'auto', manual_override: false,
    });
    const publication = await expectStatus(h, 'POST', '/v1/tenant/sst/policies/publish', 201, {
      token: adminToken,
      body: {
        payload: {
          policy_date: dateOffset(0),
          signed_by: 'Gerencia de prueba',
          communication_date: dateOffset(0),
          review_date: dateOffset(180),
          policy_summary: 'Política SST de la empresa de prueba',
        },
        summary: 'Política SST de la empresa de prueba',
      },
    });
    await expectStatus(h, 'PUT', `/v1/tenant/sst/standards/2.1.1/record?year=${year}`, 200, {
      token: adminToken,
      body: { payload: { policy_summary: 'Borrador de la próxima edición' }, status: 'in_progress' },
    });
    const current = await expectStatus(h, 'GET', '/v1/tenant/sst/policies/current', 200, { token: adminToken });
    expect(current.body.policy.summary).toBe('Política SST de la empresa de prueba');
    const receipt = await expectStatus(h, 'POST', '/v1/tenant/sst/policies/acknowledge', 201, {
      token: adminToken, body: {},
    });
    expect(receipt.body.policy_version).toBe(publication.body.version);
    const published = await expectStatus(
      h, 'POST', '/v1/tenant/sst/self-assessment/recalculate', 200,
      { token: adminToken, body: { year } },
    );
    expect(published.body.items.find((row: { code: string }) => row.code === '2.1.1')).toMatchObject({
      status: 'compliant',
      source: 'auto',
    });
    // El set grande también incluye custodia de historias clínicas.
    expect(byCode.get('3.1.5')).toMatchObject({ status: 'non_compliant' });
  });

  it('retira el responsable, conserva historial y elimina evidencia', async () => {
    // La designación vigente no se borra: se retira para conservar el periodo.
    await expectStatus(
      h,
      'DELETE',
      `/v1/tenant/sst/responsibilities/${responsibilityId}`,
      409,
      { token: adminToken },
    );

    await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/sst/responsibilities/${responsibilityId}`,
      200,
      {
        token: adminToken,
        body: {
          retirement: {
            year: colombiaYear(),
            end_date: dateOffset(0),
            reason: 'Cambio de responsable',
            notes: 'Retiro creado por la prueba de integración.',
          },
        },
      },
    );

    const responsibilities = await expectStatus(
      h,
      'GET',
      '/v1/tenant/sst/responsibilities',
      200,
      { token: adminToken },
    );
    const retired = responsibilities.body.items.find(
      (item: { id: string }) => item.id === responsibilityId,
    );
    expect(retired).toMatchObject({ status: 'inactive' });
    expect(retired.end_date).toBe(dateOffset(0));

    await expectStatus(
      h,
      'DELETE',
      `/v1/tenant/sst/standard-evidence/${evidenceId}`,
      200,
      { token: adminToken },
    );

    const evidence = await expectStatus(
      h,
      'GET',
      '/v1/tenant/sst/standard-evidence',
      200,
      { token: adminToken },
    );
    const ids = evidence.body.items.map((item: { id: string }) => item.id);
    expect(ids).not.toContain(evidenceId);
    expect(ids).toContain(policyEvidenceId);
  });
});
