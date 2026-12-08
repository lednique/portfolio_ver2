import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useCms } from '../data/CmsContext';
import { extractBehanceEmbedUrl } from '../data/behance';
import { AlbumGalleryManager } from '../components/AlbumGalleryManager';
import { ArticleEditor } from '../components/ArticleEditor';
import { collectArticleStrings } from '../components/ArticleModal';
import {
  MAX_MENU_CARDS,
  parseAiTranslationsInput,
  TARGET_TRANSLATION_LANGS,
  uid,
} from '../data/cmsStore';
import { useI18n } from '../i18n/I18nContext';
import { LANGUAGES } from '../i18n/languages';
import '../styles/admin.css';

const TABS = [
  { id: 'home', label: 'Главная страница', badge: 'Меню + AI', route: '/' },
  { id: 'design', label: 'Графический дизайн', badge: 'Behance + галереи', route: '/design' },
  { id: 'ar', label: 'AR-эффекты', badge: 'Видео', route: '/ar' },
  { id: 'ai', label: 'AI-продакшн', badge: 'Карусели', route: '/ai' },
  { id: 'translations', label: 'Переводы (ИИ)', badge: '6 языков', route: '/' },
];

const QUICK_LINKS = [
  { label: 'Дизайн (#/design)', value: '#/design' },
  { label: 'AI-Продакшн (#/ai)', value: '#/ai' },
  { label: 'AR-Эффекты (#/ar)', value: '#/ar' },
  { label: 'Резюме (#/resume)', value: '#/resume' },
  { label: 'Обо мне (#/#about)', value: '#/#about' },
];

const TARGET_LANG_META = LANGUAGES.filter((l) => TARGET_TRANSLATION_LANGS.includes(l.code));

function moveItem(arr, idx, dir) {
  const target = idx + dir;
  if (target < 0 || target >= arr.length) return arr;
  const next = arr.slice();
  [next[idx], next[target]] = [next[target], next[idx]];
  return next;
}

function collectCmsStrings(cms) {
  const set = new Set();
  const add = (v) => {
    const clean = String(v || '').replace(/\s+/g, ' ').trim();
    if (clean.length >= 2) set.add(clean);
  };

  for (const c of cms.home?.menuCards || []) {
    add(c.title);
    add(c.tag);
  }
  // Статьи «Сегодня в меню»: точные исходные строки (без нормализации пробелов) —
  // на сайте они проходят через t() и должны совпадать ключ-в-ключ.
  collectArticleStrings(cms, (raw) => {
    if (String(raw || '').trim().length >= 2) set.add(String(raw).trim());
  });
  // Тексты статьи «Крайней работы» — тоже через t().
  collectArticleStrings(
    { home: { menuCards: [{ article: cms.design?.latestCase?.article }] } },
    (raw) => {
      if (String(raw || '').trim().length >= 2) set.add(String(raw).trim());
    }
  );
  for (const g of cms.home?.aiGallery || []) add(g.alt);
  add(cms.design?.identityTitle);
  add(cms.design?.identityDescription);
  add(cms.design?.infographicTitle);
  add(cms.design?.infographicDescription);
  for (const g of cms.design?.galleries || []) {
    add(g.title);
    add(g.description);
  }
  for (const g of cms.design?.identityGallery || []) add(g.alt);
  for (const g of cms.design?.infographicGallery || []) add(g.alt);
  for (const v of cms.ar?.videos || []) {
    add(v.title);
    add(v.subtitle);
    add(v.tag);
  }
  add(cms.ai?.heroTitle);
  add(cms.ai?.heroDescription);
  add(cms.ai?.productTitle);
  add(cms.ai?.productDescription);
  add(cms.ai?.modelTitle);
  add(cms.ai?.modelDescription);
  for (const g of cms.ai?.heroGallery || []) add(g.alt);
  for (const g of cms.ai?.productGallery || []) add(g.alt);
  for (const g of cms.ai?.modelGallery || []) add(g.alt);

  return Array.from(set);
}

function buildAiTranslationPrompt(strings) {
  const listJson = JSON.stringify(strings, null, 2);
  return [
    'Ты профессиональный переводчик интерфейсов и портфолио-сайта дизайнера (LEDNIQUE — графический дизайн, брендинг, AR-эффекты, AI-продакшн).',
    'Переведи КАЖДУЮ строку из списка ниже на 6 языков: английский (en), китайский упрощённый (zh), японский (ja), португальский (pt), французский (fr) и арабский (ar).',
    '',
    'Правила:',
    '1. Верни ТОЛЬКО валидный JSON без пояснений, без комментариев и без лишнего текста.',
    '2. Ключи внутри каждого языка должны ТОЧНО (символ в символ) совпадать с исходными строками из списка.',
    '3. Сохраняй стиль, регистр (например, CAPS для бейджей AR), имена брендов (LEDNIQUE, BKA Vertical, OSCAR&FRANK, GLAMNETIC, Try-On, UI/UX) не искажай.',
    '4. Формат ответа строго такой:',
    '{',
    '  "en": { "Исходная строка": "English translation" },',
    '  "zh": { "Исходная строка": "中文翻译" },',
    '  "ja": { "Исходная строка": "日本語訳" },',
    '  "pt": { "Исходная строка": "Tradução em português" },',
    '  "fr": { "Исходная строка": "Traduction en français" },',
    '  "ar": { "Исходная строка": "الترجمة العربية" }',
    '}',
    '',
    'Список строк для перевода:',
    listJson,
  ].join('\n');
}


