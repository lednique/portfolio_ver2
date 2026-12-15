import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useCms } from '../data/CmsContext';
import { useGooglePhotosAlbum } from '../hooks/useGooglePhotosAlbum';
import { useI18n } from '../i18n/I18nContext';
import { useStillMode } from '../hooks/useA11y';
import { useRouter } from '../router';
import { DiscussButtons } from '../components/DiscussButtons';
import { ChatIcon, ChatSlashIcon } from '../components/Icons';
import { RequestBuilder } from '../components/RequestBuilder';
import { ArticleModal, KinescopeCover, kinescopeEmbedUrl } from '../components/ArticleModal';
import { LedFaceShopCaseModal } from '../components/LedFaceShopCaseModal';
import LaylaCaseModal from '../components/LaylaCaseModal';
import { EASE_OUT, Reveal } from '../components/Reveal';

const BRANDING_LOTTIE = 'https://3yqg9tnvf7.ucarecd.net/e32a7a48-72ae-49e3-8885-d7ed5b262777/-/inline/yes/';
const BRANDING_STILL = 'https://3yqg9tnvf7.ucarecd.net/d67a2600-b69b-4708-a3ab-b97a9cf0c066/';
const DOTLOTTIE_WASM = './js/dotlottie/dotlottie-player.wasm';

const AI_COPY = [
  [
    { t: 'Создаю AI-фото и видео для брендов и соцсетей. Разрабатываю ' },
    { t: 'AI-моделей', b: true },
    {
      t: ' с нуля – с уникальной внешностью и сторителлингом – и создаю с ними съёмки профессионального уровня с полным',
    },
    { t: ' контролем сцены и образа' },
    { t: '.' },
  ],
  [
    { t: 'Также делаю ' },
    { t: 'товарные фотосессии', b: true },
    {
      t: ': обычное фото продукта превращаю в студийную версию, визуализацию в пространстве и сценариях использования. ',
    },
  ],
  [
    {
      t: 'Работаю как с пакетной обработкой, так и с уникальными художественными работами.',
      b: true,
    },
    {
      t: ' На выходе – цельный визуал, который выглядит статусно, близко к реальности и масштабируемо до портрета потенциального клиента.',
    },
  ],
];

const AR_COPY = [
  [
    { t: 'Уже более 7 лет создаю AR-эффекты для ' },
    { t: 'Snapchat, TikTok и WebAR.', b: true },
    { t: ' А начинал с Instagram.' },
  ],
  [
    { t: 'Я здесь чтобы ' },
    { t: 'собрать игру', b: true },
    { t: ' для роста вовлечения, разработать ' },
    { t: 'Try-On', b: true },
    { t: ' для ваших аксессуаров или косметики, сделать ' },
    { t: 'интерактив для мероприятия', b: true },
    { t: ', ' },
    { t: 'упаковки товара', b: true },
    {
      t: ' или мерча. Веду разработку от креативной идеи до технической реализации под ключ. На выходе цепляющий AR-опыт, который органично вписывается в сторис и Reels и тем самым решает задачу связи бренда с массовым потребителем и генерацией ',
    },
    { t: 'вирусного', b: true },
    { t: ' контента.' },
  ],
  [
    {
      t: 'Попробуйте сами – пачка мармелада слева оживает на любом устройстве с камерой.',
      b: true,
    },
  ],
];

const TOOLS = {
  graphic: [
    { src: 'https://3yqg9tnvf7.ucarecd.net/d9937c4a-807b-4483-930e-49d7614355f5/', alt: 'Photoshop' },
    { src: 'https://3yqg9tnvf7.ucarecd.net/78903556-1135-40f3-ba4d-7b21c13e34ad/', alt: 'Illustrator' },
    { src: 'https://3yqg9tnvf7.ucarecd.net/3c3b91b6-5cc4-4d51-8fb9-bb3172e85b92/', alt: 'Figma' },
    { src: 'https://3yqg9tnvf7.ucarecd.net/32b46eca-2bd7-4e0f-8c70-43b9b0f296bb/', alt: 'Procreate' },
  ],
  video: { src: 'https://3yqg9tnvf7.ucarecd.net/f2b4fe73-4b78-4ece-a83e-24a09fbc7d72/', alt: 'CapCut' },
  ar: [
    { src: 'https://3yqg9tnvf7.ucarecd.net/32e6e075-bd1c-47e6-8953-f9b083dba235/', alt: 'Snapchat' },
    { src: 'https://3yqg9tnvf7.ucarecd.net/02a07b60-af58-4b06-8075-73e1cb0e7d18/', alt: 'TikTok' },
  ],
  three: { src: 'https://3yqg9tnvf7.ucarecd.net/ea318038-6f75-49e5-9169-77fbed40cb97/', alt: 'Blender' },
  neural: [
    { src: 'https://3yqg9tnvf7.ucarecd.net/f6a606d6-7dfb-4d2e-a2ba-de11c2cecd95/', alt: 'ChatGPT' },
    { src: 'https://3yqg9tnvf7.ucarecd.net/9a36db2e-18d6-4016-9875-f8b3ff4bdd01/', alt: 'Midjourney' },
    { src: 'https://3yqg9tnvf7.ucarecd.net/2b5946a8-3a6c-4fb6-bc64-0d5124a158cd/', alt: 'Seedream' },
    { src: 'https://3yqg9tnvf7.ucarecd.net/f1798e40-aa76-43d2-856b-bdea5ca06104/', alt: 'Neural' },
  ],
};

