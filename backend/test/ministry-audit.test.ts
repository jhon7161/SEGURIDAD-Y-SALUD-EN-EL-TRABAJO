import { describe, expect, it } from 'vitest';
import {
  createAuditSchema,
  updateAuditSchema,
} from '../src/modules/tenant/sst/audit-schemas.js';

describe('auditoría del Ministerio del Trabajo', () => {
  it('exige hallazgos y recomendaciones verificables', () => {
    const short = createAuditSchema.safeParse({
      standard_code: '1.1.2',
      result: 'no_conforme',
      findings: 'corto',
      recommendation: 'corto',
    });
    expect(short.success).toBe(false);

    const valid = createAuditSchema.safeParse({
      standard_code: '1.1.2',
      year: 2026,
      result: 'conforme_con_observaciones',
      severity: 'media',
      findings:
        'La matriz está firmada, pero no demuestra la divulgación a todos los niveles.',
      recommendation:
        'Adjuntar el acta de divulgación y actualizar la matriz antes del cierre.',
    });
    expect(valid.success).toBe(true);
  });

  it('rechaza una actualización vacía y acepta el cierre', () => {
    expect(updateAuditSchema.safeParse({}).success).toBe(false);
    expect(updateAuditSchema.safeParse({ status: 'closed' }).success).toBe(true);
  });

  it('solo admite resultados y severidades del catálogo', () => {
    expect(
      createAuditSchema.safeParse({
        standard_code: '1.1.2',
        result: 'otro',
        findings: 'Hallazgo suficientemente largo.',
        recommendation: 'Recomendación suficientemente larga.',
      }).success,
    ).toBe(false);
    expect(
      createAuditSchema.safeParse({
        standard_code: '1.1.2',
        result: 'conforme',
        severity: 'extrema',
        findings: 'Hallazgo suficientemente largo.',
        recommendation: 'Recomendación suficientemente larga.',
      }).success,
    ).toBe(false);
  });
});
