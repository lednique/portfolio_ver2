import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
// Сборка Vite: app-* и chunk-* (js/css/шрифты/картинки).
const BUILD_ASSET_RE = /^(app|chunk)-[A-Za-z0-9_-]+\.(js|css|svg|woff2?|png|webp|jpg|jpeg|gif|avif)$/;
// Файлы из assets/ вне сборки (логотипы, poster, favicon и т.п.) — хеш не
// совпадает с форматом выше, поэтому они не удаляются.
const ALL_ASSETS_RE = BUILD_ASSET_RE;

const distDir = path.join(root, 'dist');
const distAssetsDir = path.join(distDir, 'assets');
const rootAssetsDir = path.join(root, 'assets');

// Remove previous build bundles in root assets/
for (const entry of fs.readdirSync(rootAssetsDir)) {
  if (ALL_ASSETS_RE.test(entry)) {
    fs.unlinkSync(path.join(rootAssetsDir, entry));
  }
}

// Copy freshly built assets into root assets/
if (fs.existsSync(distAssetsDir)) {
  for (const entry of fs.readdirSync(distAssetsDir)) {
    const from = path.join(distAssetsDir, entry);
    const to = path.join(rootAssetsDir, entry);
    // Тот же контент-хеш мог остаться от прошлой сборки (сейчас это app-*.css,
    // который одновременно лежит в бандле и в <link>) — перезаписываем, а не падаем.
    try {
      fs.copyFileSync(from, to);
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      fs.chmodSync(to, 0o644);
      fs.copyFileSync(from, to);
    }
  }
}

// Данные Google Photos кладём рядом с index.html: страница читает их локально,
// без CORS и прокси. Файл обновляется workflow'ом (content/gphotos.json).
{
  const gphotos = path.join(root, 'content', 'gphotos.json');
  if (fs.existsSync(gphotos)) {
    fs.copyFileSync(gphotos, path.join(root, 'gphotos.json'));
  }
}

// --- Preserve: пользовательские правки в корневом index.html -----------------
// Раньше index.html перезаписывался сборкой целиком, и ручные правки владельца
// (метатеги, скрипт темы/языка) терялись. Теперь содержимое <head> из текущего
// index.html переносится в свежую сборку, а ссылки на бандлы берутся из dist:
// их хеши меняются на каждой сборке.
const CONFLICT_RE = /^(<{7}|={7}|>{7})(\s|$)/m;

// Разбираем <head> на узлы верхнего уровня: так многострочные инлайн-скрипты
// переносятся целиком и не дублируются.
const HEAD_NODE_RE =
  /<(script|style|link|meta|title)\b[^>]*?(?:\/>|>[\s\S]*?<\/\1>|>)/gi;

function headNodes(head) {
  const nodes = [];
  for (const match of head.matchAll(HEAD_NODE_RE)) {
    const raw = match[0];
    const tag = match[1].toLowerCase();
    const body = raw.replace(/^<[^>]*>/, '').replace(/<\/[a-z]+>$/, '').trim();
    const attr = (name) => new RegExp(`\\b${name}=["']([^"']*)["']`, 'i').exec(raw)?.[1] || '';
    let key;
    if (tag === 'title') key = 'title';
    else if (tag === 'script') key = attr('src') ? `script:${attr('src')}` : `script:${body}`;
    else if (tag === 'style') key = `style:${body}`;
    else if (tag === 'link') key = `link:${attr('rel')}:${attr('href')}`;
    else key = `meta:${attr('name') || attr('property') || attr('http-equiv') || body}`;
    nodes.push({ raw: raw.trim(), tag, key });
  }
  return nodes;
}