/* ───────── 1. Hero ($8) ───────── */

/* ───────── 2. Today Menu (sS, CMS-driven up to 6 cards + original mobile scroll-expand) ───────── */
const CASE_OPEN_H = 480;
const CASE_SHORT_H = 141;

// Рендер разметки описания «Обо мне»: **жирный**, *курсив*, ~~зачёркнутый~~, __подчёркнутый__
function renderRichText(text) {
  return text.split('\n').map((line, li) => {
    const parts = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*|~~[^~]+~~|__[^_]+__)/g);
    const nodes = parts.map((part, i) => {
      if (/^\*\*.+\*\*$/.test(part)) return <strong key={i}>{part.slice(2, -2)}</strong>;
      if (/^~~.+~~$/.test(part)) return <s key={i}>{part.slice(2, -2)}</s>;
      if (/^__.+__$/.test(part)) return <u key={i}>{part.slice(2, -2)}</u>;
      if (/^\*[^*]+\*$/.test(part)) return <em key={i}>{part.slice(1, -1)}</em>;
      return <React.Fragment key={i}>{part}</React.Fragment>;
    });
    return (
      <React.Fragment key={li}>
        {nodes}
        {li < text.split('\n').length - 1 && <br />}
      </React.Fragment>
    );
  });
}
const CASE_SCROLL_MARGIN = 100;

