import type { PoolClient } from 'pg';
import { expect, it, vi } from 'vitest';
import { validateRelocationFollowUp as validate } from '../src/modules/tenant/sst/management-service.js';
const meta = {
  source: 'job_relocation',
  relocation_id: '11111111-1111-4111-8111-111111111111',
  responsible: 'SST',
};
const input = {
  record_type: 'mejora',
  metadata: meta,
  start_date: '2026-03-01',
  due_date: '2026-04-02',
};
function client(applied = true, duplicate = false) {
  const query = vi
    .fn()
    .mockResolvedValueOnce({
      rows: applied ? [{ site: 'destination', start: input.start_date }] : [],
    })
    .mockResolvedValueOnce({ rows: duplicate ? [{ id: 'existing' }] : [] });
  return { query } as unknown as PoolClient;
}
it('asigna la sede del traslado', async () => {
  expect(await validate(client(), 'tenant', input)).toBe('destination');
});
it('rechaza traslados no aplicados o inaccesibles', async () => {
  await expect(validate(client(false), 'tenant', input)).rejects.toThrow(
    /no disponible/,
  );
});
it('evita duplicados', async () => {
  await expect(validate(client(true, true), 'tenant', input)).rejects.toThrow(
    /ya tiene/,
  );
});
it('protege el vínculo original', async () => {
  await expect(
    validate(client(), 'tenant', { ...input, metadata: {} }, meta),
  ).rejects.toThrow(/vínculo/);
});
it('rechaza fechas anteriores al traslado', async () => {
  await expect(
    validate(client(), 'tenant', { ...input, due_date: '2026-02-12' }),
  ).rejects.toThrow(/plazo/);
});
const closed = {
  ...input,
  status: 'verified',
  evidence_path: 'soporte.pdf',
  metadata: {
    ...meta,
    effectiveness: 'Eficaz',
    follow_up: 'Revisión documentada',
  },
};
it.each([
  { evidence_path: null },
  { metadata: { ...closed.metadata, follow_up: '' } },
  { metadata: { ...closed.metadata, effectiveness: 'Pendiente' } },
])('rechaza cierres incompletos %o', async (change) => {
  await expect(
    validate(client(), 'tenant', { ...closed, ...change }, meta),
  ).rejects.toThrow(/cierre/);
});
it('admite la verificación completa', async () => {
  expect(await validate(client(), 'tenant', closed, meta)).toBe('destination');
});
