import { SstEpidemiologicalNav } from '../src/features/tenant/sst/SstEpidemiologicalNav';
import { TenantEppPage } from '../src/features/tenant/TenantEppPage';
import '../src/index.css';
import '../src/styles/manga-theme.css';
import '../src/features/compliance/compliance.css';
import '../src/styles/modern-theme.css';
import '../src/styles/ecosystem.css';
import '../src/styles/sst-standards-nav.css';
import '../src/styles/sst-standard-compact.css';
import '../src/styles/product.css';
import '../src/styles/workspaces.css';
import '../src/styles/records.css';
import '../src/styles/night.css';
import React from 'react'
import {createRoot} from 'react-dom/client'
import {Provider} from 'react-redux'
import {configureStore} from '@reduxjs/toolkit'
import {BrowserRouter,useLocation} from 'react-router-dom'
import {tenantApi as api} from '../src/features/api/tenantApi'
import {NotificationsPanel} from '../src/features/tenant/NotificationsPanel'
import {TenantEmoPage} from '../src/features/tenant/TenantEmoPage'
import {ConfirmProvider} from '../src/lib/confirm'
import {AtelPrevention} from '../src/features/tenant/sst/AtelPrevention'
import {SstImprovementPlan} from '../src/features/tenant/sst/SstImprovementPlan'

const permissions = ['sst.manage', 'sst.read', 'employee.read'];
if (!location.search.includes('limited')) permissions.push('sst.medical.read');
const context = { tenant_id: 'demo', user_id: 'test', permissions };
const store = configureStore({
  reducer: { auth: (state = { context }) => state, [api.reducerPath]: api.reducer },
  middleware: defaults => defaults().concat(api.middleware),
});

export function Investigation() {
  const {data} = api.useGetSstManagementRecordsQuery({record_type: 'atel'});
  return data?.items[0] ? <AtelPrevention record={data.items[0]} manage /> : null;
}

export function Demo() {
  const { pathname, search } = useLocation();
  const params = new URLSearchParams(search);
  if (params.has('atel')) return <main className="app-shell"><Investigation /></main>;
  if (pathname === '/app/sst' && params.get('estandar') === '7.1.3') {
    return <main className="app-shell">
      <SstImprovementPlan standardCode="7.1.3" canManage onChanged={() => {}}
        workspace={{year: Number(params.get('year')), can_edit: true}} />
    </main>;
  }
  return <main className="app-shell">
    <div className="workspace--sst"><SstEpidemiologicalNav /></div>
    <NotificationsPanel />
    {pathname === '/app/sst/salud' && <TenantEmoPage />}
    {pathname === '/app/sst/operacion/epp' && <TenantEppPage />}
  </main>;
}

createRoot(document.getElementById('root')).render(
  <Provider store={store}>
    <BrowserRouter><ConfirmProvider><Demo /></ConfirmProvider></BrowserRouter>
  </Provider>,
);
