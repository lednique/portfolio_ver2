import React, { useEffect, useRef, useState } from 'react';
import { LFS_ASSETS, LFS_BG, LFS_CHARS, LFS_STATES } from '../data/ledFaceshopAssets';
// Кривые логотипов: чистые фигма-SVG (белый plus-lighter + градиент overlay,
// тени в фильтре; красный служебный слой и запечённый блюр вычищены)
import dazeCurves from '../../assets/uploads/led-faceshop/logos/svg/daze.svg?raw';
import augustCurves from '../../assets/uploads/led-faceshop/logos/svg/august.svg?raw';
import skadaCurves from '../../assets/uploads/led-faceshop/logos/svg/skada.svg?raw';
import peoCurves from '../../assets/uploads/led-faceshop/logos/svg/peo.svg?raw';
import luizaCurves from '../../assets/uploads/led-faceshop/logos/svg/luiza.svg?raw';

const CURVES = { daze: dazeCurves, august: augustCurves, skada: skadaCurves, peo: peoCurves, luiza: luizaCurves };

/** Мобильный режим галереи (≤1000px): компактное «облако» логотипов. */
function useIsMobileGallery() {
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 1000px)').matches
  );
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1000px)');
    const onChange = (e) => setIsMobile(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return isMobile;
}

/**
 * LED FaceShop — интерактивная галерея кейса.
 *
 * Канва 1400×800 (как в макете): окно показывает первые 1400px, трек шире —
 * прокручивается ТОЛЬКО пользователем (drag / колесо / свайп), автоскролла нет.
 * Клик по логотипу персонажа снизу переключает состояние: логотип увеличивается
 * (активный вариант из макета), кадры сменяются с фейдом и выездом снизу вверх,
 * аватар в правом верхнем углу меняется. Высота 800px на десктопе и мобилке.
 */
