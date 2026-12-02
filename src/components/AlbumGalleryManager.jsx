import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { uid } from '../data/cmsStore';
import { useGooglePhotosAlbum } from '../hooks/useGooglePhotosAlbum';
import {
  fetchAlbumPhotos,
  isGooglePhotosUrl,
  isShortGooglePhotosUrl,
} from '../data/googlePhotos';

/* ───────────────────────────────────────────────────────────────────────────
   Одна карточка = одна карусель на сайте: заголовок, описание и фотографии
   лежат в одном блоке панели управления.

   Источник фотографий переключается «таблеткой»:
     • «Файлы сайта»  — прежняя загрузка картинок в assets/uploads;
     • «Google Фото»  — только поле ссылки на публичный альбом: файлы в папку
                        сайта не копируются, alt берётся из описаний фото.
   ─────────────────────────────────────────────────────────────────────────── */

function DropZone({ busy, onFiles }) {
  const [over, setOver] = useState(false);
  return (
    <label
      className={`admin__drop${over ? ' is-over' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        onFiles(e.dataTransfer.files);
      }}
    >
      <input
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        disabled={busy}
        onChange={(e) => {
          onFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <span className="admin__drop-title">{busy ? 'Сохраняем…' : '+ Перетащите фото сюда'}</span>
      <span className="admin__drop-sub">или нажмите, чтобы выбрать файлы — они лягут в assets/uploads</span>
    </label>
  );
}

export function AlbumGalleryManager({
  title,
  description,
  // Заголовок и описание самой карусели (необязательные — для «Инфографики» их
  // выводят отдельной секцией выше).
  sectionTitle,
  sectionDescription,
  onSectionTitleChange,
  onSectionDescriptionChange,
  placeholderTitle = 'Заголовок карусели',
  placeholderDescription = 'Описание карусели',
  items = [],
  onChange,
  onNotify,
  uploadMedia,
  resolveUrl,
  deleteMedia,
  albumUrl = '',
  // onAlbumChange(url) — сохраняем только ссылку: фото читаются с неё на лету.
  onAlbumChange,
  variantNote = '',
}) {
  const [mode, setMode] = useState(() => (albumUrl ? 'album' : 'files'));
  const valueIsAlbum = mode === 'album';
  const [draft, setDraft] = useState(albumUrl || '');
  const [altInput, setAltInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState([]);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const [savedHint, setSavedHint] = useState('');
  const [storedUrl, setStoredUrl] = useState(albumUrl || '');
  const autoSavedRef = useRef('');
  const dragIdxRef = useRef(null);

  useEffect(() => {
    setDraft(albumUrl || '');
    setStoredUrl(albumUrl || '');
  }, [albumUrl]);

  // В режиме «Google Фото» фото берутся из снимка альбома (его обновляет
  // GitHub Actions) — браузер сам страницу Google открыть не может. Проверка
  // «Сохранить и проверить» даёт данные, если снимка ещё нет.
  const albumPreview = useGooglePhotosAlbum(mode === 'album' ? storedUrl || draft.trim() : '', {
    width: 800,
  });
  const photos =
    mode === 'album' ? (albumPreview.photos.length ? albumPreview.photos : preview) : items;

  const setPhotos = useCallback(
    (next) => {
      if (mode === 'album') {
        setPreview(next);
        return;
      }
      onChange?.(next);
    },
    [mode, onChange]
  );

  // Переход на «Ссылка на Google Фото»: файлы сайта из этой карусели больше не
  // нужны — убираем их из данных и удаляем сами файлы из assets/uploads.
  // Ссылка при этом сохраняется в данных сразу, чтобы ничего не потерялось.
  const switchToAlbum = useCallback(
    async (url) => {
      const trimmed = String(url || '').trim();
      if (trimmed) onAlbumChange?.(trimmed);
      if (!items.length) return;
      const leftover = items.filter((item) => item?.src);
      onChange?.([]);
      let removed = 0;
      for (const item of leftover) {
        if (!item.src.startsWith('./assets/uploads/')) continue;
        try {
          await deleteMedia?.(item.src);
          removed += 1;
        } catch {
          // файла может уже не быть — это не ошибка
        }
      }
      if (leftover.length) {
        onNotify?.(
          removed
            ? `Файлы сайта убраны: ${removed} файл(ов) удалено из assets/uploads`
            : 'Файлы сайта убраны из этой карусели'
        );
      }
    },
    [items, onAlbumChange, onChange, deleteMedia, onNotify]
  );

  const handleDrop = (targetIdx) => {
    const from = dragIdxRef.current;
    dragIdxRef.current = null;
    if (from === null || from === targetIdx) return;
    const next = photos.slice();
    const [moved] = next.splice(from, 1);
    next.splice(targetIdx, 0, moved);
    setPhotos(next);
  };

  const handleUpload = async (files) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      const added = [];
      for (const file of Array.from(files)) {
        const savedPath = await uploadMedia(file, 'image');
        added.push({
          id: uid('img'),
          src: savedPath,
          alt: file.name.replace(/\.[^.]+$/, ''),
        });
      }
      onChange?.([...items, ...added]);
      onNotify?.(`Сохранено в assets/uploads/: ${added.length} файл(ов)`);
    } catch (err) {
      onNotify?.(err.message || 'Ошибка загрузки', true);
    } finally {
      setBusy(false);
    }
  };

  const handleAddUrl = (e) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onChange?.([
      ...items,
      { id: uid('img'), src: trimmed, alt: altInput.trim() || 'Изображение' },
    ]);
    setDraft('');
    setAltInput('');
    onNotify?.('Изображение добавлено по ссылке');
  };

  const handleReplace = async (idx, file) => {
    if (!file) return;
    setBusy(true);
    try {
      const oldSrc = items[idx]?.src;
      const savedPath = await uploadMedia(file, 'image');
      onChange?.(items.map((item, i) => (i === idx ? { ...item, src: savedPath } : item)));
      if (deleteMedia && oldSrc) await deleteMedia(oldSrc);
      onNotify?.('Изображение сохранено в assets/uploads/ (старый файл удалён)');
    } catch (err) {
      onNotify?.(err.message || 'Ошибка замены', true);
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = (idx) => {
    const item = photos[idx];
    if (mode === 'files' && deleteMedia && item?.src) deleteMedia(item.src);
    setPhotos(photos.filter((_, i) => i !== idx));
    onNotify?.(
      mode === 'album' ? 'Фото убрано из карусели' : 'Изображение удалено (файл удалён из assets/uploads)'
    );
  };

  const handleAltChange = (idx, alt) => {
    setPhotos(photos.map((item, i) => (i === idx ? { ...item, alt } : item)));
  };

  const handleMove = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= photos.length) return;
    const next = photos.slice();
    [next[idx], next[target]] = [next[target], next[idx]];
    setPhotos(next);
  };

  // Проверка ссылки: читаем альбом тем же кодом, что и сайт. Это же превью
  // показывает, что сейчас лежит в альбоме — данные сайта ничего не фиксируют.
  const checkAlbum = useCallback(
    async (url) => {
      if (!url) {
        setPreview([]);
        setError('');
        return [];
      }
      setChecking(true);
      setError('');
      setPreview([]);
      try {
        const found = await fetchAlbumPhotos(url, { width: 800 });
        setPreview(found);
        onNotify?.(`В альбоме сейчас фото: ${found.length}`);
        return found;
      } catch (err) {
        // Снимок альбома мог ещё не собраться — это не повод пугать автора.
        const message =
          'Фото из альбома подтянутся автоматически в течение пары минут — ссылка уже сохранена.';
        setError(message);
        onNotify?.(message);
        return [];
      } finally {
        setChecking(false);
      }
    },
    [onNotify]
  );

  // Ссылка сохраняется сама: как только в поле оказался корректный адрес,
  // через полсекунды он уже в данных сайта — кнопку жать не обязательно.
  useEffect(() => {
    const url = (draft || '').trim();
    if (!url || !isGooglePhotosUrl(url)) return;
    if (url === storedUrl) return;
    const timer = window.setTimeout(() => {
      // Ссылку можно вставить в любое поле — режим переключится сам,
      // а файлы сайта этой карусели перестанут использоваться и удалятся.
      setMode('album');
      switchToAlbum(url);
      setStoredUrl(url);
      autoSavedRef.current = url;
      setSavedHint('Ссылка сохранена — фото подтягиваются автоматически');
    }, 600);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, storedUrl]);

  // В режиме альбома количество фото всегда читаем заново — состав альбома
  // мог измениться с прошлого открытия панели.
  useEffect(() => {
    if (mode !== 'album') return;
    const url = (storedUrl || '').trim();
    if (!url || !isGooglePhotosUrl(url)) return;
    checkAlbum(url);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, storedUrl]);

  // Очистка поля: ссылка уходит из данных сразу.
  const handleClearAlbum = () => {
    setDraft('');
    setPreview([]);
    setError('');
    setSavedHint('');
    setStoredUrl('');
    onAlbumChange?.('');
  };

  const handleSaveAlbum = async (e) => {
    e.preventDefault();
    const url = draft.trim();
    if (url && !isGooglePhotosUrl(url)) {
      setError('Нужна ссылка вида https://photos.app.goo.gl/… или https://photos.google.com/share/…');
      return;
    }
    // Сохраняем только ссылку — фото сайт читает из альбома при каждом открытии.
    // Файлы сайта из этой карусели убираем: источник теперь один — альбом.
    if (url) await switchToAlbum(url);
    else onAlbumChange?.('');
    setStoredUrl(url);
    setSavedHint(url ? 'Ссылка сохранена — фото подтягиваются автоматически' : '');
    if (!url) {
      setPreview([]);
      return;
    }
    onNotify?.('Ссылка на альбом сохранена — фото подтянутся на сайте автоматически');
    await checkAlbum(url);
  };

  const shown = useMemo(() => preview?.slice(0, 12) || [], [preview]);

  return (
    <section className="admin__panel admin__carousel-card">
      <div className="admin__panel-head">
        <div>
          <h2 className="admin__panel-title">{title}</h2>
          {description && <p className="admin__panel-desc">{description}</p>}
        </div>
        <span className="admin__count-badge">
          {mode === 'album'
            ? storedUrl
              ? `Google Фото · ${photos.length || '…'} фото`
              : 'ссылка не задана'
            : `${items.length} фото`}
        </span>
      </div>

      {/* Заголовок и описание карусели — в том же блоке, что и управление фото. */}
      {onSectionTitleChange && (
        <label className="admin__field">
          <span>Заголовок карусели</span>
          <input
            type="text"
            className="admin__input"
            value={sectionTitle || ''}
            onChange={(e) => onSectionTitleChange(e.target.value)}
            placeholder={placeholderTitle}
          />
        </label>
      )}
      {onSectionDescriptionChange && (
        <label className="admin__field">
          <span>Описание карусели</span>
          <textarea
            className="admin__textarea"
            rows={3}
            value={sectionDescription || ''}
            onChange={(e) => onSectionDescriptionChange(e.target.value)}
            placeholder={placeholderDescription}
          />
        </label>
      )}

      <div className="admin__mode-switch" role="tablist" aria-label="Источник фотографий">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'files'}
          className={`admin__mode-btn${mode === 'files' ? ' is-active' : ''}`}
          onClick={() => {
            setMode('files');
            setError('');
          }}
        >
          Файлы сайта
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'album'}
          className={`admin__mode-btn${mode === 'album' ? ' is-active' : ''}`}
          onClick={() => {
            setMode('album');
            const url = (draft || '').trim();
            const saved = storedUrl || (isGooglePhotosUrl(url) ? url : '');
            if (saved) {
              // Фото сайта из этой карусели больше не используются.
              switchToAlbum(saved);
              if (isGooglePhotosUrl(url)) checkAlbum(url);
            }
          }}
        >
          Ссылка на Google Фото
        </button>
      </div>

      {mode === 'album' ? (
        <form className="admin__url-form admin__url-form--album" onSubmit={handleSaveAlbum}>
          <input
            type="text"
            className="admin__input"
            placeholder="https://photos.app.goo.gl/… или ссылка на альбом Google Photos"
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setError('');
            }}
          />
          <button type="submit" className="v2-pill-btn v2-pill-btn--lime" disabled={busy || checking}>
            {busy || checking ? 'Проверяем…' : 'Сохранить и проверить'}
          </button>
          {storedUrl && (
            <button type="button" className="v2-pill-btn" onClick={handleClearAlbum}>
              Убрать ссылку
            </button>
          )}
        </form>
      ) : (
        <div className="admin__upload-bar">
          <DropZone busy={busy} onFiles={handleUpload} />
          <form className="admin__url-form" onSubmit={handleAddUrl}>
            <input
              type="text"
              className="admin__input"
              placeholder="Или вставьте путь / URL изображения…"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <input
              type="text"
              className="admin__input admin__input--alt"
              placeholder="Подпись (alt)"
              value={altInput}
              onChange={(e) => setAltInput(e.target.value)}
            />
            <button type="submit" className="v2-pill-btn">
              Добавить
            </button>
          </form>
        </div>
      )}

      {savedHint && !error && (
        <p className="admin__saved-hint" role="status">
          ✓ {savedHint}
          {preview.length ? ` · фото в альбоме сейчас: ${preview.length}` : ''}
        </p>
      )}

      {error && (
        <div className="admin__empty admin__empty--error">
          {error}
          <br />
          Ссылка сохранена — сайт попробует прочитать альбом при открытии страницы.
        </div>
      )}

      {/* Превью того, что сейчас в альбоме: alt тянется из описаний фото. */}
      {mode === 'album' && shown.length > 0 && (
        <div className="admin__media-grid">
          {shown.map((photo, idx) => (
            <div className="admin__media-card" key={photo.id || idx}>
              <div className="admin__media-thumb">
                <img src={photo.src} alt={photo.alt || ''} loading="lazy" />
                <span className="admin__media-idx">#{idx + 1}</span>
              </div>
              <div className="admin__media-meta">
                <span className="admin__media-alt">{photo.alt || 'Без подписи'}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {mode === 'album' && storedUrl && !shown.length && !checking && !error && (
        <div className="admin__empty">
          Ссылка сохранена. Фото не копируются в сайт — они читаются из альбома при каждом открытии
          страницы, поэтому новые снимки появляются сами. {items.length > 0 && (
            <button type="button" className="v2-pill-btn" onClick={() => switchToAlbum(storedUrl)}>
              Удалить файлы сайта ({items.length})
            </button>
          )}
        </div>
      )}

      {/* Фото текущего источника: порядок, подписи, замена, удаление. */}
      {photos.length > 0 && mode === 'files' && (
        <div className="admin__media-grid">
          {photos.map((item, idx) => {
            const src = resolveUrl?.(item.src) || item.src;
            return (
              <div
                className="admin__media-card"
                key={item.id || idx}
                draggable
                onDragStart={() => {
                  dragIdxRef.current = idx;
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.currentTarget.classList.add('is-drag-over');
                }}
                onDragLeave={(e) => e.currentTarget.classList.remove('is-drag-over')}
                onDrop={(e) => {
                  e.preventDefault();
                  e.currentTarget.classList.remove('is-drag-over');
                  handleDrop(idx);
                }}
              >
                <div className="admin__media-thumb">
                  {src ? <img src={src} alt={item.alt || ''} loading="lazy" /> : <span>Нет фото</span>}
                  <span className="admin__media-idx">#{idx + 1}</span>
                  <label className="admin__replace-btn" title="Заменить картинку">
                    Заменить
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => {
                        handleReplace(idx, e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
                <div className="admin__media-meta">
                  <input
                    type="text"
                    className="admin__input admin__input--sm"
                    value={item.alt || ''}
                    onChange={(e) => handleAltChange(idx, e.target.value)}
                    placeholder="Название / подпись"
                    aria-label="Подпись изображения"
                  />
                  <div className="admin__card-actions">
                    <button
                      type="button"
                      className="admin__icon-btn"
                      onClick={() => handleMove(idx, -1)}
                      disabled={idx === 0}
                      title="Переместить влево / вверх"
                    >
                      ←
                    </button>
                    <button
                      type="button"
                      className="admin__icon-btn"
                      onClick={() => handleMove(idx, 1)}
                      disabled={idx === photos.length - 1}
                      title="Переместить вправо / вниз"
                    >
                      →
                    </button>
                    <button
                      type="button"
                      className="admin__icon-btn admin__icon-btn--danger"
                      onClick={() => handleRemove(idx)}
                      title="Удалить"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {photos.length > 0 && mode === 'album' && (
        <div className="admin__media-grid">
          {photos.map((item, idx) => (
            <div className="admin__media-card" key={item.id || idx}>
              <div className="admin__media-thumb">
                <img src={item.src} alt={item.alt || ''} loading="lazy" />
                <span className="admin__media-idx">#{idx + 1}</span>
              </div>
              <div className="admin__media-meta">
                <input
                  type="text"
                  className="admin__input admin__input--sm"
                  value={item.alt || ''}
                  onChange={(e) => handleAltChange(idx, e.target.value)}
                  placeholder="Подпись (alt) из Google Фото"
                  aria-label="Подпись изображения"
                />
                <div className="admin__card-actions">
                  <button
                    type="button"
                    className="admin__icon-btn"
                    onClick={() => handleMove(idx, -1)}
                    disabled={idx === 0}
                    title="Переместить влево / вверх"
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    className="admin__icon-btn"
                    onClick={() => handleMove(idx, 1)}
                    disabled={idx === photos.length - 1}
                    title="Переместить вправо / вниз"
                  >
                    →
                  </button>
                  <button
                    type="button"
                    className="admin__icon-btn admin__icon-btn--danger"
                    onClick={() => handleRemove(idx)}
                    title="Убрать из карусели"
                  >
                    ✕
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="admin__hint">
        {mode === 'album'
          ? 'Подписи (alt) берутся из описаний фотографий в Google Photos. Файлы в папку сайта не копируются.'
          : 'Файлы сохраняются в assets/uploads — этот же источник работает без интернета.'}
        {variantNote ? ` ${variantNote}` : ''}
      </p>
    </section>
  );
}

export default AlbumGalleryManager;
