import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import CaseLoader from './CaseLoader';
import { CloseIcon } from './Icons';
import { BKA_CASE_IMAGE } from '../data/bkaCaseAssets';

/**
 * Кейс «БКА Вертикаль» — попап в том же боксе, что Layla и LED FaceShop
 * (портал в body, z-index 1000, URL #/bka-vertical). Пока без заголовка
 * и подзаголовка: только большая картинка презентации бренда.
 */
export default function BkaCaseModal({ onClose }) {
  useEffect(() => {
    const prev = window.location.hash;
    window.history.replaceState(null, '', '#/bka-vertical');

    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      // Восстанавливаем адрес только если пользователь не ушёл навигацией
      if (window.location.hash === '#/bka-vertical') window.history.replaceState(null, '', prev === '#/bka-vertical' ? '#/' : prev);
    };
  }, [onClose]);

  return createPortal(
    <div className="lfs-modal__backdrop" onClick={onClose} role="presentation">
      <div className="lfs-modal__panel" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <CaseLoader check={() => document.querySelector('.bka-case__img') && document.querySelector('.bka-case__img').complete} />
        <button type="button" className="lfs-modal__close" onClick={onClose} aria-label="Close">
          <CloseIcon size={18} />
        </button>
        <div className="lfs-modal__scroll">
          <div className="bka-case">
            <img
              className="bka-case__img"
              src={BKA_CASE_IMAGE}
              alt="БКА Вертикаль — company brandbook"
              loading="eager"
              draggable={false}
            />
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
