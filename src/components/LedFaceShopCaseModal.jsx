import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import CaseLoader from './CaseLoader';
import { motion } from 'framer-motion';
import { LedFaceShopCaseContent } from './LedFaceShopCaseContent';
import { CloseIcon } from './Icons';
import { EASE_OUT } from './Reveal';

/**
 * LED FaceShop — кейс открывается всплывающим окном поверх сайта
 * (как резюме): десктоп — бокс 1200px по центру, мобилка — на весь экран.
 */
export function LedFaceShopCaseModal({ onClose }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // Свой адрес кейса: подменяем хеш БЕЗ события hashchange (роутер остаётся
    // на главной, модалка живёт поверх) — ссылку можно копировать.
    const prevHash = window.location.hash;
    window.history.replaceState(null, '', '#/led-faceshop');
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      // Восстанавливаем адрес только если пользователь не ушёл навигацией
      if (window.location.hash === '#/led-faceshop') window.history.replaceState(null, '', prevHash || '#/');
    };
  }, [onClose]);

  // Портал в body: модалка вне .site (z1) — иначе элементы страниц с z>1
  // (например, badge-design z120) красятся поверх окна.
  return createPortal(
    <motion.div
      className="lfs-modal__backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      initial={false}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25, ease: EASE_OUT }}
    >
      <motion.div
        className="lfs-modal__panel"
        role="dialog"
        aria-modal="true"
        aria-label="LED FaceShop — кейс"
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 24 }}
        transition={{ duration: 0.3, ease: EASE_OUT }}
      >
        <CaseLoader check={() => document.querySelector('.lfs-video')} />
        <button
          type="button"
          className="lfs-modal__close"
          onClick={onClose}
          aria-label="Закрыть"
        >
          <CloseIcon />
        </button>
        <div className="lfs-modal__scroll">
          <LedFaceShopCaseContent onCloseProp={onClose} />
        </div>
      </motion.div>
    </motion.div>,
    document.body
  );
}
