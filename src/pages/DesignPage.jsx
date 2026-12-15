import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { useCms } from '../data/CmsContext';
import { extractBehanceEmbedUrl } from '../data/behance';
import { useI18n } from '../i18n/I18nContext';
import { useStillMode } from '../hooks/useA11y';
import { useSubHeroMotion } from '../hooks/useSubHeroMotion';
import { FlowCarousel } from '../components/FlowCarousel';
import { InvitationShowcase } from '../components/InvitationShowcase';
import { Lightbox } from '../components/Lightbox';
import { ParticleArt } from '../components/ParticleArt';
import { RequestBuilder } from '../components/RequestBuilder';
import { Reveal } from '../components/Reveal';
import { useGooglePhotosAlbum } from '../hooks/useGooglePhotosAlbum';
import { ArticleModal, KinescopeCover, kinescopeEmbedUrl } from '../components/ArticleModal';
import BkaCaseModal from '../components/BkaCaseModal';
import { useRouter } from '../router';

const DESIGN_CHIPS = [
  'айдентика',
  'ui/ux',
  'макетирование / создание сайтов',
  'мастер-макеты',
  'базовый motion',
  'препресс',
  'презентации',
  'соцсети',
  'инфографика',
  'баннеры',
  'листовки',
  'полиграфия',
];

/* Кастомная галерея из панели: своя карусель, заголовок и описание.
   Фото берутся из файлов сайта или из публичного альбома Google Photos. */
function CustomGallerySection({ gallery, errorHint }) {
  const album = useGooglePhotosAlbum(gallery.albumUrl || '', { width: 1600 });
  const items = gallery.albumUrl ? album.photos : gallery.items || [];

  return (
    <section className="sub-section">
      <div className="content sub-narrow">
        {gallery.title && (
          <Reveal as="h2" className="sub-heading">
            {gallery.title}
          </Reveal>
        )}
        {gallery.description && (
          <Reveal as="p" className="sub-lead" delay={0.08}>
            {gallery.description}
          </Reveal>
        )}
      </div>
      <FlowCarousel
        items={items}
        variant="card"
        ariaLabel={gallery.title || 'Галерея'}
        loading={Boolean(gallery.albumUrl) && album.status === 'loading'}
        failed={Boolean(gallery.albumUrl) && album.status === 'error'}
        errorHint={errorHint}
      />
    </section>
  );
}

