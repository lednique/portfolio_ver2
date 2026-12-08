import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useCms } from '../data/CmsContext';
import { useI18n } from '../i18n/I18nContext';
import { useGooglePhotosAlbum } from '../hooks/useGooglePhotosAlbum';
import { FlowCarousel } from './FlowCarousel';
import { CloseIcon } from './Icons';
import { EASE_OUT } from './Reveal';

/* ────────────────────────────────────────────────────────────────────────────
   Статья «Сегодня в меню»: блочный контент карточки без внешней ссылки.
   Открывается поверх сайта (десктоп, как резюме) или на весь экран (мобайл).

   Блоки (card.article.blocks):
     text    — { text }                 rich-текст: **жирный**, *курсив*,
                                        ~~зачёркнутый~~, __подчёркнутый__,
                                        [текст](https://ссылка)
     images  — { items:[{src,alt}] }    изображения на всю ширину, высота ≤ 600px
     gallery — { albumUrl, items, title, description }  карусель (как на сайте,
                                        в т.ч. альбом Google Photos)
     embed   — { html }                 HTML-вставка
     video   — { url }                  видео по ссылке (Kinescope)
     buttons — { items:[{label,url,style,color,icon}] } кнопки-ссылки
   ───────────────────────────────────────────────────────────────────────── */

export const ARTICLE_BLOCK_TYPES = ['text', 'images', 'gallery', 'embed', 'video', 'buttons'];

export const ARTICLE_BLOCK_LABELS = {
  text: 'Текст',
  images: 'Изображения',
  gallery: 'Карусель изображений',
  embed: 'Вставка (embed)',
  video: 'Видео (Kinescope)',
  buttons: 'Кнопки-ссылки',
};

const SVG_ALLOWED_TAGS = new Set([
  'svg', 'g', 'path', 'circle', 'rect', 'polygon', 'polyline', 'line',
  'ellipse', 'defs', 'use', 'title', 'symbol',
]);

/** Минимальная санитизация SVG-иконки: оставляем только svg-графику. */
function sanitizeIconSvg(raw) {
  const text = String(raw || '').trim();
  if (!text) return '';
  let doc;
  try {
    doc = new DOMParser().parseFromString(text, 'image/svg+xml');
  } catch {
    return '';
  }
  const svg = doc.documentElement;
  if (!svg || svg.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) return '';
  const walk = (node) => {
    for (const child of Array.from(node.children)) {
      if (!SVG_ALLOWED_TAGS.has(child.nodeName.toLowerCase())) {
        child.remove();
      } else {
        walk(child);
      }
    }
    for (const attr of Array.from(node.attributes || [])) {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on') || name === 'href' || name === 'xlink:href' || name.startsWith('javascript')) {
        node.removeAttribute(attr.name);
      }
    }
  };
  walk(svg);
  if (!svg.getAttribute('fill')) svg.setAttribute('fill', 'currentColor');
  svg.setAttribute('aria-hidden', 'true');
  return svg.outerHTML;
}

/** Цвет текста под фон кнопки: тёмный фон → белый текст, светлый → чёрный. */
function contrastInk(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!m) return '#0a0a0a';
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum < 128 ? '#ffffff' : '#0a0a0a';
}

/** Ссылка Kinescope → embed-URL. Принимаем страницу, embed и «голый» id. */
export function kinescopeEmbedUrl(raw) {
  const url = String(raw || '').trim();
  if (!url) return '';
  const m = /kinescope\.[a-z.]+\/(?:embed\/)?(?:v\/)?([A-Za-z0-9_-]{6,})/.exec(url);
  return m ? `https://kinescope.io/embed/${m[1]}` : url;
}

/**
 * Kinescope как фоновая обложка: iframe НЕ выгружается при уходе из вьюпорта —
 * по IntersectionObserver шлём плееру play/pause. Так кадр остаётся на месте
 * и не мигает белым при обратном скролле.
 */
export function KinescopeCover({ src, title, className }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        const visible = Boolean(entries[0]?.isIntersecting);
        const win = el.contentWindow;
        if (!win) return;
        const method = visible ? 'play' : 'pause';
        try {
          // Kinescope принимает и JSON-строку, и объект — шлём оба варианта.
          win.postMessage(JSON.stringify({ method, value: '' }), '*');
          win.postMessage({ method }, '*');
        } catch {
          /* cross-origin молча */
        }
      },
      { threshold: 0 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <iframe
      ref={ref}
      className={className}
      src={`${kinescopeEmbedUrl(src)}?background=1&autoplay=1&muted=1&loop=1&controls=0&playsinline=1&preload=auto`}
      title={title}
      allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
      allowFullScreen
      tabIndex={-1}
    />
  );
}

/** Rich-текст блока «Текст»: маркеры + [текст](url). Пустая строка → <br />. */
function renderArticleRich(text) {
  const lines = String(text || '').split('\n');
  return lines.map((line, li) => {
    const parts = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*|~~[^~]+~~|__[^_]+__|\[[^\]]+\]\([^)]+\))/g);
    const nodes = parts.map((part, i) => {
      let m;
      if (/^\*\*.+\*\*$/.test(part)) return <strong key={i}>{part.slice(2, -2)}</strong>;
      if (/^~~.+~~$/.test(part)) return <s key={i}>{part.slice(2, -2)}</s>;
      if (/^__.+__$/.test(part)) return <u key={i}>{part.slice(2, -2)}</u>;
      if (/^\*[^*]+\*$/.test(part)) return <em key={i}>{part.slice(1, -1)}</em>;
      if ((m = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part))) {
        return (
          <a key={i} className="article-block__link" href={m[2]} target="_blank" rel="noreferrer">
            {m[1]}
          </a>
        );
      }
      return <React.Fragment key={i}>{part}</React.Fragment>;
    });
    return (
      <React.Fragment key={li}>
        {nodes}
        {li < lines.length - 1 && <br />}
      </React.Fragment>
    );
  });
}

