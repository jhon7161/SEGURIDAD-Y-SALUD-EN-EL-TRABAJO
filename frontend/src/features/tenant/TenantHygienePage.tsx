import type { AreaDraft } from './hygiene/areaData';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { useGetHygieneConfigQuery } from '../api/tenantApi';
import { AreasPanel } from './hygiene/AreasPanel';
import { MeasurementsPanel } from './hygiene/MeasurementsPanel';
import { DosimetryPanel } from './hygiene/DosimetryPanel';
import { DashboardPanel } from './hygiene/DashboardPanel';
import { HygieneSettingsPanel } from './hygiene/HygieneSettingsPanel';

type TabId = 'areas' | 'measurements' | 'dosimetry' | 'dashboard' | 'settings';

export function TenantHygienePage({
  onRisk,
  areasOnly = false,
}: { onRisk?: (draft: AreaDraft) => void; areasOnly?: boolean } = {}) {
  const context = useAppSelector((state) => state.auth.context);
  const [tab, setTab] = useState<TabId>(new URLSearchParams(location.search).get('panel') === 'measurements' ? 'measurements' : 'dashboard');
  const { data: configData } = useGetHygieneConfigQuery();
  const canManage =
    (context?.permissions.includes('sst.manage') ?? false) &&
    !context?.read_only;
  const isCompanyAdmin =
    (context?.roles.includes('company_admin') ?? false) && !context?.read_only;

  const configLoaded = Boolean(configData);
  const enabledFactors = useMemo(() => {
    if (!configLoaded) return ['illumination', 'noise', 'temperature'];
    return (configData?.items ?? [])
      .filter((item) => item.kind === 'environmental' && item.enabled)
      .map((item) => item.code);
  }, [configData, configLoaded]);
  const radiationEnabled = configLoaded
    ? Boolean(
        configData?.items.find(
          (item) => item.code === 'radiation' && item.enabled,
        ),
      )
    : false;

  useEffect(() => {
    if (tab === 'dosimetry' && configLoaded && !radiationEnabled) {
      setTab('dashboard');
    }
  }, [tab, configLoaded, radiationEnabled]);

  const tabs: Array<{ id: TabId; label: string }> = [
    { id: 'areas', label: 'Áreas y evidencia' },
    { id: 'measurements', label: 'Mediciones ambientales' },
    ...(radiationEnabled
      ? [{ id: 'dosimetry' as const, label: 'Dosimetría' }]
      : []),
    { id: 'dashboard', label: 'Tablero y alertas' },
    { id: 'settings', label: 'Configuración' },
  ];

  if (areasOnly)
    return (
      <section className="panel panel--module">
        <div className="panel-header">
          <div>
            <h2>Áreas y cargos</h2>
            <p>
              Abre la ficha integral para consultar la planta y caracterizar
              tareas, exposiciones y recursos por vigencia.
            </p>
          </div>
        </div>
        <AreasPanel
          canManage={canManage}
          radiationEnabled={radiationEnabled}
          onRisk={onRisk}
        />
      </section>
    );
  return (
    <section className="panel panel--module">
      <div className="panel-header">
        <div>
          <span className="module-chip">SST · Higiene</span>
          <h2>Higiene ocupacional y caracterización de áreas</h2>
          <p>
            Evidencia de áreas, mediciones ambientales, dosimetría y alertas
            normativas, configuradas según los riesgos de la empresa.
          </p>
        </div>
        <div className="row-actions">
          <Link
            to="/app/sst?seccion=ciclo"
            className="button button--ghost button--small"
          >
            Volver al Ciclo SG-SST
          </Link>
        </div>
      </div>

      <div className="form-section" style={{ padding: '16px 16px 0' }}>
        <div className="row-actions" style={{ justifyContent: 'flex-start' }}>
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`button button--small ${tab === item.id ? 'button--primary' : 'button--ghost'}`}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'areas' && (
        <AreasPanel
          onRisk={onRisk}
          canManage={canManage}
          radiationEnabled={radiationEnabled}
        />
      )}
      {tab === 'measurements' && (
        <MeasurementsPanel
          canManage={canManage}
          enabledFactors={enabledFactors}
        />
      )}
      {tab === 'dosimetry' && radiationEnabled && (
        <DosimetryPanel canManage={canManage} />
      )}
      {tab === 'dashboard' && (
        <DashboardPanel
          canManage={canManage}
          enabledFactors={enabledFactors}
          radiationEnabled={radiationEnabled}
        />
      )}
      {tab === 'settings' && (
        <HygieneSettingsPanel isCompanyAdmin={isCompanyAdmin} />
      )}
    </section>
  );
}
