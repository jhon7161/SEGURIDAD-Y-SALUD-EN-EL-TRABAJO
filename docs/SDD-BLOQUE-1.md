# SDD — Bloque 1: Núcleo multi-tenant VAMOSTIO

**Estado:** Aprobado — **2026-10-24**.
**Fecha:** 2026-10-24.
**Alcance:** Bloque 1. No incluye nómina, automatización de cobro, dominios personalizados ni módulos SST operativos completos.
**Documento técnico de Supabase:** `backend/docs/SUPABASE.md`.
**Tipos generados:** `backend/src/types/database.ts`.

> Regla de trabajo: no se implementa código de negocio hasta que este SDD sea aprobado. Las dudas de alcance se resuelven antes de escribir endpoints o pantallas.

---

## 1. Objetivo

Construir el núcleo multi-tenant de VAMOSTIO con:

- Superadministrador de plataforma separado de las empresas.
- Empresas, sedes, áreas y cargos.
- Roles fijos y roles personalizados.
- Membresías, invitaciones y control de acceso.
- Colaboradores y contratos.
- Licencias, planes y estados de facturación.
- Aislamiento estricto por empresa y por sede.
- Página pública de la plataforma y una página pública por empresa.
- Auditoría y trazabilidad.
- Storage privado para documentos y contratos.

La base de datos y la seguridad ya están implementadas y probadas en Supabase. Este SDD define cómo Fastify y React/Redux consumen esa base sin duplicar reglas.

---

## 2. Alcance

### 2.1 Incluido

| Área | Incluido en Bloque 1 |
|---|---|
| Plataforma | Superadministrador, empresas, sedes, planes, licencias, suscripciones, páginas de plataforma |
| Empresa | Configuración, sedes, áreas, cargos, miembros, roles, página pública |
| Colaboradores | Ficha, sede principal, sedes adicionales, documentos |
| Contratos | Contrato laboral, estado, sede, licencias |
| Seguridad | RLS, Auth Hook, invitaciones, permisos, auditoría |
| Facturación | Estados manuales, bloqueo/desbloqueo, lectura/escritura, techo de plan |
| Público | Página de plataforma, login de empresa, página de empresa, planes y precios |
| Storage | Buckets y políticas por tenant/sede/colaborador |
| Operación | Migraciones, tipos, documentación, pruebas de aislamiento |

### 2.2 Fuera de alcance (Bloque 1)

- Nómina y liquidaciones.
- Automatización de cobros, pasarela de pago y conciliación.
- Dominios personalizados verificados.
- Portal avanzado de SST, evidencias y planes de acción.
- Reportes analíticos avanzados.
- App móvil.
- Multi-tenant switching avanzado para un mismo usuario.
- Firma electrónica de contratos.
- Notificaciones por correo transaccional (se define la interfaz, no el proveedor).

---

## 3. Arquitectura

### 3.1 Componentes

```text
┌─────────────────────────────────────────────────────────────┐
│ React + Redux (público, login, plataforma, empresa, empleado)│
└──────────────────────────────┬──────────────────────────────┘
                               │ HTTPS / JWT
┌──────────────────────────────▼──────────────────────────────┐
│ Fastify API                                                  │
│ - Valida JWT                                                 │
│ - Valida Zod                                                │
│ - Abre transacción como app_backend                          │
│ - set_tenant_context / set_platform_context                  │
│ - Aplica permisos y reglas de negocio                        │
└──────────────────────────────┬──────────────────────────────┘
                               │ SQL / RLS
┌──────────────────────────────▼──────────────────────────────┐
│ Supabase                                                     │
│ Auth │ PostgreSQL + RLS │ Storage │ Cron │ Audit             │
└─────────────────────────────────────────────────────────────┘
```

### 3.2 Decisiones arquitectónicas

