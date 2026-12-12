import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import './styles.css';
import { App } from './App';
import { getMe, prefetchRates, purgeOldTrash, refreshProvisionalRates } from './db/repo';
import { db } from './db/db';
import { applyTheme, watchSystemTheme } from './lib/theme';

applyTheme();
watchSystemTheme();

registerSW({ immediate: true });

async function startup() {
  // Ask the browser not to evict our data (granted automatically for installed home-screen apps on iOS).
  await navigator.storage?.persist?.().catch(() => false);
  await getMe();
  await purgeOldTrash();
  const trips = await db.trips.filter((t) => !t.archived).toArray();
  await prefetchRates([...new Set(trips.flatMap((t) => t.currencies))]);
  await refreshProvisionalRates();
}

void startup();
window.addEventListener('online', () => void refreshProvisionalRates());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