export function LedFaceShopGallery() {
  const [active, setActive] = useState(0);
  const [phase, setPhase] = useState('in'); // 'out' -> 'in' для анимации смены
  const pendingRef = useRef(null);
  const scrollRef = useRef(null);
  const elRef = useRef(null);
  const dragRef = useRef({ down: false, startX: 0, startScroll: 0, moved: false });
  const isMobile = useIsMobileGallery();
  // Мобильный масштаб контента канвы: 800 → 600 по высоте, ничего не обрезается.
  const S = isMobile ? 0.75 : 1;

  const state = LFS_STATES[active];

  const switchTo = (idx) => {
    if (idx === active || pendingRef.current) return;
    pendingRef.current = idx;
    setPhase('out');
    window.setTimeout(() => {
      setActive(pendingRef.current);
      // Лента нового персонажа начинается с нулевого положения —
      // кадры появляются с домино-анимацией (фейд + слайд снизу).
      if (scrollRef.current) scrollRef.current.scrollLeft = 0;
      setPhase('in');
      pendingRef.current = null;
    }, 260);
  };

  // Drag-to-scroll мышью (на тач-устройствах работает нативный overflow).
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return undefined;
    const onDown = (e) => {
      if (e.pointerType !== 'mouse') return;
      dragRef.current = { down: true, startX: e.clientX, startScroll: el.scrollLeft, moved: false };
      el.classList.add('is-dragging');
    };
    const onMove = (e) => {
      if (!dragRef.current.down) return;
      const dx = e.clientX - dragRef.current.startX;
      if (Math.abs(dx) > 4) dragRef.current.moved = true;
      el.scrollLeft = dragRef.current.startScroll - dx;
    };
    const onUp = () => {
      dragRef.current.down = false;
      el.classList.remove('is-dragging');
    };
    el.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp);
    return () => {
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  // Лента прокручивается только пользователем: drag мышью, свайп, горизонтальное
  // колесо/тачпад — нативный overflow-x. Вертикальное колесо НЕ перехватываем.

  const activeChar = LFS_CHARS[active];

  return (
    <div className="lfs-gallery" role="region" aria-label="LED FaceShop gallery" ref={elRef}>
      <div
        className={`lfs-gallery__viewport${phase === 'out' ? ' is-switching' : ''}`}
        ref={scrollRef}
      >
        <div
          className="lfs-gallery__canvas"
          style={{
            width: isMobile ? Math.round((state.trackWidth - 100) * 0.75 + 5) : state.trackWidth,
            backgroundColor: LFS_BG[activeChar],
            backgroundImage: 'linear-gradient(to bottom, rgba(0, 0, 0, 1), rgba(0, 0, 0, 0))',
            transition: 'background-color 0.45s ease',
          }}
        >
          <div
            className="lfs-gallery__track"
            style={{
              width: isMobile ? Math.round((state.trackWidth - 100) * 0.75 + 40) : state.trackWidth,
              marginLeft: isMobile ? -35 : 0,
            }}
          >
            {state.items.map((it, i) => {
              const src = LFS_ASSETS.images[`${activeChar}_${i}`];
              if (!src) return null;
              return (
                <img
                  key={`${activeChar}-${i}`}
                  className="lfs-gallery__item"
                  src={src}
                  alt=""
                  loading="lazy"
                  draggable={false}
                  style={
                    isMobile
                      ? {
                          left: Math.round(it.x * S),
                          top: Math.round(it.y * S),
                          width: Math.round(it.w * S),
                          height: Math.round(it.h * S),
                          transitionDelay: `${i * 55}ms`,
                        }
                      : {
                          left: it.x,
                          top: it.y,
                          width: it.w,
                          height: it.h,
                          transitionDelay: `${i * 55}ms`,
                        }
                  }
                />
              );
            })}
          </div>
        </div>
        {/* Аватар и меню поверх канвы: аватар в углу бокса (right/top 20; мобилка 140px) */}
      </div>

      {LFS_ASSETS.avatars[activeChar] && (
        <img
          className="lfs-gallery__avatar"
          src={LFS_ASSETS.avatars[activeChar]}
          alt={state.title}
          style={{
            right: 20,
            top: 20,
            width: isMobile ? 140 : 200,
            height: isMobile ? 140 : 200,
            opacity: phase === 'out' ? 0 : undefined,
          }}
        />
      )}

      {/* Меню: десктоп — absolute-слоты по макету; мобилка — инлайновая
          горизонтальная лента с фиксированными размерами (никаких media-зависимостей) */}
      <div
        className="lfs-gallery__menu"
        style={
          isMobile
            ? {
                position: 'absolute',
                left: 0,
                bottom: 0,
                width: '100%',
                height: 'auto',
                display: 'flex',
                flexWrap: 'nowrap',
                overflowX: 'auto',
                overflowY: 'hidden',
                alignItems: 'center',
                gap: 16,
                padding: '12px 16px',
                WebkitOverflowScrolling: 'touch',
              }
            : undefined
        }
      >
        {(() => {
          // Десктоп: строка пересчитывается из ширин слотов (центр в 1200,
          // паддинг 40, gap 56) — увеличение отдельных лого не ломает ряд.
          const GAP = 56;
          const rowW = state.menu.reduce((a, m) => a + m.w, 0) + GAP * (state.menu.length - 1) + 80;
          let xCursor = (1200 - rowW) / 2 + 40;
          const layout = state.menu.map((m) => {
            const left = xCursor;
            xCursor += m.w + GAP;
            return left;
          });
          return state.menu.map((slot, i) => {
          const char = LFS_CHARS[i];
          const isActive = i === active;
          // Десктоп: полоса фиксированной высоты (153.6), слот ВНУТРИ полосы —
          // паддинг 40 + центрирование в строке (ROW_H = max высот лого в макете).
          // peo: вектор смещён внутри слота макета на 33.2% высоты.
          const top = 40 + (73.595 - slot.h) / 2 + (char === 'peo' ? slot.h * 0.332 : 0);
          const slotStyle = isMobile
            ? {
                // Лента: слот ОБЯЗАТЕЛЬНО relative — иначе абсолютные кривые
                // внутри слота улетают в общий контейнер и накладываются
                position: 'relative',
                flex: '0 0 auto',
                width: Math.round(((isActive ? 40 : 28) * slot.w) / slot.h),
                height: isActive ? 40 : 28,
              }
            : { left: layout[i], top, width: slot.w, height: slot.h };
          return (
            <button
              type="button"
              key={char}
              className={`lfs-gallery__logo${isActive ? ' is-active' : ''}`}
              style={slotStyle}
              onClick={() => switchTo(i)}
              aria-label={char}
              aria-pressed={isActive}
            >
              {/* Фрост: блюр фона строго по форме букв (маска = силуэт лого) */}
              <span
                className="lfs-gallery__logo-frost"
                style={{
                  WebkitMaskImage: `url(${LFS_ASSETS.logoMasks[char]})`,
                  maskImage: `url(${LFS_ASSETS.logoMasks[char]})`,
                }}
              />
              {/* Один SVG на слот: слот морфится между состояниями (центр интерполируется),
                  буквы масштабятся вместе со слотом; активность = прозрачность use */}
              <span
                className="lfs-gallery__logo-curves"
                dangerouslySetInnerHTML={{ __html: CURVES[char] }}
              />
            </button>
          );
          });
        })()}
      </div>
    </div>
  );
}
