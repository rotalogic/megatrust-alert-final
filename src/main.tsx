import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import App from './App.tsx';
import './index.css';
import { applyAccessibilityMode } from './hooks/useAccessibilityMode';
import { registerServiceWorker } from './utils/serviceWorker';

applyAccessibilityMode();
registerServiceWorker();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
