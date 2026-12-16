import { useEffect, useState } from 'react';

/**
 * Лоадер внутри бокса кейса: показывается, пока грузятся медиа
 * (represent-видео / картинка), с логотипом LEDNIQUE и переливом.
 * Абсолютное позиционирование — перекрывает только панель кейса.
 */
export default function CaseLoader({ check = null, fallbackMs = 4000 }) {
  const [gone, setGone] = useState(false);

  useEffect(() => {
    let done = false;
    let fadeTimer;
    const finish = () => {
      if (done) return;
      done = true;
      fadeTimer = setTimeout(() => setGone(true), 450);
    };

    const minTimer = setTimeout(finish, 700);
    const backup = setTimeout(finish, fallbackMs);
    const iv = setInterval(() => {
      try {
        if (check && check()) {
          clearInterval(iv);
          finish();
        }
      } catch {
        /* содержимое ещё не смонтировано */
      }
    }, 120);

    return () => {
      clearTimeout(minTimer);
      clearTimeout(backup);
      clearInterval(iv);
      clearTimeout(fadeTimer);
    };
  }, [check, fallbackMs]);

  if (gone) return null;

  return (
    <div className="case-loader" role="status" aria-label="Загрузка кейса">
      <div className="site-loader-mark">
        <svg className="site-loader-svg" width="140" height="52" viewBox="0 0 140 52" fill="none" aria-hidden>
          <g>
            <path d="M22.3895 33.2962L12.3067 32.8924L10 7.59168L13.9713 8.35189L15.3981 31.7045L22.4371 31.9896L22.3895 33.2962Z" fill="white" />
            <path d="M24.9771 35.2918L24.0497 8.11433L37.1764 8.47067L37.4142 9.96733L27.6643 9.6585L28.235 18.9948L35.6783 19.4224L35.8923 21.1566L28.3539 20.6815L29.1862 33.9614L41.8849 35.268L42.1941 37.0973L24.9771 35.2918Z" fill="white" />
            <path d="M71.3643 33.2249L69.2716 6L73.671 6.71269L74.9313 33.2962L71.3643 33.2249Z" fill="white" />
            <path d="M112.783 35.2918L111.856 8.11433L124.982 8.47067L125.22 9.96733L115.47 9.6585L116.041 18.9948L123.484 19.4224L123.698 21.1566L116.16 20.6815L116.992 33.9614L129.691 35.268L130 37.0973L112.783 35.2918Z" fill="white" />
          </g>
        </svg>
        <span className="site-loader-sheen" aria-hidden />
      </div>
    </div>
  );
}
