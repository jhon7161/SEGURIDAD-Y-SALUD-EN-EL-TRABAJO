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

Configurar en **Settings → Secrets and variables → Actions**.

### Secretos obligatorios

| Secreto | Uso |
|---|---|
| `SUPABASE_URL` | API y frontend; proyecto de **staging**, no producción |
| `SUPABASE_ANON_KEY` | Clave pública de Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Tareas administrativas del backend en pruebas |
| `DATABASE_URL_APP_BACKEND` | Conexión del rol `app_backend` para integración |
| `SUPABASE_DB_PASSWORD` | Contraseña del rol `postgres` para sembrar fixtures de integración |
| `E2E_EMAIL` | Usuario administrador de la empresa de pruebas |
| `E2E_PASSWORD` | Contraseña de ese usuario |

> No usar las credenciales de producción. Las pruebas de integración crean y
> eliminan empresas `itest` y la suite E2E inicia sesión con `E2E_EMAIL`.

### Variables opcionales

| Variable | Uso |
|---|---|
| `E2E_COMPANY_NAME` | Nombre visible de la empresa; por defecto `Clínica Demo Integral` |
| `STAGING_FRONTEND_URL` | Activa el monitoreo sintético y el DAST del frontend |
| `STAGING_API_URL` | Activa el monitoreo sintético, k6 y el DAST del API |

Mientras `STAGING_FRONTEND_URL` y `STAGING_API_URL` no existan, los jobs
programados se omiten sin fallar.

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

Los jobs de integración y E2E se omiten en PR de forks porque no reciben
secretos. En PR internos y pushes sí se ejecutan.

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

`npm run test:integration` lee las credenciales desde variables de entorno y,
si no existen, desde `backend/.env.local`. En CI solo se usan secretos; no se
escribe ningún archivo con contraseñas.

La suite crea dos empresas aisladas con el prefijo `itest`, valida RLS,
contratos, turnos, SST y emergencias, y limpia los fixtures al finalizar.

## 5. Ejecución manual

Desde GitHub: **Actions → workflow → Run workflow**.

Equivalente local:

```powershell
# CI completo (sin publicar artefactos)
cd backend; npm run typecheck; npm test; npm run build
cd ..\frontend; npm run typecheck; npm run build; npx playwright test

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
- El lint del backend tiene deuda previa; todavía no es un gate obligatorio.
- La suite E2E espera datos de demostración (empresa, colaboradores y turnos).
  Si staging se crea vacío, hay que ejecutar el seed de demo antes.
- k6 mide endpoints críticos; la siguiente evolución es modelar flujos
  completos de usuario.
