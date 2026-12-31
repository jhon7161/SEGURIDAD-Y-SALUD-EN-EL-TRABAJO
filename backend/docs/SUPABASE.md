# VAMOSTIO — Supabase (Bloque 1)

> Documento operativo del estado real de Supabase para el Bloque 1.
> No contiene contraseñas, `service_role`, `sb_secret_...`, PAT ni cadenas de conexión.
> Última verificación contra el proyecto remoto: **2026-11-21**.
> Última migración aplicada: **20261122000200**.
>
> **Nota de vigencia (2026-11-21):** el flujo de invitaciones por correo fue
> eliminado. Las cuentas las crea el administrador directamente con contraseña.
> Se eliminaron `core.invitations`, `app.accept_invitation`,
> `app.expire_invitations`, `app.reissue_pending_invitation`,
> `app.validate_invitation` y el cron `vamostio_expire_invitations`. El permiso
> `membership.invite` se renombró a `membership.create`. Las secciones de este
> documento que describen invitaciones son históricas.

## 0. Datos del proyecto

| Dato | Valor |
|---|---|
| Proyecto | `rsvxxzleljbnczsmplrw` |
| URL | `https://rsvxxzleljbnczsmplrw.supabase.co` |
| Región | `us-east-1` |
| PostgreSQL | `17.11.0.003` |
| Data API | **Deshabilitada** |
| Esquemas de negocio | `core`, `billing`, `hr`, `sst`, `audit` |
| Esquema público | `public` (solo vistas públicas y el wrapper del Auth Hook) |
| Storage | 5 buckets, 9 políticas |
| Migraciones | 169 aplicadas |
| Tablas | 30 |
| Políticas RLS | 89 |
| Triggers | 60 |
| Funciones `app` | 52 (+ 1 wrapper público) |
| Roles de sistema | 9 |
| Permisos | 43 |
| Mapeos rol-permiso | 160 |
| Planes | 3 |
| Tramos de precio | 15 |
| Filas de elegibilidad legal | 5 |
| Estándares SST | 60 |
| Buckets | 5 |
| Cron jobs | 1 (`vamostio_refresh_worker_counts`) |

---

## 1. Arquitectura y modelo de seguridad

### 1.1 Componentes

- **Supabase Auth**: usuarios, sesiones, JWT, hook de claims personalizados.
- **PostgreSQL**: fuente de verdad, RLS, triggers, funciones, auditoría, licencias, planes y estándares.
- **Supabase Storage**: archivos, con políticas por tenant/sede/colaborador.
- **Supabase Cron**: recálculo diario de `worker_count`.
- **Fastify**: API de negocio. Es el único camino para datos de negocio.
- **React + Redux**: frontend público, login de empresa, panel de plataforma, panel de empresa y portal del colaborador.
- **Zod**: validación compartida entre Fastify y frontend.

La **Data API está deshabilitada**. Por tanto, las tablas de negocio no se exponen por PostgREST. Las únicas superficies públicas son:

1. Las seis vistas `public.*` (solo `SELECT`).
2. El Auth Hook (`public.custom_access_token_hook`).
3. La API de Storage, sujeta a las políticas de `storage.objects`.

### 1.2 Roles de base de datos

| Rol | Uso | Superuser | Bypass RLS | Acceso a negocio |
|---|---|---:|---:|---|
| `postgres` | Migraciones y administración del proyecto | No | No | Sí, por ownership |
| `supabase_admin` | Administración interna de Supabase | No | No | No |
| `app_backend` | Conexión de Fastify | **No** | **No** | Sí, vía grants + RLS |
| `authenticated` | JWT de usuario final | No | No | **No** tiene `USAGE` en `core`, `billing`, `hr`, `sst`, `audit` |
| `anon` | Visitante público | No | No | **No** tiene `USAGE` en esquemas de negocio |
| `service_role` | Tareas de Auth/plataforma, nunca negocio | No | No | **No** tiene `USAGE` en esquemas de negocio |
| `supabase_auth_admin` | Ejecuta el Auth Hook | No | No | Solo el wrapper público |

`app_backend` fue creado con:

```sql
LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS
```

Estado actual:

- Tiene contraseña: **sí**, generada y guardada en `backend/.env.local` (fuera del repositorio).
- Tiene `USAGE` en `core`, `billing`, `hr`, `sst`, `audit` y `public`.
- **No** tiene `CREATE` en `public`.
- Tiene `SELECT` e `INSERT` sobre las 30 tablas; `UPDATE` y `DELETE` sobre 26.
- En las cuatro tablas append-only no tiene `UPDATE` ni `DELETE`:
  - `audit.event_log`
  - `audit.login_events`
  - `billing.license_events`
  - `billing.subscription_events`
- Tiene `EXECUTE` sobre las funciones de `app`.
- No tiene acceso a `storage` (las políticas de Storage se evalúan con el JWT del usuario, no con `app_backend`).

> **Regla:** Fastify se conecta como `app_backend`. `service_role` no se usa para leer ni escribir datos de negocio. `service_role` solo puede usarse en tareas de Auth/administración de plataforma y nunca debe llegar al frontend.

### 1.3 Invariantes de aislamiento

1. Un usuario de una empresa nunca ve datos de otra empresa.
2. Un usuario de sede solo ve su sede, salvo que tenga un rol `tenant` (alcance de empresa).
3. Un colaborador solo ve su propia ficha, contratos, documentos y sedes.
4. El superadministrador de plataforma **no** ve colaboradores, contratos, documentos, miembros, perfiles SST ni configuración interna de las empresas.
5. El superadministrador solo ve eventos de auditoría con `tenant_id IS NULL` (eventos de plataforma).
6. Las tablas de negocio tienen RLS habilitado y `app_backend` no es owner ni tiene `BYPASSRLS`.
7. Las vistas públicas son de solo lectura y no exponen IDs internos ni datos laborales.
8. Las tablas de auditoría y de eventos son append-only para `app_backend`.

---

## 2. Catálogo de tablas (30)

### 2.1 `core` — núcleo multi-tenant

| Tabla | Propósito | Columnas clave |
|---|---|---|
| `core.tenants` | Empresa/tenant. Maestro de la compañía. | `id`, `slug`, `legal_name`, `display_name`, `tax_id`, `status`, `risk_level`, `worker_count`, `settings`, `logo_url`, `primary_color`, `created_by`, `updated_by`, `deleted_at` |
| `core.sites` | Sedes de la empresa. | `id`, `tenant_id`, `code`, `name`, `city`, `department`, `risk_level`, `is_main`, `status`, `deleted_at` |
| `core.areas` | Áreas dentro de una sede. | `id`, `tenant_id`, `site_id`, `code`, `name`, `status`, `deleted_at` |
| `core.positions` | Cargos de la empresa. | `id`, `tenant_id`, `name`, `risk_level`, `status`, `deleted_at` |
| `core.memberships` | Vínculo entre un usuario Auth y una empresa. | `id`, `tenant_id`, `user_id`, `email`, `full_name`, `status`, `is_owner`, `last_login_at`, `deleted_at` |
| `core.membership_roles` | Roles asignados a un miembro, con sede opcional. | `tenant_id`, `membership_id`, `role_id`, `site_id`, `created_by` |
| `core.roles` | Roles fijos del sistema y roles personalizados. | `id`, `tenant_id` (NULL = sistema), `code`, `name`, `scope`, `is_system`, `is_read_only`, `deleted_at` |
| `core.permissions` | Catálogo de permisos atómicos. | `code`, `module`, `action`, `scope`, `description` |
| `core.role_permissions` | Mapeo rol → permiso. | `role_id`, `permission_code` |
| `core.platform_admins` | Superadministradores de plataforma, separados de las membresías. | `user_id`, `email`, `full_name`, `status`, `created_by` |
| `core.platform_pages` | Páginas públicas de la plataforma. | `id`, `slug`, `title`, `content`, `seo`, `status`, `published_at` |
| `core.public_pages` | Página pública de cada empresa. | `id`, `tenant_id`, `slug`, `title`, `content`, `seo`, `status`, `published_at` |
| `core.tenant_settings` | Branding, contacto, redes, seguridad, notificaciones y mensaje de login. | `tenant_id`, `branding`, `contact`, `social`, `security`, `notifications`, `login_message` |
| `core.tenant_domains` | Dominios personalizados por empresa. | `id`, `tenant_id`, `domain`, `is_primary`, `verified_at` |

**Notas de `core`:**

- `core.tenants.slug` y `core.tenants.tax_id` son datos sensibles de identidad; el trigger `protect_tenant_columns` impide que un miembro los cambie.
- `core.tenants.worker_count` se calcula desde contratos activos, no se edita a mano.
- Al insertar un tenant, `on_tenant_created` crea automáticamente:
  - `core.tenant_settings`
  - `core.public_pages` en borrador
  - `sst.tenant_profiles`
  - La página pública queda sin publicar hasta que un `company_admin` la publique.
- `core.memberships` no tiene política para plataforma. El superadministrador no puede listar miembros.
- `core.membership_roles` tampoco tiene política para plataforma.
- `core.tenant_settings` no tiene política para plataforma.
- `core.roles` con `tenant_id IS NULL` son los 9 roles del sistema. Los roles personalizados tienen `tenant_id` y `is_system = false`.
- `core.invitations` guarda solo `token_hash` (SHA-256); el token en claro se envía al invitado y no se persiste.

### 2.2 `billing` — planes, licencias y suscripciones

| Tabla | Propósito | Columnas clave |
|---|---|---|
| `billing.plans` | Catálogo de planes. | `code` (`basic`, `intermediate`, `premium`), `name`, `description`, `standards_count`, `is_active` |
| `billing.plan_prices` | Tramos de precio por cantidad de licencias. | `id`, `plan_code`, `min_users`, `max_users`, `monthly_price_cop`, `annual_price_cop`, `is_active` |
| `billing.plan_eligibility` | Tabla legal: trabajadores + riesgo → estándares. | `id`, `plan_code`, `min_workers`, `max_workers`, `risk_levels`, `standards_count`, `is_active` |
| `billing.subscriptions` | Suscripción vigente de cada empresa. | `id`, `tenant_id`, `plan_code`, `status`, `contracted_users`, `billing_cycle`, `starts_at`, `current_period_start/end`, `trial_ends_at`, `grace_ends_at`, `read_only_ends_at`, `blocked_at`, `blocked_by` |
| `billing.license_events` | Historial append-only de cambios de licencias/plan. | `id`, `tenant_id`, `subscription_id`, `event_type`, `previous_users`, `new_users`, `previous_plan_code`, `new_plan_code`, `reason`, `created_by` |
| `billing.subscription_events` | Historial append-only de cambios de estado. | `id`, `tenant_id`, `subscription_id`, `event_type`, `from_status`, `to_status`, `metadata`, `created_by` |

