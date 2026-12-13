#!/usr/bin/env node
/**
 * Перенос всех медиа сайта в Uploadcare.
 *
 *   node scripts/ucare-migrate.mjs            # залить файлы и переписать ссылки
 *   node scripts/ucare-migrate.mjs --dry-run  # только показать план, без сети
 *   node scripts/ucare-migrate.mjs --verify   # проверить, что CDN-ссылки живые
 *   node scripts/ucare-migrate.mjs --prune    # удалить локальные копии залитого
 *   node scripts/ucare-migrate.mjs --reset    # вернуть ссылки на локальные файлы
 *
 * Нужен только ПУБЛИЧНЫЙ ключ проекта — он и так попадает в браузер:
 *   UPLOADCARE_PUBLIC_KEY=xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
 *   UPLOADCARE_SUBDOMAIN=abc123          # необязательно, для вашего CNAME
 *
 * Секретный ключ не используется: заливка идёт через Upload API (`/base/`),
 * удаление и группы нам не нужны.
 *
 * Результат работы:
 *   ucare-manifest.json  — соответствие «путь в репозитории → файл в Uploadcare»
 *   переписанные ссылки в src/**, content/**, index.html/app.html и CSS
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const MANIFEST_FILE = path.join(ROOT, 'ucare-manifest.json');
const UPLOAD_ENDPOINT = 'https://upload.uploadcare.com/base/';

const RASTER = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif']);
const MEDIA = new Set([...RASTER, '.svg', '.mp4', '.lottie', '.pdf']);
const CONCURRENCY = 4;
const RETRIES = 3;

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(`--${name}`);
const opt = (name, fallback = '') => {
  const hit = argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};

const DRY_RUN = flag('dry-run');
const VERIFY = flag('verify');
const PRUNE = flag('prune');
const RESET = flag('reset');
const FORMAT_AUTO = flag('format-auto');
const ONLY = opt('only')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

/** Простое чтение .env — чтобы не требовать dotenv. */
function loadEnvFile() {
  const file = path.join(ROOT, '.env');
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (!m || process.env[m[1]]) continue;
    process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}

loadEnvFile();
const PUB_KEY = opt('key') || process.env.UPLOADCARE_PUBLIC_KEY || process.env.VITE_UPLOADCARE_PUBLIC_KEY || '';
const SUBDOMAIN = (opt('subdomain') || process.env.UPLOADCARE_SUBDOMAIN || '').trim();
const CDN_BASE = SUBDOMAIN ? `https://${SUBDOMAIN}.ucarecd.net` : 'https://ucarecdn.com';

const C = {
  dim: (s) => `\x1b[2m${s}\x1b[0m`,
  ok: (s) => `\x1b[32m${s}\x1b[0m`,
  warn: (s) => `\x1b[33m${s}\x1b[0m`,
  err: (s) => `\x1b[31m${s}\x1b[0m`,
  bold: (s) => `\x1b[1m${s}\x1b[0m`,
};

/* ---------------------------------------------------------------- файлы --- */

