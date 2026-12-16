import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import CaseLoader from './CaseLoader';
import { CloseIcon } from './Icons';
import LaylaCaseContent from './LaylaCaseContent';

/**
 * Модалка кейса LAYLA — портал в body поверх всего (z-index 1000),
 * закрытие по Escape/клику на фон/кнопке, body без скролла,
 * URL синхронизируется с #/layla (replaceState, без hashchange —
 * роутер остаётся на главной). Прямая ссылка открывает попап поверх главной.
 */
export default function LaylaCaseModal({ onClose }) {
  useEffect(() => {
    const prev = window.location.hash;
    // URL-синхронизация: копируемая ссылка на кейс
    window.history.replaceState(null, '', '#/layla');

    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      // Восстановление адреса: кейс не является отдельной страницей
      // Восстанавливаем адрес только если пользователь не ушёл навигацией
      if (window.location.hash === '#/layla') window.history.replaceState(null, '', prev === '#/layla' ? '#/' : prev);
    };
  }, [onClose]);

  return createPortal(
    <div className="lfs-modal__backdrop" onClick={onClose} role="presentation">
      <div className="lfs-modal__panel" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <CaseLoader check={() => document.querySelector('.lfs-video')} />
        <button type="button" className="lfs-modal__close" onClick={onClose} aria-label="Close">
          <CloseIcon size={18} />
        </button>
        <div className="lfs-modal__scroll">
          <LaylaCaseContent onCloseProp={onClose} />
        </div>
      </div>
    </div>,
    document.body,
  );
}
