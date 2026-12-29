// Verificar destinos antes de cargar las suites que crean empresas y usuarios temporales.
export function checkTestTarget(env, mode) {
  const required = ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY',
    'DATABASE_URL_APP_BACKEND', 'SUPABASE_DB_PASSWORD'];
  if (mode === 'e2e') required.push('E2E_EMAIL', 'E2E_PASSWORD', 'E2E_AUDITOR_PASSWORD');
  const missing = required.filter(key => !env[key]?.trim());
  if (missing.length) throw new Error('Faltan secretos de pruebas: ' + missing.join(', '));

  let api, db, user;
  try {
    api = new URL(env.SUPABASE_URL);
    db = new URL(env.DATABASE_URL_APP_BACKEND);
    user = decodeURIComponent(db.username);
  } catch {
    throw new Error('Revisa las URL de conexión de pruebas.');
  }
  const ref = api.hostname.match(/^([a-z0-9]+)\.supabase\.co$/)?.[1];
  if (!ref || ref === 'rsvxxzleljbnczsmplrw' || api.protocol !== 'https:' ||
      db.protocol !== 'postgresql:' || !db.hostname.endsWith('.pooler.supabase.com') ||
      user !== 'app_backend.' + ref) {
    throw new Error('Usa un proyecto Supabase de pruebas distinto de SSTOPENCODE y su pooler app_backend.');
  }
  if (mode === 'e2e' && (env.E2E_COMPANY_NAME !== 'Clínica Demo Integral' ||
      env.E2E_TENANT_SLUG !== 'demo-integral')) {
    throw new Error('Las pruebas E2E requieren la empresa demo del entorno de pruebas.');
  }
}

try {
  checkTestTarget(process.env, process.argv[2]);
} catch (error) {
  console.error('::error::' + error.message);
  process.exitCode = 1;
}
