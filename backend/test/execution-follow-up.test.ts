import { expect, it, vi } from 'vitest';
import type { PoolClient } from 'pg';
import { validateExecutionAction as check } from '../src/modules/tenant/sst/execution-follow-up.js';
const input = {
  record_type: 'mejora',
  start_date: '2026-03-01',
  due_date: '2026-04-01',
  metadata: {
    source: 'execution_review',
    plan_kind: 'plan',
    cycle_year: 2026,
    item_id: 'abc',
    execution_date: '2026-03-01',
    responsible: 'SST',
  },
};
function db(outcome = 'ineffective', duplicate = false) {
  const item = {
    id: 'abc',
    status: 'executed',
    execution_review: { date: input.start_date, outcome },
  };
  const query = vi
    .fn()
    .mockResolvedValueOnce({
      rows: [{ design: { plan: [item], training: [item] } }],
    })
    .mockResolvedValueOnce({ rows: duplicate ? [{ id: 'existing' }] : [] });
  return { query } as unknown as PoolClient;
}
it.each(['plan', 'training'])('valida el origen en %s', async (kind) => {
  await expect(
    check(db(), 'demo', {
      ...input,
      metadata: { ...input.metadata, plan_kind: kind },
    }),
  ).resolves.toBeUndefined();
});
it('impide duplicados', async () => {
  await expect(check(db('ineffective', true), 'demo', input)).rejects.toThrow(
    /Ya existe/,
  );
});
it.each(['effective', 'pending', 'inconclusive'])(
  'rechaza %s',
  async (outcome) => {
    await expect(check(db(outcome), 'demo', input)).rejects.toThrow(/Guarda/);
  },
);
it('rechaza un cambio de origen', async () => {
  await expect(
    check(db(), 'demo', { ...input, metadata: {} }, input),
  ).rejects.toThrow(/origen/);
});
it('exige evidencia', async () => {
  await expect(
    check(db(), 'demo', { ...input, status: 'completed' }, input),
  ).rejects.toThrow(/evidencia/);
});
it('acepta una reevaluación verificada', async () => {
  await expect(
    check(
      db(),
      'demo',
      {
        ...input,
        status: 'verified',
        evidence_path: 'e.pdf',
        metadata: {
          ...input.metadata,
          effectiveness: 'Eficaz',
          follow_up: 'Ajuste revisado',
        },
      },
      input,
    ),
  ).resolves.toBeUndefined();
});
