import { useMemo, useState } from 'react';
import { Alert } from '../../components/Alert';
import { AppHeader } from '../../components/AppHeader';
import { CreateTenantDialog } from './CreateTenantDialog';
import { ComplianceTemplatesPanel } from './ComplianceTemplatesPanel';
import { EditPlanDialog } from './EditPlanDialog';
import { TenantAdminDialog } from './TenantAdminDialog';
import {
  useGetPlansQuery,
  useGetTenantsQuery,
  useSetTenantFeatureMutation,
  type CreatedTenantResponse,
  type PlanPrice,
  type TenantListItem,
} from '../api/platformApi';

const tenantStatusLabels: Record<string, string> = {
  onboarding: 'Onboarding',
  active: 'Activa',
  suspended: 'Suspendida',
  blocked: 'Bloqueada',
  archived: 'Archivada',
};

const billingStatusLabels: Record<string, string> = {
  trialing: 'Prueba',
  active: 'Activa',
  past_due: 'En mora',
  grace: 'Gracia',
  read_only: 'Solo lectura',
  blocked: 'Bloqueada',
  canceled: 'Cancelada',
};

const planLabels: Record<string, string> = {
  basic: 'Básico',
  intermediate: 'Intermedio',
  premium: 'Premium',
};

function formatCop(value: string): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(Number(value));
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value));
}

function badgeClass(value: string | null): string {
  const safe = (value ?? 'none').replace(/_/g, '-');
  return `badge badge--${safe}`;
}

function minPriceForPlan(prices: PlanPrice[], planCode: string): PlanPrice | null {
  const matches = prices.filter(
    (price) => price.plan_code === planCode && price.is_active,
  );
  if (matches.length === 0) return null;
  return matches.reduce((lowest, price) =>
    Number(price.monthly_price_cop) < Number(lowest.monthly_price_cop)
      ? price
      : lowest,
  );
}

function TenantRow({
  tenant,
  onAdmins,
  onEditPlan,
  onTogglePesv,
  togglingPesv,
}: {
  tenant: TenantListItem;
  onAdmins: (tenant: TenantListItem) => void;
  onEditPlan: (tenant: TenantListItem) => void;
  onTogglePesv: (tenant: TenantListItem) => void;
  togglingPesv: boolean;
}) {
  return (
    <tr>
      <td>
        <div className="table-primary">{tenant.display_name}</div>
        {tenant.status === 'active' || tenant.status === 'onboarding' ? (
          <a href={`/empresa/${encodeURIComponent(tenant.slug)}/login`}
            target="_blank" rel="noopener noreferrer">
            Acceso de {tenant.display_name}
          </a>
        ) : (
          <div className="table-secondary">/{tenant.slug}</div>
        )}
      </td>
      <td>
        <span className={badgeClass(tenant.status)}>
          {tenantStatusLabels[tenant.status] ?? tenant.status}
        </span>
      </td>
      <td>
        <div className="table-primary">
          {tenant.plan_code ? planLabels[tenant.plan_code] ?? tenant.plan_code : 'Sin plan'}
        </div>
        <div className="table-secondary">
          <span className={badgeClass(tenant.billing_status)}>
            {tenant.billing_status
              ? billingStatusLabels[tenant.billing_status] ??
                tenant.billing_status
              : 'Sin suscripción'}
          </span>
        </div>
      </td>
      <td className="table-number">
        {tenant.contracted_users === null
          ? '—'
          : tenant.contracted_users.toLocaleString('es-CO')}
      </td>
      <td className="table-number">
        {tenant.site_count.toLocaleString('es-CO')}
      </td>
      <td>
        <span className="risk-pill">Riesgo {tenant.risk_level}</span>
      </td>
      <td>
        <span
          className={`badge ${
            tenant.pesv_enabled ? 'badge--approved' : 'badge--none'
          }`}
        >
          PESV {tenant.pesv_enabled ? 'activo' : 'inactivo'}
        </span>
      </td>
      <td className="table-actions">
        <button
          type="button"
          className="button button--ghost button--small"
          onClick={() => onEditPlan(tenant)}
        >
          Plan
        </button>
        <button
          type="button"
          className="button button--ghost button--small"
          onClick={() => onAdmins(tenant)}
        >
          Admins
        </button>
        <button
          type="button"
          className="button button--ghost button--small"
          onClick={() => onTogglePesv(tenant)}
          disabled={togglingPesv}
        >
          {togglingPesv
            ? 'Guardando…'
            : tenant.pesv_enabled
              ? 'Desactivar PESV'
              : 'Activar PESV'}
        </button>
      </td>
    </tr>
  );
}

