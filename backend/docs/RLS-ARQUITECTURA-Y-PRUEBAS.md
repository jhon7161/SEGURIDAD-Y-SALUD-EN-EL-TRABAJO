# Arquitectura de seguridad anidada y pruebas de aislamiento de tenant

Documento de contexto total del proyecto Supabase (`rsvxxzleljbnczsmplrw`).
Complementa `SUPABASE.md` y `BOOTSTRAP.md`.

> ## ✅ Estado: BLOQUE 1 FINALIZADO
> Mapeo y certificación completa de la seguridad anidada de Supabase:
> aislamiento de tenants, rotación de contraseña de DB, aislamiento de Storage,
> y la regla de negocio "usuarios normales solo POST de documentos solicitados"
> con cierre de ciclo de trazabilidad. Todas las pruebas automáticas pasan contra
> el proyecto real. Única acción manual restante: activar
> `auth_leaked_password_protection` en el dashboard.

## 1. Principio rector

> La seguridad **vive anidada en Supabase** (RLS + roles de DB + JWT de Auth como
> capa primaria de protección de datos). El backend Fastify **orquesta** lo que
> requiere lógica de negocio y **no repite código**: las funciones `app.*` son la
> fuente de verdad única, usadas tanto por las políticas RLS como por el back.

## 2. Capas de la seguridad anidada

| Capa | Mecanismo | Dónde |
|------|-----------|-------|
| 1. Identidad (Auth) | JWT firmado; `app.custom_access_token_hook` inyecta `tenant_id`, `membership_id`, `roles`, `permissions`, `site_ids`, `tenant_wide`, `employee_id`, `billing_status` en el claim. | `public.custom_access_token_hook` → `app.custom_access_token_hook` |
| 2. Rol de conexión | `app_backend` = `NOSUPERUSER NOINHERIT NOBYPASSRLS` (sujeto a RLS). `service_role` bypasea RLS (solo operaciones internas controladas). | `supabase/migrations/20261024001300_grants.sql` |
| 3. Contexto de sesión | `app.set_tenant_context(...)` fija GUCs (`app.current_tenant_id`, etc.) con `set_config(..., true)` (locales a la transacción). | `app.*` |
| 4. RLS (denegar por defecto) | 100 políticas en 73 tablas; todas exigen `tenant_id = app.current_tenant_id()` + permisos/alcance. | `supabase/migrations/20261024000800_rls.sql` |
| 5. Permisos/alcance | `has_permission`, `has_tenant_wide_access`, `is_site_accessible`, `tenant_write_allowed` (estado de cobro). | `app.*` |
| 6. Integridad (triggers) | Validación anti-escalada de roles, invitaciones, sedes, contratos; protección de columnas de plataforma; límites de plan/licencia. | `supabase/migrations/20261024000650_trigger_functions.sql` |
| 7. Storage | 14 políticas sobre `storage.objects` que derivan el tenant de la **ruta** (`storage.foldername(name)[1]`) y validan contra `auth.jwt()` (JWT de Auth, **NO** contra GUCs de `app.set_tenant_context`). Por eso el aislamiento de Storage solo se aplica de verdad vía la API de Supabase (donde el JWT del usuario viaja), no por SQL directo como superuser. | `storage.objects` |
| 8. Defensa de esquema | `ensure_rls`: event trigger de Supabase que **habilita RLS automáticamente en TODA tabla nueva** (deny-by-default). | `pg_event_trigger` |

### Esquemas de negocio (RLS activo)
`core`, `billing`, `hr`, `sst`, `audit` (73 tablas, todas con `relrowsecurity=true`,
`force_rls=false`).

### Roles de DB relevantes
- `app_backend`: login, **NOBYPASSRLS**, NOINHERIT. Es el rol de la app.
- `postgres`: dueño de la mayoría de tablas de negocio; **el dueño bypasea RLS por defecto**.
- `supabase_admin`: superuser (gestión de Supabase).
- `authenticated` / `anon` / `service_role`: usados por la Data API / Storage API.
  Se les revocó acceso a los esquemas de negocio (`REVOKE ALL ... FROM PUBLIC, anon, authenticated`).

## 3. TRAMPA CRÍTICA al probar RLS manualmente

