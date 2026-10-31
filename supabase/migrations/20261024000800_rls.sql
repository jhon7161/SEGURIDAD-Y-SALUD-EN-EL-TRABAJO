-- ============================================================================
-- VAMOSTIO · Bloque 1 · 08 · Row Level Security
-- Denegar por defecto. El backend Fastify usa app_backend (sin BYPASSRLS)
-- y establece el contexto con app.set_tenant_context().
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- Habilitar RLS
-- ---------------------------------------------------------------------------
ALTER TABLE core.platform_admins       ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.tenants               ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.sites                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.areas                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.positions             ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.roles                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.permissions           ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.role_permissions      ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.memberships           ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.membership_roles      ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.invitations           ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.tenant_settings       ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.public_pages          ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.platform_pages        ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.tenant_domains        ENABLE ROW LEVEL SECURITY;

ALTER TABLE billing.plans              ENABLE ROW LEVEL SECURITY;
ALTER TABLE billing.plan_eligibility   ENABLE ROW LEVEL SECURITY;
ALTER TABLE billing.plan_prices        ENABLE ROW LEVEL SECURITY;
ALTER TABLE billing.subscriptions      ENABLE ROW LEVEL SECURITY;
ALTER TABLE billing.license_events     ENABLE ROW LEVEL SECURITY;
ALTER TABLE billing.subscription_events ENABLE ROW LEVEL SECURITY;

ALTER TABLE hr.employees               ENABLE ROW LEVEL SECURITY;
ALTER TABLE hr.employee_sites          ENABLE ROW LEVEL SECURITY;
ALTER TABLE hr.contracts               ENABLE ROW LEVEL SECURITY;
ALTER TABLE hr.employee_documents      ENABLE ROW LEVEL SECURITY;

ALTER TABLE sst.standards_catalog      ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.tenant_profiles        ENABLE ROW LEVEL SECURITY;
ALTER TABLE sst.tenant_standards       ENABLE ROW LEVEL SECURITY;

ALTER TABLE audit.event_log            ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit.login_events         ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- Plataforma
-- ---------------------------------------------------------------------------
CREATE POLICY platform_admins_platform_all ON core.platform_admins
  FOR ALL
  USING (app.is_platform_admin())
  WITH CHECK (app.is_platform_admin());

CREATE POLICY tenants_platform_all ON core.tenants
  FOR ALL
  USING (app.is_platform_admin())
  WITH CHECK (app.is_platform_admin());

CREATE POLICY tenants_member_select ON core.tenants
  FOR SELECT
  USING (id = app.current_tenant_id());

CREATE POLICY tenants_member_update ON core.tenants
  FOR UPDATE
  USING (
    id = app.current_tenant_id()
    AND app.has_permission('tenant.update')
    AND app.tenant_write_allowed(id)
  )
  WITH CHECK (
    id = app.current_tenant_id()
    AND app.has_permission('tenant.update')
    AND app.tenant_write_allowed(id)
  );

CREATE POLICY platform_pages_platform_all ON core.platform_pages
  FOR ALL
  USING (app.is_platform_admin())
  WITH CHECK (app.is_platform_admin());

CREATE POLICY tenant_domains_platform_all ON core.tenant_domains
  FOR ALL
  USING (app.is_platform_admin())
  WITH CHECK (app.is_platform_admin());

CREATE POLICY tenant_domains_member_select ON core.tenant_domains
  FOR SELECT
  USING (tenant_id = app.current_tenant_id());

CREATE POLICY tenant_domains_member_write ON core.tenant_domains
  FOR ALL
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('settings.update')
    AND app.tenant_write_allowed(tenant_id)
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('settings.update')
    AND app.tenant_write_allowed(tenant_id)
  );

-- ---------------------------------------------------------------------------
-- Sedes, áreas y cargos
-- ---------------------------------------------------------------------------
CREATE POLICY sites_platform_all ON core.sites
  FOR ALL
  USING (app.is_platform_admin())
  WITH CHECK (app.is_platform_admin());

CREATE POLICY sites_member_select ON core.sites
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND (app.has_tenant_wide_access() OR app.is_site_accessible(id))
  );

