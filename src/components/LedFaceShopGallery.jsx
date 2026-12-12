import React, { useEffect, useRef, useState } from 'react';
import { LFS_ASSETS, LFS_CHARS, LFS_STATES } from '../data/ledFaceshopAssets';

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

  const state = LFS_STATES[active];

  const switchTo = (idx) => {
    if (idx === active || pendingRef.current) return;
    pendingRef.current = idx;
    setPhase('out');
    window.setTimeout(() => {
      setActive(pendingRef.current);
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

  // Колесо мыши: вертикальный скролл крутит ленту горизонтально.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const atStart = el.scrollLeft <= 0 && e.deltaY < 0;
      const atEnd = el.scrollLeft >= el.scrollWidth - el.clientWidth - 1 && e.deltaY > 0;
      if (atStart || atEnd) return; // у краёв отдаём скролл странице
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  // Масштаб композиции: канва макета 1400px сжимается до ширины бокса (1200px).
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const apply = () => setScale(Math.min(1200, window.innerWidth) / 1400);
    apply();
    window.addEventListener('resize', apply);
    return () => window.removeEventListener('resize', apply);
  }, []);

  const activeChar = LFS_CHARS[active];

  return (
    <div className="lfs-gallery" role="region" aria-label="LED FaceShop gallery" ref={elRef}>
      <div
        className={`lfs-gallery__viewport${phase === 'out' ? ' is-switching' : ''}`}
        ref={scrollRef}
      >
        <div
          className="lfs-gallery__canvas"
          style={{ width: state.trackWidth, transform: `scale(${scale})`, transformOrigin: 'top left' }}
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
                style={{
                  left: it.x,
                  top: it.y,
                  width: it.w,
                  height: it.h,
                  transitionDelay: `${i * 55}ms`,
                }}
              />
            );
          })}
        </div>
        {/* Распорка: держит ширину скролла под масштабированную канву */}
        <div style={{ width: state.trackWidth * scale, height: 800 * scale }} />
      </div>

      {/* Увеличенный аватар активного персонажа — правый верхний угол */}
      {LFS_ASSETS.avatars[activeChar] && (
        <img
          className="lfs-gallery__avatar"
          src={LFS_ASSETS.avatars[activeChar]}
          alt={state.title}
          style={{
            right: 20 * scale,
            top: 20 * scale,
            width: 200 * scale,
            height: 200 * scale,
            opacity: phase === 'out' ? 0 : undefined,
          }}
        />
      )}

      {/* Меню логотипов персонажей — снизу, как в макете; при переключении
          слоты морфят позицию/размер, кривые кроссфейдят с масштабом */}
      <div
        className="lfs-gallery__menu"
        style={{ transform: `scale(${scale})`, transformOrigin: 'bottom left' }}
      >
        {state.menu.map((slot, i) => {
          const char = LFS_CHARS[i];
          const isActive = i === active;
          return (
            <button
              type="button"
              key={char}
              className={`lfs-gallery__logo${isActive ? ' is-active' : ''}`}
              style={{ left: slot.x, top: slot.y, width: slot.w, height: slot.h }}
              onClick={() => switchTo(i)}
              aria-label={char}
              aria-pressed={isActive}
            >
              <img
                className="lfs-gallery__logo-img lfs-gallery__logo-img--inactive"
                src={LFS_ASSETS.logos[char].inactive}
                alt=""
                draggable={false}
              />
              <img
                className="lfs-gallery__logo-img lfs-gallery__logo-img--active"
                src={LFS_ASSETS.logos[char].active}
                alt={char}
                draggable={false}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
