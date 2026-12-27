import { expect, it } from 'vitest';
import {
  validateControlEvidence,
  checkControlVersion,
} from '../src/modules/tenant/risks/control-evidence.js';
import { updateRiskControlSchema } from '../src/modules/tenant/risks/schemas.js';
const file = '36c052f8-90b0-43ad-838c-79550775fc21.pdf';
const path = 'demo/standards/' + file;
it('permite PDF del tenant y conserva controles sin soporte', () => {
  expect(() => validateControlEvidence('demo', path)).not.toThrow();
  expect(() => validateControlEvidence('demo', null)).not.toThrow();
  expect(updateRiskControlSchema.parse({ status: 'verificado' })).toEqual({
    status: 'verificado',
  });
});
it.each([
  'otra/standards/' + file,
  'demo/standards/../' + file,
  'demo/standards/' + file + '.txt',
  'demo/otro/' + file,
  'https://example.org/' + file,
  '',
])('descarta rutas ajenas o inválidas %s', (x) => {
  expect(() => validateControlEvidence('demo', x)).toThrow();
});
it('detecta verificaciones y reemplazos sobre información desactualizada', () => {
  const row = { status: 'implementado', evidence_path: path };
  expect(() =>
    checkControlVersion(row, { expected_evidence_path: null }),
  ).toThrow();
  expect(() =>
    checkControlVersion(row, { expected_status: 'pendiente' }),
  ).toThrow();
  expect(() =>
    checkControlVersion(row, {
      expected_status: 'implementado',
      expected_evidence_path: path,
    }),
  ).not.toThrow();
  expect(
    updateRiskControlSchema.safeParse({ expected_status: 'implementado' })
      .success,
  ).toBe(false);
  expect(
    updateRiskControlSchema.parse({
      evidence_path: path,
      expected_evidence_path: null,
    }).expected_evidence_path,
  ).toBeNull();
});
