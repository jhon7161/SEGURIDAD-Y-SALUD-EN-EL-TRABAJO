import { describe, expect, it } from 'vitest';
import {
  overrideStandardSchema,
  saveStandardRecordSchema,
} from '../src/modules/tenant/sst/workspace-schemas.js';
import { STANDARD_DEFINITIONS } from '../src/modules/tenant/sst/standard-definitions.generated.js';

describe('componentes dedicados de estándares SST', () => {
  it('define exactamente 60 componentes con códigos y llaves únicas', () => {
    expect(STANDARD_DEFINITIONS).toHaveLength(60);
    expect(new Set(STANDARD_DEFINITIONS.map((item) => item.code)).size).toBe(60);
    expect(
      new Set(STANDARD_DEFINITIONS.map((item) => item.componentKey)).size,
    ).toBe(60);
  });

  it('solo los tres estándares de fase 1 usan componentes especiales', () => {
    expect(
      STANDARD_DEFINITIONS.filter((item) => item.workspaceType !== 'record').map(
        (item) => [item.code, item.workspaceType, item.componentKey],
      ),
    ).toEqual([
      ['1.1.1', 'responsible', 'Standard111Responsible'],
      ['1.1.3', 'resources', 'Standard113Resources'],
      ['1.1.5', 'high_risk', 'Standard115HighRisk'],
    ]);
  });

  it('exige campos obligatorios en todos los componentes de registro', () => {
    for (const definition of STANDARD_DEFINITIONS) {
      if (definition.workspaceType !== 'record') continue;
      expect(definition.fields.length).toBeGreaterThan(0);
      expect(definition.requiredFields.length).toBeGreaterThan(0);
      expect(
        definition.requiredFields.every((key) =>
          definition.fields.some((field) => field.key === key),
        ),
      ).toBe(true);
    }
  });

  it('valida el guardado del registro y el ajuste manual justificado', () => {
    const record = saveStandardRecordSchema.parse({
      payload: { levels: 'Todos los niveles' },
      status: 'in_progress',
    });
    expect(record.payload).toEqual({ levels: 'Todos los niveles' });

    expect(
      overrideStandardSchema.safeParse({ status: 'partial', reason: 'corto' })
        .success,
    ).toBe(false);
    expect(
      overrideStandardSchema.safeParse({
        status: null,
        reason: 'Revocar el ajuste porque la evidencia ya fue validada.',
      }).success,
    ).toBe(true);
  });
});
