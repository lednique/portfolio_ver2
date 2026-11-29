import { useEffect, useRef } from 'react';

// The splash markup lives in app.html so it paints before the JS bundle. It is
// reused for in-app route changes: instead of shipping a second spinner, the
// same node is cloned, shown while the next page's hero is still loading and
// dissolved when it is ready. It always sits *below* the fixed menu island.
const HERO_BG_SELECTOR = '.hero__bg-fallback';
const MIN_VISIBLE_MS = 380;
const MAX_WAIT_MS = 4200;

const startedAt = typeof performance !== 'undefined' ? performance.now() : 0;
let template = null;

function getTemplate() {
  if (template) return template;
  const el = document.getElementById('boot');
  if (el) {
    template = el.cloneNode(true);
    delete template.id;
  }
  return template;
}

function finishBoot() {
  const api = typeof window !== 'undefined' ? window.__ledniqueBoot : undefined;
  if (api && typeof api.finish === 'function') api.finish();
}

function loadSettled(img) {
  return new Promise((resolve) => {
    if (!img || (img.complete && img.naturalWidth > 0)) {
      resolve();
      return;
    }
    img.addEventListener('load', resolve, { once: true });
    img.addEventListener('error', resolve, { once: true });
  });
}

function heroImages() {
  const nodes = [];
  const push = (sel) => {
    const el = document.querySelector(sel);
    if (el) nodes.push(el);
  };
  push(HERO_BG_SELECTOR);
  push('.sub-hero img');
  push('.ar-game-hero img');
  push('.subpage .hero img');
  push('#top img');
  return nodes;
}

/**
 * Wait until the current page has something real to show: its hero artwork (or
 * at least the documents' fonts). Resolves immediately when everything is
 * already cached, which is what keeps route changes instant on repeat visits.
 */
function waitForPageReady() {
  const imgs = heroImages();
  if (imgs.length) return Promise.all(imgs.map(loadSettled));

  if (document.fonts && document.fonts.ready) {
    return document.fonts.ready.catch(() => {});
  }
  return Promise.resolve();
}

function showRouteSplash() {
  const tpl = getTemplate();
  if (!tpl || !document.body) return null;
  if (document.querySelector('.boot-route')) return null;

  const node = tpl.cloneNode(true);
  node.classList.add('boot-route');
  node.removeAttribute('aria-hidden');
  node.setAttribute('aria-label', 'Загрузка страницы');
  // Visible by default in CSS; the dissolve class drives opacity.
  document.body.appendChild(node);
  return node;
}

function hideRouteSplash(node) {
  if (!node || !node.parentNode) return;
  node.classList.add('is-done');
  window.setTimeout(() => {
    if (node.parentNode) node.parentNode.removeChild(node);
  }, 700);
}

export function useBootScreen(routeKey) {
  // First paint: the static splash from app.html.
  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      await waitForPageReady();
      if (cancelled) return;
      const elapsed = performance.now() - startedAt;
      const wait = Math.max(0, MIN_VISIBLE_MS - elapsed);
      window.setTimeout(() => {
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            if (!cancelled) finishBoot();
          });
        });
      }, wait);
    };

    run();
    const guard = window.setTimeout(finishBoot, MAX_WAIT_MS + 1500);

    return () => {
      cancelled = true;
      window.clearTimeout(guard);
    };
  }, []);

  // Route changes inside the SPA: the first mount is skipped (the static splash
  // covers it), later ones get their own short splash until the new hero is up.
  const routeSplash = useRef(null);
  const firstRoute = useRef(true);

  useEffect(() => {
    if (firstRoute.current) {
      firstRoute.current = false;
      document.documentElement.classList.remove('route-pending');
      return undefined;
    }

    let cancelled = false;
    const startedAtRoute = performance.now();
    routeSplash.current = showRouteSplash();
    // Keep the incoming page invisible while its own splash is up.
    document.documentElement.classList.add('route-pending');

    const reveal = () => {
      if (cancelled) return;
      document.documentElement.classList.remove('route-pending');
      hideRouteSplash(routeSplash.current);
    };

    const run = async () => {
      await waitForPageReady();
      if (cancelled) return;
      const left = Math.max(0, MIN_VISIBLE_MS - (performance.now() - startedAtRoute));
      window.setTimeout(reveal, left);
    };
    run();

    const guard = window.setTimeout(reveal, MAX_WAIT_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(guard);
      document.documentElement.classList.remove('route-pending');
      hideRouteSplash(routeSplash.current);
    };
  }, [routeKey]);
}
