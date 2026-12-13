/**
 * Preload страниц: клик по ссылке в меню больше не должен ждать скачивания
 * чанка. Здесь один источник правды — тот же набор import(), что и в App.jsx.
 */
const loaders = {
  '/design': () => import('./pages/DesignPage'),
  '/ai': () => import('./pages/AiPage'),
  '/ar': () => import('./pages/ArPage'),
  '/admin': () => import('./pages/AdminPage'),
  '/led-faceshop': () => import('./pages/LedFaceShopCasePage'),
};

/** Промис на маршрут — App.jsx использует его же, чтобы не дублировать import(). */
export function loadRoute(path) {
  return loaders[path] ? loaders[path]() : Promise.resolve(null);
}

export function preloadRoute(path) {
  if (path === '/' || path === '/resume') return;
  const load = loaders[path];
  if (!load) return;
  // Ошибки прелоада не важны: если сеть упала, загрузку повторит роутер.
  load().catch(() => {});
}
