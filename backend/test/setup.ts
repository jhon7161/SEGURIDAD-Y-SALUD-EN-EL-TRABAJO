process.env.NODE_ENV = 'test';
process.env.PORT ??= '3001';
process.env.SUPABASE_URL ??= 'https://example.supabase.co';
process.env.SUPABASE_JWT_SECRET ??=
  'test-secret-test-secret-test-secret-1234567890';
// En CI la integración recibe la URL real por secretos; no se debe sobrescribir.
process.env.DATABASE_URL_APP_BACKEND ??=
  'postgresql://app_backend:test@127.0.0.1:5432/postgres';
process.env.CORS_ORIGINS ??= 'http://localhost:5173';
process.env.APP_PUBLIC_URL ??= 'https://acme-sas.vamostio.com';
