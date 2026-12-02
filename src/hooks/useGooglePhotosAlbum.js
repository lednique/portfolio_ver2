import { useCallback, useEffect, useState } from 'react';
import { fetchAlbumPhotos, isGooglePhotosUrl } from '../data/googlePhotos';

/**
 * Живой список фотографий из публичного альбома Google Photos.
 *
 * Ничего не сохраняется в данных сайта: при каждом открытии страницы хук
 * заново читает альбом, поэтому новые фото появляются сами, а их количество
 * всегда соответствует альбому. Кэш — только в памяти на время жизни вкладки,
 * чтобы при переходах по сайту не дёргать прокси повторно.
 *
 * @param {string} link — ссылка на альбом из панели управления.
 * @param {{width?: number}} options
 * @returns {{photos: Array, status: 'idle'|'loading'|'ready'|'error', reload: Function}}
 */
const cache = new Map();

// Резервный список, который GitHub Actions обновляет сам: ассет релиза
// gphotos-data (ветки закрыты ruleset'ом, а downloads отдают CORS).
// Нужен, если браузер не смог открыть альбом напрямую: тогда сайт покажет
// последний удачный снимок альбома — руками ничего обновлять не нужно.
const BACKUP_URLS = [
  // Копия из сборки: лежит рядом с index.html, читается без CORS и мгновенно.
  './gphotos.json',
  './content/gphotos.json',
  'https://github.com/lednique/portfolio_ver2/releases/download/gphotos-data/gphotos.json',
  'https://raw.githubusercontent.com/lednique/portfolio_ver2/gphotos-data/content/gphotos.json',
];

let backupPromise = null;
function loadBackup() {
  if (!backupPromise) {
    backupPromise = (async () => {
      for (const url of BACKUP_URLS) {
        try {
          const res = await fetch(url, { cache: 'no-store' });
          if (!res.ok) continue;
          const data = await res.json();
          if (data && typeof data === 'object') return data;
        } catch {
          // Пробуем следующий источник
        }
      }
      return null;
    })();
  }
  return backupPromise;
}

function normalizeKey(url) {
  return String(url || '').trim().replace(/\?.*$/, '');
}

async function backupPhotosFor(link, width) {
  const backup = await loadBackup();
  if (!backup?.albums) return [];
  const wanted = normalizeKey(link);
  for (const [url, entry] of Object.entries(backup.albums)) {
    if (normalizeKey(url) !== wanted) continue;
    const photos = Array.isArray(entry?.photos) ? entry.photos : [];
    return photos.map((photo) => ({
      id: photo.id || photo.src,
      alt: photo.alt || '',
      src: photo.src ? `${String(photo.src).split('=')[0]}=w${width}` : photo.src,
    }));
  }
  return [];
}

export function useGooglePhotosAlbum(link, { width = 1600 } = {}) {
  const key = `${String(link || '').trim()}::${width}`;
  const [state, setState] = useState(() => {
    const hit = key ? cache.get(key) : null;
    if (hit) return { photos: hit, status: 'ready' };
    return { photos: [], status: link ? 'loading' : 'idle' };
  });
  const [attempt, setAttempt] = useState(0);

  const reload = useCallback(() => {
    if (key) cache.delete(key);
    setAttempt((n) => n + 1);
  }, [key]);

  useEffect(() => {
    let cancelled = false;
    const trimmed = String(link || '').trim();

    if (!trimmed || !isGooglePhotosUrl(trimmed)) {
      setState({ photos: [], status: 'idle' });
      return undefined;
    }

    const hit = cache.get(key);
    if (hit && attempt === 0) {
      setState({ photos: hit, status: 'ready' });
      return undefined;
    }

    setState((prev) => ({ photos: attempt ? prev.photos : [], status: 'loading' }));
    fetchAlbumPhotos(trimmed, { width })
      .then((photos) => {
        if (cancelled) return;
        cache.set(key, photos);
        setState({ photos, status: 'ready' });
      })
      .catch(async () => {
        // Прямой запрос не удался — берём снимок альбома, обновлённый в Actions.
        const fallback = await backupPhotosFor(trimmed, width);
        if (cancelled) return;
        if (fallback.length) {
          cache.set(key, fallback);
          setState({ photos: fallback, status: 'ready' });
          return;
        }
        setState((prev) =>
          prev.photos.length
            ? { photos: prev.photos, status: 'ready' }
            : { photos: [], status: 'error' }
        );
      });

    return () => {
      cancelled = true;
    };
  }, [key, link, width, attempt]);

  return { ...state, reload };
}
