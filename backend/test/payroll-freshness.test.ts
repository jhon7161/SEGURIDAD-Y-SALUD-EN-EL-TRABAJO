import { describe, expect, it } from 'vitest';
import type { Pool } from 'pg';
import { approvePayrollPeriod, calculatePayrollPeriod } from '../src/modules/tenant/payroll/service.js';

const actor = { tenantId: 'demo', userId: 'tester', requestId: 'unit' };

function fixture(changed: boolean) {
  const calls: string[] = [];
  const client = {
    release() {},
    async query(sql: string) {
      calls.push(sql);
      if (sql.includes('FROM nm.payroll_periods')) {
        return { rows: [{
          id: 'period', year: 2024, month: 2, status: 'reviewed',
          calculated_at: '2024-02-29 10:00:00.123456+00',
          started_at: '2024-02-29 10:00:00.123456+00',
          version: sql.includes('FOR UPDATE') ? 2 : 1,
        }] };
      }
      if (sql.includes('AS changed')) return { rows: [{ changed }] };
      if (sql.includes('FROM nm.payroll_settings') || sql.includes('FROM nm.payroll_items')) {
        return { rows: [{ id: 'item' }] };
      }
      return { rows: [] };
    },
  };
  return { pool: { connect: async () => client } as unknown as Pool, calls };
}

describe('vigencia del cálculo de nómina', () => {
  it('confirma el borrador antes de responder con conflicto', async () => {
    const { pool, calls } = fixture(true);
    await expect(approvePayrollPeriod(pool, actor, 'period')).rejects.toMatchObject({ code: 'conflict' });
    expect(calls.filter(sql => sql === 'BEGIN')).toHaveLength(1);
    expect(calls.findIndex(sql => sql.includes('FOR UPDATE'))).toBeGreaterThan(0);
    expect(calls.some(sql => sql.includes("SET status = 'draft'"))).toBe(true);
    expect(calls.some(sql => sql.includes("SET status = 'approved'"))).toBe(false);
    expect(calls.at(-1)).toBe('COMMIT');
  });

  it('aprueba un cálculo vigente sin abrir otra transacción', async () => {
    const { pool, calls } = fixture(false);
    await expect(approvePayrollPeriod(pool, actor, 'period')).resolves.toEqual({ status: 'approved' });
    expect(calls.filter(sql => sql === 'BEGIN')).toHaveLength(1);
    expect(calls.at(-1)).toBe('COMMIT');
  });

  it('conserva la liquidación anterior si cambia la versión durante el cálculo', async () => {
    const { pool, calls } = fixture(false);
    await expect(calculatePayrollPeriod(pool, actor, 'period')).rejects.toMatchObject({ code: 'conflict' });
    expect(calls.some(sql => sql.includes('DELETE FROM nm.payroll_items'))).toBe(false);
    expect(calls.at(-1)).toBe('ROLLBACK');
  });
});
