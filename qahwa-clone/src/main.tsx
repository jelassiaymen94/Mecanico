import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { actions, setState } from './state/store';
import './styles.css';

if (import.meta.env.DEV) installDevCheats();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

/**
 * Dev-only testing helpers (stripped from production builds):
 * - open the app with `?credits=1000` to set your credit balance, or
 * - call `__qahwaCredits(1000)` from the browser console.
 */
function installDevCheats() {
  const setCredits = (n: number) => {
    const credits = Math.max(0, Math.floor(n));
    setState({ credits });
    actions.toast(`Dev: credits set to ${credits}`);
    return credits;
  };
  (window as unknown as { __qahwaCredits: typeof setCredits }).__qahwaCredits = setCredits;

  const params = new URLSearchParams(location.search);
  const requested = Number(params.get('credits'));
  if (params.has('credits') && Number.isFinite(requested)) {
    setCredits(requested);
    // Drop the parameter so a reload doesn't reset a balance you've since spent.
    params.delete('credits');
    const query = params.toString();
    history.replaceState(null, '', location.pathname + (query ? `?${query}` : '') + location.hash);
  }
}
