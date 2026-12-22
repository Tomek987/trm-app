import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-800.css';
import './ui/styles.css';
import { registerSW } from 'virtual:pwa-register';
import { requestPersistence } from './data/db';
import { Gate } from './ui/Lock';
import { App } from './ui/App';

registerSW({ immediate: true });
void requestPersistence();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Gate><App /></Gate>
  </React.StrictMode>,
);