export function DesignPage() {
  const still = useStillMode();
  const { cms, resolveUrl } = useCms();
  const { t } = useI18n();
  const { navigate } = useRouter();
  const [lightboxItem, setLightboxItem] = useState(null);
  const [articleOpen, setArticleOpen] = useState(false);
  const [bkaOpen, setBkaOpen] = useState(false);
  const bigcaseRef = useRef(null);
  const heroRef = useSubHeroMotion();

  /* ── Скролл-зум фона «Крайней работы»: 1× в центре экрана → 3× при прокрутке вниз ── */
  useEffect(() => {
    if (still) return undefined;
    let raf = 0;
    const tick = () => {
      raf = 0;
      const bc = bigcaseRef.current;
      const media = bc?.querySelector('img, video, iframe');
      if (!bc || !media) return;
      const r = bc.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      // p=0 — центр блока в центре экрана; p=1 — центр блока дошёл до верха экрана.
      const p = Math.max(0, Math.min(1, (vh / 2 - (r.top + r.height / 2)) / (vh / 2)));
      media.style.transform = `scale(${(1 + 2 * p).toFixed(4)})`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    tick();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [still]);

  /* ── Крайняя работа: обложка/лого/надпись из панели, клик = ссылка или статья ── */
  const latestCase = cms.design?.latestCase || {};
  const latestCaseCoverIsVideo = /\.(mp4|webm|mov)(\?|$)/i.test(latestCase.cover || '');
  const latestCaseCoverIsKinescope = /kinescope\./i.test(latestCase.cover || '');

  const handleOpenLatestCase = () => {
    const href = (latestCase.href || '').trim();
    if (href) {
      // Та же логика ссылок, что у карточек «Сегодня в меню».
      if (href.startsWith('#/')) navigate(href.slice(1));
      else if (href.startsWith('/')) navigate(href);
      else if (href.startsWith('#')) navigate('/', { anchor: href.slice(1) });
      else window.open(href, '_blank', 'noopener');
      return;
    }
    // Ссылки нет — открываем кейс «БКА Вертикаль» в боксе (как Layla/FaceShop).
    setBkaOpen(true);
  };

  // «Айдентика» тоже может жить в альбоме Google Photos (ссылка из панели).
  // Если ссылка задана, локальные файлы не показываем — только альбом.
  const identityAlbumUrl = cms.design?.identityAlbumUrl || '';
  const identityAlbum = useGooglePhotosAlbum(identityAlbumUrl, { width: 1600 });
  const identityItems = identityAlbumUrl
    ? identityAlbum.photos
    : cms.design.identityGallery || [];

  // Галерея «Инфографика» живёт в публичном альбоме Google Photos: ссылка
  // задаётся в панели управления, фотографии и подписи берутся из альбома.
  const albumUrl = cms.design?.infographicAlbumUrl || '';
  const album = useGooglePhotosAlbum(albumUrl, { width: 1600 });
  const infographicItems = albumUrl ? album.photos : cms.design.infographicGallery || [];
  const albumFailed = Boolean(albumUrl) && album.status === 'error';
  const albumLoading = Boolean(albumUrl) && album.status === 'loading';
  const albumError = t(
    'Фото не загрузились – попробуйте обновить страницу. Если проблема повторяется – {mail}напишите мне{/mail}'
  );

  const behanceCases = (cms.design?.behanceCases || [])
    .map((item, idx) => ({
      id: item.id || `beh-${idx}`,
      title: item.title || `Behance #${idx + 1}`,
      embedUrl: extractBehanceEmbedUrl(item.embedCode || item.embedUrl || item.url),
    }))
    .filter((item) => Boolean(item.embedUrl));

  const scrollToForm = (e) => {
    e.preventDefault();
    document.getElementById('request')?.scrollIntoView({ behavior: still ? 'auto' : 'smooth' });
  };

  return (
    <div className="subpage subpage--design">
      {/* 1. Hero: заголовок, интерактивная картинка из частиц, текст и чипы */}
      <section className="sub-hero sub-hero--design" ref={heroRef} data-hero>
        <div
          className="sub-hero__bg"
          data-bg
          aria-hidden="true"
          style={{ backgroundImage: 'url(https://3yqg9tnvf7.ucarecd.net/45e004e8-5827-433e-8a71-bcfdad77f3e9/)' }}
        />
        {/* Сине-серая рыбка на фоне — за интерактивной картинкой.
            Непрозрачность 1: раньше слой был полупрозрачным (0.5 в SVG). */}
        <div className="sub-hero__fishes-bg" data-fishes="bg" aria-hidden="true">
          <img src="https://3yqg9tnvf7.ucarecd.net/e851f2bd-290c-421a-a0e3-bced3ee27a78/" alt="" loading="lazy" decoding="async" />
        </div>

        <div className="content sub-hero__head-wrap">
          <Reveal as="h1" className="sub-hero__title" immediate delay={0.08} stagger={0.055}>
            {t('Графический дизайн')}
          </Reveal>
        </div>

        {/* Original heroimg + parallax fish layer (no card border, no box-shadow, no border-radius) */}
        <div className="sub-design-heroimg">
          <div className="sub-design-heroimg__in">
            {/* Картинка переведена в код (src/data/designParticles.js):
                сетка 200×113 частиц с цветом и прозрачностью. Прозрачные
                участки макета остаются прозрачными — фон просвечивает. */}
            <ParticleArt className="sub-design-heroimg__pic" label={t('Графический дизайн')} />
          </div>
          {/* Розовые рыбки: исходные group1-3.svg с data-depth, параллакс от
              скролла и курсора живёт в useSubHeroMotion (инерция, покачивание). */}
          <div className="sub-design-heroimg__fish-layer" aria-hidden="true">
            <div className="pfish pfish--1" data-depth="1.6">
              <img src="https://3yqg9tnvf7.ucarecd.net/36f9e22b-40e2-48bd-acb8-549cff2290aa/" alt="" />
            </div>
            <div className="pfish pfish--2" data-depth="1.0">
              <img src="https://3yqg9tnvf7.ucarecd.net/c25b5c63-ad32-4ee8-b1b3-1a40883941c0/" alt="" />
            </div>
            <div className="pfish pfish--3" data-depth="2.0">
              <img src="https://3yqg9tnvf7.ucarecd.net/259abf55-444d-4e84-90d0-77693644087d/" alt="" />
            </div>
          </div>
        </div>

        <div className="content sub-hero__body-wrap">
          <Reveal as="p" className="sub-hero__lines" delay={0.2}>
            {t('Рафтингую между софтом Адобе, Figma и Нано Бананами более 12 лет.')}
            <br />
            {t('Играюсь с шрифтами и кривыми Безье.')}
            <br />
            {t('В водовороты из слов не попадаю, к буйкам не подплываю.')}
            <br />
            {t('Не молчу, помню о вашей задаче больше 5 секунд.')}
            <br />
            {t('Кстати, рафтингую между софтом Адобе, Figma и Нано Бананами более 12 лет..')}
          </Reveal>

          {/* Plain open meta layout — NO rounded box */}
          <div className="sub-hero__meta">
            <div className="sub-hero__meta-chips">
              <span className="sub-eyebrow">{t('Перечень выполняемых работ')}</span>
              <div className="sub-chips">
                {DESIGN_CHIPS.map((chip) => (
                  <span className="tag" key={chip}>
                    {t(chip)}
                  </span>
                ))}
              </div>
            </div>
            <div className="sub-kv">
              <div className="sub-kv__item">
                <span>{t('Срок')}</span>
                <b>{t('от 3 до 5 дней / задача')}</b>
              </div>
              <div className="sub-kv__item">
                <span>{t('Формат')}</span>
                <b>{t('удаленно')}</b>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Fishblock — "Дизайн не стухнет" (NO rounded box; fish centered right above text like original) */}
      <section className="sub-section content sub-fishblock">
        <img
          className="sub-fishblock__fish"
          src="https://3yqg9tnvf7.ucarecd.net/ad3b4fe6-707d-4eae-a23b-ab18f6ae877c/"
          alt=""
          aria-hidden="true"
        loading="lazy" decoding="async" />
        <div className="sub-narrow">
          <span className="sub-eyebrow">{t('Почему это работает')}</span>
          <Reveal as="h2" className="sub-heading">
            {t('Дизайн не стухнет')}
          </Reveal>
          <Reveal as="p" className="sub-lead" delay={0.08}>
            {t(
              'Каждый проект начинается с глубокого погружения: я анализирую контекст, изучаю актуальные направления в дизайне и собираю референсы, чтобы выстроить чёткую визуальную стратегию ещё до первого эскиза. Я не работаю в режиме «скажите – сделаю». Вместо этого предлагаю обоснованные решения, опираясь на психологию восприятия и механику внимания, и готов отстаивать свою позицию, подкрепляя её логикой и фактами.'
            )}
          </Reveal>
          <div className="sub-cta-row">
            <a
              className="v2-pill-btn v2-pill-btn--lime"
              href="#request"
              onClick={scrollToForm}
            >
              {t('Обсудить проект')}
            </a>
          </div>
        </div>
      </section>

      {/* 3. Case 01 — «Крайняя работа»: обложка-брендбук из CMS, клик = ссылка или статья */}
      <section className="sub-section sub-case">
        <div className="content sub-section__head">
          <span className="sub-eyebrow">{t('Кейс 01')}</span>
          <Reveal as="h2" className="sub-heading">
            {t('Крайняя работа')}
          </Reveal>
        </div>

        <Reveal
          as="div"
          className="sub-bigcase"
          role="button"
          tabIndex={0}
          ref={bigcaseRef}
          onClick={handleOpenLatestCase}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') handleOpenLatestCase();
          }}
          aria-label={t('Открыть крайнюю работу')}
        >
          {latestCaseCoverIsVideo ? (
            <video
              src={resolveUrl(latestCase.cover)}
              autoPlay
              muted
              loop
              playsInline
              aria-hidden="true"
            />
          ) : latestCaseCoverIsKinescope ? (
            <KinescopeCover src={latestCase.cover} title={t('Крайняя работа')} />
          ) : (
            <img
              src={resolveUrl(latestCase.cover)}
              alt={latestCase.alt || t('Крайняя работа')}
              loading="lazy"
            />
          )}
          {latestCase.logo && (
            <span className="sub-bigcase__logo">
              <img src={resolveUrl(latestCase.logo)} alt="" />
            </span>
          )}
          {latestCase.caption ? (
            <span className="sub-bigcase__caption-block">
              <span className="sub-bigcase__caption">{t(latestCase.caption)}</span>
              <span className="sub-bigcase__open">{t('Нажмите чтобы открыть')}</span>
            </span>
          ) : null}
        </Reveal>
      </section>

      {/* 4. Behance Cases (CMS-editable embed codes, no redundant footer caption) */}
      {behanceCases.length > 0 && (
        <section className="sub-section content sub-behance">
          <div className="sub-section__head sub-section__head--center">
            <span className="sub-eyebrow">{t('Подписывайтесь!')}</span>
            <Reveal as="h2" className="sub-heading">
              {t('Кейсы на Behance')}
            </Reveal>
          </div>

          <div className="sub-beh__grid">
            {behanceCases.map((item, i) => (
              <Reveal as="div" key={item.id} className="sub-beh__card" delay={i * 0.08}>
                <div className="sub-beh__frame">
                  <iframe
                    src={item.embedUrl}
                    allowFullScreen
                    loading="lazy"
                    frameBorder="0"
                    allow="clipboard-write"
                    referrerPolicy="strict-origin-when-cross-origin"
                    title={item.title}
                  />
                </div>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* 5. Identity Gallery */}
      <section className="sub-section sub-section--accent">
        <div className="content sub-narrow">
          <span className="sub-eyebrow">{t('Почему это работает')}</span>
          <Reveal as="h2" className="sub-heading">
            {cms.design.identityTitle || t('Айдентика')}
          </Reveal>
          <Reveal as="p" className="sub-lead" delay={0.08}>
            {cms.design.identityDescription ||
              t(
                'Работа над айдентикой бренда – это превращение абстрактных ценностей компании в мгновенно считываемый визуальный язык, который формирует доверие, отстраивает вас от конкурентов и создаёт устойчивую эмоциональную привязанность у аудитории. Решения, которые я закладываю в этот процесс, лежат значительно глубже эстетики: это осознанный выбор архетипа и характера бренда, стратегическое выстраивание цветовой и типографической системы, разработка гибких композиционных принципов, остающихся консистентными на любом носителе, – иными словами, это не только о картинке на логотипе, а целостная знаковая система, способная транслировать одну и ту же идею в жизни бренда.'
              )}
          </Reveal>
        </div>

        <FlowCarousel
          items={identityItems}
          variant="card"
          ariaLabel="Галерея айдентики"
          loading={Boolean(identityAlbumUrl) && identityAlbum.status === 'loading'}
          failed={Boolean(identityAlbumUrl) && identityAlbum.status === 'error'}
          errorHint={albumError}
        />
      </section>

      {/* 6. Infographic Gallery */}
      <section className="sub-section">
        <div className="content sub-narrow">
          <span className="sub-eyebrow">{t('Маркетплейсы / карточки товара')}</span>
          <Reveal as="h2" className="sub-heading">
            {cms.design.infographicTitle || t('Инфографика')}
          </Reveal>
          <Reveal as="p" className="sub-lead" delay={0.08}>
            {cms.design.infographicDescription ||
              t(
                'Я работаю как внутри готовых гайдлайнов и брендбуков, так и с нуля – создавая уникальный визуальный код, который легко разворачивается в полноценный фирменный стиль и позволяет мгновенно отличить ваш бренд от конкурентов. Анализ рынка я провожу не для копирования чужих решений, а для усиления вашего УТП – отвечая на вопросы покупателя ещё до того, как он нажмёт «заказать». Радикален в прозрачности: показываю товар коммерчески выигрышно, но без искажений в материалах и посадке, тем самым помогая бренду выстраивать доверие и оптимизировать логистику. Карточка – это лицо товара на витрине маркетплейса. Пользователь решает за две секунды, пролистнуть дальше или остановиться, – и моя задача – выиграть это решение для вас.'
              )}
          </Reveal>
        </div>

        <FlowCarousel
          items={infographicItems}
          variant="card"
          ariaLabel="Галерея инфографики"
          loading={albumLoading}
          failed={albumFailed}
          errorHint={albumError}
        />
      </section>

      {/* 6b. Custom galleries (managed in admin) */}
      {(cms.design.galleries || []).map((gal) => (
        <CustomGallerySection key={gal.id} gallery={gal} errorHint={albumError} />
      ))}

      {/* 7. Interactive 3D Invitation Showcase — restored original unrounded full-stage WebGL 3D card */}
      <section className="sub-section invitation-showcase" id="invitations">
        <div className="content sub-narrow">
          <span className="sub-eyebrow">{t('Цифровые и печатные форматы')}</span>
          <Reveal as="h2" className="sub-heading">
            {t('Пригласительные и визитки')}
          </Reveal>
          <Reveal as="p" className="sub-lead" delay={0.08}>
            {t(
              'Приглашение или визитка – это первое знакомство с событием или брендом. Я создаю дизайны, которые передают характер проекта и помогают запомнить его с первого взгляда: от печатных материалов до интерактивных цифровых решений. Продумываю не только визуальный стиль, но и сценарий взаимодействия, чтобы важная информация была понятной, а впечатление – цельным.'
            )}
          </Reveal>
        </div>

        <InvitationShowcase />
      </section>

      {/* 8. v2 Request Builder */}
      <RequestBuilder defaultTopic="Графика" />

      <Lightbox item={lightboxItem} onClose={() => setLightboxItem(null)} />

      <AnimatePresence>
        {articleOpen && (
          <ArticleModal
            card={{
              title: latestCase.caption || 'Крайняя работа',
              tag: 'Кейс 01',
              article:
                latestCase.article?.blocks?.length
                  ? latestCase.article
                  : {
                      blocks: [
                        {
                          type: 'images',
                          items: [{ id: 'latest-cover', src: resolveUrl(latestCase.cover || '') }],
                        },
                      ],
                    },
            }}
            onClose={() => setArticleOpen(false)}
          />
        )}
      </AnimatePresence>
      {bkaOpen && <BkaCaseModal onClose={() => setBkaOpen(false)} />}
    </div>
  );
}