**Notas de `billing`:**

- `contracted_users` es el techo contratado; no es el número de trabajadores activos.
- Los trabajadores activos se cuentan desde `hr.contracts` con estado `active`.
- `billing.subscriptions.plan_code` referencia `billing.plans.code` con `ON DELETE RESTRICT`.
- Los eventos de licencia y suscripción se generan por triggers y son append-only para `app_backend`.
- Los precios actuales son **placeholders** en COP; el superadministrador debe reemplazarlos.

### 2.3 `hr` — colaboradores y contratos

| Tabla | Propósito | Columnas clave |
|---|---|---|
| `hr.employees` | Ficha del colaborador. | `id`, `tenant_id`, `site_id`, `area_id`, `position_id`, `document_type`, `document_number`, `first_name`, `middle_name`, `last_name`, `birth_date`, `email`, `phone`, `employment_status`, `hire_date`, `termination_date`, `user_id`, `deleted_at` |
| `hr.contracts` | Contrato laboral. | `id`, `tenant_id`, `employee_id`, `site_id`, `contract_number`, `contract_type`, `start_date`, `end_date`, `base_salary_cop`, `salary_period`, `work_mode`, `status`, `signed_at`, `document_path`, `deleted_at` |
| `hr.employee_sites` | Sedes adicionales del colaborador. | `id`, `tenant_id`, `employee_id`, `site_id`, `is_primary`, `start_date`, `end_date` |
| `hr.employee_documents` | Metadatos de documentos en Storage. | `id`, `tenant_id`, `employee_id`, `document_type`, `file_name`, `storage_path`, `mime_type`, `size_bytes`, `uploaded_by`, `deleted_at` |

**Notas de `hr`:**

- `hr.employees` tiene una sede principal (`site_id`) y sedes adicionales en `hr.employee_sites`.
- `trg_employees_primary_site` sincroniza la sede principal en `employee_sites`.
- `hr.contracts.site_id` define la sede del contrato para RLS, licencias y reportes.
- No hay `DELETE` para `hr.employees` ni `hr.contracts`; el borrado es lógico (`deleted_at`) y la terminación se hace por estado.
- `trg_contracts_license` aplica el bloqueo duro por licencias.
- `trg_contracts_after_change` recalcula `worker_count` y los estándares.
- `trg_contracts_validate` valida que empleado, sede y tenant sean coherentes.

### 2.4 `sst` — seguridad y salud en el trabajo

| Tabla | Propósito | Columnas clave |
|---|---|---|
| `sst.standards_catalog` | Catálogo legal de 60 estándares. | `id`, `code`, `title`, `domain`, `applicable_to`, `std_set_small`, `std_set_medium`, `std_set_large`, `evidence_types`, `severity_default`, `deleted_at` |
| `sst.tenant_profiles` | Perfil SST calculado por empresa. | `id`, `tenant_id`, `risk_level`, `worker_count`, `applicable_standard_count`, `standard_set`, `computed_at`, `computed_by`, `rationale` |
| `sst.tenant_standards` | Estándares aplicables a una empresa. | `tenant_id`, `standard_id`, `is_applicable`, `source` |

**Notas de `sst`:**

- `sst.standards_catalog` es global y de solo lectura para miembros; la plataforma puede administrarlo.
- `sst.tenant_profiles` y `sst.tenant_standards` **no** tienen política para plataforma: el superadministrador no ve el perfil SST de una empresa.
- `trg_tenant_profiles_ceiling` impide que un perfil requiera más estándares de los que cubre el plan.
- `on_tenant_profile_change` recalcula el set (`small_7`, `medium_21`, `large_60`) según trabajadores y riesgo.

### 2.5 `audit` — trazabilidad

| Tabla | Propósito | Columnas clave |
|---|---|---|
| `audit.event_log` | Bitácora append-only de cambios. | `id`, `tenant_id`, `occurred_at`, `actor_id`, `actor_type`, `actor_ip`, `user_agent`, `entity_table`, `entity_id`, `operation`, `before_state`, `after_state`, `changed_fields`, `request_id`, `session_user_name`, `app_name` |
| `audit.login_events` | Eventos de inicio de sesión. | `id`, `tenant_id`, `user_id`, `membership_id`, `login_at`, `ip`, `user_agent`, `success` |

**Notas de `audit`:**

- `audit.event_log` no tiene FK a las tablas de negocio; conserva el rastro aunque se borre el dato.
- `audit.login_events` referencia `auth.users`, `core.memberships` y `core.tenants` con `ON DELETE SET NULL`.
- `app_backend` solo puede insertar y leer; no puede actualizar ni borrar.
- La plataforma solo puede leer eventos con `tenant_id IS NULL`; no ve la auditoría de negocio de las empresas.
- El trigger `trg_auth_sessions_created` actualiza `memberships.last_login_at` e inserta en `audit.login_events`.

### 2.6 Relaciones principales

```text
core.tenants
  ├── core.sites
  │     ├── core.areas
  │     ├── hr.employees (sede principal)
  │     ├── hr.contracts
  │     └── hr.employee_sites
  ├── core.memberships
  │     └── core.membership_roles
  │           └── core.roles
  │                 └── core.role_permissions
  │                       └── core.permissions
  ├── core.public_pages
  ├── core.tenant_settings
  ├── core.tenant_domains
  ├── billing.subscriptions
  │     ├── billing.license_events
  │     └── billing.subscription_events
  ├── sst.tenant_profiles
  └── sst.tenant_standards

hr.employees
  ├── hr.contracts
  ├── hr.employee_documents
  └── hr.employee_sites

billing.plans
  ├── billing.plan_prices
  ├── billing.plan_eligibility
  └── billing.subscriptions
```

---

## 3. Enums (20 tipos)

| Tipo | Valores |
|---|---|
| `app.audit_actor_type` | `platform_admin`, `member`, `system` |
| `app.billing_cycle` | `monthly`, `annual` |
| `app.billing_status` | `trialing`, `active`, `past_due`, `grace`, `read_only`, `blocked`, `canceled` |
| `app.contract_status` | `draft`, `active`, `suspended`, `terminated`, `expired` |
| `app.contract_type` | `indefinido`, `fijo`, `obra_labor`, `aprendizaje`, `prestacion_servicios`, `practicante` |
| `app.document_type` | `CC`, `CE`, `NIT`, `PASSPORT`, `OTHER` |
| `app.employment_status` | `active`, `on_leave`, `suspended`, `terminated`, `inactive` |
| `app.license_event_type` | `initial`, `increase`, `decrease`, `plan_change`, `renewal`, `cancel` |
| `app.membership_status` | `invited`, `active`, `suspended`, `revoked` |
| `app.plan_code` | `basic`, `intermediate`, `premium` |
| `app.public_page_status` | `draft`, `published`, `unpublished` |
| `app.risk_level` | `I`, `II`, `III`, `IV`, `V` |
| `app.role_scope` | `tenant`, `site` |
| `app.site_status` | `active`, `inactive` |
| `app.standard_set` | `small_7`, `medium_21`, `large_60` |
| `app.subscription_event_type` | `status_change`, `payment_failed`, `payment_received`, `manual_block`, `manual_unblock`, `grace_started`, `read_only_started`, `canceled`, `renewed` |
| `app.tenant_status` | `onboarding`, `active`, `suspended`, `blocked`, `archived` |
| `sst.finding_severity` | `critico`, `mayor`, `menor`, `observacion` |
| `sst.std_domain` | `planificacion`, `organizacion`, `seleccion_ingreso`, `capacitacion`, `comites`, `investigacion_ausentismo`, `politicas`, `planos`, `locacion`, `practicas_sst`, `gestion_contratistas`, `psicosocial` |

---

## 4. RBAC: permisos y roles

### 4.1 Permisos (43)

| Código | Módulo | Acción | Alcance | Descripción |
|---|---|---|---|---|
| `area.create` | areas | create | site | Crear áreas. |
| `area.delete` | areas | delete | site | Eliminar áreas. |
| `area.read` | areas | read | site | Ver áreas de la empresa o de su sede. |
| `area.update` | areas | update | site | Actualizar áreas. |
| `audit.read` | audit | read | tenant | Ver la bitácora de auditoría. |
| `billing.read` | billing | read | tenant | Ver la suscripción y el consumo de licencias. |
| `license.read` | billing | read_license | tenant | Ver el plan y las licencias contratadas. |
| `contract.create` | contracts | create | site | Crear contratos. |
| `contract.read` | contracts | read | site | Ver contratos de las sedes accesibles. |
| `contract.terminate` | contracts | terminate | site | Terminar contratos. |
| `contract.update` | contracts | update | site | Actualizar contratos. |
| `document.create` | documents | create | site | Cargar documentos de colaboradores. |
| `document.delete` | documents | delete | site | Eliminar documentos de colaboradores. |
| `document.read` | documents | read | site | Ver documentos de colaboradores. |
| `employee.create` | employees | create | site | Crear colaboradores en las sedes accesibles. |
| `employee.read` | employees | read | site | Ver colaboradores de las sedes accesibles. |
| `employee.terminate` | employees | terminate | site | Terminar la relación laboral de un colaborador. |
| `employee.update` | employees | update | site | Actualizar colaboradores de las sedes accesibles. |
| `membership.create` | memberships | create | tenant | Crear usuarios y cuentas de acceso de la empresa. |
| `membership.read` | memberships | read | tenant | Ver miembros y sus roles. |
| `membership.revoke` | memberships | revoke | tenant | Revocar el acceso de miembros. |
| `membership.update` | memberships | update | tenant | Actualizar o suspender miembros. |
| `position.manage` | positions | manage | tenant | Crear, actualizar y eliminar cargos. |
| `position.read` | positions | read | tenant | Ver cargos de la empresa. |
| `public_page.publish` | public_pages | publish | tenant | Publicar o despublicar la página pública. |
| `public_page.read` | public_pages | read | tenant | Ver la página pública de la empresa. |
| `public_page.update` | public_pages | update | tenant | Editar la página pública de la empresa. |
| `report.read` | reports | read | tenant | Ver indicadores y reportes. |
| `role.assign` | roles | assign | tenant | Asignar o retirar roles a miembros. |
| `role.create` | roles | create | tenant | Crear roles personalizados. |
| `role.delete` | roles | delete | tenant | Eliminar roles personalizados. |
| `role.read` | roles | read | tenant | Ver roles y permisos. |
| `role.update` | roles | update | tenant | Actualizar roles y sus permisos. |
| `settings.read` | settings | read | tenant | Ver la configuración de la empresa. |
| `settings.update` | settings | update | tenant | Actualizar la configuración de la empresa. |
| `site.create` | sites | create | tenant | Crear sedes de la empresa. |
| `site.delete` | sites | delete | tenant | Eliminar sedes de la empresa. |
| `site.read` | sites | read | site | Ver las sedes a las que tiene acceso. |
| `site.update` | sites | update | site | Actualizar sedes a las que tiene acceso. |
| `sst.manage` | sst | manage | site | Gestionar la información SST de las sedes accesibles. |
| `sst.read` | sst | read | tenant | Ver el perfil SST y los estándares aplicables. |
| `tenant.read` | tenant | read | tenant | Ver los datos generales de la empresa. |
| `tenant.update` | tenant | update | tenant | Actualizar los datos editables de la empresa. |

