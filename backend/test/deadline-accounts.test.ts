import { expect, it, vi } from 'vitest';
import type { PoolClient } from 'pg';
import { validateDeadlineAccounts as validate } from '../src/modules/tenant/sst/deadline-accounts.js';
import { ecosystemDesignSchema } from '../src/modules/tenant/sst/ecosystem-schemas.js';
const id = '55555555-5555-4555-8555-555555555555';
it('valida una sola vez cada cuenta', async () => {
  const query = vi.fn().mockResolvedValue({ rows: [{ user_id: id }] });
  await validate({ query } as unknown as PoolClient, 'demo', [
    id,
    id,
    undefined,
  ]);
  expect(query).toHaveBeenCalledWith(expect.stringContaining('tenant_id=$1'), [
    'demo',
    [id],
  ]);
});
it('rechaza cuentas fuera de la empresa o inactivas', async () => {
  const query = vi.fn().mockResolvedValue({ rows: [] });
  await expect(
    validate({ query } as unknown as PoolClient, 'demo', [id]),
  ).rejects.toThrow(/activas/);
});
it('acepta asignación opcional en ambos planes', () => {
  const data = ecosystemDesignSchema.parse({
    plan: [{ id: 'a', activity: 'Prueba', notify_user_id: id }],
    training: [{ id: 't', topic: 'Prueba', notify_user_id: id }],
  });
  expect(data.training?.[0]?.notify_user_id).toBe(id);
  expect(data.plan?.[0]?.notify_user_id).toBe(id);
});
