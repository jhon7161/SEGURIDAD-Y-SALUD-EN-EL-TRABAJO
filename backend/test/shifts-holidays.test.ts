import { describe, expect, it } from 'vitest';
import { isColombianHoliday } from '../src/modules/tenant/shifts/holidays.js';

describe('festivos de Colombia', () => {
  it('reconoce festivos fijos', () => {
    expect(isColombianHoliday('2026-01-01')).toBe(true);
    expect(isColombianHoliday('2026-05-01')).toBe(true);
    expect(isColombianHoliday('2026-07-20')).toBe(true);
    expect(isColombianHoliday('2026-08-07')).toBe(true);
    expect(isColombianHoliday('2026-12-08')).toBe(true);
    expect(isColombianHoliday('2026-12-25')).toBe(true);
  });

  it('traslada los festivos Emiliani al lunes', () => {
    expect(isColombianHoliday('2026-01-12')).toBe(true);
    expect(isColombianHoliday('2026-03-23')).toBe(true);
    expect(isColombianHoliday('2026-08-17')).toBe(true);
    expect(isColombianHoliday('2026-11-02')).toBe(true);
    expect(isColombianHoliday('2026-11-16')).toBe(true);
  });

  it('reconoce los festivos de Semana Santa y los móviles', () => {
    expect(isColombianHoliday('2026-04-02')).toBe(true);
    expect(isColombianHoliday('2026-04-03')).toBe(true);
    expect(isColombianHoliday('2026-05-18')).toBe(true);
    expect(isColombianHoliday('2026-06-08')).toBe(true);
    expect(isColombianHoliday('2026-06-15')).toBe(true);
  });

  it('no marca días ordinarios como festivos', () => {
    expect(isColombianHoliday('2026-04-06')).toBe(false);
    expect(isColombianHoliday('2026-10-30')).toBe(false);
    expect(isColombianHoliday('2026-12-24')).toBe(false);
  });
});
