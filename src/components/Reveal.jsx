import React from 'react';
import { motion } from 'framer-motion';
import { useStillMode } from '../hooks/useA11y';
import { useInViewOnce } from '../hooks/useInView';

export const EASE_OUT = [0.22, 1, 0.36, 1];

/**
 * Единый reveal-примитив сайта.
 *
 * Контент виден по умолчанию, а анимация «проявляет» его CSS-переходом из
 * класса `is-in`. Если скрипт не успел поставить класс (или JS упал),
 * текст всё равно остаётся на экране — раньше при сбое инициализации
 * framer-motion блоки навсегда оставались с opacity: 0 (чёрный экран).
 */
export function Reveal({
  children,
  className,
  as = 'p',
  delay = 0,
  stagger = 0,
  immediate = false,
  ...rest
}) {
  const still = useStillMode();
  const [ref, inView] = useInViewOnce();
  const Tag = motion[as] || motion.p;
  const d = delay || stagger;
  const shown = still || immediate || inView;

  return (
    <Tag
      ref={ref}
      className={className}
      data-reveal="1"
      data-in={shown ? '1' : undefined}
      data-paragraph-reveal="1"
      {...rest}
    >
      {children}
    </Tag>
  );
}

export default Reveal;
