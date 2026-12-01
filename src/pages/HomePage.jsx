import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useI18n } from '../i18n/I18nContext';
import { useStillMode } from '../hooks/useA11y';
import { EASE_OUT } from '../components/Reveal';

const LETS_COOK_DESKTOP = './assets/figma/_dc/lets_cook/lets-cook-figma.svg';
const LETS_COOK_MOBILE = './assets/figma/_dc/lets_cook/lets-cook-figma-spaced.svg';
const STICKERS_PHOTO = './assets/figma/_dc/stickers_full/profile_pic_made_with_love_trim.png';

function ShaderCanvas() {
  const canvasRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    let id = 0;

    const boot = () => {
      if (cancelled || !canvasRef.current) return;
      // Шейдер — независимый скрипт: если он упадёт (WebGL, ошибка в нём),
      // hero должен остаться с обычным фоном-картинкой, а не уронить всю
      // страницу через ErrorBoundary React.
      try {
        window.__bootLedniqueShader?.(canvasRef.current);
      } catch (error) {
        console.warn('[lednique] shader disabled:', error);
      }
    };

    if (window.__bootLedniqueShader) {
      boot();
    } else {
      // shader.js подключён с defer: ждём его появления, а не 60 мс-поллингом.
      const onReady = () => boot();
      window.addEventListener('lednique:shader-ready', onReady, { once: true });
      id = window.setTimeout(boot, 1200);
      return () => {
        cancelled = true;
        window.removeEventListener('lednique:shader-ready', onReady);
        window.clearTimeout(id);
        // Останавливаем RAF/наблюдатели шейдера: иначе они жили до перезагрузки.
        canvasRef.current?.dispatchEvent(new Event('lednique:teardown'));
      };
    }

    return () => {
      cancelled = true;
      canvasRef.current?.dispatchEvent(new Event('lednique:teardown'));
    };
  }, []);

  return (
    <canvas
      id="gl"
      ref={canvasRef}
      className="hero__shader"
      data-shader-ready="1"
      aria-hidden="true"
    />
  );
}

function HeroSection() {
  const still = useStillMode();
  const { t } = useI18n();
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 1000px)').matches
  );
  const [scrolledPast, setScrolledPast] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1000px)');
    const onChange = () => {
      setIsMobile(mq.matches);
      setScrolledPast(mq.matches && window.scrollY > 80);
    };
    onChange();
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    if (still || !isMobile || scrolledPast) return;
    // Слушатель снимается сразу после срабатывания (once): дальше он не нужен,
    // а раньше продолжал дёргать state при каждом скролле всей страницы.
    const onScroll = () => {
      if (window.scrollY > 80) setScrolledPast(true);
    };
    window.addEventListener('scroll', onScroll, { passive: true, once: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [still, isMobile, scrolledPast]);

  return (
    <section className="hero canvas" aria-label={t('LEDNIQUE — главная')} id="top">
      <div className="hero__bg" aria-hidden="true">
        <img
          className="hero__bg-fallback"
          src="./assets/figma/_dc/hero/6b2c4945dd833d20a742b69906ddc84fe182b8cb.webp"
          alt=""
          width={1024}
          height={884}
          fetchPriority="high"
          decoding="async"
        />
        {!still && <ShaderCanvas />}
      </div>

      <div className="badge-design">
        <img className="badge__mark" src="./assets/figma/b4030.svg" alt="Design küchen" />
        <span className="badge-since">since 2014</span>
      </div>

      <div className="hero__content">
        <div className="hero__title">
          <div className="hero__title-inner">
            <div className="hero__title-plate">
              <h1 className="hero__h1">
                <picture className="hero__title-picture">
                  <source media="(max-width: 1000px)" srcSet={LETS_COOK_MOBILE} />
                  <img
                    className="hero__title-art"
                    src={LETS_COOK_DESKTOP}
                    alt="Let’s Cook!"
                    fetchPriority="high"
                  />
                </picture>
              </h1>
            </div>
          </div>
        </div>

        <div className="hero__info">
          <h2 className="hero__name">
            @lednique
            <span className="hero__name-suffix"> / viktor</span>
          </h2>
          <p className="role">
            graphic designer / AI
            <br />/ e-commerce / AR
          </p>
          <p className="meta">
            GMT +3
            <br />
            {t('/ удаленная работа / релокация')}
            <br />
            {t('/ гибрид ижевск')}
          </p>
        </div>

        <motion.div
          className="hero__photo"
          initial={still || !isMobile ? false : { opacity: 0, y: 24 }}
          animate={still || !isMobile || scrolledPast ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }}
          transition={{ duration: still ? 0 : 0.65, ease: EASE_OUT }}
        >
          <picture>
            <img
              className="hero__stickers"
              src={STICKERS_PHOTO}
              alt="Виктор Власов — Made with Love & Taste by Conceptional Chef"
              width={904}
              height={932}
              fetchPriority="high"
              decoding="async"
            />
          </picture>
        </motion.div>
      </div>
    </section>
  );
}

// Everything below the hero ships in its own chunk, requested once the first
// screen is ready — the landing page does not pay for it up front.
const HomeBelowFold = React.lazy(() => import('./HomeBelowFold'));

function BelowFoldFallback() {
  // Reserve the height of the lazy block so the scrollbar does not jump while
  // the chunk downloads.
  return <div className="after-hero after-hero--pending" aria-hidden="true" />;
}

let belowFoldRequested = false;
function requestBelowFold() {
  if (belowFoldRequested) return;
  belowFoldRequested = true;
  import('./HomeBelowFold');
}

export function HomePage() {
  useEffect(() => {
    // Warm the chunk right after the hero is on screen, and again on the first
    // scroll in case the visitor starts moving before that.
    let cancelled = false;
    const idle =
      typeof requestIdleCallback === 'function'
        ? requestIdleCallback(() => {
            if (!cancelled) requestBelowFold();
          }, { timeout: 1800 })
        : setTimeout(() => {
            if (!cancelled) requestBelowFold();
          }, 900);

    const onScroll = () => requestBelowFold();
    window.addEventListener('scroll', onScroll, { passive: true, once: true });

    return () => {
      cancelled = true;
      if (typeof cancelIdleCallback === 'function' && typeof idle === 'number') {
        cancelIdleCallback(idle);
      } else {
        clearTimeout(idle);
      }
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  return (
    <>
      <HeroSection />
      <React.Suspense fallback={<BelowFoldFallback />}>
        <HomeBelowFold />
      </React.Suspense>
    </>
  );
}
