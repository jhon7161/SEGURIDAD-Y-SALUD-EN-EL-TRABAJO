import { describe, it, expect } from 'vitest';
import { proposalText } from '../src/modules/tenant/risks/catalog-sync.js';
import {
  updateRiskAssessmentSchema,
  updateRiskControlSchema,
} from '../src/modules/tenant/risks/schemas.js';
describe('Propuestas de la empresa', () => {
  it('conserva el orden de los cinco controles y los saltos internos de CUOC', () => {
    expect(proposalText({ controls: ['A', 'B', 'C', 'D\nD2', 'E'] })).toBe(
      'Eliminación: A\nSustitución: B\nIngeniería: C\nAdministrativos: D · D2\nEPP: E',
    );
    expect(proposalText({ controls: ['A'] })).toBe('');
    expect(proposalText({ steps: ' Ingeniería: B ' })).toBe('Ingeniería: B');
  });
  it('requiere una versión no negativa y notas previas para aceptar', () => {
    const catalog_link = {
      id: 'b494bd38-723f-442c-9153-d8b751546912',
      proposal: 'A',
      revision: 1,
      expected_notes: null,
    };
    expect(
      updateRiskAssessmentSchema.safeParse({ notes: 'A', catalog_link })
        .success,
    ).toBe(true);
    expect(
      updateRiskAssessmentSchema.safeParse({
        catalog_link: { ...catalog_link, revision: -1 },
      }).success,
    ).toBe(false);
    expect(
      updateRiskAssessmentSchema.safeParse({
        catalog_link: { ...catalog_link, expected_notes: undefined },
      }).success,
    ).toBe(false);
  });
  it('permite marcar la implementación antes de verificar', () => {
    expect(
      updateRiskControlSchema.parse({ status: 'implementado' }).status,
    ).toBe('implementado');
  });
});
