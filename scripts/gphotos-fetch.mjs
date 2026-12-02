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

/** Та же логика, что в src/data/googlePhotos.js — плитки «id + CDN + alt». */
function extractPhotos(html, width = 1600) {
  const tags = [
    ...html.matchAll(/\/photo\/(AF1Qip[A-Za-z0-9_-]{10,})/g),
    ...html.matchAll(/data-photo-id="(AF1Qip[A-Za-z0-9_-]{10,})"/g),
    ...html.matchAll(/(https:\/\/lh3\.googleusercontent\.com\/pw\/[A-Za-z0-9_-]{20,})/g),
    ...html.matchAll(/alt="([^"]{2,300})"/g),
  ].map((match) => ({
    at: match.index,
    value: match[1],
    kind: match[0].startsWith('https://')
      ? 'cdn'
      : match[0].startsWith('alt=')
        ? 'alt'
        : 'id',
  }));

  tags.sort((a, b) => a.at - b.at);

  const groups = [];
  let current = null;
  for (const tag of tags) {
    if (tag.kind === 'id') {
      if (current && (current.id || current.src)) groups.push(current);
      current = { id: tag.value, src: '', alt: '' };
      continue;
    }
    if (!current) current = { id: '', src: '', alt: '' };
    if (tag.kind === 'cdn' && !current.src) current.src = tag.value;
    else if (tag.kind === 'alt' && !current.alt) current.alt = decodeEntities(tag.value);
  }
  if (current && (current.id || current.src)) groups.push(current);

  const photos = [];
  const seen = new Set();
  for (const group of groups) {
    if (!group.src) continue;
    const src = `${String(group.src).split('=')[0]}=w${width}`;
    if (seen.has(src)) continue;
    seen.add(src);
    photos.push({ id: group.id || src, src, alt: group.alt || '' });
  }
  return photos;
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

  for (const url of urls) {
    const diagnostic = {};
    try {
      const photos = await fetchAlbum(url, diagnostic);
      albums[url] = { updatedAt: new Date().toISOString(), photos };
      console.log(`✓ ${photos.length} фото — ${url.slice(0, 60)}…`, diagnostic);
    } catch (error) {
      // Не затираем прошлый удачный снимок: пусть сайт покажет его.
      console.warn(`✗ ${url.slice(0, 60)}… — ${error.message}`, diagnostic);
      errors.push({ url, error: String(error.message || error), ...diagnostic });
    }
  }

  fs.writeFileSync(
    OUT_FILE,
    `${JSON.stringify({ updatedAt: new Date().toISOString(), albums, errors }, null, 2)}\n`
  );
  console.log('Записано content/gphotos.json');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
