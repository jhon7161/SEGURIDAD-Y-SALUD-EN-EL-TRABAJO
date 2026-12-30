import { describe, expect, it } from 'vitest';
import { createFakePool, ok } from './helpers/fake-db.js';
import {
  createRiskAssessment,
  createRiskControl,
  deleteRiskAssessment,
  updateRiskControl,
} from '../src/modules/tenant/risks/service.js';

const actor = {
  tenantId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  userId: '99999999-9999-4999-8999-999999999999',
  requestId: 'request-gtc',
};
const hazardId = '11111111-1111-4111-8111-111111111111';
const positionId = '22222222-2222-4222-8222-222222222222';
const assessmentId = '33333333-3333-4333-8333-333333333333';
const controlId = '44444444-4444-4444-8444-444444444444';

function closedPool() {
  return createFakePool((sql) => {
    if (sql.includes('FROM sst.hazard_catalog')) return ok([{ id: hazardId }]);
    if (sql.includes('FROM core.positions')) return ok([{ id: positionId }]);
    if (sql.includes('FROM sst.cycles')) return ok([{ status: 'closed' }]);
    if (sql.includes('SELECT evaluation_date::text')) {
      return ok([{ evaluation_date: '2026-05-01' }]);
    }
    if (sql.includes('FROM sst.risk_assessments r')) {
      return ok([{ id: assessmentId, evaluation_date: '2026-05-01' }]);
    }
    if (sql.includes('FROM sst.risk_controls')) {
      return ok([
        {
          id: controlId,
          risk_assessment_id: assessmentId,
          control_type: 'eliminacion',
          description: 'Control de prueba',
          hierarchy_order: 1,
          responsible: 'SST',
          due_date: null,
          status: 'pendiente',
          evidence_path: null,
        },
      ]);
    }
    return ok();
  });
}

describe('integridad anual GTC 45', () => {
  it('impide crear valoraciones de una vigencia cerrada', async () => {
    const fake = closedPool();
    await expect(
      createRiskAssessment(fake.pool, actor, {
        hazard_id: hazardId,
        position_id: positionId,
        task: 'Tarea de prueba',
        workers_exposed: 1,
        probability: 2,
        consequence: 2,
        evaluation_date: '2026-05-01',
      }),
    ).rejects.toMatchObject({ code: 'conflict' });
    expect(
      fake.queries.some((query) => query.sql.includes('INSERT INTO sst.risk_assessments')),
    ).toBe(false);
  });

  it('impide eliminar valoraciones de una vigencia cerrada', async () => {
    const fake = closedPool();
    await expect(
      deleteRiskAssessment(fake.pool, actor, assessmentId),
    ).rejects.toMatchObject({ code: 'conflict' });
    expect(
      fake.queries.some((query) =>
        query.sql.includes('UPDATE sst.risk_assessments'),
      ),
    ).toBe(false);
  });

  it('impide crear o editar controles de una vigencia cerrada', async () => {
    const creation = closedPool();
    await expect(
      createRiskControl(creation.pool, actor, assessmentId, {
        control_type: 'eliminacion',
        description: 'Control de prueba',
        hierarchy_order: 1,
        status: 'pendiente',
      }),
    ).rejects.toMatchObject({ code: 'conflict' });
    expect(
      creation.queries.some((query) =>
        query.sql.includes('INSERT INTO sst.risk_controls'),
      ),
    ).toBe(false);

    const update = closedPool();
    await expect(
      updateRiskControl(update.pool, actor, controlId, {
        expected_status: 'pendiente',
        expected_evidence_path: null,
        status: 'implementado',
      }),
    ).rejects.toMatchObject({ code: 'conflict' });
    expect(
      update.queries.some((query) =>
        query.sql.includes('UPDATE sst.risk_controls'),
      ),
    ).toBe(false);
  });
});
