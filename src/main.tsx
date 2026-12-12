import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

(function restoreSpaRedirect() {
  const saved = sessionStorage.getItem('riox_spa_redirect');
  if (saved) {
    sessionStorage.removeItem('riox_spa_redirect');
    const base = '/riox-parfumerie';
    const cleanTarget = saved.startsWith('/') ? `${base}${saved}` : `${base}/${saved}`;
    window.history.replaceState(null, '', cleanTarget);
  }
})();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
