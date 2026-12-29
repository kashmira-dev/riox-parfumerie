(function restoreSpaRedirect() {
  const saved = sessionStorage.getItem('riox_spa_redirect');
  if (saved) {
    sessionStorage.removeItem('riox_spa_redirect');
    const base = import.meta.env.BASE_URL.replace(/\/+$/, '');
    const normalized = saved.startsWith('/') ? saved : `/${saved}`;
    const target =
      base && !normalized.startsWith(`${base}/`) && normalized !== base
        ? `${base}${normalized}`
        : normalized;
    window.history.replaceState(null, '', target);
  }
})();

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);