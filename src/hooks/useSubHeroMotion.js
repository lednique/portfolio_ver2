import { useEffect, useRef } from 'react';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * Hero подстраниц: зум фона при скролле (scale 1 → 3, origin 50% 32%).
 *
 * Раньше здесь же жил параллакс рыбных слоёв на /design. Рыбки из hero
 * убраны, центральный кадр — интерактивная иллюстрация из частиц со своей
 * анимацией, поэтому остался только зум фона: один обработчик scroll,
 * одна запись transform, без rAF-цикла.
 */
export function useSubHeroMotion() {
  const heroRef = useRef(null);

  useEffect(() => {
    const hero = heroRef.current;
    if (!hero) return undefined;

    const bg = hero.querySelector('[data-bg]');
    if (!bg) return undefined;

    let raf = 0;
    const apply = () => {
      raf = 0;
      const rect = hero.getBoundingClientRect();
      const h = Math.max(1, rect.height);
      const p = clamp(-rect.top / h, 0, 1);
      bg.style.transform = `scale(${(1 + 2 * p).toFixed(4)})`;
    };
    const schedule = () => {
      if (raf) return;
      raf = requestAnimationFrame(apply);
    };

    apply();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });

    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);

  return heroRef;
}

export default useSubHeroMotion;
