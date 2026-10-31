-- ============================================================================
-- VAMOSTIO · Bloque 1 · 02 · Planes, precios, licencias y suscripciones
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- Planes por estándares mínimos (Resolución 0312 de 2019)
-- ---------------------------------------------------------------------------
CREATE TABLE billing.plans (
  code              app.plan_code PRIMARY KEY,
  name              text NOT NULL,
  description       text,
  standards_count   integer NOT NULL CHECK (standards_count IN (7, 21, 60)),
  is_active         boolean NOT NULL DEFAULT true,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE billing.plans IS
  'Planes comerciales. El número de estándares es el techo del plan, no el set legal real.';

-- ---------------------------------------------------------------------------
-- Elegibilidad legal: tabla exacta de la Resolución 0312
-- ---------------------------------------------------------------------------
CREATE TABLE billing.plan_eligibility (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_code         app.plan_code NOT NULL REFERENCES billing.plans(code) ON DELETE CASCADE,
  min_workers       integer NOT NULL CHECK (min_workers >= 1),
  max_workers       integer CHECK (max_workers IS NULL OR max_workers >= min_workers),
  risk_levels       app.risk_level[] NOT NULL,
  standards_count   integer NOT NULL CHECK (standards_count IN (7, 21, 60)),
  is_active         boolean NOT NULL DEFAULT true,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT plan_eligibility_risk_levels_nonempty
    CHECK (cardinality(risk_levels) > 0)
);

CREATE INDEX idx_plan_eligibility_plan ON billing.plan_eligibility (plan_code) WHERE is_active;

-- ---------------------------------------------------------------------------
-- Precios por tramos de licencias contratadas
-- ---------------------------------------------------------------------------
CREATE TABLE billing.plan_prices (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_code         app.plan_code NOT NULL REFERENCES billing.plans(code) ON DELETE CASCADE,
  min_users         integer NOT NULL CHECK (min_users >= 1),
  max_users         integer CHECK (max_users IS NULL OR max_users >= min_users),
  monthly_price_cop numeric(12,2) NOT NULL CHECK (monthly_price_cop >= 0),
  annual_price_cop  numeric(12,2) NOT NULL CHECK (annual_price_cop >= 0),
  is_active         boolean NOT NULL DEFAULT true,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX uq_plan_prices_range
  ON billing.plan_prices (plan_code, min_users, COALESCE(max_users, 2147483647));
CREATE INDEX idx_plan_prices_plan ON billing.plan_prices (plan_code) WHERE is_active;

-- ---------------------------------------------------------------------------
-- Suscripción por empresa
-- ---------------------------------------------------------------------------
CREATE TABLE billing.subscriptions (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL UNIQUE REFERENCES core.tenants(id) ON DELETE CASCADE,
  plan_code             app.plan_code NOT NULL REFERENCES billing.plans(code) ON DELETE RESTRICT,
  status                app.billing_status NOT NULL DEFAULT 'trialing',
  contracted_users      integer NOT NULL CHECK (contracted_users > 0),
  billing_cycle         app.billing_cycle NOT NULL DEFAULT 'monthly',
  starts_at             timestamptz NOT NULL DEFAULT now(),
  current_period_start  timestamptz NOT NULL DEFAULT now(),
  current_period_end    timestamptz,
  trial_ends_at         timestamptz,
  grace_ends_at         timestamptz,
  read_only_ends_at     timestamptz,
  blocked_at            timestamptz,
  blocked_by            uuid REFERENCES auth.users(id),
  canceled_at           timestamptz,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  created_by            uuid REFERENCES auth.users(id),
  updated_by            uuid REFERENCES auth.users(id)
);

COMMENT ON COLUMN billing.subscriptions.contracted_users IS
  'Licencias contratadas. El superadmin las define y puede aumentarlas o disminuirlas.';
COMMENT ON COLUMN billing.subscriptions.status IS
  'trialing → active → past_due → grace (acceso normal) → read_only (mes 2) → blocked (manual).';

CREATE INDEX idx_subscriptions_status ON billing.subscriptions (status);
CREATE INDEX idx_subscriptions_tenant ON billing.subscriptions (tenant_id);

-- ---------------------------------------------------------------------------
-- Historial de cambios de licencias y plan
-- ---------------------------------------------------------------------------
CREATE TABLE billing.license_events (
  id                  bigserial PRIMARY KEY,
  tenant_id           uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  subscription_id     uuid NOT NULL REFERENCES billing.subscriptions(id) ON DELETE CASCADE,
  event_type          app.license_event_type NOT NULL,
  previous_users      integer,
  new_users           integer,
  previous_plan_code  app.plan_code,
  new_plan_code       app.plan_code,
  reason              text,
  created_by          uuid REFERENCES auth.users(id),
  created_at          timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_license_events_tenant ON billing.license_events (tenant_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- Historial de estados de cobro
-- ---------------------------------------------------------------------------
CREATE TABLE billing.subscription_events (
  id                  bigserial PRIMARY KEY,
  tenant_id           uuid NOT NULL REFERENCES core.tenants(id) ON DELETE CASCADE,
  subscription_id     uuid NOT NULL REFERENCES billing.subscriptions(id) ON DELETE CASCADE,
  event_type          app.subscription_event_type NOT NULL,
  from_status         app.billing_status,
  to_status           app.billing_status,
  metadata            jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by          uuid REFERENCES auth.users(id),
  created_at          timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_subscription_events_tenant
  ON billing.subscription_events (tenant_id, created_at DESC);

COMMIT;
