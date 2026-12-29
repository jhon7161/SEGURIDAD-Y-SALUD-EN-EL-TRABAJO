import type { Pool } from 'pg';
import { describe, expect, it } from 'vitest';
import { issueSstClearance, registerEppReturn } from '../src/modules/tenant/epp/returns-service.js';

const actor = { tenantId: 'demo', userId: 'test', requestId: 'test', employeeId: null };
const helmet = { epp_id: 'helmet', quantity: 1, condition: 'bueno' as const };

function fixture() {
  const calls: { sql: string; args: unknown[] }[] = [];
  const client = {
    release() {},
    async query(sql: string, args: unknown[]) {
      calls.push({ sql, args });
      if (sql.includes('FROM hr.employees')) return { rows: [{ employment_status: 'terminated' }] };
      if (sql.includes('WITH delivered')) return { rows: [
        { epp_id: 'helmet', name: 'Casco', pending_quantity: 2 },
        { epp_id: 'boots', name: 'Botas', pending_quantity: 1 },
      ] };
      if (sql.includes('INSERT INTO sst.epp_returns')) return { rows: [{ id: 'receipt' }] };
      return { rows: [] };
    },
  };
  return { pool: { connect: async () => client } as unknown as Pool, calls };
}

describe('devoluciones y paz y salvo SST', () => {
  it('acumula líneas iguales y guarda el lote con una consulta de saldo', async () => {
    const { pool, calls } = fixture();
    await registerEppReturn(pool, actor, {
      employee_id: 'worker', items: [helmet, helmet, { ...helmet, epp_id: 'boots' }],
    });
    expect(calls.filter(c => c.sql.includes('WITH delivered'))).toHaveLength(1);
    expect(calls.find(c => c.sql.includes('INSERT INTO sst.epp_return_items'))?.args)
      .toEqual(['demo', 'receipt', 'helmet', 2, 'bueno', null, 'boots', 1, 'bueno', null]);
    expect(calls.at(-1)?.sql).toBe('COMMIT');
  });
  it.each([
    [helmet, helmet, helmet],
    [helmet, { ...helmet, epp_id: 'unknown' }],
    [helmet, { ...helmet, notes: 'Revisar' }],
    [helmet, { ...helmet, condition: 'malo' as const }],
  ].map(items => ({ items })))('rechaza lotes inválidos antes de escribir', async ({ items }) => {
    const { pool, calls } = fixture();
    await expect(registerEppReturn(pool, actor, { employee_id: 'worker', items }))
      .rejects.toMatchObject({ code: expect.stringMatching(/^(bad_request|conflict)$/) });
    expect(calls.some(c => c.sql.includes('INSERT INTO'))).toBe(false);
    expect(calls.at(-1)?.sql).toBe('ROLLBACK');
  });
  it('ambas operaciones toman el mismo bloqueo antes de consultar el saldo', async () => {
    const { pool, calls } = fixture();
    await registerEppReturn(pool, actor, { employee_id: 'worker', items: [helmet] });
    await expect(issueSstClearance(pool, actor, 'worker', {})).rejects.toMatchObject({ code: 'conflict' });
    const steps = calls.filter(c => /pg_advisory_xact_lock|WITH delivered/.test(c.sql));
    expect(steps.map(c => c.sql.includes('WITH delivered') ? 'saldo' : c.args[0]))
      .toEqual(['epp_return:demo:worker', 'saldo', 'epp_return:demo:worker', 'saldo']);
  });
});