export function PlatformPage() {
  const [createOpen, setCreateOpen] = useState(false);
  const [createdTenant, setCreatedTenant] =
    useState<CreatedTenantResponse | null>(null);
  const [adminTenant, setAdminTenant] = useState<TenantListItem | null>(null);
  const [editTenant, setEditTenant] = useState<TenantListItem | null>(null);
  const [featureBusyId, setFeatureBusyId] = useState<string | null>(null);
  const [featureFeedback, setFeatureFeedback] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);
  const [setTenantFeature] = useSetTenantFeatureMutation();

  const {
    data: tenantsData,
    isLoading: tenantsLoading,
    isError: tenantsError,
  } = useGetTenantsQuery(
    { page: 1, page_size: 50 },
    {
      refetchOnFocus: true,
      refetchOnReconnect: true,
      pollingInterval: 5 * 60 * 1000,
    },
  );

  const {
    data: plansData,
    isLoading: plansLoading,
    isError: plansError,
  } = useGetPlansQuery(undefined, {
    refetchOnFocus: true,
    refetchOnReconnect: true,
    pollingInterval: 5 * 60 * 1000,
  });

  function handleAdmins(tenant: TenantListItem) {
    setAdminTenant(tenant);
  }

  function handleEditPlan(tenant: TenantListItem) {
    setEditTenant(tenant);
  }

  async function handleTogglePesv(tenant: TenantListItem) {
    setFeatureFeedback(null);
    setFeatureBusyId(tenant.id);
    try {
      const result = await setTenantFeature({
        tenantId: tenant.id,
        feature: 'pesv',
        enabled: !tenant.pesv_enabled,
      }).unwrap();
      setFeatureFeedback({
        tone: 'success',
        text: `Módulo PESV ${result.enabled ? 'habilitado' : 'deshabilitado'} para ${tenant.display_name}.`,
      });
    } catch (error) {
      setFeatureFeedback({
        tone: 'error',
        text:
          error instanceof Error
            ? error.message
            : 'No se pudo actualizar el módulo PESV.',
      });
    } finally {
      setFeatureBusyId(null);
    }
  }

  const tenants = useMemo(() => tenantsData?.items ?? [], [tenantsData]);
  const prices = plansData?.prices ?? [];

  const stats = useMemo(() => {
    const totalSites = tenants.reduce(
      (sum, tenant) => sum + tenant.site_count,
      0,
    );
    const totalWorkers = tenants.reduce(
      (sum, tenant) => sum + tenant.worker_count,
      0,
    );
    const totalLicenses = tenants.reduce(
      (sum, tenant) => sum + (tenant.contracted_users ?? 0),
      0,
    );
    const activeTenants = tenants.filter(
      (tenant) => tenant.status === 'active',
    ).length;

    return { totalSites, totalWorkers, totalLicenses, activeTenants };
  }, [tenants]);

  function handleTenantCreated(result: CreatedTenantResponse) {
    setCreatedTenant(result);
    setCreateOpen(false);
  }

  return (
    <div className="app-shell workspace--platform">
      <AppHeader surface="platform" />

      <main className="app-main">
        <div className="page-heading page-heading--row">
          <div>
            <span className="eyebrow">Panel de plataforma</span>
            <h1>Empresas y licencias</h1>
            <p>
              Vista global de las empresas, sus sedes, licencias contratadas y
              estado de facturación.
            </p>
          </div>
          <div className="page-actions">
            <button
              type="button"
              className="button button--primary"
              onClick={() => setCreateOpen(true)}
            >
              Nueva empresa
            </button>
          </div>
        </div>

        {featureFeedback && (
          <Alert
            tone={featureFeedback.tone}
            onClose={() => setFeatureFeedback(null)}
          >
            {featureFeedback.text}
          </Alert>
        )}

        {createdTenant && (
          <div className="alert alert--success alert--row" role="status">
            <span>
              <strong>{createdTenant.tenant.display_name}</strong> fue creada.
              {' '}Comparte el enlace de acceso con {createdTenant.admin.email}.
              La campaña guiada de SST comienza en el primer ingreso.
              <br />
              <a href={createdTenant.login_url} target="_blank" rel="noopener noreferrer">
                {createdTenant.login_url}
              </a>
            </span>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() =>
                setAdminTenant(
                  tenants.find(
                    (tenant) => tenant.id === createdTenant.tenant.id,
                  ) ?? null,
                )
              }
            >
              Administradores
            </button>
          </div>
        )}

        {(tenantsError || plansError) && (
          <p className="alert alert--error" role="alert">
            No se pudieron cargar todos los datos. Verifica que la API esté
            encendida en <code>http://localhost:3000</code> y vuelve a intentar.
          </p>
        )}

        <section className="stats-grid" aria-label="Resumen de la plataforma">
          <article className="stat-card">
            <span className="stat-label">Empresas</span>
            <strong className="stat-value">
              {tenantsLoading ? '—' : tenantsData?.total ?? 0}
            </strong>
            <span className="stat-hint">
              {stats.activeTenants} activa{stats.activeTenants === 1 ? '' : 's'}
            </span>
          </article>
          <article className="stat-card">
            <span className="stat-label">Sedes</span>
            <strong className="stat-value">
              {tenantsLoading ? '—' : stats.totalSites}
            </strong>
            <span className="stat-hint">Registradas en la plataforma</span>
          </article>
          <article className="stat-card">
            <span className="stat-label">Colaboradores</span>
            <strong className="stat-value">
              {tenantsLoading ? '—' : stats.totalWorkers}
            </strong>
            <span className="stat-hint">Conteo reportado por empresa</span>
          </article>
          <article className="stat-card stat-card--accent">
            <span className="stat-label">Licencias</span>
            <strong className="stat-value">
              {tenantsLoading ? '—' : stats.totalLicenses}
            </strong>
            <span className="stat-hint">Contratadas en la página actual</span>
          </article>
        </section>

        <section className="panel" aria-labelledby="tenants-title">
          <div className="panel-header">
            <div>
              <h2 id="tenants-title">Empresas</h2>
              <p>Datos de contacto y operación de cada organización.</p>
            </div>
            <span className="count-pill">
              {tenantsData?.total ?? 0}{' '}
              {(tenantsData?.total ?? 0) === 1 ? 'empresa' : 'empresas'}
            </span>
          </div>

          {tenantsLoading ? (
            <div className="table-loading">
              <span className="spinner" aria-hidden="true" />
              Cargando empresas…
            </div>
          ) : tenants.length === 0 ? (
            <div className="empty-state">
              <span className="empty-icon" aria-hidden="true">
                ◎
              </span>
              <h3>Aún no hay empresas</h3>
              <p>
                Cuando se cree la primera empresa, aquí aparecerán su plan, sus
                licencias y el estado de facturación.
              </p>
              <button
                type="button"
                className="button button--primary"
                onClick={() => setCreateOpen(true)}
              >
                Crear primera empresa
              </button>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <caption className="sr-only">
                  Empresas registradas en la plataforma
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Empresa</th>
                    <th scope="col">Estado</th>
                    <th scope="col">Plan y facturación</th>
                    <th scope="col" className="table-number">
                      Licencias
                    </th>
                    <th scope="col" className="table-number">
                      Sedes
                    </th>
                    <th scope="col">Riesgo</th>
                    <th scope="col">Módulos</th>
                    <th scope="col" className="table-actions">
                      Acciones
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {tenants.map((tenant) => (
                    <TenantRow
                      key={tenant.id}
                      tenant={tenant}
                      onAdmins={handleAdmins}
                      onEditPlan={handleEditPlan}
                      onTogglePesv={(item) => void handleTogglePesv(item)}
                      togglingPesv={featureBusyId === tenant.id}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="panel" aria-labelledby="plans-title">
          <div className="panel-header">
            <div>
              <h2 id="plans-title">Planes legales</h2>
              <p>
                El plan contratado es un techo; la elegibilidad legal siempre
                prevalece.
              </p>
            </div>
          </div>

          {plansLoading ? (
            <div className="table-loading">
              <span className="spinner" aria-hidden="true" />
              Cargando planes…
            </div>
          ) : (
            <div className="plan-grid">
              {plansData?.plans.map((plan) => {
                const price = minPriceForPlan(prices, plan.code);
                return (
                  <article className="plan-card" key={plan.code}>
                    <div className="plan-card-top">
                      <span className="plan-kicker">
                        {planLabels[plan.code] ?? plan.name}
                      </span>
                      <span className="plan-standards">
                        {plan.standards_count}
                        <small>estándares</small>
                      </span>
                    </div>
                    <p className="plan-description">{plan.description}</p>
                    <div className="plan-meta">
                      <span>
                        {price
                          ? `Desde ${formatCop(price.monthly_price_cop)}/mes`
                          : 'Precio por definir'}
                      </span>
                      <span className="plan-eligibility">
                        {plan.code === 'basic'
                          ? '1–10 trabajadores · Riesgo I–III'
                          : plan.code === 'intermediate'
                            ? '11–50 trabajadores · Riesgo I–III'
                            : 'Más de 50 o riesgo IV–V'}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <ComplianceTemplatesPanel />

        {tenants.length > 0 && (
          <p className="page-footnote">
            Última empresa registrada:{' '}
            {formatDate(
              tenants.reduce((latest, tenant) =>
                new Date(tenant.created_at) > new Date(latest.created_at)
                  ? tenant
                  : latest,
              ).created_at,
            )}
            . La plataforma no muestra colaboradores, contratos, nómina ni
            perfiles SST.
          </p>
        )}
      </main>

      <CreateTenantDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={handleTenantCreated}
      />
      <TenantAdminDialog
        open={Boolean(adminTenant)}
        tenantId={adminTenant?.id ?? null}
        tenantName={adminTenant?.display_name ?? ''}
        onClose={() => setAdminTenant(null)}
      />
      {editTenant && (
        <EditPlanDialog
          tenant={editTenant}
          open={Boolean(editTenant)}
          onClose={() => setEditTenant(null)}
        />
      )}
    </div>
  );
}
