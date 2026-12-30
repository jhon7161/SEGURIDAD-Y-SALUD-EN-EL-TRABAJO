import Fastify from "fastify";
import sstEcosystemRoutes from "../src/routes/tenant/sst-ecosystem.js";
import { describe, expect, it } from 'vitest';
import {
  inferActivitySource,
  mergeDesign,
  mergeActivityChanges,
  checkDesignRevision,
  mergeRescheduleHistory,
  missingDesignRequirements,
  normalizeDesign,
  resolveVerifiedStandard,
} from '../src/modules/tenant/sst/ecosystem-service.js';
import { ecosystemDesignSchema } from '../src/modules/tenant/sst/ecosystem-schemas.js';

describe('ecosistema SG-SST - campos de origen y reprogramacion', () => {
  it('valida origen, evidencia e historial en plan y capacitacion', () => {
    const parsed = ecosystemDesignSchema.parse({
      plan: [
        {
          id: 'plan-inspection-11111111-1111-4111-8111-111111111111',
          activity: 'Corregir hallazgo',
          source: 'inspection',
          source_ref: '11111111-1111-4111-8111-111111111111',
          evidence_path: 'tenant/standards/evidence.pdf',
          evidence_name: 'evidence.pdf',
          reschedules: [
            {
              at: '2026-12-28T10:00:00.000Z',
              previous: [1],
              months: [2],
              reason: 'Cambio de sede',
            },
          ],
        },
      ],
      training: [
        {
          id: 'training-threat-11111111-1111-4111-8111-111111111111-people',
          topic: 'Preparar brigada',
          source: 'threat',
          source_ref: '11111111-1111-4111-8111-111111111111',
        },
      ],
    });
    expect(parsed.plan?.[0]?.source).toBe('inspection');
    expect(parsed.plan?.[0]?.reschedules?.[0]?.reason).toBe('Cambio de sede');
    expect(parsed.training?.[0]?.evidence_path).toBeUndefined();
  });
});

describe('ecosistema SG-SST - origen de actividades del plan', () => {
  it('infiere la fuente y la referencia desde los identificadores existentes', () => {
    expect(inferActivitySource('plan-control-abc-123')).toEqual({
      source: 'control',
      source_ref: 'abc-123',
    });
    expect(inferActivitySource('plan-atel-22222222-2222-4222-8222-222222222222'))
      .toEqual({
        source: 'atel',
        source_ref: '22222222-2222-4222-8222-222222222222',
      });
    expect(
      inferActivitySource(
        'plan-threat-11111111-1111-4111-8111-111111111111-resources',
      ),
    ).toEqual({
      source: 'threat',
      source_ref: '11111111-1111-4111-8111-111111111111',
    });
    expect(inferActivitySource('legal-33333333-3333-4333-8333-333333333333'))
      .toEqual({
        source: 'legal',
        source_ref: '33333333-3333-4333-8333-333333333333',
      });
    expect(inferActivitySource('2026-plan-1')).toBeNull();
  });

  it('conserva el historial de reprogramacion y registra cambios de meses', () => {
    const previous = {
      months: [2, 3],
      reschedules: [
        {
          at: '2026-12-01T10:00:00.000Z',
          previous: [2],
          months: [2, 3],
          reason: 'Ampliar cobertura',
        },
      ],
    };
    expect(mergeRescheduleHistory(previous, previous.reschedules, [2, 3]))
      .toEqual(previous.reschedules);
    const changed = mergeRescheduleHistory(previous, [], [4]);
    expect(changed).toHaveLength(2);
    expect(changed.at(-1)).toMatchObject({
      previous: [2, 3],
      months: [4],
      reason: 'Ajuste de cronograma',
    });
    const explicit = mergeRescheduleHistory(previous, [
      {
        at: '2026-12-02T10:00:00.000Z',
        previous: [2, 3],
        months: [4],
        reason: 'Cambio de sede',
      },
    ], [4]);
    expect(explicit).toHaveLength(2);
    expect(explicit.at(-1)?.reason).toBe('Cambio de sede');
  });
});

