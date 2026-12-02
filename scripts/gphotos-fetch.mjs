#!/usr/bin/env node
/* Обновление списка фотографий из альбомов Google Photos.
 *
 * Запускается GitHub Actions по расписанию (и вручную). Читает ссылки на
 * альбомы из content/site-data.json, скачивает страницы альбомов (в раннере
 * Actions нет CORS-ограничений) и складывает найденные фото в
 * content/gphotos.json. Сайт использует этот файл как резерв, если браузер не
 * смог открыть альбом напрямую — поэтому пользователю не нужно ничего
 * обновлять руками, а новые фото появляются сами.
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DATA_FILE = path.join(ROOT, 'content', 'site-data.json');
const OUT_FILE = path.join(ROOT, 'content', 'gphotos.json');

const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36';

// Ссылки, заданные в панели, могут быть короткими (photos.app.goo.gl/…):
// Google скрывает за ними канонический адрес альбома. Раскрываем их сами,
// иначе снимок сохранится под короткой ссылкой, а сайт будет искать её же —
// и не найдёт: ключи сравниваются без учёта параметров запроса.
async function expandShortLink(link, diagnostic = {}) {
  if (!/^https?:\/\/(www\.)?photos\.app\.goo\.gl\//i.test(link)) return link;
  const isAlbum = (value) =>
    /^https?:\/\/(www\.)?photos\.google\.[a-z.]+\/share\/[A-Za-z0-9_-]+/i.test(value);
  try {
    const { finalUrl, text: raw } = await googleFetch(link);
    // Страница короткой ссылки отдаёт адрес альбома внутри JS: он бывает
    // экранирован (\/), закодирован (%2F) или как \u002F — раскодируем заранее.
    const text = raw
      .replace(/\\\//g, '/')
      .replace(/\\u002[fF]/g, '/')
      .replace(/\\u003[aA]/g, ':')
      .replace(/%3A/gi, ':')
      .replace(/%2F/gi, '/');
    const candidates = [
      // 1. Каноническая ссылка страницы альбома.
      /<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i.exec(text)?.[1],
      // 2. Мобильная/десктопная версия: редирект на photos.google.com/share/…
      /https:\/\/photos\.google\.[a-z.]+\/share\/[A-Za-z0-9_-]+\?key=[A-Za-z0-9_-]+/i.exec(text)?.[0],
      // 3. Ссылка на отдельное фото: из неё собираем адрес альбома.
      /https:\/\/photos\.google\.[a-z.]+\/share\/[A-Za-z0-9_-]+\/photo\/[A-Za-z0-9_-]+\?key=[A-Za-z0-9_-]+/i.exec(
        text
      )?.[0],
      finalUrl,
    ].filter(Boolean);

    for (const candidate of candidates) {
      if (isAlbum(candidate)) {
        diagnostic.expanded = candidate.slice(0, 90);
        return candidate;
      }
      const photo = /\/share\/([A-Za-z0-9_-]+)\/photo\/[A-Za-z0-9_-]+\?key=([A-Za-z0-9_-]+)/i.exec(
        candidate
      );
      if (photo) {
        const album = `https://photos.google.com/share/${photo[1]}?key=${photo[2]}`;
        diagnostic.expanded = album.slice(0, 90);
        return album;
      }
    }
    diagnostic.expandMiss = `не нашёл адрес альбома (${text.length} байт)`;
    return link;
  } catch (error) {
    diagnostic.expandError = String(error.message || error);
    return link;
  }
}

function collectAlbumUrls(data) {
  const urls = new Set();
  const add = (value) => {
    const str = String(value || '').trim();
    if (/^https?:\/\/(www\.)?photos\.(google\.[a-z.]+|app\.goo\.gl)\//i.test(str)) urls.add(str);
  };
  add(data?.home?.aiAlbumUrl);
  add(data?.design?.identityAlbumUrl);
  add(data?.design?.infographicAlbumUrl);
  add(data?.ai?.heroAlbumUrl);
  add(data?.ai?.productAlbumUrl);
  add(data?.ai?.modelAlbumUrl);
  for (const g of data?.design?.galleries || []) add(g.albumUrl);
  return [...urls];
}

function decodeEntities(text) {
  return String(text)
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Та же логика, что в src/data/googlePhotos.js: все CDN-ссылки + alt по порядку. */
function extractPhotos(html, width = 1600) {
  const cdnBases = [];
  const seenBase = new Set();
  for (const m of html.matchAll(/https:\/\/lh3\.googleusercontent\.com\/pw\/([A-Za-z0-9_-]{20,})/g)) {
    const base = m[0];
    if (seenBase.has(base)) continue;
    seenBase.add(base);
    cdnBases.push(base);
  }

  const alts = [];
  for (const m of html.matchAll(/alt="([^"]{2,300})"/g)) {
    const value = decodeEntities(m[1]);
    if (value && !/^(фото|photo|image|изображение)$/i.test(value)) alts.push(value);
  }

  return cdnBases.map((base, index) => ({
    id: base,
    src: `${base}=w${Math.round(width)}`,
    alt: alts[index] || '',
  }));
}

