/* Живая загрузка фотографий из публичного альбома Google Photos.
 *
 * Google не отдаёт API для чужих сайтов и не разрешает CORS на страницу
 * альбома, поэтому список фото добывается каскадом через публичный прокси,
 * который умеет отдавать сырой HTML: тогда из разметки берутся id фотографий
 * (AF1Qip…) и ссылки CDN lh3.googleusercontent.com, включая подписи.
 *
 * ВАЖНО: ничего не кэшируем в данных сайта — сколько фото в альбоме сейчас,
 * столько и показываем. Кэш живёт только на время одной загрузки страницы.
 */

const SHARE_HOST_RE = /^(https?:\/\/)?(www\.)?photos\.(google\.[a-z.]+|app\.goo\.gl)\//i;
const SHORT_HOST_RE = /^(https?:\/\/)?(www\.)?photos\.app\.goo\.gl\//i;

/** Похоже ли значение на ссылку публичного альбома Google Photos. */
export function isGooglePhotosUrl(value) {
  const str = String(value || '').trim();
  if (!str) return false;
  return SHARE_HOST_RE.test(str);
}

/** Короткая ссылка photos.app.goo.gl/… (раскрывается запросом). */
export function isShortGooglePhotosUrl(value) {
  return SHORT_HOST_RE.test(String(value || '').trim());
}

/** Достаём id альбома (AF1Qip…) и ключ (key=…) из ссылки. */
export function parseAlbumLink(value) {
  const str = String(value || '').trim();
  if (!isGooglePhotosUrl(str)) return null;
  if (isShortGooglePhotosUrl(str)) return { shortUrl: str, albumId: '', key: '' };
  const album = /\/share\/([A-Za-z0-9_-]+)/.exec(str);
  if (!album) return null;
  const keyMatch = /[?&]key=([A-Za-z0-9_-]+)/.exec(str);
  return { albumId: album[1], key: keyMatch ? keyMatch[1] : '' };
}

/** Прямая ссылка на картинку нужного размера (CDN умеет ресайз через =w…). */
export function photoImageUrl(photoId, width = 1600) {
  return `https://lh3.googleusercontent.com/pw/${photoId}=w${Math.round(width)}`;
}

/** Приводим ссылку CDN к нужной ширине: =w1920-h443-s-no-gm → =w1600 */
function normalizeCdnUrl(url, width) {
  const base = String(url).split('=')[0];
  return `${base}=w${Math.round(width)}`;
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

/**
 * Разбирает разметку альбома в список фото.
 *
 * Плитка сетки Google выглядит как
 *   <a href="…/photo/AF1Qip…"><div style="background-image:url(https://lh3…/pw/AP1Gcz…=w1920)"><img alt="Подпись">
 * поэтому идём по разметке в порядке документа: id фото и его CDN-ссылка
 * встречаются рядом. Угаданные из одного id ссылки не используем — только те,
 * что реально есть в разметке (иначе получились бы битые картинки).
 */
export function extractPhotos(raw, width = 1600) {
  const text = String(raw || '');
  const tokens = [];

  for (const m of text.matchAll(/\/photo\/(AF1Qip[A-Za-z0-9_-]{10,})/g)) {
    tokens.push({ at: m.index, kind: 'id', value: m[1] });
  }
  for (const m of text.matchAll(/data-photo-id="(AF1Qip[A-Za-z0-9_-]{10,})"/g)) {
    tokens.push({ at: m.index, kind: 'id', value: m[1] });
  }
  for (const m of text.matchAll(/(https:\/\/lh3\.googleusercontent\.com\/pw\/[A-Za-z0-9_-]{20,})/g)) {
    tokens.push({ at: m.index, kind: 'cdn', value: m[1] });
  }
  for (const m of text.matchAll(/alt="([^"]{2,300})"/g)) {
    tokens.push({ at: m.index, kind: 'alt', value: decodeEntities(m[1]) });
  }
  tokens.sort((a, b) => a.at - b.at);

  // Собираем «плитки»: id фотографии + её CDN-ссылка + подпись, идущие подряд.
  const groups = [];
  let current = null;
  for (const token of tokens) {
    if (token.kind === 'id') {
      if (current && (current.id || current.src)) groups.push(current);
      current = { id: token.value, src: '', alt: '' };
      continue;
    }
    if (!current) current = { id: '', src: '', alt: '' };
    if (token.kind === 'cdn' && !current.src) {
      current.src = token.value;
    } else if (token.kind === 'alt' && !current.alt) {
      current.alt = token.value;
    }
  }
  if (current && (current.id || current.src)) groups.push(current);

  const photos = [];
  const seen = new Set();
  for (const group of groups) {
    // Без реальной CDN-ссылки картинку не показать: id фотографии и id файла на
    // CDN у Google разные, поэтому такие плитки пропускаем, а не ломаем вёрстку.
    if (!group.src) continue;
    const src = normalizeCdnUrl(group.src, width);
    if (seen.has(src)) continue;
    seen.add(src);
    photos.push({ id: group.id || src, src, alt: group.alt || '' });
  }
  return photos;
}

