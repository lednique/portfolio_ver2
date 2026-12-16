import React, { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { Reveal } from './Reveal';
import { LAYLA_ASSETS } from '../data/laylaAssets';
import { kinescopeEmbedUrl } from './ArticleModal';
import RequestModal from './RequestModal';

/**
 * Represent-видео кейса: проигрывается сразу при открытии кейса и замирает
 * на последнем кадре. Если пользователь отскроллил его полностью из вида
 * и вернулся — проигрывается снова. (Паттерн LED FaceShop.)
 */
function LaylaRepresentVideo() {
  const ref = useRef(null);
  const exitedRef = useRef(false);

  useEffect(() => {
    const v = ref.current;
    if (!v) return undefined;

    const io = new IntersectionObserver(
      (entries) => {
        const ratio = entries[0]?.intersectionRatio ?? 0;
        if (ratio === 0) {
          exitedRef.current = true;
          if (!v.ended) v.pause();
        } else if (exitedRef.current) {
          exitedRef.current = false;
          v.currentTime = 0;
          v.play().catch(() => {});
        } else {
          v.play().catch(() => {});
        }
      },
      { threshold: [0, 0.02, 0.5] }
    );
    io.observe(v);
    return () => io.disconnect();
  }, []);

  return (
    <video
      ref={ref}
      className="lfs-video"
      src={LAYLA_ASSETS.video}
      autoPlay
      muted
      playsInline
      preload="auto"
      aria-label="LAYLA: Prismatic Rhythm"
    />
  );
}

/**
 * Видео материалов: играет, когда в центральной полосе вьюпорта;
 * ушло из полосы — пауза и сброс, вернулось — сначала.
 */
function LaylaCenterVideo({ src, label }) {
  const ref = useRef(null);

  useEffect(() => {
    const v = ref.current;
    if (!v) return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        const r = entries[0]?.boundingClientRect ?? {};
        const vh = window.innerHeight || 1;
        const center = r.top !== undefined && r.top < vh * 0.8 && r.bottom > vh * 0.2;
        if (center) {
          if (v.paused) v.play().catch(() => {});
        } else {
          v.pause();
          v.currentTime = 0;
        }
      },
      { threshold: [0, 0.25, 0.5] }
    );
    io.observe(v);
    return () => io.disconnect();
  }, []);

  return (
    <video
      ref={ref}
      className="lfs-video lfs-video--pad"
      src={src}
      muted
      loop
      playsInline
      preload="metadata"
      aria-label={label}
    />
  );
}

/**
 * Кейс LAYLA: Prismatic Rhythm — AR-эффекты для Mobile Legends: Bang Bang.
 * Структура и стили — как у кейса LED FaceShop.
 */
