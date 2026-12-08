import React, { useRef, useState } from 'react';
import { useCms } from '../data/CmsContext';
import { AlbumGalleryManager } from './AlbumGalleryManager';
import {
  ARTICLE_BLOCK_LABELS,
  ARTICLE_BLOCK_TYPES,
  kinescopeEmbedUrl,
} from './ArticleModal';

/* ────────────────────────────────────────────────────────────────────────────
   Редактор блочной статьи карточки «Сегодня в меню» (панель управления).
   Появляется у карточки, у которой НЕ указана ссылка перехода.

   Блоки переставляются drag'ом (за ручку ≡): во время перетягивания все
   блоки сворачиваются в мини-формат «только тип блока». Резервный порядок —
   кнопки ↑ / ↓ у каждого блока.
   ───────────────────────────────────────────────────────────────────────── */

const uid = (p) => `${p}-${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-4)}`;

const MAX_BUTTONS = 15;

function newBlock(type) {
  const base = { id: uid('blk'), type };
  if (type === 'text') return { ...base, text: '' };
  if (type === 'images') return { ...base, items: [] };
  if (type === 'gallery') return { ...base, title: '', description: '', albumUrl: '', items: [] };
  if (type === 'embed') return { ...base, html: '' };
  if (type === 'video') return { ...base, url: '' };
  if (type === 'buttons') return { ...base, items: [] };
  return base;
}

/* ─────────────────── Блок «Текст» ─────────────────── */

function TextBlockEditor({ block, onChange }) {
  const taRef = useRef(null);

  const wrapSelection = (before, after = before, placeholder = 'текст') => {
    const ta = taRef.current;
    if (!ta) return;
    const { selectionStart, selectionEnd, value } = ta;
    const selected = value.slice(selectionStart, selectionEnd) || placeholder;
    const next = value.slice(0, selectionStart) + before + selected + after + value.slice(selectionEnd);
    onChange({ text: next });
    requestAnimationFrame(() => {
      ta.focus();
      const pos = selectionStart + before.length + selected.length + after.length;
      ta.setSelectionRange(pos, pos);
    });
  };

  const insertLink = () => {
    const ta = taRef.current;
    if (!ta) return;
    const { selectionStart, selectionEnd, value } = ta;
    const selected = value.slice(selectionStart, selectionEnd);
    const url = window.prompt('Ссылка (URL):', 'https://');
    if (!url) return;
    const label = selected || window.prompt('Текст ссылки:', 'подробнее') || 'ссылка';
    const snippet = `[${label}](${url})`;
    const next = value.slice(0, selectionStart) + snippet + value.slice(selectionEnd);
    onChange({ text: next });
    requestAnimationFrame(() => {
      ta.focus();
      const pos = selectionStart + snippet.length;
      ta.setSelectionRange(pos, pos);
    });
  };

  return (
    <div className="aedit__text">
      <div className="aedit__fmt-row">
        <button type="button" className="aedit__fmt-btn" onClick={() => wrapSelection('**')} title="Жирный">Ж</button>
        <button type="button" className="aedit__fmt-btn" onClick={() => wrapSelection('*')} title="Курсив">К</button>
        <button type="button" className="aedit__fmt-btn" onClick={() => wrapSelection('~~')} title="Зачёркнутый">З</button>
        <button type="button" className="aedit__fmt-btn" onClick={() => wrapSelection('__')} title="Подчёркнутый">П</button>
        <button type="button" className="aedit__fmt-btn" onClick={insertLink} title="Вставить ссылку">🔗</button>
        <span className="aedit__fmt-hint">
          **жирный** · *курсив* · ~~зачёркнутый~~ · __подчёркнутый__ · [текст](ссылка)
        </span>
      </div>
      <textarea
        ref={taRef}
        className="admin__input aedit__textarea"
        rows={5}
        value={block.text || ''}
        onChange={(e) => onChange({ text: e.target.value })}
        placeholder="Текст блока…"
      />
    </div>
  );
}

/* ─────────────────── Блок «Изображения» ─────────────────── */