CREATE POLICY sites_member_insert ON core.sites
  FOR INSERT
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('site.create')
    AND app.tenant_write_allowed(tenant_id)
  );

CREATE POLICY sites_member_update ON core.sites
  FOR UPDATE
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('site.update')
    AND (app.has_tenant_wide_access() OR app.is_site_accessible(id))
    AND app.tenant_write_allowed(tenant_id)
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('site.update')
    AND (app.has_tenant_wide_access() OR app.is_site_accessible(id))
    AND app.tenant_write_allowed(tenant_id)
  );

CREATE POLICY sites_member_delete ON core.sites
  FOR DELETE
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('site.delete')
    AND app.has_tenant_wide_access()
    AND app.tenant_write_allowed(tenant_id)
  );

CREATE POLICY areas_platform_all ON core.areas
  FOR ALL
  USING (app.is_platform_admin())
  WITH CHECK (app.is_platform_admin());

CREATE POLICY areas_member_select ON core.areas
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND (
      site_id IS NULL
      OR app.has_tenant_wide_access()
      OR app.is_site_accessible(site_id)
    )
  );

CREATE POLICY areas_member_insert ON core.areas
  FOR INSERT
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('area.create')
    AND app.tenant_write_allowed(tenant_id)
    AND (
      (site_id IS NULL AND app.has_tenant_wide_access())
      OR (site_id IS NOT NULL AND app.is_site_accessible(site_id))
    )
  );

CREATE POLICY areas_member_update ON core.areas
  FOR UPDATE
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('area.update')
    AND app.tenant_write_allowed(tenant_id)
    AND (
      (site_id IS NULL AND app.has_tenant_wide_access())
      OR (site_id IS NOT NULL AND app.is_site_accessible(site_id))
    )
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('area.update')
    AND app.tenant_write_allowed(tenant_id)
    AND (
      (site_id IS NULL AND app.has_tenant_wide_access())
      OR (site_id IS NOT NULL AND app.is_site_accessible(site_id))
    )
  );

CREATE POLICY areas_member_delete ON core.areas
  FOR DELETE
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('area.delete')
    AND app.tenant_write_allowed(tenant_id)
    AND (
      (site_id IS NULL AND app.has_tenant_wide_access())
      OR (site_id IS NOT NULL AND app.is_site_accessible(site_id))
    )
  );

CREATE POLICY positions_platform_all ON core.positions
  FOR ALL
  USING (app.is_platform_admin())
  WITH CHECK (app.is_platform_admin());

CREATE POLICY positions_member_select ON core.positions
  FOR SELECT
  USING (tenant_id = app.current_tenant_id());

CREATE POLICY positions_member_write ON core.positions
  FOR ALL
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('position.manage')
    AND app.tenant_write_allowed(tenant_id)
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('position.manage')
    AND app.tenant_write_allowed(tenant_id)
  );

-- ---------------------------------------------------------------------------
-- RBAC
-- ---------------------------------------------------------------------------
CREATE POLICY roles_platform_all ON core.roles
  FOR ALL
  USING (app.is_platform_admin())
  WITH CHECK (app.is_platform_admin());

CREATE POLICY roles_member_select ON core.roles
  FOR SELECT
  USING (tenant_id IS NULL OR tenant_id = app.current_tenant_id());

CREATE POLICY roles_member_insert ON core.roles
  FOR INSERT
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('role.create')
    AND app.tenant_write_allowed(tenant_id)
  );

CREATE POLICY roles_member_update ON core.roles
  FOR UPDATE
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('role.update')
    AND app.tenant_write_allowed(tenant_id)
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('role.update')
    AND app.tenant_write_allowed(tenant_id)
  );

CREATE POLICY roles_member_delete ON core.roles
  FOR DELETE
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('role.delete')
    AND app.tenant_write_allowed(tenant_id)
  );

CREATE POLICY permissions_platform_all ON core.permissions
  FOR ALL
  USING (app.is_platform_admin())
  WITH CHECK (app.is_platform_admin());

CREATE POLICY permissions_member_select ON core.permissions
  FOR SELECT
  USING (app.current_user_id() IS NOT NULL);

