# Puesta en producción de OPTIMUS

Esta guía reúne lo necesario para desplegar la aplicación en producción sin
exponer secretos ni mezclar datos reales con pruebas. Las URLs concretas de
producción se definen en el proveedor de despliegue y en Supabase; el
repositorio no las incluye.

## 1. Variables de entorno

Plantillas: `backend/.env.production.example` y
`frontend/.env.production.example`.

Backend (obligatorias en producción):

| Variable | Requisito |
|---|---|
| `NODE_ENV` | `production` |
| `HOST` / `PORT` | `0.0.0.0` y puerto interno detrás del proxy HTTPS |
| `SUPABASE_URL` | URL HTTPS del proyecto de producción |
| `SUPABASE_ANON_KEY` | Clave pública del proyecto |
| `SUPABASE_SERVICE_ROLE_KEY` | Obligatoria para gestionar cuentas y restablecimientos; nunca se expone al frontend |
| `SUPABASE_JWT_SECRET` | Recomendada (mínimo 32 caracteres); si falta se valida el JWT contra Supabase con la clave anon |
| `DATABASE_URL_APP_BACKEND` | Pooler de sesión con el rol `app_backend`, no `postgres` |
| `APP_PUBLIC_URL` | URL HTTPS pública del frontend, sin barra final |
| `APP_BASE_DOMAIN` | Dominio base público sin esquema |
| `CORS_ORIGINS` | Orígenes exactos HTTPS del frontend separados por coma; sin `localhost`, sin HTTP y sin comodines |
| `RATE_LIMIT_MAX` | Límite por IP y minuto (600 por defecto) |
| `COMPLIANCE_EMAIL_ALERTS_ENABLED` | `false` mientras no exista proveedor de correo |

La API valida al arrancar en `NODE_ENV=production` que `SUPABASE_URL`,
`APP_PUBLIC_URL` y `CORS_ORIGINS` sean HTTPS públicos, que el dominio base sea
público y que exista `SUPABASE_SERVICE_ROLE_KEY`. Si algo falta, el proceso no
inicia y muestra el listado de problemas.

Frontend (se incrustan en el build):

| Variable | Requisito |
|---|---|
| `VITE_SUPABASE_URL` | URL HTTPS del proyecto de producción |
| `VITE_SUPABASE_ANON_KEY` | Clave anon; nunca `service_role` |
| `VITE_API_URL` | URL HTTPS pública de la API |
| `VITE_SALES_EMAIL` | Opcional |

El build de producción falla en tiempo de ejecución si falta `VITE_API_URL` o
la configuración de Supabase; no se debe publicar un bundle con valores de
desarrollo.

## 2. Supabase de producción

1. Usar un proyecto Supabase distinto para producción, staging y pruebas
   locales. No ejecutar pruebas destructivas ni seeder sobre producción.
2. Aplicar las migraciones en orden antes de desplegar la API:
   ```powershell
   npx supabase db push --linked --include-all
   ```
   Verificar que `supabase_migrations.schema_migrations` tenga el mismo número
   de versiones que `supabase/migrations` y que no queden nombres nulos.
3. En **Authentication → URL Configuration**:
   - **Site URL:** `https://<app-domain>`
   - **Redirect URLs:**
     - `https://<app-domain>/login`
     - `https://<app-domain>/restablecer-contrasena`
   - Si se usan dominios de empresa o un dominio de staging, añadirlos también
     de forma explícita. No usar `*` ni `localhost` en producción.
4. En **Authentication → Providers → Email**:
   - Configurar SMTP propio (remitente verificado) antes de habilitar
     recuperación o invitaciones por correo.
   - Activar **Leaked password protection** (protección de contraseñas
     filtradas). No es una migración SQL ni un parámetro de `config.toml`.
5. Revisar las plantillas de correo de recuperación y confirmar que conservan
   `{{ .ConfirmationURL }}` para que el enlace llegue a
   `/restablecer-contrasena`.
