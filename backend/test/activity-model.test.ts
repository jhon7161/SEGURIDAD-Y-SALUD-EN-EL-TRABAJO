import { describe, expect, it } from 'vitest';
import {
  activityExecutionInputSchema,
  activityScopeSql,
  listActivities,
  syncCycleActivities,
  createActivityExecution,
  emergencyMetricsFromActivities,
  legacyExecutionDate,
} from '../src/modules/tenant/sst/activity-service.js';
import { activitySourceOf } from '../src/modules/tenant/sst/activity-source.js';

describe('modelo normalizado de actividades', () => {
  it('usa el mismo alcance en el listado y al bloquear la actividad para ejecutar', async () => {
    const queries: string[] = [];
    const client = {
      release() {},
      async query(sql: string) {
        queries.push(sql);
        return { rows: [] };
      },
    };
    const pool = { connect: async () => client } as unknown as Parameters<typeof listActivities>[0];
    const actor = { tenantId: 'demo', userId: 'test', requestId: 'test' };
    await listActivities(pool, actor, 2027);
    await expect(createActivityExecution(pool, actor, 'activity', {
      executed_on: '2027-04-15', participants: 1,
    })).rejects.toMatchObject({ code: 'not_found' });
    expect(queries.filter((sql) => sql.includes(activityScopeSql))).toHaveLength(2);
    expect(queries.some((sql) => sql.includes('INSERT INTO'))).toBe(false);
  });

  it('rechaza ejecuciones sobre actividades canceladas antes de insertar', async () => {
    const queries: string[] = [];
    const client = {
      release() {},
      async query(sql: string) {
        queries.push(sql);
        return { rows: [{ activity_status: 'cancelled', cycle_status: 'open', year: 2027 }] };
      },
    };
    const pool = { connect: async () => client } as unknown as Parameters<typeof createActivityExecution>[0];
    await expect(createActivityExecution(pool, {
      tenantId: 'demo', userId: 'test', requestId: 'test',
    }, 'activity', { executed_on: '2027-04-15', participants: 1 }))
      .rejects.toMatchObject({ message: 'No se puede ejecutar una actividad cancelada.' });
    expect(queries.at(-1)).toBe('ROLLBACK');
    expect(queries.some((sql) => sql.includes('INSERT INTO'))).toBe(false);
  });

  it('valida fechas reales, incluidos años bisiestos', () => {
    for (const executed_on of ['2027-02-29', '2028-04-31', '2027-13-01']) {
      expect(activityExecutionInputSchema.safeParse({ executed_on }).success).toBe(false);
    }
    expect(activityExecutionInputSchema.safeParse({ executed_on: '2028-02-29' }).success).toBe(true);
  });

  it('preserva la fecha revisada al sincronizar el diseño antiguo', async () => {
    let executions: unknown = null;
    const client = {
      async query(sql: string, args: unknown[]) {
        if (sql.includes('INSERT INTO sst.activity_executions')) {
          executions = JSON.parse(String(args[4]));
        }
        return { rows: [] };
      },
    };
    await syncCycleActivities(client as unknown as Parameters<typeof syncCycleActivities>[0],
      'demo', 'cycle', 2027, { plan: [{
        id: 'demo', status: 'executed', months: [3, 4],
        execution_review: { date: '2027-04-15' },
      }] });
    expect(executions).toMatchObject([{ executed_on: '2027-04-15' }]);
  });

  it('cuenta la ejecución solo en el mes en que ocurrió', () => {
    const metrics = emergencyMetricsFromActivities([
      {
        kind: 'plan',
        status: 'executed',
        months: [3, 4, 5],
        execution_months: [4],
      },
      {
        kind: 'plan',
        status: 'planned',
        months: [5],
        execution_months: [],
      },
      {
        kind: 'training',
        status: 'executed',
        months: [],
        execution_months: [6],
      },
      {
        kind: 'plan',
        status: 'cancelled',
        months: [2],
        execution_months: [2],
      },
    ]);
    expect(metrics.interventions.planned).toBe(2);
    expect(metrics.interventions.executed).toBe(1);
    expect(metrics.interventions.months[3]).toEqual({
      planned: 1,
      executed: 0,
    });
    expect(metrics.interventions.months[4]).toEqual({
      planned: 1,
      executed: 1,
    });
    expect(metrics.interventions.months[5]).toEqual({
      planned: 2,
      executed: 0,
    });
    expect(metrics.training.months[6]).toEqual({
      planned: 0,
      executed: 1,
    });
  });

  it('resuelve la fecha de ejecución histórica sin multiplicar meses', () => {
    expect(
      legacyExecutionDate(
        {
          months: [3, 4],
          execution_review: { date: '2027-04-15' },
        },
        2027,
      ),
    ).toBe('2027-04-15');
    expect(legacyExecutionDate({ months: [3, 4] }, 2027)).toBe('2027-03-01');
    expect(legacyExecutionDate({ execution_review: {} }, 2027)).toBe(
      '2027-12-31',
    );
  });

  it('usa la relación explícita de origen antes del prefijo histórico', () => {
    expect(
      activitySourceOf({
        id: 'custom-1',
        source: 'threat',
        source_ref: 'threat-9',
      }),
    ).toEqual({ source: 'threat', source_ref: 'threat-9' });
    expect(
      activitySourceOf({ id: 'plan-inspection-record-1' }),
    ).toEqual({ source: 'inspection', source_ref: 'record-1' });
    expect(activitySourceOf({ id: 'custom-2' })).toBeNull();
  });
});

