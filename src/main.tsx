import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { AppErrorBoundary } from './components/AppErrorBoundary.tsx';
import './index.css';
import { warmOfflineBundle } from './game/offlineStore';
import { isNativeApp } from './game/nativePlatform';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator && !isNativeApp()) {
  registerSW({
    immediate: true,
    onOfflineReady() {
      window.dispatchEvent(new Event('mm2-offline-ready'));
      warmOfflineBundle();
    },
    onRegisteredSW() {
      warmOfflineBundle();
    },
  });
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);
