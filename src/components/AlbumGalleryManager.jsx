import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { uid } from '../data/cmsStore';
import {
  deleteLegacyCards,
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
  albumPhotos = [],
  onAlbumChange,
  variantNote = '',
}) {
  const [mode, setMode] = useState(() => (albumUrl && !items.length ? 'album' : 'files'));
  const [draft, setDraft] = useState(albumUrl || '');
  const [altInput, setAltInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');
  const dragIdxRef = useRef(null);

  useEffect(() => {
    setDraft(albumUrl || '');
  }, [albumUrl]);

  const photos = mode === 'album' ? albumPhotos : items;

  const setPhotos = useCallback(
    (next) => {
      if (mode === 'album') {
        onAlbumChange?.(albumUrl, next);
        return;
      }
      onChange?.(next);
    },
    [mode, albumUrl, onChange, onAlbumChange]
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
    if (mode === 'album') {
      onAlbumChange?.(trimmed, albumPhotos);
      onNotify?.('Ссылка на альбом сохранена');
      return;
    }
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

  // Проверка ссылки: пробуем скачать альбом тем же кодом, что и сайт.
  const checkAlbum = async (url) => {
    if (!url) {
      setPreview(null);
      setError('');
      return [];
    }
    setBusy(true);
    setError('');
    setPreview(null);
    try {
      const found = await fetchAlbumPhotos(url, { width: 400 });
      setPreview(found);
      onNotify?.(`Из альбома загружено фото: ${found.length}`);
      return found;
    } catch (err) {
      setError(err.message || 'Не удалось открыть альбом');
      onNotify?.(err.message || 'Не удалось открыть альбом', true);
      return [];
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAlbum = async (e) => {
    e.preventDefault();
    const url = draft.trim();
    if (url && !isGooglePhotosUrl(url) && !isShortGooglePhotosUrl(url)) {
      setError('Нужна ссылка вида https://photos.app.goo.gl/… или https://photos.google.com/share/…');
      return;
    }
    if (!url) {
      onAlbumChange?.('', []);
      setPreview(null);
      return;
    }
    const found = (await checkAlbum(url)) || [];
    onAlbumChange?.(url, found.length ? found : null);
    await deleteLegacyCards(onNotify);
    if (!found.length) {
      onNotify?.('Ссылка сохранена, но фото получить не удалось — проверьте доступ к альбому', true);
    }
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
          {mode === 'album' ? (albumUrl ? 'Google Фото' : 'ссылка не задана') : `${items.length} фото`}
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
          onClick={() => setMode('files')}
        >
          Файлы сайта
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'album'}
          className={`admin__mode-btn${mode === 'album' ? ' is-active' : ''}`}
          onClick={() => setMode('album')}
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
          <button type="submit" className="v2-pill-btn v2-pill-btn--lime" disabled={busy}>
            {busy ? 'Проверяем…' : 'Сохранить ссылку'}
          </button>
          {albumUrl && (
            <button
              type="button"
              className="v2-pill-btn"
              onClick={() => {
                setDraft('');
                setPreview(null);
                setError('');
                onAlbumChange?.('', []);
              }}
            >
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

      {error && <div className="admin__empty admin__empty--error">{error}</div>}

      {/* Превью загруженного альбома: alt тянется из описаний фото в Google. */}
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

      {mode === 'album' && albumUrl && !albumPhotos.length && !shown.length && (
        <div className="admin__empty">
          Фото из альбома ещё не получены. Откройте сайт: он берёт фотографии из ссылки. Если их нет —
          проверьте, что альбом открыт по ссылке, и сохраните адрес ещё раз.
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
