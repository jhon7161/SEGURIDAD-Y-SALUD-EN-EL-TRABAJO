-- ============================================================================
-- VAMOSTIO · Bloque 1 · 00 · Infraestructura base
-- Extensiones, esquemas, enums y funciones de contexto.
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- Extensiones
-- ---------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS btree_gist;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'btree_gist no disponible: %', SQLERRM;
END $$;

DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS unaccent;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'unaccent no disponible: %', SQLERRM;
END $$;

DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_cron;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'pg_cron no disponible: %', SQLERRM;
END $$;

-- ---------------------------------------------------------------------------
-- Esquemas
-- ---------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS app;
CREATE SCHEMA IF NOT EXISTS core;
CREATE SCHEMA IF NOT EXISTS billing;
CREATE SCHEMA IF NOT EXISTS hr;
CREATE SCHEMA IF NOT EXISTS sst;
CREATE SCHEMA IF NOT EXISTS audit;
CREATE SCHEMA IF NOT EXISTS ops;

COMMENT ON SCHEMA app     IS 'Funciones de contexto, helpers y reglas transversales.';
COMMENT ON SCHEMA core    IS 'Tenants, sedes, identidad, RBAC, páginas públicas y configuración.';
COMMENT ON SCHEMA billing IS 'Planes, precios, suscripciones y licencias.';
COMMENT ON SCHEMA hr      IS 'Colaboradores, contratos y documentos laborales.';
COMMENT ON SCHEMA sst     IS 'Catálogo de estándares mínimos y perfil SST por empresa.';
COMMENT ON SCHEMA audit   IS 'Bitácora append-only y eventos de inicio de sesión.';
COMMENT ON SCHEMA ops     IS 'Outbox e integraciones (reservado para bloques posteriores).';

-- ---------------------------------------------------------------------------
-- Enums de plataforma
-- ---------------------------------------------------------------------------
CREATE TYPE app.tenant_status AS ENUM (
  'onboarding', 'active', 'suspended', 'blocked', 'archived'
);

CREATE TYPE app.billing_status AS ENUM (
  'trialing', 'active', 'past_due', 'grace', 'read_only', 'blocked', 'canceled'
);

CREATE TYPE app.membership_status AS ENUM (
  'invited', 'active', 'suspended', 'revoked'
);

CREATE TYPE app.role_scope AS ENUM ('tenant', 'site');

CREATE TYPE app.risk_level AS ENUM ('I', 'II', 'III', 'IV', 'V');

CREATE TYPE app.contract_status AS ENUM (
  'draft', 'active', 'suspended', 'terminated', 'expired'
);

CREATE TYPE app.employment_status AS ENUM (
  'active', 'on_leave', 'suspended', 'terminated', 'inactive'
);

CREATE TYPE app.plan_code AS ENUM ('basic', 'intermediate', 'premium');

CREATE TYPE app.billing_cycle AS ENUM ('monthly', 'annual');

CREATE TYPE app.license_event_type AS ENUM (
  'initial', 'increase', 'decrease', 'plan_change', 'renewal', 'cancel'
);

CREATE TYPE app.subscription_event_type AS ENUM (
  'status_change', 'payment_failed', 'payment_received', 'manual_block',
  'manual_unblock', 'grace_started', 'read_only_started', 'canceled', 'renewed'
);

CREATE TYPE app.public_page_status AS ENUM ('draft', 'published', 'unpublished');

CREATE TYPE app.site_status AS ENUM ('active', 'inactive');

CREATE TYPE app.document_type AS ENUM ('CC', 'CE', 'NIT', 'PASSPORT', 'OTHER');

CREATE TYPE app.contract_type AS ENUM (
  'indefinido', 'fijo', 'obra_labor', 'aprendizaje', 'prestacion_servicios', 'practicante'
);

CREATE TYPE app.invitation_status AS ENUM (
  'pending', 'accepted', 'expired', 'revoked'
);

CREATE TYPE app.audit_actor_type AS ENUM ('platform_admin', 'member', 'system');

CREATE TYPE app.standard_set AS ENUM ('small_7', 'medium_21', 'large_60');

CREATE TYPE sst.std_domain AS ENUM (
  'planificacion',
  'organizacion',
  'seleccion_ingreso',
  'capacitacion',
  'comites',
  'investigacion_ausentismo',
  'politicas',
  'planos',
  'locacion',
  'practicas_sst',
  'gestion_contratistas',
  'psicosocial'
);

CREATE TYPE sst.finding_severity AS ENUM ('critico', 'mayor', 'menor', 'observacion');

-- ---------------------------------------------------------------------------
-- Contexto transaccional (SET LOCAL por request)
-- El backend Fastify abre una transacción, llama app.set_tenant_context(...)
-- y todas las políticas RLS leen estos valores. Nunca se confía en el cliente.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.current_tenant_id() RETURNS uuid
LANGUAGE sql VOLATILE AS $$
  SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid;
$$;

CREATE OR REPLACE FUNCTION app.current_user_id() RETURNS uuid
LANGUAGE sql VOLATILE AS $$
  SELECT NULLIF(current_setting('app.current_user_id', true), '')::uuid;
$$;

CREATE OR REPLACE FUNCTION app.current_membership_id() RETURNS uuid
LANGUAGE sql VOLATILE AS $$
  SELECT NULLIF(current_setting('app.current_membership_id', true), '')::uuid;
$$;

CREATE OR REPLACE FUNCTION app.current_site_ids() RETURNS uuid[]
LANGUAGE sql VOLATILE AS $$
  SELECT CASE
    WHEN NULLIF(current_setting('app.current_site_ids', true), '') IS NULL
      THEN ARRAY[]::uuid[]
    ELSE string_to_array(current_setting('app.current_site_ids', true), ',')::uuid[]
  END;
$$;

CREATE OR REPLACE FUNCTION app.current_permissions() RETURNS text[]
LANGUAGE sql VOLATILE AS $$
  SELECT CASE
    WHEN NULLIF(current_setting('app.current_permissions', true), '') IS NULL
      THEN ARRAY[]::text[]
    ELSE string_to_array(current_setting('app.current_permissions', true), ',')
  END;
$$;

CREATE OR REPLACE FUNCTION app.current_request_id() RETURNS text
LANGUAGE sql VOLATILE AS $$
  SELECT NULLIF(current_setting('app.request_id', true), '');
$$;

CREATE OR REPLACE FUNCTION app.touch_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION app.assert_context() RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  IF app.current_user_id() IS NULL THEN
    RAISE EXCEPTION 'Contexto de usuario no establecido' USING ERRCODE = '42501';
  END IF;
END;
$$;

COMMIT;