### 4.2 Roles del sistema (9)

| Código | Nombre | Alcance | Read-only | Permisos |
|---|---|---|---:|---:|
| `company_admin` | Administrador de empresa | tenant | No | 43 |
| `hr_manager` | Gestor de talento humano | tenant | No | 21 |
| `sst_manager` | Gestor de SST | tenant | No | 13 |
| `auditor` | Auditor | tenant | Sí | 16 |
| `national_hr_manager` | Gerente nacional de talento humano | tenant | Sí | 14 |
| `national_sst_coordinator` | Coordinador nacional de SST | tenant | Sí | 11 |
| `site_admin` | Administrador de sede | site | No | 29 |
| `supervisor` | Supervisor | site | No | 9 |
| `employee` | Colaborador | site | No | 4 |

> Los roles `national_hr_manager`, `national_sst_coordinator` y `auditor` son de solo lectura y de alcance nacional (tenant-wide). El `company_admin` es el único rol de empresa que puede administrar la empresa; el primer `company_admin` queda con `is_owner = true`.

### 4.3 Matriz rol → permiso

<details>
<summary>Ver los 160 mapeos agrupados por rol</summary>

| Rol | Permisos |
|---|---|
| `auditor` | `area.read`, `audit.read`, `billing.read`, `contract.read`, `document.read`, `employee.read`, `license.read`, `membership.read`, `position.read`, `public_page.read`, `report.read`, `role.read`, `settings.read`, `site.read`, `sst.read`, `tenant.read` |
| `company_admin` | `area.create`, `area.delete`, `area.read`, `area.update`, `audit.read`, `billing.read`, `contract.create`, `contract.read`, `contract.terminate`, `contract.update`, `document.create`, `document.delete`, `document.read`, `employee.create`, `employee.read`, `employee.terminate`, `employee.update`, `license.read`, `membership.create`, `membership.read`, `membership.revoke`, `membership.update`, `position.manage`, `position.read`, `public_page.publish`, `public_page.read`, `public_page.update`, `report.read`, `role.assign`, `role.create`, `role.delete`, `role.read`, `role.update`, `settings.read`, `settings.update`, `site.create`, `site.delete`, `site.read`, `site.update`, `sst.manage`, `sst.read`, `tenant.read`, `tenant.update` |
| `employee` | `position.read`, `public_page.read`, `site.read`, `sst.read` |
| `hr_manager` | `area.read`, `contract.create`, `contract.read`, `contract.terminate`, `contract.update`, `document.create`, `document.delete`, `document.read`, `employee.create`, `employee.read`, `employee.terminate`, `employee.update`, `membership.read`, `position.read`, `public_page.read`, `report.read`, `role.read`, `settings.read`, `site.read`, `sst.read`, `tenant.read` |
| `national_hr_manager` | `area.read`, `audit.read`, `contract.read`, `document.read`, `employee.read`, `membership.read`, `position.read`, `public_page.read`, `report.read`, `role.read`, `settings.read`, `site.read`, `sst.read`, `tenant.read` |
| `national_sst_coordinator` | `area.read`, `audit.read`, `document.read`, `employee.read`, `position.read`, `public_page.read`, `report.read`, `settings.read`, `site.read`, `sst.read`, `tenant.read` |
| `site_admin` | `area.create`, `area.delete`, `area.read`, `area.update`, `contract.create`, `contract.read`, `contract.terminate`, `contract.update`, `document.create`, `document.delete`, `document.read`, `employee.create`, `employee.read`, `employee.terminate`, `employee.update`, `membership.create`, `membership.read`, `membership.revoke`, `membership.update`, `position.read`, `public_page.read`, `report.read`, `role.assign`, `role.read`, `settings.read`, `site.read`, `site.update`, `sst.manage`, `sst.read` |
| `sst_manager` | `area.read`, `document.create`, `document.delete`, `document.read`, `employee.read`, `position.read`, `public_page.read`, `report.read`, `settings.read`, `site.read`, `sst.manage`, `sst.read`, `tenant.read` |
| `supervisor` | `area.read`, `contract.read`, `document.read`, `employee.read`, `position.read`, `public_page.read`, `report.read`, `site.read`, `sst.read` |

</details>

### 4.4 Reglas de asignación

- Solo la plataforma puede **invitar o asignar**:
  - `company_admin`
  - `national_hr_manager`
  - `national_sst_coordinator`
  - `auditor`
- Un `company_admin` puede invitar/asignar roles de empresa y de sede, excepto los cuatro anteriores.
- Un `site_admin` solo puede invitar/asignar roles de sede en sus sedes accesibles.
- Nadie puede asignar un rol con permisos que no tenga.
- La invitación válida es la vía para el primer `company_admin`; el trigger de roles permite esa asignación inicial y luego exige plataforma.
- Los roles personalizados se crean con `tenant_id` y `is_system = false`; no pueden elevar privilegios por encima de quien los crea.

---

## 5. RLS: políticas (89)

### 5.1 Cómo se resuelve el contexto

Fastify, conectado como `app_backend`, debe abrir una transacción por request y establecer el contexto con una de estas funciones:

```sql
-- Miembro de una empresa
SELECT app.set_tenant_context(
  :tenant_id,
  :user_id,
  :request_id
);

-- Superadministrador de plataforma
SELECT app.set_platform_context(
  :user_id,
  :request_id
);

-- Usuario sin tenant explícito (resolución de login)
SELECT app.set_user_context(
  :user_id,
  :request_id
);
```

Las funciones leen/escriben estos GUCs:

| GUC | Uso |
|---|---|
| `app.current_tenant_id` | Tenant del request |
| `app.current_user_id` | Usuario Auth |
| `app.current_membership_id` | Membresía del usuario |
| `app.current_site_ids` | Sedes accesibles |
| `app.current_permissions` | Permisos efectivos |
| `app.current_request_id` | Correlación de auditoría |

Las políticas usan `app.current_tenant_id()`, `app.current_user_id()`, `app.current_site_ids()`, `app.current_permissions()`, `app.has_permission(...)`, `app.is_site_accessible(...)`, `app.has_tenant_wide_access()` y `app.is_platform_admin()`.

> El contexto debe ser **transaction-local** (`SET LOCAL` / `set_config(..., true)`) y limpiarse al terminar. No se debe reutilizar una conexión con contexto de otro request.

### 5.2 Todas las tablas tienen RLS

Las 30 tablas de negocio tienen `ROW LEVEL SECURITY` habilitado. `app_backend` no es owner y no tiene `BYPASSRLS`, por lo que las políticas se aplican. `postgres` y `supabase_admin` son administradores y no representan el camino de negocio.

### 5.3 Políticas por tabla

| Tabla | Políticas (comando) |
|---|---|
| `audit.event_log` | `event_log_member_select` (SELECT), `event_log_platform_select` (SELECT) |
| `audit.login_events` | `login_events_member_select` (SELECT), `login_events_platform_select` (SELECT), `login_events_self_select` (SELECT) |
| `billing.license_events` | `license_events_member_select` (SELECT), `license_events_platform_all` (ALL) |
| `billing.plan_eligibility` | `plan_eligibility_member_select` (SELECT), `plan_eligibility_platform_all` (ALL) |
| `billing.plan_prices` | `plan_prices_member_select` (SELECT), `plan_prices_platform_all` (ALL) |
| `billing.plans` | `plans_member_select` (SELECT), `plans_platform_all` (ALL) |
| `billing.subscription_events` | `subscription_events_member_select` (SELECT), `subscription_events_platform_all` (ALL) |
| `billing.subscriptions` | `subscriptions_member_select` (SELECT), `subscriptions_platform_all` (ALL) |
| `core.areas` | `areas_member_delete` (DELETE), `areas_member_insert` (INSERT), `areas_member_select` (SELECT), `areas_member_update` (UPDATE), `areas_platform_all` (ALL) |
| `core.invitations` | `invitations_member_select` (SELECT), `invitations_member_write` (ALL), `invitations_platform_company_admin` (ALL) |
| `core.membership_roles` | `membership_roles_member_select` (SELECT), `membership_roles_member_write` (ALL), `membership_roles_self_select` (SELECT) |
| `core.memberships` | `memberships_member_select` (SELECT), `memberships_member_update` (UPDATE), `memberships_self_select` (SELECT) |
| `core.permissions` | `permissions_member_select` (SELECT), `permissions_platform_all` (ALL) |
| `core.platform_admins` | `platform_admins_platform_all` (ALL) |
| `core.platform_pages` | `platform_pages_platform_all` (ALL) |
| `core.positions` | `positions_member_select` (SELECT), `positions_member_write` (ALL), `positions_platform_all` (ALL) |
| `core.public_pages` | `public_pages_member_select` (SELECT), `public_pages_member_update` (UPDATE), `public_pages_platform_all` (ALL) |
| `core.role_permissions` | `role_permissions_member_select` (SELECT), `role_permissions_member_write` (ALL), `role_permissions_platform_all` (ALL) |
| `core.roles` | `roles_member_delete` (DELETE), `roles_member_insert` (INSERT), `roles_member_select` (SELECT), `roles_member_update` (UPDATE), `roles_platform_all` (ALL) |
| `core.sites` | `sites_member_delete` (DELETE), `sites_member_insert` (INSERT), `sites_member_select` (SELECT), `sites_member_update` (UPDATE), `sites_platform_all` (ALL) |
| `core.tenant_domains` | `tenant_domains_member_select` (SELECT), `tenant_domains_member_write` (ALL), `tenant_domains_platform_all` (ALL) |
| `core.tenant_settings` | `tenant_settings_member_select` (SELECT), `tenant_settings_member_update` (UPDATE) |
| `core.tenants` | `tenants_member_select` (SELECT), `tenants_member_update` (UPDATE), `tenants_platform_all` (ALL) |
| `hr.contracts` | `contracts_member_insert` (INSERT), `contracts_member_select` (SELECT), `contracts_member_update` (UPDATE), `contracts_self_select` (SELECT) |
| `hr.employee_documents` | `documents_member_select` (SELECT), `documents_member_insert` (INSERT), `documents_member_update` (UPDATE), `documents_member_delete` (DELETE), `documents_self_select` (SELECT) |
| `hr.employee_sites` | `employee_sites_member_select` (SELECT), `employee_sites_member_insert` (INSERT), `employee_sites_member_update` (UPDATE), `employee_sites_member_delete` (DELETE), `employee_sites_self_select` (SELECT) |
| `hr.employees` | `employees_member_insert` (INSERT), `employees_member_select` (SELECT), `employees_member_update` (UPDATE), `employees_self_select` (SELECT) |
| `sst.standards_catalog` | `standards_member_select` (SELECT), `standards_platform_all` (ALL) |
| `sst.tenant_profiles` | `tenant_profiles_member_select` (SELECT) |
| `sst.tenant_standards` | `tenant_standards_member_select` (SELECT) |

