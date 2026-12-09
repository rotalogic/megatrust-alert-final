import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import App from './App.tsx';
import { PrivacyPolicyView } from './views/PrivacyPolicyView';
import './index.css';
import { applyAccessibilityMode } from './hooks/useAccessibilityMode';
import { applyTheme } from './hooks/useTheme';
import { registerServiceWorker } from './utils/serviceWorker';

applyTheme();
applyAccessibilityMode();
registerServiceWorker();

// The policy is a public page: it must open without the session lookup and without signing in.
const isPrivacyPage = window.location.pathname.replace(/\/+$/, '') === '/privacy-policy';

createRoot(document.getElementById('root')!).render(
  <StrictMode>{isPrivacyPage ? <PrivacyPolicyView /> : <App />}</StrictMode>,
);
