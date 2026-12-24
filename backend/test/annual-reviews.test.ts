import { describe, it, expect } from 'vitest';
import {
  reviewSchema,
  hazardSchema,
} from '../src/modules/tenant/sst/annual-reviews.js';
import {
  mergeCarryover,
  type EcosystemPlanItem,
} from '../src/modules/tenant/sst/ecosystem-service.js';
const common = {
  title: 'Gestión SST',
  action: 'Actualizar procedimientos',
  due: '2027-03-01',
  reason: 'Cambio de proceso',
  responsible: 'Coordinación',
  verified: false,
};
const law = {
  ...common,
  kind: 'legal',
  article: 'Artículo 1',
  standard: '2.7.1',
  scope: 'pending',
  change: 'new',
  impact: 'Formación',
  starts: '2026-12-01',
  ends: '',
  source: 'https://www.gov.co',
};
const valid = (data: unknown, revision = 0) =>
  reviewSchema.safeParse({ year: 2027, revision, data }).success;
describe('Revisiones anuales', () => {
  it('acepta una obligación con vigencia abierta', () =>
    expect(valid(law)).toBe(true));
  it('excluye fechas invertidas y otras vigencias', () => {
    expect(valid({ ...law, ends: '2026-11-01' })).toBe(false);
    expect(valid({ ...law, ends: '2026-12-31' })).toBe(false);
    expect(valid({ ...law, starts: '2028-01-01' })).toBe(false);
  });
  it('no admite verificar sin decisión ni soporte', () => {
    expect(valid({ ...law, verified: true, evidence: 'Acta' })).toBe(false);
    expect(valid({ ...law, verified: true, scope: 'applies' })).toBe(false);
    expect(
      valid({ ...law, verified: true, scope: 'applies', evidence: 'Acta' }),
    ).toBe(true);
  });
  it('exige fuente HTTPS y revisión coherente', () => {
    expect(valid({ ...law, source: 'http://example.com' })).toBe(false);
    expect(valid(law, 1)).toBe(false);
  });
  it('no acepta puntajes fuera de 1 a 5', () => {
    const residual = {
      ...common,
      kind: 'residual',
      assessment: 'bf7c8ca7-9fed-4fc1-876e-169aef487c32',
      control: '60a4cce6-bb86-4150-aa53-0b68fc5e4f17',
      probability: 3,
      consequence: 5,
    };
    expect(valid(residual)).toBe(true);
    expect(valid({ ...residual, probability: 6 })).toBe(false);
  });
  it('descarta el tenant enviado por el navegador', () => {
    expect(
      hazardSchema.parse({
        tenant_id: 'otra',
        factor: 'seguridad',
        name: 'Equipo',
        description: 'Prueba',
      }),
    ).not.toHaveProperty('tenant_id');
  });
  it('preserva el plan y evita duplicar arrastres', () => {
    const original: EcosystemPlanItem = {
      id: 'manual',
      activity: 'Visita',
      responsible: 'SST',
      standards: [],
      months: [3],
      resource: 'Equipo',
      status: 'planned',
      progress: 0,
    };
    const gap = { ...original, id: 'carry-2026-1.1.1' };
    expect(mergeCarryover(mergeCarryover([original], [gap]), [gap])).toEqual([
      original,
      gap,
    ]);
    expect(() => mergeCarryover(Array(150).fill(original), [gap])).toThrow();
  });
});
