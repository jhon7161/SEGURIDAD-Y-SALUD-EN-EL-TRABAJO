import { updateSelfAssessmentPopulationSchema } from '../src/modules/tenant/sst/schemas.js';
import { describe, expect, it } from 'vitest';
import {
  percentage,
  ratingFor,
  scoreFor,
} from '../src/modules/tenant/sst/service.js';

describe('autoevaluación SST · cálculo', () => {
  it('asigna el peso completo cuando el estándar cumple', () => {
    expect(scoreFor('compliant', 4)).toBe(4);
    expect(scoreFor('compliant', 2.5)).toBe(2.5);
  });

  it('no otorga puntaje parcial: el formato oficial es binario', () => {
    expect(scoreFor('partial', 4)).toBe(0);
    expect(scoreFor('partial', 2.5)).toBe(0);
  });

  it('no asigna puntaje a pendientes o no cumple y sí a no aplica', () => {
    expect(scoreFor('pending', 4)).toBe(0);
    expect(scoreFor('non_compliant', 4)).toBe(0);
    expect(scoreFor('not_applicable', 4)).toBe(4);
  });

  it('normaliza a 100% los planes de 7, 21 y 60 estándares', () => {
    expect(percentage(12.5, 12.5)).toBe(100);
    expect(percentage(37.75, 37.75)).toBe(100);
    expect(percentage(100, 100)).toBe(100);
  });

  it('calcula el porcentaje ponderado y lo redondea a dos decimales', () => {
    expect(percentage(2, 4)).toBe(50);
    expect(percentage(1.25, 2.5)).toBe(50);
    expect(percentage(1, 3)).toBe(33.33);
  });

  it('aplica los umbrales del artículo 28', () => {
    expect(ratingFor(0)).toBe('critico');
    expect(ratingFor(59.99)).toBe('critico');
    expect(ratingFor(60)).toBe('moderadamente_aceptable');
    expect(ratingFor(85)).toBe('moderadamente_aceptable');
    expect(ratingFor(85.01)).toBe('aceptable');
    expect(ratingFor(100)).toBe('aceptable');
  });
});

describe('población adicional de los indicadores', () => {
  const valid = {
    independent_worker_count: 2, cooperative_worker_count: 0,
    student_worker_count: '3', mission_worker_count: 4, contractor_worker_count: 1_000_000,
  };

  it('acepta límites y cantidades enteras de formularios', () => {
    expect(updateSelfAssessmentPopulationSchema.parse(valid)).toEqual({ ...valid, student_worker_count: 3 });
  });

  it.each([null, false, true, '', ' ', -1, 2.5, '2.5', '1e2', 1_000_001])(
    'rechaza %j sin reemplazar una cantidad anterior por cero',
    (value) => {
      expect(updateSelfAssessmentPopulationSchema.safeParse({ ...valid, student_worker_count: value }).success).toBe(false);
    },
  );
});
