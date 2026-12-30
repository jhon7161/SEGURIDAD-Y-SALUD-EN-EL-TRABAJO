import { describe, expect, it } from 'vitest';
import { createFakePool, ok } from './helpers/fake-db.js';
import {
  createPurchaseRequest,
  listEppDeliveries,
  updatePurchaseStatus,
  upsertEppBudget,
} from '../src/modules/tenant/epp/service.js';

const actor = {
  tenantId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  userId: '99999999-9999-4999-8999-999999999999',
  requestId: 'request-epp',
  employeeId: null,
};
const requestId = '11111111-1111-4111-8111-111111111111';
const siteId = '22222222-2222-4222-8222-222222222222';

describe('integridad transaccional EPP', () => {
  it('rechaza modificar el presupuesto de una vigencia cerrada', async () => {
    const fake = createFakePool((sql) =>
      sql.includes('SELECT status::text AS status')
        ? ok([{ status: 'closed' }])
        : ok(),
    );
    await expect(
      upsertEppBudget(fake.pool, actor, 2026, 999, 'Intento cerrado'),
    ).rejects.toMatchObject({ code: 'conflict' });
    expect(
      fake.queries.some((query) =>
        query.sql.includes('INSERT INTO sst.epp_budgets'),
      ),
    ).toBe(false);
  });

  it('rechaza crear compras en una vigencia cerrada', async () => {
    const eppId = '77777777-7777-4777-8777-777777777777';
    const fake = createFakePool((sql) => {
      if (sql.includes('FROM sst.epp_catalog')) {
        return ok([
          {
            id: eppId,
            code: 'EPP-1',
            name: 'Casco',
            category: 'cabeza',
            is_special: false,
            is_returnable: false,
            requires_serial: false,
            requires_inspection: false,
          },
        ]);
      }
      if (sql.includes('SELECT status::text AS status')) {
        return ok([{ status: 'closed' }]);
      }
      return ok();
    });
    await expect(
      createPurchaseRequest(fake.pool, actor, {
        year: 2026,
        items: [{ epp_id: eppId, quantity: 2, unit_cost: 100 }],
      }),
    ).rejects.toMatchObject({ code: 'conflict' });
    expect(
      fake.queries.some((query) =>
        query.sql.includes('INSERT INTO sst.purchase_requests'),
      ),
    ).toBe(false);
  });

  it('rechaza transiciones de compra en una vigencia cerrada', async () => {
    const fake = createFakePool((sql) => {
      if (
        sql.includes('FROM sst.purchase_requests') &&
        sql.includes('FOR UPDATE')
      ) {
        return ok([
          {
            id: requestId,
            status: 'aprobado',
            total: '100.00',
            site_id: siteId,
            budget_id: null,
            year: 2026,
            budget_applied_at: null,
          },
        ]);
      }
      if (sql.includes('SELECT status::text AS status')) {
        return ok([{ status: 'closed' }]);
      }
      return ok();
    });
    await expect(
      updatePurchaseStatus(fake.pool, actor, requestId, 'cotizado'),
    ).rejects.toMatchObject({ code: 'conflict' });
    expect(
      fake.queries.some((query) =>
        query.sql.includes('UPDATE sst.purchase_requests'),
      ),
    ).toBe(false);
  });

  it('bloquea la recepción sin presupuesto antes de mover inventario', async () => {
    const fake = createFakePool((sql) => {
      if (
        sql.includes('FROM sst.purchase_requests') &&
        sql.includes('FOR UPDATE')
      ) {
        return ok([
          {
            id: requestId,
            status: 'comprado',
            total: '300.00',
            site_id: siteId,
            budget_id: null,
            year: 2027,
            budget_applied_at: null,
          },
        ]);
      }
      if (sql.includes('SELECT status::text AS status')) {
        return ok([{ status: 'active' }]);
      }
      if (sql.includes('FROM core.sites')) return ok([{ id: siteId }]);
      return ok();
    });
    await expect(
      updatePurchaseStatus(fake.pool, actor, requestId, 'en_bodega', siteId),
    ).rejects.toMatchObject({ code: 'conflict' });
    expect(
      fake.queries.some(
        (query) =>
          query.sql.includes('INSERT INTO sst.epp_inventory') ||
          query.sql.includes('INSERT INTO sst.inventory_movements'),
      ),
    ).toBe(false);
  });

  it('aplica el presupuesto antes de ingresar inventario y una sola vez', async () => {
    const budgetId = '44444444-4444-4444-8444-444444444444';
    const fake = createFakePool((sql) => {
      if (
        sql.includes('FROM sst.purchase_requests') &&
        sql.includes('FOR UPDATE')
      ) {
        return ok([
          {
            id: requestId,
            status: 'comprado',
            total: '300.00',
            site_id: siteId,
            budget_id: null,
            year: 2027,
            budget_applied_at: null,
          },
        ]);
      }
      if (sql.includes('SELECT status::text AS status')) {
        return ok([{ status: 'active' }]);
      }
      if (sql.includes('FROM core.sites')) return ok([{ id: siteId }]);
      if (sql.includes('SELECT id FROM sst.epp_budgets')) {
        return ok([{ id: budgetId }]);
      }
      if (sql.includes('UPDATE sst.epp_budgets')) return ok([{ id: budgetId }]);
      if (sql.includes('FROM sst.purchase_request_items')) {
        return ok([
          {
            epp_id: '55555555-5555-4555-8555-555555555555',
            quantity: 2,
            unit_cost: '150.00',
          },
        ]);
      }
      if (sql.includes('SELECT id FROM sst.epp_inventory')) {
        return ok([{ id: '66666666-6666-4666-8666-666666666666' }]);
      }
      return ok();
    });
    await updatePurchaseStatus(fake.pool, actor, requestId, 'en_bodega', siteId);
    const budgetIndex = fake.queries.findIndex((query) =>
      query.sql.includes('UPDATE sst.epp_budgets'),
    );
    const inventoryIndex = fake.queries.findIndex((query) =>
      query.sql.includes('INSERT INTO sst.inventory_movements'),
    );
    const appliedIndex = fake.queries.findIndex((query) =>
      query.sql.includes('budget_applied_at = now()'),
    );
    expect(budgetIndex).toBeGreaterThanOrEqual(0);
    expect(inventoryIndex).toBeGreaterThan(budgetIndex);
    expect(appliedIndex).toBeGreaterThan(budgetIndex);
    expect(
      fake.queries.find((query) => query.sql.includes('UPDATE sst.epp_budgets'))
        ?.params,
    ).toEqual(['300.00', actor.tenantId, 2027, null]);
  });

  it('trata como idempotente una recepción ya ingresada a bodega', async () => {
    const fake = createFakePool((sql) => {
      if (
        sql.includes('FROM sst.purchase_requests') &&
        sql.includes('FOR UPDATE')
      ) {
        return ok([
          {
            id: requestId,
            status: 'en_bodega',
            total: '300.00',
            site_id: siteId,
            budget_id: null,
            year: 2027,
            budget_applied_at: '2027-01-02T10:00:00Z',
          },
        ]);
      }
      return ok();
    });
    await expect(
      updatePurchaseStatus(fake.pool, actor, requestId, 'en_bodega', siteId),
    ).resolves.toEqual({ id: requestId, status: 'en_bodega' });
    expect(
      fake.queries.some(
        (query) =>
          query.sql.includes('UPDATE sst.epp_budgets') ||
          query.sql.includes('INSERT INTO sst.epp_inventory') ||
          query.sql.includes('INSERT INTO sst.inventory_movements') ||
          query.sql.includes('UPDATE sst.purchase_requests'),
      ),
    ).toBe(false);
  });

  it('usa la misma área histórica para id, nombre y filtro en entregas', async () => {
    const areaId = '33333333-3333-4333-8333-333333333333';
    const fake = createFakePool((sql) => {
      if (sql.includes('SELECT count(*)::int AS total')) {
        return ok([{ total: 0 }]);
      }
      if (sql.includes('SELECT d.id, d.employee_id')) return ok([]);
      return ok();
    });
    const result = await listEppDeliveries(fake.pool, actor, {
      year: 2027,
      areaId,
      page: 1,
      pageSize: 100,
    });
    const query = fake.queries.find((item) =>
      item.sql.includes('SELECT d.id, d.employee_id'),
    )!;
    expect(query.sql).toContain(
      'LEFT JOIN core.areas a ON a.id = coalesce(d.area_id, e.area_id)',
    );
    expect(query.sql).toContain(
      'coalesce(d.area_id, e.area_id) AS area_id',
    );
    expect(query.sql).toContain(
      'LEFT JOIN core.positions p ON p.id = coalesce(d.position_id, e.position_id)',
    );
    expect(query.sql).toContain(
      'coalesce(d.position_id, e.position_id) AS position_id',
    );
    expect(result).toMatchObject({
      total: 0,
      page: 1,
      page_size: 100,
      has_more: false,
    });
  });
});
