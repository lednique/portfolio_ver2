import { useCallback, useEffect, useRef, useState } from 'react';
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

// Снимки альбома, которые GitHub Actions обновляет сам (каждые 3 часа).
// Порядок: сначала свежий ассет релиза gphotos-data, затем копия из сборки —
// она лежит рядом с index.html и сработает даже без интернета к GitHub.
// Браузер сам страницу Google Photos открыть не может, поэтому именно эти
// файлы и показывают галерею; руками ничего обновлять не нужно.
const BACKUP_URLS = [
  'https://github.com/lednique/portfolio_ver2/releases/download/gphotos-data/gphotos.json',
  './gphotos.json',
  './content/gphotos.json',
];

// Сколько раз и с каким шагом ждать снимок, которого ещё нет в данных
// (только что добавленная ссылка на альбом).
const RETRY_LIMIT = 4;
const RETRY_DELAY_MS = 7000;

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
  const retryRef = useRef(null);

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

    const showBackup = async () => {
      const snapshot = await backupPhotosFor(trimmed, width);
      if (cancelled || !snapshot.length) return false;
      cache.set(key, snapshot);
      setState({ photos: snapshot, status: 'ready' });
      return true;
    };

    (async () => {
      // 1. Снимок альбома из Actions — показывается сразу, без обращения
      //    к Google (браузер всё равно не может открыть share-страницу).
      if (await showBackup()) return;

      // 2. Снимка нет — пробуем прочитать альбом напрямую (прокси/сервер).
      //    Ограничиваем ожидание: иначе прокси-каскад может держать страницу
      //    в «загрузке» очень долго.
      try {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 8000);
        const photos = await fetchAlbumPhotos(trimmed, { width, signal: controller.signal }).finally(
          () => window.clearTimeout(timer)
        );
        if (cancelled) return;
        cache.set(key, photos);
        setState({ photos, status: 'ready' });
        return;
      } catch {
        // Ниже решаем, показать «не загрузились» или подождать.
      }
      if (cancelled) return;

      // 3. Ссылка только что добавлена: снимок пересобирается в Actions сразу
      //    после сохранения данных сайта. Даём ему время (до ~30 секунд),
      //    не показывая преждевременную ошибку.
      if (attempt < RETRY_LIMIT) {
        // Снимок мог пересобраться — читаем файлы заново, без старого кэша.
        backupPromise = null;
        retryRef.current = window.setTimeout(() => {
          if (!cancelled) setAttempt((n) => n + 1);
        }, RETRY_DELAY_MS);
        setState((prev) =>
          prev.photos.length
            ? { photos: prev.photos, status: 'ready' }
            : { photos: [], status: 'loading' }
        );
        return;
      }
      setState((prev) =>
        prev.photos.length ? { photos: prev.photos, status: 'ready' } : { photos: [], status: 'error' }
      );
    })();

    return () => {
      cancelled = true;
      if (retryRef.current) window.clearTimeout(retryRef.current);
    };
  }, [key, link, width, attempt]);

  return { ...state, reload };
}
