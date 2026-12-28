import {AnnualReviews} from '../src/features/tenant/sst/AnnualReviews';
import {SstDocumentaryRequirementsView} from "../src/features/tenant/sst/SstDocumentaryRequirementsView";
import { NotificationsPanel } from '../src/features/tenant/NotificationsPanel';
import { SstDashboardAttentionView } from "../src/features/tenant/sst/SstDashboardAttentionView";
import { TenantSociodemographicPage } from '../src/features/tenant/TenantSociodemographicPage';
import { TenantRelocationsPage } from '../src/features/tenant/TenantRelocationsPage';
import { useLocation } from 'react-router-dom';
import { SstAtelPage } from '../src/features/tenant/sst/SstAtelPage';
import { CommitteeIndicators } from '../src/features/tenant/sst/CommitteeIndicators';
import { EmergencyIndicators } from '../src/features/tenant/sst/EmergencyIndicators';
import { TenantEmergencyPage } from '../src/features/tenant/emergency/TenantEmergencyPage';
import { RiesgosPage } from '../src/features/tenant/RiesgosPage';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { BrowserRouter } from 'react-router-dom';
import { tenantApi } from '../src/features/api/tenantApi';
import { supabase } from '../src/lib/supabase';
const account = JSON.parse(sessionStorage.getItem('local-test'));
supabase.auth.getSession = async () => ({
  data: { session: { access_token: 'test-' + account.tenant } },
});
const store = configureStore({
  reducer: {
    auth: () => ({
      context: {
        roles: [],
        tenant_id: account.tenant,
        user_id: 'user-demo',
        permissions: account.grants,
      },
    }),
    tenantApi: tenantApi.reducer,
  },
  middleware: (g) => g().concat(tenantApi.middleware),
});
import { TenantEppPage } from '../src/features/tenant/TenantEppPage';
import { TenantSvePage } from '../src/features/tenant/TenantSvePage';
import { TenantProfesiogramPage } from '../src/features/tenant/TenantProfesiogramPage';
import { SstInspectionsPage } from '../src/features/tenant/sst/SstInspectionsPage';
import { MeasurementsPanel } from '../src/features/tenant/hygiene/MeasurementsPanel';
import { SstDesignPage } from '../src/features/tenant/sst/SstDesignPage';
import { SstImprovementPlan } from '../src/features/tenant/sst/SstImprovementPlan';
function ImprovementFixture() {
  return (
    <SstImprovementPlan
      canManage
      workspace={{ year: 2027, can_edit: true }}
      onChanged={() => {}}
      standardCode="7.1.1"
    />
  );
}
const Screen = [
  TenantEppPage,
  function SveFixture() {
    const location = useLocation();
    return new URLSearchParams(location.search).get('seccion') === 'reubicaciones'
      ? <TenantRelocationsPage />
      : <TenantSvePage />;
  },
  TenantProfesiogramPage,
  SstInspectionsPage,
  MeasurementsPanel,
  SstDesignPage,
  RiesgosPage,
  ImprovementFixture,
  TenantEmergencyPage,
  () => <><EmergencyIndicators year={2027} group="estructura"/><EmergencyIndicators year={2027} group="proceso" annual/><EmergencyIndicators year={2027} group="resultado" month="2027-02"/></>,
  () => <><CommitteeIndicators year={2027} kind="copasst"/><CommitteeIndicators year={2027} group="proceso"/></>,
  SstAtelPage,
  TenantSociodemographicPage,
  () => <SstDashboardAttentionView open year={2026} onClose={()=>{}}/>,
  NotificationsPanel,
  () => <SstDocumentaryRequirementsView open year={2026} items={[]} onClose={()=>{}}/>,
  AnnualReviews,
][+new URLSearchParams(location.search).get('module')];
createRoot(document.getElementById('root')).render(
  <Provider store={store}>
    <BrowserRouter>
      <Screen canManage enabledFactors={['noise']} />
    </BrowserRouter>
  </Provider>,
);