function ButtonsBlock({ block }) {
  const { t } = useI18n();
  const items = (block.items || []).filter((b) => b && (b.label || b.url));
  if (!items.length) return null;
  return (
    <div className="article-block__buttons">
      {items.map((btn) => {
        const custom = String(btn.color || '').trim();
        const style = btn.style === 'grey' ? 'grey' : 'lime';
        const iconSvg = sanitizeIconSvg(btn.icon);
        return (
          <a
            key={btn.id || btn.url || btn.label}
            className={`article-btn article-btn--${style}`}
            href={btn.url || '#'}
            target="_blank"
            rel="noreferrer"
            style={custom ? { background: custom, color: contrastInk(custom) } : undefined}
          >
            {iconSvg && (
              <span
                className="article-btn__icon"
                dangerouslySetInnerHTML={{ __html: iconSvg }}
              />
            )}
            <span>{t(btn.label)}</span>
          </a>
        );
      })}
    </div>
  );
}

function GalleryBlock({ block, errorHint }) {
  const { cms } = useCms();
  const album = useGooglePhotosAlbum(block.albumUrl || '', { width: 1600 });
  const items = block.albumUrl ? album.photos : (block.items || []).map((it) => ({ ...it, src: it.src }));
  if (!block.albumUrl && !items.length) return null;
  const { t } = useI18n();
  return (
    <div className="article-block__gallery">
      {block.title ? <h3 className="article-block__subtitle">{t(block.title)}</h3> : null}
      {block.description ? <p className="article-block__sublead">{t(block.description)}</p> : null}
      <FlowCarousel
        items={items}
        variant="card"
        ariaLabel={block.title || 'Галерея'}
        loading={Boolean(block.albumUrl) && album.status === 'loading'}
        failed={Boolean(block.albumUrl) && album.status === 'error'}
        errorHint={errorHint || cms.albumErrorHint || ''}
      />
    </div>
  );
}

function ArticleBlock({ block, errorHint }) {
  const { resolveUrl } = useCms();
  const { t } = useI18n();
  switch (block.type) {
    case 'text':
      return block.text ? (
        <div className="article-block__text">{renderArticleRich(t(block.text))}</div>
      ) : null;
    case 'images': {
      const items = (block.items || []).filter((it) => it && it.src);
      if (!items.length) return null;
      return (
        <div className="article-block__images">
          {items.map((it, i) => (
            <figure key={it.id || i} className="article-block__figure">
              <img src={resolveUrl(it.src)} alt={it.alt || ''} loading="lazy" />
              {it.alt ? <figcaption>{t(it.alt)}</figcaption> : null}
            </figure>
          ))}
        </div>
      );
    }
    case 'gallery':
      return <GalleryBlock block={block} errorHint={errorHint} />;
    case 'embed':
      return block.html ? (
        <div className="article-block__embed" dangerouslySetInnerHTML={{ __html: block.html }} />
      ) : null;
    case 'video': {
      const src = kinescopeEmbedUrl(block.url);
      return src ? (
        <div className="article-block__video">
          <iframe
            src={src}
            allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
            allowFullScreen
            frameBorder="0"
            title="Видео"
          />
        </div>
      ) : null;
    }
    case 'buttons':
      return <ButtonsBlock block={block} />;
    default:
      return null;
  }
}

export function ArticleModal({ card, onClose, errorHint }) {
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 1000px)').matches
  );
  const { t } = useI18n();

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1000px)');
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  const blocks = card?.article?.blocks || [];
  const title = t(card?.title || '');

  return (
    <motion.div
      className={`article-modal__backdrop${isMobile ? ' article-modal__backdrop--mobile' : ''}`}
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      initial={false}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22, ease: EASE_OUT }}
    >
      <motion.div
        className="article-modal__panel"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 24 }}
        transition={{ duration: 0.3, ease: EASE_OUT }}
      >
        <button type="button" className="article-modal__close" onClick={onClose} aria-label="Закрыть">
          <CloseIcon />
        </button>
        <div className="article-modal__scroll">
          <article className="article-modal__article">
            <header className="article-modal__head">
              {card?.tag ? <span className="article-modal__tag">{t(card.tag)}</span> : null}
              <h2 className="article-modal__title">{title}</h2>
            </header>
            {blocks.map((block) => (
              <ArticleBlock key={block.id} block={block} errorHint={errorHint} />
            ))}
          </article>
        </div>
      </motion.div>
    </motion.div>
  );
}

/** Строки статей для ИИ-перевода: точные исходные тексты (без нормализации). */
export function collectArticleStrings(cms, add) {
  for (const c of cms.home?.menuCards || []) {
    for (const b of c.article?.blocks || []) {
      if (b.type === 'text' && b.text) add(b.text.trim());
      if (b.type === 'buttons') {
        for (const btn of b.items || []) add(String(btn.label || '').trim());
      }
      if (b.type === 'images') {
        for (const it of b.items || []) add(String(it.alt || '').trim());
      }
      if (b.type === 'gallery') {
        add(String(b.title || '').trim());
        add(String(b.description || '').trim());
      }
    }
  }
}