1. **Supabase es la fuente de verdad** de datos, autenticación, RLS, Storage y triggers.
2. **Fastify es la única API de negocio**. La Data API de Supabase está deshabilitada.
3. **`app_backend`** es el rol de conexión de Fastify:
   - Sin `SUPERUSER`.
   - Sin `BYPASSRLS`.
   - Sin `CREATE` en `public`.
   - Con grants de negocio y RLS activo.
4. **`service_role`** no se usa para datos de negocio. Solo para tareas de Auth/administración de plataforma y nunca en el frontend.
5. **Zod** valida en Fastify y en React. Los tipos de Supabase se generan desde el esquema remoto.
6. **La lógica crítica vive en la base**: triggers de licencia, plan, invitaciones, roles y auditoría. Fastify no duplica esas reglas; las invoca y traduce errores.
7. **Las vistas públicas** son la única lectura anónima; son de solo lectura y no exponen datos laborales.

---

## 4. Modelo de datos

El detalle completo está en `backend/docs/SUPABASE.md`. Entidades principales:

```text
tenant
 ├── site
 │    ├── area
 │    ├── employee (sede principal)
 │    ├── contract
 │    └── employee_site
 ├── membership
 │    └── membership_role → role → role_permission → permission
 ├── invitation
 ├── public_page
 ├── tenant_settings
 ├── tenant_domain
 ├── subscription
 │    ├── license_event
 │    └── subscription_event
 ├── tenant_profile (SST)
 └── tenant_standard
```

Reglas de modelado:

- `tenant_id` está en todas las tablas operativas.
- `site_id` está en las tablas operativas que se filtran por sede.
- Un colaborador tiene **una sede principal** (`employees.site_id`) y **sedes adicionales opcionales** (`employee_sites`).
- El contrato tiene `site_id` para licencias, RLS y reportes.
- La nómina se difiere a un bloque posterior y se modelará por sede.
- Los roles del sistema tienen `tenant_id = NULL`; los personalizados tienen `tenant_id`.
- Las tablas de auditoría y eventos son append-only para `app_backend`.

---

## 5. Multi-tenancy y RLS

### 5.1 Contexto

Cada request de negocio se ejecuta en una transacción con contexto:

- `app.set_tenant_context(tenant_id, user_id, request_id)` para miembros.
- `app.set_platform_context(user_id, request_id)` para plataforma.
- `app.set_user_context(user_id, request_id)` para login/resolución.

El contexto es transaction-local y se limpia al terminar. Nunca se reutiliza una conexión con contexto de otro request.

### 5.2 Reglas

| Sujeto | Lectura | Escritura |
|---|---|---|
| Miembro tenant-wide | Todo su tenant | Según permiso + estado de facturación |
| Miembro de sede | Solo sus sedes | Según permiso + sede + estado de facturación |
| Colaborador | Su ficha, contratos, documentos y sedes | No escribe datos de negocio |
| Plataforma | Empresas, sedes, planes, licencias, auditoría de plataforma | Empresas, planes, licencias, páginas de plataforma |
| Público | Vistas públicas | Nada |

### 5.3 Invariantes

1. No hay lectura cruzada entre tenants.
2. No hay lectura cruzada entre sedes no accesibles.
3. El colaborador no ve datos de otro colaborador.
4. La plataforma no ve colaboradores, contratos, documentos, miembros, perfiles SST ni settings.
5. La plataforma no ve auditoría con `tenant_id` de empresa.
6. Las tablas de negocio tienen RLS y `app_backend` no puede saltarlo.
7. Las vistas públicas no exponen IDs internos ni datos laborales.
8. Las tablas append-only no se actualizan ni borran desde el backend.

---

## 6. Roles y permisos

### 6.1 Modelo

- **Roles fijos:** 9 roles del sistema, definidos en `core.roles` con `tenant_id = NULL`.
- **Roles personalizados:** creados por un `company_admin` con `tenant_id` y `is_system = false`.
- **Permisos:** 43 permisos atómicos, agrupados por módulo y alcance.
- **Asignación:** `membership_roles` permite un rol por sede o un rol tenant-wide (`site_id = NULL`).

