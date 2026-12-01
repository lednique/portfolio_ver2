/* Загрузка фотографий из публичного альбома Google Photos.
 *
 * Google Photos не отдаёт открытый API для чужих сайтов и не разрешает CORS на
 * страницу альбома, поэтому список фотографий добывается каскадом:
 *   1) /api/gphotos — локальный сервер панели (Node, без CORS);
 *   2) прямой запрос к photos.google.com (сработает, если Google разрешит CORS);
 *   3) публичные прокси (allorigins / r.jina.ai) — последняя попытка.
 *
 * Если ничего не сработало, вызывающий код обязан показать сообщение об ошибке,
 * а не «пустую» галерею. Список фото также кэшируется в site-data.json панелью,
 * чтобы на GitHub Pages галерея работала вообще без сетевых запросов к Google.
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
  // Короткая ссылка photos.app.goo.gl/… раскрывается запросом (см. ниже).
  if (SHORT_HOST_RE.test(str)) return { shortUrl: str, albumId: '', key: '' };
  const album = /\/share\/([A-Za-z0-9_-]+)/.exec(str);
  if (!album) return null;
  const keyMatch = /[?&]key=([A-Za-z0-9_-]+)/.exec(str);
  return { albumId: album[1], key: keyMatch ? keyMatch[1] : '' };
}

/** Прямая ссылка на картинку нужного размера (CDN умеет ресайз через =w…). */
export function photoImageUrl(photoId, width = 1600) {
  return `https://lh3.googleusercontent.com/pw/${photoId}=w${Math.round(width)}`;
}

/** Приводим любую ссылку CDN к нужной ширине: =w1920-h443-s-no-gm → =w1600 */
function normalizeCdnUrl(url, width) {
  return String(url).replace(/=w\d+(-[^"'\s]*)?$/, `=w${Math.round(width)}`);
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

/** html (или markdown от r.jina.ai) → [{id, src, alt}] */
export function extractPhotos(raw, width = 1600) {
  const text = String(raw || '');
  const photos = [];
  const seen = new Set();

  const push = (id, src, alt) => {
    const key = id || src;
    if (!key || seen.has(key)) return;
    seen.add(key);
    photos.push({ id: key, src, alt: decodeEntities(alt || ''), fromAlbum: true });
  };

  // 1) Полные ссылки CDN (markdown-прокси и HTML с preload-ссылками).
  for (const m of text.matchAll(
    /(https:\/\/lh3\.googleusercontent\.com\/pw\/[A-Za-z0-9_-]{20,})[^"'\s)\]]*/g
  )) {
    const base = m[1];
    const idMatch = /\/pw\/([A-Za-z0-9_-]{20,})/.exec(base);
    push(idMatch ? idMatch[1] : base, normalizeCdnUrl(`${base}=w${width}`, width), '');
  }

  // 2) Ссылки на конкретные фотографии: /photo/AF1Qip… — id без картинки.
  for (const m of text.matchAll(/\/photo\/(AF1Qip[A-Za-z0-9_-]{10,})/g)) {
    push(m[1], photoImageUrl(m[1], width), '');
  }

  // 3) Подписи (alt/описания), если Google их отдал.
  const alts = [];
  for (const m of text.matchAll(/alt="([^"]{2,300})"/g)) {
    const value = decodeEntities(m[1]);
    if (value) alts.push(value);
  }
  photos.forEach((photo, index) => {
    if (!photo.alt && alts[index]) photo.alt = alts[index];
  });

  return photos;
}

async function readText(response) {
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
}

/**
 * Пробует получить разметку альбома всеми доступными способами.
 * @returns {Promise<string>} HTML / markdown страницы альбома
 */
async function fetchAlbumMarkup(shareUrl, { signal } = {}) {
  const shareId = /\/share\/([A-Za-z0-9_-]+)/.exec(shareUrl)?.[1] || '';
  const key = /[?&]key=([A-Za-z0-9_-]+)/.exec(shareUrl)?.[1] || '';
  const localQuery = shareId
    ? `album=${encodeURIComponent(shareId)}&key=${encodeURIComponent(key)}`
    : `url=${encodeURIComponent(shareUrl)}`;
  const attempts = [
    // 1. Локальный сервер панели: Node тянет альбом без CORS-ограничений
    //    (в том числе раскрывает короткую ссылку photos.app.goo.gl).
    () => fetch(`./api/gphotos?${localQuery}`, { signal }).then(readText),
    // 2. Прямой запрос (на случай, если Google откроет CORS).
    () =>
      fetch(shareUrl, { credentials: 'omit', mode: 'cors', signal }).then(readText),
    // 3. Публичные прокси.
    () =>
      fetch(`https://api.allorigins.win/raw?url=${encodeURIComponent(shareUrl)}`, {
        signal,
      }).then(readText),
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
 * Загружает список фото альбома.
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

/** Старые карточки инфографики, которые лежали в папке сайта. */
const LEGACY_CARD_FILES = [
  './assets/gfx/card-perfume.jpg',
  './assets/gfx/card-longsleeve.jpg',
  './assets/gfx/card-rashguard.jpg',
  './assets/gfx/card-cream.jpg',
  './assets/gfx/card-shopper.jpg',
  './assets/gfx/card-smartphone.jpg',
];

/**
 * Удаляет прежние файлы раздела «Инфографика» из папки сайта.
 * Работает в локальной панели (POST /api/delete); на GitHub Pages файлов уже
 * нет, поэтому запрос просто завершится ошибкой — её игнорируем.
 */
export async function deleteLegacyCards(onNotify) {
  if (typeof fetch !== 'function') return;
  let removed = 0;
  for (const src of LEGACY_CARD_FILES) {
    try {
      const res = await fetch('./api/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: src }),
      });
      if (res.ok) removed += 1;
    } catch {
      return;
    }
  }
  if (removed) onNotify?.(`Удалено старых карточек: ${removed}`);
}
