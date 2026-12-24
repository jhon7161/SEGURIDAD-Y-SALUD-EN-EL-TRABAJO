import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { queryErrorMessage } from '../../lib/api';
import { Alert } from '../../components/Alert';
import { FullScreenView } from '../../components/FullScreenView';
import {
  useApplySstActivityProfileMutation,
  useCreateSstCriticalActivityMutation,
  useDeleteSstCriticalActivityMutation,
  useGetSstCriticalActivitiesQuery,
  useGetSstEconomicActivitiesQuery,
  useGetSstEconomicActivityQuery,
  useUpdateSstEconomicActivityMutation,
  useUpdateSstSiteEconomicActivityMutation,
  type ApplySstActivityProfileResponse,
  type SstEconomicActivity,
  type SstRiskLevel,
  type SstTenantActivitySite,
  type UpdateSstTenantActivityInput,
} from '../api/tenantApi';

const RISK_LABELS: Record<SstRiskLevel, string> = {
  I: 'Riesgo I',
  II: 'Riesgo II',
  III: 'Riesgo III',
  IV: 'Riesgo IV',
  V: 'Riesgo V',
};

const RISK_CLASSES: Record<SstRiskLevel, string> = {
  I: 'badge badge--active',
  II: 'badge badge--active',
  III: 'badge badge--pending',
  IV: 'badge badge--self-partial',
  V: 'badge badge--rejected',
};

const SOURCE_LABELS: Record<string, string> = {
  activity: 'Actividad económica',
  override: 'Ajuste manual',
  legacy: 'Riesgo registrado',
  site: 'Riesgo de la sede',
  tenant: 'Riesgo de la empresa',
  manual: 'Manual',
};

function riskBadge(risk: SstRiskLevel | null | undefined) {
  if (!risk) return <span className="badge badge--none">Sin riesgo</span>;
  return (
    <span className={RISK_CLASSES[risk]}>
      {RISK_LABELS[risk]}
    </span>
  );
}

function frequencyLabel(frequency: string): string {
  switch (frequency) {
    case 'monthly':
      return 'Mensual';
    case 'quarterly':
      return 'Trimestral';
    case 'semiannual':
      return 'Semestral';
    case 'annual':
      return 'Anual';
    case 'per_event':
      return 'Por evento';
    default:
      return 'Por definir';
  }
}

function activityLabel(activity: SstEconomicActivity | null | undefined) {
  if (!activity) return null;
  return (
    <>
      <div className="table-primary">
        {activity.code} · {activity.risk_level}
      </div>
      <div className="table-secondary">{activity.description}</div>
    </>
  );
}

