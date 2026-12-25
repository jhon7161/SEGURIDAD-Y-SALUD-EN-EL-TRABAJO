import { ProgressDial } from '../../components/ProgressDial';
import { SafetyScene } from '../../components/SafetyScene';
import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { SstDomainIcon } from './sst/SstDomainIcon';
import { useAppSelector } from '../../app/hooks';
import {
  useGetSstCampaignQuery,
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
  const [activeView, setActiveView] = useState('company');
  const shortcuts = [
    { to: '/app/colaboradores', label: 'Talento humano', detail: 'Personas y documentos', icon: 'people' as const, visible: canSeeEmployees },
    { to: '/app/sst?seccion=mapa', label: 'Seguridad y salud', detail: 'Mapa PHVA y estándares fijados', icon: 'health' as const, visible: permissions.includes('sst.read') },
    { to: permissions.includes('nm.shift.manage') ? '/app/turnos' : '/app/nomina', label: 'Turnos y nómina', detail: 'Programación y liquidación', icon: 'operations' as const, visible: permissions.includes('nm.shift.manage') || permissions.includes('nm.payroll.read') || permissions.includes('nm.payroll.manage') },
    { to: '/app/sst?seccion=mediciones', label: 'Indicadores SST', detail: 'Estructura, proceso y resultado', icon: 'compliance' as const, visible: permissions.includes('sst.read') },
  ].filter((item) => item.visible);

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
  const canSeeSst = permissions.includes('sst.read');
  const classicMode = (() => {
    try {
      return (
        window.localStorage.getItem('vamostio.sst.campaign-mode') === 'classic'
      );
    } catch {
      return false;
    }
  })();
  const { data: campaign } = useGetSstCampaignQuery(undefined, {
    skip: !canSeeSst || !canReadSettings,
    refetchOnMountOrArgChange: true,
  });
  const monthlyMissions = campaign?.monthly ?? [];
  const monthlyCompleted = monthlyMissions.filter((mission) =>
    ['completed', 'not_applicable'].includes(mission.status),
  ).length;
  const monthlyPercent =
    monthlyMissions.length > 0
      ? Math.round((monthlyCompleted / monthlyMissions.length) * 100)
      : 0;

  if (!canReadSettings) {
    const target = canSeeEmployees
      ? '/app/colaboradores'
      : hasEmployee
        ? '/app/mi-perfil'
        : permissions.includes('job_profile.read')
          ? '/app/estructura?seccion=perfiles'
          : '/app/novedades';
    return <Navigate to={target} replace />;
  }

  const company = settingsData?.company;
  const settings = settingsData?.settings;
  const sites = sitesData?.items ?? [];
  const mainSite = sites.find((site) => site.is_main) ?? sites[0];
  const activeSites = sites.filter((site) => site.status === 'active').length;

  return (
    <section className="home-dashboard">
      <header className="company-overview">
        <div>
          <span className="module-chip">Panel de la empresa</span>
          <h1>{settingsLoading ? 'Cargando empresa…' : company?.display_name}</h1>
          <p>
            Consulta tu equipo, los riesgos y las actividades del mes.
          </p>
        </div>
        <SafetyScene />
        {company && (
          <div className="heading-badges">
            <span className={badgeClass(company.status)}>
              Empresa · {tenantStatusLabels[company.status] ?? company.status}
            </span>
            <span className={badgeClass(context?.billing_status ?? null)}>
              Suscripción · {context?.billing_status
                ? billingStatusLabels[context.billing_status] ??
                  context.billing_status
                : 'Sin suscripción'}
            </span>
          </div>
        )}
        {canSeeSst && (
          <nav className="company-jumps" aria-label="Trabajo en SST">
            <Link to="/app/sst?seccion=ciclo">Ciclo anual <span aria-hidden="true">↗</span></Link>
            <Link to="/app/sst/riesgos?seccion=gtc45">Matriz de peligros <span aria-hidden="true">↗</span></Link>
          </nav>
        )}
      </header>

      {(settingsError || sitesError) && (
        <p className="alert alert--error" role="alert">
          No se pudo cargar toda la información de la empresa. Verifica la
          conexión con la API y vuelve a intentar.
        </p>
      )}

      {campaign && (
        <section className="home-campaign" aria-labelledby="home-campaign-title">
          <div className="home-campaign__copy">
            <span className="module-chip">Campaña del mes</span>
            <h2 id="home-campaign-title">Actividad preventiva</h2>
            <p>
              {monthlyCompleted} de {monthlyMissions.length} actividades del mes
              cerradas.
              {!classicMode && (
                <>
                  {' '}
                  Nivel {campaign.progress.level} ·{' '}
                  {campaign.progress.level_label}.
                </>
              )}
            </p>
          </div>
          <div className="home-campaign__progress">
            {monthlyMissions.length ? <ProgressDial value={monthlyPercent} /> : <span>Sin programación</span>}
          </div>
          <div className="home-campaign__next">
            <span className="stat-label">Siguiente paso</span>
            <strong>
              {campaign.next_mission?.title ?? (monthlyMissions.length && monthlyCompleted === monthlyMissions.length ? 'Mes al día' : 'Revisar el plan anual')}
            </strong>
            <div className="row-actions">
              <Link
                to="/app/sst?seccion=ciclo"
                className="button button--primary button--small"
              >
                Ver ciclo
              </Link>
              <Link to="/app/sst/inspecciones" className="button button--ghost button--small">
                Inspeccionar
              </Link>
            </div>
          </div>
        </section>
      )}

      <section className="stats-grid" aria-label="Resumen de la empresa">
        <article className="stat-card">
          <div className="stat-card__head"><span className="stat-label">Sedes</span><SstDomainIcon name="direction" size={20} /></div>
          <strong className="stat-value">
            {sitesLoading ? '—' : sites.length}
          </strong>
          <span className="stat-hint">
            {activeSites} activa{activeSites === 1 ? '' : 's'}
          </span>
        </article>
        <article className="stat-card">
          <div className="stat-card__head"><span className="stat-label">Clase de riesgo</span><SstDomainIcon name="risks" size={20} /></div>
          <strong className="stat-value">
            {settingsLoading ? '—' : company?.risk_level}
          </strong>
          <span className="stat-hint">Nivel asignado por la plataforma</span>
        </article>
        <article className="stat-card">
          <div className="stat-card__head"><span className="stat-label">Colaboradores</span><SstDomainIcon name="people" size={20} /></div>
          <strong className="stat-value">
            {settingsLoading ? '—' : company?.worker_count ?? 0}
          </strong>
          <span className="stat-hint">Personas reportadas</span>
        </article>
        <article className="stat-card stat-card--accent">
          <div className="stat-card__head"><span className="stat-label">Sede principal</span><SstDomainIcon name="operations" size={20} /></div>
          <strong className="stat-value stat-value--text">
            {sitesLoading ? '—' : mainSite?.code ?? 'Sin sede'}
          </strong>
          <span className="stat-hint">{mainSite?.name ?? 'Configura una sede'}</span>
        </article>
      </section>

      {shortcuts.length > 0 && (
        <nav className="dashboard-shortcuts" aria-label="Accesos rápidos de gestión">
          {shortcuts.map((item) => (
            <Link key={item.to} to={item.to} className={`dashboard-shortcut dashboard-shortcut--${item.icon}`}>
              <span className="dashboard-shortcut__icon"><SstDomainIcon name={item.icon} size={22} /></span>
              <span><strong>{item.label}</strong><small>{item.detail}</small></span>
              <span aria-hidden="true">↗</span>
            </Link>
          ))}
        </nav>
      )}
      <div className="dashboard-views" role="group" aria-label="Vistas del resumen">
        {[['company', 'Empresa'], ['sites', 'Sedes'], ['access', 'Accesos']].map(([value, label]) => (
          <button key={value} type="button" aria-pressed={activeView === value} aria-controls="dashboard-view" onClick={() => setActiveView(value)}>{label}</button>
        ))}
      </div>
      <div className="home-dashboard__workspace" id="dashboard-view">
      {activeView === 'company' && (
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
      )}
      {activeView === 'access' && (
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
      )}
      {activeView === 'sites' && (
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
          <Link className="button button--ghost button--small" to="/app/estructura?seccion=sedes">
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
            <Link className="button button--primary" to="/app/estructura?seccion=sedes">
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
      )}
      {activeView === 'company' && (
        <details className="dashboard-message">
          <summary>Mensaje de acceso</summary>
          <p className="table-secondary">Texto visible al iniciar sesión.</p>
          <p>{settings?.login_message || 'La empresa no ha configurado un mensaje.'}</p>
        </details>
      )}
      </div>
    </section>
  );
}