### 6.2 Roles del sistema

| Rol | Alcance | Uso |
|---|---|---|
| `company_admin` | tenant | Administra la empresa; el primero es `is_owner` |
| `hr_manager` | tenant | Gestión de talento humano |
| `sst_manager` | tenant | Gestión SST |
| `auditor` | tenant | Solo lectura, auditoría |
| `national_hr_manager` | tenant | Solo lectura nacional de TH |
| `national_sst_coordinator` | tenant | Solo lectura nacional de SST |
| `site_admin` | site | Administra una sede |
| `supervisor` | site | Consulta y supervisión de sede |
| `employee` | site | Autoservicio del colaborador |

### 6.3 Reglas de autorización

- Solo la plataforma invita/asigna `company_admin`, `national_hr_manager`, `national_sst_coordinator` y `auditor`.
- Un `company_admin` puede administrar roles de empresa y sede, excepto los cuatro anteriores.
- Un `site_admin` solo administra roles de sede en sus sedes.
- Nadie asigna permisos que no tiene.
- Los roles nacionales y el auditor son de solo lectura.
- El primer `company_admin` se crea por invitación y queda `is_owner = true`.

---

## 7. Autenticación e invitaciones

### 7.1 Login

1. El usuario se autentica en Supabase Auth.
2. El Auth Hook agrega claims:
   - `tenant_id`, `membership_id`, `roles`, `permissions`, `site_ids`, `tenant_wide`, `employee_id`, `billing_status`, `read_only`.
   - `platform_admin` para superadministradores.
3. Fastify valida el JWT y resuelve el contexto.
4. Si el usuario no tiene membresía activa, no recibe claims de tenant.

### 7.2 Invitaciones

1. Fastify genera token y guarda SHA-256 en `core.invitations`.
2. Envía el token en claro por correo.
3. El invitado acepta con `app.accept_invitation`.
4. Se crea la membresía y el rol.
5. La invitación queda `accepted`.
6. Si expiró, la API devuelve `invitation_expired`.

### 7.3 Primer superadministrador

**Estado: hecho.** El superadministrador real es `jho_nn@hotmail.com`.

1. Usuario Auth creado y correo confirmado.
2. Fila activa en `core.platform_admins`.
3. Auth Hook habilitado.
4. Login real verificado con `platform_admin: true` y sin claims de negocio.
5. Fastify respondió `200` en `/v1/auth/me`, `/v1/auth/context`, `/v1/platform/tenants` y `/v1/platform/plans`.

### 7.4 Pendientes de Auth

- El hook ya está habilitado en el proyecto remoto y devuelve `{"claims": {...}}`.
- La contraseña de `app_backend` está configurada.
- El primer superadministrador real ya existe y fue verificado. Se generó una contraseña temporal local y se verificó el login por contraseña; falta que el propietario defina su contraseña definitiva en `/cambiar-contrasena`.
- Las invitaciones vencidas ya se persisten con el job `vamostio_expire_invitations`.

---

## 8. API Fastify (propuesta)

### 8.1 Principios

- Prefijo `/v1`.
- JWT Bearer obligatorio salvo endpoints públicos.
- Validación Zod de body, query y params.
- Errores normalizados:
  ```json
  {
    "error": {
      "code": "forbidden",
      "message": "No tiene permiso para esta acción",
      "request_id": "..."
    }
  }
  ```
- Paginación por cursor o `page`/`page_size` con límite máximo.
- Idempotencia en creación de empresas, invitaciones y contratos.
- Auditoría con `request_id` y actor.
- Rate limiting y CORS restringido.
- Logs sin tokens, contraseñas ni datos sensibles.

### 8.2 Endpoints propuestos

