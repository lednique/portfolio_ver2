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
      .catch(() => {
        if (cancelled) return;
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
