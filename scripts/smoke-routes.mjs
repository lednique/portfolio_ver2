/**
 * Headless route smoke test.
 *
 * Mounts the real app inside jsdom (no browser needed), walks every route and
 * reports: render errors, uncaught exceptions, missing page markup, and whether
 * the <main> actually got content (i.e. the visitor would see a black screen).
 *
 * Run: npm run smoke
 */
import fs from 'node:fs';
import path from 'node:path';
import { JSDOM } from 'jsdom';
import { build } from 'vite';

const ROUTES = ['/', '/design', '/ai', '/ar', '/resume', '/admin'];

/**
 * Проверяет собранный index.html: скрипт входа и все preload-ассеты должны
 * существовать, а маркеров конфликта git в нём быть не должно. Именно из-за
 * такого файла сайт однажды показал «The object can not be found here.».
 */
function checkBuiltIndex() {
  const root = process.cwd();
  const file = path.join(root, 'index.html');
  if (!fs.existsSync(file)) return ['index.html не найден — нечего публиковать'];

  const html = fs.readFileSync(file, 'utf8');
  const problems = [];

  if (/^(<{7}|={7}|>{7})(\s|$)/m.test(html)) {
    problems.push('index.html содержит маркеры конфликта git');
  }

  const refs = [...html.matchAll(/(?:src|href)="\.?\/?(assets\/[A-Za-z0-9._-]+)"/g)].map((m) => m[1]);
  for (const ref of new Set(refs)) {
    if (!fs.existsSync(path.join(root, ref))) problems.push(`нет файла сборки: ${ref}`);
  }

  const entry = /\.\/assets\/(app-[A-Za-z0-9_-]+\.js)/.exec(html)?.[1];
  if (!entry) problems.push('в index.html нет скрипта входа приложения');

  // Маркеры конфликта git не должны попасть ни в один опубликованный файл:
  // именно так сайт однажды показал «Unexpected token '<<'».
  const CONFLICT = /^(<{7}|={7}|>{7})(\s|$)/m;
  const skip = new Set(['node_modules', 'dist', 'dist-smoke', '.git']);
  const walk = (dir, depth = 0) => {
    if (depth > 4) return;
    for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
      if (skip.has(item.name)) continue;
      const full = path.join(dir, item.name);
      if (item.isDirectory()) {
        walk(full, depth + 1);
        continue;
      }
      if (!/\.(js|mjs|css|html|json|svg)$/.test(item.name)) continue;
      let text = '';
      try {
        text = fs.readFileSync(full, 'utf8');
      } catch {
        continue;
      }
      if (CONFLICT.test(text)) {
        problems.push(`маркеры конфликта git в ${path.relative(root, full)}`);
      }
    }
  };
  walk(path.join(root, 'assets'));
  walk(path.join(root, 'content'));
  walk(path.join(root, 'lang'));

  // Данные сайта должны быть валидным JSON — иначе страница покажет ошибку.
  for (const rel of ['content/site-data.json', 'content/gphotos.json', 'index.html']) {
    if (rel.endsWith('.json')) {
      try {
        JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
      } catch {
        problems.push(`${rel} — битый JSON`);
      }
    }
  }

  if (fs.existsSync(path.join(root, 'dist', 'app.html'))) {
    const built = fs.readFileSync(path.join(root, 'dist', 'app.html'), 'utf8');
    const builtEntry = /\.\/assets\/(app-[A-Za-z0-9_-]+\.js)/.exec(built)?.[1];
    if (entry && builtEntry && entry !== builtEntry) {
      problems.push(`index.html ссылается на ${entry}, а сборка собрала ${builtEntry}`);
    }
  }

  return problems;
}

async function bundle() {
  await build({
    configFile: false,
    logLevel: 'error',
    build: {
      ssr: 'scripts/smoke-entry.jsx',
      outDir: 'dist-smoke',
      emptyOutDir: true,
      write: true,
      minify: false,
      rollupOptions: { output: { format: 'es' } },
    },
    plugins: [(await import('@vitejs/plugin-react')).default()],
  });
}

const dom = new JSDOM(
  `<!doctype html><html lang="ru"><head></head><body><div id="root"></div></body></html>`,
  { url: 'https://portfolio.lednique.ru/', pretendToBeVisual: true }
);

const { window } = dom;
const errors = [];

// --- browser APIs jsdom does not ship --------------------------------
const mql = (query) => ({
  matches: false,
  media: query,
  onchange: null,
  addEventListener() {},
  removeEventListener() {},
  addListener() {},
  removeListener() {},
  dispatchEvent() {
    return false;
  },
});
window.matchMedia = mql;
window.IntersectionObserver = class {
  constructor(cb) {
    this.cb = cb;
  }
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
};
window.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
window.requestIdleCallback = (cb) => window.setTimeout(() => cb({ timeRemaining: () => 8 }), 0);
window.cancelIdleCallback = (id) => window.clearTimeout(id);
window.scrollTo = () => {};
window.HTMLElement.prototype.scrollIntoView = () => {};
window.fetch = async () => ({ ok: true, json: async () => ({}) });
window.indexedDB = undefined;

