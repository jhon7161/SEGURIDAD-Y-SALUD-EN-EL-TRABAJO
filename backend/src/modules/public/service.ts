import type { Pool, QueryResultRow } from 'pg';
import { AppError } from '../../lib/errors.js';
import { mapPostgresError } from '../../lib/pg-errors.js';

interface PlatformPageRow {
  slug: string;
  title: string;
  description: string | null;
  content: unknown;
  seo: unknown;
  published_at: Date | null;
}

interface TenantPageRow {
  slug: string;
  title: string;
  description: string | null;
  content: unknown;
  seo: unknown;
  published_at: Date | null;
  display_name: string;
  logo_url: string | null;
  primary_color: string | null;
  city: string | null;
  department: string | null;
  branding: unknown;
  contact: unknown;
  social: unknown;
  login_message: string | null;
}

interface TenantLoginRow {
  slug: string;
  display_name: string;
  logo_url: string | null;
  primary_color: string | null;
  status: string;
  branding: unknown;
  login_message: string | null;
}

interface PublicPlanRow {
  code: string;
  name: string;
  description: string | null;
  standards_count: number;
}

interface PublicPlanPriceRow {
  plan_code: string;
  min_users: number;
  max_users: number | null;
  monthly_price_cop: string;
  annual_price_cop: string;
}

interface PublicPlanEligibilityRow {
  plan_code: string;
  min_workers: number;
  max_workers: number | null;
  risk_levels: string[];
  standards_count: number;
}

function firstRow<T extends QueryResultRow>(
  rows: T[],
  message: string,
): T {
  const row = rows[0];
  if (!row) {
    throw new AppError('not_found', message, 404);
  }
  return row;
}

export async function getPlatformPage(pool: Pool, slug: string) {
  try {
    const result = await pool.query<PlatformPageRow>(
      `SELECT slug, title, description, content, seo, published_at
         FROM app.get_public_platform_page($1)`,
      [slug],
    );

    return firstRow(result.rows, 'Página de plataforma no encontrada');
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getTenantPage(pool: Pool, slug: string) {
  try {
    const result = await pool.query<TenantPageRow>(
      `SELECT slug, title, description, content, seo, published_at,
              display_name, logo_url, primary_color, city, department,
              branding, contact, social, login_message
         FROM app.get_public_tenant_page($1)`,
      [slug],
    );

    return firstRow(result.rows, 'Página pública de empresa no encontrada');
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getTenantLogin(pool: Pool, slug: string) {
  try {
    const result = await pool.query<TenantLoginRow>(
      `SELECT slug, display_name, logo_url, primary_color, status,
              branding, login_message
         FROM app.get_public_tenant_login($1)`,
      [slug],
    );

    const tenant = firstRow(
      result.rows,
      'Empresa no disponible para inicio de sesión',
    );

    return {
      ...tenant,
      login_path: `/empresa/${tenant.slug}/login`,
    };
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getPublicPlans(pool: Pool) {
  try {
    const plansResult = await pool.query<PublicPlanRow>(
      `SELECT code, name, description, standards_count
         FROM public.plans
        ORDER BY standards_count, code`,
    );

    const pricesResult = await pool.query<PublicPlanPriceRow>(
      `SELECT plan_code, min_users, max_users, monthly_price_cop,
              annual_price_cop
         FROM public.plan_prices
        ORDER BY plan_code, min_users`,
    );

    const eligibilityResult = await pool.query<PublicPlanEligibilityRow>(
      `SELECT plan_code, min_workers, max_workers, risk_levels,
              standards_count
         FROM public.plan_eligibility
        ORDER BY plan_code, min_workers`,
    );

    return {
      plans: plansResult.rows,
      prices: pricesResult.rows,
      eligibility: eligibilityResult.rows,
    };
  } catch (error) {
    throw mapPostgresError(error);
  }
}