### 5.4 Reglas clave por dominio

- **Tenant:** toda lectura/escritura exige `tenant_id = app.current_tenant_id()`.
- **Sede:** `app.has_tenant_wide_access()` o `app.is_site_accessible(site_id)`. Los roles `site` solo ven sus sedes; los roles `tenant` ven todas.
- **Colaborador:** además de la sede, las políticas `*_self_select` permiten al usuario ver su propia ficha, contratos, documentos y sedes.
- **Escritura:** las políticas de negocio exigen el permiso correspondiente y, cuando aplica, `app.tenant_write_allowed(tenant_id)` para respetar `read_only`/`blocked`.
- **Plataforma:** solo tiene políticas `*_platform_all` en:
  - `core.tenants`, `core.sites`, `core.areas`, `core.positions`
  - `core.roles`, `core.permissions`, `core.role_permissions`
  - `core.public_pages`, `core.platform_pages`, `core.platform_admins`
  - `core.invitations` (solo para crear `company_admin`)
  - `billing.plans`, `billing.plan_prices`, `billing.plan_eligibility`, `billing.subscriptions`, `billing.license_events`, `billing.subscription_events`
  - `sst.standards_catalog`
- **Plataforma NO tiene políticas** en:
  - `core.memberships`
  - `core.membership_roles`
  - `core.tenant_settings`
  - `hr.employees`
  - `hr.contracts`
  - `hr.employee_documents`
  - `hr.employee_sites`
  - `sst.tenant_profiles`
  - `sst.tenant_standards`
- **Auditoría:** la plataforma solo ve `audit.event_log` y `audit.login_events` con `tenant_id IS NULL`. No ve la auditoría de negocio de una empresa.
- **Configuración:** `tenant_settings_member_select` exige `settings.read`; `tenant_settings_member_update` exige `settings.update`. La vista pública de login no depende de esta política.
- **Append-only:** `app_backend` no puede `UPDATE`/`DELETE` en `audit.event_log`, `audit.login_events`, `billing.license_events` ni `billing.subscription_events`.
- **Vistas públicas:** `anon` y `authenticated` solo tienen `SELECT`; se revocaron `INSERT`, `UPDATE`, `DELETE`, `TRUNCATE`, `REFERENCES` y `TRIGGER`.

---

## 6. Funciones y triggers

### 6.1 Funciones `app` (48) y wrapper público

<details>
<summary>Ver catálogo completo de funciones</summary>

#### Contexto y sesión

| Función | Argumentos | Propósito |
|---|---|---|
| `app.current_tenant_id()` | — | Tenant actual desde GUC. |
| `app.current_user_id()` | — | Usuario Auth actual. |
| `app.current_membership_id()` | — | Membresía actual. |
| `app.current_site_ids()` | — | Sedes accesibles. |
| `app.current_permissions()` | — | Permisos efectivos. |
| `app.current_request_id()` | — | ID de correlación. |
| `app.assert_context()` | — | Falla si no hay contexto válido. |
| `app.clear_context()` | — | Limpia los GUCs. |
| `app.set_tenant_context(uuid, uuid, text)` | tenant, user, request | Establece contexto de empresa. |
| `app.set_platform_context(uuid, text)` | user, request | Establece contexto de plataforma. |
| `app.set_user_context(uuid, text)` | user, request | Establece contexto sin tenant explícito. |

#### Permisos y alcance

| Función | Argumentos | Propósito |
|---|---|---|
| `app.has_permission(text)` | permission | ¿El usuario tiene el permiso? |
| `app.has_site_permission(text, uuid)` | permission, site | ¿Permiso en una sede? |
| `app.has_tenant_wide_access()` | — | ¿Alcance de toda la empresa? |
| `app.is_company_admin()` | — | ¿Es `company_admin`? |
| `app.is_platform_admin()` | — | ¿Es superadministrador de plataforma? |
| `app.is_site_accessible(uuid)` | site | ¿La sede está en el alcance? |

#### Planes, licencias y estándares

| Función | Argumentos | Propósito |
|---|---|---|
| `app.compute_standard_set(integer, app.risk_level)` | workers, risk | Calcula `small_7`/`medium_21`/`large_60`. |
| `app.standard_set_count(app.standard_set)` | set | Devuelve 7/21/60. |
| `app.required_standards(integer, app.risk_level)` | workers, risk | Estándares legales requeridos. |
| `app.required_plan(integer, app.risk_level)` | workers, risk | Plan mínimo requerido. |
| `app.active_employee_count(uuid, uuid)` | tenant, exclude_employee | Trabajadores con contrato activo. |
| `app.license_usage(uuid)` | tenant | Contratados, activos, %, warning, over_limit, estado. |
| `app.tenant_write_allowed(uuid)` | tenant | ¿La suscripción permite escritura? |
| `app.refresh_worker_count(uuid)` | tenant | Recalcula `worker_count`. |
| `app.refresh_all_worker_counts()` | — | Recalcula todas las empresas (cron). |
| `app.expire_invitations()` | — | Marca invitaciones pendientes vencidas como `expired` (cron). |
| `app.plan_allowed_risk_levels(app.plan_code)` | plan | Riesgos permitidos por el plan (elegibilidad legal activa). |
| `app.site_plan_limits(uuid)` | tenant | Plan, licencias, sedes registradas y riesgos permitidos. |
| `app.refresh_tenant_standards(uuid)` | tenant | Recalcula estándares aplicables. |

#### Facturación y licencias (triggers)

| Función | Argumentos | Propósito |
|---|---|---|
| `app.validate_subscription_plan()` | trigger | Valida plan vs. riesgo/trabajadores y límites de sedes. |
| `app.enforce_license_limit()` | trigger | Bloqueo duro por licencias. |
| `app.enforce_plan_ceiling()` | trigger | Bloqueo por techo de estándares. |
| `app.enforce_site_plan_limits()` | trigger | Bloquea riesgo de sede no permitido y exceso de sedes. |
| `app.log_subscription_changes()` | trigger | Inserta eventos de suscripción/licencia. |

#### Invitaciones y RBAC

| Función | Argumentos | Propósito |
|---|---|---|
| `app.accept_invitation(uuid, text, uuid)` | invitation, token, user | Valida token/email/expiración y crea membresía/roles. |
| `app.resolve_tenant_by_slug(text)` | slug | Resuelve empresa para login público. |
| `app.validate_invitation()` | trigger | Valida rol, sede, email, expiración y roles privilegiados. |
| `app.validate_membership_role()` | trigger | Valida asignación de rol y evita elevación. |
| `app.validate_role_permissions()` | trigger | Evita que un rol personalizado tenga permisos del invocador. |

#### Triggers de negocio y mantenimiento

| Función | Argumentos | Propósito |
|---|---|---|
| `app.audit_row_change()` | trigger | Inserta en `audit.event_log`. |
| `app.touch_updated_at()` | trigger | Actualiza `updated_at`. |
| `app.on_tenant_created()` | trigger | Crea settings, página pública y perfil SST. |
| `app.on_tenant_profile_change()` | trigger | Recalcula perfil/estándares. |
| `app.protect_tenant_columns()` | trigger | Protege columnas sensibles del tenant. |
| `app.protect_membership_columns()` | trigger | Protege identidad/owner de la membresía. |
| `app.validate_employee_site()` | trigger | Coherencia empleado/sede/área/cargo. |
| `app.validate_contract_employee()` | trigger | Coherencia contrato/empleado/sede. |
| `app.sync_employee_primary_site()` | trigger | Sincroniza sede principal. |
| `app.on_contract_change()` | trigger | Recalcula licencias y estándares. |
| `app.on_auth_session_created()` | trigger | Actualiza último login y audita login. |

#### Auth Hook

| Función | Argumentos | Propósito |
|---|---|---|
| `app.custom_access_token_hook(jsonb)` | event | Agrega claims de tenant, roles, permisos, sedes, empleado y facturación. |
| `public.custom_access_token_hook(jsonb)` | event | Wrapper público que invoca el hook de `app` y devuelve `{"claims": {...}}`. |

</details>

### 6.2 Triggers (59)

<details>
<summary>Ver catálogo completo de triggers por tabla</summary>

