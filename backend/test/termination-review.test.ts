import type { Pool } from 'pg';
import { describe, expect, it } from 'vitest';
import { listExitFollowUp, reviewTermination, terminationReviewQuery } from '../src/modules/tenant/employees/termination-review.js';

const actor = { tenantId: 'demo', userId: 'reviewer', requestId: 'test' };

function fixture(shifts: boolean, medical: boolean, visible = true) {
  const calls: Array<{ sql: string; args: unknown[] }> = [];
  const client = {
    release() {},
    async query(sql: string, args: unknown[]) {
      calls.push({ sql, args });
      if (sql.includes('AS allowed,')) return { rows: [{ allowed: visible, medical }] };
      if (sql.includes('FROM hr.employees')) {
        return { rows: visible ? [{ shifts, medical, hire_date: '2025-04-01' }] : [] };
      }
      if (sql.includes('FROM nm.shift_assignments')) return { rows: [{ count: 2 }] };
      if (sql.includes('FROM sst.occupational_exams')) {
        return { rows: [{ exam: 'scheduled', restrictions: 1 }] };
      }
      return { rows: [] };
    },
  };
  const pool = { connect: async () => client } as unknown as Pool;
  return { pool, calls };
}

describe('revisión de egreso', () => {
  it('distingue falta de permiso de un resultado sin pendientes', async () => {
    const { pool, calls } = fixture(false, false);
    expect(await reviewTermination(pool, actor, 'worker', '2026-01-01'))
      .toEqual({ shifts: null, medical: null });
    expect(calls.some(c => /occupational_|shift_assignments|medical_access_log/.test(c.sql))).toBe(false);
  });

  it('consulta turnos sin cargar información médica', async () => {
    const { pool, calls } = fixture(true, false);
    expect(await reviewTermination(pool, actor, 'worker', '2026-01-01'))
      .toEqual({ shifts: 2, medical: null });
    expect(calls.find(c => c.sql.includes('nm.shift_assignments'))?.args)
      .toEqual(['demo', 'worker', '2026-01-01']);
  });

  it('limita el examen al vínculo actual y registra el acceso', async () => {
    const { pool, calls } = fixture(false, true);
    expect(await reviewTermination(pool, actor, 'worker', '2026-01-01'))
      .toEqual({ shifts: null, medical: { exam: 'scheduled', restrictions: 1 } });
    expect(calls.find(c => c.sql.includes('sst.occupational_exams'))?.args)
      .toEqual(['demo', 'worker', '2026-01-01', '2025-04-01']);
    expect(calls.filter(c => c.sql.includes('INSERT INTO sst.medical_access_log'))).toHaveLength(1);
    expect(calls.at(-1)?.sql).toBe('COMMIT');
  });

  it('rechaza fichas no visibles antes de consultar el seguimiento', async () => {
    const { pool, calls } = fixture(true, true, false);
    await expect(reviewTermination(pool, actor, 'worker', '2026-01-01'))
      .rejects.toMatchObject({ code: 'not_found' });
    expect(calls.at(-1)?.sql).toBe('ROLLBACK');
  });

  it('rechaza fechas inexistentes o anteriores al ingreso', async () => {
    expect(terminationReviewQuery.safeParse({ date: '2026-02-29' }).success).toBe(false);
    const { pool } = fixture(true, true);
    await expect(reviewTermination(pool, actor, 'worker', '2025-03-31'))
      .rejects.toMatchObject({ code: 'bad_request' });
  });
});

describe('seguimiento de egresos', () => {
  it.each([true, false])('respeta permiso médico %s', async medical => {
    const { pool, calls } = fixture(false, medical);
    await listExitFollowUp(pool, actor);
    expect(calls.find(c => c.sql.includes('WITH retired'))?.args).toEqual(['demo', medical]);
    expect(calls.some(c => c.sql.includes('INSERT INTO'))).toBe(medical);
  });
  it('rechaza perfiles sin gestión antes de listar', async () => {
    const { pool, calls } = fixture(false, true, false);
    await expect(listExitFollowUp(pool, actor)).rejects.toMatchObject({ code: 'forbidden' });
    expect(calls.some(c => c.sql.includes('WITH retired'))).toBe(false);
  });
});