function TodaySection() {
  const still = useStillMode();
  const { cms, resolveUrl } = useCms();
  const { t } = useI18n();
  const { navigate } = useRouter();
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.innerWidth <= 1000
  );
  const [openIdx, setOpenIdx] = useState(0);
  const [articleCard, setArticleCard] = useState(null);

  // Прямая ссылка #/led-faceshop открывает кейс-попап поверх главной
  // (отдельной страницы у кейса нет).
  useEffect(() => {
    if (window.location.hash === '#/led-faceshop') setLedFsOpen(true);
    if (window.location.hash === '#/layla') setLaylaOpen(true);
  }, []);
  const [ledFsOpen, setLedFsOpen] = useState(false);
  const [laylaOpen, setLaylaOpen] = useState(false);

  const gridRef = useRef(null);
  const cardRefs = useRef([]);
  const lastScrollYRef = useRef(0);
  const scrollDirRef = useRef(1);
  const manualOverrideRef = useRef(false);

  const cards = cms.home.menuCards || [];

  useEffect(() => {
    // matchMedia вместо resize: событие приходит только при фактической смене
    // раскладки, а не на каждый пиксель перетаскивания окна.
    const mq = window.matchMedia('(max-width: 1000px)');
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  // Original mobile scroll-based card expand animation
  useEffect(() => {
    manualOverrideRef.current = false;
    if (!isMobile) {
      setOpenIdx(-1);
      return;
    }

    setOpenIdx(0);
    lastScrollYRef.current = window.scrollY;
    let rafId = 0;

    const evaluate = () => {
      rafId = 0;
      if (manualOverrideRef.current) return;
      const pad = Math.min(CASE_SCROLL_MARGIN, Math.max(0, (window.innerHeight - CASE_OPEN_H) / 2));
      const topBound = pad;
      const bottomBound = window.innerHeight - pad;
      const visibleIndices = [];

      cardRefs.current.forEach((el, idx) => {
        if (!el) return;
        const rectTop = el.getBoundingClientRect().top;
        if (rectTop >= topBound && rectTop <= bottomBound) {
          visibleIndices.push(idx);
        }
      });

      if (!visibleIndices.length) return;
      const nextIdx =
        scrollDirRef.current > 0
          ? visibleIndices[visibleIndices.length - 1]
          : visibleIndices[0];
      setOpenIdx((prev) => (prev === nextIdx ? prev : nextIdx));
    };

    const schedule = () => {
      if (!rafId) rafId = window.requestAnimationFrame(evaluate);
    };

    const onScroll = () => {
      const y = window.scrollY;
      if (y !== lastScrollYRef.current) {
        scrollDirRef.current = y > lastScrollYRef.current ? 1 : -1;
        lastScrollYRef.current = y;
      }
      manualOverrideRef.current = false;
      schedule();
    };

    const onResize = () => {
      manualOverrideRef.current = false;
      schedule();
    };

    evaluate();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);

    const ro =
      typeof ResizeObserver !== 'undefined' && gridRef.current
        ? new ResizeObserver(schedule)
        : null;
    if (gridRef.current && ro) ro.observe(gridRef.current);

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      ro?.disconnect();
      window.cancelAnimationFrame(rafId);
    };
  }, [isMobile, cards.length]);

  const openLink = (href) => {
    if (!href) return;
    if (/^https?:\/\//i.test(href)) {
      window.open(href, '_blank', 'noopener,noreferrer');
      return;
    }
    if (href.startsWith('#/')) {
      navigate(href.slice(1));
    } else if (href.startsWith('/')) {
      navigate(href);
    } else if (href.startsWith('#')) {
      navigate('/', { anchor: href.slice(1) });
    } else {
      navigate(href);
    }
  };

  cardRefs.current.length = cards.length;

  return (
    <section className="section content" id="design">
      <Reveal as="h2" className="section-title" stagger={0.045}>
        {t('сегодня в меню – избранные позиции')}
      </Reveal>
      <Reveal as="p" className="section-lead" delay={0.15} stagger={0.03}>
        {t('Актуальные и показательные проекты, над которыми я работал!')}
        <br />
        {t('Брендинг, дополненная реальность, UI/UX, авторское.')}
      </Reveal>

      <div className="cases__grid" ref={gridRef}>
        {cards.map((card, i) => {
          const isOpen = !isMobile || openIdx === i;
          const isShort = isMobile && !isOpen;
          const imgSrc = resolveUrl(card.image);
          const cardTitle = t(card.title);
          const cardTag = card.tag ? t(card.tag) : '';

          const handleActivate = () => {
            if (isMobile && !isOpen) {
              manualOverrideRef.current = true;
              setOpenIdx(i);
            } else if ((card.title || '').toUpperCase().includes('BKA VERTICAL')) {
              // «БКА Вертикаль» дублирует «Крайнюю работу» (обложка/лого/надпись из панели).
              const lc = cms.design?.latestCase || {};
              const article = (card.article?.blocks?.length ? card.article : null) ||
                (lc.article?.blocks?.length ? lc.article : null) || {
                  blocks: [{ type: 'images', items: [{ id: 'bka-cover', src: lc.cover || card.image || '' }] }],
                };
              setArticleCard({ ...card, href: '', article, title: lc.caption || cardTitle });
            } else if (card.article?.blocks?.length && !(card.href || '').trim()) {
              // У карточки статья вместо ссылки — открываем блочную статью.
              setArticleCard(card);
            } else if ((card.href || '').startsWith('#/layla')) {
              // Кейс Layla открывается всплывающим окном, как резюме.
              setLaylaOpen(true);
            } else if ((card.href || '').startsWith('#/led-faceshop')) {
              // Кейс LED FaceShop открывается всплывающим окном, как резюме.
              setLedFsOpen(true);
            } else {
              openLink(card.href);
            }
          };

          // Обычный article, НЕ Reveal: у [data-reveal] собственный
          // transition (opacity/translate), который перебивал
          // transition: height у .case — из-за этого гармошка меняла высоту
          // мгновенно. Анимация входа осталась внутри карточки
          // (label/tag/title — это Reveal).
          return (
            <article
              key={card.id || card.title}
              ref={(el) => {
                cardRefs.current[i] = el;
              }}
              className={`case${isShort ? ' case--short' : ''}`}
              style={{
                // Высота идёт через переменную и CSS-переход (.case),
                // а не через framer-motion height на каждом скролле.
                '--case-h': isOpen ? `${CASE_OPEN_H}px` : `${CASE_SHORT_H}px`,
              }}
              role={isMobile ? 'button' : 'link'}
              tabIndex={0}
              aria-expanded={isMobile ? isOpen : undefined}
              onClick={handleActivate}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleActivate();
                }
              }}
            >
              {imgSrc &&
                (/kinescope\./i.test(imgSrc) ? (
                  <KinescopeCover src={imgSrc} title={cardTitle} />
                ) : /\.(mp4|webm|mov)(\?|$)/i.test(imgSrc) ? (
                  <video
                    src={imgSrc}
                    autoPlay
                    muted
                    loop
                    playsInline
                    aria-hidden="true"
                  />
                ) : (
                  <img src={imgSrc} alt={cardTitle} loading="lazy" decoding="async" />
                ))}
              <div className="case__label">
                {cardTag && (
                  <Reveal as="p" className="case__tag" stagger={0.025}>
                    {cardTag}
                  </Reveal>
                )}
                <Reveal as="p" className="case__title" stagger={0.025}>
                  {cardTitle}
                </Reveal>
              </div>
            </article>
          );
        })}
      </div>

      <AnimatePresence>
        {articleCard && (
          <ArticleModal card={articleCard} onClose={() => setArticleCard(null)} />
        )}
        {ledFsOpen && <LedFaceShopCaseModal onClose={() => setLedFsOpen(false)} />}
        {laylaOpen && <LaylaCaseModal onClose={() => setLaylaOpen(false)} />}
      </AnimatePresence>
    </section>
  );
}