// Строки самой сборки (скрипт входа, preload/modulepreload, стили бандла).
function isBuildNode(node, html) {
  if (node.tag === 'script' && /\bsrc=["'][^"']*assets\//.test(node.raw)) return true;
  if (node.tag === 'link' && /\bhref=["'][^"']*assets\//.test(node.raw)) return true;
  // Инлайн-скрипт из шаблона Vite (в dist/app.html его нет) — не дублируем.
  return false;
}

function readExistingIndex() {
  const file = path.join(root, 'index.html');
  if (!fs.existsSync(file)) return '';
  const html = fs.readFileSync(file, 'utf8');
  if (CONFLICT_RE.test(html)) {
    // Файл с маркерами конфликта сборку не подменит, а сайт сломал бы.
    console.warn('index.html содержит маркеры конфликта git — берём версию из сборки.');
    return '';
  }
  return html;
}

function transferHead(existing, built) {
  if (!existing) return built;
  const headRe = /<head>([\s\S]*?)<\/head>/i;
  const oldHead = headRe.exec(existing)?.[1];
  const newHead = headRe.exec(built)?.[1];
  if (!oldHead || !newHead) return built;

  const builtKeys = new Set(headNodes(newHead).map((node) => node.key));
  const kept = headNodes(oldHead)
    // Ссылки на бандлы всегда берём из свежей сборки.
    .filter((node) => !isBuildNode(node, existing))
    // Дубли не переносим: свежая версия из dist важнее.
    .filter((node) => !builtKeys.has(node.key))
    // Страховка от неразрешённых конфликтов, попавших внутрь узла.
    .filter((node) => !CONFLICT_RE.test(node.raw))
    .map((node) => {
      const raw = /\n/.test(node.raw) ? node.raw : node.raw.replace(/\s+/g, ' ').trim();
      return raw
        .split('\n')
        .map((line, i) => (i === 0 ? `    ${line}` : line))
        .join('\n');
    })
    .join('\n');

  // Многострочные инлайн-скрипты сохраняем как есть, остальные узлы — одной
  // строкой, чтобы вёрстка <head> оставалась читаемой.
  return built.replace(headRe, `<head>\n${kept}\n${newHead.trim()}\n  </head>`);
}

// Copy built app.html -> root index.html (с сохранением правок в <head>)
const existingIndex = readExistingIndex();
const builtHtml = fs.readFileSync(path.join(distDir, 'app.html'), 'utf8');
const finalHtml = transferHead(existingIndex, builtHtml);
if (CONFLICT_RE.test(finalHtml)) {
  throw new Error('Сборка index.html содержит маркеры конфликта git — релиз остановлен.');
}
fs.writeFileSync(path.join(root, 'index.html'), finalHtml);

// --- Prune: в корне должна остаться только актуальная сборка ----------------
{
  const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const alive = new Set();
  const queue = [];

  // Точки входа: все ассеты, на которые ссылается index.html (entry js, css,
  // modulepreload-чанки, favicon, og-картинка).
  for (const m of indexHtml.matchAll(/assets\/([A-Za-z0-9._-]+)/g)) {
    if (!alive.has(m[1])) {
      alive.add(m[1]);
      queue.push(m[1]);
    }
  }

  // Транзитивно: js/css ссылаются друг на друга и на шрифты (./app-*.woff2).
  while (queue.length) {
    const name = queue.pop();
    const file = path.join(rootAssetsDir, name);
    if (!/\.(js|css)$/.test(name) || !fs.existsSync(file)) continue;
    const code = fs.readFileSync(file, 'utf8');
    for (const m of code.matchAll(/((?:app|chunk)-[A-Za-z0-9_-]+\.(?:js|css|woff2|svg|png|webp))/g)) {
      if (!alive.has(m[1])) {
        alive.add(m[1]);
        queue.push(m[1]);
      }
    }
  }

  let pruned = 0;
  for (const name of fs.readdirSync(rootAssetsDir)) {
    if (!ALL_ASSETS_RE.test(name)) continue;
    if (alive.has(name)) continue;
    fs.unlinkSync(path.join(rootAssetsDir, name));
    pruned += 1;
  }

  const missing = [...alive].filter((name) => !fs.existsSync(path.join(rootAssetsDir, name)));
  if (missing.length) {
    throw new Error('Сборка неполная, нет файлов: ' + missing.join(', '));
  }
  console.log(
    `Pruned ${pruned} stale asset files; ${alive.size} files belong to this build.`
  );
}

// Write lightweight legacy/direct route HTML redirects for GitHub Pages compatibility
const redirects = {
  'graphic.html': '#/design',
  'design.html': '#/design',
  'ai.html': '#/ai',
  'ar.html': '#/ar',
  'resume.html': '#/resume',
  'admin.html': '#/admin',
};

for (const [file, hash] of Object.entries(redirects)) {
  const html = `<!doctype html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="refresh" content="0; url=./index.html${hash}" />
  <title>lednique – portfolio</title>
  <script>location.replace('./index.html${hash}');</script>
</head>
<body style="background:#000;color:#fff;font-family:sans-serif;padding:40px;">
  <a href="./index.html${hash}" style="color:#cbff31;">Перейти →</a>
</body>
</html>
`;
  fs.writeFileSync(path.join(root, file), html, 'utf8');
}

console.log('Synced dist build into repository root (index.html + assets/ + route redirects).');
