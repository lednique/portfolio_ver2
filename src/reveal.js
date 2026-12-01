/**
 * Один наблюдатель на всю страницу для reveal-анимаций.
 *
 * Раньше каждый блок заводил собственный IntersectionObserver (или, что хуже,
 * зависел от framer-motion whileInView) — на главной их были десятки, и при
 * сбое инициализации контент оставался с opacity: 0. Здесь DOM — источник
 * правды: элементы помечены атрибутом data-reveal, а класс data-in ставит
 * этот модуль. Если он вообще не выполнится, контент виден (CSS показывает
 * [data-reveal] без data-in только на время анимации... см. ниже).
 *
 * Для безопасности CSS всё равно умеет показывать такие блоки, а этот модуль
 * лишь добавляет плавное появление.
 */
const MARGIN = '0px 0px -60px 0px';
let observer = null;
let pending = new Set();

function markIn(el) {
  el.setAttribute('data-in', '1');
  pending.delete(el);
}

function scan() {
  if (!observer) return;
  const nodes = document.querySelectorAll('[data-reveal]:not([data-in])');
  for (const el of nodes) {
    // Уже в кадре — показываем сразу, без ожидания колбэка.
    const rect = el.getBoundingClientRect();
    const vh = window.innerHeight || 0;
    if (rect.top < vh && rect.bottom > 0) {
      markIn(el);
      continue;
    }
    if (pending.has(el)) continue;
    pending.add(el);
    observer.observe(el);
  }
}

export function initReveal() {
  if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
    // Нет наблюдателя — показываем всё сразу.
    document.querySelectorAll('[data-reveal]:not([data-in])').forEach(markIn);
    return () => {};
  }

  // Класс-переключатель: пока его нет, CSS не скрывает ни один блок.
  document.documentElement.classList.add('reveal-js');

  if (!observer) {
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          observer.unobserve(entry.target);
          markIn(entry.target);
        }
      },
      { rootMargin: MARGIN, threshold: 0.01 }
    );
  }

  scan();

  // Новые блоки появляются при смене маршрута, ленивой подгрузке секций,
  // смене языка. Наблюдаем за DOM точечно (childList, без атрибутов —
  // иначе ловим свои же data-in и зацикливаемся).
  // ── Страховка: наблюдатель молчит → переходим на scroll/resize ────────────
  let fallbackOn = false;
  let fallbackRaf = 0;
  const revealVisible = () => {
    const vh = window.innerHeight || 0;
    for (const el of document.querySelectorAll('[data-reveal]:not([data-in])')) {
      const rect = el.getBoundingClientRect();
      if (rect.top < vh && rect.bottom > 0) markIn(el);
    }
    if (!document.querySelector('[data-reveal]:not([data-in])')) stopFallback();
  };
  const onScroll = () => {
    if (fallbackRaf) return;
    fallbackRaf = window.requestAnimationFrame(() => {
      fallbackRaf = 0;
      revealVisible();
    });
  };
  const stopFallback = () => {
    if (!fallbackOn) return;
    fallbackOn = false;
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onScroll);
  };
  const startFallback = () => {
    if (fallbackOn) return;
    fallbackOn = true;
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    revealVisible();
  };
  const watchdog = window.setTimeout(() => {
    // Наблюдатель не отметил ни одного блока, хотя на странице они есть.
    if (document.querySelector('[data-reveal]:not([data-in])')) startFallback();
  }, 900);

  let raf = 0;
  const schedule = () => {
    if (raf) return;
    raf = window.requestAnimationFrame(() => {
      raf = 0;
      scan();
    });
  };
  const mo = new MutationObserver(schedule);
  mo.observe(document.body, { childList: true, subtree: true });

  return () => {
    mo.disconnect();
    window.clearTimeout(watchdog);
    if (raf) window.cancelAnimationFrame(raf);
    if (fallbackRaf) window.cancelAnimationFrame(fallbackRaf);
    stopFallback();
  };
}

export default initReveal;
