import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Client } from 'pg';
import { loadDbUrls, newClient } from './helpers.js';

const RUN = process.env.RUN_DB_INTEGRATION === '1';
const describeDb = RUN ? describe : describe.skip;

describeDb('integración: catálogo SST de autoevaluación', () => {
  let superuser: Client;

  beforeAll(async () => {
    const urls = loadDbUrls();
    superuser = newClient(urls.superuser);
    await superuser.connect();
  });

  afterAll(async () => {
    await superuser.end().catch(() => undefined);
  });

  it('tiene 60 estándares activos y los sets 7/21/60', async () => {
    const result = await superuser.query<{
      total: number;
      small: number;
      medium: number;
      large: number;
      weight: string;
    }>(
      `SELECT count(*)::int AS total,
              count(*) FILTER (WHERE std_set_small)::int AS small,
              count(*) FILTER (WHERE std_set_medium)::int AS medium,
              count(*) FILTER (WHERE std_set_large)::int AS large,
              sum(weight)::text AS weight
         FROM sst.standards_catalog
        WHERE deleted_at IS NULL`,
    );
    const row = result.rows[0]!;
    expect(row.total).toBe(60);
    expect(row.small).toBe(7);
    expect(row.medium).toBe(21);
    expect(row.large).toBe(60);
    expect(Number(row.weight)).toBe(100);
  });

  it('computa el set legal por riesgo y número de trabajadores', async () => {
    const result = await superuser.query<{
      risk1_9: string;
      count1_9: number;
      risk2_30: string;
      count2_30: number;
      risk3_60: string;
      count3_60: number;
      risk4_9: string;
      count4_9: number;
    }>(
      `SELECT
         app.compute_standard_set(9, 'I')::text AS risk1_9,
         app.standard_set_count(app.compute_standard_set(9, 'I'))::int AS count1_9,
         app.compute_standard_set(30, 'II')::text AS risk2_30,
         app.standard_set_count(app.compute_standard_set(30, 'II'))::int AS count2_30,
         app.compute_standard_set(60, 'III')::text AS risk3_60,
         app.standard_set_count(app.compute_standard_set(60, 'III'))::int AS count3_60,
         app.compute_standard_set(9, 'IV')::text AS risk4_9,
         app.standard_set_count(app.compute_standard_set(9, 'IV'))::int AS count4_9`,
    );
    expect(result.rows[0]).toMatchObject({
      risk1_9: 'small_7',
      count1_9: 7,
      risk2_30: 'medium_21',
      count2_30: 21,
      risk3_60: 'large_60',
      count3_60: 60,
      risk4_9: 'large_60',
      count4_9: 60,
    });
  });

  it('cada set tiene exactamente los estándares que le corresponden', async () => {
    const result = await superuser.query<{
      set_name: string;
      items: number;
      weight: string;
    }>(
      `SELECT 'small_7' AS set_name,
              count(*)::int AS items,
              sum(weight)::text AS weight
         FROM sst.standards_catalog
        WHERE deleted_at IS NULL AND std_set_small
        UNION ALL
       SELECT 'medium_21',
              count(*)::int,
              sum(weight)::text
         FROM sst.standards_catalog
        WHERE deleted_at IS NULL AND std_set_medium
        UNION ALL
       SELECT 'large_60',
              count(*)::int,
              sum(weight)::text
         FROM sst.standards_catalog
        WHERE deleted_at IS NULL AND std_set_large`,
    );
    const bySet = new Map(result.rows.map((row) => [row.set_name, row]));
    expect(bySet.get('small_7')?.items).toBe(7);
    expect(bySet.get('medium_21')?.items).toBe(21);
    expect(bySet.get('large_60')?.items).toBe(60);
    expect(Number(bySet.get('large_60')?.weight)).toBe(100);
  });
});
