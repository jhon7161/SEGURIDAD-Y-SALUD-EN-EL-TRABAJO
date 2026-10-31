-- ============================================================================
-- VAMOSTIO · Bloque 1 · 12 · Triggers de integridad, auditoría y automatización
-- Se ejecuta después de los seeds para que las validaciones no bloqueen el
-- catálogo inicial.
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- updated_at
-- ---------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_platform_admins_touch ON core.platform_admins;
CREATE TRIGGER trg_platform_admins_touch
  BEFORE UPDATE ON core.platform_admins
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_tenants_touch ON core.tenants;
CREATE TRIGGER trg_tenants_touch
  BEFORE UPDATE ON core.tenants
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_sites_touch ON core.sites;
CREATE TRIGGER trg_sites_touch
  BEFORE UPDATE ON core.sites
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_areas_touch ON core.areas;
CREATE TRIGGER trg_areas_touch
  BEFORE UPDATE ON core.areas
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_positions_touch ON core.positions;
CREATE TRIGGER trg_positions_touch
  BEFORE UPDATE ON core.positions
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_roles_touch ON core.roles;
CREATE TRIGGER trg_roles_touch
  BEFORE UPDATE ON core.roles
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_memberships_touch ON core.memberships;
CREATE TRIGGER trg_memberships_touch
  BEFORE UPDATE ON core.memberships
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_invitations_touch ON core.invitations;
CREATE TRIGGER trg_invitations_touch
  BEFORE UPDATE ON core.invitations
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_tenant_settings_touch ON core.tenant_settings;
CREATE TRIGGER trg_tenant_settings_touch
  BEFORE UPDATE ON core.tenant_settings
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_public_pages_touch ON core.public_pages;
CREATE TRIGGER trg_public_pages_touch
  BEFORE UPDATE ON core.public_pages
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_platform_pages_touch ON core.platform_pages;
CREATE TRIGGER trg_platform_pages_touch
  BEFORE UPDATE ON core.platform_pages
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_tenant_domains_touch ON core.tenant_domains;
CREATE TRIGGER trg_tenant_domains_touch
  BEFORE UPDATE ON core.tenant_domains
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_plans_touch ON billing.plans;
CREATE TRIGGER trg_plans_touch
  BEFORE UPDATE ON billing.plans
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_plan_prices_touch ON billing.plan_prices;
CREATE TRIGGER trg_plan_prices_touch
  BEFORE UPDATE ON billing.plan_prices
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_subscriptions_touch ON billing.subscriptions;
CREATE TRIGGER trg_subscriptions_touch
  BEFORE UPDATE ON billing.subscriptions
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_employees_touch ON hr.employees;
CREATE TRIGGER trg_employees_touch
  BEFORE UPDATE ON hr.employees
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_contracts_touch ON hr.contracts;
CREATE TRIGGER trg_contracts_touch
  BEFORE UPDATE ON hr.contracts
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_standards_touch ON sst.standards_catalog;
CREATE TRIGGER trg_standards_touch
  BEFORE UPDATE ON sst.standards_catalog
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

DROP TRIGGER IF EXISTS trg_tenant_profiles_touch ON sst.tenant_profiles;
CREATE TRIGGER trg_tenant_profiles_touch
  BEFORE UPDATE ON sst.tenant_profiles
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Protecciones de columnas y validaciones de negocio
-- ---------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_tenants_protect ON core.tenants;
CREATE TRIGGER trg_tenants_protect
  BEFORE UPDATE ON core.tenants
  FOR EACH ROW EXECUTE FUNCTION app.protect_tenant_columns();

DROP TRIGGER IF EXISTS trg_memberships_protect ON core.memberships;
CREATE TRIGGER trg_memberships_protect
  BEFORE INSERT OR UPDATE ON core.memberships
  FOR EACH ROW EXECUTE FUNCTION app.protect_membership_columns();

DROP TRIGGER IF EXISTS trg_role_permissions_validate ON core.role_permissions;
CREATE TRIGGER trg_role_permissions_validate
  BEFORE INSERT OR UPDATE ON core.role_permissions
  FOR EACH ROW EXECUTE FUNCTION app.validate_role_permissions();

DROP TRIGGER IF EXISTS trg_membership_roles_validate ON core.membership_roles;
CREATE TRIGGER trg_membership_roles_validate
  BEFORE INSERT OR UPDATE ON core.membership_roles
  FOR EACH ROW EXECUTE FUNCTION app.validate_membership_role();