describe('ecosistema SG-SST - cancelacion, reevaluacion y evidencia', () => {
  const inspectionId = '11111111-1111-4111-8111-111111111111';

  it('normaliza cancelacion de origen, reevaluacion y evidencia legacy', () => {
    const design = normalizeDesign(
      {
        plan: [
          {
            id: `plan-inspection-${inspectionId}`,
            activity: 'Corregir hallazgo',
            status: 'cancelled',
            cancel_reason: 'El hallazgo ya no aplica',
            cancel_source: 'origin',
            evidence_path: 'tenant/e.pdf',
            evidence_name: 'e.pdf',
            reschedules: [
              {
                at: '2026-12-28T10:00:00.000Z',
                previous: [1],
                months: [2],
                reason: 'Cambio de cronograma',
              },
            ],
          },
          {
            id: 'plan-1',
            activity: 'Actividad ejecutada',
            status: 'executed',
            reevaluation: {
              action_id: 'accion-1',
              status: 'verified',
              effectiveness: 'Eficaz',
              evidence_path: 'tenant/accion.pdf',
            },
          },
          {
            id: 'plan-2',
            activity: 'Sin origen',
            status: 'planned',
          },
        ],
      },
      null,
      null,
    );
    expect(design.plan[0]).toMatchObject({
      source: 'inspection',
      source_ref: inspectionId,
      status: 'cancelled',
      cancel_reason: 'El hallazgo ya no aplica',
      cancel_source: 'origin',
      evidence_path: 'tenant/e.pdf',
      evidence_name: 'e.pdf',
    });
    expect(design.plan[0]?.reschedules).toHaveLength(1);
    expect(design.plan[1]?.reevaluation).toMatchObject({
      action_id: 'accion-1',
      status: 'verified',
      effectiveness: 'Eficaz',
    });
    expect(design.plan[2]?.source).toBeUndefined();
  });

  it('mergeDesign conserva la cancelacion y la reevaluacion, y limpia campos al reactivar', () => {
    const existing = normalizeDesign(
      {
        plan: [
          {
            id: `plan-inspection-${inspectionId}`,
            activity: 'Corregir hallazgo',
            status: 'cancelled',
            cancel_reason: 'Cancelada por el origen',
            cancel_source: 'origin',
            cancelled_at: '2026-12-27T09:00:00.000Z',
          },
          {
            id: 'plan-1',
            activity: 'Actividad ejecutada',
            status: 'executed',
            evidence_path: 'tenant/e.pdf',
            evidence_name: 'e.pdf',
            reevaluation: { action_id: 'accion-1', status: 'planned' },
          },
        ],
      },
      null,
      null,
    );
    const merged = mergeDesign(
      existing,
      ecosystemDesignSchema.parse({
        plan: [
          {
            id: `plan-inspection-${inspectionId}`,
            activity: 'Corregir hallazgo',
            status: 'cancelled',
          },
          {
            id: 'plan-1',
            activity: 'Actividad ejecutada',
            status: 'executed',
            evidence_path: null,
          },
          {
            id: 'plan-2',
            activity: 'Reactivada',
            status: 'planned',
            cancel_reason: 'Motivo anterior',
            cancel_source: 'origin',
          },
        ],
      }),
    );
    expect(merged.plan[0]).toMatchObject({
      status: 'cancelled',
      cancel_reason: 'Cancelada por el origen',
      cancel_source: 'origin',
      cancelled_at: '2026-12-27T09:00:00.000Z',
    });
    expect(merged.plan[1]).toMatchObject({
      status: 'executed',
      reevaluation: { action_id: 'accion-1', status: 'planned' },
    });
    expect(merged.plan[1]?.evidence_path).toBeUndefined();
    expect(merged.plan[1]?.evidence_name).toBeUndefined();
    expect(merged.plan[2]?.cancel_reason).toBeUndefined();
    expect(merged.plan[2]?.cancel_source).toBeUndefined();
  });

  it('no exige plan ni capacitacion cuando todas las actividades estan canceladas', () => {
    const missing = missingDesignRequirements({
      context: {
        scope: 'Sede principal',
        sites: [],
        processes: [],
        worker_count: 10,
      },
      direction: {
        policy: 'Política SST',
        objectives: [{ id: 'obj-1' }],
      },
      plan: [{ id: 'plan-1', status: 'cancelled' }],
      training: [{ id: 'training-1', status: 'cancelled' }],
    });
    expect(missing).toHaveLength(2);
    expect(missing.join(' | ')).toContain('plan de trabajo');
    expect(missing.join(' | ')).toContain('capacitación');
  });
});

