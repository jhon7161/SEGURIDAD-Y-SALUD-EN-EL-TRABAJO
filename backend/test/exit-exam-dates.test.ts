import { describe, expect, it } from 'vitest';
import { createExamSchema } from '../src/modules/tenant/emo/schemas.js';

const exam = { exam_type: 'egreso', employee_id: '12345678-1234-4234-8234-123456789012' };

describe('fechas del examen de egreso', () => {
  it.each(['scheduled', 'performed', 'pending_result', 'finished'])('exige fecha para %s', status => {
    expect(createExamSchema.safeParse({ ...exam, status }).success).toBe(false);
    const field = status === 'scheduled' ? 'scheduled_date' : 'performed_date';
    expect(createExamSchema.safeParse({ ...exam, status, [field]: '2026-02-29' }).success).toBe(false);
    expect(createExamSchema.safeParse({ ...exam, status, [field]: '2026-02-28' }).success).toBe(true);
  });
  it.each(['pending', 'cancelled'])('admite %s sin fecha', status => {
    expect(createExamSchema.safeParse({ ...exam, status }).success).toBe(true);
  });
});
