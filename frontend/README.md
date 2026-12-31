# OPTIMUS · Frontend

Aplicación React de la plataforma OPTIMUS (talento humano, SG-SST y nómina). Consume Supabase Auth para la sesión y la API Fastify para los datos de negocio.

## Stack

- Vite 8 + React 19 + TypeScript
- Redux Toolkit + RTK Query
- React Router 7
- Supabase JS
- Zod

## Requisitos

- Node.js 20.19+ (probado con Node 22)
- Backend Fastify corriendo en `http://localhost:3000`

## Configuración

1. Copiar `.env.example` a `.env.local`:

   ```powershell
   Copy-Item .env.example .env.local
   ```

2. Completar los valores desde `backend/.env.local`:

   ```text
   VITE_SUPABASE_URL=https://<project-ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon-key>
   VITE_API_URL=http://localhost:3000
   ```

   Solo se usa la clave `anon`. Nunca incluir `SUPABASE_SERVICE_ROLE_KEY` ni `SUPABASE_JWT_SECRET`.

3. Instalar dependencias y arrancar:

   ```powershell
   npm install
   npm run dev
   ```

   La app queda en `http://localhost:5173/login`.

## Scripts

| Comando | Descripción |
|---|---|
| `npm run dev` | Servidor de desarrollo con HMR |
| `npm run build` | Typecheck (`tsc -b`) y build de producción |
| `npm run lint` | Lint con `oxlint` |
| `npm run preview` | Sirve el build de producción |
| `npm run test:e2e` | Playwright: flujo real, contrato HTTP y accesibilidad |

> El build actual puede advertir que un chunk supera 500 KB. Es una advertencia de tamaño, no un error; se resolverá con code splitting cuando se agreguen más pantallas.

La suite E2E requiere Chrome instalado y el backend en `http://localhost:3000`. La sesión de Supabase se guarda en `sessionStorage`; el fixture `e2e/fixtures.ts` la restaura antes de cargar la aplicación. El runbook completo está en `docs/PRUEBAS-NO-FUNCIONALES.md`.

## Rutas

| Ruta | Acceso | Estado |
|---|---|---|
| `/login` | Público | Login, recuperación de contraseña y acceso por empresa |
| `/restablecer-contrasena` | Público con enlace de recuperación | Define la nueva contraseña |
| `/cambiar-contrasena` | Autenticado | Cambio de contraseña |
| `/plataforma` | Solo `platform_admin` | Empresas, planes, licencias y facturación |
| `/app` | Usuario de empresa | Marcador con el contexto JWT |
| `/` | Público | Redirige según la sesión |

## Flujo de autenticación

1. `supabase.auth.signInWithPassword` crea la sesión.
2. El frontend llama a `GET /v1/auth/context` con el JWT.
3. Fastify devuelve `platform_admin`, `tenant_id`, roles, permisos, sedes y estado de facturación.
4. Las guardas de ruta deciden entre `/plataforma`, `/app` y `/login`.
5. `supabase.auth.onAuthStateChange` mantiene la sesión sincronizada con Redux.

## Acceso local del superadministrador

La cuenta `jho_nn@hotmail.com` se creó confirmada por Admin API, sin enviar correo. Para el acceso local se generó una contraseña temporal en:

```text
../backend/.local/superadmin-password.txt
```

Pasos:

1. Entrar a `http://localhost:5173/login` con el correo y la contraseña temporal (la línea inmediatamente debajo de `Contraseña temporal:` en el archivo).
2. Ir a **Cambiar contraseña** y definir la contraseña definitiva.
3. Eliminar `backend/.local/superadmin-password.txt`.

El flujo de recuperación de contraseña está implementado en el frontend. Para recibir correos en un entorno real hay que configurar SMTP, la plantilla de recuperación y la Redirect URL `https://<dominio>/restablecer-contrasena` en Supabase Auth; ver `../docs/PRODUCCION.md`.

## Solución de problemas

- **`Faltan VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY`**: revisar que `.env.local` exista en `frontend/`, que las variables empiecen con `VITE_` y que el archivo no tenga BOM.
- **Error de CORS**: confirmar que el backend corre en `http://localhost:3000` y que `CORS_ORIGINS` incluye `http://localhost:5173`.
- **401 en `/v1/auth/context`**: cerrar sesión y volver a entrar para refrescar el JWT.
- **Sin datos en el panel**: verificar que el backend tenga la conexión `app_backend` y que el usuario tenga `platform_admin: true`.

## Seguridad

- No hay secretos de servicio en el bundle.
- La sesión se persiste en el almacenamiento local del navegador mediante Supabase JS.
- Los permisos reales se validan en la base de datos con RLS y en Fastify con los guards; el frontend solo oculta rutas.
