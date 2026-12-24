import { describe, expect, it } from 'vitest';
import {
  activitySearchSchema,
  criticalActivitySchema,
  siteActivitySchema,
  updateTenantActivitySchema,
} from '../src/modules/tenant/economic-activity/schemas.js';

describe('esquemas de actividad económica SST', () => {
  it('normaliza la búsqueda y aplica paginación por defecto', () => {
    const parsed = activitySearchSchema.parse({});
    expect(parsed.page).toBe(1);
    expect(parsed.page_size).toBe(20);
  });

  it('acepta una actividad principal de 7 dígitos', () => {
    const parsed = updateTenantActivitySchema.parse({
      main_activity_code: '5861001',
      use_activity_risk: true,
      secondary_activity_codes: ['2862101'],
    });
    expect(parsed.main_activity_code).toBe('5861001');
    expect(parsed.force_full_set_on_critical).toBe(false);

    const explicit = updateTenantActivitySchema.parse({
      main_activity_code: '5861001',
      force_full_set_on_critical: true,
    });
    expect(explicit.force_full_set_on_critical).toBe(true);
  });

  it('rechaza un ajuste de riesgo sin motivo suficiente', () => {
    const result = updateTenantActivitySchema.safeParse({
      main_activity_code: '5861001',
      risk_override: 'IV',
      risk_override_reason: 'corto',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(
        result.error.issues.some((issue) =>
          issue.path.includes('risk_override_reason'),
        ),
      ).toBe(true);
    }
  });

  it('rechaza la actividad principal repetida como secundaria', () => {
    const result = updateTenantActivitySchema.safeParse({
      main_activity_code: '5861001',
      secondary_activity_codes: ['5861001'],
    });
    expect(result.success).toBe(false);
  });

  it('rechaza actividades secundarias duplicadas', () => {
    const result = updateTenantActivitySchema.safeParse({
      main_activity_code: '5861001',
      secondary_activity_codes: ['2862101', '2862101'],
    });
    expect(result.success).toBe(false);
  });

  it('valida el motivo del ajuste de riesgo de una sede', () => {
    const valid = siteActivitySchema.safeParse({
      site_id: '11111111-1111-4111-8111-111111111111',
      activity_code: '4492301',
      risk_override: 'IV',
      risk_override_reason: 'Clasificación de la ARL para la sede',
    });
    expect(valid.success).toBe(true);

    const invalid = siteActivitySchema.safeParse({
      site_id: '11111111-1111-4111-8111-111111111111',
      risk_override: 'IV',
    });
    expect(invalid.success).toBe(false);
  });

  it('valida una actividad crítica y su fecha de fin', () => {
    const parsed = criticalActivitySchema.parse({
      activity_code: 'IONIZING_RADIATION',
      start_date: '2026-01-01',
      end_date: '2026-12-31',
      notes: 'Dosimetría mensual',
    });
    expect(parsed.activity_code).toBe('IONIZING_RADIATION');

    const invalid = criticalActivitySchema.safeParse({
      activity_code: 'con espacios',
    });
    expect(invalid.success).toBe(false);
  });
});