DROP TRIGGER IF EXISTS trg_invitations_validate ON core.invitations;
CREATE TRIGGER trg_invitations_validate
  BEFORE INSERT OR UPDATE ON core.invitations
  FOR EACH ROW EXECUTE FUNCTION app.validate_invitation();

DROP TRIGGER IF EXISTS trg_employees_validate ON hr.employees;
CREATE TRIGGER trg_employees_validate
  BEFORE INSERT OR UPDATE ON hr.employees
  FOR EACH ROW EXECUTE FUNCTION app.validate_employee_site();

DROP TRIGGER IF EXISTS trg_employees_primary_site ON hr.employees;
CREATE TRIGGER trg_employees_primary_site
  AFTER INSERT OR UPDATE OF site_id ON hr.employees
  FOR EACH ROW EXECUTE FUNCTION app.sync_employee_primary_site();

DROP TRIGGER IF EXISTS trg_contracts_validate ON hr.contracts;
CREATE TRIGGER trg_contracts_validate
  BEFORE INSERT OR UPDATE ON hr.contracts
  FOR EACH ROW EXECUTE FUNCTION app.validate_contract_employee();

DROP TRIGGER IF EXISTS trg_contracts_license ON hr.contracts;
CREATE TRIGGER trg_contracts_license
  BEFORE INSERT OR UPDATE ON hr.contracts
  FOR EACH ROW EXECUTE FUNCTION app.enforce_license_limit();

DROP TRIGGER IF EXISTS trg_contracts_after_change ON hr.contracts;
CREATE TRIGGER trg_contracts_after_change
  AFTER INSERT OR UPDATE OR DELETE ON hr.contracts
  FOR EACH ROW EXECUTE FUNCTION app.on_contract_change();

DROP TRIGGER IF EXISTS trg_subscriptions_validate ON billing.subscriptions;
CREATE TRIGGER trg_subscriptions_validate
  BEFORE INSERT OR UPDATE ON billing.subscriptions
  FOR EACH ROW EXECUTE FUNCTION app.validate_subscription_plan();

DROP TRIGGER IF EXISTS trg_subscriptions_log ON billing.subscriptions;
CREATE TRIGGER trg_subscriptions_log
  AFTER UPDATE ON billing.subscriptions
  FOR EACH ROW EXECUTE FUNCTION app.log_subscription_changes();

-- ---------------------------------------------------------------------------
-- Defaults y cálculos al crear/cambiar una empresa
-- ---------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_tenants_created ON core.tenants;
CREATE TRIGGER trg_tenants_created
  AFTER INSERT ON core.tenants
  FOR EACH ROW EXECUTE FUNCTION app.on_tenant_created();

DROP TRIGGER IF EXISTS trg_tenants_profile ON core.tenants;
CREATE TRIGGER trg_tenants_profile
  AFTER INSERT OR UPDATE OF risk_level, worker_count ON core.tenants
  FOR EACH ROW EXECUTE FUNCTION app.on_tenant_profile_change();

-- ---------------------------------------------------------------------------
-- Techo del plan sobre el perfil SST
-- ---------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_tenant_profiles_ceiling ON sst.tenant_profiles;
CREATE TRIGGER trg_tenant_profiles_ceiling
  BEFORE INSERT OR UPDATE ON sst.tenant_profiles
  FOR EACH ROW EXECUTE FUNCTION app.enforce_plan_ceiling();