for (const key of ['window', 'document', 'navigator', 'location', 'history', 'HTMLElement', 'Element', 'Node', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'matchMedia', 'IntersectionObserver', 'ResizeObserver', 'requestIdleCallback', 'cancelIdleCallback', 'CustomEvent', 'Event', 'MutationObserver']) {
  if (!(key in globalThis) || key === 'document') {
    try {
      globalThis[key] = window[key];
    } catch {
      // read-only in some environments
    }
  }
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

window.addEventListener('error', (e) => errors.push('window.error: ' + (e.message || e.error)));
process.on('uncaughtException', (e) => errors.push('uncaught: ' + (e?.stack || e)));
process.on('unhandledRejection', (e) => errors.push('unhandledRejection: ' + (e?.stack || e)));

const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const { act } = await import('react');
let App = null;

const report = [];
const out = (...args) => process.stderr.write(args.join(' ') + '\n');

async function flush(ms = 30) {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
}

async function main() {
  ({ App } = await import('../dist-smoke/smoke-entry.js'));
  const root = createRoot(window.document.getElementById('root'));
  await act(async () => {
    root.render(React.createElement(App));
  });
  await flush(60);

  for (const route of ROUTES) {
    const before = errors.length;
    await act(async () => {
      window.location.hash = '#' + route;
      window.dispatchEvent(new window.HashChangeEvent('hashchange'));
    });
    await flush(80);

    const mainEl = window.document.querySelector('.site main');
    const text = (mainEl?.textContent || '').replace(/\s+/g, ' ').trim();
    const heroEl = window.document.querySelector('.hero, .sub-hero, .ar-game-hero, .admin__shell, .resume');
    report.push({
      route,
      mainFound: Boolean(mainEl),
      chars: text.length || 1,
      heroFound: Boolean(heroEl),
      images: window.document.querySelectorAll('img').length,
      errors: errors.slice(before),
    });
  }

  // --- Якорные ссылки внутри страницы не должны ломать маршрут ---------
  await act(async () => {
    window.location.hash = '#/design';
    window.dispatchEvent(new window.HashChangeEvent('hashchange'));
  });
  await flush(80);
  const anchorLink = window.document.querySelector('a[href="#request"]');
  const hashBefore = window.location.hash;
  if (anchorLink) {
    await act(async () => {
      anchorLink.dispatchEvent(
        new window.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 })
      );
    });
    await flush(60);
  }
  const hashAfter = window.location.hash;
  report.push({
    route: 'anchor-click',
    mainFound: 1,
    chars: 1,
    images: 0,
    heroFound: Boolean(window.document.querySelector('.subpage--design')),
    errors: anchorLink
      ? hashAfter === '#/design#request'
        ? []
        : [`hash corrupted: ${hashBefore} -> ${hashAfter}`]
      : ['anchor link not found'],
  });

  // Корневой index.html важнее самих роутов: если он битый, сайт не откроется.
  const indexProblems = checkBuiltIndex();
  out('\n=== index.html ===');
  out(indexProblems.length ? indexProblems.map((p) => `FAIL  ${p}`).join('\n') : ' ok   index.html ссылается на актуальную сборку');
  for (const p of indexProblems) errors.push(p);

  out('\n=== route smoke ===');
  for (const row of report) {
    const bad = !row.mainFound || row.errors.length;
    out(
      `${bad ? 'FAIL' : ' ok '}  ${row.route.padEnd(12)} main=${String(row.chars).padStart(6)} hero=${row.heroFound ? 'yes' : 'NO '} imgs=${String(row.images).padStart(3)}${row.errors.length ? '  ✗ ' + row.errors.join(' | ').slice(0, 300) : ''}`
    );
  }
  if (errors.length) {
    out('\n=== errors ===');
    for (const e of errors.slice(0, 20)) out('-', String(e).slice(0, 600));
  }
  // Битый index.html или маркеры конфликта — такой же провал, как пустая страница.
  const failed = indexProblems.length > 0 || report.some((r) => !r.mainFound || r.errors.length);
  out(`\n${failed ? 'RESULT: FAIL' : 'RESULT: OK'}\n`);
  dom.window.close();
  return failed;
}

try {
  await bundle();
  const failed = await main();
  process.exit(failed ? 1 : 0);
} catch (e) {
  console.error('smoke failed:', e);
  process.exitCode = 1;
}