/* ───────── Shared Image Gallery Manager ───────── */
/* ───────── Tab 1: Home Page Settings ───────── */
function HomeTab({ onNotify }) {
  const { cms, updateCms, uploadMedia, resolveUrl, deleteMedia } = useCms();
  const [busyIdx, setBusyIdx] = useState(null);
  const aboutRef = useRef(null);

  // Обернуть выделение в textarea тегом разметки: **жирный**, *курсив*,
  // ~~зачёркнутый~~, __подчёркнутый__.
  const wrapAboutSelection = (marker) => {
    const ta = aboutRef.current;
    if (!ta) return;
    const { selectionStart, selectionEnd, value } = ta;
    const selected = value.slice(selectionStart, selectionEnd) || 'текст';
    const next = value.slice(0, selectionStart) + marker + selected + marker + value.slice(selectionEnd);
    updateCms((prev) => ({ ...prev, home: { ...prev.home, aboutRich: next } }));
    requestAnimationFrame(() => {
      ta.focus();
      ta.selectionStart = selectionStart + marker.length;
      ta.selectionEnd = selectionStart + marker.length + selected.length + marker.length;
    });
  };

  const cards = cms.home.menuCards || [];

  const setCards = (next) => {
    updateCms((prev) => ({
      ...prev,
      home: { ...prev.home, menuCards: next.slice(0, MAX_MENU_CARDS) },
    }));
  };

  const handleAddCard = () => {
    if (cards.length >= MAX_MENU_CARDS) return;
    setCards([
      ...cards,
      {
        id: uid('menu'),
        tag: 'новый проект – 2026',
        title: 'Новая карточка',
        href: '#/design',
        image: 'https://3yqg9tnvf7.ucarecd.net/bcdaf7a1-fd06-4002-8f17-1cc76289845d/',
      },
    ]);
    onNotify('Карточка добавлена в «Сегодня в меню»');
  };

  const handleUpdateCard = (idx, patch) => {
    setCards(cards.map((c, i) => (i === idx ? { ...c, ...patch } : c)));
  };

  const handleUploadCover = async (idx, file) => {
    if (!file) return;
    setBusyIdx(idx);
    try {
      const oldImage = cards[idx]?.image;
      const isVideo = /mp4|webm|quicktime|video/i.test(file.type || '') || /\.(mp4|webm|mov)$/i.test(file.name || '');
      const savedPath = await uploadMedia(file, isVideo ? 'video' : 'image');
      handleUpdateCard(idx, { image: savedPath });
      if (oldImage && oldImage.startsWith('./assets/uploads/')) {
        try {
          await fetch('./api/delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ path: oldImage }),
          }).catch(() => {});
        } catch {}
      }
      onNotify('Обложка сохранена в assets/uploads/');
    } catch (err) {
      onNotify(err.message || 'Ошибка загрузки обложки', true);
    } finally {
      setBusyIdx(null);
    }
  };

  const handleRemoveCard = async (idx) => {
    const img = cards[idx]?.image;
    setCards(cards.filter((_, i) => i !== idx));
    if (deleteMedia && img) await deleteMedia(img);
    onNotify('Карточка удалена (обложка удалена из assets/uploads)');
  };

  return (
    <div className="admin__stack">
      <section className="admin__panel">
        <div className="admin__panel-head">
          <div>
            <h2 className="admin__panel-title">Карточки «Сегодня в меню»</h2>
            <p className="admin__panel-desc">
              Управляйте витринными карточками на главной странице: до {MAX_MENU_CARDS} карточек
              (название, подпись, ссылка и обложка). Обложка — картинка или{' '}
              <b>видео MP4</b> (автоплей без звука). Рекомендованный размер обложки:{' '}
              <b>720×960 px</b> (3:4).
            </p>
          </div>
          <div className="admin__head-right">
            <span className="admin__count-badge">
              {cards.length} / {MAX_MENU_CARDS}
            </span>
            <button
              type="button"
              className="v2-pill-btn v2-pill-btn--lime"
              onClick={handleAddCard}
              disabled={cards.length >= MAX_MENU_CARDS}
            >
              + Добавить карточку
            </button>
          </div>
        </div>

        <div className="admin__menu-list">
          {cards.map((card, idx) => {
            const imgSrc = resolveUrl(card.image);
            return (
              <article className="admin__menu-card" key={card.id || idx}>
                <div className="admin__menu-card-cover">
                  {imgSrc ? <img src={imgSrc} alt={card.title} /> : <span>Нет обложки</span>}
                  <label className="admin__cover-upload">
                    {busyIdx === idx ? 'Сохранение…' : 'Сменить обложку'}
                    <input
                      type="file"
                      accept="image/*,video/mp4"
                      className="sr-only"
                      onChange={(e) => {
                        handleUploadCover(idx, e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>

                <div className="admin__menu-card-fields">
                  <div className="admin__field-row">
                    <label className="admin__field">
                      <span>Название карточки</span>
                      <input
                        type="text"
                        className="admin__input"
                        value={card.title}
                        onChange={(e) => handleUpdateCard(idx, { title: e.target.value })}
                        placeholder="Например: BKA VERTICAL"
                      />
                    </label>
                    <label className="admin__field">
                      <span>Подпись / категория</span>
                      <input
                        type="text"
                        className="admin__input"
                        value={card.tag || ''}
                        onChange={(e) => handleUpdateCard(idx, { tag: e.target.value })}
                        placeholder="Например: company rebranding – 2026"
                      />
                    </label>
                  </div>

                  <label className="admin__field">
                    <span>Ссылка перехода</span>
                    <input
                      type="text"
                      className="admin__input"
                      value={card.href}
                      onChange={(e) => handleUpdateCard(idx, { href: e.target.value })}
                      placeholder="#/design или https://example.com"
                    />
                  </label>

                  <div className="admin__presets">
                    <span>Быстрый выбор ссылки:</span>
                    {QUICK_LINKS.map((q) => (
                      <button
                        type="button"
                        key={q.value}
                        className={`admin__preset-chip${card.href === q.value ? ' is-active' : ''}`}
                        onClick={() => handleUpdateCard(idx, { href: q.value })}
                      >
                        {q.label}
                      </button>
                    ))}
                  </div>

                  {/* Статья: блочный контент вместо внешней ссылки */}
                  {!(card.href || '').trim() && (
                    <div className="admin__field admin__field--article">
                      <span>
                        Статья карточки (открывается вместо ссылки, пока «Ссылка перехода» пуста)
                      </span>
                      <ArticleEditor
                        card={card}
                        onChange={(patch) =>
                          handleUpdateCard(idx, {
                            article: { ...(card.article || {}), ...patch },
                          })
                        }
                        onNotify={onNotify}
                      />
                    </div>
                  )}

                  <label className="admin__field">
                    <span>Путь / URL обложки — картинка, mp4 или ссылка Kinescope (или загрузите файл слева)</span>
                    <input
                      type="text"
                      className="admin__input admin__input--sm"
                      value={card.image || ''}
                      onChange={(e) => handleUpdateCard(idx, { image: e.target.value })}
                      placeholder="./assets/uploads/... · https://… · https://kinescope.io/…"
                    />
                  </label>

                  <div className="admin__card-actions admin__card-actions--end">
                    <button
                      type="button"
                      className="admin__icon-btn"
                      onClick={() => setCards(moveItem(cards, idx, -1))}
                      disabled={idx === 0}
                      title="Переместить выше"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="admin__icon-btn"
                      onClick={() => setCards(moveItem(cards, idx, 1))}
                      disabled={idx === cards.length - 1}
                      title="Переместить ниже"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="admin__icon-btn admin__icon-btn--danger"
                      onClick={() => handleRemoveCard(idx)}
                      title="Удалить карточку"
                    >
                      Удалить
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="admin__panel">
        <div className="admin__panel-head">
          <div>
            <h2 className="admin__panel-title">Описание блока «Обо мне»</h2>
            <p className="admin__panel-desc">
              Разметка: **жирный**, *курсив*, ~~зачёркнутый~~, __подчёркнутый__ — выделите текст и
              нажмите кнопку начертания.
            </p>
          </div>
        </div>
        <div className="admin__rich-toolbar">
          <button type="button" className="admin__icon-btn" title="Жирный" onClick={() => wrapAboutSelection('**')}>
            <b>Ж</b>
          </button>
          <button type="button" className="admin__icon-btn" title="Курсив" onClick={() => wrapAboutSelection('*')}>
            <i>К</i>
          </button>
          <button type="button" className="admin__icon-btn" title="Зачёркнутый" onClick={() => wrapAboutSelection('~~')}>
            <s>З</s>
          </button>
          <button type="button" className="admin__icon-btn" title="Подчёркнутый" onClick={() => wrapAboutSelection('__')}>
            <u>П</u>
          </button>
        </div>
        <textarea
          ref={aboutRef}
          className="admin__textarea"
          rows={6}
          value={cms.home.aboutRich || ''}
          onChange={(e) =>
            updateCms((prev) => ({ ...prev, home: { ...prev.home, aboutRich: e.target.value } }))
          }
          placeholder="Текст блока «Обо мне». Оставьте пустым — покажется стандартный текст."
        />
      </section>

      <AlbumGalleryManager
        title="Карусель «AI-продакшн» на главной"
        description="Эти изображения крутятся лентой в секции AI-продакшн на главной странице."
        items={cms.home.aiGallery || []}
        onChange={(next) =>
          updateCms((prev) => ({ ...prev, home: { ...prev.home, aiGallery: next } }))
        }
        albumUrl={cms.home.aiAlbumUrl || ''}
        onAlbumChange={(url) =>
          updateCms((prev) => ({ ...prev, home: { ...prev.home, aiAlbumUrl: url } }))
        }
        onNotify={onNotify}
        uploadMedia={uploadMedia}
        resolveUrl={resolveUrl}
        deleteMedia={deleteMedia}
      />
    </div>
  );
}

/* ───────── Tab 2: Graphic Design (Behance Embeds + 2 Galleries) ───────── */
function DesignTab({ onNotify }) {
  const { cms, updateCms, uploadMedia, resolveUrl, deleteMedia } = useCms();
  const behanceCases = cms.design.behanceCases || [];
  const customGalleries = cms.design.galleries || [];

  const setGalleries = (next) =>
    updateCms((prev) => ({ ...prev, design: { ...prev.design, galleries: next } }));

  const handleAddGallery = () => {
    setGalleries([
      ...customGalleries,
      {
        id: uid('gal'),
        title: 'Новая карусель',
        description: 'Короткое описание карусели',
        items: [],
        albumUrl: '',
      },
    ]);
    onNotify('Галерея добавлена — задайте название и описание');
  };

  const handleUpdateGallery = (gid, patch) => {
    setGalleries(customGalleries.map((g) => (g.id === gid ? { ...g, ...patch } : g)));
  };

  const handleRemoveGallery = (gid) => {
    setGalleries(customGalleries.filter((g) => g.id !== gid));
    onNotify('Галерея удалена');
  };

  const setBehanceCases = (next) => {
    updateCms((prev) => ({
      ...prev,
      design: { ...prev.design, behanceCases: next },
    }));
  };

  const handleAddBehance = () => {
    const next = [
      ...behanceCases,
      {
        id: uid('beh'),
        title: `Кейс Behance #${behanceCases.length + 1}`,
        embedCode: '',
      },
    ];
    setBehanceCases(next);
    onNotify('Добавлен слот Behance — вставьте embed-код или ссылку на проект');
  };

  const handleUpdateBehance = (idx, patch) => {
    setBehanceCases(behanceCases.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  };

  const handleRemoveBehance = (idx) => {
    setBehanceCases(behanceCases.filter((_, i) => i !== idx));
    onNotify('Кейс Behance удалён');
  };

  const latestCase = cms.design.latestCase || {};
  const updateLatestCase = (patch) =>
    updateCms((prev) => ({
      ...prev,
      design: { ...prev.design, latestCase: { ...prev.design.latestCase, ...patch } },
    }));

  const [busyLatest, setBusyLatest] = useState('');

  const handleLatestUpload = async (field, file, accept) => {
    if (!file) return;
    setBusyLatest(field);
    try {
      const savedPath = await uploadMedia(file, accept);
      updateLatestCase({ [field]: savedPath });
      onNotify('Файл загружен в assets/uploads/');
    } catch (err) {
      onNotify(err.message || 'Ошибка загрузки', true);
    } finally {
      setBusyLatest('');
    }
  };

  return (
    <div className="admin__stack">
      <section className="admin__panel">
        <div className="admin__panel-head">
          <div>
            <h2 className="admin__panel-title">Крайняя работа (страница «Дизайн»)</h2>
            <p className="admin__panel-desc">
              Обложка во всю ширину (высота 800px), логотип и надпись поверх неё — как в макете
              брендбука. Содержание по клику: ссылка перехода, а если она пуста — блочная статья.
            </p>
          </div>
        </div>

        <div className="admin__menu-list">
          <article className="admin__menu-card">
            <div className="admin__menu-card-cover">
              {latestCase.cover ? (
                /\.(mp4|webm|mov)$/i.test(latestCase.cover) ? (
                  <video src={resolveUrl(latestCase.cover)} muted loop autoPlay playsInline />
                ) : (
                  <img src={resolveUrl(latestCase.cover)} alt="Обложка" />
                )
              ) : (
                <span>Нет обложки</span>
              )}
              <label className="admin__cover-upload">
                {busyLatest === 'cover' ? 'Сохранение…' : 'Загрузить обложку'}
                <input
                  type="file"
                  accept="image/*,video/mp4"
                  className="sr-only"
                  onChange={(e) => {
                    handleLatestUpload('cover', e.target.files?.[0], /\.(mp4)$/i.test(e.target.files?.[0]?.name || '') ? 'video' : 'image');
                    e.target.value = '';
                  }}
                />
              </label>

              <label className="admin__field">
                <span>…или ссылка на обложку (картинка / mp4 / Kinescope)</span>
                <input
                  type="text"
                  className="admin__input admin__input--sm"
                  value={latestCase.cover || ''}
                  onChange={(e) => updateLatestCase({ cover: e.target.value })}
                  placeholder="https://… или https://kinescope.io/…"
                />
              </label>
            </div>

            <div className="admin__menu-card-fields">
              <div className="admin__field-row">
                <label className="admin__field">
                  <span>Надпись на обложке (где «company brandbook»)</span>
                  <input
                    type="text"
                    className="admin__input"
                    value={latestCase.caption || ''}
                    onChange={(e) => updateLatestCase({ caption: e.target.value })}
                    placeholder="company brandbook"
                  />
                </label>
                <label className="admin__field">
                  <span>Логотип (SVG / PNG, белый)</span>
                  <input
                    type="text"
                    className="admin__input admin__input--sm"
                    value={latestCase.logo || ''}
                    onChange={(e) => updateLatestCase({ logo: e.target.value })}
                    placeholder="https://3yqg9tnvf7.ucarecd.net/a55cd26f-e6f3-4db1-bf18-40136427bf09/"
                  />
                </label>
                <label className="admin__cover-upload">
                  {busyLatest === 'logo' ? 'Сохранение…' : 'Загрузить логотип'}
                  <input
                    type="file"
                    accept=".svg,image/svg+xml,image/png"
                    className="sr-only"
                    onChange={(e) => {
                      handleLatestUpload('logo', e.target.files?.[0], 'image');
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>

              <label className="admin__field">
                <span>Ссылка перехода по клику</span>
                <input
                  type="text"
                  className="admin__input"
                  value={latestCase.href || ''}
                  onChange={(e) => updateLatestCase({ href: e.target.value })}
                  placeholder="#/design или https://example.com"
                />
              </label>

              {!(latestCase.href || '').trim() && (
                <div className="admin__field admin__field--article">
                  <span>
                    Статья крайней работы (открывается по клику, пока «Ссылка перехода» пуста)
                  </span>
                  <ArticleEditor
                    card={{ article: latestCase.article }}
                    onChange={(patch) =>
                      updateLatestCase({
                        article: { ...(latestCase.article || {}), ...patch },
                      })
                    }
                    onNotify={onNotify}
                  />
                </div>
              )}
            </div>
          </article>
        </div>
      </section>

      <section className="admin__panel">
        <div className="admin__panel-head">
          <div>
            <h2 className="admin__panel-title">Кейсы на Behance (Embed-код)</h2>
            <p className="admin__panel-desc">
              Вставьте полный HTML embed-код виджета из Behance (<code>&lt;iframe ...&gt;</code>)
              или просто ссылку на проект Behance — виджет обновится автоматически.
            </p>
          </div>
          <div className="admin__head-right">
            <span className="admin__count-badge">{behanceCases.length} кейсов</span>
            <button
              type="button"
              className="v2-pill-btn v2-pill-btn--lime"
              onClick={handleAddBehance}
            >
              + Добавить кейс Behance
            </button>
          </div>
        </div>

        <div className="admin__beh-list">
          {behanceCases.map((item, idx) => {
            const previewUrl = extractBehanceEmbedUrl(item.embedCode || item.embedUrl || item.url);
            return (
              <article className="admin__beh-card" key={item.id || idx}>
                <div className="admin__beh-preview">
                  {previewUrl ? (
                    <iframe
                      src={previewUrl}
                      title={item.title || `Behance #${idx + 1}`}
                      loading="lazy"
                      frameBorder="0"
                      allow="clipboard-write"
                      referrerPolicy="strict-origin-when-cross-origin"
                    />
                  ) : (
                    <div className="admin__beh-empty">Вставьте embed-код Behance</div>
                  )}
                </div>

                <div className="admin__beh-fields">
                  <label className="admin__field">
                    <span>Название (для подсказки / SEO)</span>
                    <input
                      type="text"
                      className="admin__input"
                      value={item.title || ''}
                      onChange={(e) => handleUpdateBehance(idx, { title: e.target.value })}
                      placeholder="Например: Company rebranding – BKA Vertical"
                    />
                  </label>

                  <label className="admin__field">
                    <span>Embed-код Behance или ссылка на проект</span>
                    <textarea
                      className="admin__textarea admin__textarea--code"
                      rows={3}
                      value={item.embedCode ?? item.embedUrl ?? ''}
                      onChange={(e) => handleUpdateBehance(idx, { embedCode: e.target.value })}
                      placeholder='<iframe src="https://www.behance.net/embed/project/257802213?ilo0=1" height="316" width="404" ...></iframe>'
                    />
                  </label>

                  {item.embedCode && !previewUrl && (
                    <p className="admin__field-warn">
                      Не удалось распознать URL — вставьте тег &lt;iframe src=&quot;https://...&quot;&gt;
                      или ссылку на проект Behance.
                    </p>
                  )}

                  <div className="admin__card-actions admin__card-actions--end">
                    <button
                      type="button"
                      className="admin__icon-btn"
                      onClick={() => setBehanceCases(moveItem(behanceCases, idx, -1))}
                      disabled={idx === 0}
                      title="Переместить выше"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="admin__icon-btn"
                      onClick={() => setBehanceCases(moveItem(behanceCases, idx, 1))}
                      disabled={idx === behanceCases.length - 1}
                      title="Переместить ниже"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="admin__icon-btn admin__icon-btn--danger"
                      onClick={() => handleRemoveBehance(idx)}
                      title="Удалить кейс"
                    >
                      Удалить
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <AlbumGalleryManager
        title="Карусель «Айдентика»"
        description="Заголовок, описание и фотографии этой карусели — в одном блоке."
        sectionTitle={cms.design.identityTitle || ''}
        sectionDescription={cms.design.identityDescription || ''}
        onSectionTitleChange={(value) =>
          updateCms((prev) => ({ ...prev, design: { ...prev.design, identityTitle: value } }))
        }
        onSectionDescriptionChange={(value) =>
          updateCms((prev) => ({ ...prev, design: { ...prev.design, identityDescription: value } }))
        }
        items={cms.design.identityGallery || []}
        onChange={(next) =>
          updateCms((prev) => ({ ...prev, design: { ...prev.design, identityGallery: next } }))
        }
        albumUrl={cms.design.identityAlbumUrl || ''}
        onAlbumChange={(url) =>
          updateCms((prev) => ({ ...prev, design: { ...prev.design, identityAlbumUrl: url } }))
        }
        onNotify={onNotify}
        uploadMedia={uploadMedia}
        resolveUrl={resolveUrl}
        deleteMedia={deleteMedia}
      />

      <AlbumGalleryManager
        title="Карусель «Инфографика»"
        description="Заголовок, описание и фотографии этой карусели — в одном блоке."
        sectionTitle={cms.design.infographicTitle || ''}
        sectionDescription={cms.design.infographicDescription || ''}
        onSectionTitleChange={(value) =>
          updateCms((prev) => ({ ...prev, design: { ...prev.design, infographicTitle: value } }))
        }
        onSectionDescriptionChange={(value) =>
          updateCms((prev) => ({ ...prev, design: { ...prev.design, infographicDescription: value } }))
        }
        items={cms.design.infographicGallery || []}
        onChange={(next) =>
          updateCms((prev) => ({ ...prev, design: { ...prev.design, infographicGallery: next } }))
        }
        albumUrl={cms.design.infographicAlbumUrl || ''}
        onAlbumChange={(url) =>
          updateCms((prev) => ({ ...prev, design: { ...prev.design, infographicAlbumUrl: url } }))
        }
        onNotify={onNotify}
        uploadMedia={uploadMedia}
        resolveUrl={resolveUrl}
        deleteMedia={deleteMedia}
      />

      {customGalleries.map((g) => (
        <section className="admin__panel admin__carousel-card" key={g.id}>
          <div className="admin__panel-head">
            <div>
              <h2 className="admin__panel-title">{g.title || 'Новая карусель'}</h2>
              <p className="admin__panel-desc">Заголовок, описание и фотографии этой карусели — в одном блоке.</p>
            </div>
            <button
              type="button"
              className="admin__icon-btn admin__icon-btn--danger"
              onClick={() => handleRemoveGallery(g.id)}
              title="Удалить карусель целиком"
            >
              Удалить карусель
            </button>
          </div>
          <AlbumGalleryManager
            title="Настройки карусели"
            description=""
            sectionTitle={g.title || ''}
            sectionDescription={g.description || ''}
            placeholderTitle="Название галереи"
            onSectionTitleChange={(value) => handleUpdateGallery(g.id, { title: value })}
            onSectionDescriptionChange={(value) => handleUpdateGallery(g.id, { description: value })}
            items={g.items || []}
            onChange={(next) => handleUpdateGallery(g.id, { items: next })}
            albumUrl={g.albumUrl || ''}
            onAlbumChange={(url) => handleUpdateGallery(g.id, { albumUrl: url })}
            onNotify={onNotify}
            uploadMedia={uploadMedia}
            resolveUrl={resolveUrl}
            deleteMedia={deleteMedia}
          />
        </section>
      ))}

      <button type="button" className="v2-pill-btn v2-pill-btn--lime admin__add-gallery" onClick={handleAddGallery}>
        + Добавить кастомную галерею
      </button>
    </div>
  );
}

/* ───────── Tab 3: AR Effects Videos ───────── */
function ArTab({ onNotify }) {
  const { cms, updateCms, uploadMedia, uploadVideoWithPoster, resolveUrl, deleteMedia } = useCms();
  const videos = cms.ar.videos || [];
  const [uploadingId, setUploadingId] = useState(null);

  const setVideos = (next) => {
    updateCms((prev) => ({ ...prev, ar: { ...prev.ar, videos: next } }));
  };

  const handleAddVideo = () => {
    const item = {
      id: uid('ar'),
      title: 'Новый AR-эффект',
      subtitle: 'Описание эффекта',
      tag: 'AR TRY-ON',
      videoSrc: '',
      posterSrc: '',
    };
    setVideos([item, ...videos]);
    onNotify('Создана карточка AR-эффекта — загрузите видео');
  };

  const handleUpdate = (idx, patch) => {
    setVideos(videos.map((v, i) => (i === idx ? { ...v, ...patch } : v)));
  };

  const handleUploadVideo = async (idx, id, file) => {
    if (!file) return;
    setUploadingId(id);
    try {
      const oldVideo = videos[idx]?.videoSrc;
      const oldPoster = videos[idx]?.posterSrc;
      const { videoSrc, posterSrc } = await uploadVideoWithPoster(file);
      const patch = { videoSrc };
      if (posterSrc) patch.posterSrc = posterSrc;
      handleUpdate(idx, patch);
      if (deleteMedia) {
        if (oldVideo) await deleteMedia(oldVideo);
        if (oldPoster && oldPoster !== posterSrc) await deleteMedia(oldPoster);
      }
      onNotify(`Видео «${file.name}» сохранено в assets/uploads/ (старые файлы удалены)`);
    } catch (err) {
      onNotify(err.message || 'Ошибка загрузки видео', true);
    } finally {
      setUploadingId(null);
    }
  };

  const handleUploadPoster = async (idx, id, file) => {
    if (!file) return;
    setUploadingId(id);
    try {
      const oldPoster = videos[idx]?.posterSrc;
      const savedPath = await uploadMedia(file, 'poster');
      handleUpdate(idx, { posterSrc: savedPath });
      if (deleteMedia && oldPoster) await deleteMedia(oldPoster);
      onNotify('Постер сохранён в assets/uploads/ (старый удалён)');
    } catch (err) {
      onNotify(err.message || 'Ошибка загрузки постера', true);
    } finally {
      setUploadingId(null);
    }
  };

  return (
    <div className="admin__stack">
      <section className="admin__panel">
        <div className="admin__panel-head">
          <div>
            <h2 className="admin__panel-title">Видео на странице AR-эффектов</h2>
            <p className="admin__panel-desc">
              Вертикальные видео 9:16. Рекомендованный размер постера: 1080×1920 (9:16).
              MP4 / WebM сохраняются в assets/uploads/.
            </p>
          </div>
          <div className="admin__head-right">
            <span className="admin__count-badge">{videos.length} видео</span>
            <button
              type="button"
              className="v2-pill-btn v2-pill-btn--lime"
              onClick={handleAddVideo}
            >
              + Добавить AR-видео
            </button>
          </div>
        </div>

        <div className="admin__ar-list">
          {videos.map((item, idx) => {
            const videoUrl = resolveUrl(item.videoSrc);
            const posterUrl = resolveUrl(item.posterSrc);
            const isBusy = uploadingId === item.id;

            return (
              <article className="admin__ar-card admin__ar-card--compact" key={item.id || idx}>
                <div className="admin__ar-preview">
                  {videoUrl ? (
                    <video
                      src={videoUrl}
                      poster={posterUrl || undefined}
                      muted
                      playsInline
                      controls
                      preload="metadata"
                    />
                  ) : posterUrl ? (
                    <img src={posterUrl} alt={item.title} />
                  ) : (
                    <div className="admin__ar-empty">9:16 Видео</div>
                  )}
                  {item.tag && <span className="admin__ar-tag-pill">{item.tag}</span>}
                </div>

                <div className="admin__ar-fields">
                  <div className="admin__field-row">
                    <label className="admin__field">
                      <span>Название</span>
                      <input
                        type="text"
                        className="admin__input"
                        value={item.title || ''}
                        onChange={(e) => handleUpdate(idx, { title: e.target.value })}
                        placeholder="Название проекта / бренда"
                      />
                    </label>
                    <label className="admin__field">
                      <span>Подзаголовок</span>
                      <input
                        type="text"
                        className="admin__input"
                        value={item.subtitle || ''}
                        onChange={(e) => handleUpdate(idx, { subtitle: e.target.value })}
                        placeholder="Короткое описание эффекта"
                      />
                    </label>
                  </div>

                  <label className="admin__field">
                    <span>Тематика эффекта</span>
                    <input
                      type="text"
                      className="admin__input"
                      value={item.tag || ''}
                      onChange={(e) => handleUpdate(idx, { tag: e.target.value })}
                      placeholder="Например: AR TRY-ON, BODY TRACKING, BEAUTY"
                    />
                  </label>

                  <div className="admin__upload-row">
                    <label className="v2-pill-btn v2-pill-btn--lime">
                      {isBusy ? 'Сохранение…' : '↑ Загрузить видео'}
                      <input
                        type="file"
                        accept="video/*"
                        className="sr-only"
                        disabled={isBusy}
                        onChange={(e) => {
                          handleUploadVideo(idx, item.id, e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>

                    <label className="v2-pill-btn">
                      Постер (обложка)
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        disabled={isBusy}
                        onChange={(e) => {
                          handleUploadPoster(idx, item.id, e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>

                  <div className="admin__field-row">
                    <label className="admin__field">
                      <span>Путь / URL видео</span>
                      <input
                        type="text"
                        className="admin__input admin__input--sm"
                        value={item.videoSrc || ''}
                        onChange={(e) => handleUpdate(idx, { videoSrc: e.target.value })}
                        placeholder="./assets/uploads/... или URL MP4/WebM"
                      />
                    </label>
                    <label className="admin__field">
                      <span>Путь / URL постера</span>
                      <input
                        type="text"
                        className="admin__input admin__input--sm"
                        value={item.posterSrc || ''}
                        onChange={(e) => handleUpdate(idx, { posterSrc: e.target.value })}
                        placeholder="./assets/uploads/... или URL JPG/PNG"
                      />
                    </label>
                  </div>

                  <div className="admin__card-actions admin__card-actions--end">
                    <button
                      type="button"
                      className="admin__icon-btn"
                      onClick={() => setVideos(moveItem(videos, idx, -1))}
                      disabled={idx === 0}
                      title="Переместить выше"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="admin__icon-btn"
                      onClick={() => setVideos(moveItem(videos, idx, 1))}
                      disabled={idx === videos.length - 1}
                      title="Переместить ниже"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="admin__icon-btn admin__icon-btn--danger"
                      onClick={async () => {
                        const gone = videos[idx];
                        setVideos(videos.filter((_, i) => i !== idx));
                        if (deleteMedia && gone) {
                          if (gone.videoSrc) await deleteMedia(gone.videoSrc);
                          if (gone.posterSrc) await deleteMedia(gone.posterSrc);
                        }
                        onNotify('AR-видео удалено (файлы удалены из assets/uploads)');
                      }}
                    >
                      Удалить
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

/* ───────── Tab 4: AI Production Galleries ───────── */
function AiTab({ onNotify }) {
  const { cms, updateCms, uploadMedia, resolveUrl, deleteMedia } = useCms();

  return (
    <div className="admin__stack">
      <AlbumGalleryManager
        title="Карусель Hero — AI-продакшн"
        description="Широкая карусель ключевых работ в верхней части страницы AI-продакшн."
        sectionTitle={cms.ai.heroTitle || ''}
        sectionDescription={cms.ai.heroDescription || ''}
        onSectionTitleChange={(value) =>
          updateCms((prev) => ({ ...prev, ai: { ...prev.ai, heroTitle: value } }))
        }
        onSectionDescriptionChange={(value) =>
          updateCms((prev) => ({ ...prev, ai: { ...prev.ai, heroDescription: value } }))
        }
        items={cms.ai.heroGallery || []}
        onChange={(next) => updateCms((prev) => ({ ...prev, ai: { ...prev.ai, heroGallery: next } }))}
        albumUrl={cms.ai.heroAlbumUrl || ''}
        onAlbumChange={(url) =>
          updateCms((prev) => ({ ...prev, ai: { ...prev.ai, heroAlbumUrl: url } }))
        }
        onNotify={onNotify}
        uploadMedia={uploadMedia}
        resolveUrl={resolveUrl}
        deleteMedia={deleteMedia}
      />

      <AlbumGalleryManager
        title="Карусель «Нейрофотосессии товаров»"
        description="Предметные генерации в секции нейрофотосессий товаров."
        sectionTitle={cms.ai.productTitle || ''}
        sectionDescription={cms.ai.productDescription || ''}
        onSectionTitleChange={(value) =>
          updateCms((prev) => ({ ...prev, ai: { ...prev.ai, productTitle: value } }))
        }
        onSectionDescriptionChange={(value) =>
          updateCms((prev) => ({ ...prev, ai: { ...prev.ai, productDescription: value } }))
        }
        items={cms.ai.productGallery || []}
        onChange={(next) => updateCms((prev) => ({ ...prev, ai: { ...prev.ai, productGallery: next } }))}
        albumUrl={cms.ai.productAlbumUrl || ''}
        onAlbumChange={(url) =>
          updateCms((prev) => ({ ...prev, ai: { ...prev.ai, productAlbumUrl: url } }))
        }
        onNotify={onNotify}
        uploadMedia={uploadMedia}
        resolveUrl={resolveUrl}
        deleteMedia={deleteMedia}
      />

      <AlbumGalleryManager
        title="Карусель «Нейрофотосессии модели»"
        description="Галерея виртуальных моделей и лукбуков на странице AI-продакшн."
        sectionTitle={cms.ai.modelTitle || ''}
        sectionDescription={cms.ai.modelDescription || ''}
        onSectionTitleChange={(value) =>
          updateCms((prev) => ({ ...prev, ai: { ...prev.ai, modelTitle: value } }))
        }
        onSectionDescriptionChange={(value) =>
          updateCms((prev) => ({ ...prev, ai: { ...prev.ai, modelDescription: value } }))
        }
        items={cms.ai.modelGallery || []}
        onChange={(next) => updateCms((prev) => ({ ...prev, ai: { ...prev.ai, modelGallery: next } }))}
        albumUrl={cms.ai.modelAlbumUrl || ''}
        onAlbumChange={(url) =>
          updateCms((prev) => ({ ...prev, ai: { ...prev.ai, modelAlbumUrl: url } }))
        }
        onNotify={onNotify}
        uploadMedia={uploadMedia}
        resolveUrl={resolveUrl}
        deleteMedia={deleteMedia}
      />
    </div>
  );
}

/* ───────── Tab 5: AI Translation Prompt & Auto-Apply into lang/*.json ───────── */
function TranslationsTab({ onNotify }) {
  const { cms, applyAiTranslations, canWriteToFolder } = useCms();
  const { reloadTranslations } = useI18n();

  const [dicts, setDicts] = useState({});
  const [loadingDicts, setLoadingDicts] = useState(true);
  const [scope, setScope] = useState('missing'); // 'missing' | 'all'
  const [extraLines, setExtraLines] = useState('');
  const [aiCodeInput, setAiCodeInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [applying, setApplying] = useState(false);

  const loadAllDicts = useCallback(async () => {
    setLoadingDicts(true);
    const loaded = {};
    await Promise.all(
      TARGET_TRANSLATION_LANGS.map(async (code) => {
        try {
          const res = await fetch(`./lang/${code}.json?t=${Date.now()}`, { cache: 'no-store' });
          if (res.ok) {
            loaded[code] = await res.json();
          } else {
            loaded[code] = {};
          }
        } catch {
          loaded[code] = {};
        }
      })
    );
    setDicts(loaded);
    setLoadingDicts(false);
  }, []);

  useEffect(() => {
    loadAllDicts();
  }, [loadAllDicts]);

  const allCmsStrings = useMemo(() => collectCmsStrings(cms), [cms]);

  const customStrings = useMemo(
    () =>
      extraLines
        .split('\n')
        .map((s) => s.replace(/\s+/g, ' ').trim())
        .filter(Boolean),
    [extraLines]
  );

  const isTranslatedInAll = useCallback(
    (str) => {
      const norm = str.replace(/\s+/g, ' ').trim();
      const normDash = norm.replace(/[—–]/g, '-');
      return TARGET_TRANSLATION_LANGS.every((code) => {
        const d = dicts[code];
        if (!d) return false;
        if (d[norm]) return true;
        return Object.keys(d).some(
          (k) => k.replace(/\s+/g, ' ').trim().replace(/[—–]/g, '-') === normDash
        );
      });
    },
    [dicts]
  );

  const missingCmsStrings = useMemo(
    () => allCmsStrings.filter((s) => !isTranslatedInAll(s)),
    [allCmsStrings, isTranslatedInAll]
  );

  const targetStrings = useMemo(() => {
    const base = scope === 'missing' ? missingCmsStrings : allCmsStrings;
    return Array.from(new Set([...base, ...customStrings]));
  }, [scope, missingCmsStrings, allCmsStrings, customStrings]);

  const promptText = useMemo(() => {
    const list = targetStrings.length
      ? targetStrings
      : ['Пример названия проекта', 'Пример описания карточки'];
    return buildAiTranslationPrompt(list);
  }, [targetStrings]);

  const parsedPreview = useMemo(() => {
    if (!aiCodeInput.trim()) return null;
    try {
      return { ok: true, ...parseAiTranslationsInput(aiCodeInput) };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }, [aiCodeInput]);

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(promptText);
      setCopied(true);
      onNotify('Промпт скопирован — вставьте его в ChatGPT, Claude или Gemini');
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      onNotify('Не удалось скопировать автоматически — выделите текст вручную', true);
    }
  };

  const handleApplyTranslations = async () => {
    if (!parsedPreview?.ok) {
      onNotify(parsedPreview?.error || 'Вставьте корректный JSON от ИИ', true);
      return;
    }
    setApplying(true);
    try {
      const res = await applyAiTranslations(parsedPreview.byLang);
      await reloadTranslations(parsedPreview.byLang);
      await loadAllDicts();
      const langsDone = Object.keys(res.updated || {}).join(', ');
      setAiCodeInput('');
      onNotify(
        `Готово! Записано ${parsedPreview.totalPairs} переводов в lang/ (${langsDone || 'все языки'}) и сразу применено на сайте`
      );
    } catch (err) {
      onNotify(err.message || 'Ошибка сохранения переводов', true);
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="admin__stack">
      {/* Overview of current 6 language files */}
      <section className="admin__panel">
        <div className="admin__panel-head">
          <div>
            <h2 className="admin__panel-title">Автоперевод новых текстов через ИИ</h2>
            <p className="admin__panel-desc">
              Когда вы добавляете новые карточки, проекты или подписи, скопируйте готовый промпт
              ниже → отправьте любому ИИ → вставьте полученный JSON-код в поле внизу. Редактор сам
              обновит все 6 файлов в папке <code>lang/</code>.
            </p>
          </div>
          <span className="admin__count-badge">
            {loadingDicts
              ? 'Проверка…'
              : missingCmsStrings.length > 0
                ? `Не переведено: ${missingCmsStrings.length}`
                : 'Все тексты переведены ✓'}
          </span>
        </div>

        <div className="admin__lang-stats">
          {TARGET_LANG_META.map((item) => {
            const count = Object.keys(dicts[item.code] || {}).length;
            return (
              <div className="admin__lang-stat" key={item.code}>
                <span className="admin__lang-stat-flag" aria-hidden="true">
                  {item.emoji}
                </span>
                <div>
                  <div className="admin__lang-stat-name">{item.name}</div>
                  <div className="admin__lang-stat-meta">
                    <code>lang/{item.code}.json</code> · {count} фраз
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Step 1 + Step 2: Build & Copy AI Prompt */}
      <section className="admin__panel">
        <div className="admin__panel-head">
          <div>
            <h2 className="admin__panel-title">Шаг 1. Скопируйте промпт для ИИ</h2>
            <p className="admin__panel-desc">
              Промпт автоматически собирает ваши тексты и просит ИИ выдать строгий JSON сразу на 6
              языков (🇬🇧 EN, 🇨🇳 ZH, 🇯🇵 JA, 🇵🇹 PT, 🇫🇷 FR, 🇸🇦 AR).
            </p>
          </div>
          <div className="admin__head-right">
            <button
              type="button"
              className={`admin__preset-chip${scope === 'missing' ? ' is-active' : ''}`}
              onClick={() => setScope('missing')}
            >
              Только новые ({missingCmsStrings.length})
            </button>
            <button
              type="button"
              className={`admin__preset-chip${scope === 'all' ? ' is-active' : ''}`}
              onClick={() => setScope('all')}
            >
              Все тексты CMS ({allCmsStrings.length})
            </button>
          </div>
        </div>

        <label className="admin__field">
          <span>Дополнительные фразы для перевода (необязательно — по одной на строку)</span>
          <textarea
            className="admin__textarea admin__textarea--sm"
            rows={3}
            value={extraLines}
            onChange={(e) => setExtraLines(e.target.value)}
            placeholder={'Например:\nНовый бренд одежды\nАйдентика и упаковка – 2026'}
          />
        </label>

        <div className="admin__prompt-box">
          <div className="admin__prompt-bar">
            <span>
              Готовый промпт ({targetStrings.length || 2}{' '}
              {targetStrings.length === 1 ? 'строка' : 'строк'})
            </span>
            <button
              type="button"
              className="v2-pill-btn v2-pill-btn--lime"
              onClick={handleCopyPrompt}
            >
              {copied ? 'Скопировано ✓' : 'Скопировать промпт'}
            </button>
          </div>
          <textarea
            className="admin__textarea admin__textarea--code"
            rows={12}
            readOnly
            value={promptText}
            onFocus={(e) => e.target.select()}
          />
        </div>
      </section>

      {/* Step 3: Paste AI JSON & Auto-Write to lang/*.json */}
      <section className="admin__panel">
        <div className="admin__panel-head">
          <div>
            <h2 className="admin__panel-title">Шаг 2. Вставьте код от ИИ — редактор впишет переводы сам</h2>
            <p className="admin__panel-desc">
              Вставьте весь ответ ИИ (даже если он обёрнут в <code>```json ... ```</code>).
              Редактор проверит структуру, объединит новые фразы с существующими словарями и
              сохранит все 6 файлов <code>lang/*.json</code> прямо в папку сайта.
            </p>
          </div>
        </div>

        <label className="admin__field">
          <span>Код переводов от ИИ (JSON)</span>
          <textarea
            className="admin__textarea admin__textarea--code"
            rows={10}
            value={aiCodeInput}
            onChange={(e) => setAiCodeInput(e.target.value)}
            placeholder={'{\n  "en": { "Новая карточка": "New card" },\n  "zh": { "Новая карточка": "新卡片" },\n  ...\n}'}
          />
        </label>

        {parsedPreview && (
          <div className={`admin__parse-status${parsedPreview.ok ? ' is-ok' : ' is-err'}`}>
            {parsedPreview.ok ? (
              <>
                <strong>✓ Код распознан — всего {parsedPreview.totalPairs} переводов:</strong>{' '}
                {TARGET_LANG_META.map(
                  (m) => `${m.emoji} ${m.code.toUpperCase()}: ${parsedPreview.summary[m.code] || 0}`
                ).join(' · ')}
              </>
            ) : (
              <>⚠ {parsedPreview.error}</>
            )}
          </div>
        )}

        <div className="admin__apply-row">
          <button
            type="button"
            className="v2-pill-btn v2-pill-btn--lime"
            disabled={!parsedPreview?.ok || applying || !canWriteToFolder}
            onClick={handleApplyTranslations}
          >
            {applying ? 'Запись в lang/*.json…' : 'Вписать переводы во все языки сайта'}
          </button>
          {!canWriteToFolder && (
            <span className="admin__apply-hint">
              Сначала подключите папку сайта в баннере сверху или запустите open-settings.command
            </span>
          )}
        </div>
      </section>
    </div>
  );
}

/* ───────── Main Admin Dashboard Shell ───────── */
export function AdminPage() {
  const { resetAll, exportConfig, importConfig, storageMode, saving, saveNow, saveError, isDirty } = useCms();
  const [activeTab, setActiveTab] = useState('home');
  const [toast, setToast] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const importRef = useRef(null);

  // Несохранённые правки: спрашиваем подтверждение при закрытии вкладки.
  useEffect(() => {
    if (!isDirty) return undefined;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
      return '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  const notify = useCallback((text, isError = false) => {
    setToast({ text, isError, ts: Date.now() });
    window.clearTimeout(notify._t);
    notify._t = window.setTimeout(() => setToast(null), 4000);
  }, []);

  const currentTab = TABS.find((t) => t.id === activeTab) || TABS[0];

  const handleExport = () => {
    exportConfig();
    notify('Файл site-data.json скачан');
  };

  const handleImport = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await importConfig(file);
      notify('Конфигурация импортирована и сохранена в папку сайта');
    } catch (err) {
      notify(`Ошибка импорта: ${err.message}`, true);
    } finally {
      e.target.value = '';
    }
  };

  const handleReset = async () => {
    if (!confirmReset) {
      setConfirmReset(true);
      window.setTimeout(() => setConfirmReset(false), 4500);
      return;
    }
    try {
      await resetAll();
      setConfirmReset(false);
      notify('Настройки сброшены к стандартным');
    } catch (err) {
      notify(err.message || 'Ошибка сброса', true);
    }
  };

  return (
    <div className="subpage subpage--admin">
      <button
        type="button"
        className="v2-pill-btn admin__open-page"
        onClick={() => window.open(currentTab.route, '_blank', 'noopener')}
      >
        Открыть «{currentTab.label}» ↗
      </button>
      <div className="content admin">
        <div className="admin__layout">
          {/* Left vertical tab sidebar */}
          <aside className="admin__sidebar" aria-label="Разделы настроек">
            <nav className="admin__tabs" role="tablist" aria-orientation="vertical">
              {TABS.map((tab, idx) => {
                const isActive = tab.id === activeTab;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`admin__tab${isActive ? ' is-active' : ''}`}
                    onClick={() => setActiveTab(tab.id)}
                  >
                    <span className="admin__tab-num">0{idx + 1}</span>
                    <span className="admin__tab-meta">
                      <span className="admin__tab-label">{tab.label}</span>
                      <span className="admin__tab-badge">{tab.badge}</span>
                    </span>
                  </button>
                );
              })}
            </nav>

            <div className="admin__sidebar-tools">
              <div
                className="admin__status admin__status--compact"
                title={
                  saving
                    ? 'Идёт запись в content/site-data.json'
                    : storageMode === 'readonly'
                      ? 'Папка сайта не подключена — правки не сохраняются на диск'
                      : isDirty
                        ? 'Есть несохранённые изменения — нажмите «Сохранить сейчас»'
                        : 'Изменения сохранены в content/site-data.json'
                }
              >
                <span
                  className={`admin__status-dot${storageMode === 'readonly' || saveError || isDirty ? ' is-warn' : ''}`}
                />
                {saveError
                  ? 'Ошибка'
                  : saving
                    ? 'Сохранение…'
                    : storageMode === 'readonly'
                      ? 'Не подключено'
                      : isDirty
                        ? 'Не сохранено'
                        : 'Сохранено'}
                <button
                  type="button"
                  className="admin__save-now"
                  onClick={async () => {
                    try {
                      await saveNow();
                      notify('Сохранено в папку сайта');
                    } catch (err) {
                      notify(err.message || 'Ошибка сохранения', true);
                    }
                  }}
                >
                  Сохранить сейчас
                </button>
              </div>

              <div className="admin__tools-btns">
                <button type="button" className="admin__tool-btn" onClick={handleExport}>
                  Скачать site-data.json
                </button>
                <button
                  type="button"
                  className="admin__tool-btn"
                  onClick={() => importRef.current?.click()}
                >
                  Импорт JSON
                </button>
                <input
                  ref={importRef}
                  type="file"
                  accept="application/json"
                  className="sr-only"
                  onChange={handleImport}
                />
                <button
                  type="button"
                  className={`admin__tool-btn admin__tool-btn--danger${
                    confirmReset ? ' is-confirm' : ''
                  }`}
                  onClick={handleReset}
                >
                  {confirmReset ? 'Точно сбросить всё?' : 'Сбросить по умолчанию'}
                </button>
              </div>
            </div>
          </aside>

          {/* Right main settings workspace */}
          <div className="admin__main" role="tabpanel">
            {activeTab === 'home' && <HomeTab onNotify={notify} />}
            {activeTab === 'design' && <DesignTab onNotify={notify} />}
            {activeTab === 'ar' && <ArTab onNotify={notify} />}
            {activeTab === 'ai' && <AiTab onNotify={notify} />}
            {activeTab === 'translations' && <TranslationsTab onNotify={notify} />}
          </div>
        </div>
      </div>

      {toast && (
        <div
          className={`admin__toast${toast.isError ? ' is-error' : ''}`}
          role="status"
          aria-live="polite"
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