/* ───────── 3. Statement (oS) ───────── */
function StatementSection() {
  const { t } = useI18n();
  return (
    <section className="section content statement">
      <Reveal as="p" stagger={0.055}>
        {t('моя главная задача — разбор психологии пользователя и создание пути к целям проекта')}
      </Reveal>
    </section>
  );
}

/* ───────── 4. Branding (mS + DotLottie + links to /design) ───────── */
function BrandingLottie({ still }) {
  const { t } = useI18n();
  const hostRef = useRef(null);
  const playerRef = useRef(null);
  const inViewRef = useRef(true);
  const stillRef = useRef(still);

  useEffect(() => {
    stillRef.current = still;
  }, [still]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    // Пока .lottie качается — показываем статичную заглушку (первый кадр).
    host.replaceChildren();
    const stillImg = document.createElement('img');
    stillImg.className = 'branding__lottie-still';
    stillImg.src = BRANDING_STILL;
    stillImg.alt = '';
    stillImg.decoding = 'async';
    host.replaceChildren(stillImg);

    let cancelled = false;
    let io = null;
    let visibilityIo = null;
    // Живут в области видимости эффекта: раньше они объявлялись внутри mount(),
    // а в cleanup попадали ссылки на необъявленные имена — TypeError при любом
    // уходе со страницы (навигация, смена языка), и вместо контента был чёрный экран.
    let scrollTimer = null;
    let syncPlayer = () => {};
    const onScrollPause = () => {
      playerRef.current?.pause();
      if (scrollTimer) window.clearTimeout(scrollTimer);
      scrollTimer = window.setTimeout(() => {
        scrollTimer = null;
        syncPlayer();
      }, 250);
    };

    // The player (≈470 KB gz wasm) + the 1.7 MB .lottie file are fetched only
    // when the branding block is about to enter the viewport.
    const start = async () => {
      const { DotLottie } = await import('@lottiefiles/dotlottie-web');
      if (cancelled) return;
      DotLottie.setWasmUrl(DOTLOTTIE_WASM);
      mount(DotLottie);
    };

    const mount = (DotLottie) => {
      if (cancelled) return;
      const canvas = document.createElement('canvas');
      canvas.className = 'branding__lottie-canvas';
      // Заглушка (первый кадр) остаётся видимой, пока player не отрисует кадр.
      canvas.classList.add('is-loading');
      host.appendChild(canvas);

      const player = new DotLottie({
        canvas,
        src: BRANDING_LOTTIE,
        autoplay: false,
        loop: true,
        layout: { fit: 'contain', align: [0.5, 0.5] },
        renderConfig: { autoResize: false, freezeOnOffscreen: true, devicePixelRatio: 1.5 },
      });
      playerRef.current = player;

      const firstFrame = () => {
        const still = host.querySelector('.branding__lottie-still');
        if (still) still.remove();
        canvas.classList.remove('is-loading');
        canvas.classList.add('is-live');
      };

      const sync = () => {
        if (cancelled) return;
        // ВАЖНО: здесь НЕ убираем заглушку — load/ready значит «файл скачан»,
        // а не «кадр отрисован». Заглушку снимает только событие frame.
        if (stillRef.current || !inViewRef.current) {
          if (stillRef.current) player.setFrame(0);
          player.pause();
        } else {
          player.play();
        }
      };
      syncPlayer = sync;

      // Заглушка уходит только когда player реально отрисовал первый кадр
      // (событие frame), а не когда файл скачан и распарсен.
      player.addEventListener('frame', firstFrame, { once: true });
      player.addEventListener('load', sync);
      player.addEventListener('ready', sync);

      // Во время скролла отдаём кадр карточкам/hero: lottie ждёт, через 250 мс
      // после остановки — доигрывает. FreezeOnOffscreen остаётся как страховка.
      // Обработчик объявлен выше (syncPlayer), чтобы его снял cleanup.
      window.addEventListener('scroll', onScrollPause, { passive: true });

      if ('IntersectionObserver' in window) {
        io = new IntersectionObserver(
          ([entry]) => {
            inViewRef.current = !!entry?.isIntersecting;
            sync();
          },
          { threshold: 0.05 }
        );
        io.observe(host);
      } else {
        sync();
      }
    };

    if ('IntersectionObserver' in window) {
      visibilityIo = new IntersectionObserver(
        ([entry]) => {
          if (!entry?.isIntersecting) return;
          visibilityIo?.disconnect();
          visibilityIo = null;
          start();
        },
        // 150px: тяжёлый fetch+parse lottie не должен попадать в момент,
        // когда выше по странице анимируются карточки «Сегодня в меню».
        { rootMargin: '150px 0px' }
      );
      visibilityIo.observe(host);
    } else {
      start();
    }

    return () => {
      cancelled = true;
      io?.disconnect();
      visibilityIo?.disconnect();
      window.removeEventListener('scroll', onScrollPause);
      if (scrollTimer) window.clearTimeout(scrollTimer);
      playerRef.current?.destroy();
      playerRef.current = null;
      host.replaceChildren();
    };
  }, []);

  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    if (still) {
      player.setFrame(0);
      player.pause();
    } else if (inViewRef.current) {
      player.play();
    }
  }, [still]);

  return (
    <div
      className="branding__lottie"
      ref={hostRef}
      aria-label={t('45-секундная анимация брендинга')}
      role="img"
    />
  );
}

