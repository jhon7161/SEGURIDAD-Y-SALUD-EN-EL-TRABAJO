import { describe, expect, it } from 'vitest';
import {
  evaluateDosimetry,
  evaluateHygieneValue,
  evaluateManualLimit,
} from '../src/modules/tenant/hygiene/limits.js';

describe('hygiene limits', () => {
  it('marca iluminación por debajo del mínimo como excedida', () => {
    const result = evaluateHygieneValue('illumination', 250);
    expect(result.result).toBe('exceeded');
    expect(result.severity).toBe('critical');
  });

  it('marca iluminación bajo el umbral preventivo como advertencia', () => {
    const result = evaluateHygieneValue('illumination', 450);
    expect(result.result).toBe('warning');
    expect(result.severity).toBe('warning');
  });

  it('acepta iluminación suficiente', () => {
    expect(evaluateHygieneValue('illumination', 600).result).toBe('compliant');
  });

  it('alerta ruido al alcanzar el límite de 85 dB(A)', () => {
    const result = evaluateHygieneValue('noise', 85);
    expect(result.result).toBe('exceeded');
    expect(result.severity).toBe('critical');
  });

  it('advierte ruido desde 80 dB(A)', () => {
    expect(evaluateHygieneValue('noise', 80).result).toBe('warning');
    expect(evaluateHygieneValue('noise', 70).result).toBe('compliant');
  });

  it('evalúa temperatura fuera del rango de confort', () => {
    expect(evaluateHygieneValue('temperature', 17).result).toBe('exceeded');
    expect(evaluateHygieneValue('temperature', 25).result).toBe('warning');
    expect(evaluateHygieneValue('temperature', 22).result).toBe('compliant');
  });

  it('alerta vibración al alcanzar 5 m/s²', () => {
    expect(evaluateHygieneValue('vibration', 5).result).toBe('exceeded');
    expect(evaluateHygieneValue('vibration', 3).result).toBe('warning');
    expect(evaluateHygieneValue('vibration', 1.5).result).toBe('compliant');
  });

  it('evalúa sustancias peligrosas contra el límite específico', () => {
    expect(evaluateManualLimit(9, 10, 'Tolueno', 'ppm').result).toBe(
      'warning',
    );
    expect(evaluateManualLimit(10, 10, 'Tolueno', 'ppm').result).toBe(
      'exceeded',
    );
    expect(evaluateManualLimit(4, 10, 'Tolueno', 'ppm').result).toBe(
      'compliant',
    );
  });

  it('evalúa movimientos repetitivos contra el límite del método', () => {
    expect(
      evaluateManualLimit(9, 8, 'Movimientos repetitivos', 'puntos').result,
    ).toBe('exceeded');
  });
});

describe('dosimetry limits', () => {
  it('marca la dosis mensual en el límite como crítica', () => {
    const result = evaluateDosimetry(1.67, 5);
    expect(result.result).toBe('exceeded');
    expect(result.severity).toBe('critical');
  });

  it('marca la dosis anual acumulada en 20 mSv como crítica', () => {
    const result = evaluateDosimetry(1.5, 20);
    expect(result.result).toBe('exceeded');
    expect(result.severity).toBe('critical');
  });

  it('advierte dosis mensual desde 1 mSv', () => {
    const result = evaluateDosimetry(1.2, 8);
    expect(result.result).toBe('warning');
    expect(result.severity).toBe('warning');
  });

  it('acepta dosis dentro de los umbrales', () => {
    const result = evaluateDosimetry(0.4, 4);
    expect(result.result).toBe('compliant');
    expect(result.severity).toBeNull();
  });
});