| Tabla | Triggers |
|---|---|
| `billing.plan_eligibility` | `trg_plan_eligibility_audit` (AFTER I/U/D → `audit_row_change`) |
| `billing.plan_prices` | `trg_plan_prices_audit` (AFTER I/U/D → `audit_row_change`), `trg_plan_prices_touch` (BEFORE UPDATE → `touch_updated_at`) |
| `billing.plans` | `trg_plans_audit` (AFTER I/U/D → `audit_row_change`), `trg_plans_touch` (BEFORE UPDATE → `touch_updated_at`) |
| `billing.subscriptions` | `trg_subscriptions_audit` (AFTER I/U/D → `audit_row_change`), `trg_subscriptions_log` (AFTER UPDATE → `log_subscription_changes`), `trg_subscriptions_touch` (BEFORE UPDATE → `touch_updated_at`), `trg_subscriptions_validate` (BEFORE I/U → `validate_subscription_plan`) |
| `core.areas` | `trg_areas_audit` (AFTER I/U/D → `audit_row_change`), `trg_areas_touch` (BEFORE UPDATE → `touch_updated_at`) |
| `core.invitations` | `trg_invitations_audit` (AFTER I/U/D → `audit_row_change`), `trg_invitations_touch` (BEFORE UPDATE → `touch_updated_at`), `trg_invitations_validate` (BEFORE I/U → `validate_invitation`) |
| `core.membership_roles` | `trg_membership_roles_audit` (AFTER I/U/D → `audit_row_change`), `trg_membership_roles_validate` (BEFORE I/U → `validate_membership_role`) |
| `core.memberships` | `trg_memberships_audit` (AFTER I/U/D → `audit_row_change`), `trg_memberships_protect` (BEFORE I/U → `protect_membership_columns`), `trg_memberships_touch` (BEFORE UPDATE → `touch_updated_at`) |
| `core.permissions` | `trg_permissions_audit` (AFTER I/U/D → `audit_row_change`) |
| `core.platform_admins` | `trg_platform_admins_audit` (AFTER I/U/D → `audit_row_change`), `trg_platform_admins_touch` (BEFORE UPDATE → `touch_updated_at`) |
| `core.platform_pages` | `trg_platform_pages_audit` (AFTER I/U/D → `audit_row_change`), `trg_platform_pages_touch` (BEFORE UPDATE → `touch_updated_at`) |
| `core.positions` | `trg_positions_audit` (AFTER I/U/D → `audit_row_change`), `trg_positions_touch` (BEFORE UPDATE → `touch_updated_at`) |
| `core.public_pages` | `trg_public_pages_audit` (AFTER I/U/D → `audit_row_change`), `trg_public_pages_touch` (BEFORE UPDATE → `touch_updated_at`) |
| `core.role_permissions` | `trg_role_permissions_audit` (AFTER I/U/D → `audit_row_change`), `trg_role_permissions_validate` (BEFORE I/U → `validate_role_permissions`) |
| `core.roles` | `trg_roles_audit` (AFTER I/U/D → `audit_row_change`), `trg_roles_touch` (BEFORE UPDATE → `touch_updated_at`) |
| `core.sites` | `trg_sites_audit` (AFTER I/U/D → `audit_row_change`), `trg_sites_plan_limits` (BEFORE INSERT/UPD OF risk_level, deleted_at, tenant_id → `enforce_site_plan_limits`), `trg_sites_touch` (BEFORE UPDATE → `touch_updated_at`) |
| `core.tenant_domains` | `trg_tenant_domains_audit` (AFTER I/U/D → `audit_row_change`), `trg_tenant_domains_touch` (BEFORE UPDATE → `touch_updated_at`) |
| `core.tenant_settings` | `trg_tenant_settings_audit` (AFTER I/U/D → `audit_row_change`), `trg_tenant_settings_touch` (BEFORE UPDATE → `touch_updated_at`) |
| `core.tenants` | `trg_tenants_audit` (AFTER I/U/D → `audit_row_change`), `trg_tenants_created` (AFTER INSERT → `on_tenant_created`), `trg_tenants_profile` (AFTER INSERT/UPD OF risk_level, worker_count → `on_tenant_profile_change`), `trg_tenants_protect` (BEFORE UPDATE → `protect_tenant_columns`), `trg_tenants_touch` (BEFORE UPDATE → `touch_updated_at`) |
| `hr.contracts` | `trg_contracts_after_change` (AFTER I/U/D → `on_contract_change`), `trg_contracts_audit` (AFTER I/U/D → `audit_row_change`), `trg_contracts_license` (BEFORE I/U → `enforce_license_limit`), `trg_contracts_touch` (BEFORE UPDATE → `touch_updated_at`), `trg_contracts_validate` (BEFORE I/U → `validate_contract_employee`) |
| `hr.employee_documents` | `trg_employee_documents_audit` (AFTER I/U/D → `audit_row_change`) |
| `hr.employee_sites` | `trg_employee_sites_audit` (AFTER I/U/D → `audit_row_change`) |
| `hr.employees` | `trg_employees_audit` (AFTER I/U/D → `audit_row_change`), `trg_employees_primary_site` (AFTER INSERT/UPD OF site_id → `sync_employee_primary_site`), `trg_employees_touch` (BEFORE UPDATE → `touch_updated_at`), `trg_employees_validate` (BEFORE I/U → `validate_employee_site`) |
| `sst.standards_catalog` | `trg_standards_audit` (AFTER I/U/D → `audit_row_change`), `trg_standards_touch` (BEFORE UPDATE → `touch_updated_at`) |
| `sst.tenant_profiles` | `trg_tenant_profiles_ceiling` (BEFORE I/U → `enforce_plan_ceiling`), `trg_tenant_profiles_touch` (BEFORE UPDATE → `touch_updated_at`) |
| `auth.sessions` | `trg_auth_sessions_created` (AFTER INSERT → `on_auth_session_created`) |

</details>

### 6.3 Qué garantiza cada grupo de triggers

- **Auditoría:** todas las tablas de negocio relevantes insertan en `audit.event_log` con `before_state`/`after_state`, actor y request ID.
- **Touch:** actualizan `updated_at` sin lógica de negocio.
- **Tenant:** creación automática de settings, página pública y perfil SST; protección de columnas sensibles; recálculo de estándares.
- **Empleados/contratos:** coherencia tenant/sede/empleado; sincronización de sede principal; recálculo de licencias y estándares; bloqueo duro de licencias.
- **Invitaciones/RBAC:** validación de rol/sede/email/expiración; roles privilegiados solo plataforma; invitación válida para el primer `company_admin`; no elevación de permisos.
- **Suscripciones:** validación de plan vs. riesgo/trabajadores; eventos append-only; estados de facturación.
- **Sedes:** el riesgo de una sede no puede superar los riesgos permitidos por el plan y la cantidad de sedes no puede superar las licencias contratadas.
- **SST:** techo de estándares según plan.
- **Auth:** último login y evento de login.

---

## 7. Autenticación, invitaciones y JWT

### 7.1 Auth Hook de claims

El hook `public.custom_access_token_hook(jsonb)` agrega estos claims al JWT:

| Claim | Origen | Ejemplo |
|---|---|---|
| `tenant_id` | `core.memberships.tenant_id` | UUID |
| `membership_id` | `core.memberships.id` | UUID |
| `roles` | `core.roles.code` vía `membership_roles` | `["company_admin"]` |
| `permissions` | `core.permissions.code` vía `role_permissions` | `["employee.read", ...]` |
| `site_ids` | `membership_roles.site_id` | `["uuid-sede"]` |
| `tenant_wide` | ¿Tiene algún rol con `site_id IS NULL`? | `true` |
| `employee_id` | `hr.employees.user_id` | UUID o `null` |
| `billing_status` | `billing.subscriptions.status` | `trialing` o `null` |
| `read_only` | Estado `read_only`, `blocked` o `canceled` | `false` |
| `platform_admin` | `core.platform_admins` activo | `true` (solo plataforma) |

Reglas:

- Si el usuario es superadministrador de plataforma, el hook devuelve solo `platform_admin: true` y no agrega claims de tenant.
- Si el usuario no tiene membresía activa, devuelve los claims originales sin datos de tenant.
- Si el usuario tiene varias membresías, usa `app_metadata.active_tenant_id` si existe; si no, la membresía activa más antigua.
- Los valores nulos (`employee_id`, `billing_status`) se serializan como `null` sin anular el resto del JWT. Esto se corrigió en `20261024002200_fix_auth_hook_nulls.sql`.
- Un miembro sin colaborador vinculado (por ejemplo, `company_admin`) conserva todos sus claims; solo `employee_id` queda `null`.
- Una empresa sin suscripción obtiene `billing_status: null` y `read_only: true`; las escrituras quedan bloqueadas por RLS.

### 7.2 Estado del hook

El hook **está habilitado** en el proyecto remoto. Se configuró con un `config.toml` mínimo y `supabase config push`:

```toml
[auth.hook.custom_access_token]
enabled = true
uri = "pg-functions://postgres/public/custom_access_token_hook"
```

También se puede administrar desde Supabase Dashboard → **Authentication** → **Hooks** → **Custom Access Token**.

Contrato de salida:

```json
{
  "claims": {
    "tenant_id": "...",
    "roles": ["..."],
    "permissions": ["..."],
    "platform_admin": false
  }
}
```

- `app.custom_access_token_hook(jsonb)` construye el objeto de claims.
- `public.custom_access_token_hook(jsonb)` lo envuelve en `{"claims": ...}`. Supabase Auth exige ese sobre; si falta, responde `output claims field is missing`.
- El wrapper solo tiene `EXECUTE` para `supabase_auth_admin`; `anon`, `authenticated` y `app_backend` no pueden ejecutarlo.
- La corrección del sobre quedó en `20261024002300_fix_auth_hook_output.sql`.

Fastify puede validar el JWT de dos formas:

1. **Local (recomendado en producción):** si `SUPABASE_JWT_SECRET` está configurado, verifica HS256 con `jose` y audiencia `authenticated`.
2. **Remoto (arranque):** si no hay secreto, llama a `GET /auth/v1/user` con `SUPABASE_ANON_KEY` y decodifica los claims del token ya validado por Supabase Auth. Añade una llamada de red por request.

No se debe pegar el `service_role` ni el JWT secret en el repositorio.

### 7.3 Invitaciones

Flujo:

1. Fastify genera un token aleatorio y calcula su SHA-256.
2. Inserta en `core.invitations` con `token_hash`, email, rol, sede y expiración.
3. Envía el token en claro por correo; la base solo conserva el hash.
4. El invitado se autentica y Fastify llama:
   ```sql
   SELECT app.accept_invitation(:invitation_id, :token, :user_id);
   ```
5. La función valida:
   - SHA-256 del token
   - email del usuario
   - expiración
   - estado `pending`
   - rol/sede
