# Bootstrap — VAMOSTIO Bloque 1

> Este documento no contiene secretos. La contraseña de `app_backend` se generó y quedó en `backend/.env.local`, que está excluido por `.gitignore`.
> No pegues `service_role`, `sb_secret_...`, contraseñas de base de datos ni PAT en el chat.

## 1. Estado del bootstrap

| Elemento | Estado |
|---|---|
| `app_backend` creado sin `SUPERUSER`/`BYPASSRLS` | Hecho |
| Contraseña de `app_backend` | Generada y guardada en `backend/.env.local` |
| `SUPABASE_URL` | Configurada en `backend/.env.local` |
| `DATABASE_URL_APP_BACKEND` | Configurada en `backend/.env.local`; pooler de sesión verificado |
| Fastify base (health/JWT/plataforma/público) | Hecho: compila, lint y 31 pruebas |
| `SUPABASE_ANON_KEY` | Configurada en `backend/.env.local` |
| `SUPABASE_JWT_SECRET` | Opcional; si falta, la API valida la sesión contra Supabase Auth |
| Primer superadministrador | Hecho: `jho_nn@hotmail.com`, correo confirmado, fila activa y `platform_admin: true` verificado |
| Contraseña del superadministrador | Temporal generada y guardada en `backend/.local/superadmin-password.txt` (no versionado); el propietario debe cambiarla al entrar |
| Auth Hook habilitado | Hecho; `public.custom_access_token_hook` configurado |
| Prueba funcional de Storage | Pendiente |

La contraseña de `app_backend` se puede rotar en cualquier momento con:

```sql
ALTER ROLE app_backend PASSWORD '<nueva_contraseña>';
```

Después de rotarla, actualizar `DATABASE_URL_APP_BACKEND` en `backend/.env.local`.

## 2. Variables de entorno

Copiar `backend/.env.example` a `backend/.env.local` si se empieza desde cero y completar:

```text
SUPABASE_ANON_KEY=...        # clave pública; requerida si no hay JWT secret
SUPABASE_JWT_SECRET=...      # opcional; solo servidor; nunca en el frontend
```

- `SUPABASE_ANON_KEY` ya está configurada en `backend/.env.local`.
- Si `SUPABASE_JWT_SECRET` está presente, Fastify valida el JWT localmente con HS256.
- Si falta, Fastify valida la sesión contra `GET /auth/v1/user` usando `SUPABASE_ANON_KEY`. Ese modo funciona para el arranque, pero añade una llamada de red por request; en producción conviene configurar el secreto o claves asimétricas con JWKS.
- `SUPABASE_SERVICE_ROLE_KEY` se usa solo para tareas administrativas de Auth (crear/eliminar usuarios de bootstrap). **No** se usa para datos de negocio y nunca debe llegar al frontend.
- `DATABASE_URL_APP_BACKEND` usa el pooler de sesión (`aws-0-us-east-1.pooler.supabase.com:5432`) con usuario `app_backend.<project-ref>`, porque el host directo `db.<ref>.supabase.co` puede resolver solo por IPv6.

## 3. Primer superadministrador

**Estado: creado y verificado.** El superadministrador real es `jho_nn@hotmail.com`, con correo confirmado y una fila activa en `core.platform_admins`.

### 3.1 Crear el usuario Auth

El usuario se creó con la Admin API de Supabase y `email_confirm: true`, sin enviar correo. Su UUID es `f0fe6c4d-c1eb-40cc-b225-d8689139e725`.

**No se envió ninguna invitación ni correo de recuperación.** Por eso el buzón de `jho_nn@hotmail.com` está vacío: la cuenta se creó directamente y ya está confirmada. El correo solo será necesario cuando se configure SMTP y el flujo de recuperación de contraseña.

Mientras tanto, para el acceso local se generó una contraseña temporal con la Admin API y se guardó en:

```text
backend/.local/superadmin-password.txt
```

Ese archivo está excluido por `.gitignore`, no se comparte y debe eliminarse después de que el propietario defina su contraseña definitiva en `/cambiar-contrasena`. La contraseña nunca se pega en el chat.

Para un futuro superadministrador, el flujo correcto es:

1. Supabase Dashboard → **Authentication** → **Users** → seleccionar el usuario → **Reset password** (requiere SMTP configurado), o
2. enviar el correo de recuperación desde el frontend cuando exista esa pantalla.

No se debe inventar una contraseña en SQL.

### 3.2 Insertar la fila de plataforma

La fila ya está insertada. Para un futuro superadministrador adicional, ejecutar como administrador/migración, reemplazando los placeholders:

```sql
INSERT INTO core.platform_admins (
  user_id,
  email,
  full_name,
  status,
  created_by
)
VALUES (
  '<auth_user_uuid>',
  '<email>',
  '<nombre_completo>',
  'active',
  NULL
);
```

Verificar:

```sql
SELECT user_id, email, full_name, status
FROM core.platform_admins;
```

Debe haber exactamente una fila activa por superadministrador.

### 3.3 Verificar el claim de plataforma

Con el Auth Hook habilitado, el login real del superadministrador emitió:

```json
{
  "platform_admin": true
}
```

El JWT no incluyó `tenant_id`, `membership_id`, `roles`, `permissions` ni `site_ids`; por tanto, la plataforma no recibe contexto de negocio. También se verificó la función directamente:

```sql
SELECT public.custom_access_token_hook(
  jsonb_build_object(
    'user_id', '<auth_user_uuid>',
    'claims', jsonb_build_object(
      'sub', '<auth_user_uuid>',
      'role', 'authenticated',
      'aud', 'authenticated'
    )
  )
);
```

El resultado incluye `"platform_admin": true` dentro de `claims`:

```json
{
  "claims": {
    "platform_admin": true
  }
}
```

