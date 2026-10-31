import type { Pool } from 'pg';
import { setPlatformContext, withTransaction } from '../../../lib/db.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import type { PlatformActor } from '../tenants/service.js';

interface PlanRow {
  code: string;
  name: string;
  description: string | null;
  standards_count: number;
  is_active: boolean;
}

interface PlanPriceRow {
  id: string;
  plan_code: string;
  min_users: number;
  max_users: number | null;
  monthly_price_cop: string;
  annual_price_cop: string;
  is_active: boolean;
}

interface PlanEligibilityRow {
  id: string;
  plan_code: string;
  min_workers: number;
  max_workers: number | null;
  risk_levels: string[];
  standards_count: number;
  is_active: boolean;
}

export async function listPlans(pool: Pool, actor: PlatformActor) {
  try {
    return await withTransaction(pool, async (client) => {
      await setPlatformContext(client, actor.userId, actor.requestId);

      const plansResult = await client.query<PlanRow>(
        `SELECT code, name, description, standards_count, is_active
           FROM billing.plans
          WHERE is_active
          ORDER BY standards_count, code`,
      );

      const pricesResult = await client.query<PlanPriceRow>(
        `SELECT id, plan_code, min_users, max_users, monthly_price_cop,
                annual_price_cop, is_active
           FROM billing.plan_prices
          WHERE is_active
          ORDER BY plan_code, min_users`,
      );

      const eligibilityResult = await client.query<PlanEligibilityRow>(
        `SELECT id, plan_code, min_workers, max_workers, risk_levels,
                standards_count, is_active
           FROM billing.plan_eligibility
          WHERE is_active
          ORDER BY plan_code, min_workers`,
      );

      return {
        plans: plansResult.rows,
        prices: pricesResult.rows,
        eligibility: eligibilityResult.rows,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
