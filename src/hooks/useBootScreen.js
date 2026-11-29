import { useEffect, useRef } from 'react';

// The splash markup lives in app.html so it paints before the JS bundle. It is
// reused for in-app route changes: the same node is cloned (with a `boot` class,
// because the id rules do not carry over), shown while the next page is still
// loading and dissolved once the page is ready. It always sits below the menu.
const MIN_VISIBLE_MS = 420;
const MAX_WAIT_MS = 6000;

const startedAt = typeof performance !== 'undefined' ? performance.now() : 0;
let template = null;

/**
 * Grab a copy of the splash node as soon as the app boots. Doing this lazily on
 * the first route change used to return nothing, because by then the original
 * node had already been removed from the DOM — and the route splash never
 * appeared at all.
 */
function captureTemplate() {
  if (template) return template;
  const el = document.getElementById('boot');
  if (!el) return null;
  template = el.cloneNode(true);
  template.removeAttribute('id');
  template.classList.add('boot');
  return template;
}

function finishBoot() {
  const api = typeof window !== 'undefined' ? window.__ledniqueBoot : undefined;
  if (api && typeof api.finish === 'function') api.finish();
}

/* ── What "the page is ready" means ───────────────────────────────────────── */

function loadSettled(img) {
  return new Promise((resolve) => {
    if (!img) {
      resolve();
      return;
    }
    if (img.complete && img.naturalWidth > 0) {
      resolve();
      return;
    }
    img.addEventListener('load', resolve, { once: true });
    img.addEventListener('error', resolve, { once: true });
  });
}

function preloadUrl(url) {
  return new Promise((resolve) => {
    if (!url) {
      resolve();
      return;
    }
    const probe = new Image();
    probe.addEventListener('load', resolve, { once: true });
    probe.addEventListener('error', resolve, { once: true });
    probe.src = url;
  });
}

/** URLs of real CSS background images on the given element. */
function backgroundUrls(el) {
  if (!el) return [];
  const style = getComputedStyle(el);
  const raw = `${style.backgroundImage || ''}`;
  return Array.from(raw.matchAll(/url\((['"]?)(.*?)\1\)/g))
    .map((m) => m[2])
    .filter((u) => u && !u.startsWith('data:'));
}

function routeSplashEl() {
  return document.querySelector('.boot-route');
}

/**
 * Wait for everything that makes up the first screen: real <img> nodes, CSS
 * background images on the hero blocks (the subpages draw their hero with
 * background-image, which is why images used to pop in behind the splash) and
 * the game iframe on /ar.
 */
function waitForPageReady() {
  const waits = [];

  // Hero artwork is mandatory even when it is marked lazy: it *is* the first
  // screen. Everything else on the page can keep loading behind the reveal.
  document
    .querySelectorAll(
      '.hero img, .sub-hero img, .ar-game-hero img, .sub-hero__inner img, .ar__media img'
    )
    .forEach((img) => waits.push(loadSettled(img)));

  // CSS hero artwork: .sub-hero__bg, .ar-game-hero, home hero backdrop.
  ['.sub-hero__bg', '.ar-game-hero', '.hero__bg', '.sub-hero__fishes-bg'].forEach((sel) => {
    const el = document.querySelector(sel);
    backgroundUrls(el).forEach((url) => waits.push(preloadUrl(url)));
  });

  // The Godot frame is a big black box until it loads: hold the splash for it.
  const frame = document.querySelector('.ar-game-hero iframe');
  if (frame) {
    waits.push(
      new Promise((resolve) => {
        frame.addEventListener('load', resolve, { once: true });
        // An iframe that is already loaded never fires again.
        window.setTimeout(resolve, MAX_WAIT_MS);
      })
    );
  }

  if (!waits.length) {
    if (document.fonts && document.fonts.ready) {
      return document.fonts.ready.catch(() => {});
    }
    return Promise.resolve();
  }

  return Promise.all(waits);
}

/* ── Route splash ─────────────────────────────────────────────────────────── */

function showRouteSplash() {
  const tpl = captureTemplate();
  if (!tpl || !document.body) return null;
  if (routeSplashEl()) routeSplashEl().remove();

  const node = tpl.cloneNode(true);
  node.classList.add('boot-route');
  node.removeAttribute('aria-hidden');
  node.setAttribute('role', 'status');
  node.setAttribute('aria-label', 'Загрузка страницы');
  document.body.appendChild(node);
  return node;
}

function hideRouteSplash(node) {
  if (!node || !node.parentNode) return;
  node.classList.add('is-done');
  window.setTimeout(() => {
    if (node.parentNode) node.parentNode.removeChild(node);
  }, 420);
}

export function useBootScreen(routeKey) {
  // Remember the splash markup immediately, while the original still exists.
  useEffect(() => {
    captureTemplate();
  }, []);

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
  // covers it), later ones get their own splash until the new page is ready.
  const routeSplash = useRef(null);
  const firstRoute = useRef(true);

  useEffect(() => {
    if (firstRoute.current) {
      firstRoute.current = false;
      document.documentElement.classList.remove('route-pending');
      return undefined;
    }

    let cancelled = false;
    const routeStartedAt = performance.now();
    document.documentElement.classList.add('route-pending');
    routeSplash.current = showRouteSplash();

    const reveal = () => {
      if (cancelled) return;
      document.documentElement.classList.remove('route-pending');
      hideRouteSplash(routeSplash.current);
    };

    const run = async () => {
      await waitForPageReady();
      if (cancelled) return;
      const left = Math.max(0, MIN_VISIBLE_MS - (performance.now() - routeStartedAt));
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
