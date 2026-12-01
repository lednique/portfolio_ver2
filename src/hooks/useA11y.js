import { useSyncExternalStore } from 'react';

/**
 * Один общий «упрощённый режим» на всё приложение.
 *
 * Раньше каждый компонент с useStillMode (а их несколько десятков: Reveal,
 * меню, футер, карусели…) создавал собственный MutationObserver на <html> и
 * свою подписку useReducedMotion. Теперь состояние живёт в одном сторе,
 * а компоненты подписаны на него через useSyncExternalStore.
 */
let a11y = typeof document !== 'undefined' && document.documentElement.dataset.a11y === 'true';
let reduced =
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;

const listeners = new Set();
const emit = () => {
  for (const fn of listeners) fn();
};

function setA11y(next) {
  if (a11y === next) return;
  a11y = next;
  emit();
}

function setReduced(next) {
  if (reduced === next) return;
  reduced = next;
  emit();
}

if (typeof document !== 'undefined') {
  const sync = () => setA11y(document.documentElement.dataset.a11y === 'true');
  const obs = new MutationObserver(sync);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-a11y'] });
}

if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  const onChange = () => setReduced(mq.matches);
  if (mq.addEventListener) mq.addEventListener('change', onChange);
  else if (mq.addListener) mq.addListener(onChange);
}

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useA11yMode() {
  return useSyncExternalStore(
    subscribe,
    () => a11y,
    () => false
  );
}

export function useStillMode() {
  const a11yOn = useA11yMode();
  const reducedMotion = useSyncExternalStore(
    subscribe,
    () => reduced,
    () => false
  );
  return a11yOn || reducedMotion;
}
