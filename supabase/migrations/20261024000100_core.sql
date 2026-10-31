-- ============================================================================
-- VAMOSTIO · Bloque 1 · 01 · Núcleo multi-tenant
-- Plataforma, tenants, sedes, RBAC, membresías, invitaciones y páginas.
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- Superadministradores de plataforma
-- No pertenecen a ninguna empresa y no reciben claims de tenant.
-- ---------------------------------------------------------------------------
CREATE TABLE core.platform_admins (
  user_id     uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email       citext NOT NULL UNIQUE,
  full_name   text NOT NULL,
  status      text NOT NULL DEFAULT 'active'
              CHECK (status IN ('active', 'suspended')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid REFERENCES auth.users(id),
  CONSTRAINT platform_admins_email_lower CHECK (email = lower(email::text))
);

COMMENT ON TABLE core.platform_admins IS
  'Superadministradores de la plataforma. No tienen tenant_id ni acceso a datos de negocio.';

-- ---------------------------------------------------------------------------
-- Empresas (tenants)
-- ---------------------------------------------------------------------------
CREATE TABLE core.tenants (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug            citext NOT NULL UNIQUE,
  legal_name      text NOT NULL,
  display_name    text NOT NULL,
  tax_id          text NOT NULL,
  tax_id_type     app.document_type NOT NULL DEFAULT 'NIT',
  email           citext,
  phone           text,
  address         text,
  city            text,
  department      text,
  country_code    char(2) NOT NULL DEFAULT 'CO',
  status          app.tenant_status NOT NULL DEFAULT 'onboarding',
  risk_level      app.risk_level NOT NULL DEFAULT 'I',
  worker_count    integer NOT NULL DEFAULT 0 CHECK (worker_count >= 0),
  timezone        text NOT NULL DEFAULT 'America/Bogota',
  currency        char(3) NOT NULL DEFAULT 'COP',
  logo_url        text,
  primary_color   text,
  settings        jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  created_by      uuid REFERENCES auth.users(id),
  updated_by      uuid REFERENCES auth.users(id),
  deleted_at      timestamptz,
  CONSTRAINT tenants_slug_format
    CHECK (slug::text ~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$')
);

COMMENT ON COLUMN core.tenants.worker_count IS
  'Trabajadores activos reales. Dispara el set legal: <=10 → 7, 11-50 → 21, >50 → 60; riesgo IV/V → 60.';
COMMENT ON COLUMN core.tenants.risk_level IS
  'Nivel de riesgo de la empresa (ARL). Gobierno el set legal y la elegibilidad del plan.';

CREATE INDEX idx_tenants_status ON core.tenants (status) WHERE deleted_at IS NULL;
CREATE INDEX idx_tenants_slug_trgm ON core.tenants USING gin (slug gin_trgm_ops);

-- ---------------------------------------------------------------------------
-- Sedes
-- ---------------------------------------------------------------------------
CREATE TABLE core.sites (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  code            text NOT NULL,
  name            text NOT NULL,
  address         text,
  city            text,
  department      text,
  risk_level      app.risk_level,
  is_main         boolean NOT NULL DEFAULT false,
  status          app.site_status NOT NULL DEFAULT 'active',
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  created_by      uuid REFERENCES auth.users(id),
  updated_by      uuid REFERENCES auth.users(id),
  deleted_at      timestamptz
);

CREATE UNIQUE INDEX uq_sites_tenant_code
  ON core.sites (tenant_id, code) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX uq_sites_main
  ON core.sites (tenant_id) WHERE is_main AND deleted_at IS NULL;
CREATE INDEX idx_sites_tenant ON core.sites (tenant_id) WHERE deleted_at IS NULL;

COMMENT ON COLUMN core.sites.risk_level IS
  'Riesgo específico de la sede. Si es NULL, hereda core.tenants.risk_level.';

-- ---------------------------------------------------------------------------
-- Áreas y cargos
-- ---------------------------------------------------------------------------
CREATE TABLE core.areas (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  site_id         uuid REFERENCES core.sites(id) ON DELETE CASCADE,
  code            text,
  name            text NOT NULL,
  description     text,
  status          app.site_status NOT NULL DEFAULT 'active',
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  created_by      uuid REFERENCES auth.users(id),
  updated_by      uuid REFERENCES auth.users(id),
  deleted_at      timestamptz
);

CREATE UNIQUE INDEX uq_areas_tenant_site_name
  ON core.areas (
    tenant_id,
    COALESCE(site_id, '00000000-0000-0000-0000-000000000000'::uuid),
    lower(name)
  )
  WHERE deleted_at IS NULL;
CREATE INDEX idx_areas_tenant ON core.areas (tenant_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_areas_site ON core.areas (site_id) WHERE deleted_at IS NULL;

COMMENT ON COLUMN core.areas.site_id IS
  'NULL = área transversal de toda la empresa; con valor = área de una sede.';

CREATE TABLE core.positions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  name            text NOT NULL,
  description     text,
  risk_level      app.risk_level,
  status          app.site_status NOT NULL DEFAULT 'active',
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  created_by      uuid REFERENCES auth.users(id),
  updated_by      uuid REFERENCES auth.users(id),
  deleted_at      timestamptz
);

CREATE UNIQUE INDEX uq_positions_tenant_name
  ON core.positions (tenant_id, lower(name)) WHERE deleted_at IS NULL;
CREATE INDEX idx_positions_tenant ON core.positions (tenant_id) WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------------------
-- RBAC: roles, permisos y asignaciones
-- ---------------------------------------------------------------------------
CREATE TABLE core.roles (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid REFERENCES core.tenants(id) ON DELETE CASCADE,
  code            text NOT NULL,
  name            text NOT NULL,
  description     text,
  scope           app.role_scope NOT NULL,
  is_system       boolean NOT NULL DEFAULT false,
  is_read_only    boolean NOT NULL DEFAULT false,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  created_by      uuid REFERENCES auth.users(id),
  updated_by      uuid REFERENCES auth.users(id),
  deleted_at      timestamptz,
  CONSTRAINT roles_system_or_tenant
    CHECK ((is_system AND tenant_id IS NULL) OR (NOT is_system AND tenant_id IS NOT NULL))
);

CREATE UNIQUE INDEX uq_roles_tenant_code
  ON core.roles (
    COALESCE(tenant_id, '00000000-0000-0000-0000-000000000000'::uuid),
    code
  )
  WHERE deleted_at IS NULL;
CREATE INDEX idx_roles_tenant ON core.roles (tenant_id) WHERE deleted_at IS NULL;

COMMENT ON TABLE core.roles IS
  'Roles del sistema (tenant_id NULL) y roles personalizados por empresa.';
COMMENT ON COLUMN core.roles.is_read_only IS
  'TRUE para roles nacionales/auditor: solo lectura en toda la empresa y todas las sedes.';

CREATE TABLE core.permissions (
  code            text PRIMARY KEY,
  module          text NOT NULL,
  action          text NOT NULL,
  description     text NOT NULL,
  scope           app.role_scope NOT NULL DEFAULT 'tenant',
  is_system       boolean NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_permissions_module ON core.permissions (module);

CREATE TABLE core.role_permissions (
  role_id         uuid NOT NULL REFERENCES core.roles(id) ON DELETE CASCADE,
  permission_code text NOT NULL REFERENCES core.permissions(code) ON DELETE CASCADE,
  created_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (role_id, permission_code)
);

-- ---------------------------------------------------------------------------
-- Membresías: usuario de auth ↔ empresa
-- ---------------------------------------------------------------------------
CREATE TABLE core.memberships (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  user_id         uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email           citext NOT NULL,
  full_name       text NOT NULL,
  document_type   app.document_type,
  document_number text,
  phone           text,
  status          app.membership_status NOT NULL DEFAULT 'active',
  is_owner        boolean NOT NULL DEFAULT false,
  last_login_at   timestamptz,
  invited_at      timestamptz,
  activated_at    timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  created_by      uuid REFERENCES auth.users(id),
  updated_by      uuid REFERENCES auth.users(id),
  deleted_at      timestamptz
);

CREATE UNIQUE INDEX uq_memberships_tenant_user
  ON core.memberships (tenant_id, user_id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX uq_memberships_tenant_email
  ON core.memberships (tenant_id, email) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX uq_memberships_owner
  ON core.memberships (tenant_id) WHERE is_owner AND deleted_at IS NULL;
CREATE INDEX idx_memberships_user ON core.memberships (user_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_memberships_tenant ON core.memberships (tenant_id, status) WHERE deleted_at IS NULL;

CREATE TABLE core.membership_roles (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  membership_id   uuid NOT NULL REFERENCES core.memberships(id) ON DELETE CASCADE,
  role_id         uuid NOT NULL REFERENCES core.roles(id) ON DELETE RESTRICT,
  site_id         uuid REFERENCES core.sites(id) ON DELETE CASCADE,
  created_at      timestamptz NOT NULL DEFAULT now(),
  created_by      uuid REFERENCES auth.users(id)
);

CREATE UNIQUE INDEX uq_membership_roles_nullsafe
  ON core.membership_roles (
    membership_id,
    role_id,
    COALESCE(site_id, '00000000-0000-0000-0000-000000000000'::uuid)
  );
CREATE INDEX idx_membership_roles_membership ON core.membership_roles (membership_id);
CREATE INDEX idx_membership_roles_site ON core.membership_roles (site_id) WHERE site_id IS NOT NULL;

COMMENT ON COLUMN core.membership_roles.site_id IS
  'NULL = alcance de toda la empresa; con valor = rol limitado a esa sede.';

-- ---------------------------------------------------------------------------
-- Invitaciones
-- ---------------------------------------------------------------------------
CREATE TABLE core.invitations (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  email           citext NOT NULL,
  full_name       text NOT NULL,
  role_id         uuid NOT NULL REFERENCES core.roles(id) ON DELETE RESTRICT,
  site_id         uuid REFERENCES core.sites(id) ON DELETE CASCADE,
  token_hash      text NOT NULL UNIQUE,
  status          app.invitation_status NOT NULL DEFAULT 'pending',
  expires_at      timestamptz NOT NULL,
  invited_by      uuid REFERENCES auth.users(id),
  accepted_at     timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX uq_invitations_pending
  ON core.invitations (tenant_id, email) WHERE status = 'pending';
CREATE INDEX idx_invitations_tenant ON core.invitations (tenant_id, status);

-- ---------------------------------------------------------------------------
-- Configuración de empresa y páginas públicas
-- ---------------------------------------------------------------------------
CREATE TABLE core.tenant_settings (
  tenant_id       uuid PRIMARY KEY REFERENCES core.tenants(id) ON DELETE CASCADE,
  branding        jsonb NOT NULL DEFAULT '{}'::jsonb,
  contact         jsonb NOT NULL DEFAULT '{}'::jsonb,
  social          jsonb NOT NULL DEFAULT '{}'::jsonb,
  security        jsonb NOT NULL DEFAULT '{}'::jsonb,
  notifications   jsonb NOT NULL DEFAULT '{}'::jsonb,
  login_message   text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE core.public_pages (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL UNIQUE REFERENCES core.tenants(id) ON DELETE CASCADE,
  slug            citext NOT NULL UNIQUE,
  title           text NOT NULL,
  description     text,
  content         jsonb NOT NULL DEFAULT '{}'::jsonb,
  seo             jsonb NOT NULL DEFAULT '{}'::jsonb,
  status          app.public_page_status NOT NULL DEFAULT 'draft',
  published_at    timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  created_by      uuid REFERENCES auth.users(id),
  updated_by      uuid REFERENCES auth.users(id)
);

CREATE INDEX idx_public_pages_status ON core.public_pages (status);

CREATE TABLE core.platform_pages (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug            citext NOT NULL UNIQUE,
  title           text NOT NULL,
  description     text,
  content         jsonb NOT NULL DEFAULT '{}'::jsonb,
  seo             jsonb NOT NULL DEFAULT '{}'::jsonb,
  status          app.public_page_status NOT NULL DEFAULT 'draft',
  published_at    timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  created_by      uuid REFERENCES auth.users(id),
  updated_by      uuid REFERENCES auth.users(id)
);

-- Dominios propios (add-on posterior; se modela desde ahora)
CREATE TABLE core.tenant_domains (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  domain          citext NOT NULL UNIQUE,
  is_primary      boolean NOT NULL DEFAULT false,
  verified_at     timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX uq_tenant_domains_primary
  ON core.tenant_domains (tenant_id) WHERE is_primary;

COMMIT;