async function readText(response) {
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
}

/**
 * Получает разметку альбома. Каскад: локальный сервер панели (если сайт открыт
 * через npm run serve / open-settings) → публичные CORS-прокси, которые отдают
 * сырой HTML, → markdown-прокси как последняя попытка.
 */
async function fetchAlbumMarkup(shareUrl, { signal } = {}) {
  const shareId = /\/share\/([A-Za-z0-9_-]+)/.exec(shareUrl)?.[1] || '';
  const key = /[?&]key=([A-Za-z0-9_-]+)/.exec(shareUrl)?.[1] || '';
  const localQuery = shareId
    ? `album=${encodeURIComponent(shareId)}&key=${encodeURIComponent(key)}`
    : `url=${encodeURIComponent(shareUrl)}`;
  const encoded = encodeURIComponent(shareUrl);

  const attempts = [
    // 1. Локальный сервер панели — тянет альбом без CORS.
    () => fetch(`./api/gphotos?${localQuery}`, { signal }).then((r) => r.text()),
    // 2. Прокси, отдающие сырой HTML страницы.
    () => fetch(`https://api.allorigins.win/raw?url=${encoded}`, { signal }).then(readText),
    () => fetch(`https://corsproxy.io/?url=${encoded}`, { signal }).then(readText),
    () => fetch(`https://api.codetabs.com/v1/proxy?quest=${encoded}`, { signal }).then(readText),
    () => fetch(`https://cors.isomorphic-git.org/${shareUrl}`, { signal }).then(readText),
    // 3. Последняя попытка: прокси-ридер (отдаёт текст страницы).
    () => fetch(`https://r.jina.ai/${shareUrl}`, { signal }).then(readText),
  ];

  let lastError = null;
  for (const attempt of attempts) {
    try {
      const text = await attempt();
      if (text && /AF1Qip|lh3\.googleusercontent/.test(text)) return text;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error('Google не отдал фотографии альбома');
}

/**
 * Загружает актуальный список фото альбома (без кэша в данных сайта).
 * @returns {Promise<Array<{id: string, src: string, alt: string}>>}
 */
export async function fetchAlbumPhotos(link, { width = 1600, signal } = {}) {
  const parsed = parseAlbumLink(link);
  if (!parsed) throw new Error('Это не похоже на ссылку публичного альбома Google Photos');

  const shareUrl =
    parsed.shortUrl ||
    `https://photos.google.com/share/${parsed.albumId}${parsed.key ? `?key=${parsed.key}` : ''}`;

  const markup = await fetchAlbumMarkup(shareUrl, { signal });
  const photos = extractPhotos(markup, width);
  if (!photos.length) throw new Error('В альбоме не нашлось фотографий');
  return photos;
}
