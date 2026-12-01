import { useEffect, useRef, useState } from 'react';

/**
 * Один общий IntersectionObserver на всё приложение.
 *
 * Почему не framer-motion `whileInView`: десятки независимых наблюдателей
 * пересчитывались на каждом кадре во время скролла, из-за чего главная
 * и подстраницы «дёргались». Здесь на весь сайт один наблюдатель, который
 * сам отключает элемент после первого появления (`once`).
 */
let observer = null;
const callbacks = new WeakMap();

function getObserver() {
  if (observer || typeof IntersectionObserver === 'undefined') return observer;
  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const cb = callbacks.get(entry.target);
        if (!cb) continue;
        callbacks.delete(entry.target);
        observer.unobserve(entry.target);
        cb();
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.01 }
  );
  return observer;
}

/**
 * Возвращает [ref, inView]. Если в момент монтирования элемент уже виден
 * (например, hero на первом экране), состояние становится true на следующем
 * кадре — без ожидания скролла.
 */
export function useInViewOnce(margin) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;

    // Нет IntersectionObserver (старые браузеры / SSR) — показываем сразу:
    // лучше без анимации, чем пустой блок.
    const io = getObserver();
    if (!io) {
      setInView(true);
      return undefined;
    }

    // Элемент уже в вьюпорте — не ждём колбэка наблюдателя.
    const rect = el.getBoundingClientRect();
    const vh = window.innerHeight || 0;
    if (rect.top < vh && rect.bottom > 0) {
      setInView(true);
      return undefined;
    }

    callbacks.set(el, () => setInView(true));
    io.observe(el);
    return () => {
      callbacks.delete(el);
      io.unobserve(el);
    };
  }, [margin]);

  return [ref, inView];
}

export default useInViewOnce;