function ImagesBlockEditor({ block, onChange, onNotify }) {
  const { uploadMedia, resolveUrl } = useCms();
  const [busy, setBusy] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const items = block.items || [];

  const setItems = (next) => onChange({ items: next });

  const addByUrl = () => {
    const url = urlInput.trim();
    if (!url) return;
    setItems([...items, { id: uid('img'), src: url, alt: '' }]);
    setUrlInput('');
    onNotify('Изображение добавлено по ссылке');
  };

  const handleFiles = async (files) => {
    const list = Array.from(files || []);
    if (!list.length) return;
    setBusy(true);
    try {
      const added = [];
      for (const file of list) {
        const src = await uploadMedia(file, 'image');
        added.push({ id: uid('img'), src, alt: '' });
      }
      setItems([...items, ...added]);
      onNotify(`Загружено изображений: ${added.length}`);
    } catch (err) {
      onNotify(err.message || 'Ошибка загрузки изображения', true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="aedit__images">
      <div className="aedit__upload-row">
        <label className="aedit__upload-btn">
          {busy ? 'Загрузка…' : '+ Загрузить файлы (PNG, JPEG, GIF, SVG, APNG, WebP)'}
          <input
            type="file"
            multiple
            accept=".png,.gif,.svg,.webp,image/png,image/jpeg,image/gif,image/svg+xml,image/webp,image/apng"
            className="sr-only"
            onChange={(e) => {
              handleFiles(e.target.files);
              e.target.value = '';
            }}
          />
        </label>
        <span className="aedit__fmt-hint">Показ на всю ширину, высота каждого — до 600px.</span>
      </div>
      <div className="aedit__upload-row">
        <input
          type="text"
          className="admin__input admin__input--sm"
          value={urlInput}
          placeholder="…или ссылка на изображение (https://…)"
          onChange={(e) => setUrlInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addByUrl();
            }
          }}
        />
        <button type="button" className="aedit__chip" onClick={addByUrl}>
          + По ссылке
        </button>
      </div>
      {items.map((it, i) => (
        <div className="aedit__img-row" key={it.id || i}>
          <img className="aedit__img-thumb" src={resolveUrl(it.src)} alt="" />
          <input
            type="text"
            className="admin__input admin__input--sm"
            value={it.alt || ''}
            placeholder="Подпись (alt) — необязательно"
            onChange={(e) =>
              setItems(items.map((x, j) => (j === i ? { ...x, alt: e.target.value } : x)))
            }
          />
          <button
            type="button"
            className="aedit__mini-btn"
            title="Удалить изображение"
            onClick={() => setItems(items.filter((_, j) => j !== i))}
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}

/* ─────────────────── Блок «Карусель» ─────────────────── */

function GalleryBlockEditor({ block, onChange, onNotify }) {
  const { uploadMedia, resolveUrl, deleteMedia } = useCms();
  return (
    <div className="aedit__gallery">
      <AlbumGalleryManager
        title="Фотографии карусели"
        description="Файлы или ссылка на альбом Google Photos — как карусели на сайте."
        items={block.items || []}
        onChange={(next) => onChange({ items: next, albumUrl: '' })}
        albumUrl={block.albumUrl || ''}
        onAlbumChange={(url) => onChange({ albumUrl: url, items: [] })}
        onNotify={onNotify}
        uploadMedia={uploadMedia}
        resolveUrl={resolveUrl}
        deleteMedia={deleteMedia}
      />
    </div>
  );
}

/* ─────────────────── Блок «Кнопки» ─────────────────── */

function ButtonsBlockEditor({ block, onChange, onNotify }) {
  const items = block.items || [];

  const setItems = (next) => onChange({ items: next.slice(0, MAX_BUTTONS) });

  const readIcon = async (file, idx) => {
    if (!file) return;
    try {
      const text = await file.text();
      if (!/<svg[\s>]/i.test(text)) {
        onNotify('Это не SVG-файл', true);
        return;
      }
      setItems(items.map((b, j) => (j === idx ? { ...b, icon: text } : b)));
      onNotify('Иконка SVG добавлена');
    } catch {
      onNotify('Не удалось прочитать файл', true);
    }
  };

  return (
    <div className="aedit__buttons">
      <div className="aedit__fmt-hint">
        До {MAX_BUTTONS} кнопок в ряд, перенос по строкам, выравнивание по центру. Иконка SVG
        масштабируется по высоте текста и красится в цвет текста кнопки.
      </div>
      {items.map((btn, i) => (
        <div className="aedit__btn-row" key={btn.id || i}>
          <input
            type="text"
            className="admin__input admin__input--sm"
            value={btn.label || ''}
            placeholder="Название"
            onChange={(e) =>
              setItems(items.map((b, j) => (j === i ? { ...b, label: e.target.value } : b)))
            }
          />
          <input
            type="text"
            className="admin__input admin__input--sm"
            value={btn.url || ''}
            placeholder="https://ссылка"
            onChange={(e) =>
              setItems(items.map((b, j) => (j === i ? { ...b, url: e.target.value } : b)))
            }
          />
          <div className="aedit__style-chips">
            <button
              type="button"
              className={`aedit__chip${(btn.style || 'lime') === 'lime' ? ' is-active' : ''}`}
              title="Зелёная (как на сайте)"
              onClick={() => setItems(items.map((b, j) => (j === i ? { ...b, style: 'lime' } : b)))}
            >
              зелёная
            </button>
            <button
              type="button"
              className={`aedit__chip${btn.style === 'grey' ? ' is-active' : ''}`}
              title="Серая (как на сайте)"
              onClick={() => setItems(items.map((b, j) => (j === i ? { ...b, style: 'grey', color: '' } : b)))}
            >
              серая
            </button>
          </div>
          <label className="aedit__color" title="Свой цвет заливки">
            <input
              type="color"
              value={btn.color || (btn.style === 'grey' ? '#e0e0e0' : '#d4ff2a')}
              onChange={(e) => setItems(items.map((b, j) => (j === i ? { ...b, color: e.target.value } : b)))}
            />
            {btn.color ? (
              <button
                type="button"
                className="aedit__mini-btn"
                title="Вернуть стандартный цвет"
                onClick={() => setItems(items.map((b, j) => (j === i ? { ...b, color: '' } : b)))}
              >
                ↺
              </button>
            ) : null}
          </label>
          <label className="aedit__upload-btn aedit__upload-btn--sm" title="Иконка SVG">
            {btn.icon ? 'SVG ✓' : 'SVG'}
            <input
              type="file"
              accept=".svg,image/svg+xml"
              className="sr-only"
              onChange={(e) => {
                readIcon(e.target.files?.[0], i);
                e.target.value = '';
              }}
            />
          </label>
          {btn.icon ? (
            <span
              className="aedit__icon-preview"
              dangerouslySetInnerHTML={{ __html: btn.icon }}
            />
          ) : null}
          <button
            type="button"
            className="aedit__mini-btn"
            title="Удалить кнопку"
            onClick={() => setItems(items.filter((_, j) => j !== i))}
          >
            ✕
          </button>
        </div>
      ))}
      {items.length < MAX_BUTTONS && (
        <button
          type="button"
          className="aedit__add-btn"
          onClick={() => setItems([...items, { id: uid('btn'), label: '', url: '', style: 'lime', color: '', icon: '' }])}
        >
          + Добавить кнопку ({items.length}/{MAX_BUTTONS})
        </button>
      )}
    </div>
  );
}

/* ─────────────────── Редактор статьи ─────────────────── */

export function ArticleEditor({ card, onChange, onNotify }) {
  const [dragId, setDragId] = useState(null);
  const [overId, setOverId] = useState(null);
  const blocks = card.article?.blocks || [];

  const clearDrag = () => {
    setDragId(null);
    setOverId(null);
  };

  // Страховка: dragend может прийти на размонтированный элемент.
  React.useEffect(() => {
    if (!dragId) return undefined;
    window.addEventListener('dragend', clearDrag);
    window.addEventListener('drop', clearDrag);
    return () => {
      window.removeEventListener('dragend', clearDrag);
      window.removeEventListener('drop', clearDrag);
    };
  }, [dragId]);

  const setBlocks = (next) => onChange({ blocks: next });

  const addBlock = (type) => setBlocks([...blocks, newBlock(type)]);

  const patchBlock = (id, patch) =>
    setBlocks(blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)));

  const removeBlock = (id) => setBlocks(blocks.filter((b) => b.id !== id));

  const move = (from, to) => {
    if (to < 0 || to >= blocks.length || from === to) return;
    const next = blocks.slice();
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    setBlocks(next);
  };

  const handleDrop = (targetId) => {
    if (!dragId || dragId === targetId) return;
    move(blocks.findIndex((b) => b.id === dragId), blocks.findIndex((b) => b.id === targetId));
  };

  return (
    <div className="aedit">
      <div className="aedit__head">
        <span className="aedit__title">Статья карточки</span>
        <span className="aedit__hint">
          Блоки можно перетаскивать за ручку ≡ — при перетаскивании они сворачиваются в мини-формат.
        </span>
      </div>

      {blocks.length === 0 && (
        <p className="aedit__empty">Блоков пока нет — добавьте первый ниже.</p>
      )}

      <div className={`aedit__list${dragId ? ' is-dragging' : ''}`}>
        {blocks.map((block, idx) => {
          const isOver = overId === block.id && dragId !== block.id;
          return (
            <div
              key={block.id}
              className={`aedit__block${dragId ? ' aedit__block--mini' : ''}${dragId === block.id ? ' is-src' : ''}${isOver ? ' is-over' : ''}`}
              onDragEnd={clearDrag}
              onDragOver={(e) => {
                if (!dragId) return;
                e.preventDefault();
                setOverId(block.id);
              }}
              onDragLeave={() => setOverId((v) => (v === block.id ? null : v))}
              onDrop={(e) => {
                e.preventDefault();
                handleDrop(block.id);
                setOverId(null);
              }}
            >
              <div className="aedit__block-head">
                <span
                  className="aedit__drag-handle"
                  draggable
                  title="Перетащить"
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', block.id);
                    setDragId(block.id);
                  }}
                >
                  ≡
                </span>
                <span className="aedit__block-type">
                  {dragId === block.id ? '↕ ' : ''}
                  {ARTICLE_BLOCK_LABELS[block.type] || block.type}
                </span>
                <span className="aedit__block-tools">
                  <button
                    type="button"
                    className="aedit__mini-btn"
                    title="Выше"
                    disabled={idx === 0}
                    onClick={() => move(idx, idx - 1)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="aedit__mini-btn"
                    title="Ниже"
                    disabled={idx === blocks.length - 1}
                    onClick={() => move(idx, idx + 1)}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="aedit__mini-btn aedit__mini-btn--danger"
                    title="Удалить блок"
                    onClick={() => removeBlock(block.id)}
                  >
                    ✕
                  </button>
                </span>
              </div>

              <div className="aedit__block-body">
                {block.type === 'text' && (
                  <TextBlockEditor block={block} onChange={(patch) => patchBlock(block.id, patch)} />
                )}
                {block.type === 'images' && (
                  <ImagesBlockEditor
                    block={block}
                    onChange={(patch) => patchBlock(block.id, patch)}
                    onNotify={onNotify}
                  />
                )}
                {block.type === 'gallery' && (
                  <GalleryBlockEditor
                    block={block}
                    onChange={(patch) => patchBlock(block.id, patch)}
                    onNotify={onNotify}
                  />
                )}
                {block.type === 'embed' && (
                  <textarea
                    className="admin__input aedit__textarea"
                    rows={4}
                    value={block.html || ''}
                    placeholder='<iframe src="https://…"></iframe>'
                    onChange={(e) => patchBlock(block.id, { html: e.target.value })}
                  />
                )}
                {block.type === 'video' && (
                  <div className="aedit__video">
                    <input
                      type="text"
                      className="admin__input admin__input--sm"
                      value={block.url || ''}
                      placeholder="https://kinescope.io/…"
                      onChange={(e) => patchBlock(block.id, { url: e.target.value })}
                    />
                    {block.url ? (
                      <div className="aedit__fmt-hint">
                        В плеере: {kinescopeEmbedUrl(block.url) || 'не распознано'}
                      </div>
                    ) : (
                      <div className="aedit__fmt-hint">Ссылка на видео Kinescope.</div>
                    )}
                  </div>
                )}
                {block.type === 'buttons' && (
                  <ButtonsBlockEditor
                    block={block}
                    onChange={(patch) => patchBlock(block.id, patch)}
                    onNotify={onNotify}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="aedit__add-row">
        <span className="aedit__hint">Добавить блок:</span>
        {ARTICLE_BLOCK_TYPES.map((type) => (
          <button
            type="button"
            key={type}
            className="aedit__chip"
            onClick={() => addBlock(type)}
          >
            + {ARTICLE_BLOCK_LABELS[type]}
          </button>
        ))}
      </div>
    </div>
  );
}