CREATE POLICY role_permissions_platform_all ON core.role_permissions
  FOR ALL
  USING (app.is_platform_admin())
  WITH CHECK (app.is_platform_admin());

CREATE POLICY role_permissions_member_select ON core.role_permissions
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM core.roles r
      WHERE r.id = role_id
        AND (r.tenant_id IS NULL OR r.tenant_id = app.current_tenant_id())
    )
  );

CREATE POLICY role_permissions_member_write ON core.role_permissions
  FOR ALL
  USING (
    app.has_permission('role.update')
    AND app.tenant_write_allowed(app.current_tenant_id())
    AND EXISTS (
      SELECT 1 FROM core.roles r
      WHERE r.id = role_id
        AND r.tenant_id = app.current_tenant_id()
    )
  )
  WITH CHECK (
    app.has_permission('role.update')
    AND app.tenant_write_allowed(app.current_tenant_id())
    AND EXISTS (
      SELECT 1 FROM core.roles r
      WHERE r.id = role_id
        AND r.tenant_id = app.current_tenant_id()
    )
  );

-- ---------------------------------------------------------------------------
-- Membresías
-- ---------------------------------------------------------------------------
CREATE POLICY memberships_self_select ON core.memberships
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND user_id = app.current_user_id()
  );

CREATE POLICY memberships_member_select ON core.memberships
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('membership.read')
    AND (
      app.has_tenant_wide_access()
      OR EXISTS (
        SELECT 1 FROM core.membership_roles mr
        WHERE mr.membership_id = core.memberships.id
          AND mr.site_id = ANY (app.current_site_ids())
      )
    )
  );

CREATE POLICY memberships_member_update ON core.memberships
  FOR UPDATE
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('membership.update')
    AND app.tenant_write_allowed(tenant_id)
    AND (
      app.has_tenant_wide_access()
      OR EXISTS (
        SELECT 1 FROM core.membership_roles mr
        WHERE mr.membership_id = core.memberships.id
          AND mr.site_id = ANY (app.current_site_ids())
      )
    )
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('membership.update')
    AND app.tenant_write_allowed(tenant_id)
  );

CREATE POLICY membership_roles_self_select ON core.membership_roles
  FOR SELECT
  USING (membership_id = app.current_membership_id());

CREATE POLICY membership_roles_member_select ON core.membership_roles
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('membership.read')
    AND (
      app.has_tenant_wide_access()
      OR site_id = ANY (app.current_site_ids())
    )
  );

CREATE POLICY membership_roles_member_write ON core.membership_roles
  FOR ALL
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('role.assign')
    AND app.tenant_write_allowed(tenant_id)
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('role.assign')
    AND app.tenant_write_allowed(tenant_id)
  );

CREATE POLICY invitations_platform_company_admin ON core.invitations
  FOR ALL
  USING (
    app.is_platform_admin()
    AND EXISTS (
      SELECT 1 FROM core.roles r
      WHERE r.id = role_id AND r.code = 'company_admin'
    )
  )
  WITH CHECK (
    app.is_platform_admin()
    AND EXISTS (
      SELECT 1 FROM core.roles r
      WHERE r.id = role_id AND r.code = 'company_admin'
    )
  );

CREATE POLICY invitations_member_select ON core.invitations
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('membership.read')
    AND (
      app.has_tenant_wide_access()
      OR site_id = ANY (app.current_site_ids())
    )
  );

CREATE POLICY invitations_member_write ON core.invitations
  FOR ALL
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('membership.invite')
    AND app.tenant_write_allowed(tenant_id)
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('membership.invite')
    AND app.tenant_write_allowed(tenant_id)
  );

-- ---------------------------------------------------------------------------
-- Configuración y páginas públicas
-- ---------------------------------------------------------------------------
CREATE POLICY tenant_settings_member_select ON core.tenant_settings
  FOR SELECT
  USING (tenant_id = app.current_tenant_id());

CREATE POLICY tenant_settings_member_update ON core.tenant_settings
  FOR UPDATE
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('settings.update')
    AND app.tenant_write_allowed(tenant_id)
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('settings.update')
    AND app.tenant_write_allowed(tenant_id)
  );

