import { describe, expect, it } from 'vitest';
import {
  missingDesignRequirements,
  resolveVerifiedStandard,
} from '../src/modules/tenant/sst/ecosystem-service.js';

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