La función pública devuelve `{"claims": {...}}`, que es el contrato exigido por Supabase Auth. La función interna `app.custom_access_token_hook` construye el objeto de claims.

## 4. Habilitar el Auth Hook

**Estado: habilitado en el proyecto remoto.** Se configuró con un `config.toml` mínimo y `supabase config push`, sin tocar el resto de la configuración de Auth:

```toml
[auth.hook.custom_access_token]
enabled = true
uri = "pg-functions://postgres/public/custom_access_token_hook"
```

También se puede hacer desde Supabase Dashboard → **Authentication** → **Hooks** → **Custom Access Token** → `public.custom_access_token_hook`.

El wrapper `public.custom_access_token_hook(jsonb)` solo tiene `EXECUTE` para `supabase_auth_admin` y devuelve:

```json
{
  "claims": {
    "...": "claims originales más tenant, roles, permisos, sedes, facturación y platform_admin"
  }
}
```

Si Auth responde `output claims field is missing`, el hook está devolviendo los claims sin el sobre `{"claims": ...}`. La migración `20261024002300_fix_auth_hook_output.sql` corrige ese contrato.

Después de habilitarlo, probar un login real y verificar que el JWT de empresa incluya:
- `tenant_id`
- `membership_id`
- `roles`
- `permissions`
- `site_ids`
- `tenant_wide`
- `employee_id`
- `billing_status`
- `read_only`

Y que el JWT de plataforma incluya `platform_admin: true`, sin `tenant_id`.


## 5. Probar la conexión de Fastify

La API se conecta como `app_backend` usando `DATABASE_URL_APP_BACKEND` de `backend/.env.local`, no como `postgres` ni `service_role`.

Verificación esperada:

```sql
SELECT current_user;
-- app_backend

SHOW is_superuser;
-- off

SHOW row_security;
-- on
```

La conexión fue verificada con `pg` a través del pooler de sesión: `current_user=app_backend`, `is_superuser=off`, `row_security=on`. El host directo resolvió solo por IPv6 en la red de desarrollo; por eso se usa `aws-0-us-east-1.pooler.supabase.com:5432`.

También se verificó el login real del superadministrador definitivo:

1. El usuario Auth `jho_nn@hotmail.com` quedó creado y con correo confirmado; su fila en `core.platform_admins` está activa.
2. Se generó un enlace de acceso con la Admin API y se canjeó por una sesión; el Auth Hook emitió `platform_admin: true` y el JWT no incluyó claims de tenant.
3. Fastify validó el token sin `SUPABASE_JWT_SECRET`, usando la API de Auth y `SUPABASE_ANON_KEY`.
4. `GET /v1/auth/me`, `GET /v1/auth/context`, `GET /v1/platform/tenants` y `GET /v1/platform/plans` respondieron `200`.
5. El usuario es permanente y ya tiene una contraseña temporal local; solo falta que el propietario defina su contraseña definitiva desde `/cambiar-contrasena`.


## 6. Prueba funcional de Storage

Pendiente. Requiere:

1. Un usuario de empresa con JWT que incluya `tenant_id`, `site_ids`, `permissions` y `employee_id`.
2. Objetos de prueba en `employee-documents` y `contracts` con la ruta:
   ```text
   {tenant_id}/{site_id}/{employee_id}/{archivo}
   ```
3. Verificar:
   - El usuario A no ve objetos de B.
   - El admin de sede A1 no ve A2.
   - El colaborador solo ve su propio objeto.
   - El usuario con `read_only` no puede subir/actualizar.
4. Borrar los objetos de prueba al terminar.

## 7. Orden recomendado

1. [Hecho] Crear el usuario Auth y confirmar el correo.
2. [Hecho] Insertar la fila en `core.platform_admins`.
3. [Hecho] Iniciar sesión y verificar `platform_admin: true`.
4. [Hecho] Generar la contraseña temporal local y verificar el login con contraseña.
5. [Hecho] Iniciar el frontend con login, cambio de contraseña y panel de plataforma.
6. [Pendiente] Probar Storage con un usuario de empresa.
7. Continuar con los endpoints de empresa/colaboradores y las pantallas de empresa.

`SUPABASE_ANON_KEY` ya está configurada y el Auth Hook ya está habilitado. `SUPABASE_JWT_SECRET` es opcional; si se configura, la validación local sustituye a la llamada a Supabase Auth.

## 8. Acceso local

Con backend y frontend encendidos:

```powershell
# Terminal 1
cd backend
npm run dev
# http://localhost:3000

# Terminal 2
cd frontend
npm run dev
# http://localhost:5173/login
```

1. Abrir `http://localhost:5173/login`.
2. Entrar con `jho_nn@hotmail.com` y la contraseña temporal de `backend/.local/superadmin-password.txt` (la línea inmediatamente debajo de `Contraseña temporal:`).
3. Ir a **Cambiar contraseña** y definir la contraseña definitiva.
4. Eliminar `backend/.local/superadmin-password.txt`.

Si el frontend muestra `Faltan VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY`, revisar que `frontend/.env.local` exista y no tenga BOM. El archivo se genera a partir de `backend/.env.local`; nunca debe incluir `SUPABASE_SERVICE_ROLE_KEY` ni `SUPABASE_JWT_SECRET`.

## 9. Seguridad

- No hacer commit de `backend/.env.local`.
- No exponer `SUPABASE_SERVICE_ROLE_KEY` ni `SUPABASE_JWT_SECRET` en el frontend.
- No usar `service_role` para endpoints de negocio.
- Rotar la contraseña de `app_backend` si se filtra.
- Mantener la Data API deshabilitada.
- Revisar que las vistas públicas sigan siendo `SELECT` only después de cada migración.
