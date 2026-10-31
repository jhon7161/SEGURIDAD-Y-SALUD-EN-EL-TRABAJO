-- ============================================================================
-- VAMOSTIO · Bloque 1 · 05 · Auditoría
-- ============================================================================
BEGIN;

CREATE TABLE audit.event_log (
  id                bigserial PRIMARY KEY,
  tenant_id         uuid,
  occurred_at       timestamptz NOT NULL DEFAULT now(),
  actor_id          uuid,
  actor_type        app.audit_actor_type NOT NULL DEFAULT 'system',
  actor_ip          inet,
  user_agent        text,
  entity_table      text NOT NULL,
  entity_id         text,
  operation         text NOT NULL
                    CHECK (operation IN ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'AUTH', 'SYSTEM')),
  before_state      jsonb,
  after_state       jsonb,
  changed_fields    text[],
  request_id        text,
  session_user_name text,
  app_name          text
);

COMMENT ON TABLE audit.event_log IS
  'Bitácora append-only. No se actualiza ni se elimina desde la aplicación.';

CREATE INDEX idx_event_log_tenant_time
  ON audit.event_log (tenant_id, occurred_at DESC);
CREATE INDEX idx_event_log_entity
  ON audit.event_log (tenant_id, entity_table, entity_id);
CREATE INDEX idx_event_log_actor
  ON audit.event_log (tenant_id, actor_id, occurred_at DESC);

CREATE TABLE audit.login_events (
  id              bigserial PRIMARY KEY,
  tenant_id       uuid REFERENCES core.tenants(id) ON DELETE SET NULL,
  user_id         uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  membership_id   uuid REFERENCES core.memberships(id) ON DELETE SET NULL,
  login_at        timestamptz NOT NULL DEFAULT now(),
  ip              inet,
  user_agent      text,
  success         boolean NOT NULL DEFAULT true
);

CREATE INDEX idx_login_events_tenant_time
  ON audit.login_events (tenant_id, login_at DESC);
CREATE INDEX idx_login_events_user_time
  ON audit.login_events (user_id, login_at DESC);

COMMIT;
