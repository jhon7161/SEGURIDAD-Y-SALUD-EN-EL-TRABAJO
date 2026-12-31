import { describe, expect, it } from 'vitest';
import { createFakePool, ok } from './helpers/fake-db.js';
import { createManagementRecord, updateManagementRecord } from '../src/modules/tenant/sst/management-service.js';

const actor = { tenantId: 'tenant', userId: 'admin', requestId: 'test-atel' };
const event = {
  record_type: 'atel' as const,
  title: 'Evento de fin de año',
  standard_codes: ['3.2.1'],
  start_date: '2026-12-31',
  due_date: '2027-01-14',
  metadata: { year: 2027, event_type: 'AT' },
};

function database(closed: number) {
  return createFakePool((sql, params) => {
    if (sql.includes('app.has_permission')) return ok([{ allowed: true }]);
    if (sql.includes('FROM sst.cycles')) {
      return ok([{ status: params?.[1] === closed ? 'closed' : 'active' }]);
    }
    if (sql.includes('FROM sst.management_records') && sql.includes('FOR UPDATE')) {
      return ok([{ ...event, id: 'event', start_date: '2027-01-01' }]);
    }
    return ok();
  });
}

describe('vigencia del evento AT/EL', () => {
  it('rechaza el alta en el ciclo cerrado aunque la investigación venza en enero', async () => {
    const db = database(2026);
    await expect(createManagementRecord(db.pool, actor, event)).rejects.toThrow('vigencia 2026');
    expect(db.queries.some(q => q.sql.includes('INSERT INTO sst.management_records'))).toBe(false);
  });

  it.each([2026, 2027])('comprueba el ciclo de origen y destino al corregir la fecha (%i cerrado)', async closed => {
    const db = database(closed);
    await expect(updateManagementRecord(db.pool, actor, 'event', {
      start_date: '2026-12-31',
    })).rejects.toThrow('vigencia ' + closed);
    expect(db.queries.some(q => q.sql.includes('UPDATE sst.management_records'))).toBe(false);
  });

  it('conserva la vigencia declarada en otros tipos de gestión', async () => {
    const db = database(2027);
    await expect(createManagementRecord(db.pool, actor, {
      ...event, record_type: 'otro',
    })).rejects.toThrow('vigencia 2027');
  });
});
