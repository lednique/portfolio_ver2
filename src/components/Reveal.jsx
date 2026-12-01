import React from 'react';
import { motion } from 'framer-motion';
import { useStillMode } from '../hooks/useA11y';

export const EASE_OUT = [0.22, 1, 0.36, 1];

/**
 * Единый reveal-примитив сайта.
 *
 * Контент виден по умолчанию, анимация — CSS-переход из класса `is-in`
 * (см. [data-reveal] в v2-core.css). Если скрипт не успел поставить
 * data-in, текст всё равно на экране — раньше при сбое инициализации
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
  const d = delay || stagger;
  const Tag = motion[as] || motion.p;

  return (
    <Tag
      className={className}
      data-reveal="1"
      // immediate — первый экран: показываем сразу, без наблюдателя
      data-in={still || immediate ? '1' : undefined}
      data-paragraph-reveal="1"
      style={d ? { ...(rest.style || {}), '--reveal-delay': `${d}s` } : rest.style}
      {...rest}
    >
      {children}
    </Tag>
  );
}

export default Reveal;