/* ── Второй способ (как на lednique.ru): batchexecute ──────────────────────
   Share-страница отдаёт canonical-ссылку и ключ, а список медиа забирается
   внутренним RPC snAcKc. Он возвращает и ссылки на фото, и описания. */

function stripAntiHijack(raw) {
  return String(raw).replace(/^\)\]\}'\s*/, '');
}

async function googleFetch(startUrl, { method = 'GET', body, contentType } = {}) {
  const headers = {
    'User-Agent': UA,
    'Accept-Language': 'en-US,en;q=0.9,ru;q=0.8',
    Accept: 'text/html,application/xhtml+xml,application/json,*/*;q=0.8',
    Cookie:
      'SOCS=CAISNQgQEitib3FfaWRlbnRpdHlmcm9udGVuZHVpc2VydmVyXzIwMjMwODI5LjA3X3AxGgJVUyACGgYIgLC_pwY',
  };
  if (contentType) headers['Content-Type'] = contentType;
  const res = await fetch(startUrl, { method, headers, body, redirect: 'follow' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return { finalUrl: res.url || startUrl, text: await res.text() };
}

async function batchexecute(rpcId, entries, baseUrl) {
  const queryData = entries.map((payload) => [rpcId, JSON.stringify(payload), null, 'generic']);
  const body = new URLSearchParams();
  body.append('f.req', JSON.stringify([queryData]));
  const url = new URL('/_/PhotosUi/data/batchexecute', baseUrl).toString();
  const { text } = await googleFetch(url, {
    method: 'POST',
    body: body.toString(),
    contentType: 'application/x-www-form-urlencoded;charset=UTF-8',
  });
  try {
    return JSON.parse(stripAntiHijack(text));
  } catch {
    return [];
  }
}

function normalizeImageUrl(raw) {
  const str = String(raw || '');
  if (!/^https:\/\/lh\d+\.googleusercontent\.com\//i.test(str)) return '';
  return str.split('=')[0];
}

/** Список фото через внутренний API Google Photos (даёт ещё и описания). */
async function fetchAlbumViaRpc(url, diagnostic = {}) {
  const { finalUrl, text } = await googleFetch(url);
  const canonical =
    /<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i.exec(text)?.[1] || finalUrl;
  diagnostic.canonical = canonical.slice(0, 80);

  let albumId = '';
  try {
    const parts = new URL(canonical, finalUrl).pathname.split('/').filter(Boolean);
    albumId = parts[parts.length - 1] || '';
  } catch {
    albumId = '';
  }
  let key = '';
  try {
    key = new URL(canonical, finalUrl).searchParams.get('key') || '';
  } catch {
    key = '';
  }
  if (!key) key = /[?&]key=([^"'&<>\s]+)/.exec(text)?.[1] || '';
  diagnostic.albumId = albumId ? `${albumId.slice(0, 12)}…` : '';
  diagnostic.hasKey = Boolean(key);
  if (!albumId || !key) throw new Error('не нашёл id альбома или ключ доступа');

  const photos = [];
  let token = null;
  let pages = 0;
  do {
    if (pages++ > 30) break;
    const resp = await batchexecute('snAcKc', [[albumId, token, null, key]], canonical);
    const envelope = (Array.isArray(resp) ? resp : []).find(
      (item) => Array.isArray(item) && item[1] === 'snAcKc'
    );
    const inner = envelope && typeof envelope[2] === 'string' ? envelope[2] : '';
    if (!inner) break;
    let parsed;
    try {
      parsed = JSON.parse(inner);
    } catch {
      break;
    }
    const rows = Array.isArray(parsed?.[1]) ? parsed[1] : [];
    for (const row of rows) {
      const id = Array.isArray(row) && typeof row[0] === 'string' ? row[0] : '';
      const src = Array.isArray(row?.[1]) ? normalizeImageUrl(row[1][0]) : '';
      if (id && src) photos.push({ id, src, alt: '' });
    }
    token = parsed?.[2] ?? null;
  } while (token);

  diagnostic.rpcPhotos = photos.length;
  if (!photos.length) throw new Error('RPC вернул пустой список');

  // Описания фото (alt) забираем отдельным RPC fDcn4b — пачками, как на
  // lednique.ru: это подписи автора, а не «IMG_1234».
  const described = await Promise.all(
    chunk(photos, 400).map(async (part) => {
      try {
        const resp = await batchexecute(
          'fDcn4b',
          part.map((photo) => [photo.id, null, key]),
          canonical
        );
        const found = new Map();
        for (const envelope of Array.isArray(resp) ? resp : []) {
          if (!Array.isArray(envelope) || envelope[1] !== 'fDcn4b') continue;
          let parsed = [];
          try {
            parsed = JSON.parse(envelope[2] || '[]');
          } catch {
            continue;
          }
          for (const entry of Array.isArray(parsed) ? parsed : []) {
            const id = Array.isArray(entry) && typeof entry[0] === 'string' ? entry[0] : '';
            const description = Array.isArray(entry) && typeof entry[1] === 'string' ? entry[1].trim() : '';
            if (id && description) found.set(id, description);
          }
        }
        return found;
      } catch {
        return new Map();
      }
    })
  );
  const descriptions = new Map(described.flatMap((map) => [...map]));
  for (const photo of photos) {
    if (descriptions.has(photo.id)) photo.alt = descriptions.get(photo.id);
  }
  diagnostic.rpcDescribed = descriptions.size;

  return photos;
}

function chunk(list, size) {
  const parts = [];
  for (let i = 0; i < list.length; i += size) parts.push(list.slice(i, i + size));
  return parts;
}

async function fetchAlbum(url, diagnostic = {}) {
  const res = await fetch(url, {
    redirect: 'follow',
    headers: {
      'User-Agent': UA,
      'Accept-Language': 'ru-RU,ru;q=0.9,en;q=0.8',
      Accept: 'text/html,application/xhtml+xml',
      // Обходим страницу согласия Google, иначе вместо альбома придёт заглушка.
      Cookie: 'SOCS=CAISNQgQEitib3FfaWRlbnRpdHlmcm9udGVuZHVpc2VydmVyXzIwMjMwODI5LjA3X3AxGgJVUyACGgYIgLC_pwY',
    },
  });
  diagnostic.status = res.status;
  diagnostic.finalUrl = res.url;
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const html = await res.text();
  diagnostic.bytes = html.length;
  diagnostic.hasPhotoId = /AF1Qip/.test(html);
  diagnostic.hasCdn = /lh3\.googleusercontent/.test(html);
  diagnostic.cdnHits = (html.match(/https:\/\/lh3\.googleusercontent\.com\/pw\//g) || []).length;
  diagnostic.photoIdHits = (html.match(/AF1Qip/g) || []).length;
  const photos = extractPhotos(html);
  if (!photos.length) throw new Error('фото в разметке не найдено');
  return photos;
}

async function main() {
  if (!fs.existsSync(DATA_FILE)) {
    console.error('Нет content/site-data.json');
    process.exit(1);
  }
  const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  const urls = collectAlbumUrls(data);
  if (!urls.length) {
    console.log('Ссылок на альбомы нет — нечего обновлять.');
    fs.writeFileSync(OUT_FILE, `${JSON.stringify({ updatedAt: new Date().toISOString(), albums: {} }, null, 2)}\n`);
    return;
  }

  const previous = fs.existsSync(OUT_FILE) ? JSON.parse(fs.readFileSync(OUT_FILE, 'utf8')) : { albums: {} };
  const albums = { ...(previous.albums || {}) };
  const errors = [];

  for (const shortUrl of urls) {
    const diagnostic = {};
    // Короткую ссылку раскрываем до канонической: под ней же сайт найдёт снимок.
    const url = await expandShortLink(shortUrl, diagnostic);
    if (url !== shortUrl) albums[url] = albums[shortUrl] || { photos: [] };
    try {
      let photos = [];
      try {
        photos = await fetchAlbumViaRpc(url, diagnostic);
      } catch (rpcError) {
        diagnostic.rpcError = String(rpcError.message || rpcError);
        photos = await fetchAlbum(url, diagnostic);
      }
      const entry = { updatedAt: new Date().toISOString(), photos };
      albums[url] = entry;
      // Один и тот же снимок кладём и под короткой ссылкой: в данных сайта
      // может остаться именно она, и тогда галерея всё равно найдёт фото.
      if (shortUrl !== url) albums[shortUrl] = entry;
      console.log(`✓ ${photos.length} фото — ${url.slice(0, 60)}…`, diagnostic);
    } catch (error) {
      // Не затираем прошлый удачный снимок: пусть сайт покажет его.
      console.warn(`✗ ${url.slice(0, 60)}… — ${error.message}`, diagnostic);
      errors.push({ url, error: String(error.message || error), ...diagnostic });
    }
  }

  const payload = `${JSON.stringify({ updatedAt: new Date().toISOString(), albums, errors }, null, 2)}\n`;
  fs.writeFileSync(OUT_FILE, payload);

  console.log('Записано content/gphotos.json');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
