// Грузим настоящую прод-сборку в jsdom (без подмены performance, чтобы избежать рекурсии).
import { JSDOM } from 'jsdom';
import fs from 'node:fs';
import path from 'node:path';

const html = fs.readFileSync('index.html', 'utf8');
const dom = new JSDOM(html, { url: 'https://portfolio.lednique.ru/', pretendToBeVisual: true });
const { window } = dom;
const doc = window.document;

window.matchMedia = (q) => ({ matches: false, media: q, addEventListener(){}, removeEventListener(){}, addListener(){}, removeListener(){} });
window.IntersectionObserver = class { observe(){} unobserve(){} disconnect(){} takeRecords(){return [];} };
window.ResizeObserver = class { observe(){} unobserve(){} disconnect(){} };
window.scrollTo = () => {};
window.HTMLElement.prototype.scrollIntoView = () => {};
window.requestIdleCallback = (cb) => window.setTimeout(() => cb({ timeRemaining: () => 8 }), 0);
window.cancelIdleCallback = (id) => window.clearTimeout(id);

const g = globalThis;
for (const k of ['window','document','navigator','location','history','HTMLElement','HTMLImageElement','Element','Node','CustomEvent','Event','MutationObserver','getComputedStyle','requestAnimationFrame','cancelAnimationFrame','matchMedia','IntersectionObserver','ResizeObserver','requestIdleCallback','cancelIdleCallback','Image','localStorage','DOMException','SVGElement','HTMLCanvasElement']) {
  if (window[k] !== undefined && g[k] === undefined) { try { g[k] = window[k]; } catch {} }
}

const errors = [];
window.addEventListener('error', (e) => errors.push('window.error: ' + e.message));
process.on('uncaughtException', (e) => errors.push('uncaught: ' + String(e?.stack || e).slice(0, 1200)));

const entry = 'assets/' + fs.readdirSync('assets').find((f) => /^app-.*\.js$/.test(f));
try {
  await import(path.resolve(entry));
  console.log('entry module executed:', entry);
} catch (e) {
  console.log('ENTRY THREW:', String(e?.stack || e).slice(0, 2000));
}

await new Promise((r) => setTimeout(r, 500));
console.log('root children:', doc.getElementById('root')?.children.length);
console.log('root text len:', (doc.getElementById('root')?.textContent || '').trim().length);
console.log('boot in dom:', !!doc.getElementById('boot'), '| boot class:', doc.getElementById('boot')?.className, '| html class:', doc.documentElement.className);
console.log('__ledniqueBoot:', typeof window.__ledniqueBoot, Object.keys(window.__ledniqueBoot || {}));
if (window.__ledniqueBoot) { window.__ledniqueBoot.finish(); await new Promise(r=>setTimeout(r,50)); console.log('after manual finish, boot class:', doc.getElementById('boot')?.className); }
errors.slice(0, 5).forEach((e) => console.log('ERR', e));
process.exit(0);
