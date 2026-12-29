import type { Pool } from 'pg';
import { updateExam } from '../src/modules/tenant/emo/service.js';
import { describe, expect, it } from 'vitest';
import { createExamSchema } from '../src/modules/tenant/emo/schemas.js';

const exam = { exam_type: 'egreso', employee_id: '12345678-1234-4234-8234-123456789012' };

describe('fechas del examen de egreso', () => {
  it.each(['scheduled', 'performed', 'pending_result', 'finished'])('exige fecha para %s', status => {
    expect(createExamSchema.safeParse({ ...exam, status }).success).toBe(false);
    const field = status === 'scheduled' ? 'scheduled_date' : 'performed_date';
    expect(createExamSchema.safeParse({ ...exam, status, [field]: '2026-02-29' }).success).toBe(false);
    expect(createExamSchema.safeParse({ ...exam, status, [field]: '2026-02-28' }).success).toBe(true);
  });
  it.each(['pending', 'cancelled'])('admite %s sin fecha', status => {
    expect(createExamSchema.safeParse({ ...exam, status }).success).toBe(true);
  });
});

describe('edición parcial de egresos', () => {
  const actor = { tenantId: 'demo', userId: 'test', requestId: 'test' };
  function fixture(overrides = {}) {
    const calls: string[] = [];
    const row = { exam_type: 'egreso', status: 'scheduled', scheduled_date: '2026-12-20',
      performed_date: null, ...overrides };
    const client = {
      release() {},
      async query(sql: string, args: unknown[]) {
        calls.push(sql);
        if (sql.includes('FOR UPDATE')) {
          expect(args).toEqual(['exam', 'demo']);
          return { rows: [row] };
        }
        return { rows: [{ id: 'exam' }], rowCount: 1 };
      },
    };
    return { pool: { connect: async () => client } as unknown as Pool, calls };
  }
  it.each([
    { status: 'finished' as const }, { scheduled_date: null },
    { performed_date: '2026-02-29' },
  ])('revierte antes de escribir %j', async patch => {
    const { pool, calls } = fixture();
    await expect(updateExam(pool, actor, 'exam', patch)).rejects.toMatchObject({ code: 'bad_request' });
    expect(calls.at(-1)).toBe('ROLLBACK');
    expect(calls.some(sql => sql.includes('UPDATE sst.occupational_exams'))).toBe(false);
  });
  it('conserva una realización ya registrada al finalizar', async () => {
    const { pool, calls } = fixture({ performed_date: '2026-12-21' });
    await updateExam(pool, actor, 'exam', { status: 'finished' });
    expect(calls.at(-1)).toBe('COMMIT');
  });
  it('admite finalizar y registrar la fecha en el mismo envío', async () => {
    const { pool } = fixture();
    await updateExam(pool, actor, 'exam', { status: 'finished', performed_date: '2026-12-21' });
  });
  it('impide borrar la fecha de un egreso finalizado', async () => {
    const { pool } = fixture({ status: 'finished', performed_date: '2026-12-21' });
    await expect(updateExam(pool, actor, 'exam', { performed_date: null }))
      .rejects.toMatchObject({ code: 'bad_request' });
  });
});