export default function LaylaCaseContent({ onCloseProp } = {}) {
  const { t } = useI18n();
  // Названия брендов переносятся на новую строку только целиком
  const BRANDS = [
    /lens\s+studio/gi,
    /mobile\s+legends(?::\s*bang\s*bang)?/gi,
    /led\s+faceshop/gi,
  ];
  const nb = (str) => {
    let out = str;
    for (const re of BRANDS) {
      out = out.replace(re, (m) => m.replace(/\s+/g, '\u00A0'));
    }
    return out;
  };
  const tt = (key) => nb(t(key));
  const [reqOpen, setReqOpen] = useState(false);


  const stats = [
    { n: '24 035 536', label: tt('просмотров') },
    { n: '1 093', label: tt('видео опубликовано') },
    { n: '163 892', label: tt('лайков') },
    { n: '28 339', label: tt('примерок эффекта') },
    { n: '20 151', label: tt('репостов') },
  ];

  return (
    <>
      <section className="lfs-video-wrap">
        <LaylaRepresentVideo />
        <div className="lfs-video-title">
          <h2 className="h2">{tt('LAYLA: Prismatic Rhythm')}</h2>
          <p className="lfs-video-sub">{tt('AR-эффекты для Mobile Legends: Bang Bang — 10 лет игре')}</p>
        </div>
      </section>

      <article className="lfs-article">
        <Reveal as="p" className="lfs-eyebrow">
          {tt('01 / О проекте')}
        </Reveal>
      <Reveal as="p" className="lfs-lead">
        {tt('Осенью 2026 года Mobile Legends: Bang Bang отметила 10-летие. К юбилею разработчики запустили 42-й рейтинговый сезон «Звёздное десятилетие», выпустили праздничные облики для Лейлы, Наны и Чу, а также провели глобальную кампанию для игрового сообщества.')}
      </Reveal>
      <Reveal as="p" className="lfs-body">
        {tt('В рамках празднования я совместно с командой MLBB Philippines разработал два AR-эффекта для TikTok, посвящённых Лейле. Один воссоздавал её оригинальный внутриигровой образ, а второй представлял героиню в стилистике chibi. Оба эффекта позволяли пользователям взаимодействовать с персонажем через движения, жесты и мимику.')}
      </Reveal>

      {/* Два эффекта кампании в ряд, подписи авторов в левом нижнем углу */}
      <Reveal as="div" className="lfs-kpair" delay={0.1}>
        {LAYLA_ASSETS.effects.map((e, i) => (
          <div key={e.url} className={`lfs-kcell${i === 1 ? ' lfs-kcell--offset' : ''}`}>
            <iframe
              src={`${kinescopeEmbedUrl(e.url)}?background=1&autoplay=1&muted=1&loop=1&controls=0&playsinline=1&preload=auto`}
              allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
              allowFullScreen
              frameBorder="0"
              title={`TikTok effect ${e.nick}`}
            />
            <span className="lfs-knick">{e.nick}</span>
          </div>
        ))}
      </Reveal>

      <Reveal as="p" className="lfs-eyebrow">
        {tt('02 / Процесс и технологии')}
      </Reveal>
      <Reveal as="p" className="lfs-lead">
        {tt('В основе эффектов — технология отслеживания движений тела, распознавание мимики и жестов. Для передачи характера персонажа и деталей её образа я также использовал физику волос, кастомные шейдеры и визуальные эффекты.')}
      </Reveal>

      <Reveal as="h3" className="lfs-h3" stagger={0.02}>
        {tt('Оригинальный образ Лейлы')}
      </Reveal>
      <Reveal as="p" className="lfs-body">
        {tt('При работе с внутриигровой версией персонажа я уделил особое внимание материалам и деталям костюма. Для него была разработана многослойная структура, а волосы и отдельные элементы образа получили переливы цвета и мерцание.')}
      </Reveal>
      <Reveal as="div" className="lfs-video-wrap lfs-video-wrap--pad">
        <iframe
          className="lfs-video lfs-video--pad lfs-kvideo"
          src={`${kinescopeEmbedUrl(LAYLA_ASSETS.materialsVideo)}?autoplay=0&controls=1&playsinline=1&preload=metadata`}
          title={tt('Оригинальный образ Лейлы — видео')}
          allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
          allowFullScreen
          tabIndex={0}
        />
      </Reveal>
      <Reveal as="p" className="lfs-body">
        {tt('Чтобы добавить персонажу новые эмоции, я переработал лицо и создал отдельную модель, которая накладывается поверх оригинальной. Это позволило Лейле выражать грусть и злость, а также посылать воздушный поцелуй.')}
      </Reveal>
      <Reveal as="div" className="lfs-faces">
        <img src={LAYLA_ASSETS.faces} alt={tt('Слайд эмоций лица Layla')} loading="lazy" draggable={false} />
      </Reveal>
      <Reveal as="p" className="lfs-body">
        {tt('Важной частью эффекта стало взаимодействие с оружием героини. При поднятии руки пользователь активирует соответствующее движение персонажа, а жест «большой палец вверх» запускает выстрел.')}
      </Reveal>

      <Reveal as="h3" className="lfs-h3" stagger={0.02}>
        {tt('Лейла в стилистике chibi')}
      </Reveal>
      <Reveal as="p" className="lfs-body">
        {tt('Для второго эффекта мы совместно с 3D-моделлером компании создали стилизованную модель Лейлы и адаптировали её под требования платформы.')}
      </Reveal>
      <Reveal as="p" className="lfs-body">
        {tt('Я выполнил риггинг модели, текстурирование волос и настройку материалов. Также я создал систему динамической мимики с помощью технологии Blendshape: персонаж повторяет движения лица пользователя, может подмигивать, щуриться, грустить и посылать воздушный поцелуй.')}
      </Reveal>

      {/* Видео chibi-эффекта (Kinescope) */}
      <Reveal as="div" className="lfs-embed" delay={0.1}>
        <iframe
          src={`${kinescopeEmbedUrl('https://kinescope.io/mr9Fg9BV25tqh3Futn5oZY')}?background=1&autoplay=0&muted=0&loop=0&controls=1&playsinline=1&preload=metadata`}
          allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
          allowFullScreen
          frameBorder="0"
          title={tt('Chibi-эффект Layla — видео')}
        />
      </Reveal>

      <Reveal as="p" className="lfs-eyebrow">
        {tt('03 / Срок разработки')}
      </Reveal>
      <Reveal as="p" className="lfs-lead">
        {tt('Работа над эффектами заняла один месяц. Процесс разработки проходил под контролем команды компании.')}
      </Reveal>

      <Reveal as="p" className="lfs-eyebrow">
        {tt('04 / Результаты')}
      </Reveal>
      <Reveal as="p" className="lfs-body">
        {tt('За время кампании в октябре 2026 года эффект с оригинальным образом Лейлы получил:')}
      </Reveal>
      <Reveal as="div" className="lfs-stats" delay={0.08}>
        {stats.map((s) => (
          <div key={s.label} className="lfs-stat">
            <span className="lfs-stat__n">{s.n}</span>
            <span className="lfs-stat__label">{s.label}</span>
          </div>
        ))}
      </Reveal>
      <Reveal as="p" className="lfs-lead">
        {tt('Первые три видео с эффектом суммарно набрали 10 миллионов просмотров. По состоянию на декабрь 2026 года эффект также вошёл в топ-1% эффектов TikTok по количеству взаимодействий.')}
      </Reveal>

      {/* Анонс скина от Mobile Legends */}
      <Reveal as="div" className="lfs-embed" delay={0.1}>
        <iframe
          src={LAYLA_ASSETS.youtube}
          title="Mobile Legends — Layla skin announcement"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          frameBorder="0"
        />
      </Reveal>

      <Reveal as="p" className="lfs-eyebrow">
        {tt('05 / Создадим AR-эффект для вашего бренда?')}
      </Reveal>
      <Reveal as="p" className="lfs-lead">
        {tt('AR-эффект может стать частью рекламной кампании, запуска продукта или важного события — и предложить аудитории собственный способ взаимодействия с брендом.')}
      </Reveal>
      <Reveal as="p" className="lfs-body">
        {tt('Если вы хотите создать эффект для TikTok, свяжитесь со мной: обсудим вашу задачу и найдём подходящее решение.')}
      </Reveal>
      <Reveal as="div" className="lfs-cta" delay={0.12}>
        <button
          type="button"
          className="lfs-links__btn lfs-links__btn--lime"
          onClick={() => setReqOpen(true)}
        >
          {tt('Заказать эффект')}
        </button>
      </Reveal>
      {reqOpen && (
    <RequestModal topic="AR-Эффект" onClose={() => setReqOpen(false)} />
  )}
    </article>
    </>
  );
}