export function TenantEconomicActivityPage() {
  const context = useAppSelector((state) => state.auth.context);
  const canManage =
    context?.permissions.includes('sst.manage') ?? false;

  const activityQuery = useGetSstEconomicActivityQuery();
  const criticalQuery = useGetSstCriticalActivitiesQuery();
  const [updateActivity, updateState] = useUpdateSstEconomicActivityMutation();
  const [updateSite, updateSiteState] =
    useUpdateSstSiteEconomicActivityMutation();
  const [applyProfile, applyState] = useApplySstActivityProfileMutation();
  const [createCritical, createCriticalState] =
    useCreateSstCriticalActivityMutation();
  const [deleteCritical] = useDeleteSstCriticalActivityMutation();

  const data = activityQuery.data;
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState<SstRiskLevel | ''>('');
  const [sectionFilter, setSectionFilter] = useState('');
  const [siteSearch, setSiteSearch] = useState('');
  const [selectedSite, setSelectedSite] = useState<SstTenantActivitySite | null>(
    null,
  );
  const [siteActivityCode, setSiteActivityCode] = useState<string | null>(null);
  const [siteRiskOverride, setSiteRiskOverride] = useState<SstRiskLevel | ''>('');
  const [siteRiskReason, setSiteRiskReason] = useState('');
  const [criticalCode, setCriticalCode] = useState('');
  const [criticalSite, setCriticalSite] = useState('');
  const [criticalNotes, setCriticalNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedActivities, setSelectedActivities] = useState<
    Record<string, SstEconomicActivity>
  >({});
  const [applySiteId, setApplySiteId] = useState('');
  const [applyResult, setApplyResult] =
    useState<ApplySstActivityProfileResponse | null>(null);

  const [draft, setDraft] = useState<UpdateSstTenantActivityInput>({
    main_activity_code: null,
    use_activity_risk: true,
    risk_override: null,
    risk_override_reason: null,
    force_full_set_on_critical: false,
    secondary_activity_codes: [],
    sites: [],
  });

  useEffect(() => {
    if (!data) return;
    setDraft((current) => ({
      ...current,
      main_activity_code: data.settings.main_activity_code,
      use_activity_risk: data.settings.use_activity_risk,
      risk_override: data.settings.risk_override,
      risk_override_reason: data.settings.risk_override_reason,
      force_full_set_on_critical:
        data.settings.force_full_set_on_critical,
      secondary_activity_codes: data.secondary_activities.map(
        (activity) => activity.code,
      ),
      sites: data.sites.map((site) => ({
        site_id: site.id,
        activity_code: site.activity_code,
        risk_override: site.risk_override,
        risk_override_reason: site.risk_override_reason,
      })),
    }));
  }, [data]);

  const searchEnabled =
    search.trim().length >= 2 || Boolean(riskFilter) || Boolean(sectionFilter);

  const searchQuery = useGetSstEconomicActivitiesQuery(
    {
      search: search.trim() || undefined,
      risk: riskFilter || undefined,
      section: sectionFilter || undefined,
      page_size: 10,
    },
    { skip: !searchEnabled },
  );

  const siteSearchQuery = useGetSstEconomicActivitiesQuery(
    {
      search: siteSearch.trim() || undefined,
      page_size: 8,
    },
    { skip: siteSearch.trim().length < 2 },
  );

  const secondaryActivities = useMemo(
    () =>
      (draft.secondary_activity_codes ?? [])
        .map(
          (code) =>
            data?.secondary_activities.find((item) => item.code === code) ??
            selectedActivities[code],
        )
        .filter((item): item is SstEconomicActivity => Boolean(item)),
    [
      data?.secondary_activities,
      draft.secondary_activity_codes,
      selectedActivities,
    ],
  );

  const mainActivity = useMemo(() => {
    const code = draft.main_activity_code;
    if (!code) return data?.main_activity ?? null;
    if (data?.main_activity?.code === code) return data.main_activity;
    return selectedActivities[code] ?? data?.main_activity ?? null;
  }, [data?.main_activity, draft.main_activity_code, selectedActivities]);

  function handleUseAsMain(code: string) {
    const activity =
      searchQuery.data?.items.find((item) => item.code === code) ??
      data?.main_activity ??
      data?.secondary_activities.find((item) => item.code === code);
    if (activity) {
      setSelectedActivities((current) => ({ ...current, [code]: activity }));
    }
    setDraft((current) => ({
      ...current,
      main_activity_code: code,
      secondary_activity_codes: (current.secondary_activity_codes ?? []).filter(
        (item) => item !== code,
      ),
    }));
    setNotice('Actividad seleccionada. Guarda la configuración para aplicarla.');
    setError(null);
  }

  function handleAddSecondary(code: string) {
    const activity = searchQuery.data?.items.find(
      (item) => item.code === code,
    );
    if (activity) {
      setSelectedActivities((current) => ({ ...current, [code]: activity }));
    }
    setDraft((current) => {
      if (current.main_activity_code === code) return current;
      const currentCodes = current.secondary_activity_codes ?? [];
      if (currentCodes.includes(code)) return current;
      return {
        ...current,
        secondary_activity_codes: [...currentCodes, code],
      };
    });
    setNotice('Actividad secundaria agregada. Guarda la configuración para aplicarla.');
    setError(null);
  }

  function handleRemoveSecondary(code: string) {
    setDraft((current) => ({
      ...current,
      secondary_activity_codes: (current.secondary_activity_codes ?? []).filter(
        (item) => item !== code,
      ),
    }));
  }

  async function handleSave() {
    setError(null);
    setNotice(null);
    if (
      draft.risk_override &&
      (!draft.risk_override_reason ||
        draft.risk_override_reason.trim().length < 10)
    ) {
      setError('Escribe el motivo del ajuste de riesgo (mínimo 10 caracteres).');
      return;
    }
    try {
      await updateActivity({
        ...draft,
        sites: data?.sites.map((site) => ({
          site_id: site.id,
          activity_code: site.activity_code,
          risk_override: site.risk_override,
          risk_override_reason: site.risk_override_reason,
        })) ?? [],
      }).unwrap();
      setNotice('Configuración de actividad guardada y perfil SST recalculado.');
    } catch (err) {
      setError(
        queryErrorMessage(
          err,
          'No se pudo guardar la actividad económica.',
        ),
      );
    }
  }

  function openSite(site: SstTenantActivitySite) {
    setSelectedSite(site);
    setSiteActivityCode(site.activity_code);
    setSiteRiskOverride(site.risk_override ?? '');
    setSiteRiskReason(site.risk_override_reason ?? '');
    setSiteSearch('');
    setError(null);
  }

  async function handleSaveSite() {
    if (!selectedSite) return;
    setError(null);
    setNotice(null);
    if (
      siteRiskOverride &&
      siteRiskReason.trim().length < 10
    ) {
      setError('Escribe el motivo del ajuste de riesgo de la sede.');
      return;
    }
    try {
      await updateSite({
        siteId: selectedSite.id,
        body: {
          activity_code: siteActivityCode,
          risk_override: siteRiskOverride || null,
          risk_override_reason: siteRiskReason || null,
        },
      }).unwrap();
      setSelectedSite(null);
      setNotice('Actividad de la sede actualizada.');
    } catch (err) {
      setError(
        queryErrorMessage(err, 'No se pudo actualizar la actividad de la sede.'),
      );
    }
  }

  async function handleAddCritical() {
    if (!criticalCode) {
      setError('Selecciona una actividad crítica.');
      return;
    }
    setError(null);
    setNotice(null);
    try {
      await createCritical({
        activity_code: criticalCode,
        site_id: criticalSite || null,
        notes: criticalNotes || null,
      }).unwrap();
      setCriticalCode('');
      setCriticalSite('');
      setCriticalNotes('');
      setNotice('Actividad crítica registrada y set SST recalculado.');
    } catch (err) {
      setError(
        queryErrorMessage(err, 'No se pudo registrar la actividad crítica.'),
      );
    }
  }

  async function handleApplyProfile() {
    setError(null);
    setNotice(null);
    setApplyResult(null);
    try {
      const result = await applyProfile({
        site_id: applySiteId || null,
      }).unwrap();
      setApplyResult(result);
      await Promise.all([criticalQuery.refetch(), activityQuery.refetch()]);
    } catch (err) {
      setError(
        queryErrorMessage(
          err,
          'No se pudieron cargar las actividades críticas del perfil.',
        ),
      );
    }
  }

  async function handleDeleteCritical(id: string) {
    setError(null);
    try {
      await deleteCritical(id).unwrap();
      setNotice('Actividad crítica retirada.');
    } catch (err) {
      setError(
        queryErrorMessage(err, 'No se pudo retirar la actividad crítica.'),
      );
    }
  }

  const catalog = criticalQuery.data?.catalog ?? data?.critical_catalog ?? [];
  const registered =
    criticalQuery.data?.registered ?? data?.critical_activities ?? [];

  return (
    <section className="panel panel--module">
      <div className="panel-header">
        <div>
          <span className="module-chip">SST · Actividad económica</span>
          <h2>Actividad económica y adaptación SST</h2>
          <p>
            Selecciona la actividad CIIU de la empresa y de cada sede. El
            sistema resuelve el riesgo con la tabla oficial del Decreto 768 de
            2022 y adapta peligros, EPP, EMO y estándares prioritarios.
          </p>
        </div>
        <div className="row-actions">
          <Link
            to="/app/sst?seccion=mapa"
            className="button button--ghost button--small"
          >
            Ver mapa PHVA
          </Link>
        </div>
      </div>

      {error && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        </div>
      )}
      {notice && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="success" onClose={() => setNotice(null)}>
            {notice}
          </Alert>
        </div>
      )}
      {activityQuery.isError && (
        <div style={{ padding: '0 16px 12px' }}>
          <Alert tone="error">
            {queryErrorMessage(
              activityQuery.error,
              'No se pudo cargar la actividad económica.',
            )}
          </Alert>
        </div>
      )}

      {activityQuery.isLoading && (
        <div style={{ padding: '0 16px 16px' }}>Cargando actividad…</div>
      )}

      {data && (
        <>
          <div className="stats-grid" style={{ padding: '0 16px 16px' }}>
            <article className="stat-card">
              <span className="stat-label">Actividad principal</span>
              <strong className="stat-value">
                {data.main_activity?.code ?? 'Sin configurar'}
              </strong>
              <span className="stat-caption">
                {data.main_activity
                  ? data.main_activity.class_name
                  : 'Selecciona una actividad CIIU'}
              </span>
            </article>
            <article className="stat-card">
              <span className="stat-label">Riesgo efectivo</span>
              <strong className="stat-value">
                {riskBadge(data.risk.level)}
              </strong>
              <span className="stat-caption">
                {SOURCE_LABELS[data.risk.source] ?? data.risk.source}
              </span>
            </article>
            <article className="stat-card">
              <span className="stat-label">Set SST</span>
              <strong className="stat-value">{data.standard_set.label}</strong>
              <span className="stat-caption">
                {data.profile?.name ?? 'Perfil pendiente'}
              </span>
            </article>
            <article className="stat-card stat-card--accent">
              <span className="stat-label">Actividades críticas</span>
              <strong className="stat-value">
                {data.critical_activities.filter((item) => item.is_active).length}
              </strong>
              <span className="stat-caption">
                {data.critical_activities.length} registradas
              </span>
            </article>
          </div>

          {data.profile_pending && (
            <div style={{ padding: '0 16px 12px' }}>
              <Alert tone="warning">
                La actividad no tiene un perfil sectorial específico. El set SST
                sigue calculándose con el riesgo y los trabajadores; configura un
                perfil si necesitas sugerencias de peligros, EPP o EMO.
              </Alert>
            </div>
          )}

          <div className="split-grid" style={{ padding: '0 16px 16px' }}>
            <section className="panel panel--nested">
              <div className="panel-header">
                <div>
                  <h3>Actividad principal</h3>
                  <p>{data.risk.rationale}</p>
                </div>
              </div>
              {mainActivity ? (
                <div className="stack">
                  <div className="table-primary">
                    {mainActivity.code} · {mainActivity.class_name}
                  </div>
                  <p>{mainActivity.description}</p>
                  <div className="row-actions">
                    {riskBadge(mainActivity.risk_level)}
                    <span className="badge badge--custom">
                      {mainActivity.section_code} · {mainActivity.section_name}
                    </span>
                  </div>
                </div>
              ) : (
                <Alert tone="warning">
                  Todavía no hay actividad principal. Busca la actividad del RUT
                  y selecciónala.
                </Alert>
              )}

              <div className="form-grid form-grid--two" style={{ marginTop: 16 }}>
                <label className="field">
                  <span>Usar riesgo de la actividad</span>
                  <select
                    className="input select"
                    value={draft.use_activity_risk ? 'true' : 'false'}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        use_activity_risk: event.target.value === 'true',
                      }))
                    }
                  >
                    <option value="true">Sí, derivar de la actividad</option>
                    <option value="false">No, mantener riesgo actual</option>
                  </select>
                </label>
                <label className="field">
                  <span>Ajuste manual de riesgo</span>
                  <select
                    className="input select"
                    value={draft.risk_override ?? ''}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        risk_override:
                          (event.target.value as SstRiskLevel) || null,
                      }))
                    }
                  >
                    <option value="">Sin ajuste</option>
                    {(['I', 'II', 'III', 'IV', 'V'] as SstRiskLevel[]).map(
                      (risk) => (
                        <option key={risk} value={risk}>
                          {RISK_LABELS[risk]}
                        </option>
                      ),
                    )}
                  </select>
                </label>
                <label className="field field--span-2">
                  <span>Motivo del ajuste manual</span>
                  <input
                    className="input"
                    value={draft.risk_override_reason ?? ''}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        risk_override_reason: event.target.value,
                      }))
                    }
                    placeholder="Ej.: clasificación de la ARL o riesgo de la sede"
                  />
                </label>
                <label className="field">
                  <span>Set completo por actividad crítica</span>
                  <select
                    className="input select"
                    value={
                      draft.force_full_set_on_critical ? 'true' : 'false'
                    }
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        force_full_set_on_critical:
                          event.target.value === 'true',
                      }))
                    }
                  >
                    <option value="false">
                      Mantener el set por trabajadores y riesgo (recomendado)
                    </option>
                    <option value="true">
                      Ampliar a 60 si hay actividad crítica (opcional)
                    </option>
                  </select>
                </label>
                <div className="field">
                  <span>&nbsp;</span>
                  <button
                    type="button"
                    className="button button--primary"
                    onClick={() => void handleSave()}
                    disabled={!canManage || updateState.isLoading}
                  >
                    {updateState.isLoading
                      ? 'Guardando…'
                      : 'Guardar configuración'}
                  </button>
                </div>
              </div>

              {secondaryActivities.length > 0 && (
                <div style={{ marginTop: 16 }}>
                  <h4>Actividades secundarias</h4>
                  <div className="row-actions">
                    {secondaryActivities.map((activity) => (
                      <span key={activity.code} className="badge badge--custom">
                        {activity.code} · {activity.risk_level}
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={() => handleRemoveSecondary(activity.code)}
                          aria-label={`Quitar ${activity.code}`}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </section>

            <section className="panel panel--nested">
              <div className="panel-header">
                <div>
                  <h3>Buscar actividad CIIU</h3>
                  <p>
                    Busca por código, clase CIIU o texto. La tabla oficial tiene
                    1.104 actividades.
                  </p>
                </div>
              </div>
              <div className="form-grid form-grid--three">
                <label className="field field--span-2">
                  <span>Búsqueda</span>
                  <input
                    className="input"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Ej.: 8610, hospital, construcción"
                  />
                </label>
                <label className="field">
                  <span>Riesgo</span>
                  <select
                    className="input select"
                    value={riskFilter}
                    onChange={(event) =>
                      setRiskFilter(event.target.value as SstRiskLevel | '')
                    }
                  >
                    <option value="">Todos</option>
                    {(['I', 'II', 'III', 'IV', 'V'] as SstRiskLevel[]).map(
                      (risk) => (
                        <option key={risk} value={risk}>
                          {RISK_LABELS[risk]}
                        </option>
                      ),
                    )}
                  </select>
                </label>
                <label className="field">
                  <span>Sección</span>
                  <input
                    className="input"
                    maxLength={1}
                    value={sectionFilter}
                    onChange={(event) =>
                      setSectionFilter(event.target.value.toUpperCase())
                    }
                    placeholder="A–U"
                  />
                </label>
              </div>

              {!searchEnabled && (
                <p className="muted">
                  Escribe al menos 2 caracteres o selecciona un filtro para
                  buscar.
                </p>
              )}
              {searchQuery.isFetching && <p>Buscando…</p>}
              {searchQuery.data && searchQuery.data.items.length === 0 && (
                <p>No se encontraron actividades con esos criterios.</p>
              )}
              {searchQuery.data && searchQuery.data.items.length > 0 && (
                <div className="table-wrap" tabIndex={0}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Actividad</th>
                        <th>Riesgo</th>
                        <th>Sección</th>
                        <th>Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {searchQuery.data.items.map((activity) => (
                        <tr key={activity.code}>
                          <td>{activityLabel(activity)}</td>
                          <td>{riskBadge(activity.risk_level)}</td>
                          <td>
                            {activity.section_code} ·{' '}
                            {activity.division_name}
                          </td>
                          <td>
                            <div className="row-actions">
                              <button
                                type="button"
                                className="button button--primary button--small"
                                onClick={() => handleUseAsMain(activity.code)}
                                disabled={!canManage}
                              >
                                Usar como principal
                              </button>
                              <button
                                type="button"
                                className="button button--ghost button--small"
                                onClick={() => handleAddSecondary(activity.code)}
                                disabled={!canManage}
                              >
                                Agregar secundaria
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>

          <section className="panel panel--nested" style={{ margin: '0 16px 16px' }}>
            <div className="panel-header">
              <div>
                <h3>Perfil sugerido: {data.profile?.name ?? 'Sin perfil'}</h3>
                <p>
                  {data.profile?.description ??
                    'Selecciona una actividad con perfil para ver sugerencias.'}
                </p>
                {data.profile && (
                  <p className="muted">{data.profile.source}</p>
                )}
                <p className="table-secondary">
                  Set legal aplicable: <strong>{data.standard_set.label}</strong>.{' '}
                  {data.risk.rationale}
                </p>
              </div>
            </div>

            {data.profile && (
              <div className="profile-apply">
                <div>
                  <h4>Cargar el plan sugerido del perfil</h4>
                  <p className="table-secondary">
                    Se cargan las actividades críticas del perfil en toda la
                    empresa o en una sede. El set legal no cambia: esta empresa
                    mantiene <strong>{data.standard_set.label}</strong> (
                    {data.standard_set.count} estándares).
                  </p>
                </div>
                <div className="profile-apply__actions">
                  <label className="field field--compact">
                    <span>Aplicar a</span>
                    <select
                      className="input"
                      value={applySiteId}
                      disabled={applyState.isLoading}
                      onChange={(event) => setApplySiteId(event.target.value)}
                    >
                      <option value="">Toda la empresa</option>
                      {data.sites.map((site) => (
                        <option key={site.id} value={site.id}>
                          {site.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    className="button button--primary button--small"
                    disabled={!canManage || applyState.isLoading}
                    onClick={() => void handleApplyProfile()}
                  >
                    {applyState.isLoading
                      ? 'Cargando…'
                      : 'Cargar actividades críticas'}
                  </button>
                </div>
              </div>
            )}

            {applyResult && (
              <Alert tone="success" onClose={() => setApplyResult(null)}>
                {applyResult.total === 0
                  ? 'El perfil sectorial no tiene actividades críticas configuradas.'
                  : applyResult.inserted > 0
                    ? `Se cargaron ${applyResult.inserted} actividad(es) crítica(s) desde el perfil.${applyResult.skipped > 0 ? ` ${applyResult.skipped} ya estaban registradas.` : ''}`
                    : `Las ${applyResult.total} actividades críticas del perfil ya estaban registradas para este alcance.`}
              </Alert>
            )}
            {applyResult && applyResult.outside_set.length > 0 && (
              <Alert tone="warning">
                El perfil sugiere estándares fuera del set legal (
                {applyResult.outside_set.join(', ')}). No se cargan
                automáticamente para no convertir esta empresa en un set de 60.
              </Alert>
            )}
            {applyResult?.set_preserved && (
              <Alert tone="info">
                Se mantuvo el set legal de{' '}
                {applyResult.applicable_standard_count} estándares. Las
                actividades críticas no amplían el set automáticamente; si
                necesitas 60, actívalo en la configuración de actividad
                económica.
              </Alert>
            )}
            {applyResult && applyResult.missing_epp.length > 0 && (
              <Alert tone="info">
                EPP del perfil pendiente de configurar en el catálogo:{' '}
                {applyResult.missing_epp.join(', ')}.
              </Alert>
            )}

            {data.profile && (
              <div className="split-grid">
                <div>
                  <h4>Peligros prioritarios</h4>
                  <div className="row-actions">
                    {data.profile.hazards.map((hazard) => (
                      <span
                        key={hazard.code}
                        className={
                          hazard.is_primary
                            ? 'badge badge--rejected'
                            : 'badge badge--custom'
                        }
                        title={hazard.notes ?? undefined}
                      >
                        {hazard.code} · {hazard.name}
                      </span>
                    ))}
                  </div>
                  <h4 style={{ marginTop: 16 }}>EPP sugerido</h4>
                  <div className="row-actions">
                    {data.profile.epp.map((item) => (
                      <span
                        key={item.code}
                        className={
                          item.configured
                            ? 'badge badge--active'
                            : 'badge badge--pending'
                        }
                        title={item.configured ? undefined : 'No configurado en el catálogo de la empresa'}
                      >
                        {item.name}
                      </span>
                    ))}
                  </div>
                  <h4 style={{ marginTop: 16 }}>Exámenes médicos</h4>
                  <div className="row-actions">
                    {data.profile.exams.map((exam) => (
                      <span key={exam.code} className="badge badge--custom">
                        {exam.name}
                        {exam.frequency_months
                          ? ` · cada ${exam.frequency_months} meses`
                          : ''}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <h4>Actividades críticas sugeridas</h4>
                  <div className="row-actions">
                    {data.profile.critical_activities.map((activity) => (
                      <span key={activity.code} className="badge badge--sst">
                        {activity.name} · {frequencyLabel(activity.frequency)}
                      </span>
                    ))}
                  </div>
                  <h4 style={{ marginTop: 16 }}>Estándares prioritarios</h4>
                  <div className="table-wrap" tabIndex={0}>
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Código</th>
                          <th>Estándar</th>
                          <th>Ciclo</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.profile.standards.map((standard) => (
                          <tr key={standard.code}>
                            <td>{standard.code}</td>
                            <td>{standard.title}</td>
                            <td>{standard.cycle}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            <div className="row-actions" style={{ marginTop: 16 }}>
              <Link to="/app/sst/riesgos" className="button button--ghost button--small">
                Ir a matriz de riesgos
              </Link>
              <Link to="/app/sst/operacion/epp" className="button button--ghost button--small">
                Ir a EPP
              </Link>
              <Link to="/app/sst/salud?seccion=emo" className="button button--ghost button--small">
                Ir a EMO
              </Link>
              <Link to="/app/sst/riesgos?seccion=higiene" className="button button--ghost button--small">
                Ir a higiene
              </Link>
            </div>
          </section>

          <section className="panel panel--nested" style={{ margin: '0 16px 16px' }}>
            <div className="panel-header">
              <div>
                <h3>Sedes y riesgo</h3>
                <p>
                  Cada sede puede tener una actividad y un riesgo distintos. Si
                  no tiene actividad, hereda la empresa.
                </p>
              </div>
            </div>
            <div className="table-wrap" tabIndex={0}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Sede</th>
                    <th>Actividad</th>
                    <th>Riesgo efectivo</th>
                    <th>Origen</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {data.sites.map((site) => (
                    <tr key={site.id}>
                      <td>
                        <div className="table-primary">{site.name}</div>
                        <div className="table-secondary">{site.code}</div>
                      </td>
                      <td>
                        {site.activity_code ? (
                          <>
                            <div className="table-primary">
                              {site.activity_code}
                            </div>
                            <div className="table-secondary">
                              {site.activity_description}
                            </div>
                          </>
                        ) : (
                          <span className="muted">Hereda la empresa</span>
                        )}
                      </td>
                      <td>{riskBadge(site.effective_risk)}</td>
                      <td>{SOURCE_LABELS[site.risk_source] ?? site.risk_source}</td>
                      <td>
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={() => openSite(site)}
                          disabled={!canManage}
                        >
                          Configurar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel panel--nested" style={{ margin: '0 16px 16px' }}>
            <div className="panel-header">
              <div>
                <span className="module-chip">SST · 1.1.4</span>
                <h3>Contrato ARL de la empresa</h3>
                <p>
                  El contrato, los cambios y la evidencia se gestionan en
                  Afiliaciones y en el estándar 1.1.4, que comparten la misma
                  fuente de verdad.
                </p>
              </div>
              <Link
                to="/app/sst?seccion=estandares&estandar=1.1.4&tab=registro#arl"
                className="button button--primary button--small"
              >
                Gestionar contrato ARL
              </Link>
            </div>
          </section>

          <section className="panel panel--nested" style={{ margin: '0 16px 16px' }}>
            <div className="panel-header">
              <div>
                <h3>Actividades críticas de la empresa</h3>
                <p>
                  Sugieren mediciones periódicas y alimentan el módulo de alto
                  riesgo. No amplían el set legal por sí solas; la ampliación a
                  60 es una decisión manual.
                </p>
              </div>
            </div>

            {canManage && (
              <div className="form-grid form-grid--three" style={{ marginBottom: 16 }}>
                <label className="field">
                  <span>Actividad crítica</span>
                  <select
                    className="input select"
                    value={criticalCode}
                    onChange={(event) => setCriticalCode(event.target.value)}
                  >
                    <option value="">Selecciona</option>
                    {catalog.map((item) => (
                      <option key={item.code} value={item.code}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Sede (opcional)</span>
                  <select
                    className="input select"
                    value={criticalSite}
                    onChange={(event) => setCriticalSite(event.target.value)}
                  >
                    <option value="">Toda la empresa</option>
                    {data.sites.map((site) => (
                      <option key={site.id} value={site.id}>
                        {site.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Notas</span>
                  <input
                    className="input"
                    value={criticalNotes}
                    onChange={(event) => setCriticalNotes(event.target.value)}
                    placeholder="Ej.: dosimetría mensual"
                  />
                </label>
                <div className="field">
                  <span>&nbsp;</span>
                  <button
                    type="button"
                    className="button button--primary"
                    onClick={() => void handleAddCritical()}
                    disabled={createCriticalState.isLoading}
                  >
                    {createCriticalState.isLoading
                      ? 'Registrando…'
                      : 'Registrar actividad'}
                  </button>
                </div>
              </div>
            )}

            <div className="table-wrap" tabIndex={0}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Actividad</th>
                    <th>Medición</th>
                    <th>Sede</th>
                    <th>Origen</th>
                    <th>Estado</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {registered.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <div className="table-primary">{item.name}</div>
                        <div className="table-secondary">{item.activity_code}</div>
                      </td>
                      <td>
                        <div>{item.measurement_type ?? 'Sin configurar'}</div>
                        <div className="table-secondary">
                          {frequencyLabel(item.frequency)}
                          {item.unit ? ` · ${item.unit}` : ''}
                        </div>
                      </td>
                      <td>{item.site_name ?? 'Toda la empresa'}</td>
                      <td>{item.source === 'profile' ? 'Perfil' : 'Manual'}</td>
                      <td>
                        <span
                          className={
                            item.is_active
                              ? 'badge badge--active'
                              : 'badge badge--none'
                          }
                        >
                          {item.is_active ? 'Activa' : 'Retirada'}
                        </span>
                      </td>
                      <td>
                        {canManage && item.is_active && (
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            onClick={() => void handleDeleteCritical(item.id)}
                          >
                            Retirar
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {registered.length === 0 && (
                    <tr>
                      <td colSpan={6} className="table-empty">
                        No hay actividades críticas registradas.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      <FullScreenView
        open={Boolean(selectedSite)}
        title="Configurar sede"
        eyebrow="Actividad económica"
        onClose={() => setSelectedSite(null)}
      >
        {selectedSite && (
          <>
              <p>
                <strong>{selectedSite.name}</strong> · riesgo actual{' '}
                {riskBadge(selectedSite.effective_risk)}
              </p>
              <label className="field">
                <span>Buscar actividad para la sede</span>
                <input
                  className="input"
                  value={siteSearch}
                  onChange={(event) => setSiteSearch(event.target.value)}
                  placeholder="Código o texto de la actividad"
                />
              </label>
              {siteSearchQuery.data && siteSearchQuery.data.items.length > 0 && (
                <div className="table-wrap" tabIndex={0} style={{ maxHeight: 260, overflow: 'auto' }}>
                  <table className="data-table">
                    <tbody>
                      {siteSearchQuery.data.items.map((activity) => (
                        <tr key={activity.code}>
                          <td>{activityLabel(activity)}</td>
                          <td>{riskBadge(activity.risk_level)}</td>
                          <td>
                            <button
                              type="button"
                              className="button button--primary button--small"
                              onClick={() => {
                                setSiteActivityCode(activity.code);
                                setSiteSearch('');
                              }}
                            >
                              Usar
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="muted">
                Actividad seleccionada: {siteActivityCode ?? 'Hereda la empresa'}
              </p>
              <div className="form-grid form-grid--two">
                <label className="field">
                  <span>Ajuste manual de riesgo de la sede</span>
                  <select
                    className="input select"
                    value={siteRiskOverride}
                    onChange={(event) =>
                      setSiteRiskOverride(
                        event.target.value as SstRiskLevel | '',
                      )
                    }
                  >
                    <option value="">Sin ajuste</option>
                    {(['I', 'II', 'III', 'IV', 'V'] as SstRiskLevel[]).map(
                      (risk) => (
                        <option key={risk} value={risk}>
                          {RISK_LABELS[risk]}
                        </option>
                      ),
                    )}
                  </select>
                </label>
                <label className="field">
                  <span>Motivo del ajuste</span>
                  <input
                    className="input"
                    value={siteRiskReason}
                    onChange={(event) => setSiteRiskReason(event.target.value)}
                  />
                </label>
              </div>
              <div className="row-actions" style={{ marginTop: 16 }}>
                <button
                  type="button"
                  className="button button--ghost"
                  onClick={() => {
                    setSiteActivityCode(null);
                    setSiteRiskOverride('');
                    setSiteRiskReason('');
                  }}
                  disabled={!canManage}
                >
                  Quitar actividad de la sede
                </button>
                <button
                  type="button"
                  className="button button--primary"
                  onClick={() => void handleSaveSite()}
                  disabled={!canManage || updateSiteState.isLoading}
                >
                  {updateSiteState.isLoading ? 'Guardando…' : 'Guardar sede'}
                </button>
              </div>
          </>
        )}
      </FullScreenView>
    </section>
  );
}
