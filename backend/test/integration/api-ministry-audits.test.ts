import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createApiHarness,
  expectStatus,
  type ApiHarness,
} from './api-harness.js';
import { PLATFORM_ADMIN_ID } from './helpers.js';

const RUN = process.env.RUN_DB_INTEGRATION === '1';
const describeDb = RUN ? describe : describe.skip;

describeDb('integración HTTP: auditoría del Ministerio del Trabajo', () => {
  let h: ApiHarness;
  let adminToken: string;
  let auditorToken: string;
  let auditId: string;
  const year = new Date().getUTCFullYear();
  const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;

  beforeAll(async () => {
    h = await createApiHarness({ planCode: 'premium' });
    adminToken = await h.tokenFor();
    await h.superuser.query(
      `UPDATE sst.tenant_profiles
          SET risk_level = 'V', worker_count = 25,
              standard_set = 'large_60', applicable_standard_count = 60,
              rationale = 'Fixture de auditoría Ministerio'
        WHERE tenant_id = $1`,
      [h.tenantA.tenantId],
    );
    await h.superuser.query('SELECT app.refresh_tenant_standards($1)', [
      h.tenantA.tenantId,
    ]);

    const auditorRole = await h.superuser.query<{ id: string }>(
      `SELECT id FROM core.roles
        WHERE tenant_id IS NULL AND code = 'auditor' AND deleted_at IS NULL
        LIMIT 1`,
    );
    const auditorUserId = crypto.randomUUID();
    const email = `auditor-${suffix}@example.com`;
    await h.superuser.query(
      `INSERT INTO auth.users (id, email, encrypted_password)
       VALUES ($1, $2, '')`,
      [auditorUserId, email],
    );
    const membership = await h.superuser.query<{ id: string }>(
      `INSERT INTO core.memberships (tenant_id, user_id, email, full_name, status)
       VALUES ($1, $2, $3, 'Auditor Ministerio', 'active')
       RETURNING id`,
      [h.tenantA.tenantId, auditorUserId, email],
    );
    await h.superuser.query('BEGIN');
    await h.superuser.query('SELECT app.set_platform_context($1, $2)', [
      PLATFORM_ADMIN_ID,
      'itest-ministry-auditor',
    ]);
    try {
      await h.superuser.query(
        `INSERT INTO core.membership_roles (tenant_id, membership_id, role_id, site_id)
         VALUES ($1, $2, $3, NULL)`,
        [h.tenantA.tenantId, membership.rows[0]!.id, auditorRole.rows[0]!.id],
      );
    } finally {
      await h.superuser.query('COMMIT');
    }
    auditorToken = await h.tokenFor({
      userId: auditorUserId,
      tenantId: h.tenantA.tenantId,
      permissions: ['sst.read', 'sst.audit'],
    });
  });

  afterAll(async () => {
    await h.close();
  });

  it('la empresa no puede crear auditorías sin el permiso sst.audit', async () => {
    await expectStatus(h, 'POST', '/v1/tenant/sst/audits', 403, {
      token: adminToken,
      body: {
        standard_code: '1.1.2',
        year,
        result: 'conforme',
        findings: 'Hallazgo de prueba con longitud suficiente.',
        recommendation: 'Recomendación de prueba con longitud suficiente.',
      },
    });
  });

  it('el auditor registra una evaluación y la evidencia queda en el workspace', async () => {
    const created = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/audits',
      201,
      {
        token: auditorToken,
        body: {
          standard_code: '1.1.2',
          year,
          audit_date: `${year}-01-20`,
          result: 'no_conforme',
          severity: 'alta',
          findings:
            'La matriz de responsabilidades no incluye a los jefes de área ni la fecha de comunicación.',
          recommendation:
            'Actualizar la matriz con todos los niveles, comunicarla y cargar el acta firmada antes del cierre.',
          due_date: `${year}-02-20`,
          auditor_entity: 'Ministerio del Trabajo',
        },
      },
    );
    auditId = created.body.id;
    expect(created.body).toMatchObject({
      standard_code: '1.1.2',
      result: 'no_conforme',
      severity: 'alta',
      status: 'issued',
      auditor_name: 'Auditor Ministerio',
    });

    const workspace = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/standards/1.1.2/workspace?year=${year}`,
      200,
      { token: auditorToken },
    );
    expect(workspace.body.audits).toHaveLength(1);
    expect(workspace.body.audits[0]).toMatchObject({
      id: auditId,
      recommendation: expect.stringContaining('Actualizar la matriz'),
    });

    const packageResponse = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/standards/1.1.2/ministry-package?year=${year}`,
      200,
      { token: auditorToken },
    );
    expect(packageResponse.body.audits).toHaveLength(1);
  });

  it('el panel resume conformidad y recomendaciones abiertas', async () => {
    const overview = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/audits/overview?year=${year}`,
      200,
      { token: adminToken },
    );
    expect(overview.body.summary).toMatchObject({
      total: 60,
      audited: 1,
      no_conformes: 1,
      open_recommendations: 1,
    });
    const item = overview.body.items.find(
      (entry: { code: string }) => entry.code === '1.1.2',
    );
    expect(item).toMatchObject({
      audit_count: 1,
      latest_result: 'no_conforme',
    });
  });

  it('solo el auditor que registró la evaluación puede cerrarla', async () => {
    const closed = await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/sst/audits/${auditId}`,
      200,
      {
        token: auditorToken,
        body: { status: 'closed' },
      },
    );
    expect(closed.body.status).toBe('closed');

    await expectStatus(
      h,
      'PATCH',
      `/v1/tenant/sst/audits/${auditId}`,
      403,
      {
        token: adminToken,
        body: { status: 'issued' },
      },
    );
  });

  it('el auditor no puede modificar la evidencia operativa de la empresa', async () => {
    await expectStatus(
      h,
      'PUT',
      `/v1/tenant/sst/standards/1.1.2/record?year=${year}`,
      403,
      {
        token: auditorToken,
        body: { payload: {}, status: 'in_progress' },
      },
    );
  });

  it('aísla las auditorías entre empresas', async () => {
    const tokenB = await h.tokenFor({
      tenantId: h.tenantB.tenantId,
      userId: h.tenantB.userId,
    });
    const overviewB = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/audits/overview?year=${year}`,
      200,
      { token: tokenB },
    );
    expect(
      overviewB.body.items.every(
        (entry: { audit_count: number }) => entry.audit_count === 0,
      ),
    ).toBe(true);
  });
});