6. Crea `core.memberships` y `core.membership_roles`.
7. El primer `company_admin` de la empresa queda con `is_owner = true`.
8. La invitación pasa a `accepted`.

Reglas:

- Solo la plataforma puede invitar `company_admin`, `national_hr_manager`, `national_sst_coordinator` o `auditor`.
- Un `company_admin` no puede invitar ni asignar esos roles.
- Una invitación vencida devuelve `invitation_expired`.
- El update a `expired` dentro de `accept_invitation` se revierte porque la función lanza la excepción en la misma transacción; el estado lógico se calcula por `expires_at`. Queda pendiente un job de limpieza que marque `expired` sin lanzar excepción.
- La aceptación de una invitación válida omite la revalidación de permisos del invitado; es la vía para el primer administrador.

### 7.4 Primer superadministrador

**Estado: creado y verificado.** El superadministrador real es `jho_nn@hotmail.com`, con correo confirmado y fila activa en `core.platform_admins`. Su UUID es `f0fe6c4d-c1eb-40cc-b225-d8689139e725`.

Proceso aplicado:

1. Crear el usuario en **Authentication → Users** (o con Admin API) y confirmar el correo. No inventar contraseña en SQL.
2. Insertar la fila de plataforma como rol administrador/migración:
   ```sql
   INSERT INTO core.platform_admins (user_id, email, full_name, status, created_by)
   VALUES (
     '<auth_user_uuid>',
     '<email>',
     '<nombre>',
     'active',
     NULL
   );
   ```
3. Habilitar el Auth Hook.
4. Iniciar sesión; el JWT debe incluir `platform_admin: true`.
5. Verificar que el usuario **no** vea colaboradores, contratos, miembros ni perfiles SST.

El login real se verificó con un enlace de acceso de la Admin API: el JWT incluyó `platform_admin: true` sin `tenant_id`, y Fastify respondió `200` en `/v1/auth/me`, `/v1/auth/context`, `/v1/platform/tenants` y `/v1/platform/plans`. Posteriormente se generó una contraseña temporal local, se verificó el login por contraseña y se probó el flujo completo en el navegador hasta `/plataforma`; falta que el propietario defina su contraseña definitiva.

### 7.5 Trigger de sesión

`trg_auth_sessions_created` se ejecuta después de insertar en `auth.sessions`:

- Actualiza `core.memberships.last_login_at`.
- Inserta en `audit.login_events` con tenant, user, membership, IP, user agent y `success = true`.
- La prueba funcional se realizó con una sesión de prueba y actualizó correctamente el último login.

---

## 8. Planes, licencias y facturación

### 8.1 Planes

| Código | Nombre | Estándares | Uso |
|---|---|---:|---|
| `basic` | Básico | 7 | 1–10 trabajadores, riesgo I–III |
| `intermediate` | Intermedio | 21 | 11–50 trabajadores, riesgo I–III |
| `premium` | Premium | 60 | 1–50 con riesgo IV–V; >50 cualquier riesgo |

### 8.2 Tabla legal de elegibilidad (5 filas)

| Plan | Trabajadores | Riesgo | Estándares |
|---|---|---|---:|
| `basic` | 1–10 | I, II, III | 7 |
| `intermediate` | 11–50 | I, II, III | 21 |
| `premium` | 1–10 | IV, V | 60 |
| `premium` | 11–50 | IV, V | 60 |
| `premium` | 51+ | I, II, III, IV, V | 60 |

La elegibilidad legal prevalece. Un plan puede cubrir más estándares de los requeridos, pero nunca menos. El plan es un techo, no un piso.

### 8.3 Precios (15 tramos, placeholders)

Los precios están en COP y son **placeholders** que el superadministrador debe reemplazar. Los tramos son:

- 1–10 usuarios
- 11–50 usuarios
- 51–100 usuarios
- 101–250 usuarios
- 251+ usuarios

Cada plan (`basic`, `intermediate`, `premium`) tiene precio mensual y anual por tramo. La tabla completa está en `billing.plan_prices` y se expone en `public.plan_prices`.

### 8.4 Estados de suscripción

```text
trialing → active → past_due → grace → read_only → blocked
                                      └── canceled
```

| Estado | Lectura | Escritura | Nota |
|---|---:|---:|---|
| `trialing` | Sí | Sí | Mes 1 con acceso normal |
| `active` | Sí | Sí | Pago al día |
| `past_due` | Sí | Sí | Aviso de pago |
| `grace` | Sí | Sí | Periodo de gracia |
| `read_only` | Sí | **No** | Mes 2 en solo lectura |
| `blocked` | Sí | **No** | Bloqueo manual del superadministrador |
| `canceled` | Sí | **No** | Cancelada |

La automatización de transiciones pertenece al Bloque 2. En Bloque 1, el superadministrador puede bloquear/desbloquear manualmente y Fastify debe respetar `app.tenant_write_allowed(tenant_id)`.

### 8.5 Licencias y trabajadores activos

- `contracted_users`: licencias contratadas por el superadministrador.
- `worker_count`: trabajadores con contrato activo, calculado desde `hr.contracts`.
- `app.license_usage(tenant_id)` devuelve:
  - `contracted_users`
  - `active_employees`
  - `usage_pct`
  - `warning` (>= 90%)
  - `over_limit`
  - `status`
- `trg_contracts_license` bloquea duro al superar el límite:
  - Error: `license_limit_reached: X colaboradores activos para Y licencias contratadas`.
- El 90% se calcula en `app.license_usage`; la UI debe mostrar la advertencia. No hay bloqueo automático al 90%.
- `app.refresh_worker_count` usa `app.system_update` para saltar la protección de columnas.
- El cron `vamostio_refresh_worker_counts` corre a las `0 5 * * *` y ejecuta `app.refresh_all_worker_counts()`.

### 8.6 Techo de plan

- `trg_tenant_profiles_ceiling` impide que `sst.tenant_profiles` requiera más estándares de los que cubre el plan.
- `trg_subscriptions_validate` valida el plan contra trabajadores/riesgo.
- Errores de prueba:
  - `plan_upgrade_required: el set legal tiene 60 estándares y el plan solo cubre 7`
  - `plan_upgrade_required: 0 trabajadores activos con riesgo IV requieren 60 estándares y el plan basic solo cubre 7`

---

## 9. Páginas públicas y vistas

### 9.1 Vistas públicas (6)

Todas son `security_barrier = true` y solo tienen `SELECT` para `anon` y `authenticated`.

| Vista | Contenido | Filtro |
|---|---|---|
| `public.tenant_pages` | Página publicada de una empresa: slug, título, descripción, contenido, SEO, marca, ciudad, departamento, contacto, redes, mensaje de login. | `status = published`, tenant `onboarding/active`, no eliminado. |
| `public.tenant_login` | Datos de marca para el login de una empresa: slug, display name, logo, color, estado, branding, mensaje. | Tenant `onboarding/active`, no eliminado. |
| `public.platform_pages` | Páginas públicas de la plataforma. | `status = published`. |
| `public.plans` | Planes activos. | `is_active`. |
| `public.plan_prices` | Tramos de precio de planes activos. | `is_active`. |
| `public.plan_eligibility` | Tabla legal de elegibilidad. | `is_active`. |

**No exponen:** IDs internos, `tax_id`, email de empresa, colaboradores, contratos, nómina, miembros, perfiles SST ni configuración interna.

### 9.2 Enrutamiento público

- Primario: `{slug}.vamostio.com`.
- Fallback local: ruta `/empresa/{slug}` en el frontend.
- Dominios personalizados: `core.tenant_domains` (verificación posterior; no implementado en Bloque 1).
- La página pública de plataforma y la de cada empresa son independientes; no se mezclan datos.
- Una página de empresa solo aparece si está `published` y la empresa está `onboarding` o `active`.

### 9.3 Grants de vistas

Se revocaron todos los privilegios de escritura que Supabase concede por defecto en `public`. El estado verificado es:

- `anon`: `SELECT` solamente.
- `authenticated`: `SELECT` solamente.
- `app_backend`: `SELECT`.
- `service_role`: no se usa para estas vistas.

También se ajustaron los privilegios por defecto de objetos futuros creados por el rol de migración en `public`: solo `SELECT` para `anon`/`authenticated` y sin `EXECUTE` por defecto en funciones.

---

## 10. Storage

### 10.1 Buckets (5)

| Bucket | Público | Límite | MIME permitidos |
|---|---:|---:|---|
| `platform-assets` | Sí | 10 MB | PNG, JPEG, WEBP, GIF |
| `tenant-assets` | Sí | 5 MB | PNG, JPEG, WEBP, GIF |
| `employee-documents` | No | 10 MB | PDF, PNG, JPEG, WEBP |
| `contracts` | No | 10 MB | PDF, PNG, JPEG |
| `sst-evidence` | No | 20 MB | PDF, PNG, JPEG, WEBP |

### 10.2 Convención de rutas

```text
platform-assets/{...}

tenant-assets/{tenant_id}/{...}

employee-documents/{tenant_id}/{site_id}/{employee_id}/{archivo}

contracts/{tenant_id}/{site_id}/{employee_id}/{archivo}

sst-evidence/{tenant_id}/{site_id}/{archivo}
```

### 10.3 Políticas de Storage (9)

| Política | Bucket | Comando | Regla |
|---|---|---|---|
| `vamostio_public_assets_read` | `platform-assets`, `tenant-assets` | SELECT | Lectura pública de assets. |
| `vamostio_platform_assets_write` | `platform-assets` | ALL | Solo `app.is_platform_admin()`. |
| `vamostio_tenant_assets_write` | `tenant-assets` | ALL | `tenant_id` del path = claim; permiso `settings.update` o `public_page.update`. |
| `vamostio_employee_docs_read` | `employee-documents` | SELECT | Tenant + sede/tenant-wide + (`document.read` o `employee_id` propio). |
| `vamostio_employee_docs_write` | `employee-documents` | ALL | Tenant + sede/tenant-wide + `document.create`. |
| `vamostio_contracts_read` | `contracts` | SELECT | Tenant + sede/tenant-wide + (`contract.read` o `employee_id` propio). |
| `vamostio_contracts_write` | `contracts` | ALL | Tenant + sede/tenant-wide + (`contract.create` o `contract.update`). |
| `vamostio_sst_evidence_read` | `sst-evidence` | SELECT | Tenant + sede/tenant-wide + `sst.read`. |
| `vamostio_sst_evidence_write` | `sst-evidence` | ALL | Tenant + sede/tenant-wide + `sst.manage`. |

