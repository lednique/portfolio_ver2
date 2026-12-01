import React from 'react';
import { createRoot } from 'react-dom/client';
import './styles/fonts.css';
import './styles/v2-core.css';
import './styles/hdr-and-upgrades.css';
import './styles/subpages.css';
import { App } from './App';
import { preloadRoute } from './routePreload';

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(<App />);
}

// После первой отрисовки тихо подтягиваем чанки подстраниц: переход по меню
// открывает страницу уже из кэша, и hero не успевает «мигнуть» чёрным.
const idle =
  typeof window.requestIdleCallback === 'function'
    ? window.requestIdleCallback.bind(window)
    : (fn) => window.setTimeout(fn, 1200);

window.addEventListener('load', () => {
  idle(() => {
    for (const route of ['/design', '/ai', '/ar']) preloadRoute(route);
  });
});
