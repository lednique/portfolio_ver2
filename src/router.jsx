import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { preloadRoute } from './routePreload';

const RouterContext = createContext(null);

const ROUTES = new Set(['/', '/design', '/ai', '/ar', '/resume', '/admin', '/led-faceshop']);

/** Убирает соседние «битые» редиректы: #/design#/design, #//design, #/design/ */
function normalizeRaw(raw) {
  let v = String(raw || '').replace(/^#+/, '').replace(/\/{2,}/g, '/');
  const legacyRoute = v.match(/^\/([a-z-]+)#\/?\1(\/)?$/i);
  if (legacyRoute) v = v.slice(0, legacyRoute[0].indexOf('#'));
  return v;
}

export function parseLocationHash(hashStr = window.location.hash) {
  const raw = normalizeRaw((hashStr || '').replace(/^#/, ''));
  if (!raw || raw === '/') {
    return { path: '/', anchor: '' };
  }
  if (raw.startsWith('/')) {
    const hashIdx = raw.indexOf('#');
    const qIdx = raw.indexOf('?');
    let pathPart = raw;
    let anchor = '';
    if (hashIdx !== -1) {
      pathPart = raw.slice(0, hashIdx);
      anchor = raw.slice(hashIdx + 1);
    } else if (qIdx !== -1) {
      pathPart = raw.slice(0, qIdx);
    }
    const cleanPath = pathPart === '' ? '/' : pathPart.replace(/\/+$/, '') || '/';
    if (ROUTES.has(cleanPath)) {
      return { path: cleanPath, anchor };
    }
    if (cleanPath === '/graphic') return { path: '/design', anchor };
    return { path: '/', anchor: '' };
  }
  // Legacy anchor like #about, #request, #design, #ai, #ar
  return { path: '/', anchor: raw };
}

function isExternal(target) {
  return /^https?:\/\//i.test(target) || target.startsWith('mailto:') || target.startsWith('tel:');
}

export function RouterProvider({ children }) {
  const [loc, setLoc] = useState(() => parseLocationHash());
  const locRef = useRef(loc);
  locRef.current = loc;

  useEffect(() => {
    const onHashChange = () => setLoc(parseLocationHash());
    window.addEventListener('hashchange', onHashChange);
    // Восстановление позиции скролла браузером ломало переходы: новая страница
    // открывалась с позиции футера. Управляем скроллом сами (см. App.jsx).
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Все ссылки вида <a href="#..."> на сайте остаются обычными ссылками (их
  // можно открыть в новой вкладке), но левая кнопка мыши по ним больше не
  // дописывает hash в старый адрес поверх текущего: раньше клик по #request
  // превращал #/design в #/design#request и ронял страницу на главную.
  useEffect(() => {
    const onClick = (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = e.target.closest?.('a[href^="#"]');
      if (!link) return;
      const href = link.getAttribute('href');
      if (!href || href === '#') return;
      e.preventDefault();
      // '#/design' — переход на маршрут, '#request' — якорь внутри страницы.
      navigate(href.startsWith('#/') ? href.slice(1) : href);
    };
    // Фаза перехвата: срабатываем раньше React-обработчиков, которые тоже
    // зовут preventDefault, — иначе ссылка просто «глохнет» без смены hash.
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  const scrollToAnchor = useCallback((anchor) => {
    if (!anchor) {
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }
    const el = document.getElementById(anchor);
    if (!el) return;

    const reduced =
      document.documentElement.dataset.a11y === 'true' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const behavior = reduced ? 'auto' : 'smooth';

    if (anchor === 'about') {
      // Якорь на верх блока (аватар + имя) с постоянным отступом под меню.
      const menu = document.querySelector('.menu');
      const menuBottom = menu
        ? menu.getBoundingClientRect().bottom
        : parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--menu-bottom')) || 0;
      const padTop = parseFloat(getComputedStyle(el).paddingTop) || 0;
      const top = window.scrollY + el.getBoundingClientRect().top + padTop - menuBottom - 40;
      window.scrollTo({ top: Math.max(0, Math.round(top)), behavior });
      return;
    }
    el.scrollIntoView({ behavior, block: 'start' });
  }, []);

  const navigate = useCallback(
    (target, options = {}) => {
      const { anchor = '', replace = false } = options;
      if (!target) return;

      if (isExternal(target)) {
        window.open(target, '_blank', 'noopener,noreferrer');
        return;
      }

      // Normalize `#/design`, `/design`, `#about`
      let nextPath = '/';
      let nextAnchor = anchor;
      if (target.startsWith('#/')) {
        const parsed = parseLocationHash(target);
        nextPath = parsed.path;
        nextAnchor = nextAnchor || parsed.anchor;
      } else if (target.startsWith('/')) {
        const parsed = parseLocationHash('#' + target);
        nextPath = parsed.path;
        nextAnchor = nextAnchor || parsed.anchor;
      } else if (target.startsWith('#')) {
        nextPath = locRef.current.path;
        nextAnchor = target.slice(1);
      }

      const hashUrl = nextAnchor ? `#${nextPath}#${nextAnchor}` : `#${nextPath}`;
      const samePath = nextPath === locRef.current.path;

      // Подгружаем чанк страницы параллельно со сменой маршрута — переход
      // больше не ждёт загрузки hero-блока (был чёрный экран на 0.5–1.5 с).
      preloadRoute(nextPath);

      if (replace) {
        window.history.replaceState(null, '', hashUrl);
        setLoc({ path: nextPath, anchor: nextAnchor });
      } else if (window.location.hash !== hashUrl) {
        window.location.hash = hashUrl;
      } else {
        setLoc({ path: nextPath, anchor: nextAnchor });
      }

      // Один и тот же якорь на той же странице: hashchange не сработает,
      // поэтому прокручиваем напрямую.
      if (samePath && nextAnchor) {
        requestAnimationFrame(() => scrollToAnchor(nextAnchor));
      } else if (!samePath) {
        // Новая страница всегда открывается сверху. Делаем это до отрисовки,
        // чтобы не было кадра с позицией футера (его раньше видели вместо hero).
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    [scrollToAnchor]
  );

  return (
    <RouterContext.Provider value={{ path: loc.path, anchor: loc.anchor, navigate }}>
      {children}
    </RouterContext.Provider>
  );
}

export function useRouter() {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error('useRouter must be used inside RouterProvider');
  return ctx;
}