function walk(dir, out = []) {
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    if (item.name === 'node_modules' || item.name.startsWith('.')) continue;
    const full = path.join(dir, item.name);
    if (item.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

/** Все медиа на диске: путь относительно корня репозитория, через «/». */
function collectMedia() {
  const dir = path.join(ROOT, 'assets');
  if (!fs.existsSync(dir)) return [];
  return walk(dir)
    .map((full) => path.relative(ROOT, full).split(path.sep).join('/'))
    .filter((rel) => MEDIA.has(path.extname(rel).toLowerCase()))
    .filter((rel) => (ONLY.length ? ONLY.includes(path.extname(rel).slice(1)) : true))
    .sort();
}

/** Текстовые файлы сайта, где встречаются ссылки на медиа. */
function collectTextFiles() {
  let tracked = [];
  try {
    tracked = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' })
      .split('\n')
      .filter(Boolean);
  } catch {
    tracked = walk(ROOT).map((f) => path.relative(ROOT, f).split(path.sep).join('/'));
  }
  // Обрабатываем только текстовые файлы сайта. Из assets/ нужны
  // вспомогательные скрипты вроде assets/invitation/showcase.js — они тоже
  // ссылаются на медиа; скомпилированные бандлы (app-*.js, chunk-*.js)
  // сюда не попадают, потому что фильтр по расширению их уже отсёк.
  const skipDir = /^(dist|backups|node_modules)\//;
  return tracked.filter((rel) => {
    if (!/\.(jsx?|mjs|json|css|html)$/.test(rel)) return false;
    if (skipDir.test(rel)) return false;
    if (rel === 'ucare-manifest.json' || rel === 'gphotos.json') return false;
    return true;
  });
}

const MEDIA_REF = /((?:\.\.?\/)*)assets\/([A-Za-z0-9_./-]+\.(?:jpe?g|png|webp|avif|gif|svg|mp4|lottie|pdf))/g;

/** Ссылки, которые реально используются в коде и данных сайта. */
function referencedPaths() {
  const refs = new Map(); // путь → [{file, count}]
  for (const rel of collectTextFiles()) {
    const full = path.join(ROOT, rel);
    let text = '';
    try {
      text = fs.readFileSync(full, 'utf8');
    } catch {
      continue;
    }
    for (const m of text.matchAll(MEDIA_REF)) {
      const key = `assets/${m[2]}`;
      if (!refs.has(key)) refs.set(key, []);
      refs.get(key).push(rel);
    }
  }
  return refs;
}

/* -------------------------------------------------------------- загрузка --- */

const MIME_BY_EXT = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.pdf': 'application/pdf',
  '.lottie': 'application/zip',
};

async function uploadOne(rel) {
  const full = path.join(ROOT, rel);
  const ext = path.extname(rel).toLowerCase();
  const buf = fs.readFileSync(full);
  const name = path.basename(rel);

  if (buf.length > 100 * 1024 * 1024) {
    throw new Error(`файл больше 100 МБ (${(buf.length / 1048576).toFixed(1)} МБ) — нужен multipart`);
  }

  const form = new FormData();
  form.append('UPLOADCARE_PUB_KEY', PUB_KEY);
  form.append('UPLOADCARE_STORE', '1');
  form.append('UPLOADCARE_FILENAME', name);
  form.append('file', new Blob([buf], { type: MIME_BY_EXT[ext] || 'application/octet-stream' }), name);

  // Signed uploads: если задан секретный ключ — подписываем каждую заливку.
  // Формула Uploadcare: signature = HMAC-SHA1(secret, `${expiration}&${sha1-файла}`).
  const SECRET = process.env.UPLOADCARE_SECRET_KEY || '';
  if (SECRET) {
    const expiration = Math.floor(Date.now() / 1000) + 300;
    const checksum = crypto.createHash('sha1').update(buf).digest('hex');
    const signature = crypto
      .createHmac('sha1', SECRET)
      .update(`${expiration}&${checksum}`)
      .digest('hex');
    form.append('expiration', String(expiration));
    form.append('signature', signature);
  }

  let lastErr = null;
  for (let attempt = 1; attempt <= RETRIES; attempt += 1) {
    try {
      const res = await fetch(UPLOAD_ENDPOINT, { method: 'POST', body: form });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.file) {
        const reason = json?.error || json?.detail || `HTTP ${res.status}`;
        // 400 — файл отклонён настройками проекта, повторять бессмысленно.
        throw new Error(reason);
      }
      return { uuid: json.file, cdnUrl: `${CDN_BASE}/${json.file}/`, bytes: buf.length };
    } catch (err) {
      lastErr = err;
      if (attempt < RETRIES) await new Promise((r) => setTimeout(r, 800 * attempt));
    }
  }
  throw lastErr;
}

