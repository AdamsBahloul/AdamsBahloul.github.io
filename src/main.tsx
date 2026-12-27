import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { initGsap } from './animations/gsapConfig';
import { LenisProvider } from './hooks/useLenis';
import App from './App';
import { themes } from './utils/theme';
import './styles/main.scss';

initGsap();
if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
const savedTheme = (() => {
  try { return localStorage.getItem('portfolio-theme'); }
  catch { return null; }
})();
const hasExplicitThemeChoice = (() => {
  try { return localStorage.getItem('portfolio-theme-explicit') === 'true'; }
  catch { return false; }
})();
document.documentElement.dataset.theme = hasExplicitThemeChoice && themes.some((theme) => theme === savedTheme)
  ? savedTheme!
  : 'light';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <LenisProvider><App /></LenisProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
