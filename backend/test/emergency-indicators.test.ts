import { describe, expect, it } from 'vitest';
import {
  emergencyDesignMetrics,
  summarizePerformance,
} from '../src/modules/tenant/risks/emergency-indicators.js';

describe('indicadores de emergencias', () => {
  it('limita actividades antiguas por sede y amenaza sin sumar orígenes desconocidos', () => {
    const design = { plan: [
      { id: 'plan-threat-a-people', site_id: 'norte' },
      { id: 'plan-threat-b-people', site_id: 'sur' },
      { id: 'plan-threat-a-resources', source_ref: 'a-resources' },
      { id: 'plan-threat-b-processes' },
      { id: 'plan-threat-unknown-people' },
    ] };
    const scope = { sites: new Set(['norte']), threats: new Set(['a']) };
    expect(emergencyDesignMetrics(design, 2027, scope).interventions.planned).toBe(2);
    expect(emergencyDesignMetrics(design, 2027).interventions.planned).toBe(5);
  });

  it('cuenta solo intervenciones y capacitaciones de amenazas de la vigencia', () => {
    const metrics = emergencyDesignMetrics(
      {
        plan: [
          {
            id: 'plan-threat-threat-1-people',
            status: 'executed',
            months: [3, 4],
            execution_review: { date: '2027-04-15', outcome: 'effective' },
          },
          {
            id: 'plan-threat-threat-2-resources',
            status: 'planned',
            months: [5],
          },
          { id: 'plan-control-control-1', status: 'executed', months: [2] },
        ],
        training: [
          {
            id: 'training-threat-threat-1-people',
            status: 'executed',
            months: [],
            execution_review: { date: '2027-06-20', outcome: 'effective' },
          },
          { id: 'training-other', status: 'executed', months: [7] },
        ],
      },
      2027,
    );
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
      planned: 1,
      executed: 0,
    });
    expect(metrics.training.planned).toBe(1);
    expect(metrics.training.executed).toBe(1);
    expect(metrics.training.months[6]).toEqual({
      planned: 1,
      executed: 1,
    });
  });

  it('tolera ciclos ausentes o planes con forma inválida', () => {
    expect(emergencyDesignMetrics(null, 2027)).toEqual({
      interventions: { planned: 0, executed: 0, months: {} },
      training: { planned: 0, executed: 0, months: {} },
    });
    expect(emergencyDesignMetrics({ plan: 'invalido' }, 2027).interventions)
      .toEqual({ planned: 0, executed: 0, months: {} });
  });

  it('resume desempeño ponderado por simulacros y omite tiempos sin dato', () => {
    const summary = summarizePerformance([
      {
        drills: 2,
        objectives: 1,
        response_count: 1,
        response_sum: 120,
        evacuation_count: 2,
        evacuation_sum: 300,
        participation_count: 2,
        expected_sum: 80,
        participants_sum: 60,
      },
      {
        drills: 1,
        objectives: 1,
        response_count: 1,
        response_sum: 60,
        evacuation_count: 0,
        evacuation_sum: 0,
        participation_count: 1,
        expected_sum: 20,
        participants_sum: 20,
      },
    ]);
    expect(summary).toEqual({
      drills: 3,
      objectives: 2,
      averageResponseSeconds: 90,
      averageEvacuationSeconds: 150,
      participationRate: 0.8,
      expectedParticipants: 100,
      participants: 80,
    });
    expect(summarizePerformance([])).toEqual({
      drills: 0,
      objectives: 0,
      averageResponseSeconds: null,
      averageEvacuationSeconds: null,
      participationRate: null,
      expectedParticipants: 0,
      participants: 0,
    });
  });
});