**Estado:** las políticas están creadas y revisadas lógicamente, pero **no se ha ejecutado una prueba funcional completa con JWT de Storage**. Es una prueba pendiente antes de producción.

---

## 11. Migraciones aplicadas

| Versión | Nombre | Propósito |
|---|---|---|
| `20261024000000` | `init` | Extensiones, esquemas, tipos base. |
| `20261024000100` | `core` | Tablas de núcleo multi-tenant. |
| `20261024000200` | `billing` | Planes, precios, elegibilidad, suscripciones. |
| `20261024000300` | `hr` | Colaboradores, contratos, sedes, documentos. |
| `20261024000400` | `sst` | Catálogo y perfiles SST. |
| `20261024000500` | `audit` | Bitácoras. |
| `20261024000600` | `functions` | Contexto, permisos, planes, hook de Auth. |
| `20261024000650` | `trigger_functions` | Validaciones de negocio, auditoría, invitaciones. |
| `20261024000750` | `invitation_functions` | `set_user_context` y `accept_invitation`. |
| `20261024000800` | `rls` | Políticas RLS. |
| `20261024001000` | `seed_standards` | 60 estándares SST. |
| `20261024001100` | `seed_core` | Roles, permisos, planes, precios, página de plataforma. |
| `20261024001200` | `triggers` | Adjunta triggers. |
| `20261024001300` | `grants` | Rol `app_backend`, grants y revokes. |
| `20261024001400` | `storage` | Buckets y políticas. |
| `20261024001500` | `public_views` | Vistas públicas. |
| `20261024001600` | `cron` | Job de recálculo de trabajadores. |
| `20261024001700` | `fix_invitation_digest` | Corrige digest de invitaciones. |
| `20261024001800` | `fix_invitation_accept` | Corrige aceptación de invitaciones. |
| `20261024001900` | `cleanup_test_helpers` | Elimina helpers de prueba y revoca `CREATE` en `public`. |
| `20261024002000` | `hardening` | Endurece RBAC, invitaciones, settings y append-only. |
| `20261024002100` | `public_views_read_only` | Vistas públicas solo `SELECT`. |
| `20261024002200` | `fix_auth_hook_nulls` | Corrige claims nulos del Auth Hook. |
| `20261024002300` | `fix_auth_hook_output` | Envuelve los claims en `{"claims": {...}}`, contrato exigido por Supabase Auth. |
| `20261024002400` | `expire_invitations` | Persiste el estado `expired` de invitaciones vencidas mediante pg_cron. |
| `20261024002500` | `site_plan_limits` | Riesgo de sede y cantidad máxima de sedes según plan/licencias. |
| `20261024002600` | Endurecimiento de límites de sedes | Aísla la función de límites al contexto tenant y serializa validaciones concurrentes. |
| `20261024002700` | Integridad HR y permisos por operación | Refuerza claves tenant-compuestas y divide permisos RLS/Storage por operación. |
| `20261024002800` | `search_path` fijo | Fija `search_path = pg_catalog` en 13 funciones sin `SECURITY DEFINER` para evitar secuestro de resolución. |
| `20261024002900` | Extensiones fuera de `public` | Mueve `citext`, `pg_trgm`, `btree_gist` y `unaccent` al esquema `extensions`. |
| `20261024003000` | `search_path` del backend | Fija `search_path` explícito de `app_backend` (`extensions, public, app, core, billing, hr, sst, audit`). |
| `20261121001200` | `sst_matrix_selects` | Listas desplegables de 2.11.1 y actividades básicas de 3.1.2 con migración de filas existentes. |
| `20261122000000` | `sst_waste_management` | Residuos 3.1.9: color de caneca, tipo de residuo, empresas recolectoras y manifiestos. |
| `20261122000100` | `sgsst_component_catalog` | Catálogo de 22 componentes funcionales y 6 servicios transversales del SG-SST integral, con registros propios y sincronización. |
| `20261122000200` | `sgsst_catalogs_settings` | Catálogos maestros y activación de componentes por empresa. |

> La tabla anterior conserva las migraciones base documentadas; el historial
> completo está en `supabase_migrations.schema_migrations` (169 aplicadas).
> El workspace no es un repositorio Git. Las migraciones están en
> `supabase/migrations` y se aplican con
> `npx supabase db push --linked --include-all`.

### 11.1 Protección de contraseñas filtradas (pendiente de dashboard)

El advisor de seguridad `auth_leaked_password_protection` reporta que Supabase Auth no valida contraseñas contra HaveIBeenPwned. **No es una migración ni un parámetro de `config.toml`**: se activa desde el dashboard.

- Ruta: **Supabase Dashboard → Authentication → Providers → Email → Password protection** (o el toggle equivalente de "leaked password protection").
- Efecto: rechaza contraseñas que aparecen en filtraciones conocidas al registrarse o cambiarlas.
- Estado: pendiente de activación manual por el propietario del proyecto.

---

## 12. Estado operativo y pruebas

### 12.1 Datos semilla verificados

| Objeto | Cantidad |
|---|---:|
| Estándares SST | 60 |
| Roles de sistema | 9 |
| Permisos | 43 |
| Mapeos rol-permiso | 160 |
| Planes | 3 |
| Filas de elegibilidad | 5 |
| Tramos de precio | 15 |
| Página de plataforma | 1 (`inicio`) |
| Buckets | 5 |
| Cron jobs | 1 (`vamostio_refresh_worker_counts`) |

### 12.2 Estado de datos después de la limpieza y el bootstrap

Datos de negocio y de prueba eliminados:

- `core.tenants` = 0
- `core.sites` = 0
- `hr.employees` = 0
- `hr.contracts` = 0
- `core.memberships` = 0
- `core.invitations` = 0
- `billing.subscriptions` = 0
- `core.public_pages` = 0
- `core.tenant_settings` = 0
- `core.tenant_domains` = 0
- `billing.license_events` = 0
- `billing.subscription_events` = 0
- `sst.tenant_standards` = 0
- `storage.objects` = 0
- Helpers `public.test_*_visibility` = 0

Datos permanentes del bootstrap:

- `core.platform_admins` = 1 (`jho_nn@hotmail.com`, activo)
- `auth.users` = 1 (superadministrador real, correo confirmado)
- `audit.event_log` = 1 (INSERT de la fila de plataforma)
- `audit.login_events` = 1 (verificación de login del superadministrador)

> El `full_name` de la fila quedó como `Superadministrador`; se puede actualizar cuando el propietario defina su nombre visible.

### 12.3 Pruebas funcionales realizadas

- Aislamiento entre empresas A y B.
- Aislamiento por sede (admin de sede A1 solo ve A1).
- Colaborador solo ve su propia ficha, contrato, membresía y sede.
- Plataforma ve tenants, sedes, suscripciones y estándares, pero **0** colaboradores, contratos, membresías, perfiles SST y settings.
- Bloqueo duro de licencia: `license_limit_reached`.
- Techo de plan: `plan_upgrade_required`.
- Rechazo de riesgo IV con plan básico.
- Aceptación de invitación de colaborador.
- Aceptación de invitación del primer `company_admin` con `is_owner = true`.
- Restricción de roles privilegiados:
  - `Solo el superadministrador puede invitar el rol company_admin`
  - `Solo el superadministrador puede asignar el rol company_admin`
- Invitación vencida devuelve `invitation_expired` (sin error de trigger).
- `app.expire_invitations()` probado con una invitación pendiente vencida: la marcó como `expired`; el job `vamostio_expire_invitations` corre cada 15 minutos.
- Auth Hook probado para:
  - colaborador con `employee_id`
  - `company_admin` sin colaborador (`employee_id: null` y resto de claims intactos)
  - primer admin de empresa
  - superadministrador (`platform_admin: true`)
  - suscripción `read_only` (`read_only: true`)
- Trigger de sesión: actualiza `last_login_at` e inserta `audit.login_events`.
- Vistas públicas:
  - página publicada devuelve solo campos públicos
  - `tenant_login` = 4 durante la prueba
  - `platform_pages` = 1
  - `plans` = 3
  - `plan_prices` = 15
  - `plan_eligibility` = 5
- Grants de vistas públicas: `anon`/`authenticated` solo `SELECT`; sin escritura.
- `app_backend`: sin `BYPASSRLS`, sin `SUPERUSER`, sin `CREATE` en `public`, sin `UPDATE`/`DELETE` en tablas append-only.
- Membresía duplicada `postgres → app_backend` limpiada; queda una sola con `ADMIN OPTION` otorgada por `supabase_admin`.
- Conexión Fastify → `app_backend` verificada con `pg`: `current_user=app_backend`, `is_superuser=off`, `row_security=on`.
- La conexión del backend usa el **pooler de sesión** (`aws-0-us-east-1.pooler.supabase.com:5432`) con usuario `app_backend.<project-ref>`, porque el host directo `db.<ref>.supabase.co` resolvió solo por IPv6 en la red de desarrollo. El pooler conserva `app_backend`, sin bypass RLS.
- Flujo real de plataforma verificado con `app_backend` contra la base remota:
  - `createTenant` creó empresa, suscripción `trialing`, sede principal e invitación del primer `company_admin`.
  - `listTenants`, `getTenant`, `getLicenseUsage` y `listPlans` devolvieron datos consistentes.
  - `acceptInvitation` aceptó la invitación, creó la membresía y dejó el tenant/slug correctos.
  - `updateTenant` actualizó datos editables.
  - `updateSubscription` bloqueó y desbloqueó la suscripción, y cambió las licencias contratadas; `getTenant` y `getLicenseUsage` reflejaron el estado.
  - Las vistas públicas devolvieron planes, página de plataforma y datos de login de empresa.
  - Los datos de prueba se eliminaron y los contadores volvieron a cero.
- Login real del superadministrador definitivo (`jho_nn@hotmail.com`):
  - El Auth Hook emitió `platform_admin: true` y el token no incluyó `tenant_id` ni otros claims de negocio.
  - Fastify validó la sesión sin `SUPABASE_JWT_SECRET`, usando `GET /auth/v1/user` y `SUPABASE_ANON_KEY`.
  - `GET /v1/auth/me`, `GET /v1/auth/context`, `GET /v1/platform/tenants` y `GET /v1/platform/plans` respondieron `200`.
  - El usuario y la fila de plataforma son permanentes. Se generó una contraseña temporal local con la Admin API y se verificó el login por contraseña; falta que el propietario defina su contraseña definitiva.
