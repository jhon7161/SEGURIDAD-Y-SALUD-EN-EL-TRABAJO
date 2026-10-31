import { Link, Navigate } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import {
  useGetTenantSettingsQuery,
  useGetTenantSitesQuery,
} from '../api/tenantApi';
import {
  badgeClass,
  billingStatusLabels,
  siteStatusLabels,
  tenantStatusLabels,
} from './labels';

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value));
}

export function TenantHomePage() {
  const context = useAppSelector((state) => state.auth.context);
  const permissions = context?.permissions ?? [];
  const canReadSettings = permissions.includes('settings.read');
  const canSeeEmployees = permissions.includes('employee.read');
  const hasEmployee = Boolean(context?.employee_id);

  const {
    data: settingsData,
    isLoading: settingsLoading,
    isError: settingsError,
  } = useGetTenantSettingsQuery(undefined, { skip: !canReadSettings });
  const {
    data: sitesData,
    isLoading: sitesLoading,
    isError: sitesError,
  } = useGetTenantSitesQuery(undefined, { skip: !canReadSettings });

  if (!canReadSettings) {
    const target = canSeeEmployees
      ? '/app/colaboradores'
      : hasEmployee
        ? '/app/mi-perfil'
        : permissions.includes('job_profile.read')
          ? '/app/perfiles'
          : '/app/novedades';
    return <Navigate to={target} replace />;
  }

  const company = settingsData?.company;
  const settings = settingsData?.settings;
  const sites = sitesData?.items ?? [];
  const mainSite = sites.find((site) => site.is_main) ?? sites[0];
  const activeSites = sites.filter((site) => site.status === 'active').length;

  return (
    <>
      <div className="page-heading page-heading--row">
        <div>
          <span className="module-chip">Resumen · TH</span>
          <h1>{settingsLoading ? 'Cargando empresa…' : company?.display_name}</h1>
          <p>
            Estado general, sedes y accesos de la empresa. Gestiona
            colaboradores, perfiles de cargo y novedades desde el menú
            lateral.
          </p>
        </div>
        {company && (
          <div className="heading-badges">
            <span className={badgeClass(company.status)}>
              {tenantStatusLabels[company.status] ?? company.status}
            </span>
            <span className={badgeClass(context?.billing_status ?? null)}>
              {context?.billing_status
                ? billingStatusLabels[context.billing_status] ??
                  context.billing_status
                : 'Sin suscripción'}
            </span>
          </div>
        )}
      </div>

      {(settingsError || sitesError) && (
        <p className="alert alert--error" role="alert">
          No se pudo cargar toda la información de la empresa. Verifica la
          conexión con la API y vuelve a intentar.
        </p>
      )}

      <section className="stats-grid" aria-label="Resumen de la empresa">
        <article className="stat-card">
          <span className="stat-label">Sedes</span>
          <strong className="stat-value">
            {sitesLoading ? '—' : sites.length}
          </strong>
          <span className="stat-hint">
            {activeSites} activa{activeSites === 1 ? '' : 's'}
          </span>
        </article>
        <article className="stat-card">
          <span className="stat-label">Riesgo de la empresa</span>
          <strong className="stat-value">
            {settingsLoading ? '—' : company?.risk_level}
          </strong>
          <span className="stat-hint">Nivel asignado por la plataforma</span>
        </article>
        <article className="stat-card">
          <span className="stat-label">Colaboradores</span>
          <strong className="stat-value">
            {settingsLoading ? '—' : company?.worker_count ?? 0}
          </strong>
          <span className="stat-hint">Conteo reportado</span>
        </article>
        <article className="stat-card stat-card--accent">
          <span className="stat-label">Sede principal</span>
          <strong className="stat-value stat-value--text">
            {sitesLoading ? '—' : mainSite?.code ?? 'Sin sede'}
          </strong>
          <span className="stat-hint">{mainSite?.name ?? 'Configura una sede'}</span>
        </article>
      </section>

      <div className="content-grid">
        <section className="panel" aria-labelledby="company-summary-title">
          <div className="panel-header">
            <div>
              <h2 id="company-summary-title">Datos de la empresa</h2>
              <p>Identidad y contacto visibles en la plataforma.</p>
            </div>
            <Link className="button button--ghost button--small" to="/app/configuracion">
              Editar
            </Link>
          </div>

          {settingsLoading ? (
            <div className="table-loading">
              <span className="spinner" aria-hidden="true" />
              Cargando datos…
            </div>
          ) : (
            <dl className="detail-grid detail-grid--single">
              <div>
                <dt>Razón social</dt>
                <dd>{company?.legal_name ?? '—'}</dd>
              </div>
              <div>
                <dt>NIT / documento</dt>
                <dd>
                  {company?.tax_id_type} {company?.tax_id}
                </dd>
              </div>
              <div>
                <dt>Correo</dt>
                <dd>{company?.email ?? '—'}</dd>
              </div>
              <div>
                <dt>Teléfono</dt>
                <dd>{company?.phone ?? '—'}</dd>
              </div>
              <div>
                <dt>Ciudad</dt>
                <dd>
                  {[company?.city, company?.department]
                    .filter(Boolean)
                    .join(', ') || '—'}
                </dd>
              </div>
              <div>
                <dt>Alta</dt>
                <dd>{company ? formatDate(company.created_at) : '—'}</dd>
              </div>
            </dl>
          )}
        </section>

        <section className="panel" aria-labelledby="company-access-title">
          <div className="panel-header">
            <div>
              <h2 id="company-access-title">Accesos</h2>
              <p>Direcciones públicas generadas al crear la empresa.</p>
            </div>
          </div>
          <div className="access-list">
            <div>
              <span className="copy-label">Página pública</span>
              <code className="copy-value">
                {settingsData?.access.public_url ?? '—'}
              </code>
            </div>
            <div>
              <span className="copy-label">Acceso de la empresa</span>
              <code className="copy-value">
                {settingsData?.access.login_url ?? '—'}
              </code>
            </div>
            <div>
              <span className="copy-label">Ruta local</span>
              <code className="copy-value">
                {settingsData?.access.local_public_path ?? '—'}
              </code>
            </div>
          </div>
          <p className="form-note panel-note">
            En desarrollo el subdominio puede no estar activo; las rutas locales
            sirven de respaldo.
          </p>
        </section>
      </div>

      <section className="panel" aria-labelledby="sites-summary-title">
        <div className="panel-header">
          <div>
            <h2 id="sites-summary-title">Sedes</h2>
            <p>
              {sites.length === 0
                ? 'La empresa aún no tiene sedes registradas.'
                : `${sites.length} sede${sites.length === 1 ? '' : 's'} registrada${sites.length === 1 ? '' : 's'}.`}
            </p>
          </div>
          <Link className="button button--ghost button--small" to="/app/sedes">
            Administrar sedes
          </Link>
        </div>

        {sitesLoading ? (
          <div className="table-loading">
            <span className="spinner" aria-hidden="true" />
            Cargando sedes…
          </div>
        ) : sites.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon" aria-hidden="true">
              ⌂
            </span>
            <h3>Sin sedes</h3>
            <p>Agrega una sede para organizar áreas y colaboradores.</p>
            <Link className="button button--primary" to="/app/sedes">
              Crear sede
            </Link>
          </div>
        ) : (
          <div className="site-mini-grid">
            {sites.map((site) => (
              <article className="site-mini-card" key={site.id}>
                <div className="site-mini-top">
                  <span className="site-code">{site.code}</span>
                  {site.is_main && (
                    <span className="badge badge--active">Principal</span>
                  )}
                </div>
                <h3>{site.name}</h3>
                <p>
                  {[site.city, site.department].filter(Boolean).join(', ') ||
                    'Sin ubicación registrada'}
                </p>
                <span className="site-status">
                  {siteStatusLabels[site.status] ?? site.status}
                </span>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="panel" aria-labelledby="company-message-title">
        <div className="panel-header">
          <div>
            <h2 id="company-message-title">Mensaje de acceso</h2>
            <p>Texto que verán los usuarios de la empresa al iniciar sesión.</p>
          </div>
        </div>
        <p className="company-message">
          {settings?.login_message || 'La empresa no ha configurado un mensaje.'}
        </p>
      </section>
    </>
  );
}