| Módulo | Endpoints |
|---|---|
| Auth | `GET /v1/auth/me`, `GET /v1/auth/context`, `POST /v1/auth/refresh-context` |
| Plataforma | `GET/POST /v1/platform/tenants`, `GET/PATCH /v1/platform/tenants/:id`, `GET/POST /v1/platform/subscriptions`, `PATCH /v1/platform/subscriptions/:id/status`, `GET/POST /v1/platform/plans`, `GET/POST /v1/platform/pages` |
| Empresa | `GET/PATCH /v1/tenant/settings`, `GET/POST/PATCH /v1/tenant/sites`, `GET/POST/PATCH /v1/tenant/areas`, `GET/POST/PATCH /v1/tenant/positions` |
| Miembros | `GET /v1/tenant/members`, `POST /v1/tenant/invitations`, `POST /v1/tenant/invitations/:id/resend`, `POST /v1/invitations/:id/accept`, `PATCH /v1/tenant/members/:id`, `POST /v1/tenant/members/:id/roles` |
| Colaboradores | `GET/POST/PATCH /v1/tenant/employees`, `GET/POST/PATCH /v1/tenant/employees/:id/contracts`, `GET/POST/DELETE /v1/tenant/employees/:id/documents` |
| SST | `GET /v1/tenant/sst/profile`, `GET /v1/tenant/sst/standards`, `POST /v1/tenant/sst/recalculate` |
| Página pública | `GET/PATCH /v1/tenant/public-page`, `POST /v1/tenant/public-page/publish` |
| Facturación | `GET /v1/tenant/billing`, `GET /v1/tenant/license-usage` |
| Público | `GET /v1/public/tenants/:slug`, `GET /v1/public/plans`, `GET /v1/public/platform-pages/:slug` |

> Los endpoints exactos se confirman al aprobar el SDD. No se implementan hasta entonces.

**Estado 2026-10-24 (Fase 2 en curso):** implementados `POST/GET /v1/platform/tenants`, `GET/PATCH /v1/platform/tenants/:id`, `GET /v1/platform/tenants/:id/license-usage`, `PATCH /v1/platform/tenants/:id/subscription`, `GET /v1/platform/plans`, `GET/PATCH /v1/tenant/settings`, `GET/POST/PATCH /v1/tenant/sites` y `POST /v1/invitations/:id/accept`. También están implementadas las rutas públicas `GET /v1/public/platform-pages/:slug`, `GET /v1/public/tenants/:slug`, `GET /v1/public/tenants/:slug/login` y `GET /v1/public/plans`, que leen solo las vistas públicas. El flujo real con `app_backend` fue verificado (creación, actualización, bloqueo/desbloqueo, licencias, aceptación de invitación, sedes y límites de plan) y los datos de prueba se eliminaron. El frontend ya tiene login, cambio de contraseña, panel de plataforma, resumen de empresa, sedes y configuración. Siguen pendientes las invitaciones adicionales, los endpoints de empresa, colaboradores, Storage y las pantallas de negocio.

**Estado 2026-10-26 (perfiles de cargo, colaboradores y novedades):** implementados los perfiles de cargo con requisitos documentales y PDF (`hr.job_profiles`, `hr.job_profile_requirements`), la asignación de perfil a colaboradores, la carga de documentos por requisito (`hr.employee_documents.requirement_id`) y las novedades con soporte (`hr.employee_requests`) y notificaciones (`hr.notifications`). Las rutas nuevas son `GET/POST /v1/tenant/job-profiles`, `GET/PATCH/DELETE /v1/tenant/job-profiles/:id`, `GET/POST /v1/tenant/employees`, `PATCH /v1/tenant/employees/:id`, `POST /v1/tenant/employees/:id/invite`, `GET /v1/tenant/employees/me/profile`, `GET /v1/tenant/employees/:id/profile`, `POST /v1/tenant/employees/me/documents`, `POST /v1/tenant/employees/:id/documents`, `POST /v1/tenant/employee-requests`, `GET /v1/tenant/employee-requests/mine`, `GET /v1/tenant/employee-requests/inbox`, `POST /v1/tenant/employee-requests/:id/review`, `GET /v1/tenant/notifications` y las rutas de URLs firmadas `POST /v1/tenant/storage/upload-url` y `POST /v1/tenant/storage/download-url`. Un requisito agregado después al perfil se aplica automáticamente a todos los colaboradores asignados. El coordinador directo puede revisar las novedades de sus reportes aunque no tenga un rol global de revisión. El frontend incorpora Perfiles de cargo, Colaboradores, Mi perfil, Novedades y el panel de notificaciones. También se agregó `POST /v1/invitations/reissue` para que un usuario autenticado recupere un enlace nuevo de su propia invitación pendiente, junto con el cambio de cuenta desde la invitación y la recuperación de contraseña desde el login. La prueba E2E con `app_backend` verificó el flujo completo (perfil con PDF, invitación y aceptación del colaborador, reemisión de invitación, carga de requisitos, novedad, alerta y revisión por coordinador, respuesta visible) y limpió sus datos.