function BrandingSection() {
  const still = useStillMode();
  const { t } = useI18n();

  return (
    <section className="section" id="branding">
      <div className="branding__layout">
        <div className="branding__media">
          <BrandingLottie still={still} />
        </div>
        <div className="branding__head">
          <Reveal as="h2" className="h2" stagger={0.055}>
            {t('Брендинг для бизнес решений')}
          </Reveal>
          <div className="about__copy">
            <Reveal as="p" delay={0.12} stagger={0.028}>
              <strong>{t('Hello! Меня зовут Виктор. Я – мультидисциплинарный дизайнер')}</strong>
              {t(', который собирает айдентику и визуальную систему бренда: ')}
              <strong>{t('фирменный стиль')}</strong>
              {t(', логотипы, ')}
              <strong>{t('оформление соцсетей')}</strong>
              {t(' и мастер-макеты публикаций. Отдельно веду продуктовый ')}
              <strong>{t('дизайн упаковки')}</strong>
              {t(' и отдельно – ')}
              <strong>{t('сайты и лендинги')}</strong>
              {t(
                ', которые презентуют компанию и продукт. Беру на себя как точечные задачи, так и полный визуальный пакет.'
              )}
            </Reveal>
            <Reveal as="p" delay={0.24} stagger={0.028}>
              {t(
                'Вместе с вами мы доведем вашу идею до “твердого тела”, благодаря которому с помощью образов и смыслов начнем новый разговор с вашей аудиторией.'
              )}
            </Reveal>
            <Reveal as="p" delay={0.36} stagger={0.028}>
              {t(
                'Проектирую решения так, чтобы визуальный код был консистентным, идейно содержательным и удобным для развития. На выходе – современная айдентика, которая легко масштабируется под разные носители и говорит с аудиторией одним визуальным языком.'
              )}
            </Reveal>
          </div>
          <DiscussButtons worksPath="/design" />
        </div>
      </div>
    </section>
  );
}

/* ───────── 5. AI-Продакшн (yS + CMS Gallery + Collapse/Show Toggle) ───────── */
const AI_SLIDE_MS = 5000;

