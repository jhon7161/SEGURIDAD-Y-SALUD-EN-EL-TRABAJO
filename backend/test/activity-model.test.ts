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
