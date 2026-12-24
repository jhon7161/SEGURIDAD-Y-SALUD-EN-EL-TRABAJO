import { useState } from 'react';
import { useAppSelector } from '../../app/hooks';
import { queryErrorMessage } from '../../lib/api';
import {
  useGetTenantSitesQuery,
  useUpdateTenantSiteMutation,
  useGetAreasQuery,
  useCreateAreaMutation,
  type SitePlanLimits,
  type TenantSite,
} from '../api/tenantApi';
import { SiteFormDialog } from './SiteFormDialog';
import { FullScreenView } from '../../components/FullScreenView';
import { Alert } from '../../components/Alert';
import { badgeClass, siteStatusLabels } from './labels';

export function TenantSitesPage() {
  const context = useAppSelector((state) => state.auth.context);
  const { data, isLoading, isError } = useGetTenantSitesQuery();
  const { data: areasData } = useGetAreasQuery();
  const [updateSite, { isLoading: updatingMain }] =
    useUpdateTenantSiteMutation();
  const [createArea, { isLoading: creatingArea }] = useCreateAreaMutation();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingSite, setEditingSite] = useState<TenantSite | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [areaOpen, setAreaOpen] = useState(false);
  const [areaForm, setAreaForm] = useState({ site_id: '', name: '' });
  const [areaError, setAreaError] = useState<string | null>(null);
  const [selectedSites, setSelectedSites] = useState<string[]>([]);

  const permissions = context?.permissions ?? [];
  const isCompanyAdmin = Boolean(
    (context?.roles ?? []).includes('company_admin') ||
      context?.platform_admin,
  );
  const canCreate = Boolean(
    isCompanyAdmin &&
      permissions.includes('site.create') &&
      !context?.read_only,
  );
  const canUpdate = Boolean(
    permissions.includes('site.update') && !context?.read_only,
  );
  const canChangeMain = Boolean(canUpdate && context?.tenant_wide);

  const sites = data?.items ?? [];
  const filteredSites = selectedSites.length
    ? sites.filter((site) => selectedSites.includes(site.id))
    : sites;
  const filteredAreas = selectedSites.length
    ? (areasData?.items ?? []).filter((area) =>
        selectedSites.includes(area.site_id),
      )
    : (areasData?.items ?? []);
  const limits: SitePlanLimits | null = data?.limits ?? null;
  const siteLimitReached = Boolean(
    limits && limits.site_count >= limits.max_sites,
  );
  const mainSite = sites.find((site) => site.is_main);

  function openCreate() {
    setEditingSite(null);
    setDialogOpen(true);
  }

  function openEdit(site: TenantSite) {
    setEditingSite(site);
    setDialogOpen(true);
  }

  async function handleCreateArea(event: React.FormEvent) {
    event.preventDefault();
    setAreaError(null);
    try {
      await createArea(areaForm).unwrap();
      setAreaForm({ site_id: '', name: '' });
      setAreaOpen(false);
    } catch (error) {
      setAreaError(queryErrorMessage(error, 'No se pudo crear el área.'));
    }
  }

  async function markAsMain(site: TenantSite) {
    setActionError(null);
    try {
      await updateSite({ id: site.id, body: { is_main: true } }).unwrap();
    } catch (error) {
      setActionError(
        queryErrorMessage(error, 'No se pudo cambiar la sede principal.'),
      );
    }
  }

  return (
    <>
      <div className="page-heading page-heading--row">
        <div>
          <span className="eyebrow">Sedes</span>
          <span className="module-chip">Estructura · Sedes</span>
          <h1>Lugares de operación</h1>
          <p>
            Organiza las sedes de la empresa. Cada colaborador tendrá una sede
            principal y podrá tener sedes adicionales.
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            className="button button--primary"
            onClick={openCreate}
            disabled={siteLimitReached}
            title={
              siteLimitReached
                ? 'La empresa alcanzó el límite de sedes de su plan'
                : undefined
            }
          >
            Nueva sede
          </button>
        )}
      </div>

      {actionError && (
        <p className="alert alert--error" role="alert">
          {actionError}
        </p>
      )}

      <div className="site-filter-bar">
        <span className="site-filter-label">Mostrar sedes:</span>
        <button
          type="button"
          className={`site-filter-chip${selectedSites.length === 0 ? ' site-filter-chip--active' : ''}`}
          onClick={() => setSelectedSites([])}
        >
          Todas
        </button>
        {sites.map((site) => (
          <button
            key={site.id}
            type="button"
            className={`site-filter-chip${selectedSites.includes(site.id) ? ' site-filter-chip--active' : ''}`}
            onClick={() =>
              setSelectedSites((prev) =>
                prev.includes(site.id)
                  ? prev.filter((id) => id !== site.id)
                  : [...prev, site.id],
              )
            }
          >
            {site.name}
          </button>
        ))}
        {selectedSites.length > 0 && (
          <span className="site-filter-count">
            {filteredSites.length} de {sites.length}
          </span>
        )}
      </div>

      {isError && (
        <p className="alert alert--error" role="alert">
          No se pudieron cargar las sedes. Verifica tu conexión e inténtalo de
          nuevo.
        </p>
      )}

      {!isLoading && !isError && sites.length === 0 && (
        <p className="alert alert--success" role="status">
          No hay sedes registradas. Registra la sede principal para continuar.
        </p>
      )}

      <section className="panel" aria-labelledby="sites-title">
        <div className="panel-header">
          <div>
            <h2 id="sites-title">Sedes registradas</h2>
            <p>
              {mainSite
                ? `Sede principal: ${mainSite.name} (${mainSite.code}).`
                : 'La empresa no tiene una sede principal marcada.'}
            </p>
            {limits && (
              <p className="panel-note">
                Plan {limits.plan_name}: {limits.site_count} de{' '}
                {limits.max_sites} sedes. Riesgos permitidos:{' '}
                {limits.allowed_risk_levels.join(', ')}.
              </p>
            )}
          </div>
          <span className="count-pill">
            {filteredSites.length}{' '}
            {filteredSites.length === 1 ? 'sede' : 'sedes'}
          </span>
        </div>

        {isLoading ? (
          <div className="table-loading">
            <span className="spinner" aria-hidden="true" />
            Cargando sedes…
          </div>
        ) : isError ? (
          <div className="empty-state">
            <h3>No se pudo cargar la lista</h3>
            <p>Comprueba tu conexión e inténtalo de nuevo.</p>
          </div>
        ) : filteredSites.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon" aria-hidden="true">
              ⌂
            </span>
            <h3>
              {selectedSites.length
                ? 'No hay sedes seleccionadas'
                : 'No hay sedes registradas'}
            </h3>
            <p>
              {selectedSites.length
                ? 'Selecciona otra sede o pulsa Todas.'
                : 'Registra la sede principal para continuar.'}
            </p>
            {canCreate && !selectedSites.length && (
              <button
                type="button"
                className="button button--primary"
                onClick={openCreate}
              >
                Crear sede
              </button>
            )}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <caption className="sr-only">Sedes de la empresa</caption>
              <thead>
                <tr>
                  <th scope="col">Sede</th>
                  <th scope="col">Ubicación</th>
                  <th scope="col">Riesgo</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Principal</th>
                  <th scope="col" className="table-actions">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredSites.map((site) => (
                  <tr key={site.id}>
                    <td>
                      <div className="table-primary">{site.name}</div>
                      <div className="table-secondary">
                        <span className="site-code">{site.code}</span>
                      </div>
                    </td>
                    <td>
                      <div className="table-primary">
                        {site.city ?? 'Sin ciudad'}
                      </div>
                      <div className="table-secondary">
                        {site.department ?? 'Sin departamento'}
                      </div>
                    </td>
                    <td>
                      <span className="risk-pill">
                        {site.risk_level
                          ? `Riesgo ${site.risk_level}`
                          : 'Hereda'}
                      </span>
                    </td>
                    <td>
                      <span className={badgeClass(site.status)}>
                        {siteStatusLabels[site.status] ?? site.status}
                      </span>
                    </td>
                    <td>
                      {site.is_main ? (
                        <span className="badge badge--active">Principal</span>
                      ) : (
                        <span className="table-secondary">—</span>
                      )}
                    </td>
                    <td className="table-actions">
                      <div className="row-actions">
                        {canUpdate && (
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            onClick={() => openEdit(site)}
                          >
                            Editar
                          </button>
                        )}
                        {canChangeMain && !site.is_main && (
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            onClick={() => void markAsMain(site)}
                            disabled={updatingMain}
                          >
                            Hacer principal
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel" aria-labelledby="areas-title">
        <div className="panel-header">
          <div>
            <span className="module-chip">Estructura · Áreas</span>
            <h2 id="areas-title">Áreas por sede</h2>
            <p>
              Cada área pertenece a una sede. Aquí se crean las áreas y luego se
              les asigna la planta de personal en Estructura TH.
            </p>
          </div>
          {canCreate && (
            <button
              type="button"
              className="button button--primary button--small"
              onClick={() => {
                setAreaForm({ site_id: sites[0]?.id ?? '', name: '' });
                setAreaOpen(true);
              }}
            >
              Nueva área
            </button>
          )}
        </div>
        {filteredAreas.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Sede</th>
                  <th scope="col">Área</th>
                  <th scope="col">Estado</th>
                </tr>
              </thead>
              <tbody>
                {filteredAreas.map((area) => (
                  <tr key={area.id}>
                    <td>{area.site_name ?? '—'}</td>
                    <td>{area.name}</td>
                    <td>{area.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            <p>
              {selectedSites.length
                ? 'Las sedes seleccionadas no tienen áreas creadas.'
                : 'No hay áreas creadas. Crea la primera área de una sede.'}
            </p>
          </div>
        )}
      </section>

      <FullScreenView
        open={areaOpen}
        title="Nueva área"
        eyebrow="Estructura por sede"
        onClose={() => setAreaOpen(false)}
      >
        <form className="form-section" onSubmit={handleCreateArea}>
          {areaError && <Alert tone="error">{areaError}</Alert>}
          <label className="field">
            <span>Sede *</span>
            <select
              className="input"
              value={areaForm.site_id}
              onChange={(event) =>
                setAreaForm({ ...areaForm, site_id: event.target.value })
              }
              required
            >
              <option value="">Selecciona la sede…</option>
              {sites.map((site) => (
                <option key={site.id} value={site.id}>
                  {site.name} ({site.code})
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Nombre del área *</span>
            <input
              className="input"
              value={areaForm.name}
              onChange={(event) =>
                setAreaForm({ ...areaForm, name: event.target.value })
              }
              required
            />
          </label>
          <div className="form-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={() => setAreaOpen(false)}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="button button--primary"
              disabled={creatingArea}
            >
              {creatingArea ? 'Creando…' : 'Crear área'}
            </button>
          </div>
        </form>
      </FullScreenView>

      <SiteFormDialog
        open={dialogOpen}
        site={editingSite}
        limits={limits}
        onClose={() => setDialogOpen(false)}
      />
    </>
  );
}
