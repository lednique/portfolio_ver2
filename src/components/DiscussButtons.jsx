import React from 'react';
import { useI18n } from '../i18n/I18nContext';
import { useStillMode } from '../hooks/useA11y';
import { useRouter } from '../router';
import { Reveal } from './Reveal';

export function DiscussButtons({ worksPath, showWorks = true, extraButton = null }) {
  const still = useStillMode();
  const { navigate } = useRouter();
  const { t } = useI18n();

  const scrollToRequest = () => {
    const el = document.getElementById('request');
    if (el) {
      el.scrollIntoView({
        behavior: still ? 'auto' : 'smooth',
        block: 'start',
      });
    }
  };

  return (
    <Reveal as="div" className="discuss">
      <button className="discuss__button" type="button" onClick={scrollToRequest}>
        {t('обсудить проект')}
      </button>
      {showWorks && worksPath && (
        <a
          className="discuss__button discuss__button--lime"
          href={`#${worksPath}`}
          onClick={(e) => {
            e.preventDefault();
            navigate(worksPath);
          }}
        >
          {t('смотреть работы')}
        </a>
      )}
      {extraButton}
    </Reveal>
  );
}