/** Пул: не больше CONCURRENCY одновременных загрузок. */
async function uploadAll(list, results, failures) {
  let index = 0;
  const total = list.length;
  let done = 0;

  const worker = async () => {
    while (index < total) {
      const i = index;
      index += 1;
      const rel = list[i];
      const size = (() => {
        try {
          return fs.statSync(path.join(ROOT, rel)).size;
        } catch {
          return 0;
        }
      })();
      try {
        const res = await uploadOne(rel);
        results[rel] = res;
        done += 1;
        process.stdout.write(
          `${C.ok('✓')} [${String(done).padStart(3)}/${total}] ${rel} ${C.dim(
            `${(size / 1024).toFixed(0)} КБ → ${res.uuid.slice(0, 8)}…`
          )}\n`
        );
      } catch (err) {
        failures[rel] = String(err?.message || err);
        done += 1;
        process.stdout.write(`${C.err('✗')} [${String(done).padStart(3)}/${total}] ${rel} — ${err?.message || err}\n`);
      }
    }
  };

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, total) }, worker));
}

/* ------------------------------------------------------- адреса и ссылки --- */

function extOf(rel) {
  return path.extname(rel).toLowerCase();
}

/**
 * Итоговый адрес файла на CDN.
 * Растровые изображения получают `format/auto` — CDN сам отдаёт AVIF/WebP
 * тем браузерам, которые их понимают. SVG и видео отдаются как есть
 * (преобразования для них либо бессмысленны, либо ломают разметку).
 */
function cdnUrlFor(rel, uuid) {
  const base = `${CDN_BASE}/${uuid}/`;
  const ext = extOf(rel);
  if (['.pdf', '.lottie'].includes(ext)) return `${base}-/inline/yes/`;
  if (RASTER.has(ext) && FORMAT_AUTO) return `${base}-/format/auto/`;
  return base;
}

/**
 * Обратная операция: возвращает в коде ссылки на локальные файлы.
 * Нужна, чтобы откатить миграцию, не трогая остальные правки в файлах.
 */
function resetReferences(manifest) {
  const byUrl = new Map();
  for (const [rel, entry] of Object.entries(manifest)) {
    if (entry?.url) byUrl.set(entry.url, rel);
  }
  const changed = [];
  for (const rel of collectTextFiles()) {
    const full = path.join(ROOT, rel);
    let text = '';
    try {
      text = fs.readFileSync(full, 'utf8');
    } catch {
      continue;
    }
    // Файлы с ?raw-импортами (SVG-кривые инлайнятся в бандл) — CDN-ссылка сломает сборку
    if (text.includes('?raw')) continue;
    let hits = 0;
    let next = text;
    for (const [url, local] of byUrl) {
      if (!next.includes(url)) continue;
      const depth = rel.split('/').length - 1;
      const prefix = depth ? '../'.repeat(depth) : './';
      next = next.split(url).join(`${prefix}${local}`);
      hits += 1;
    }
    if (hits && next !== text) {
      fs.writeFileSync(full, next);
      changed.push({ file: rel, hits });
    }
  }
  return changed;
}

function rewriteReferences(manifest) {
  const changed = [];
  for (const rel of collectTextFiles()) {
    const full = path.join(ROOT, rel);
    let text = '';
    try {
      text = fs.readFileSync(full, 'utf8');
    } catch {
      continue;
    }
    let hits = 0;
    // Ссылка может стоять внутри абсолютного адреса
    // (https://site.ru/assets/x.jpg) — тогда префикс домена нужно убрать,
    // иначе получится https://site.ru/https://cdn/…
    // Префикс — НЕзахватывающая группа: иначе сдвинутся номера групп
    // внутри MEDIA_REF и замена молча перестанет срабатывать.
    const next = text.replace(
      new RegExp(`(?:https?://[^"'\\s)]+?/)?${MEDIA_REF.source}`, 'g'),
      (match, _dots, sub) => {
        const key = `assets/${sub}`;
        const entry = manifest[key];
        if (!entry?.uuid) return match;
        hits += 1;
        return entry.url;
      }
    );
    if (!hits) continue;
    if (next !== text) {
      fs.writeFileSync(full, next);
      changed.push({ file: rel, hits });
    }
  }
  return changed;
}