function AiRail({ still, step, total }) {
  return (
    <div className="ai__rail" data-still={still ? 'true' : 'false'} aria-hidden="true">
      {Array.from({ length: total }, (_, idx) => (
        <span
          key={idx}
          className={[
            'ai__rail-bar',
            idx < step ? 'ai__rail-bar--done' : '',
            idx === step ? 'ai__rail-bar--active' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          style={idx === step ? { '--ai-fill': '48px' } : undefined}
        />
      ))}
    </div>
  );
}

function AiSection() {
  const still = useStillMode();
  const { cms, resolveUrl } = useCms();
  const { t } = useI18n();
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.innerWidth <= 1000
  );
  const [step, setStep] = useState(0);
  const [panelCollapsed, setPanelCollapsed] = useState(false);

  // Галерея секции может быть из публичного альбома Google Photos.
  const aiAlbum = useGooglePhotosAlbum(cms.home?.aiAlbumUrl || '', { width: 1400 });
  const albumSlides = cms.home?.aiAlbumUrl ? aiAlbum.photos : null;

  // Если выбрана ссылка на альбом, локальные файлы не подставляем: пока альбом
  // не загрузился, карусель просто пустая (скелетон), без старых карточек.
  const slides = cms.home?.aiAlbumUrl
    ? albumSlides || []
    : cms.home.aiGallery?.length
    ? cms.home.aiGallery
    : [
        {
          id: 'fallback-ai',
          src: 'https://3yqg9tnvf7.ucarecd.net/560ace37-03b3-42c6-9eed-82a982e9ad39/',
          alt: 'AI-Продакшн',
        },
      ];
  const total = slides.length;
  const safeStep = total ? step % total : 0;
  const albumLoading = Boolean(cms.home?.aiAlbumUrl) && !total && aiAlbum.status === 'loading';

  useEffect(() => {
    // matchMedia вместо resize: событие приходит только при фактической смене
    // раскладки, а не на каждый пиксель перетаскивания окна.
    const mq = window.matchMedia('(max-width: 1000px)');
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  useEffect(() => {
    if (still || total <= 1) return;
    const timer = window.setTimeout(() => setStep((s) => (s + 1) % total), AI_SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [still, safeStep, total]);

  const move = (delta) => {
    if (total <= 1) return;
    setStep((s) => (s + delta + total) % total);
  };

  const onRailPointerDown = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const isPrev = isMobile
      ? e.clientX - rect.left < rect.width / 2
      : e.clientY - rect.top < rect.height / 2;
    move(isPrev ? -1 : 1);
  };

  const onRailKeyDown = (e) => {
    const prevKey = isMobile ? 'ArrowLeft' : 'ArrowUp';
    const nextKey = isMobile ? 'ArrowRight' : 'ArrowDown';
    if (e.key === prevKey) {
      e.preventDefault();
      move(-1);
    } else if (e.key === nextKey) {
      e.preventDefault();
      move(1);
    }
  };

  const railProps = {
    role: 'slider',
    tabIndex: 0,
    'aria-label': t('Прогресс слайдов AI'),
    'aria-valuemin': 0,
    'aria-valuemax': Math.max(0, total - 1),
    'aria-valuenow': safeStep,
    onPointerDown: onRailPointerDown,
    onKeyDown: onRailKeyDown,
  };

  return (
    <section className="section" id="ai">
      <div className={`feature feature--ai${panelCollapsed ? ' is-collapsed' : ''}`}>
        <div
          className="ai__slides"
          data-still={still ? 'true' : 'false'}
          data-step={safeStep}
          aria-hidden="true"
        >
          {albumLoading && <span className="ai__slide-skeleton" />}
          {slides.map((item, idx) => {
            const src = resolveUrl(item.src);
            const isCurrent = idx === safeStep;
            return (
              <img
                key={item.id || idx}
                className="ai__slide"
                src={src}
                alt={item.alt ? t(item.alt) : ''}
                draggable={false}
                style={{
                  opacity: isCurrent ? 1 : 0,
                  zIndex: isCurrent ? 1 : 0,
                }}
              loading="lazy" decoding="async" />
            );
          })}
        </div>

        <div className="feature__inner">
          <div className="ai__visual">
            {total > 1 && (
              <div className="ai__rail-wrap" {...railProps}>
                <AiRail still={still} step={safeStep} total={total} />
              </div>
            )}
          </div>

          <AnimatePresence initial={false}>
            {!panelCollapsed && (
              <motion.div
                key="ai-panel"
                className="feature__panel"
                initial={still ? false : { opacity: 0, y: 20, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={still ? undefined : { opacity: 0, y: 16, scale: 0.96 }}
                transition={{ duration: still ? 0 : 0.35, ease: EASE_OUT }}
              >
                <div className="feature__panel-top">
                  <Reveal as="h2" className="h2" stagger={0.05}>
                    {t('AI-Продакшн')}
                  </Reveal>
                  <button
                    type="button"
                    className="discuss__button ai__toggle-btn"
                    onClick={() => setPanelCollapsed(true)}
                    aria-expanded="true"
                    aria-label={t('Свернуть описание, чтобы рассмотреть фото')}
                    title={t('Свернуть описание')}
                  >
                    <ChatSlashIcon size={20} />
                  </button>
                </div>

                {AI_COPY.map((para, pIdx) => (
                  <Reveal
                    key={pIdx}
                    as="p"
                    className="ai__paragraph"
                    delay={0.14 + pIdx * 0.1}
                    stagger={0.025}
                  >
                    {para.map((seg, sIdx) =>
                      seg.b ? (
                        <strong key={sIdx}>{t(seg.t)}</strong>
                      ) : (
                        <span key={sIdx}>{t(seg.t)}</span>
                      )
                    )}
                  </Reveal>
                ))}

                <DiscussButtons worksPath="/ai" />
              </motion.div>
            )}
          </AnimatePresence>

          {total > 1 && (
            <div className="ai__rail-wrap ai__rail-wrap--mobile" {...railProps}>
              <AiRail still={still} step={safeStep} total={total} />
            </div>
          )}
        </div>

        <AnimatePresence>
          {panelCollapsed && (
            <motion.button
              key="ai-expand-btn"
              type="button"
              className="discuss__button ai__toggle-btn ai__toggle-btn--floating"
              onClick={() => setPanelCollapsed(false)}
              aria-expanded="false"
              aria-label={t('Показать описание AI-Продакшн')}
              title={t('Показать описание')}
              initial={still ? false : { opacity: 0, scale: 0.9, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={still ? undefined : { opacity: 0, scale: 0.9, y: 8 }}
              transition={{ duration: still ? 0 : 0.25, ease: EASE_OUT }}
            >
              <ChatIcon size={20} />
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}

/* ───────── 6. AR эффекты (xS + BearZero + QR + links to /ar) ───────── */
function ArSection() {
  const still = useStillMode();
  const { t } = useI18n();
  const mediaRef = useRef(null);

  const onPointerMove = (e) => {
    if (still || !mediaRef.current) return;
    const rect = mediaRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    mediaRef.current.style.setProperty('--ar-follow-x', `${(nx * 10).toFixed(2)}px`);
    mediaRef.current.style.setProperty('--ar-follow-y', `${(ny * 8).toFixed(2)}px`);
  };

  const onPointerLeave = () => {
    mediaRef.current?.style.setProperty('--ar-follow-x', '0px');
    mediaRef.current?.style.setProperty('--ar-follow-y', '0px');
  };

  return (
    <section className="section" id="ar">
      <div className="feature">
        <div className="feature__inner">
          <div
            className="ar__media"
            ref={mediaRef}
            onPointerMove={onPointerMove}
            onPointerLeave={onPointerLeave}
          >
            <div className="ar__media-img">
              <div className="ar__media-card">
                <img
                  src="https://3yqg9tnvf7.ucarecd.net/4b453dad-293b-45d7-931e-2b6c0473b68c/"
                  alt={t('AR-эффект BearZero')}
                  loading="lazy"
                />
              </div>
            </div>
            <div className="ar__qr">
              <img
                className="ar__qr-img"
                src="https://3yqg9tnvf7.ucarecd.net/2a39a031-e182-4f32-b14a-d69d4eba42ca/"
                alt={t('QR-код AR-эффекта')}
              loading="lazy" decoding="async" />
              <Reveal as="p" className="ar__qr-copy ar__qr-copy--desktop" stagger={0.03}>
                {t('Отсканируйте')}
                <br />
                {t('QR-код на телефоне')}
                <br />
                <br />
                {t('AR в браузере')}
              </Reveal>
              <Reveal as="p" className="ar__qr-copy ar__qr-copy--mobile" stagger={0.03}>
                {t('откройте эту страницу')}
                <br />
                {t('на компьютере')}
                <br />
                {t('и Отсканируйте')}
                <br />
                {t('QR-код на телефоне')}
              </Reveal>
            </div>
          </div>

          <div className="feature__copy">
            <Reveal as="h2" className="h2" stagger={0.05}>
              {t('AR эффекты')}
            </Reveal>
            {AR_COPY.map((para, pIdx) => (
              <Reveal
                key={pIdx}
                as="p"
                className="ar__paragraph"
                delay={0.18 + pIdx * 0.12}
                stagger={0.028}
              >
                {para.map((seg, sIdx) =>
                  seg.b ? (
                    <strong key={sIdx}>{t(seg.t)}</strong>
                  ) : (
                    <span key={sIdx}>{t(seg.t)}</span>
                  )
                )}
              </Reveal>
            ))}
            <DiscussButtons worksPath="/ar" />
          </div>
        </div>
      </div>
    </section>
  );
}

/* ───────── 7. Обо мне (CS + 12 tools) ───────── */
const SIDE_VARIANTS = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06, delayChildren: 0.08 } },
};
/* Важно: hidden НЕ гасит opacity. Иначе при несработавшем whileInView вся
   левая колонка «Обо мне» (аватар + 12 инструментов) оставалась пустой.
   Анимация держится на сдвиге — видимый контент с мягким появлением. */
const ITEM_VARIANTS = {
  hidden: { y: -14, opacity: 1 },
  show: { y: 0, opacity: 1, transition: { duration: 0.55, ease: EASE_OUT } },
};
const ROW_VARIANTS = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05 } },
};

function ToolRow({ items }) {
  return (
    <motion.div className="tools__row" variants={ROW_VARIANTS}>
      {items.map((tool) => {
        // Классы спец-иконок определяем по alt: CDN-ссылки не содержат имён файлов.
        const extra = tool.alt === 'Photoshop' || tool.src.includes('dbbfc')
          ? ' tool--ps'
          : tool.alt === 'Figma' || tool.src.includes('5bcd8')
            ? ' tool--figma'
            : '';
        return (
          <motion.div className={`tool${extra}`} variants={ITEM_VARIANTS} tabIndex={0} key={tool.src}>
            <span className="tool__media">
              <img src={tool.src} alt={tool.alt} loading="lazy" />
            </span>
            <span className="tool__tip" role="tooltip">
              {tool.alt}
            </span>
          </motion.div>
        );
      })}
    </motion.div>
  );
}

export function AboutSection() {
  const still = useStillMode();
  const { t } = useI18n();
  const { cms } = useCms();
  const aboutRich = cms.home.aboutRich || '';

  return (
    <section className="section content" id="about">
      <div className="about">
        <div className="about__copy">
          <Reveal as="h2" className="h2" stagger={0.05}>
            {t('обо мне')}
          </Reveal>
          {aboutRich ? (
            <Reveal as="p" delay={0.12} stagger={0.02}>
              {renderRichText(aboutRich)}
            </Reveal>
          ) : (
            <>
          <Reveal as="p" delay={0.12} stagger={0.022}>
            <strong>{t('Мультидиcциплинарный дизайнер с практичным мышлением.')}</strong>
            {t(
              ' За плечами художественная школа + высшее по художественной и промышленной технологии обработки материалов – создаю дизайн, который не просто красив, а технически грамотен и работает на результат.'
            )}
          </Reveal>
          <Reveal as="p" delay={0.24} stagger={0.045}>
            <strong>{t('Что делаю:')}</strong>
          </Reveal>
          <Reveal as="p" delay={0.36} stagger={0.022}>
            {t('– Визуальное оформление – карточки, баннеры, обложки, контент')}
            <br />
            {t('– Полиграфия и айдентика – от визиток до упаковки, с учётом допечатной подготовки')}
            <br />
            {t('– Инфографика для маркетплейсов, соцсетей и презентаций')}
            <br />
            {t('– Графический дизайн любой сложности – графические редакторы на продвинутом уровне')}
            <br />
            {t('– 3D-визуализация в Blender и AR-проекты – когда задаче нужен объём и интерактив')}
          </Reveal>
          <Reveal as="p" delay={0.48} stagger={0.045}>
            <strong>{t('Почему я:')}</strong>
          </Reveal>
          <Reveal as="p" delay={0.6} stagger={0.022}>
            {t('– Понимаю, как дизайн будет жить в реальности → минимум правок')}
            <br />
            {t('– Внедряю нейросети → быстрее и дешевле для вас')}
            <br />
            {t('– Я закрываю задачи, на которые обычно нужно несколько специалистов')}
            <br />
            {t('– Не пропадаю, слышу задачу, довожу до конца')}
          </Reveal>
          <Reveal as="p" delay={0.72} stagger={0.03}>
            <strong>
              {t('Напишите – обсудим, что нужно сделать, и подберу лучшее решение')}
            </strong>
          </Reveal>
            </>
          )}
        </div>
        {/* Раньше здесь стояли data-reveal + whileInView: контейнер гасил всю
            колонку (аватар + инструменты) до срабатывания наблюдателя, и при
            любом сбое левый блок оставался пустым. Теперь видимость колонки
            не зависит от анимации — дети проявляются сами. */}
        <motion.aside
          className="about__side"
          variants={SIDE_VARIANTS}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: '-60px' }}
        >
          <motion.div className="about__person" variants={ITEM_VARIANTS}>
            <motion.div className="about__avatar" variants={ITEM_VARIANTS}>
              <img src="https://3yqg9tnvf7.ucarecd.net/2ee432ec-4a51-4c12-85a8-ab6d5db9b34d/" alt={t('Виктор Власов')} loading="lazy" />
            </motion.div>
            <motion.div className="about__name" variants={ROW_VARIANTS}>
              <Reveal as="strong" stagger={0.06}>
                <span>{t('Виктор')}</span>
                <span>{t('Власов')}</span>
              </Reveal>
              <Reveal as="span" className="about__age" stagger={0.06}>
                {t('26 лет')}
              </Reveal>
            </motion.div>
          </motion.div>

          <motion.div variants={ITEM_VARIANTS}>
            <Reveal as="h3" className="about__tools-title" stagger={0.05}>
              {t('инструментарий')}
            </Reveal>
          </motion.div>

          <motion.div className="tools" variants={ROW_VARIANTS}>
            <motion.div className="tools__group" variants={ROW_VARIANTS}>
              <ToolRow items={TOOLS.graphic} />
              <motion.div variants={ITEM_VARIANTS}>
                <Reveal as="p" className="tools__caption" stagger={0.06}>
                  {t('Графика')}
                </Reveal>
              </motion.div>
            </motion.div>

            <motion.div className="tools__group tools__group--split" variants={ROW_VARIANTS}>
              <motion.div className="tools__sub tools__sub--video" variants={ROW_VARIANTS}>
                <ToolRow items={[TOOLS.video]} />
                <motion.div variants={ITEM_VARIANTS}>
                  <Reveal as="p" className="tools__caption" stagger={0.06}>
                    {t('Видео')}
                  </Reveal>
                </motion.div>
              </motion.div>

              <motion.div className="tools__sub tools__sub--ar" variants={ROW_VARIANTS}>
                <ToolRow items={TOOLS.ar} />
                <motion.div variants={ITEM_VARIANTS}>
                  <Reveal as="p" className="tools__caption" stagger={0.06}>
                    {t('AR эффекты')}
                  </Reveal>
                </motion.div>
              </motion.div>

              <motion.div className="tools__sub" variants={ROW_VARIANTS}>
                <ToolRow items={[TOOLS.three]} />
                <motion.div variants={ITEM_VARIANTS}>
                  <Reveal as="p" className="tools__caption" stagger={0.06}>
                    3D
                  </Reveal>
                </motion.div>
              </motion.div>
            </motion.div>

            <motion.div className="tools__group" variants={ROW_VARIANTS}>
              <ToolRow items={TOOLS.neural} />
              <motion.div variants={ITEM_VARIANTS}>
                <Reveal as="p" className="tools__caption" stagger={0.06}>
                  {t('Нейросети')}
                </Reveal>
              </motion.div>
            </motion.div>
          </motion.div>
        </motion.aside>

      </div>
    </section>
  );
}

export function HomeBelowFold() {
  return (
    <div className="after-hero">
      <TodaySection />
      <StatementSection />
      <BrandingSection />
      <AiSection />
      <ArSection />
      <AboutSection />
      <RequestBuilder defaultTopic="Графика" />
    </div>
  );
}

export default HomeBelowFold;
