import { describe, expect, it } from 'vitest';
import {
  emergencyMetricsFromActivities,
  legacyExecutionDate,
} from '../src/modules/tenant/sst/activity-service.js';
import { activitySourceOf } from '../src/modules/tenant/sst/activity-source.js';

describe('modelo normalizado de actividades', () => {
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