describe('ejecución y eficacia del plan', () => {
  it('no confunde cierre con eficacia ni ignora una valoración negativa', async () => {
    let rows: Array<{ outcome: string }> = [];
    const client = {
      async query(sql: string, args: unknown[]) {
        if (sql.includes('INSERT INTO sst.activity_reviews')) rows = JSON.parse(String(args[3]));
        return { rows: [] };
      },
    };
    const plan = [
      { status: 'completed' },
      { status: 'verified', effectiveness: 'No eficaz' },
      { status: 'verified', effectiveness: 'Eficaz' },
    ].map((reevaluation, i) => ({ id: String(i), status: 'executed', reevaluation }));
    await syncCycleActivities(client as unknown as Parameters<typeof syncCycleActivities>[0],
      'demo', 'cycle', 2025, { plan });
    expect(rows.map(row => row.outcome)).toEqual(['pending', 'ineffective', 'effective']);
  });

  function fixture(kind: 'plan' | 'training', previousDate?: string) {
    const origin = '00000000-0000-4000-8000-000000000001';
    const id = kind + '-' + (kind === 'plan' ? 'control' : 'inspection') + '-' + origin;
    const design = { [kind]: [{
      id, status: previousDate ? 'executed' : 'planned',
      execution_review: previousDate ? { date: previousDate } : undefined,
    }] };
    const calls: Array<{ sql: string; args: unknown[] }> = [];
    const client = {
      release() {},
      async query(sql: string, args: unknown[]) {
        calls.push({ sql, args });
        if (sql.includes('FOR UPDATE')) return { rows: [{
          id: 'a', cycle_id: 'c', kind, legacy_id: id, year: 2025, design,
          activity_status: 'planned', cycle_status: 'active',
        }] };
        return { rows: [{ id: 'exec' }] };
      },
    };
    const execute = (path: string) => createActivityExecution(
      { connect: async () => client } as unknown as Parameters<typeof createActivityExecution>[0],
      { tenantId: 'demo', userId: 'test', requestId: 'test' }, 'a',
      { executed_on: '2025-04-17', participants: 2, evidence_path: path,
        evidence_name: 'acta.pdf', outcome: 'ineffective', review_notes: 'Repetir la intervención' },
    );
    return { calls, execute };
  }

  it.each(['plan', 'training'] as const)('sincroniza %s con su origen', async kind => {
    const { calls, execute } = fixture(kind);
    await execute('demo/acta.pdf');
    const saved = calls.find(c => c.sql.includes('UPDATE sst.cycles'))!;
    expect(JSON.parse(String(saved.args[1]))[kind][0]).toMatchObject({
      status: 'executed', progress: 100, evidence_path: 'demo/acta.pdf',
      execution_review: { date: '2025-04-17', outcome: 'ineffective' },
    });
    const target = kind === 'plan' ? 'risk_controls' : 'management_records';
    expect(calls.find(c => c.sql.includes('UPDATE sst.' + target))?.args).toContain('demo/acta.pdf');
    expect(calls.at(-1)?.sql).toBe('COMMIT');
  });

  it('conserva una ejecución tardía sin sustituir el resumen más reciente', async () => {
    const { calls, execute } = fixture('plan', '2025-08-20');
    await execute('demo/abril.pdf');
    expect(calls.some(c => c.sql.includes('INSERT INTO sst.activity_executions'))).toBe(true);
    expect(calls.some(c => c.sql.includes('UPDATE sst.'))).toBe(false);
    expect(calls.at(-1)?.sql).toBe('COMMIT');
  });

  it('descarta una evidencia ajena antes de insertar la ejecución', async () => {
    const { calls, execute } = fixture('plan');
    await expect(execute('otra/acta.pdf')).rejects.toMatchObject({ code: 'bad_request' });
    expect(calls.some(c => c.sql.includes('INSERT INTO'))).toBe(false);
  });
});
