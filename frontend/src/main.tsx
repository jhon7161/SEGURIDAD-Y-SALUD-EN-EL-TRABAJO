import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ConfirmProvider } from './lib/confirm';
import { store } from './app/store';
import './index.css';
import './styles/manga-theme.css';
import './features/compliance/compliance.css';
import './styles/modern-theme.css';
import './styles/ecosystem.css';
import './styles/sst-standards-nav.css';
import './styles/sst-standard-compact.css';
import './styles/product.css';
import './styles/workspaces.css';
import './styles/records.css';
import './styles/night.css';

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').catch(() => {
      // El terminal sigue funcionando aunque el navegador no permita el SW.
    });
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <Provider store={store}>
        <BrowserRouter>
          <ConfirmProvider>
            <App />
          </ConfirmProvider>
        </BrowserRouter>
      </Provider>
    </ErrorBoundary>
  </StrictMode>,
);
