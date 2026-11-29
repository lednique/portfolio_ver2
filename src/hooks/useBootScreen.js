import { useEffect } from 'react';

// The splash markup lives in app.html so it paints before the JS bundle.
// The app hands over when the hero is actually readable: the hero background
// texture has decoded and (on the live hero) the shader has drawn its first
// frame. Hard timeouts keep a broken asset from trapping the visitor.
const HERO_BG_SELECTOR = '.hero__bg-fallback';
const MIN_VISIBLE_MS = 450;
const MAX_WAIT_MS = 4200;

const startedAt = typeof performance !== 'undefined' ? performance.now() : 0;

function finishBoot() {
  const api = typeof window !== 'undefined' ? window.__ledniqueBoot : undefined;
  if (api && typeof api.finish === 'function') api.finish();
}

function waitForHeroBackground() {
  return new Promise((resolve) => {
    const img = document.querySelector(HERO_BG_SELECTOR);
    if (!img || (img.complete && img.naturalWidth > 0)) {
      resolve();
      return;
    }
    img.addEventListener('load', resolve, { once: true });
    img.addEventListener('error', resolve, { once: true });
  });
}

function waitForShaderFrame() {
  // shader.js flags `data-shader-painted` right after the first drawArrays.
  return new Promise((resolve) => {
    const canvas = document.getElementById('gl');
    if (!canvas || canvas.dataset.shaderPainted === '1') {
      resolve();
      return;
    }
    const start = performance.now();
    const poll = () => {
      if (canvas.dataset.shaderPainted === '1' || !canvas.isConnected) {
        resolve();
        return;
      }
      if (performance.now() - start > MAX_WAIT_MS) {
        resolve();
        return;
      }
      window.requestAnimationFrame(poll);
    };
    poll();
  });
}

export function useBootScreen(hasHero = true) {
  useEffect(() => {
    if (!hasHero) {
      // Subpages have no metal hero to wait for: reveal once the shell has
      // painted, but not instantly, so the splash never flashes for one frame.
      const left = Math.max(0, MIN_VISIBLE_MS - (performance.now() - startedAt));
      const id = window.setTimeout(() => {
        window.requestAnimationFrame(() => window.requestAnimationFrame(finishBoot));
      }, left);
      return () => window.clearTimeout(id);
    }

    let cancelled = false;

    const run = async () => {
      await waitForHeroBackground();
      await waitForShaderFrame();
      if (cancelled) return;

      const elapsed = performance.now() - startedAt;
      const wait = Math.max(0, MIN_VISIBLE_MS - elapsed);
      // A couple of frames so the hero is really painted before the reveal.
      window.setTimeout(() => {
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            if (!cancelled) finishBoot();
          });
        });
      }, wait);
    };

    run();

    // Safety net: never leave the splash covering the site.
    const guard = window.setTimeout(finishBoot, MAX_WAIT_MS + 2500);

    return () => {
      cancelled = true;
      window.clearTimeout(guard);
    };
  }, [hasHero]);
}
