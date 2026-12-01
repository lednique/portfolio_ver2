import React, { useEffect, useRef, useState } from 'react';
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

export function DesignPage() {
  const still = useStillMode();
  const { cms } = useCms();
  const { t } = useI18n();
  const [lightboxItem, setLightboxItem] = useState(null);
  const heroRef = useSubHeroMotion();
  const fishLayerRef = useRef(null);
  useFishFollow(fishLayerRef);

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
          style={{ backgroundImage: 'url(./assets/bg/bg_design.svg)' }}
        />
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
          {/* Розовые рыбки — group1-3.svg вокруг картинки. Смещаются от курсора
              (см. useEffect ниже), плюс лёгкое покачивание на CSS. */}
          <div className="sub-design-heroimg__fish-layer" ref={fishLayerRef} aria-hidden="true">
            <div className="pfish pfish--1">
              <img src="./assets/fish/group1.svg" alt="" loading="lazy" decoding="async" />
            </div>
            <div className="pfish pfish--2">
              <img src="./assets/fish/group2.svg" alt="" loading="lazy" decoding="async" />
            </div>
            <div className="pfish pfish--3">
              <img src="./assets/fish/group3.svg" alt="" loading="lazy" decoding="async" />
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
          src="./assets/fish/group4.svg"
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

      {/* 3. Case 01 — BKA Vertical (full page width, no rounded corners or shadows) */}
      <section className="sub-section sub-case">
        <div className="content sub-section__head">
          <span className="sub-eyebrow">{t('Кейс 01')}</span>
          <Reveal as="h2" className="sub-heading">
            {t('Крайняя работа')}
          </Reveal>
        </div>

        <Reveal
          as="button"
          type="button"
          className="sub-bigcase"
          onClick={() =>
            setLightboxItem({
              src: './assets/gfx/roll.jpg',
              alt: t('Кейс BKA Vertical – превью'),
              caption: t('Company rebranding — BKA Vertical (полный разбор)'),
            })
          }
          aria-label={t('Открыть превью кейса BKA Vertical')}
        >
          <img
            src="./assets/gfx/bka-banner.jpg"
            alt="Company rebranding – BKA Vertical"
            loading="lazy"
          />
          <span className="sub-bigcase__hint">{t('Открыть кейс целиком ↗')}</span>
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
          items={cms.design.identityGallery}
          variant="card"
          ariaLabel="Галерея айдентики"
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
          items={cms.design.infographicGallery}
          variant="card"
          ariaLabel="Галерея инфографики"
        />
      </section>

      {/* 6b. Custom galleries (managed in admin) */}
      {(cms.design.galleries || []).map((gal) => (
        <section className="sub-section" key={gal.id}>
          <div className="content sub-narrow">
            {gal.title && (
              <Reveal as="h2" className="sub-heading">
                {gal.title}
              </Reveal>
            )}
            {gal.description && (
              <Reveal as="p" className="sub-lead" delay={0.08}>
                {gal.description}
              </Reveal>
            )}
          </div>
          <FlowCarousel items={gal.items || []} variant="card" ariaLabel={gal.title || 'Галерея'} />
        </section>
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
    </div>
  );
}

/**
 * Рыбки следуют за курсором: слой плавно уезжает вслед за указателем и
 * возвращается в ноль, когда мышь уходит. Работает на transform, поэтому
 * считается на композиторе и не дёргает layout. При reduced-motion выключено.
 */
function useFishFollow(layerRef) {
  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return undefined;
    if (typeof window === 'undefined') return undefined;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (reduced?.matches) return undefined;

    const target = { x: 0, y: 0 };
    const current = { x: 0, y: 0 };
    let raf = 0;
    let running = false;

    const apply = () => {
      current.x += (target.x - current.x) * 0.12;
      current.y += (target.y - current.y) * 0.12;
      const fishes = layer.children;
      for (let i = 0; i < fishes.length; i += 1) {
        // Разная глубина: дальние рыбки идут за курсором сильнее.
        const depth = 0.6 + i * 0.35;
        fishes[i].style.setProperty('--fx', `${(current.x * depth).toFixed(2)}px`);
        fishes[i].style.setProperty('--fy', `${(current.y * depth).toFixed(2)}px`);
      }
      if (Math.abs(target.x - current.x) > 0.4 || Math.abs(target.y - current.y) > 0.4) {
        raf = window.requestAnimationFrame(apply);
      } else {
        running = false;
      }
    };

    const start = () => {
      if (running) return;
      running = true;
      raf = window.requestAnimationFrame(apply);
    };

    const onMove = (event) => {
      const rect = layer.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = (event.clientX - rect.left) / rect.width - 0.5;
      const ny = (event.clientY - rect.top) / rect.height - 0.5;
      // ±26 px по горизонтали, ±14 px по вертикали — «живая» стая.
      target.x = Math.max(-1, Math.min(1, nx * 2)) * 26;
      target.y = Math.max(-1, Math.min(1, ny * 2)) * 14;
      start();
    };
    const onLeave = () => {
      target.x = 0;
      target.y = 0;
      start();
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('blur', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('blur', onLeave);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [layerRef]);
}