**Estado 2026-10-27 (cuentas administradas y multisesión):** el administrador de empresa puede crear la cuenta del colaborador directamente (`POST /v1/tenant/employees/:id/create-account`, usuario de Auth confirmado con contraseña temporal, membresía y ficha vinculadas mediante `app.provision_employee_membership`), activar un usuario existente (`POST /v1/tenant/employees/:id/activate`) y restablecer su contraseña con una contraseña temporal (`POST /v1/tenant/employees/:id/reset-password`). El frontend muestra el estado de acceso de cada colaborador y las acciones Crear cuenta, Activar, Invitar y Restablecer contraseña. Se agregó soporte de varias cuentas en el mismo navegador: el encabezado permite cambiar de cuenta, agregar otra y cerrar la sesión por cuenta o todas. La sesión ya no se cierra ante errores transitorios de `/v1/auth/context`; solo ante un 401 tras reintentar con token renovado, con respaldo de contexto desde los claims del JWT. El backend recalcula `platform_admin` desde la base y CORS de desarrollo acepta `localhost` y `127.0.0.1`.

### 8.3 Ciclo de un request

```text
JWT → validar → resolver tenant/plataforma → abrir transacción
→ set context → Zod → guard de permiso → consulta RLS
→ mapear error de negocio → auditar → commit → respuesta
```

### 8.4 Errores de negocio esperados

| Código | Origen |
|---|---|
| `license_limit_reached` | Trigger de contrato |
| `plan_upgrade_required` | Trigger de plan/perfil SST |
| `site_risk_not_allowed` | Trigger de sedes frente al plan |
| `site_limit_reached` | Trigger de sedes frente a licencias contratadas |
| `invitation_expired` | `accept_invitation` |
| `invitation_invalid` | `accept_invitation` |
| `forbidden` | Guard de permiso |
| `tenant_read_only` | `tenant_write_allowed` |
| `not_found` | Recurso fuera de alcance o inexistente |

---

## 9. Frontend React + Redux

### 9.1 Aplicaciones/rutas

| Superficie | Rutas |
|---|---|
| Plataforma pública | `/`, `/planes`, `/empresa/:slug`, `/login` |
| Login de empresa | `/:slug/login` o subdominio `{slug}.vamostio.com` |
| Panel de plataforma | `/platform/*` |
| Panel de empresa | `/app/*` |
| Portal del colaborador | `/app/mi-perfil`, `/app/mis-contratos`, `/app/mis-documentos` |

### 9.2 Estado

- **Redux Toolkit** para estado global.
- **RTK Query** para llamadas a Fastify, cache e invalidación.
- Slices:
  - `auth` (usuario, claims, tenant, rol, permisos).
  - `platform` (empresas, planes, licencias).
  - `tenant` (settings, sedes, áreas, cargos).
  - `members` (miembros, invitaciones).
  - `employees` (colaboradores, contratos, documentos).
  - `public` (página pública, planes).