CREATE POLICY public_pages_platform_all ON core.public_pages
  FOR ALL
  USING (app.is_platform_admin())
  WITH CHECK (app.is_platform_admin());

CREATE POLICY public_pages_member_select ON core.public_pages
  FOR SELECT
  USING (tenant_id = app.current_tenant_id());

CREATE POLICY public_pages_member_update ON core.public_pages
  FOR UPDATE
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('public_page.update')
    AND app.tenant_write_allowed(tenant_id)
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('public_page.update')
    AND app.tenant_write_allowed(tenant_id)
  );

-- ---------------------------------------------------------------------------
-- Planes y suscripciones
-- ---------------------------------------------------------------------------
CREATE POLICY plans_platform_all ON billing.plans
  FOR ALL
  USING (app.is_platform_admin())
  WITH CHECK (app.is_platform_admin());

CREATE POLICY plans_member_select ON billing.plans
  FOR SELECT
  USING (is_active AND app.current_user_id() IS NOT NULL);

CREATE POLICY plan_eligibility_platform_all ON billing.plan_eligibility
  FOR ALL
  USING (app.is_platform_admin())
  WITH CHECK (app.is_platform_admin());

CREATE POLICY plan_eligibility_member_select ON billing.plan_eligibility
  FOR SELECT
  USING (is_active AND app.current_user_id() IS NOT NULL);

CREATE POLICY plan_prices_platform_all ON billing.plan_prices
  FOR ALL
  USING (app.is_platform_admin())
  WITH CHECK (app.is_platform_admin());

CREATE POLICY plan_prices_member_select ON billing.plan_prices
  FOR SELECT
  USING (is_active AND app.current_user_id() IS NOT NULL);

CREATE POLICY subscriptions_platform_all ON billing.subscriptions
  FOR ALL
  USING (app.is_platform_admin())
  WITH CHECK (app.is_platform_admin());

CREATE POLICY subscriptions_member_select ON billing.subscriptions
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('billing.read')
  );

CREATE POLICY license_events_platform_all ON billing.license_events
  FOR ALL
  USING (app.is_platform_admin())
  WITH CHECK (app.is_platform_admin());

CREATE POLICY license_events_member_select ON billing.license_events
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('billing.read')
  );

CREATE POLICY subscription_events_platform_all ON billing.subscription_events
  FOR ALL
  USING (app.is_platform_admin())
  WITH CHECK (app.is_platform_admin());

CREATE POLICY subscription_events_member_select ON billing.subscription_events
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('billing.read')
  );

-- ---------------------------------------------------------------------------
-- Colaboradores
-- ---------------------------------------------------------------------------
CREATE POLICY employees_self_select ON hr.employees
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND user_id = app.current_user_id()
  );

CREATE POLICY employees_member_select ON hr.employees
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('employee.read')
    AND (app.has_tenant_wide_access() OR app.is_site_accessible(site_id))
  );

CREATE POLICY employees_member_insert ON hr.employees
  FOR INSERT
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('employee.create')
    AND (app.has_tenant_wide_access() OR app.is_site_accessible(site_id))
    AND app.tenant_write_allowed(tenant_id)
  );

CREATE POLICY employees_member_update ON hr.employees
  FOR UPDATE
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('employee.update')
    AND (app.has_tenant_wide_access() OR app.is_site_accessible(site_id))
    AND app.tenant_write_allowed(tenant_id)
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('employee.update')
    AND (app.has_tenant_wide_access() OR app.is_site_accessible(site_id))
    AND app.tenant_write_allowed(tenant_id)
  );

CREATE POLICY employee_sites_self_select ON hr.employee_sites
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND EXISTS (
      SELECT 1 FROM hr.employees e
      WHERE e.id = employee_id
        AND e.user_id = app.current_user_id()
    )
  );

CREATE POLICY employee_sites_member_select ON hr.employee_sites
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('employee.read')
    AND (app.has_tenant_wide_access() OR app.is_site_accessible(site_id))
  );

