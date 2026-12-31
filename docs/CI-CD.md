# CI/CD y automatización

El repositorio incluye tres workflows de GitHub Actions:

| Workflow | Cuándo corre | Qué valida |
|---|---|---|
| `CI` | Push a `main`/`develop`, PR y manual | Typecheck, unitarias, build, integración y E2E + accesibilidad |
| `Nightly quality` | Diario 06:00 UTC y manual | Monitoreo sintético y k6 smoke/load contra staging |
| `DAST` | Sábados 07:00 UTC y manual | ZAP baseline del frontend y del API de staging |

Dependabot revisa semanalmente las dependencias de `backend`, `frontend` y las
acciones de GitHub. Cada actualización pasa por el mismo pipeline de CI.

## 1. Secretos y variables

Los jobs `backend`, `sst-postgres`, `integration`, `sst-browser`, `frontend` y
`e2e` son autocontenidos: usan un PostgreSQL temporal o levantan un Supabase
local efímero con `supabase/setup-cli` y `backend/scripts/ci/supabase.mjs`.
No necesitan credenciales de producción ni de staging para ejecutarse.

Configurar en **Settings → Secrets and variables → Actions** solo si se desean
los jobs programados contra staging o el build del frontend con variables
reales:

| Secreto / variable | Uso |
|---|---|
| `SUPABASE_URL` | Opcional para el build del frontend; proyecto de **staging**, no producción |
| `SUPABASE_ANON_KEY` | Opcional para el build del frontend |
| `STAGING_FRONTEND_URL` | Activa el monitoreo sintético y el DAST del frontend |
| `STAGING_API_URL` | Activa el monitoreo sintético, k6 y el DAST del API |

> No usar credenciales de producción en CI. Las pruebas de integración crean y
> eliminan sus propios datos en una instancia local desechable; la suite E2E
> usa la demo sembrada en esa misma instancia.

Mientras `STAGING_FRONTEND_URL` y `STAGING_API_URL` no existan, los jobs
programados de staging se omiten sin fallar.

## 2. Primer push

```powershell
git remote add origin https://github.com/<organizacion>/<repo>.git
git branch -M main
git push -u origin main
```

Luego, en GitHub:

1. **Settings → Branches → Add branch protection rule** para `main`.
2. Exigir los checks:
   - `Backend · typecheck, unitarias y build`
   - `Backend · integración con Supabase`
   - `Frontend · typecheck y build`
   - `Frontend · E2E y accesibilidad`
3. Exigir PR y al menos una aprobación.
4. Bloquear force-push y borrado de la rama.

Los jobs de integración y E2E se ejecutan en PR internos y pushes usando el
Supabase local efímero; no dependen de secretos del repositorio.

## 3. Cómo funciona la suite E2E en CI

En CI, Playwright:

1. Compila backend y frontend.
2. Arranca el API con `npm start` y `RATE_LIMIT_MAX=1000`.
3. Arranca el build de producción con `vite preview` en el puerto 5173.
4. Ejecuta login, páginas, contrato HTTP y Axe.
5. Publica `playwright-report` y `test-results` como artefactos.

En local reutiliza los servidores ya levantados en `5173` y `3000`, por lo que
sigue funcionando con `npx playwright test` sin cambiar nada.

Variables de la suite E2E:

- `PLAYWRIGHT_BASE_URL`: URL del frontend.
- `E2E_API_URL`: URL del API.
- `PLAYWRIGHT_SKIP_WEBSERVER=1`: no arrancar servidores locales (staging).
- `E2E_EMAIL`, `E2E_PASSWORD`, `E2E_COMPANY_NAME`.

## 4. Integración con Supabase

En CI, `backend/scripts/ci/supabase.mjs integration` levanta un proyecto
Supabase local temporal, aplica todas las migraciones y crea el rol
`app_backend` y la empresa de integración. Después `npm run test:integration`
valida RLS, contratos, turnos, SST y emergencias y limpia sus fixtures. No se
requieren secretos del proyecto de producción.

En local, `npm run test:integration` lee las credenciales desde variables de
entorno y, si no existen, desde `backend/.env.local`.

## 5. Ejecución manual

Desde GitHub: **Actions → workflow → Run workflow**.

Equivalente local:

```powershell
# CI completo (sin publicar artefactos)
cd backend; npm run typecheck; npm run lint; npm test; npm run build
cd ..\frontend; npm run typecheck; npm run lint; npm run build; npm run test:standards; npx playwright test

# Integración
cd backend
$env:RUN_DB_INTEGRATION='1'
npm run test:integration

# Monitoreo sintético
.\tests\monitoring\synthetic-check.ps1 `
  -FrontendUrl https://staging.vamostio.com `
  -ApiUrl https://api-staging.vamostio.com

# k6 smoke
.\tests\load\run.ps1 -Profile smoke -ApiUrl https://api-staging.vamostio.com
```

## 6. Limitaciones actuales

- El DAST de ZAP es baseline y no autenticado; para cubrir la SPA autenticada
  hace falta un contexto con script de login.
- Configurar los jobs programados de staging (`STAGING_*`) es opcional; sin
  esas variables el monitoreo sintético, k6 y DAST no se ejecutan.
- La suite E2E espera datos de demostración (empresa, colaboradores y turnos).
  Si staging se crea vacío, hay que ejecutar el seed de demo antes.
- k6 mide endpoints críticos; la siguiente evolución es modelar flujos
  completos de usuario.
