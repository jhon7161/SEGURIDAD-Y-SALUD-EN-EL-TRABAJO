import { EppReturnsPanel } from '../src/features/tenant/EppReturnsPanel';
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

const permissions = ['sst.manage', 'sst.read', 'employee.read'];
if (!location.search.includes('limited')) permissions.push('sst.medical.read');
const context = { tenant_id: 'demo', user_id: 'test', permissions };
const store = configureStore({
  reducer: { auth: (state = { context }) => state, [api.reducerPath]: api.reducer },
  middleware: defaults => defaults().concat(api.middleware),
});

function Demo() {
  const { pathname } = useLocation();
  return <main className="app-shell">
    <NotificationsPanel />
    {pathname === '/app/sst/salud' && <TenantEmoPage />}
    {pathname === '/app/sst/operacion/epp' && <EppReturnsPanel />}
  </main>;
}

createRoot(document.getElementById('root')).render(
  <Provider store={store}>
    <BrowserRouter><ConfirmProvider><Demo /></ConfirmProvider></BrowserRouter>
  </Provider>,
);
