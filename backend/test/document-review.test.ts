import { it, expect, vi } from 'vitest';
import type { PoolClient } from 'pg';
import {
  applyDocumentReview,
  reviewInput,
} from '../src/modules/tenant/sst/document-review.js';
const file = { id: 'pdf', year: 2026, standard_code: '2.1.1', expired: false };
function mock(...sets: unknown[][]) {
  const query = vi.fn(async (..._args: unknown[]) => ({
    rows: sets.shift() ?? [],
  }));
  return {
    query,
    run: (input: Parameters<typeof applyDocumentReview>[4], expired = false) =>
      applyDocumentReview(
        { query } as unknown as PoolClient,
        'demo',
        'actor',
        { ...file, expired },
        input,
      ),
  };
}
const submit = { decision: 'submit' as const, code: 'SST-01' };
const pending = { status: 'in_progress', id: 'v' };
it('normaliza código y exige concepto', () => {
  expect(reviewInput.parse({ ...submit, code: ' sst-01 ' })).toEqual(submit);
  expect(reviewInput.safeParse({ ...submit, code: '!' }).success).toBe(false);
  expect(
    reviewInput.safeParse({ decision: 'approve', note: ' ok ' }).success,
  ).toBe(false);
});
it('numera la siguiente versión', async () => {
  const m = mock([], [{ user_id: 'actor' }], [], [{ n: 1, pending: false }]);
  await m.run(submit);
  expect(m.query.mock.calls[4]?.[1]).toContainEqual(
    expect.stringContaining('"version":2'),
  );
});
it('rechaza duplicados y revisiones simultáneas', async () => {
  await expect(mock([pending]).run(submit)).rejects.toThrow(/ya tiene/);
  await expect(
    mock([], [{ user_id: 'actor' }], [], [{ pending: true }]).run(submit),
  ).rejects.toThrow(/Resuelve/);
});
it('bloquea aprobaciones vencidas o ya decididas', async () => {
  const approve = { decision: 'approve' as const, note: 'Revisado' };
  await expect(mock([pending]).run(approve, true)).rejects.toThrow(/vencida/);
  await expect(mock([{ status: 'verified' }]).run(approve)).rejects.toThrow(
    /pendiente/,
  );
});
it.each(['approve', 'return'] as const)('registra %s', async (decision) => {
  const m = mock([pending]);
  await m.run({ decision, note: 'Revisado' }, decision === 'return');
  expect(m.query.mock.calls[1]?.[1]).toEqual([
    'demo',
    'v',
    decision === 'approve' ? 'verified' : 'cancelled',
    'actor',
    'Revisado',
  ]);
});
