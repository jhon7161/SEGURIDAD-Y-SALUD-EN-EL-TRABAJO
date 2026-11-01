import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createApiHarness,
  expectStatus,
  linkEmployeeAccount,
  type ApiHarness,
} from './api-harness.js';

const RUN = process.env.RUN_DB_INTEGRATION === '1';
const describeDb = RUN ? describe : describe.skip;

function currentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

function nextMonth(): string {
  const date = new Date();
  date.setUTCMonth(date.getUTCMonth() + 1);
  return date.toISOString().slice(0, 7);
}

describeDb('integración HTTP: turnos y nómina propias', () => {
  let h: ApiHarness;
  let adminToken: string;
  let employeeToken: string;
  let employeeId = '';
  let colleagueId = '';
  let areaId = '';
  const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const month = currentMonth();
  const shiftDate = `${month}-15`;

  beforeAll(async () => {
    h = await createApiHarness();
    adminToken = await h.tokenFor();
    const area = await expectStatus(h, 'POST', '/v1/tenant/th/areas', 201, {
      token: adminToken,
      body: {
        site_id: h.tenantA.siteId,
        code: `TUR${suffix.slice(-6)}`,
        name: `Turnos autoservicio ${suffix}`,
      },
    });
    areaId = area.body.id;

    const employee = await expectStatus(
      h,
      'POST',
      '/v1/tenant/employees',
      201,
      {
        token: adminToken,
        body: {
          site_id: h.tenantA.siteId,
          area_id: areaId,
          first_name: 'Turnos',
          last_name: `Propios ${suffix}`,
          document_type: 'CC',
          document_number: `TUR${suffix}`,
          email: `turnos.${suffix}@example.com`,
          hire_date: new Date().toISOString().slice(0, 10),
        },
      },
    );
    employeeId = employee.body.id;
    const userId = await linkEmployeeAccount(
      h,
      employeeId,
      h.tenantA.siteId,
      `turnos-${suffix}`,
    );
    employeeToken = await h.tokenFor({
      userId,
      employeeId,
      tenantWide: false,
      permissions: [],
    });

    const colleague = await expectStatus(
      h,
      'POST',
      '/v1/tenant/employees',
      201,
      {
        token: adminToken,
        body: {
          site_id: h.tenantA.siteId,
          area_id: areaId,
          first_name: 'Compañero',
          last_name: `Área ${suffix}`,
          document_type: 'CC',
          document_number: `COL${suffix}`,
          email: `colleague.${suffix}@example.com`,
          hire_date: new Date().toISOString().slice(0, 10),
        },
      },
    );
    colleagueId = colleague.body.id;

    for (const id of [employeeId, colleagueId]) {
      await h.superuser.query(
        `INSERT INTO nm.shift_assignments
           (tenant_id, employee_id, site_id, shift_date, start_time, end_time,
            status, shift_kind, hours)
         VALUES ($1,$2,$3,$4::date,'08:00','16:00','scheduled','oficina',8)`,
        [h.tenantA.tenantId, id, h.tenantA.siteId, shiftDate],
      );
    }
  });

  afterAll(async () => {
    await h.close();
  });

  it('aplica el alcance elegido por el administrador y limita la nómina', async () => {
    const own = await expectStatus(
      h,
      'GET',
      `/v1/tenant/employees/me/shift-board?month=${nextMonth()}`,
      200,
      { token: employeeToken },
    );
    expect(own.body.scope).toBe('own_month');
    expect(own.body.can_select_month).toBe(false);
    expect(own.body.month).toBe(month);
    expect(own.body.rows).toHaveLength(1);
    expect(own.body.rows[0].employee_id).toBe(employeeId);

    await expectStatus(h, 'PATCH', '/v1/tenant/settings', 200, {
      token: adminToken,
      body: { employee_shift_board_scope: 'area_month' },
    });
    const areaMonth = await expectStatus(
      h,
      'GET',
      `/v1/tenant/employees/me/shift-board?month=${nextMonth()}`,
      200,
      { token: employeeToken },
    );
    expect(areaMonth.body.scope).toBe('area_month');
    expect(areaMonth.body.can_select_month).toBe(false);
    expect(areaMonth.body.month).toBe(month);
    const areaIds = areaMonth.body.rows.map(
      (row: { employee_id: string }) => row.employee_id,
    );
    expect(areaIds).toContain(employeeId);
    expect(areaIds).toContain(colleagueId);

    await expectStatus(h, 'PATCH', '/v1/tenant/settings', 200, {
      token: adminToken,
      body: { employee_shift_board_scope: 'area_full' },
    });
    const full = await expectStatus(
      h,
      'GET',
      `/v1/tenant/employees/me/shift-board?month=${nextMonth()}`,
      200,
      { token: employeeToken },
    );
    expect(full.body.scope).toBe('area_full');
    expect(full.body.can_select_month).toBe(true);
    expect(full.body.month).toBe(nextMonth());
    expect(full.body.rows.length).toBeGreaterThanOrEqual(2);
    const ownRow = full.body.rows.find(
      (row: { employee_id: string }) => row.employee_id === employeeId,
    );
    expect(ownRow.cells.every((cell: { code: string }) => cell.code === 'L')).toBe(
      true,
    );

    const payroll = await expectStatus(
      h,
      'GET',
      `/v1/tenant/employees/me/payroll?month=${month}`,
      200,
      { token: employeeToken },
    );
    expect(payroll.body.employee.id).toBe(employeeId);
    expect(payroll.body.totals.shifts).toBeGreaterThanOrEqual(1);

    const forbidden = await h.call(
      'GET',
      `/v1/tenant/nm/shifts/settlement?employee_id=${colleagueId}&month=${month}`,
      { token: employeeToken },
    );
    expect([401, 403]).toContain(forbidden.statusCode);
  });

  it('permite cargar la foto del propio perfil', async () => {
    const photoPath = `${h.tenantA.tenantId}/${h.tenantA.siteId}/${employeeId}/photo/${crypto.randomUUID()}.png`;
    const saved = await expectStatus(
      h,
      'PATCH',
      '/v1/tenant/employees/me/photo',
      200,
      {
        token: employeeToken,
        body: {
          storage_path: photoPath,
          file_name: 'foto-perfil.png',
        },
      },
    );
    expect(saved.body.photo_path).toBe(photoPath);
    expect(saved.body.photo_file_name).toBe('foto-perfil.png');

    const profile = await expectStatus(
      h,
      'GET',
      '/v1/tenant/employees/me/profile',
      200,
      { token: employeeToken },
    );
    expect(profile.body.employee.photo_path).toBe(photoPath);

    const myPhoto = await expectStatus(
      h,
      'GET',
      '/v1/tenant/employees/me/photo',
      200,
      { token: employeeToken },
    );
    expect(myPhoto.body.photo_path).toBe(photoPath);
    expect(
      myPhoto.body.photo_url === null ||
        typeof myPhoto.body.photo_url === 'string',
    ).toBe(true);

    const otherPath = `${h.tenantA.tenantId}/${h.tenantA.siteId}/${colleagueId}/photo/otra.png`;
    const invalid = await h.call(
      'PATCH',
      '/v1/tenant/employees/me/photo',
      {
        token: employeeToken,
        body: { storage_path: otherPath, file_name: 'otra.png' },
      },
    );
    expect(invalid.statusCode).toBe(400);
  });

  it('muestra programada una afiliación activa con inicio futuro', async () => {
    await h.superuser.query(
      `INSERT INTO hr.social_security_affiliations
         (tenant_id, employee_id, entity_type, entity_name, start_date, status)
       VALUES ($1, $2, 'eps', 'EPS Futura', current_date + 5, 'active')`,
      [h.tenantA.tenantId, employeeId],
    );

    const list = await expectStatus(
      h,
      'GET',
      `/v1/tenant/affiliations?employee_id=${employeeId}`,
      200,
      { token: adminToken },
    );
    expect(
      list.body.items.find(
        (item: { entity_type: string }) => item.entity_type === 'eps',
      ).status,
    ).toBe('scheduled');

    const mine = await expectStatus(
      h,
      'GET',
      '/v1/tenant/affiliations/me',
      200,
      { token: employeeToken },
    );
    expect(
      mine.body.items.find(
        (item: { entity_type: string }) => item.entity_type === 'eps',
      ).status,
    ).toBe('scheduled');
  });
});
