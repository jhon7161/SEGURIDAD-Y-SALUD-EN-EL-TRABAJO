import { createEppDelivery } from '../src/modules/tenant/epp/service.js';
import type { Pool } from 'pg';
import { describe, expect, it, vi } from 'vitest';
import { getEppReturnContext, issueSstClearance, registerEppReturn } from '../src/modules/tenant/epp/returns-service.js';
import { createFakePool, ok } from './helpers/fake-db.js';

const actor = { tenantId: 'demo', userId: 'test', requestId: 'test', employeeId: null };
const helmet = { epp_id: 'helmet', quantity: 1, condition: 'bueno' as const };

function fixture() {
  const calls: { sql: string; args: unknown[] }[] = [];
  const client = {
    release() {},
    async query(sql: string, args: unknown[]) {
      calls.push({ sql, args });
      if (sql.includes('FROM hr.employees')) return { rows: [{ employment_status: 'terminated', termination_date: '2020-01-01' }] };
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
  it('habilita el egreso de año nuevo a medianoche de Bogotá, incluso con el servidor en UTC', async () => {
    const { pool } = createFakePool(sql =>
      sql.includes('FROM hr.employees')
        ? ok([{ employment_status: 'terminated', termination_date: '2027-01-01' }])
        : ok(),
    );
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2027-01-01T04:59:59.999Z'));
      expect((await getEppReturnContext(pool, actor, 'worker')).can_issue_clearance).toBe(false);
      vi.setSystemTime(new Date('2027-01-01T05:00:00.000Z'));
      expect((await getEppReturnContext(pool, actor, 'worker')).can_issue_clearance).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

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

describe('entregas durante un retiro', () => {
  const input = {
    employee_id: 'worker', site_id: 'site', idempotency_key: 'delivery-demo',
    acceptance_mode: 'remote' as const, emo_acknowledged: false, delivery_reason: 'dotacion' as const,
    items: [{ epp_id: 'helmet', quantity: 1 }], checklist: [{ item_code: 'uso', completed: true }],
  };

  it('consulta la situación laboral bajo el mismo bloqueo que devoluciones y paz y salvo', async () => {
    const { pool, calls } = fixture();
    await expect(createEppDelivery(pool, actor, input)).rejects.toMatchObject({
      code: 'conflict', message: 'El colaborador no está activo',
    });
    const lock = calls.findIndex(c => c.sql.includes('pg_advisory_xact_lock'));
    expect(calls[lock]?.args).toEqual(['epp_return:demo:worker']);
    expect(calls.findIndex(c => c.sql.includes('idempotency_key'))).toBeGreaterThan(lock);
    expect(calls.findIndex(c => c.sql.includes('FOR SHARE OF e'))).toBeGreaterThan(lock);
    expect(calls.some(c => c.sql.includes('INSERT INTO'))).toBe(false);
    expect(calls.at(-1)?.sql).toBe('ROLLBACK');
  });

  it.each([true, false])('comprueba trabajador y sede antes de reutilizar un comprobante (%s)', async matches => {
    const client = {
      release() {},
      async query(sql: string, args: unknown[]) {
        if (sql.includes('idempotency_key')) {
          expect(args).toEqual(['demo', 'delivery-demo', 'worker', 'site']);
          return { rows: [{ id: 'delivery', status: 'pendiente_aceptacion', matches }] };
        }
        if (sql.includes('INSERT INTO')) throw new Error('No debe duplicar la entrega');
        return { rows: [], rowCount: 1 };
      },
    };
    const pool = { connect: async () => client } as unknown as Pool;
    const result = createEppDelivery(pool, actor, input);
    if (matches) await expect(result).resolves.toMatchObject({ delivery_id: 'delivery' });
    else await expect(result).rejects.toMatchObject({ code: 'conflict' });
  });
});