6. Ejecutar con JWT de prueba las políticas RLS y Storage con dos empresas
   ficticias y dos sedes, y probar la restauración desde copia de seguridad
   (`tests/backup/verify-backup.ps1`).
7. Mantener activas las copias de seguridad/PITR de Supabase y los jobs
   `pg_cron` (por ejemplo `vamostio_expire_invitations`).

## 3. Recuperación de contraseña

El flujo está implementado en el frontend:

1. El usuario entra a `/login` y pulsa **¿Olvidaste tu contraseña?**.
2. Se solicita `resetPasswordForEmail` con `redirectTo` igual a
   `https://<app-domain>/restablecer-contrasena`.
3. Supabase envía el correo (requiere SMTP configurado) y el usuario define
   una contraseña nueva en `/restablecer-contrasena`.
4. Al guardar se cierra la sesión local y se pide iniciar sesión con la nueva
   contraseña.

Si el correo no llega, revisar SMTP, la plantilla de recuperación y que
`https://<app-domain>/restablecer-contrasena` esté en Redirect URLs. Para
pruebas locales, `supabase/config.toml` ya incluye las URLs de
`localhost:5173` y `127.0.0.1:5173`.

## 4. Orden de despliegue

1. Copia de seguridad de la base de datos.
2. Migraciones SQL y verificación de `schema_migrations`.
3. Configurar variables del backend y desplegar la API.
4. Verificar:
   - `GET /health` → 200 (liveness)
   - `GET /health/db` → 200 (readiness)
   - `GET /v1/auth/context` sin token → 401
5. Compilar el frontend con las variables `VITE_*` de producción y publicarlo.
6. Configurar el proxy/hosting:
   - HTTPS obligatorio y redirección HTTP → HTTPS.
   - Cabeceras: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`,
     `Referrer-Policy: strict-origin-when-cross-origin`,
     `Permissions-Policy: camera=(), microphone=(), geolocation=()` y CSP con
     `connect-src` limitado al API y al proyecto Supabase.
   - Fallback SPA hacia `index.html` para rutas de React Router.
   - No cachear `index.html`; cachear hashed assets de `/assets/` con periodo
     largo e inmutable.
7. Verificar login, recuperación de contraseña, un PDF en Storage, una lectura
   y una escritura en una empresa de prueba no productiva.

## 5. Operación y monitoreo

- Configurar `tests/monitoring/synthetic-check.ps1` con `-FrontendUrl` y
  `-ApiUrl` de producción y programarlo (GitHub Actions o el monitor elegido).
- Centralizar logs de la API (Pino JSON) y alertar por errores 5xx, fallos de
  `/health/db`, tasa de 401/429 y errores de Supabase Auth.
- Mantener backups diarios y probar una restauración periódicamente; el
  script `tests/backup/verify-backup.ps1` sirve como base.
- Revisar los advisors de seguridad y rendimiento de Supabase después de cada
  migración.

## 6. Checklist final antes de abrir a usuarios reales

- [ ] Proyecto Supabase de producción separado de staging y pruebas.
- [ ] Migraciones aplicadas y verificadas contra `schema_migrations`.
- [ ] Variables de backend validadas por el arranque en producción.
- [ ] Frontend compilado con `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` y
      `VITE_API_URL` de producción.
- [ ] `APP_PUBLIC_URL`, `CORS_ORIGINS` y Redirect URLs de Auth con HTTPS.
- [ ] SMTP configurado y correo de recuperación probado de extremo a extremo.
- [ ] Leaked password protection activado en Supabase Auth.
- [ ] Backups/PITR activos y restauración ensayada.
- [ ] Monitoreo sintético, logs y alertas activos.
- [ ] RLS y Storage probados con dos empresas ficticias y roles distintos.
- [ ] Sin secretos en el repositorio ni en el bundle del frontend.