- Frontend React iniciado en `frontend/`:
  - Vite 8 + React 19 + Redux Toolkit + RTK Query + React Router 7 + Supabase JS + Zod.
  - Login con `signInWithPassword`, resolución de claims vía `GET /v1/auth/context`, cambio de contraseña con `supabase.auth.updateUser` y panel de plataforma que consume `/v1/platform/tenants` y `/v1/platform/plans`.
  - Guardas por sesión y por `platform_admin`; el panel de empresa muestra el contexto JWT mientras se implementan las pantallas de negocio.
  - `npm run build` y `npm run lint` pasan; la página de login y el panel se verificaron en el navegador. El login real con la contraseña temporal navegó a `/plataforma`, cargó `/v1/auth/context`, `/v1/platform/tenants` y `/v1/platform/plans`, y mostró el estado vacío de empresas.
  - No se envió ningún correo: la cuenta se creó confirmada por Admin API. El acceso local usa `backend/.local/superadmin-password.txt`, que no se versiona.
- Fastify compila, pasa lint y 31 pruebas: health, JWT, plataforma, invitaciones y rutas públicas.

### 12.4 Pendientes y bloqueos

| Pendiente | Impacto | Siguiente acción |
|---|---|---|
| `app_backend` | Contraseña configurada; conexión verificada por pooler | Mantenerla fuera del repo y rotarla si se filtra |
| Primer superadministrador real | Creado y verificado (`jho_nn@hotmail.com`) | Cambiar la contraseña temporal en `/cambiar-contrasena` y borrar `backend/.local/superadmin-password.txt` |
| Correo de invitación/recuperación | Flujo UI de recuperación implementado en `/restablecer-contrasena`; SMTP de producción pendiente | Configurar SMTP, Redirect URLs (`/login`, `/restablecer-contrasena`) y plantillas en Supabase Auth; ver `docs/PRODUCCION.md` |
| Auth Hook | Habilitado; salida `{"claims": ...}` y `platform_admin` verificados | Probar claims de empresa y mantener el contrato |
| `SUPABASE_JWT_SECRET` | No configurado; se usa validación remota con `SUPABASE_ANON_KEY` | Configurarlo o migrar a JWKS en producción |
| Storage sin prueba funcional | Riesgo de política mal aplicada | Probar con JWT de tenant/sede/empleado |
| Endpoints de empresa/colaboradores y UI | Parcial: frontend con login, cambio de contraseña y panel de plataforma; faltan endpoints de empresa y pantallas de negocio | Implementar settings, sedes, áreas, cargos, miembros y colaboradores |
| SDD Bloque 1 | Aprobado el 2026-10-24 | Fase 1 completada; Fase 2 en curso |
| 5 supuestos | Confirmados con el SDD | Mantenerlos como decisiones de diseño |

### 12.5 Supuestos confirmados (2026-10-24)

1. Roles fijos + roles personalizados (confirmado).
2. Subdominio `{slug}.vamostio.com` como URL primaria y ruta local como fallback (confirmado).
3. Bloqueo duro al 100% de licencias + advertencia al 90% (confirmado).
4. Un colaborador tiene una sede principal y sedes adicionales opcionales (confirmado).
5. La nómina se manejará por sede en un bloque posterior (confirmado).

### 12.6 API Fastify implementada (Fase 2)

| Método | Ruta | Estado |
|---|---|---|
| `GET` | `/health` | Implementado |
| `GET` | `/health/db` | Implementado |
| `GET` | `/v1/auth/me` | Implementado |
| `GET` | `/v1/auth/context` | Implementado |
| `POST` | `/v1/platform/tenants` | Implementado |
| `GET` | `/v1/platform/tenants` | Implementado |
| `GET` | `/v1/platform/tenants/:id` | Implementado |
| `PATCH` | `/v1/platform/tenants/:id` | Implementado |
| `GET` | `/v1/platform/tenants/:id/license-usage` | Implementado |
| `PATCH` | `/v1/platform/tenants/:id/subscription` | Implementado |
| `GET` | `/v1/platform/plans` | Implementado |
| `POST` | `/v1/invitations/:id/accept` | Implementado |
| `GET` | `/v1/public/platform-pages/:slug` | Implementado |
| `GET` | `/v1/public/tenants/:slug` | Implementado |
| `GET` | `/v1/public/tenants/:slug/login` | Implementado |
| `GET` | `/v1/public/plans` | Implementado |

Notas de contrato:

- Todos los endpoints de plataforma exigen JWT con `platform_admin: true`; el guard es asíncrono para funcionar dentro de `preHandler`.
- `POST /v1/platform/tenants` responde `201`, devuelve **una sola vez** el token crudo de la invitación y envía `Cache-Control: no-store`. La URL es `https://{slug}.vamostio.com/invitacion/{token}`.
- La creación es transaccional: empresa, suscripción, sede principal e invitación; si falla el plan o la licencia, no queda nada a medias.
- `PATCH /v1/platform/tenants/:id` actualiza solo campos editables y auditados. Los cambios de estado, riesgo, licencias o datos fiscales quedan reservados al superadministrador por trigger.
- `PATCH /v1/platform/tenants/:id/subscription` permite cambiar plan, licencias, ciclo y estado manual `active`/`blocked`. No permite bajar las licencias por debajo de los colaboradores activos; los triggers registran `license_events` y `subscription_events`.
- `POST /v1/invitations/:id/accept` requiere usuario autenticado; la función `app.accept_invitation` valida token, email, expiración y estado. Devuelve `next_step: "refresh_session"` para que el cliente refresque el JWT y reciba los claims del Auth Hook.
- Errores de invitación: `invitation_invalid` (`400`) e `invitation_expired` (`410`). El estado `expired` se persiste con `app.expire_invitations()` y el job `vamostio_expire_invitations`; la aceptación sigue devolviendo `410` sin depender del rollback.
- Las rutas `/v1/public/*` son anónimas y leen únicamente las vistas públicas: página de plataforma, página de empresa, login de empresa y catálogo de planes. No exponen ids, colaboradores, contratos, nómina ni datos internos.
- Aún no hay endpoints de negocio para empresa, colaboradores, contratos ni Storage. La Fase 2 sigue en curso. El frontend ya cubre login, cambio de contraseña y el panel de plataforma; las pantallas de empresa están pendientes.

### 12.7 Frontend React (iniciado)

| Ruta | Superficie | Estado |
|---|---|---|
| `/login` | Público | Implementado |
| `/cambiar-contrasena` | Autenticado | Implementado |
| `/plataforma` | Solo `platform_admin` | Implementado: empresas, planes y métricas |
| `/app` | Usuario de empresa | Marcador con el contexto JWT; faltan las pantallas de negocio |
| `/` | Redirección | Envía a `/login`, `/plataforma` o `/app` según la sesión |

Configuración local:

```text
frontend/.env.local
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon-key>
VITE_API_URL=http://localhost:3000
```

- Solo se usa la clave `anon`; `service_role` y `SUPABASE_JWT_SECRET` nunca llegan al frontend.
- El login llama a Supabase Auth y luego a `GET /v1/auth/context` para resolver `platform_admin` y el contexto de empresa.
- El panel de plataforma usa RTK Query con el JWT de la sesión.
- Si el archivo `.env.local` tiene BOM, Vite no lee las variables y la app falla con un mensaje de configuración faltante.

---

## 13. Runbook

### 13.1 Comandos útiles

```powershell
# Vincular el proyecto (si no está vinculado)
npx supabase link --project-ref rsvxxzleljbnczsmplrw

# Aplicar migraciones locales
npx supabase db push --linked --include-all

# Generar tipos TypeScript desde el esquema remoto
npx supabase gen types typescript --linked `
  --schema public,core,billing,hr,sst,audit `
  > backend/src/types/database.ts
```

El archivo generado está en `backend/src/types/database.ts` (60 KB, todos los esquemas de negocio y `public`).

### 13.2 Variables de entorno (nombres, nunca valores)

```text
SUPABASE_URL
SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY   # solo servidor, solo Auth/plataforma
SUPABASE_JWT_SECRET         # opcional; si falta, se valida contra /auth/v1/user
DATABASE_URL_APP_BACKEND    # pooler de sesión, usuario app_backend, sin bypass RLS
CORS_ORIGINS
```

- `SUPABASE_SERVICE_ROLE_KEY` no debe llegar al frontend ni a logs.
- `DATABASE_URL_APP_BACKEND` debe usar `app_backend`, no `postgres` ni `service_role`.
- La contraseña de `app_backend` se configura fuera del repositorio y se rota si se expone.

### 13.3 Flujo de creación de una empresa

1. Superadministrador crea `core.tenants` (slug, datos legales, riesgo).
2. El trigger crea settings, página pública y perfil SST.
3. Superadministrador crea `billing.subscriptions` con plan y `contracted_users`.
4. Superadministrador crea la primera sede en `core.sites`.
5. Superadministrador invita al primer `company_admin`.
6. El invitado acepta; la membresía queda `is_owner = true`.
7. El `company_admin` configura sedes, áreas, cargos, colaboradores y contratos.
8. La página pública se publica cuando el `company_admin` lo decide.

### 13.4 Flujo de login

1. Usuario se autentica en Supabase Auth.
2. El Auth Hook agrega claims.
3. Fastify valida el JWT.
4. Fastify abre transacción como `app_backend` y llama `app.set_tenant_context` o `app.set_platform_context`.
5. La consulta pasa por RLS.
6. Al terminar, se limpia el contexto y se cierra la transacción.

---

## 14. Referencias

- Migraciones: `supabase/migrations/`
- Tipos generados: `backend/src/types/database.ts`
- SDD del Bloque 1: `docs/SDD-BLOQUE-1.md`
- Especificación de base de datos: `C:\Users\asus1\Desktop\ESPECIFICACIONES\spec\database\06_seed_reference.sql`
- Documento de decisiones: `docs/SDD-BLOQUE-1.md` (sección de supuestos)

---

**Nota final:** este documento describe el estado real del proyecto al 2026-10-24. No sustituye la aprobación del SDD ni reemplaza las pruebas de seguridad pendientes. Cualquier cambio de esquema, política o trigger debe actualizar este archivo y regenerar los tipos.
