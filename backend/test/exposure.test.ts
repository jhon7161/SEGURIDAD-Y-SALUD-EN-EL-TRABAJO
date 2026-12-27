import { describe, expect, it } from 'vitest';
import {
  exposureInput,
  taskMatches,
  versionOf,
} from '../src/modules/tenant/risks/exposure.js';
const id = '6bc8bdc7-2c42-47e4-a190-f31f05c5d300';
const row = {
  id,
  task_id: id,
  task: 'Consulta',
  process: 'Atención',
  activity: 'Valoración',
  routine: false,
};
const task = { ...row, positions: [id] };
const review = {
  assessment: id,
  revision: 0,
  version: versionOf(row),
  rationale: 'Validación en campo',
};
describe('Perfil de exposición', () => {
  it('solo admite una decisión explícita', () => {
    expect(exposureInput.safeParse(review).success).toBe(false);
  });
  it('exige frecuencia y duración al confirmar', () => {
    const yes = { ...review, decision: 'confirmed', frequency: 'ocasional' };
    for (const minutes of [undefined, 0, -1, 1441, 1.5])
      expect(exposureInput.safeParse({ ...yes, minutes }).success).toBe(false);
    expect(exposureInput.safeParse({ ...yes, minutes: 30 }).success).toBe(true);
  });
  it('descartar no conserva minutos de exposición', () => {
    const no = { ...review, decision: 'excluded' };
    expect(exposureInput.safeParse(no).success).toBe(true);
    expect(exposureInput.safeParse({ ...no, minutes: 30 }).success).toBe(false);
  });
  it('detecta cambios de tarea, actividad y frecuencia', () => {
    expect(taskMatches(row, [task])).toBe(true);
    for (const change of [
      { activity: 'Otra' },
      { routine: true },
      { task: 'Nueva' },
      { id: 'otro' },
    ])
      expect(taskMatches(row, [{ ...task, ...change }])).toBe(false);
  });
  it('revisa la decisión si cambia el estado de un control', () => {
    const a = { ...row, controls: [{ status: 'pendiente' }] };
    const verified = { ...a, controls: [{ status: 'verificado' }] };
    expect(versionOf(a)).not.toBe(versionOf(verified));
    expect(versionOf(a)).toBe(versionOf({ ...a }));
  });
});
