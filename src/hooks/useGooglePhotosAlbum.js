import { useCallback, useEffect, useState } from 'react';
import { fetchAlbumPhotos, isGooglePhotosUrl } from '../data/googlePhotos';

// Кэш на время жизни вкладки: при переходах между страницами не дёргаем Google
// повторно, а при «обновить страницу» кэш пересоздаётся.
const cache = new Map();

/**
 * Фотографии из публичного альбома Google Photos.
 *
 * @param {string} link — ссылка на альбом из панели управления.
 * @param {{width?: number, cachedPhotos?: Array}} options
 *   cachedPhotos — список, сохранённый панелью в site-data.json: показываем его
 *   сразу, а сеть дёргаем только если кэша нет или ссылка изменилась.
 * @returns {{photos: Array, status: 'idle'|'loading'|'ready'|'error', reload: Function}}
 */
export function useGooglePhotosAlbum(link, { width = 1600, cachedPhotos = [] } = {}) {
  const key = `${String(link || '').trim()}::${width}`;
  const fallback = Array.isArray(cachedPhotos) ? cachedPhotos : [];
  const cached = key ? cache.get(key) : null;

  const [state, setState] = useState(() => {
    if (cached) return { photos: cached, status: 'ready' };
    if (fallback.length) return { photos: fallback, status: 'ready' };
    return { photos: [], status: link ? 'loading' : 'idle' };
  });

  const reload = useCallback(() => {
    if (key) cache.delete(key);
    setState((prev) => ({ photos: prev.photos, status: link ? 'loading' : 'idle' }));
  }, [key, link]);

  useEffect(() => {
    let cancelled = false;
    const trimmed = String(link || '').trim();

    if (!trimmed || !isGooglePhotosUrl(trimmed)) {
      setState({ photos: [], status: 'idle' });
      return undefined;
    }

    const hit = cache.get(key);
    if (hit) {
      setState({ photos: hit, status: 'ready' });
      return undefined;
    }

    // Есть сохранённый панелью список — показываем его, но всё равно пробуем
    // обновить в фоне: если Google ответит, карточки заменятся на свежие.
    setState({ photos: fallback, status: fallback.length ? 'ready' : 'loading' });

    fetchAlbumPhotos(trimmed, { width })
      .then((photos) => {
        if (cancelled) return;
        cache.set(key, photos);
        setState({ photos, status: 'ready' });
      })
      .catch(() => {
        if (cancelled) return;
        setState((prev) =>
          prev.photos.length ? { photos: prev.photos, status: 'ready' } : { photos: [], status: 'error' }
        );
      });

    return () => {
      cancelled = true;
    };
    // fallback намеренно не в зависимостях: он нужен только как стартовое
    // значение, иначе каждый ре-рендер родителей перезапускал бы загрузку.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, link, width]);

  return { ...state, reload };
}