CREATE POLICY employee_sites_member_write ON hr.employee_sites
  FOR ALL
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('employee.update')
    AND app.tenant_write_allowed(tenant_id)
    AND (app.has_tenant_wide_access() OR app.is_site_accessible(site_id))
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('employee.update')
    AND app.tenant_write_allowed(tenant_id)
    AND (app.has_tenant_wide_access() OR app.is_site_accessible(site_id))
  );

CREATE POLICY contracts_self_select ON hr.contracts
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND EXISTS (
      SELECT 1 FROM hr.employees e
      WHERE e.id = employee_id
        AND e.user_id = app.current_user_id()
    )
  );

CREATE POLICY contracts_member_select ON hr.contracts
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('contract.read')
    AND (app.has_tenant_wide_access() OR app.is_site_accessible(site_id))
  );

CREATE POLICY contracts_member_insert ON hr.contracts
  FOR INSERT
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('contract.create')
    AND (app.has_tenant_wide_access() OR app.is_site_accessible(site_id))
    AND app.tenant_write_allowed(tenant_id)
  );

CREATE POLICY contracts_member_update ON hr.contracts
  FOR UPDATE
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('contract.update')
    AND (app.has_tenant_wide_access() OR app.is_site_accessible(site_id))
    AND app.tenant_write_allowed(tenant_id)
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('contract.update')
    AND (app.has_tenant_wide_access() OR app.is_site_accessible(site_id))
    AND app.tenant_write_allowed(tenant_id)
  );

CREATE POLICY documents_self_select ON hr.employee_documents
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND EXISTS (
      SELECT 1 FROM hr.employees e
      WHERE e.id = employee_id
        AND e.user_id = app.current_user_id()
    )
  );

CREATE POLICY documents_member_select ON hr.employee_documents
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('document.read')
    AND (
      app.has_tenant_wide_access()
      OR EXISTS (
        SELECT 1 FROM hr.employees e
        WHERE e.id = employee_id
          AND app.is_site_accessible(e.site_id)
      )
    )
  );

CREATE POLICY documents_member_write ON hr.employee_documents
  FOR ALL
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('document.create')
    AND app.tenant_write_allowed(tenant_id)
    AND (
      app.has_tenant_wide_access()
      OR EXISTS (
        SELECT 1 FROM hr.employees e
        WHERE e.id = employee_id
          AND app.is_site_accessible(e.site_id)
      )
    )
  )
  WITH CHECK (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('document.create')
    AND app.tenant_write_allowed(tenant_id)
    AND (
      app.has_tenant_wide_access()
      OR EXISTS (
        SELECT 1 FROM hr.employees e
        WHERE e.id = employee_id
          AND app.is_site_accessible(e.site_id)
      )
    )
  );

-- ---------------------------------------------------------------------------
-- SST
-- ---------------------------------------------------------------------------
CREATE POLICY standards_platform_all ON sst.standards_catalog
  FOR ALL
  USING (app.is_platform_admin())
  WITH CHECK (app.is_platform_admin());

CREATE POLICY standards_member_select ON sst.standards_catalog
  FOR SELECT
  USING (app.current_user_id() IS NOT NULL);

CREATE POLICY tenant_profiles_member_select ON sst.tenant_profiles
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.read')
  );

CREATE POLICY tenant_standards_member_select ON sst.tenant_standards
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('sst.read')
  );

-- ---------------------------------------------------------------------------
-- Auditoría
-- ---------------------------------------------------------------------------
CREATE POLICY event_log_platform_select ON audit.event_log
  FOR SELECT
  USING (app.is_platform_admin() AND tenant_id IS NULL);

CREATE POLICY event_log_member_select ON audit.event_log
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('audit.read')
  );

CREATE POLICY login_events_self_select ON audit.login_events
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND user_id = app.current_user_id()
  );

CREATE POLICY login_events_platform_select ON audit.login_events
  FOR SELECT
  USING (app.is_platform_admin() AND tenant_id IS NULL);

CREATE POLICY login_events_member_select ON audit.login_events
  FOR SELECT
  USING (
    tenant_id = app.current_tenant_id()
    AND app.has_permission('audit.read')
  );

COMMIT;
