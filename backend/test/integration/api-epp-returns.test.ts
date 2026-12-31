import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createApiHarness,
  expectStatus,
  type ApiHarness,
} from './api-harness.js';

const RUN = process.env.RUN_DB_INTEGRATION === '1';
const describeDb = RUN ? describe : describe.skip;

describeDb('integración HTTP: devolución de EPP uniforme y paz y salvo SST', () => {
  let h: ApiHarness;
  let token: string;
  let employeeId: string;
  let eppId: string;

  beforeAll(async () => {
    h = await createApiHarness();
    token = await h.tokenFor();
    employeeId = crypto.randomUUID();
    await h.superuser.query(
      `INSERT INTO hr.employees
         (id, tenant_id, site_id, document_type, document_number,
          first_name, last_name, employment_status, termination_date,
          termination_reason)
       VALUES ($1, $2, $3, 'CC', $4, 'Ana', 'Retorno', 'terminated',
               (now() AT TIME ZONE 'America/Bogota')::date, 'Terminación de contrato')`,
      [
        employeeId,
        h.tenantA.tenantId,
        h.tenantA.siteId,
        `RET-${Date.now()}`,
      ],
    );
    const catalog = await h.superuser.query<{ id: string }>(
      `SELECT id FROM sst.epp_catalog
        WHERE tenant_id = $1 AND code = 'EPP-OVEROL' AND is_returnable`,
      [h.tenantA.tenantId],
    );
    if (catalog.rows[0]) {
      eppId = catalog.rows[0].id;
    } else {
      const created = await h.superuser.query<{ id: string }>(
        `INSERT INTO sst.epp_catalog
           (tenant_id, code, name, category, unit, is_returnable)
         VALUES ($1, 'EPP-OVEROL-TEST', 'Overol de prueba', 'cuerpo',
                 'unidad', true)
         RETURNING id`,
        [h.tenantA.tenantId],
      );
      eppId = created.rows[0]!.id;
    }
    const delivery = await h.superuser.query<{ id: string }>(
      `INSERT INTO sst.epp_deliveries
         (tenant_id, employee_id, site_id, delivered_by, status,
          idempotency_key, checklist_completed, emo_acknowledged,
          delivery_reason)
       VALUES ($1, $2, $3, $4, 'completada', $5, true, true, 'dotacion')
       RETURNING id`,
      [
        h.tenantA.tenantId,
        employeeId,
        h.tenantA.siteId,
        h.tenantA.userId,
        `returns-${Date.now()}`,
      ],
    );
    await h.superuser.query(
      `INSERT INTO sst.epp_delivery_items
         (tenant_id, delivery_id, epp_id, quantity, unit_cost)
       VALUES ($1, $2, $3, 1, 0)`,
      [h.tenantA.tenantId, delivery.rows[0]!.id, eppId],
    );
  });

  afterAll(async () => {
    await h.close();
  });

  it('bloquea el paz y salvo hasta devolver el uniforme y luego lo emite', async () => {
    const before = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/epp/returns/context/${employeeId}`,
      200,
      { token },
    );
    expect(before.body.outstanding).toHaveLength(1);
    expect(before.body.outstanding[0].pending_quantity).toBe(1);
    expect(before.body.can_issue_clearance).toBe(false);

    const blocked = await expectStatus(
      h,
      'POST',
      `/v1/tenant/sst/epp/returns/clearance/${employeeId}`,
      409,
      { token, body: {} },
    );
    expect(blocked.body.error.code).toBe('conflict');

    for (const returned_at of ['2999-01-01', '2026-02-30']) {
      await expectStatus(h, 'POST', '/v1/tenant/sst/epp/returns', 400, {
        token, body: {
          employee_id: employeeId, returned_at,
          items: [{ epp_id: eppId, quantity: 1, condition: 'bueno' }],
        },
      });
    }
    const returned = await expectStatus(
      h,
      'POST',
      '/v1/tenant/sst/epp/returns',
      201,
      {
        token,
        body: {
          employee_id: employeeId,
          notes: 'Devolución de prueba',
          items: [{ epp_id: eppId, quantity: 1, condition: 'bueno' }],
        },
      },
    );
    expect(returned.body.id).toBeTruthy();

    const after = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/epp/returns/context/${employeeId}`,
      200,
      { token },
    );
    expect(after.body.outstanding).toHaveLength(0);
    expect(after.body.returns).toHaveLength(1);
    expect(after.body.can_issue_clearance).toBe(true);

    const clearance = await expectStatus(
      h,
      'POST',
      `/v1/tenant/sst/epp/returns/clearance/${employeeId}`,
      201,
      {
        token,
        body: { observations: 'Certificado de prueba' },
      },
    );
    expect(clearance.body.certificate_number).toMatch(/^PYS-\d{4}-\d{5}$/);
    expect(clearance.body.certificate_hash).toMatch(/^[a-f0-9]{64}$/);
    expect(clearance.body.certificate_html).toContain('PAZ Y SALVO SST');

    const final = await expectStatus(
      h,
      'GET',
      `/v1/tenant/sst/epp/returns/context/${employeeId}`,
      200,
      { token },
    );
    expect(final.body.clearance.certificate_number).toBe(
      clearance.body.certificate_number,
    );
    expect(final.body.clearance.issued_at).toBe(clearance.body.issued_at);
    expect(final.body.can_issue_clearance).toBe(false);
    await expectStatus(h, 'POST', `/v1/tenant/sst/epp/returns/clearance/${employeeId}`, 409,
      { token, body: {} });
  });

  it('no habilita ni emite el paz y salvo de un retiro futuro', async () => {
    const futureId = crypto.randomUUID();
    await h.superuser.query(
      `INSERT INTO hr.employees
        (id, tenant_id, site_id, document_type, document_number, first_name,
         last_name, employment_status, termination_date, termination_reason)
       VALUES ($1,$2,$3,'CC',$4,'Prueba','Futuro','terminated',
               (now() AT TIME ZONE 'America/Bogota')::date + 1, 'Retiro programado')`,
      [futureId, h.tenantA.tenantId, h.tenantA.siteId, `FUT-${Date.now()}`],
    );
    const base = '/v1/tenant/sst/epp/returns';
    const state = await expectStatus(h, 'GET', `${base}/context/${futureId}`, 200, { token });
    expect(state.body.can_issue_clearance).toBe(false);
    await expectStatus(h, 'POST', `${base}/clearance/${futureId}`, 409, { token, body: {} });
  });
});
