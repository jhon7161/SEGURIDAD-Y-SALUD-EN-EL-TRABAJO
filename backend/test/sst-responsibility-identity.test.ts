import { describe, expect, it, vi } from 'vitest';
import { createFakePool, ok } from './helpers/fake-db.js';
import { resolveResponsibilityIdentity } from '../src/modules/tenant/sst/responsibility-identity.js';

const tenantId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const employeeId = '11111111-1111-4111-8111-111111111111';
const userId = '22222222-2222-4222-8222-222222222222';
const otherUserId = '33333333-3333-4333-8333-333333333333';

vi.mock('../src/modules/tenant/sst/workspace-service.js', () => ({
  saveStandardRecordWithClient: vi.fn(async () => ({})),
}));

describe('identidad única de responsables SG-SST', () => {
  it('completa el usuario cuando solo llega el colaborador', async () => {
    const fake = createFakePool((sql) => {
      if (sql.includes('SELECT user_id FROM hr.employees')) {
        return ok([{ user_id: userId }]);
      }
      if (sql.includes('FROM core.memberships')) {
        return ok([{ exists: 1 }]);
      }
      return ok();
    });
    const client = await fake.pool.connect();
    await expect(
      resolveResponsibilityIdentity(client, tenantId, employeeId, null),
    ).resolves.toEqual({ employeeId, userId });
  });

  it('completa el colaborador cuando solo llega el usuario', async () => {
    const fake = createFakePool((sql) => {
      if (sql.includes('FROM core.memberships')) {
        return ok([{ exists: 1 }]);
      }
      if (sql.includes('SELECT id FROM hr.employees')) {
        return ok([{ id: employeeId }]);
      }
      return ok();
    });
    const client = await fake.pool.connect();
    await expect(
      resolveResponsibilityIdentity(client, tenantId, null, userId),
    ).resolves.toEqual({ employeeId, userId });
  });

  it('conserva al usuario sin colaborador cuando no tiene empleado vinculado', async () => {
    const fake = createFakePool((sql) => {
      if (sql.includes('FROM core.memberships')) {
        return ok([{ exists: 1 }]);
      }
      return ok();
    });
    const client = await fake.pool.connect();
    await expect(
      resolveResponsibilityIdentity(client, tenantId, null, userId),
    ).resolves.toEqual({ employeeId: null, userId });
  });

  it('rechaza combinaciones de dos personas distintas', async () => {
    const fake = createFakePool((sql) => {
      if (sql.includes('SELECT user_id FROM hr.employees')) {
        return ok([{ user_id: userId }]);
      }
      return ok();
    });
    const client = await fake.pool.connect();
    await expect(
      resolveResponsibilityIdentity(
        client,
        tenantId,
        employeeId,
        otherUserId,
      ),
    ).rejects.toThrow('misma persona');
  });

  it('rechaza usuarios ajenos a la empresa', async () => {
    const fake = createFakePool(() => ok());
    const client = await fake.pool.connect();
    await expect(
      resolveResponsibilityIdentity(client, tenantId, null, otherUserId),
    ).rejects.toThrow('no pertenece a la empresa');
  });
});
