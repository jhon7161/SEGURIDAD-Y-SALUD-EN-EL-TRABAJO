// @ts-nocheck
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const here = path.dirname(fileURLToPath(import.meta.url));
const raw = fs.readFileSync(path.resolve(here, '..', '.env.local'), 'utf8');
const env = Object.fromEntries(
  raw
    .split(/\r?\n/)
    .filter((line) => line.trim() && !line.trim().startsWith('#') && line.includes('='))
    .map((line) => {
      const i = line.indexOf('=');
      return [line.slice(0, i).trim(), line.slice(i + 1).trim().replace(/^["']|["']$/g, '')];
    }),
);

const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const demoEmails = [
  'admin@demo-integral.com',
  'sst@demo-integral.com',
  'th@demo-integral.com',
  'nomina@demo-integral.com',
  'auditor@demo-integral.com',
  'medico@demo-integral.com',
  'enfermera@demo-integral.com',
  'empleado@demo-integral.com',
  'laboratorio@demo-integral.com',
  'sst.coordinador@demo-integral.com',
];
const logins = [];
for (const email of demoEmails) {
  const attempt = await supabase.auth.signInWithPassword({
    email,
    password: 'DemoVamostio2026!',
  });
  logins.push({
    email,
    ok: Boolean(attempt.data.session),
    error: attempt.error?.message ?? null,
  });
}
const { data, error } = await supabase.auth.signInWithPassword({
  email: 'admin@demo-integral.com',
  password: 'DemoVamostio2026!',
});
if (error || !data.session) throw new Error(error?.message ?? 'Sin sesión');
const token = data.session.access_token;
const api = 'http://localhost:3000';
const headers = { authorization: `Bearer ${token}` };
const context = await fetch(`${api}/v1/auth/context`, { headers }).then((r) => r.json());
const employees = await fetch(`${api}/v1/tenant/employees`, { headers }).then((r) => r.json());
const risks = await fetch(`${api}/v1/tenant/sst/risk-matrix`, { headers }).then((r) => r.json());
const prof = await fetch(`${api}/v1/tenant/sst/profesiograms`, { headers }).then((r) => r.json());
const epp = await fetch(`${api}/v1/tenant/sst/epp/overview`, { headers }).then((r) => r.json());
const committees = await fetch(`${api}/v1/tenant/committees`, { headers }).then((r) => r.json());
const apps = await fetch(`${api}/v1/tenant/recruitment/applications`, { headers }).then((r) => r.json());
const self = await fetch(`${api}/v1/tenant/sst/self-assessment`, { headers }).then((r) => r.json());
const management = await fetch(`${api}/v1/tenant/sst/management-records`, { headers }).then((r) => r.json());
const responsibilities = await fetch(`${api}/v1/tenant/sst/responsibilities`, { headers }).then((r) => r.json());
const standardEvidence = await fetch(`${api}/v1/tenant/sst/standard-evidence`, { headers }).then((r) => r.json());
const sociodemographic = await fetch(`${api}/v1/tenant/employees/sociodemographic`, { headers }).then((r) => r.json());
const sizes = await fetch(`${api}/v1/tenant/employees/sizes`, { headers }).then((r) => r.json());
const stability = await fetch(`${api}/v1/tenant/stability-cases`, { headers }).then((r) => r.json());
const interviews = await fetch(`${api}/v1/tenant/recruitment/interviews`, { headers }).then((r) => r.json());
const previous = await fetch(
  `${api}/v1/tenant/sst/self-assessment?year=${new Date().getUTCFullYear() - 1}`,
  { headers },
).then((r) => r.json());
const purchases = epp.purchases?.map((p) => ({ number: p.request_number, status: p.status, total: p.total }));
const deliveries = await fetch(`${api}/v1/tenant/sst/epp/deliveries`, { headers }).then((r) => r.json());

const employeeClient = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const employeeLogin = await employeeClient.auth.signInWithPassword({
  email: 'empleado@demo-integral.com',
  password: 'DemoVamostio2026!',
});
const employeeToken = employeeLogin.data.session?.access_token;
const employeeHeaders = { authorization: `Bearer ${employeeToken}` };
const myProfile = await fetch(`${api}/v1/tenant/employees/me/profile`, {
  headers: employeeHeaders,
}).then((r) => r.json());
const employeesAttempt = await fetch(`${api}/v1/tenant/employees`, {
  headers: employeeHeaders,
});

console.log(
  JSON.stringify(
    {
      login: 'ok',
      logins,
      tenant_id: context.tenant_id,
      permissions: context.permissions?.length,
      employees: employees.items?.length,
      risks: risks.assessments?.length,
      profesiograms: prof.profesiograms?.length,
      epp_catalog: epp.catalog?.length,
      epp_inventory: epp.inventory?.length,
      special_items: epp.special_items?.length,
      deliveries: deliveries.items?.length,
      purchases,
      committees: committees.items?.map((c) => ({
        type: c.type,
        status: c.status,
        votes: c.election?.votes_cast ?? 0,
        candidates: c.candidates?.length ?? 0,
      })),
      applications: apps.items?.length,
      management_records: management.items?.length,
      responsibilities: responsibilities.items?.length,
      standard_evidence: standardEvidence.items?.length,
      sociodemographic: {
        total: sociodemographic.summary?.total,
        complete: sociodemographic.summary?.complete,
        with_sizes: sociodemographic.summary?.with_sizes,
        average_completion: sociodemographic.summary?.average_completion,
      },
      sizes: sizes.items?.length,
      stability: {
        total: stability.summary?.total,
        active: stability.summary?.active,
        pregnancy: stability.summary?.pregnancy,
        prepension: stability.summary?.prepension,
        disability: stability.summary?.disability,
      },
      recruitment_interviews: interviews.items?.length,
      self_assessment_items: self.items?.length,
      self_assessment_compliance: self.assessment?.compliance_pct,
      self_assessment_compliant: self.items?.filter(
        (item) => item.status === 'compliant',
      ).length,
      self_assessment_status: self.assessment?.status,
      previous_self_assessment: previous.assessment?.status,
      employee_portal: {
        name: myProfile.employee
          ? `${myProfile.employee.first_name} ${myProfile.employee.last_name ?? ''}`.trim()
          : null,
        can_list_all_employees: employeesAttempt.status === 200,
        status_listing: employeesAttempt.status,
      },
    },
    null,
    2,
  ),
);
