import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApiHarness, type ApiHarness } from './api-harness.js';

const RUN = process.env.RUN_DB_INTEGRATION === '1';
const describeDb = RUN ? describe : describe.skip;

describeDb('integración HTTP: nómina', () => {
  let h: ApiHarness;
  let token: string;
  let employeeId: string;
  let periodId: string;

  beforeAll(async () => {
    h = await createApiHarness();
    token = await h.tokenFor({
      tenantId: h.tenantA.tenantId,
      userId: h.tenantA.userId,
    });

    const employee = await h.superuser.query<{ id: string }>(
      `INSERT INTO hr.employees
         (tenant_id, site_id, document_type, document_number, first_name,
          last_name, employment_status, hire_date)
       VALUES ($1,$2,'CC',$3,'Payroll','Test','active','2026-01-01')
       RETURNING id`,
      [h.tenantA.tenantId, h.tenantA.siteId, `PAY-${Date.now()}`],
    );
    employeeId = employee.rows[0]!.id;

    await h.superuser.query(
      `INSERT INTO hr.contracts
         (tenant_id, employee_id, site_id, contract_number, contract_type,
          contract_type_code, start_date, base_salary_cop, status)
       VALUES ($1,$2,$3,$4,'indefinido','indefinido','2026-01-01',1750905,'active')`,
      [
        h.tenantA.tenantId,
        employeeId,
        h.tenantA.siteId,
        `PAY-CT-${Date.now()}`,
      ],
    );
  });

  afterAll(async () => {
    await h.close();
  });

  it('crea el periodo, calcula, aprueba y reabre la nómina', async () => {
    const settings = await h.call('GET', '/v1/tenant/nm/payroll/settings?year=2026', {
      token,
    });
    expect(settings.statusCode).toBe(200);
    expect(settings.body.settings.smmlv).toBeGreaterThan(0);

    const concepts = await h.call('GET', '/v1/tenant/nm/payroll/concepts', {
      token,
    });
    expect(concepts.statusCode).toBe(200);
    expect(concepts.body.items.length).toBeGreaterThanOrEqual(20);

    const conceptCode = `TEST_BONO_${Date.now()}`;
    const createdConcept = await h.call(
      'POST',
      '/v1/tenant/nm/payroll/concepts',
      {
        token,
        body: {
          code: conceptCode,
          name: 'Bono de prueba',
          concept_type: 'earning',
          formula_type: 'fixed',
          amount: 100_000,
          is_ibc: false,
        },
      },
    );
    expect(createdConcept.statusCode).toBe(201);
    const disabledConcept = await h.call(
      'PATCH',
      `/v1/tenant/nm/payroll/concepts/${createdConcept.body.id}`,
      { token, body: { is_active: false } },
    );
    expect(disabledConcept.statusCode).toBe(200);

    const created = await h.call('POST', '/v1/tenant/nm/payroll/periods', {
      token,
      body: { year: 2026, month: 11 },
    });
    expect(created.statusCode).toBe(201);
    periodId = created.body.id;

    const calculated = await h.call(
      'POST',
      `/v1/tenant/nm/payroll/periods/${periodId}/calculate`,
      { token, body: {} },
    );
    expect(calculated.statusCode).toBe(200);
    expect(calculated.body.totals.employees).toBeGreaterThanOrEqual(1);
    expect(calculated.body.totals.net_pay).toBeGreaterThan(0);

    const detail = await h.call(
      'GET',
      `/v1/tenant/nm/payroll/periods/${periodId}`,
      { token },
    );
    expect(detail.statusCode).toBe(200);
    const item = detail.body.items.find(
      (row: { employee_id: string }) => row.employee_id === employeeId,
    );
    expect(item).toBeTruthy();
    expect(item.salary_base).toBe(1_750_905);
    expect(item.ibc).toBe(1_750_905);
    expect(item.total_earnings).toBe(1_750_905);
    expect(item.total_deductions).toBe(140_072.4);
    expect(item.net_pay).toBe(1_610_832.6);
    expect(item.total_employer_contributions).toBeGreaterThan(0);
    expect(item.total_provisions).toBeGreaterThan(0);
    expect(
      detail.body.lines.some(
        (line: { item_id: string; concept_code: string }) =>
          line.item_id === item.id && line.concept_code === 'DED_SALUD',
      ),
    ).toBe(true);

    const adjustment = await h.call(
      'POST',
      `/v1/tenant/nm/payroll/periods/${periodId}/adjustments`,
      {
        token,
        body: {
          employee_id: employeeId,
          concept_code: 'OTROS_DEVENGOS',
          amount: 50_000,
          reason: 'Bono de prueba de integración',
        },
      },
    );
    expect(adjustment.statusCode).toBe(201);
    const pendingDetail = await h.call(
      'GET',
      `/v1/tenant/nm/payroll/periods/${periodId}`,
      { token },
    );
    expect(pendingDetail.body.period).toMatchObject({
      status: 'draft', calculated_at: null, reviewed_at: null, totals: {},
    });
    expect(pendingDetail.body.items).toEqual([]);
    expect(pendingDetail.body.lines).toEqual([]);
    const prematureApproval = await h.call(
      'POST',
      `/v1/tenant/nm/payroll/periods/${periodId}/approve`,
      { token, body: {} },
    );
    expect(prematureApproval.statusCode).toBe(409);

    const recalculatedWithAdjustment = await h.call(
      'POST',
      `/v1/tenant/nm/payroll/periods/${periodId}/calculate`,
      { token, body: {} },
    );
    expect(recalculatedWithAdjustment.statusCode).toBe(200);
    const adjustedDetail = await h.call(
      'GET',
      `/v1/tenant/nm/payroll/periods/${periodId}`,
      { token },
    );
    const adjustedItem = adjustedDetail.body.items.find(
      (row: { employee_id: string }) => row.employee_id === employeeId,
    );
    expect(adjustedItem.total_earnings).toBe(1_800_905);
    expect(adjustedItem.net_pay).toBe(1_660_832.6);

    await h.superuser.query(
      `UPDATE hr.contracts
          SET base_salary_cop = 1800000, updated_at = now()
        WHERE employee_id = $1 AND status = 'active'`,
      [employeeId],
    );
    const staleApprove = await h.call(
      'POST',
      `/v1/tenant/nm/payroll/periods/${periodId}/approve`,
      { token, body: {} },
    );
    expect(staleApprove.statusCode).toBe(409);
    const staleDetail = await h.call(
      'GET',
      `/v1/tenant/nm/payroll/periods/${periodId}`,
      { token },
    );
    expect(staleDetail.body.period.status).toBe('draft');

    const recalculated = await h.call(
      'POST',
      `/v1/tenant/nm/payroll/periods/${periodId}/calculate`,
      { token, body: {} },
    );
    expect(recalculated.statusCode).toBe(200);

    const approved = await h.call(
      'POST',
      `/v1/tenant/nm/payroll/periods/${periodId}/approve`,
      { token, body: {} },
    );
    expect(approved.statusCode).toBe(200);
    expect(approved.body.status).toBe('approved');

    const approvedDetail = await h.call(
      'GET',
      `/v1/tenant/nm/payroll/periods/${periodId}`,
      { token },
    );
    expect(approvedDetail.body.period.snapshot).toBeTruthy();

    const paid = await h.call(
      'POST',
      `/v1/tenant/nm/payroll/periods/${periodId}/pay`,
      { token, body: {} },
    );
    expect(paid.statusCode).toBe(200);
    expect(paid.body.status).toBe('paid');

    const closed = await h.call(
      'POST',
      `/v1/tenant/nm/payroll/periods/${periodId}/close`,
      { token, body: {} },
    );
    expect(closed.statusCode).toBe(200);
    expect(closed.body.status).toBe('closed');

    const reopened = await h.call(
      'POST',
      `/v1/tenant/nm/payroll/periods/${periodId}/reopen`,
      {
        token,
        body: { reason: 'Corrección de prueba de integración' },
      },
    );
    expect(reopened.statusCode).toBe(200);
    expect(reopened.body.status).toBe('calculated');
  });

  it('aísla la nómina entre empresas', async () => {
    const otherToken = await h.tokenFor({
      tenantId: h.tenantB.tenantId,
      userId: h.tenantB.userId,
    });
    const other = await h.call(
      'GET',
      `/v1/tenant/nm/payroll/periods/${periodId}`,
      { token: otherToken },
    );
    expect([403, 404]).toContain(other.statusCode);
  });
});