- Guards de ruta por permiso y por superficie.
- Formularios con React Hook Form + Zod (el login inicial usa formularios controlados y validación básica; se migrará al agregar los formularios de negocio).
- Manejo de errores con códigos del backend.
- Sin `service_role` ni secretos en el bundle.

### 9.3 Estado implementado (2026-10-24)

| Ruta | Superficie | Estado |
|---|---|---|
| `/login` | Pública | Implementada; usa Supabase `signInWithPassword` y valida el contexto con Fastify |
| `/cambiar-contrasena` | Autenticada | Implementada; permite reemplazar la contraseña temporal |
| `/plataforma` | Solo `platform_admin` | Implementada; empresas, planes, licencias y estado de facturación |
| `/app` | Usuario de empresa | Marcador con el contexto JWT; faltan las pantallas de negocio |
| `/` | Redirección | Envía a `/login`, `/plataforma` o `/app` según la sesión |

- El frontend vive en `frontend/` y usa Vite 8, React 19, Redux Toolkit, RTK Query, React Router 7, Supabase JS y Zod.
- `SUPABASE_ANON_KEY` es la única clave de Supabase en el bundle; `service_role` y `SUPABASE_JWT_SECRET` nunca se incluyen.
- El login real se probó en el navegador con la contraseña temporal: la sesión llegó a `/plataforma` y el panel cargó las empresas y los planes desde Fastify.
- No se envió ningún correo de invitación ni recuperación. La cuenta del superadministrador se creó confirmada por Admin API y el acceso local usa una contraseña temporal en `backend/.local/superadmin-password.txt`, que debe eliminarse después del cambio.
- SMTP y la recuperación de contraseña por correo siguen pendientes.

### 9.4 UX mínima

- Login de empresa con branding y mensaje.
- Dashboard de plataforma con consumo de licencias y estado de suscripción.
- Dashboard de empresa con sedes, colaboradores activos y alertas de licencia/plan.
- Tabla de colaboradores con filtros por sede y estado.
- Detalle de colaborador con contratos y documentos.
- Página pública editable con preview y publicación.
- Portal del colaborador con sus datos y documentos.

---

## 10. Facturación y licencias

### 10.1 Flujo manual de Bloque 1

1. Superadministrador crea la empresa.
2. Asigna plan y `contracted_users`.
3. La empresa entra en `trialing` con acceso normal.
4. Si no paga, el superadministrador puede pasarla a `read_only` o `blocked`.
5. Puede desbloquearla manualmente.
6. La automatización de estados y cobros es Bloque 2.

### 10.2 Reglas

- `contracted_users` es el techo.
- Los trabajadores activos se cuentan por contratos `active`.
- Al 100% se bloquea el siguiente contrato activo.
- Al 90% se muestra advertencia; no se bloquea.
- El plan es un techo de estándares; la ley manda.
- `read_only` y `blocked` impiden escrituras, no lecturas.
- El cron recalcula `worker_count` diariamente.

---

## 11. Páginas públicas

- Plataforma: `/` y páginas de `core.platform_pages`.
- Empresa: `{slug}.vamostio.com` o `/empresa/{slug}`.
- Solo se publica si `public_pages.status = published` y el tenant está `onboarding/active`.
- Las vistas públicas no exponen IDs internos ni datos laborales.
- La página de plataforma y la de empresa no comparten datos.
- Los dominios personalizados quedan para una fase posterior.

---

## 12. Storage

- Buckets públicos: `platform-assets`, `tenant-assets`.
- Buckets privados: `employee-documents`, `contracts`, `sst-evidence`.
- Rutas:
  - `tenant-assets/{tenant_id}/...`
  - `employee-documents/{tenant_id}/{site_id}/{employee_id}/...`
  - `contracts/{tenant_id}/{site_id}/{employee_id}/...`
  - `sst-evidence/{tenant_id}/{site_id}/...`
- Fastify genera URLs firmadas para subida/descarga; el frontend no usa `service_role`.
- Las políticas de Storage usan los claims del JWT.
- La prueba funcional de Storage es un gate antes de producción.

