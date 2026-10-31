import { describe, expect, it } from 'vitest';
import {
  rehireEmployeeSchema,
  terminateEmployeeSchema,
} from '../src/modules/tenant/employees/schemas.js';

describe('employee lifecycle schemas', () => {
  it('exige motivo y fecha en el egreso', () => {
    const result = terminateEmployeeSchema.safeParse({
      termination_date: '2026-10-28',
      termination_reason: 'x',
    });
    expect(result.success).toBe(false);
  });

  it('rechaza un reingreso con fin anterior al inicio', () => {
    const result = rehireEmployeeSchema.safeParse({
      site_id: '11111111-1111-4111-8111-111111111111',
      position_id: '22222222-2222-4222-8222-222222222222',
      contract_type: 'fijo',
      start_date: '2026-10-29',
      end_date: '2026-10-28',
      contract_file_path: 'tenant/contracts/reentry.pdf',
    });
    expect(result.success).toBe(false);
  });

  it('acepta un reingreso con contrato firmado y nuevo cargo', () => {
    const result = rehireEmployeeSchema.safeParse({
      site_id: '11111111-1111-4111-8111-111111111111',
      area_id: '33333333-3333-4333-8333-333333333333',
      position_id: '22222222-2222-4222-8222-222222222222',
      contract_type: 'fijo',
      start_date: '2026-10-29',
      end_date: '2027-10-28',
      salary: 4000000,
      contract_file_path: 'tenant/contracts/reentry.pdf',
    });
    expect(result.success).toBe(true);
  });
});