-- ---------------------------------------------------------------------------
-- Auditoría
-- ---------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_platform_admins_audit ON core.platform_admins;
CREATE TRIGGER trg_platform_admins_audit
  AFTER INSERT OR UPDATE OR DELETE ON core.platform_admins
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_permissions_audit ON core.permissions;
CREATE TRIGGER trg_permissions_audit
  AFTER INSERT OR UPDATE OR DELETE ON core.permissions
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_tenants_audit ON core.tenants;
CREATE TRIGGER trg_tenants_audit
  AFTER INSERT OR UPDATE OR DELETE ON core.tenants
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_sites_audit ON core.sites;
CREATE TRIGGER trg_sites_audit
  AFTER INSERT OR UPDATE OR DELETE ON core.sites
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_areas_audit ON core.areas;
CREATE TRIGGER trg_areas_audit
  AFTER INSERT OR UPDATE OR DELETE ON core.areas
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_positions_audit ON core.positions;
CREATE TRIGGER trg_positions_audit
  AFTER INSERT OR UPDATE OR DELETE ON core.positions
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_roles_audit ON core.roles;
CREATE TRIGGER trg_roles_audit
  AFTER INSERT OR UPDATE OR DELETE ON core.roles
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_role_permissions_audit ON core.role_permissions;
CREATE TRIGGER trg_role_permissions_audit
  AFTER INSERT OR UPDATE OR DELETE ON core.role_permissions
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_memberships_audit ON core.memberships;
CREATE TRIGGER trg_memberships_audit
  AFTER INSERT OR UPDATE OR DELETE ON core.memberships
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_membership_roles_audit ON core.membership_roles;
CREATE TRIGGER trg_membership_roles_audit
  AFTER INSERT OR UPDATE OR DELETE ON core.membership_roles
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_invitations_audit ON core.invitations;
CREATE TRIGGER trg_invitations_audit
  AFTER INSERT OR UPDATE OR DELETE ON core.invitations
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_tenant_settings_audit ON core.tenant_settings;
CREATE TRIGGER trg_tenant_settings_audit
  AFTER INSERT OR UPDATE OR DELETE ON core.tenant_settings
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_public_pages_audit ON core.public_pages;
CREATE TRIGGER trg_public_pages_audit
  AFTER INSERT OR UPDATE OR DELETE ON core.public_pages
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_platform_pages_audit ON core.platform_pages;
CREATE TRIGGER trg_platform_pages_audit
  AFTER INSERT OR UPDATE OR DELETE ON core.platform_pages
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_tenant_domains_audit ON core.tenant_domains;
CREATE TRIGGER trg_tenant_domains_audit
  AFTER INSERT OR UPDATE OR DELETE ON core.tenant_domains
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_plans_audit ON billing.plans;
CREATE TRIGGER trg_plans_audit
  AFTER INSERT OR UPDATE OR DELETE ON billing.plans
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_plan_eligibility_audit ON billing.plan_eligibility;
CREATE TRIGGER trg_plan_eligibility_audit
  AFTER INSERT OR UPDATE OR DELETE ON billing.plan_eligibility
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_plan_prices_audit ON billing.plan_prices;
CREATE TRIGGER trg_plan_prices_audit
  AFTER INSERT OR UPDATE OR DELETE ON billing.plan_prices
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_subscriptions_audit ON billing.subscriptions;
CREATE TRIGGER trg_subscriptions_audit
  AFTER INSERT OR UPDATE OR DELETE ON billing.subscriptions
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_employees_audit ON hr.employees;
CREATE TRIGGER trg_employees_audit
  AFTER INSERT OR UPDATE OR DELETE ON hr.employees
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_employee_sites_audit ON hr.employee_sites;
CREATE TRIGGER trg_employee_sites_audit
  AFTER INSERT OR UPDATE OR DELETE ON hr.employee_sites
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_contracts_audit ON hr.contracts;
CREATE TRIGGER trg_contracts_audit
  AFTER INSERT OR UPDATE OR DELETE ON hr.contracts
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_employee_documents_audit ON hr.employee_documents;
CREATE TRIGGER trg_employee_documents_audit
  AFTER INSERT OR UPDATE OR DELETE ON hr.employee_documents
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

DROP TRIGGER IF EXISTS trg_standards_audit ON sst.standards_catalog;
CREATE TRIGGER trg_standards_audit
  AFTER INSERT OR UPDATE OR DELETE ON sst.standards_catalog
  FOR EACH ROW EXECUTE FUNCTION app.audit_row_change();

-- ---------------------------------------------------------------------------
-- Último inicio de sesión desde auth.sessions.
-- El trigger vive en el esquema auth: si el rol de migración no es dueño de la
-- tabla, se avisa y no se rompe la migración.
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_trigger
    WHERE tgname = 'trg_auth_sessions_created'
      AND tgrelid = 'auth.sessions'::regclass
  ) THEN
    CREATE TRIGGER trg_auth_sessions_created
      AFTER INSERT ON auth.sessions
      FOR EACH ROW EXECUTE FUNCTION app.on_auth_session_created();
  END IF;
EXCEPTION
  WHEN insufficient_privilege THEN
    RAISE NOTICE 'No se pudo crear trg_auth_sessions_created: falta privilegio sobre auth.sessions. El último acceso se podrá actualizar por el backend.';
  WHEN duplicate_object THEN
    RAISE NOTICE 'trg_auth_sessions_created ya existe.';
END $$;

COMMIT;