---

## 13. Seguridad y auditoría

- RLS en las 30 tablas.
- `app_backend` sin `BYPASSRLS`.
- `service_role` fuera del frontend y de los endpoints de negocio.
- JWT verificado en Fastify; claims de tenant/roles no se confían del cliente.
- Contexto de base por transacción.
- Rate limiting, CORS, headers de seguridad y límites de payload.
- Logs con redacción de tokens, correos y documentos.
- Auditoría append-only.
- La plataforma no ve datos de negocio.
- Pruebas de aislamiento obligatorias antes de cada release.

---

## 14. Pruebas

### 14.1 Unitarias

- Esquemas Zod.
- Mapeo de errores de negocio.
- Guards de permisos.
- Utilidades de slug, tokens y paginación.

### 14.2 Integración

- Fastify + Supabase remoto/local.
- Cada endpoint con JWT de:
  - `company_admin`
  - `site_admin`
  - `employee`
  - plataforma
  - usuario sin membresía
- Casos de licencia, plan, `read_only`, invitación vencida y roles privilegiados.

### 14.3 RLS

- A vs. B.
- Sede A1 vs. A2.
- Empleado vs. empleado.
- Plataforma vs. negocio.
- Escritura en `read_only`/`blocked`.
- Vistas públicas y Storage.

### 14.4 E2E

- Crear empresa → invitar admin → aceptar → configurar sede → crear colaborador → contrato → página pública.
- Login de empresa y portal del colaborador.
- Bloqueo/desbloqueo de plataforma.

### 14.5 Seguridad

- Intento de acceso cruzado por ID.
- Intento de elevar rol.
- Intento de escribir en `read_only`.
- Intento de ver auditoría de negocio como plataforma.
- Intento de subir/descargar archivo de otra sede.

---

## 15. Fases de entrega

| Fase | Entregable | Gate |
|---|---|---|
| 0 | Bootstrap: `app_backend` password, primer superadmin, Auth Hook | Login de plataforma funciona |
| 1 | Fastify base: configuración, JWT, contexto, errores, Zod, health | `/v1/health` y `/v1/auth/me` |
| 2 | Plataforma: empresas, planes, licencias, suscripciones, páginas | Crear empresa y primer admin |
| 3 | Empresa: settings, sedes, áreas, cargos, miembros, roles | Aislamiento tenant/sede probado |
| 4 | Colaboradores y contratos | Licencia y plan probados |
| 5 | Página pública y login de empresa | Vistas públicas probadas |
| 6 | Documentos/Storage y portal del colaborador | Storage probado |
| 7 | Hardening, E2E, documentación | Aceptación Bloque 1 |

---

## 16. Criterios de aceptación

- [ ] Un usuario de A no puede leer ni escribir datos de B.
- [ ] Un usuario de sede A1 no ve A2.
- [ ] Un colaborador solo ve su información.
- [ ] La plataforma no ve colaboradores, contratos, miembros, SST ni settings.
- [ ] El primer `company_admin` se crea por invitación y queda `is_owner`.
- [ ] Solo la plataforma asigna roles privilegiados.
- [ ] El bloqueo por licencia funciona al 100%.
- [ ] La advertencia al 90% se muestra en la UI.
- [ ] El techo de plan se respeta.
- [ ] `read_only` y `blocked` impiden escrituras.
- [ ] La página pública solo muestra datos públicos.
- [ ] Storage respeta tenant/sede/empleado.
- [ ] La auditoría es append-only y la plataforma no ve la de negocio.
- [ ] No hay secretos en el frontend ni en el repositorio.
- [ ] `backend/docs/SUPABASE.md` está actualizado.
- [ ] `backend/src/types/database.ts` está regenerado.

---

## 17. Riesgos y decisiones abiertas

### 17.1 Supuestos aprobados

