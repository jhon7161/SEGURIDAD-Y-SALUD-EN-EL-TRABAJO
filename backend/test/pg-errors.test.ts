import { describe, expect, it } from 'vitest';
import { mapPostgresError } from '../src/lib/pg-errors.js';

describe('mapPostgresError', () => {
  it('formats plan risk errors from site plan validation with upgrade guidance', () => {
    const error = mapPostgresError({
      code: 'P0001',
      message:
        'site_risk_not_allowed: el riesgo IV supera el permitido por el plan basic (riesgos permitidos: I, II, III)',
    });

    expect(error.code).toBe('site_risk_not_allowed');
    expect(error.statusCode).toBe(422);
    expect(error.message).toContain('Básico');
    expect(error.message).toContain('I, II, III');
    expect(error.message).toContain('mejora tu plan y ponte en contacto');
    expect(error.details).toEqual({
      requested_risk_level: 'IV',
      allowed_risk_levels: ['I', 'II', 'III'],
      plan_code: 'basic',
    });
  });

  it('handles risk errors generated while downgrading a plan', () => {
    const error = mapPostgresError({
      code: 'P0001',
      message:
        'site_risk_not_allowed: la sede Central tiene riesgo V y el plan basic solo permite I, II, III',
    });

    expect(error.code).toBe('site_risk_not_allowed');
    expect(error.message).toContain('V');
    expect(error.message).toContain('I, II, III');
    expect(error.message).toContain('mejora tu plan y ponte en contacto');
  });
});