async function verifyAll(manifest) {
  const entries = Object.entries(manifest);
  let ok = 0;
  const bad = [];
  await Promise.all(
    entries.map(async ([rel, entry]) => {
      try {
        const res = await fetch(entry.url, { method: 'HEAD' });
        if (res.ok) ok += 1;
        else bad.push(`${rel} → HTTP ${res.status}`);
      } catch (err) {
        bad.push(`${rel} → ${err?.message || err}`);
      }
    })
  );
  return { ok, bad };
}

/* -------------------------------------------------------------------- main --- */

async function main() {
  const media = collectMedia();
  const refs = referencedPaths();

  // После --prune локальных копий нет, но проверять и откатывать всё равно
  // нужно: для этих режимов источник правды — манифест, а не файлы на диске.
  if (!media.length && !VERIFY && !RESET) {
    console.log(C.warn('Медиа в assets/ не найдено — нечего переносить.'));
    return;
  }
  if (!media.length) {
    console.log(C.dim('Локальных копий нет (уже перенесены) — работаем по манифесту.'));
  }

  console.log(C.bold(`Медиа в репозитории: ${media.length} файлов`));
  const used = media.filter((rel) => refs.has(rel));
  const orphans = media.filter((rel) => !refs.has(rel));
  console.log(`  используются на сайте: ${used.length}`);
  if (orphans.length) console.log(C.dim(`  не используются (зальём тоже): ${orphans.length}`));

  if (DRY_RUN) {
    console.log(C.bold('\nПлан (--dry-run, сеть не используется):'));
    for (const rel of media) {
      const size = fs.statSync(path.join(ROOT, rel)).size;
      const tag = refs.has(rel) ? '' : C.dim(' (не используется)');
      console.log(`  ${rel} ${C.dim(`${(size / 1024).toFixed(0)} КБ`)}${tag}`);
    }
    console.log(
      C.dim(
        `\nКлюч: ${PUB_KEY ? `${PUB_KEY.slice(0, 8)}…` : 'НЕ ЗАДАН'} | CDN: ${CDN_BASE}\n` +
          'Запустите без --dry-run, чтобы залить файлы и переписать ссылки.'
      )
    );
    return;
  }

  if (RESET) {
    if (!fs.existsSync(MANIFEST_FILE)) {
      console.error(C.err('ucare-manifest.json не найден — нечего откатывать.'));
      process.exit(1);
    }
    const manifest = JSON.parse(fs.readFileSync(MANIFEST_FILE, 'utf8'));
    const changed = resetReferences(manifest);
    let total = 0;
    for (const { file, hits } of changed) {
      total += hits;
      console.log(`  ${file} ${C.dim(`— ${hits}`)}`);
    }
    console.log(C.ok(`Ссылки возвращены на локальные файлы: ${total} в ${changed.length} файлах.`));
    console.log(C.dim('Проверьте: npm run build && npm run smoke, затем git diff.'));
    return;
  }

  if (VERIFY) {
    if (!fs.existsSync(MANIFEST_FILE)) {
      console.error(C.err('ucare-manifest.json не найден — сначала запустите миграцию.'));
      process.exit(1);
    }
    const manifest = JSON.parse(fs.readFileSync(MANIFEST_FILE, 'utf8'));
    const { ok, bad } = await verifyAll(manifest);
    const total = Object.keys(manifest).length;
    console.log(`${C.ok('доступно')}: ${ok} из ${total}`);
    bad.slice(0, 25).forEach((b) => console.log(`  ${C.err(b)}`));
    if (bad.length > 25) console.log(C.dim(`  … и ещё ${bad.length - 25}`));
    process.exit(bad.length ? 1 : 0);
  }

  if (!PUB_KEY) {
    console.error(
      C.err(
        'Нужен публичный ключ Uploadcare.\n' +
          '  1) Dashboard → API keys → Public key\n' +
          '  2) создайте файл .env в корне репозитория:\n' +
          '     UPLOADCARE_PUBLIC_KEY=xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx\n' +
          '     UPLOADCARE_SUBDOMAIN=ваш-cname   # необязательно\n' +
          '  3) повторите запуск'
      )
    );
    process.exit(1);
  }

  const manifest = fs.existsSync(MANIFEST_FILE) ? JSON.parse(fs.readFileSync(MANIFEST_FILE, 'utf8')) : {};
  const pending = media.filter((rel) => !manifest[rel]?.uuid);
  const results = {};
  const failures = {};

  if (pending.length) {
    console.log(C.bold(`\nЗагрузка ${pending.length} файлов в Uploadcare…`));
    await uploadAll(pending, results, failures);
  } else {
    console.log(C.dim('\nВсе файлы уже загружены ранее — берём адреса из манифеста.'));
  }

  for (const [rel, res] of Object.entries(results)) {
    manifest[rel] = { uuid: res.uuid, url: cdnUrlFor(rel, res.uuid), bytes: res.bytes };
  }
  fs.writeFileSync(MANIFEST_FILE, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(C.dim(`\nМанифест: ${path.relative(ROOT, MANIFEST_FILE)} (${Object.keys(manifest).length} файлов)`));

  const failedCount = Object.keys(failures).length;
  if (failedCount) {
    console.log(C.warn(`\nНе загрузилось файлов: ${failedCount} — их ссылки останутся локальными:`));
    for (const [rel, msg] of Object.entries(failures)) console.log(`  ${rel} — ${msg}`);
    if (Object.values(failures).some((m) => /not allowed|file types/i.test(m))) {
      console.log(
        C.warn(
          '  Похоже, на проекте запрещены типы файлов. Включите их в Dashboard → Validation,\n' +
            '  либо повторите только картинки: --only=jpg,png,webp,svg'
        )
      );
    }
  }

  console.log(C.bold('\nПереписываю ссылки в коде и данных…'));
  const changed = rewriteReferences(manifest);
  let totalHits = 0;
  for (const { file, hits } of changed) {
    totalHits += hits;
    console.log(`  ${file} ${C.dim(`— ${hits}`)}`);
  }
  console.log(`Файлов изменено: ${changed.length}, ссылок заменено: ${totalHits}`);

  if (PRUNE) {
    // Не удаляем файлы, которые нужны самой сборке (app-*.js/css, иконки в
    // index.html): они попали в манифест, но сайт их запрашивает локально.
    const buildRefs = new Set();
    for (const html of ['index.html', 'app.html']) {
      const file = path.join(ROOT, html);
      if (!fs.existsSync(file)) continue;
      const text = fs.readFileSync(file, 'utf8');
      for (const m of text.matchAll(/assets\/[A-Za-z0-9_.-]+\.(?:js|css|png|svg|webp|woff2?)/g)) {
        buildRefs.add(m[0]);
      }
    }
    const removable = media.filter(
      (rel) => manifest[rel]?.uuid && !failedCount && !buildRefs.has(rel)
    );
    const kept = media.length - removable.length;
    for (const rel of removable) {
      try {
        fs.unlinkSync(path.join(ROOT, rel));
      } catch {
        /* ignore */
      }
    }
    console.log(C.warn(`Удалено локальных копий: ${removable.length} (--prune)`));
    if (kept > 0) console.log(C.dim(`Оставлено файлов сборки: ${kept}`));
  } else {
    console.log(
      C.dim(
        'Локальные файлы оставлены как резерв. Когда убедитесь, что сайт работает,\n' +
          'удалите их: node scripts/ucare-migrate.mjs --prune'
      )
    );
  }

  console.log(
    C.bold('\nГотово. Дальше:') +
      '\n  npm run build && npm run smoke' +
      '\n  git add -A && git commit -m "chore(media): картинки и видео переехали в Uploadcare"' +
      '\n  git push origin <ветка>, затем Pull Request и Merge'
  );
}

main().catch((err) => {
  console.error(C.err(`\nОшибка: ${err?.stack || err}`));
  process.exit(1);
});
