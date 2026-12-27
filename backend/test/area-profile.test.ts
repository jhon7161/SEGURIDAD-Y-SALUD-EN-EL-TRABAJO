import { describe, it, expect } from 'vitest';
import {
  profileInput,
  profileParams,
} from '../src/modules/tenant/hygiene/area-profile.js';
import { createRiskAssessmentSchema } from '../src/modules/tenant/risks/schemas.js';
const id = '6bc8bdc7-2c42-47e4-a190-f31f05c5d300';
const t = {
  id,
  process: 'Consulta',
  activity: 'Atención',
  task: 'Evaluación',
  routine: false,
  positions: [id],
};
const form = { revision: 0, tasks: [t], threats: [], resources: '' };
describe('Ficha anual de área', () => {
  it('conserva la frecuencia no rutinaria', () =>
    expect(profileInput.parse(form).tasks[0]?.routine).toBe(false));
  it('rechaza tareas sin cargo y duplicados', () => {
    for (const tasks of [
      [t, t],
      [{ ...t, positions: [] }],
      [{ ...t, positions: [id, id] }],
    ])
      expect(profileInput.safeParse({ ...form, tasks }).success).toBe(false);
  });
  it('valida el año y la revisión', () => {
    expect(profileParams.safeParse({ areaId: id, year: '2026' }).success).toBe(
      true,
    );
    expect(
      profileParams.safeParse({ areaId: id, year: '2026-01' }).success,
    ).toBe(false);
    expect(profileInput.safeParse({ ...form, revision: -1 }).success).toBe(
      false,
    );
  });
  it('exige el vínculo completo al enviar desde el área y acepta la creación manual', () => {
    const risk = {
      area_id: id,
      hazard_id: id,
      task: 'Evaluar',
      probability: 1,
      consequence: 2,
    };
    expect(createRiskAssessmentSchema.safeParse(risk).success).toBe(true);
    expect(
      createRiskAssessmentSchema.safeParse({
        ...risk,
        area_link: { profile: id },
      }).success,
    ).toBe(false);
  });
});
