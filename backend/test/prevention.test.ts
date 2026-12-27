import { describe, it, expect } from 'vitest';
import {
  guideInput,
  guideParams,
} from '../src/modules/tenant/risks/prevention.js';
const item = '7bed38e2-abe8-46fe-956b-9487f6980ff1';
const data = {
  enabled: true,
  epp: [],
  medical: [],
  measurement: [],
  programs: [],
  training: '',
  inspection: [],
  notes: '',
};
const valid = (patch: Partial<Record<keyof typeof data, unknown>>) =>
  guideInput.safeParse({ revision: 0, item, data: { ...data, ...patch } })
    .success;
describe('Prevención anual', () => {
  it('exige una medida al activar', () => {
    expect(valid({})).toBe(false);
    expect(valid({ enabled: false })).toBe(true);
    expect(valid({ training: 'Tema' })).toBe(true);
  });
  it('valida las referencias', () => {
    expect(valid({ epp: [item] })).toBe(true);
    expect(valid({ medical: ['texto'] })).toBe(false);
    expect(valid({ epp: [item, item] })).toBe(false);
  });
  it('evita puntos duplicados o vacíos', () => {
    expect(valid({ inspection: ['Uno', ' Uno '] })).toBe(false);
    expect(valid({ inspection: ['  '] })).toBe(false);
  });
  it('acepta programas combinados y rechaza duplicados o desconocidos', () => {
    const programs = [
      'visual',
      'psicosocial',
      'osteomuscular',
      'cardiovascular',
      'auditivo',
      'respiratorio',
      'biologico',
      'quimico',
      'dermatologico',
      'radiaciones',
    ];
    expect(valid({ programs })).toBe(true);
    expect(valid({ programs: ['auditivo', 'auditivo'] })).toBe(false);
    expect(valid({ programs: ['desconocido'] })).toBe(false);
  });
  it('limita la vigencia', () => {
    expect(guideParams.parse({ year: '2027' }).year).toBe(2027);
    expect(guideParams.safeParse({ year: 2000 }).success).toBe(false);
  });
});
