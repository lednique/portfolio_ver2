import React from 'react';
import './styles/fonts.css';
import './styles/v2-core.css';
import './styles/hdr-and-upgrades.css';
import './styles/subpages.css';
import { App } from './App';
import { preloadRoute } from './routePreload';
import { initReveal } from './reveal';

// Версия сборки — видна в консоли и меняет имя бандла, чтобы посетители
// гарантированно получили новый файл, а не битую копию из кэша CDN.
window.__siteBuild = '2026-12-02-conflict-fix';

// Монтирование. Через import() (а не статический вызов), чтобы при сбое в
// приложении сработал catch: вместо пустого экрана показываем понятное
// сообщение. Статический импорт падал бы до этой точки — страница оставалась
// пустой без единого слова.
(async () => {
  const rootEl = document.getElementById('root');
  if (!rootEl) return;

  try {
    const { createRoot } = await import('react-dom/client');
    rootEl.__root = createRoot(rootEl);
    rootEl.__root.render(<App />);
    // Анимации появления: один наблюдатель на всю страницу.
    // Внутри ставится html.reveal-js — без этого класса CSS ничего не скрывает,
    // поэтому при любом сбое контент остаётся видимым.
    initReveal();
  } catch (error) {
    console.error(error);
    rootEl.innerHTML =
      '<div style="min-height:60vh;display:flex;align-items:center;justify-content:center;' +
      'padding:40px;text-align:center;font:16px/1.6 sans-serif;color:#fff">' +
      'Не удалось запустить сайт. Обновите страницу с очисткой кэша (Ctrl/Cmd + Shift + R).' +
      '</div>';
    return;
  }

  // После первой отрисовки тихо подтягиваем чанки подстраниц: переход по меню
  // открывает страницу уже из кэша.
  const idle =
    typeof window.requestIdleCallback === 'function'
      ? window.requestIdleCallback.bind(window)
      : (fn) => window.setTimeout(fn, 1200);

  window.addEventListener('load', () => {
    idle(() => {
      for (const route of ['/design', '/ai', '/ar']) preloadRoute(route);
    });
  });
})();
