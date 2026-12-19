import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { detectInitialLang, I18nProvider, loadHiDictionary } from './i18n/useT';
import { App } from './App';
import './index.css';

async function bootstrap() {
  const rootEl = document.getElementById('root');
  if (!rootEl) {
    throw new Error('Root element #root not found');
  }

  // Only fetch the Hindi dictionary before first paint when Hindi is active.
  if (detectInitialLang() === 'hi') {
    await loadHiDictionary();
  }

  createRoot(rootEl).render(
    <StrictMode>
      <I18nProvider>
        <App />
      </I18nProvider>
    </StrictMode>
  );
}

void bootstrap();
