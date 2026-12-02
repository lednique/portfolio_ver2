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

// Copy built app.html -> root index.html
fs.copyFileSync(path.join(distDir, 'app.html'), path.join(root, 'index.html'));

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
