/**
 * Configuración de la suite E2E.
 *
 * En local usa la demo de OPTIMUS; en CI los valores llegan por variables de
 * entorno para poder apuntar a un proyecto Supabase de staging sin tocar código.
 */
export const e2eEmail = process.env.E2E_EMAIL ?? 'admin@demo-integral.com';
export const e2ePassword = process.env.E2E_PASSWORD ?? '';
export const e2eEmployeeEmail = process.env.E2E_EMPLOYEE_EMAIL ?? 'empleado@demo-integral.com';
export const e2eEmployeePassword = process.env.E2E_EMPLOYEE_PASSWORD ?? e2ePassword;
export const e2eHrEmail = process.env.E2E_HR_EMAIL ?? 'th@demo-integral.com';
export const e2eHrPassword = process.env.E2E_HR_PASSWORD ?? e2ePassword;
export const e2eCompanyName =
  process.env.E2E_COMPANY_NAME ?? 'Clínica Demo Integral';
export const e2eTenantSlug = process.env.E2E_TENANT_SLUG ?? 'demo-integral';
export const e2eAuditorEmail =
  process.env.E2E_AUDITOR_EMAIL ??
  'auditor.ministerio@demo-integral.com';
export const e2eAuditorPassword =
  process.env.E2E_AUDITOR_PASSWORD ?? '';
export const e2eApiUrl = (
  process.env.E2E_API_URL ?? 'http://localhost:3000'
).replace(/\/+$/, '');

export const e2eHealthEmployeeId = process.env.E2E_HEALTH_EMPLOYEE_ID ??
  'b738015c-cf71-4371-8077-f86af26b0530';
