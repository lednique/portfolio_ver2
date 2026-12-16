import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { CloseIcon } from './Icons';
import { RequestBuilder } from './RequestBuilder';

/**
 * Конструктор заявки во всплывающем окне поверх экрана (по центру,
 * сплошной фон в цвет темы). Внутри — сам блок конструктора как на
 * страницах разделов, плюс кнопка закрытия.
 */
export default function RequestModal({ topic = 'Графика', onClose }) {
  useEffect(() => {
    const prev = window.location.hash;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      // URL не трогаем: попап не является страницей (восстанавливаем только
      // если навигация не сменила адрес).
      if (window.location.hash === prev) return;
    };
  }, [onClose]);

  return createPortal(
    <div className="request-modal" onClick={onClose} role="presentation">
      <div
        className="request-modal__inner"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <button type="button" className="request-modal__close" onClick={onClose} aria-label="Close">
          <CloseIcon size={18} />
        </button>
        <RequestBuilder defaultTopic={topic} />
      </div>
    </div>,
    document.body,
  );
}
