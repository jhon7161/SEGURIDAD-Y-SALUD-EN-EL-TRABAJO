import { describe, expect, it } from 'vitest';
import type { Pool } from 'pg';
import { hire } from '../src/modules/tenant/recruitment/service.js';

const actor = { tenantId: 'demo', userId: 'test', requestId: 'hire' };
const person = {
  document_type: 'CC' as const, document_number: '00123',
  site_id: 'north', first_name: 'Demo',
};
const contract = {
  start_date: '2025-01-15', contract_type: 'indefinido' as const,
  contract_file_path: 'demo/contracts/signed.pdf',
};

function fixture(options: { terminated?: boolean; missing?: boolean; other?: boolean } = {}) {
  const calls: Array<{ sql: string; args: unknown[] }> = [];
  const client = {
    release() {},
    async query(sql: string, args: unknown[]) {
      calls.push({ sql, args });
      if (sql.includes('FROM hr.applications')) {
        return { rowCount: 1, rows: [{
          candidate_id: 'candidate', status: 'selected', document_type: 'CC',
          document_number: options.missing ? null : '00123',
        }] };
      }
      if (sql.includes('FROM hr.employees') && sql.includes('FOR UPDATE')) {
        return { rowCount: 1, rows: [{
          ...person, document_number: options.other ? '999' : '00123',
          employment_status: options.terminated ? 'terminated' : 'active',
        }] };
      }
      if (sql.includes('FROM hr.employees') || sql.includes('FROM core.areas')) {
        return { rowCount: 0, rows: [] };
      }
      return { rowCount: 1, rows: [{ id: 'created' }] };
    },
  };
  return { pool: { connect: async () => client } as unknown as Pool, calls };
}

describe('identidad en contratación y enlace de exámenes', () => {
  it.each([{ other: true }, { terminated: true }, { missing: true }])(
    'no enlaza exámenes ni contratos para una ficha incompatible %o', async options => {
      const { pool, calls } = fixture(options);
      await expect(hire(pool, actor, 'application', { ...contract, employee_id: 'existing' }))
        .rejects.toMatchObject({ code: 'conflict' });
      expect(calls.some(c => /INSERT INTO|link_candidate_exams/.test(c.sql))).toBe(false);
      expect(calls.at(-1)?.sql).toBe('ROLLBACK');
    },
  );

  it.each([{ document_number: '123' }, { document_type: 'CE' as const }])(
    'compara tipo y número sin descartar ceros iniciales %o', async change => {
      const { pool, calls } = fixture();
      await expect(hire(pool, actor, 'application', { ...contract, employee: { ...person, ...change } }))
        .rejects.toMatchObject({ code: 'conflict' });
      expect(calls.some(c => c.sql.includes('INSERT INTO'))).toBe(false);
    },
  );

  it('valida el área contra la sede de la contratación', async () => {
    const { pool, calls } = fixture();
    await expect(hire(pool, actor, 'application', {
      ...contract, employee: { ...person, area_id: 'south-area' },
    })).rejects.toMatchObject({ code: 'bad_request' });
    expect(calls.find(c => c.sql.includes('FROM core.areas'))?.args)
      .toEqual(['south-area', 'demo', 'north']);
  });

  it('bloquea la postulación y vincula el examen de la misma persona', async () => {
    const { pool, calls } = fixture();
    await hire(pool, actor, 'application', { ...contract, employee: person });
    expect(calls.find(c => c.sql.includes('FROM hr.applications'))?.sql).toContain('FOR UPDATE OF a');
    expect(calls.find(c => c.sql.includes('INSERT INTO hr.employees'))?.args[11]).toBe(contract.start_date);
    expect(calls.find(c => c.sql.includes('link_candidate_exams'))?.args)
      .toEqual(['demo', 'candidate', 'created']);
    expect(calls.at(-1)?.sql).toBe('COMMIT');
  });
});