describe('ecosistema SG-SST · puntaje verificado con evidencia', () => {
  it('verifica un estándar declarado cumple con evidencia vigente', () => {
    const result = resolveVerifiedStandard({
      declaredStatus: 'compliant',
      weight: 5,
      validCount: 1,
      expiringCount: 0,
    });
    expect(result.verifiedStatus).toBe('verified');
    expect(result.verifiedScore).toBe(5);
    expect(result.hasValidEvidence).toBe(true);
  });

  it('la evidencia por vencer (<= 30 días) sigue contando como vigente', () => {
    const result = resolveVerifiedStandard({
      declaredStatus: 'compliant',
      weight: 4,
      validCount: 0,
      expiringCount: 1,
    });
    expect(result.verifiedStatus).toBe('verified');
    expect(result.verifiedScore).toBe(4);
  });

  it('un estándar cumple sin evidencia vigente queda como declarado sin soporte y vale 0', () => {
    const result = resolveVerifiedStandard({
      declaredStatus: 'compliant',
      weight: 7.5,
      validCount: 0,
      expiringCount: 0,
    });
    expect(result.verifiedStatus).toBe('declared_only');
    expect(result.verifiedScore).toBe(0);
    expect(result.hasValidEvidence).toBe(false);
  });

  it('un registro automático conforme verifica el estándar sin PDF cargado', () => {
    const result = resolveVerifiedStandard({
      declaredStatus: 'compliant',
      weight: 3,
      validCount: 0,
      expiringCount: 0,
      autoStatus: 'compliant',
    });
    expect(result.verifiedStatus).toBe('verified');
    expect(result.verifiedScore).toBe(3);
    expect(result.hasAutoEvidence).toBe(true);
  });

  it('un registro automático parcial o no conforme no verifica por sí solo', () => {
    for (const autoStatus of ['partial', 'non_compliant']) {
      const result = resolveVerifiedStandard({
        declaredStatus: 'compliant',
        weight: 3,
        validCount: 0,
        expiringCount: 0,
        autoStatus,
      });
      expect(result.verifiedStatus).toBe('declared_only');
      expect(result.verifiedScore).toBe(0);
    }
  });

  it('no aplica conserva el peso completo según la Resolución 0312', () => {
    const result = resolveVerifiedStandard({
      declaredStatus: 'not_applicable',
      weight: 2.5,
      validCount: 0,
      expiringCount: 0,
    });
    expect(result.verifiedStatus).toBe('not_applicable');
    expect(result.verifiedScore).toBe(2.5);
  });

  it('declarado parcial queda en progreso y no suma puntos verificados', () => {
    const result = resolveVerifiedStandard({
      declaredStatus: 'partial',
      weight: 6,
      validCount: 2,
      expiringCount: 1,
    });
    expect(result.verifiedStatus).toBe('in_progress');
    expect(result.verifiedScore).toBe(0);
    expect(result.hasValidEvidence).toBe(true);
  });

  it('pendiente con evidencia vigente queda en progreso; pendiente sin evidencia queda pendiente', () => {
    const withEvidence = resolveVerifiedStandard({
      declaredStatus: 'pending',
      weight: 4,
      validCount: 1,
      expiringCount: 0,
    });
    expect(withEvidence.verifiedStatus).toBe('in_progress');
    expect(withEvidence.verifiedScore).toBe(0);

    const withoutEvidence = resolveVerifiedStandard({
      declaredStatus: 'pending',
      weight: 4,
      validCount: 0,
      expiringCount: 0,
    });
    expect(withoutEvidence.verifiedStatus).toBe('pending');
  });

  it('no cumple nunca suma puntaje verificado, aunque tenga evidencia vigente', () => {
    const result = resolveVerifiedStandard({
      declaredStatus: 'non_compliant',
      weight: 5,
      validCount: 1,
      expiringCount: 0,
    });
    expect(result.verifiedStatus).toBe('non_compliant');
    expect(result.verifiedScore).toBe(0);
  });

  it('la evidencia clínica restringida no verifica sin permiso sst.medical.read', () => {
    const restricted = resolveVerifiedStandard({
      declaredStatus: 'compliant',
      weight: 5,
      validCount: 3,
      expiringCount: 1,
      evidenceRestricted: true,
    });
    expect(restricted.verifiedStatus).toBe('declared_only');
    expect(restricted.verifiedScore).toBe(0);
    expect(restricted.hasValidEvidence).toBe(false);

    const allowed = resolveVerifiedStandard({
      declaredStatus: 'compliant',
      weight: 5,
      validCount: 3,
      expiringCount: 1,
      evidenceRestricted: false,
    });
    expect(allowed.verifiedStatus).toBe('verified');
    expect(allowed.verifiedScore).toBe(5);
  });
});

describe('ecosistema SG-SST · requisitos para publicar el diseño', () => {
  const completeDesign = {
    context: {
      scope: 'Clínica ambulatoria con dos sedes',
      sites: ['Bogotá'],
      processes: ['Consulta externa'],
      worker_count: 22,
    },
    direction: {
      policy: 'Política de SST',
      objectives: [{ id: 'obj-1' }],
    },
    plan: [{ id: 'plan-1' }],
    training: [{ id: 'training-1' }],
  };

  it('acepta un diseño completo', () => {
    expect(missingDesignRequirements(completeDesign)).toEqual([]);
  });

  it('exige alcance, trabajadores, política, objetivos, plan y capacitación', () => {
    const empty = {
      context: { scope: '', sites: [], processes: [], worker_count: 0 },
      direction: { policy: '', objectives: [] },
      plan: [],
      training: [],
    };
    const missing = missingDesignRequirements(empty);
    expect(missing).toHaveLength(6);
    expect(missing.join(' | ')).toContain('alcance');
    expect(missing.join(' | ')).toContain('trabajadores');
    expect(missing.join(' | ')).toContain('política');
    expect(missing.join(' | ')).toContain('objetivo');
    expect(missing.join(' | ')).toContain('plan de trabajo');
    expect(missing.join(' | ')).toContain('capacitación');
  });

  it('un alcance definido por sedes o procesos es válido aunque no tenga texto de alcance', () => {
    const missing = missingDesignRequirements({
      ...completeDesign,
      context: { ...completeDesign.context, scope: '', processes: ['Laboratorio'] },
    });
    expect(missing).toEqual([]);
  });
});