1. **Roles fijos + roles personalizados**: se implementaron ambos; los roles personalizados son necesarios en Bloque 1 además de los 9 fijos. **Confirmado.**
2. **Subdominio**: `{slug}.vamostio.com` como URL primaria y `/empresa/{slug}` como fallback local. **Confirmado.**
3. **Bloqueo duro + advertencia 90%**: bloquear el contrato que supera el 100% y advertir al 90%. **Confirmado.**
4. **Sede principal + sedes adicionales**: un colaborador tiene una sede principal y sedes adicionales opcionales. **Confirmado.**
5. **Nómina por sede**: se difiere a un bloque posterior, pero el modelo debe prever `site_id` en nómina. **Confirmado.**

### 17.2 Riesgos técnicos

| Riesgo | Mitigación |
|---|---|
| `app_backend` | Contraseña configurada; no hacer commit de `.env.local` |
| Auth Hook | Habilitado; claims de plataforma verificados | Mantener el contrato `{"claims": ...}` |
| Storage sin prueba funcional | Gate de Fase 6 |
| Invitación vencida | Se persiste con `app.expire_invitations()` y pg_cron |
| Precios placeholder | Reemplazar antes de producción |
| Workspace sin Git | Inicializar repo o definir respaldo antes de código |
| Consultas cross-tenant por ID | Pruebas RLS + guards + tests E2E |

### 17.3 Decisiones fuera de Bloque 1

- Pasarela de pago y automatización de cobro.
- Dominios personalizados.
- Nómina.
- Firma electrónica.
- Reportes avanzados.
- Notificaciones transaccionales.

---

## 18. Aprobación

Este SDD fue **aprobado** el 2026-10-24, junto con los cinco supuestos de la sección 17.1.

Estado de los prerrequisitos:

1. [x] Alcance y fases aprobados.
2. [x] Cinco supuestos confirmados.
3. [x] Completar el bootstrap de la sección 12.4 de `backend/docs/SUPABASE.md`:
   - [x] contraseña de `app_backend`;
   - [x] primer superadministrador real (`jho_nn@hotmail.com`, creado y verificado);
   - [x] Auth Hook habilitado y contrato `{"claims": ...}` verificado.

La **Fase 1: Fastify base** está completada: configuración, health check, validación JWT, contexto de base, manejo de errores y Zod. La conexión `app_backend` fue verificada con `pg`.

La **Fase 2: Plataforma** está en curso. Ya funcionan la creación transaccional de empresa/suscripción/sede/invitación, el listado y detalle de empresas, la actualización de empresa, el uso de licencias, el cambio de plan/licencias, el bloqueo y desbloqueo manual de suscripciones, el catálogo de planes y la aceptación de invitaciones. También están publicadas las rutas anónimas de página de plataforma, página de empresa, login de empresa y planes, alimentadas solo por las vistas públicas. El flujo real se ejecutó con `app_backend` contra la base remota y se limpió por completo. El Auth Hook quedó habilitado y el login real del superadministrador definitivo (`jho_nn@hotmail.com`) fue verificado con `platform_admin: true`, sin claims de negocio y con validación del JWT contra Supabase Auth sin `SUPABASE_JWT_SECRET`. El frontend ya tiene login, cambio de contraseña y panel de plataforma; el login real con la contraseña temporal se verificó en el navegador. El gate de la Fase 0 queda cerrado; falta que el propietario defina su contraseña definitiva y continuar con los endpoints de empresa.

## Alta directa de usuarios (sin invitaci�n por enlace)

- Superadmin crea empresas y su primer administrador definiendo correo, nombre y contrase�a (POST /v1/platform/tenants).
- Endpoints: GET/POST /v1/platform/tenants/:id/admins, POST /v1/platform/tenants/:id/admins/password.
- Admin crea usuarios de empresa con rol y contrase�a (POST /v1/tenant/users) y colaboradores con contrase�a (POST /v1/tenant/employees/:id/create-account, /reset-password).
- Las invitaciones por enlace quedan retiradas de la UI y del backend.
