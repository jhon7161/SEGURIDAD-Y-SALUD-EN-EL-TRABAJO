import { describe, expect, it } from 'vitest';
import {
  assessRelocationCompatibility,
  type ActiveRestriction,
} from '../src/modules/tenant/relocations/service.js';

function restriction(
  overrides: Partial<ActiveRestriction> = {},
): ActiveRestriction {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    description: 'No levantar cargas mayores a 10 kg',
    is_permanent: false,
    end_date: '2026-12-31',
    max_risk_level: 'III',
    ...overrides,
  };
}

describe('relocation compatibility', () => {
  it('bloquea cuando el riesgo destino supera el máximo de la restricción', () => {
    const result = assessRelocationCompatibility('II', 'IV', [restriction()]);

    expect(result.blocked).toBe(true);
    expect(result.reasons[0]).toContain('superior al máximo III');
    expect(result.requires_confirmation).toBe(true);
  });

  it('permite un destino con riesgo igual o menor al máximo', () => {
    const result = assessRelocationCompatibility('IV', 'III', [restriction()]);

    expect(result.blocked).toBe(false);
    expect(result.reasons).toHaveLength(0);
    expect(result.requires_confirmation).toBe(true);
  });

  it('marca aumento de riesgo aunque no bloquee', () => {
    const result = assessRelocationCompatibility('II', 'IV', [
      restriction({ max_risk_level: null }),
    ]);

    expect(result.blocked).toBe(false);
    expect(result.risk_increase).toBe(true);
  });

  it('no exige confirmación cuando no hay restricciones activas', () => {
    const result = assessRelocationCompatibility('II', 'V', []);

    expect(result.blocked).toBe(false);
    expect(result.requires_confirmation).toBe(false);
    expect(result.risk_increase).toBe(true);
  });

  it('acumula los motivos de varias restricciones', () => {
    const result = assessRelocationCompatibility('I', 'V', [
      restriction(),
      restriction({
        id: '22222222-2222-4222-8222-222222222222',
        description: 'Evitar turnos nocturnos',
        max_risk_level: 'II',
      }),
    ]);

    expect(result.blocked).toBe(true);
    expect(result.reasons).toHaveLength(2);
  });
});
