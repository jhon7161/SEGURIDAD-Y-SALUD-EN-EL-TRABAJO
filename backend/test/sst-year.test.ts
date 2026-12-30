import { describe, expect, it } from 'vitest';
import { ok, createFakePool } from './helpers/fake-db.js';
import {
  assertCycleEditable,
  colombiaToday,
  colombiaYear,
  isCycleLocked,
  resolveSstYear,
} from '../src/modules/tenant/sst/year.js';
import { saveStandardRecordWithClient } from '../src/modules/tenant/sst/workspace-service.js';

const actor = {
  tenantId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  userId: '99999999-9999-4999-8999-999999999999',
  requestId: 'request-year',
};

describe('vigencia anual SG-SST', () => {
  it('calcula el año y la fecha con la zona horaria de Colombia', () => {
    expect(colombiaYear(new Date('2027-01-01T02:00:00.000Z'))).toBe(2026);
    expect(colombiaYear(new Date('2027-01-01T05:00:00.000Z'))).toBe(2027);
    expect(colombiaToday(new Date('2027-01-01T02:00:00.000Z'))).toBe(
      '2026-12-31',
    );
  });

  it('respeta el año solicitado y, sin él, prefiere el ciclo activo', async () => {
    const fake = createFakePool((sql) => {
      if (sql.includes('ORDER BY CASE status')) {
        return ok([{ year: 2027 }]);
      }
      return ok();
    });
    const client = await fake.pool.connect();
    expect(await resolveSstYear(client, actor.tenantId, 2025)).toBe(2025);
    expect(fake.queries).toHaveLength(0);
    expect(await resolveSstYear(client, actor.tenantId)).toBe(2027);
    expect(fake.queries).toHaveLength(1);
  });

  it('bloquea escrituras en vigencias en cierre o cerradas', async () => {
    let status = 'closed';
    const fake = createFakePool((sql) =>
      sql.includes('SELECT status::text AS status')
        ? ok([{ status }])
        : ok(),
    );
    const client = await fake.pool.connect();
    expect(await isCycleLocked(client, actor.tenantId, 2026)).toBe(true);
    await expect(
      assertCycleEditable(client, actor.tenantId, 2026),
    ).rejects.toMatchObject({ code: 'conflict' });
    status = 'closing';
    await expect(
      assertCycleEditable(client, actor.tenantId, 2026),
    ).rejects.toMatchObject({ code: 'conflict' });
    status = 'active';
    await expect(
      assertCycleEditable(client, actor.tenantId, 2026),
    ).resolves.toBeUndefined();
  });

  it('impide guardar registros de un estándar en una vigencia cerrada', async () => {
    const fake = createFakePool((sql) =>
      sql.includes('SELECT status::text AS status')
        ? ok([{ status: 'closed' }])
        : ok(),
    );
    const client = await fake.pool.connect();
    await expect(
      saveStandardRecordWithClient(
        client,
        actor,
        '2.1.1',
        { payload: {}, status: 'complete' },
        2026,
      ),
    ).rejects.toMatchObject({ code: 'conflict' });
    expect(fake.queries).toHaveLength(1);
  });
});
