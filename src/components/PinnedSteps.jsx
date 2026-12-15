import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useI18n } from '../i18n/I18nContext';
import { useStillMode } from '../hooks/useA11y';
import { EASE_OUT, Reveal } from './Reveal';

export function PinnedSteps({ title, subtitle, steps = [], onImageClick }) {
  const still = useStillMode();
  const { t } = useI18n();
  const [active, setActive] = useState(0);
  const stepRefs = useRef([]);
  const listRef = useRef(null);
  const stageImgRef = useRef(null);

  // Картинка справа — ровно высоты колонки шагов слева (без выпирания блока).
  // Синхронизируется в момент монтирования картинки (сцена пересоздаётся
  // при смене шага) и при изменении размеров списка.
  const syncStageImg = (img) => {
    const list = listRef.current;
    if (!list || !img) return;
    if (window.innerWidth <= 900) {
      img.style.height = '';
      return;
    }
    img.style.height = `${Math.round(list.getBoundingClientRect().height)}px`;
  };

  useEffect(() => {
    const sync = () => syncStageImg(stageImgRef.current);
    sync();
    window.addEventListener('resize', sync);
    const ro = new ResizeObserver(sync);
    if (listRef.current) ro.observe(listRef.current);
    return () => {
      window.removeEventListener('resize', sync);
      ro.disconnect();
    };
  }, [steps.length]);

  // Sync active step with scroll position on desktop.
  // Один rAF-троттлинг на скролл: раньше getBoundingClientRect для всех шагов
  // вызывался прямо в обработчике скролла — это читало layout на каждом событии.
  useEffect(() => {
    let rafId = 0;

    const measure = () => {
      rafId = 0;
      if (window.innerWidth <= 900) return;
      const mid = window.innerHeight * 0.45;
      let best = 0;
      let bestDist = Infinity;
      stepRefs.current.forEach((el, i) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        const center = r.top + r.height / 2;
        const d = Math.abs(center - mid);
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      });
      setActive((prev) => (prev === best ? prev : best));
    };

    const update = () => {
      if (!rafId) rafId = window.requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [steps.length]);

  const current = steps[active] || steps[0];

  return (
    <section className="sub-section content v2-pinned">
      <div className="sub-section__head">
        <Reveal as="h2" className="sub-heading">
          {t(title)}
        </Reveal>
        {subtitle && (
          <Reveal as="p" className="sub-lead" delay={0.08}>
            {t(subtitle)}
          </Reveal>
        )}
      </div>

      <div className="v2-pinned__grid">
        <div className="v2-pinned__list" ref={listRef}>
          {steps.map((step, i) => {
            const isActive = i === active;
            const stTitle = t(step.title);
            const stText = t(step.text);
            return (
              <div
                key={step.number || i}
                ref={(el) => {
                  stepRefs.current[i] = el;
                }}
                className={`v2-pinned__step${isActive ? ' is-active' : ''}`}
                onClick={() => setActive(i)}
                onMouseEnter={() => setActive(i)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActive(i);
                  }
                }}
              >
                <div className="v2-pinned__step-head">
                  <span className="v2-pinned__num">{step.number}</span>
                  <h3 className="v2-pinned__title">{stTitle}</h3>
                </div>
                <p className="v2-pinned__text">{stText}</p>

                {/* Mobile inline preview */}
                <div className="v2-pinned__mobile-img">
                  <img
                    src={step.img}
                    alt={stTitle}
                    loading="lazy"
                    onClick={(e) => {
                      e.stopPropagation();
                      onImageClick?.({ src: step.img, alt: stTitle, caption: stTitle });
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="v2-pinned__stage-col">
          <div className="v2-pinned__stage">
            <AnimatePresence mode="wait">
              {current && (
                <motion.button
                  key={current.img}
                  type="button"
                  className="v2-pinned__photo-btn"
                  initial={still ? false : { opacity: 0, scale: 1.03 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={still ? undefined : { opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.35, ease: EASE_OUT }}
                  onClick={() =>
                    onImageClick?.({
                      src: current.img,
                      alt: t(current.title),
                      caption: `${current.number} — ${t(current.title)}`,
                    })
                  }
                  aria-label={`${t('Открыть')}: ${t(current.title)}`}
                >
                  <img
                    ref={(el) => {
                      stageImgRef.current = el;
                      syncStageImg(el);
                    }}
                    src={current.img}
                    alt={t(current.title)}
                    loading="lazy"
                    decoding="async"
                  />
                  <span className="v2-pinned__stage-badge">
                    {current.number} · {t(current.title)}
                  </span>
                </motion.button>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
