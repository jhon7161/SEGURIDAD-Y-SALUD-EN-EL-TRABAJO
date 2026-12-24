import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { queryErrorMessage } from '../../lib/api';
import { FullScreenView } from '../../components/FullScreenView';
import { Alert } from '../../components/Alert';
import {
  useGetAreasQuery,
  useGetOrganizationOverviewQuery,
  useGetPositionsQuery,
  useCreatePositionMutation,
  useGetPlantNeedsQuery,
  useUpsertPlantNeedMutation,
  useDeletePlantNeedMutation,
  useGetJobProfilesQuery,
} from '../api/tenantApi';

export function TenantStructurePage() {
  const context = useAppSelector((state) => state.auth.context);
  const { data: areas } = useGetAreasQuery();
  const { data: positions } = useGetPositionsQuery();
  const { data: needs } = useGetPlantNeedsQuery();
  const { data: profiles } = useGetJobProfilesQuery();
  const { data: overview } = useGetOrganizationOverviewQuery();
  const [createPosition] = useCreatePositionMutation();
  const [upsertNeed] = useUpsertPlantNeedMutation();
  const [deleteNeed] = useDeletePlantNeedMutation();


  const [posOpen, setPosOpen] = useState(false);
  const [needOpen, setNeedOpen] = useState(false);
  const [posName, setPosName] = useState('');
  const [posProfile, setPosProfile] = useState('');
  const [needArea, setNeedArea] = useState('');
  const [needPosition, setNeedPosition] = useState('');
  const [needCount, setNeedCount] = useState('1');
  const [error, setError] = useState<string | null>(null);

  const canManage = (context?.permissions.includes('area.create') ?? false) && !context?.read_only;
  const canManagePositions = (context?.permissions.includes('position.manage') ?? false) && !context?.read_only;

  async function handlePosition(e: React.FormEvent) {
    e.preventDefault(); setError(null);
    try { await createPosition({ name: posName, job_profile_id: posProfile || null }).unwrap(); setPosName(''); setPosProfile(''); setPosOpen(false); }
    catch (err) { setError(queryErrorMessage(err, 'No se pudo crear el cargo.')); }
  }
  async function handleNeed(e: React.FormEvent) {
    e.preventDefault(); setError(null);
    try {
      await upsertNeed({ area_id: needArea, position_id: needPosition, required_count: Number(needCount) }).unwrap();
      setNeedOpen(false);
    } catch (err) { setError(queryErrorMessage(err, 'No se pudo guardar la necesidad.')); }
  }

  return (
    <section className="panel panel--module">
      <div className="panel-header">
        <div>
          <span className="module-chip">TH · Talento Humano</span>
          <h2>Estructura organizacional</h2>
          <p>Áreas, cargos y planta de personal requerida.</p>
        </div>
        <div className="page-actions">
          <button className="button button--ghost button--small" onClick={() => setPosOpen(true)} disabled={!canManagePositions}>Nuevo cargo</button>
          <button className="button button--ghost button--small" onClick={() => setNeedOpen(true)} disabled={!canManage}>Definir planta</button>
        </div>
      </div>
      {error && <Alert tone="error" onClose={() => setError(null)}>{error}</Alert>}

      <div className="stats-grid" style={{ padding: '0 16px 16px' }}>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Sedes</span>
          <strong className="stat-value">{overview?.summary.sites ?? 0}</strong>
          <span className="stat-hint">
            {overview?.summary.areas ?? 0} áreas operativas
          </span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Colaboradores activos</span>
          <strong className="stat-value">
            {overview?.summary.employees ?? 0}
          </strong>
          <span className="stat-hint">Distribuidos por sede y área</span>
        </article>
        <article className="stat-card stat-card--accent">
          <span className="stat-label">Responsables de área</span>
          <strong className="stat-value">
            {overview?.summary.managers ?? 0}
          </strong>
          <span className="stat-hint">
            {overview?.summary.areas_without_manager ?? 0} área(s) sin
            responsable
          </span>
        </article>
        <article className="stat-card stat-card--module">
          <span className="stat-label">Cargos</span>
          <strong className="stat-value">
            {(positions?.items ?? []).length}
          </strong>
          <span className="stat-hint">
            {(needs?.items ?? []).reduce(
              (total, item) => total + item.deficit,
              0,
            )}{' '}
            vacantes en planta
          </span>
        </article>
      </div>

      <div className="form-section">
        <div className="form-section-heading">
          <h3>Mapa operativo por sede</h3>
          <p>
            Responsables de área, colaboradores, riesgos, controles y estado de
            EMO por sede.
          </p>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Sede</th>
                <th>Ubicación</th>
                <th>Responsables</th>
                <th>Colaboradores</th>
                <th>Áreas / cargos</th>
                <th>Riesgos</th>
                <th>Controles</th>
                <th>EMO vigente</th>
              </tr>
            </thead>
            <tbody>
              {(overview?.sites ?? []).map((site) => (
                <tr key={site.id}>
                  <td>
                    <div className="table-primary">{site.name}</div>
                    <div className="table-secondary">
                      {site.code}
                      {site.is_main ? ' · Principal' : ''}
                    </div>
                  </td>
                  <td>
                    <div>{site.city ?? 'Sin ciudad'}</div>
                    <div className="table-secondary">
                      {site.department ?? 'Sin departamento'}
                    </div>
                  </td>
                  <td>
                    {site.managers.length > 0
                      ? site.managers.join(', ')
                      : 'Sin responsable asignado'}
                  </td>
                  <td>{site.employees}</td>
                  <td>
                    {site.areas} / {site.positions}
                  </td>
                  <td>
                    {site.risks}
                    {site.high_risks > 0 && (
                      <div className="table-secondary">
                        {site.high_risks} alto riesgo
                      </div>
                    )}
                  </td>
                  <td>
                    {site.implemented_controls}/{site.controls}
                  </td>
                  <td>
                    {site.emo_current}/{site.emo_total}
                  </td>
                </tr>
              ))}
              {(overview?.sites ?? []).length === 0 && (
                <tr>
                  <td colSpan={8} className="table-empty">
                    No hay sedes registradas.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="form-section">
        <div className="form-section-heading">
          <h3>Áreas y responsables</h3>
          <p>
            Carga operativa por área y responsable asignado. Los cargos se
            gestionan desde la ficha 360.
          </p>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Área</th>
                <th>Sede</th>
                <th>Responsable</th>
                <th>Colaboradores</th>
                <th>Cargos</th>
                <th>Riesgos</th>
                <th>Controles</th>
                <th>EMO vigente</th>
              </tr>
            </thead>
            <tbody>
              {(overview?.areas ?? []).map((area) => (
                <tr key={area.id}>
                  <td>
                    <div className="table-primary">{area.name}</div>
                    <div className="table-secondary">
                      {area.code ?? 'Sin código'}
                    </div>
                  </td>
                  <td>{area.site_name}</td>
                  <td>
                    {area.manager_name ?? (
                      <span className="badge badge--self-pending">
                        Sin responsable
                      </span>
                    )}
                  </td>
                  <td>{area.employees}</td>
                  <td>{area.positions}</td>
                  <td>
                    {area.risks}
                    {area.high_risks > 0 && (
                      <div className="table-secondary">
                        {area.high_risks} alto riesgo
                      </div>
                    )}
                  </td>
                  <td>
                    {area.implemented_controls}/{area.controls}
                  </td>
                  <td>
                    {area.emo_current}/{area.emo_total}
                  </td>
                </tr>
              ))}
              {(overview?.areas ?? []).length === 0 && (
                <tr>
                  <td colSpan={8} className="table-empty">
                    No hay áreas registradas.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead><tr><th>Sede</th><th>Área</th><th>Cargo</th><th>Requeridos</th><th>Vinculados</th><th>Déficit</th><th>Acciones</th></tr></thead>
          <tbody>
            {(needs?.items ?? []).map((n) => (
              <tr key={n.id}>
                <td>{n.site_name ?? '—'}</td><td>{n.area_name}</td><td>{n.position_name}</td><td>{n.required_count}</td>
                <td>{n.current_count}</td><td>{n.deficit}</td>
                <td className="table-actions">
                  <button className="button button--ghost button--small" onClick={() => deleteNeed(n.id)} disabled={!canManage}>Eliminar</button>
                </td>
              </tr>
            ))}
            {(needs?.items ?? []).length === 0 && <tr><td colSpan={7} className="table-empty">Sin planta configurada.</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="table-wrap" style={{ marginTop: '1.5rem' }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Cargo</th>
              <th>Perfil de cargo</th>
              <th>Riesgo</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {(positions?.items ?? []).map((position) => (
              <tr key={position.id}>
                <td>
                  <div className="table-primary">{position.name}</div>
                  <div className="table-secondary">
                    {position.code ?? 'Sin código'}
                  </div>
                </td>
                <td>{position.job_profile_name ?? 'Sin perfil'}</td>
                <td>{position.risk_level ?? 'Sin definir'}</td>
                <td>{position.status}</td>
                <td className="table-actions">
                  <Link
                    to={`/app/estructura?seccion=estructura&cargo=${position.id}`}
                    className="button button--primary button--small"
                  >
                    Ficha 360
                  </Link>
                </td>
              </tr>
            ))}
            {(positions?.items ?? []).length === 0 && (
              <tr>
                <td colSpan={5} className="table-empty">
                  No hay cargos creados.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <FullScreenView open={posOpen} title="Nuevo cargo" onClose={() => setPosOpen(false)}>
        <form className="form-section" onSubmit={handlePosition}>
          <label className="field"><span>Nombre</span><input className="input" value={posName} onChange={(e) => setPosName(e.target.value)} required /></label>
          <label className="field"><span>Perfil de cargo (opcional)</span>
            <select className="input" value={posProfile} onChange={(e) => setPosProfile(e.target.value)}>
              <option value="">Sin perfil asociado</option>
              {(profiles ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <div className="form-actions"><button type="button" className="button button--ghost" onClick={() => setPosOpen(false)}>Cancelar</button><button className="button button--primary" type="submit">Crear</button></div>
        </form>
      </FullScreenView>

      <FullScreenView open={needOpen} title="Definir planta" onClose={() => setNeedOpen(false)}>
        <form className="form-section" onSubmit={handleNeed}>
          <label className="field"><span>Área</span>
            <select className="input" value={needArea} onChange={(e) => setNeedArea(e.target.value)} required>
              <option value="">Selecciona…</option>
              {(areas?.items ?? []).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </label>
          <label className="field"><span>Cargo</span>
            <select className="input" value={needPosition} onChange={(e) => setNeedPosition(e.target.value)} required>
              <option value="">Selecciona…</option>
              {(positions?.items ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          {(positions?.items ?? []).length === 0 && (
            <p className="form-note">
              No hay cargos creados. Crea primero un cargo con el botón «Nuevo cargo».
            </p>
          )}
          <label className="field"><span>Cantidad requerida</span><input className="input" type="number" min="0" value={needCount} onChange={(e) => setNeedCount(e.target.value)} required /></label>
          <div className="form-actions"><button type="button" className="button button--ghost" onClick={() => setNeedOpen(false)}>Cancelar</button><button className="button button--primary" type="submit">Guardar</button></div>
        </form>
      </FullScreenView>
    </section>
  );
}
