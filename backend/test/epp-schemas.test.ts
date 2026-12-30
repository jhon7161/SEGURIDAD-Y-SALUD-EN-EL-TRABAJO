import { describe, expect, it } from 'vitest';
import {
  deliveryQuerySchema,
  purchaseRequestSchema,
} from '../src/modules/tenant/epp/schemas.js';

describe('consultas y compras EPP', () => {
  it('aplica paginación y filtros de vigencia antes de consultar', () => {
    expect(deliveryQuerySchema.parse({})).toEqual({ page: 1, page_size: 20 });
    expect(
      deliveryQuerySchema.parse({
        year: '2027',
        month: '03',
        page: '2',
        page_size: '50',
        area_id: '11111111-1111-4111-8111-111111111111',
        search: 'Paola',
      }),
    ).toMatchObject({
      year: 2027,
      month: 3,
      page: 2,
      page_size: 50,
      search: 'Paola',
    });
    expect(deliveryQuerySchema.safeParse({ page_size: 101 }).success).toBe(
      false,
    );
    expect(deliveryQuerySchema.safeParse({ month: 13 }).success).toBe(false);
  });

  it('admite la vigencia explícita en solicitudes de compra', () => {
    const base = {
      items: [
        {
          epp_id: '11111111-1111-4111-8111-111111111111',
          quantity: 1,
          unit_cost: 1000,
        },
      ],
    };
    expect(
      purchaseRequestSchema.parse({ ...base, year: '2028' }).year,
    ).toBe(2028);
    expect(purchaseRequestSchema.safeParse({ ...base, year: 1999 }).success).toBe(
      false,
    );
  });
});