describe('planes escalables SG-SST', () => {
  it('mantiene el responsable y el facilitador de actividades ya ejecutadas', () => {
    const existing = normalizeDesign(
      {
        plan: [
          {
            id: 'plan-1',
            activity: 'Actividad ejecutada',
            responsible: 'Ana SST',
            status: 'executed',
          },
        ],
        training: [
          {
            id: 'training-1',
            topic: 'Capacitación ejecutada',
            facilitator: 'Luis SST',
            status: 'executed',
          },
        ],
      },
      null,
      null,
    );
    const merged = mergeDesign(
      existing,
      ecosystemDesignSchema.parse({
        plan: [
          {
            id: 'plan-1',
            activity: 'Actividad ejecutada',
            responsible: 'Otra persona',
            status: 'executed',
          },
        ],
        training: [
          {
            id: 'training-1',
            topic: 'Capacitación ejecutada',
            facilitator: 'Otra persona',
            status: 'executed',
          },
        ],
      }),
    );
    expect(merged.plan[0]?.responsible).toBe('Ana SST');
    expect(merged.training[0]?.facilitator).toBe('Luis SST');
  });

  it('admite hasta 5000 actividades por lista y rechaza un elemento adicional', () => {
    const plan = Array.from({ length: 5000 }, (_, index) => ({
      id: `p-${index}`,
      activity: `Actividad ${index}`,
    }));
    expect(ecosystemDesignSchema.safeParse({ plan }).success).toBe(true);
    expect(
      ecosystemDesignSchema.safeParse({
        plan: [...plan, { id: 'p-extra', activity: 'Extra' }],
      }).success,
    ).toBe(false);
  });
});

describe('guardado de planes y capacitaciones', () => {
  it('admite 5.000 actividades en la ruta del diseño y conserva el límite en otras rutas', async () => {
    const app = Fastify({ bodyLimit: 1024 * 1024 });
    // Comprobar el parser real sin invocar servicios, autenticación ni BD.
    app.addHook('preValidation', async (request, reply) => {
      return reply.send({ rows: ecosystemDesignSchema.parse(request.body).plan?.length });
    });
    app.register(sstEcosystemRoutes);
    app.put('/other', async () => ({}));
    const plan = Array.from({ length: 5000 }, (_, i) => ({ id: String(i), activity: 'a'.repeat(220) }));
    const payload = { plan };
    try {
      const response = await app.inject({ method: 'PUT', url: '/sst/ecosystem/cycles/2026/design', payload });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ rows: 5000 });
      expect((await app.inject({ method: 'PUT', url: '/other', payload })).statusCode).toBe(413);
      expect(ecosystemDesignSchema.safeParse({plan:[...plan, plan[0]]}).success).toBe(false);
    } finally {
      await app.close();
    }
  });

  it('conserva filas intactas al editar, reordenar y eliminar en una sola operación', () => {
    const previous = normalizeDesign({
      plan: [{id:'a',activity:'Sin modificar'}, {id:'b',activity:'Baja'}, {id:'c',activity:'Anterior'}],
      training: [{id:'t',topic:'Inducción'}],
    }, null, null);
    const change = ecosystemDesignSchema.parse({
      expected_revision:'r1',
      plan_changes:{order:['c','a'], rows:[{id:'c',activity:'Revisada'}]},
      training_changes:{order:[],rows:[]},
    });
    expect(() => checkDesignRevision(change,'r1')).not.toThrow();
    expect(() => checkDesignRevision(change,'r2')).toThrow(/cambió/);
    expect(() => checkDesignRevision({...change,expected_revision:undefined},'r1')).toThrow(/versión/);
    const merged = mergeActivityChanges(previous, change);
    expect(merged.plan.map(row => row.activity)).toEqual(['Revisada','Sin modificar']);
    expect(merged.plan[1]).toEqual(previous.plan[0]);
    expect(merged.training).toEqual([]);
    expect(previous.training).toHaveLength(1);
    expect(() => mergeActivityChanges(previous, {...change,plan:[]})).toThrow(/ambos/);
    for (const order of [['c','c'], ['c','x'], ['a']]) {
      expect(() => mergeActivityChanges(previous, {...change,plan_changes:{order,rows:change.plan_changes!.rows}})).toThrow();
    }
  });
});