En el **SQL Editor de Supabase** te conectas como `postgres`, que es **dueño** de
`core/billing/hr/sst/audit`. El dueño **bypasea RLS** (ninguna tabla tiene
`FORCE ROW LEVEL SECURITY`). Por tanto, si corres las consultas de aislamiento
como `postgres`, **todas pasan de forma falsa** (verías datos de ambos tenants).

Por eso el script de prueba hace `SET ROLE app_backend` (rol sujeto a RLS). La
prueba **TI-CTRL** lo demuestra: la MISMA consulta devuelve todos los sites como
dueño y solo 1 como `app_backend`.

Además, el event trigger `ensure_rls` habilita RLS en tablas nuevas; la tabla de
trabajo de la prueba desactiva RLS explícitamente (`ALTER TABLE ... DISABLE ROW LEVEL SECURITY`).

### 3.1. Limitación de Storage en SQL directo

Las políticas de `storage.objects` validan con `auth.jwt()` (JWT de Auth), no con
`app.set_tenant_context`. En SQL directo como `postgres` (superuser) el RLS se
**bypasea** en todas las tablas, incluida `storage.objects`, por lo que TI-12/TI-13
**no son concluyentes por ese medio**: el INSERT cross-tenant se permite sin pasar
por la política. Por eso el script marca TI-12 como `INCONCLUSO` a propósito.

**Certificación concluyente de Storage → vía API de Supabase** (lo que hace el
frontend en producción, donde `auth.jwt()` sí se evalúa). Script:
`backend/scripts/dev/validate-storage-api.ts`. Crea un usuario real en Auth, lo siembra con una
empresa y membresía `company_admin`, hace login (el `custom_access_token_hook`
inyecta `tenant_id`/`permissions` en el JWT) y prueba:

- Upload a **su propia** ruta de tenant → **PERMITIDO** ✓
- Upload a la ruta de **otro** tenant → **DENEGADO** (RLS) ✓

> Detalle técnico: para que el Storage API evalúe RLS con el JWT del usuario, el
> cliente debe enviar ese JWT como Bearer. Con `@supabase/supabase-js` se logra
> pasando el JWT como la "key" del cliente (`createClient(URL, jwt)`), no con
> anon key + `auth.accessToken` (ese no lo propaga al Storage client).

**Resultado de la validación:** aislamiento de Storage **CERTIFICADO** vía API.

### 3.2. Solicitudes de documentos (usuarios normales solo lo solicitado)

Regla de negocio: **el usuario normal solo puede hacer POST de los documentos que le
soliciten en su empresa**; el administrador de empresa (`company_admin` / acceso
`tenant_wide`) gestiona documentos libremente.

Implementación (migración `20261025020000_document_requests.sql`):

- `hr.document_requests`: qué documento se solicita a qué empleado, por quién y con
  qué estado (`pending` / `fulfilled` / `rejected` / `canceled`).
- `hr.employee_documents.request_id`: vincula el documento subido con su solicitud.
- `app.enforce_requested_document()` (trigger `BEFORE INSERT/UPDATE` en
  `hr.employee_documents`): si el autor **no** es admin de empresa, exige que exista
  una solicitud `pending` para ese empleado + tipo y que el empleado sea el usuario
  actual; si no, lanza `document_not_requested`. (Se usó un trigger y no la política
  RLS `WITH CHECK` porque Postgres no resuelve `NEW` dentro de una subconsulta
  `EXISTS` en esa cláusula.)
- Políticas RLS de `hr.document_requests`: lectura para admins de la empresa o el
  empleado dueño; escritura solo para admins.

Validación: `backend/scripts/dev/validate-doc-requests.ts` crea dos usuarios reales en Auth (uno
normal *site-scoped* y uno admin *tenant_wide*), siembra la empresa con una solicitud
`id_copy` para el empleado del usuario normal, y comprueba como `app_backend`:

- normal sube `id_copy` (solicitado) → **PERMITIDO** ✓
- normal sube `passport` (no solicitado) → **DENEGADO** (`document_not_requested`) ✓
- admin sube `passport` (no solicitado) → **PERMITIDO** ✓ (control)

El script siembra un tenant de prueba y lo elimina al final (DELETE en cascada),
así que **no deja datos de prueba** en el proyecto. La estructura (tabla, función,
trigger) es **permanente** y ya está aplicada en producción.

### Cierre de ciclo de trazabilidad

Cuando un usuario normal sube el documento solicitado, el trigger
`enforce_requested_document()` **consume** la solicitud: la marca `'fulfilled'` y
vincula el documento (`employee_documents.request_id`). Consecuencias:

- La solicitud deja de estar disponible para volver a subir ese tipo sin una
  nueva solicitud (un 2º intento del mismo tipo es **DENEGADO**).
- Queda trazabilidad completa: documento → solicitud → empleado → usuario.
- El admin de empresa no está sujeto a esta restricción (gestiona libremente).

Validado con `backend/scripts/dev/validate-doc-requests.ts` (contra el proyecto real):

- normal sube `id_copy` (solicitado) → **PERMITIDO** + ciclo cerrado ✓
- normal 2ª vez `id_copy` (sin solicitud) → **DENEGADO** ✓
- normal sube `passport` (no solicitado) → **DENEGADO** ✓
- admin sube `passport` (no solicitado) → **PERMITIDO** ✓ (control)

## 4. Cómo correr las pruebas (SQL directo)

Archivo: `supabase/tests/rls-isolation.sql`.

```bash
# Conexión DIRECTA (no el pooler), como postgres o app_backend:
psql "postgresql://postgres.<ref>:<pw>@db.<ref>.supabase.co:5432/postgres" \
  -f supabase/tests/rls-isolation.sql
```

- El script abre y cierra su propia transacción y termina con `ROLLBACK` → **no
  deja rastro** (empresas, sedes, usuarios y objetos de prueba se descartan).
- Hace `SET ROLE app_backend` internamente, así que RLS se aplica de verdad.
- Usa IDs aleatorios para no chocar con datos reales.

### Qué certifica (resultados de la validación automática)
- **TI-01**: contexto de A ve solo su sede (1 fila).
- **TI-02 / TI-03**: la sede y el tenant B son invisibles para A (0 filas).
- **TI-04**: sin contexto, `app_backend` no ve nada (0 filas) — defensa en profundidad.
- **TI-05**: `INSERT` cross-tenant → **DENEGADO** (violación de política RLS).
- **TI-06 / TI-07**: `UPDATE`/`DELETE` cross-tenant afectan 0 filas (RLS filtra).
- **TI-08**: `UPDATE` dentro del propio tenant → permitido (1 fila).
- **TI-09**: simetría — B no ve A.
- **TI-10 / TI-11**: `app_backend` no es superadmin de plataforma y no puede
  escribir `core.platform_admins`.
- **TI-12 / TI-13**: en SQL directo **no son concluyentes** (postgres bypasea RLS en
  Storage). TI-12 queda marcado como `INCONCLUSO`. La certificación real de Storage
  se hace vía **API de Supabase** con `backend/scripts/dev/validate-storage-api.ts` (propio
  PERMITIDO, ajeno DENEGADO).
- **TI-CTRL**: el dueño ve todos los datos; `app_backend` solo los suyos.

## 5. Re-validación automática (opcional)

`backend/scripts/dev/validate-rls.ts` parsea el `.sql` y lo ejecuta contra el proyecto para
confirmar que sigue siendo correcto (usa dos conexiones porque el pooler prohíbe
`SET ROLE`). No reemplaza la corrida del usuario en la conexión directa.

## 6. Pendientes (acción manual)
- **Rotación de contraseña de DB**: ya realizada (dashboard + `backend/scripts/dev/apply-db-password.ts`).
  Queda activar `auth_leaked_password_protection` en el dashboard
  (`Authentication → Providers/Settings`).
- **Migración de solicitudes de documentos**: ya aplicada al proyecto real
  (tabla `hr.document_requests`, columna `request_id`, trigger
  `enforce_requested_document` con cierre de ciclo) y registrada en el tracking de
  Supabase (`20261025020000` y `20261025020100`). Para reconstruir el entorno desde
  cero, los archivos `supabase/migrations/20261025020000_document_requests.sql` y
  `20261025020100_document_requests_fulfill.sql` están listos para
  `supabase db push`.
- Ejecutar `supabase/tests/rls-isolation.sql` en la conexión **directa** para la
  certificación definitiva fuera del pooler.
