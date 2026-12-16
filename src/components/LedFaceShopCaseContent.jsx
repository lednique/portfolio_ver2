import React, { useEffect, useRef } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { Reveal } from './Reveal';
import { LedFaceShopGallery } from './LedFaceShopGallery';
import { LFS_ASSETS } from '../data/ledFaceshopAssets';
import { useRouter } from '../router';

/**
 * Represent-видео кейса: проигрывается сразу при открытии кейса и замирает
 * на последнем кадре. Если пользователь отскроллил его полностью из вида
 * и вернулся — проигрывается снова.
 */
function LfsRepresentVideo() {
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
          // возврат после полного выхода — проиграть заново с нуля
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
      src={LFS_ASSETS.video}
      autoPlay
      muted
      playsInline
      preload="auto"
      aria-label="LED FaceShop — анимация"
    />
  );
}

/**
 * Видео по центру страницы (iPad): играет, когда находится в центральной
 * полосе вьюпорта; ушло из полосы — пауза и сброс, вернулось — сначала.
 */
function LfsCenterVideo({ src, label }) {
  const ref = useRef(null);

  useEffect(() => {
    const v = ref.current;
    if (!v) return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        const r = entries[0]?.boundingClientRect ?? {};
        const vh = window.innerHeight || 1;
        // Играем, пока виден хоть один пиксель; сброс — только когда видео
        // полностью покинуло контейнер/экран.
        const visible = r.top !== undefined && r.top < vh && r.bottom > 0;
        if (visible) {
          if (v.paused) v.play().catch(() => {});
        } else {
          v.pause();
          v.currentTime = 0;
        }
      },
      { root: null, rootMargin: '0px 0px 0px 0px', threshold: [0, 0.02] }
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
      playsInline
      preload="auto"
      aria-label={label}
    />
  );
}

/**
 * LED FaceShop — содержимое кейса: видео (represent) → галерея → текст 01–07
 * из черновика автора. Используется в оверлее-«боксе» (как резюме) и на
 * прямом маршруте #/led-faceshop.
 */
export function LedFaceShopCaseContent({ onCloseProp } = {}) {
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

  const { navigate } = useRouter();

  return (
    <>
      {/* Represent-анимация (видео): 1 проигрыш, стоп на последнем кадре */}
      <section className="lfs-video-wrap">
        <LfsRepresentVideo />
        <div className="lfs-video-title">
          <h2 className="h2">{tt('LED FaceShop for Procreate')}</h2>
          <p className="lfs-video-sub">{tt('3D Face Chart Collection')}</p>
        </div>
      </section>

      {/* Интерактивная галерея: 5 персонажей, во всю ширину бокса */}
      <section className="lfs-stage">
        <LedFaceShopGallery />
      </section>

      {/* ── Текст кейса ── */}
      <article className="lfs-article">
        <Reveal as="p" className="lfs-eyebrow" immediate>
          {tt('01 / Hero')}
        </Reveal>
        <Reveal as="h2" className="h2" stagger={0.05}>
          {tt('Flat is over.')}
        </Reveal>
        <Reveal as="p" className="lfs-question" delay={0.1}>
          {tt('What if your canvas had cheekbones?')}
        </Reveal>
        <Reveal as="p" className="lfs-lead" delay={0.18}>
          {tt(
            'The first 3D face chart collection for Procreate built for the way creators actually work. High-resolution skin textures. Anatomical lip and brow precision.'
          )}
        </Reveal>
        <Reveal as="p" className="lfs-lead lfs-lead--strong" delay={0.26}>
          {tt('No artifacts. No plastic look. Just a canvas that feels alive.')}
        </Reveal>

        {/* iPad-видео: играет, когда в центре страницы; скролл назад — повтор */}
        <Reveal as="div" className="lfs-video-wrap lfs-video-wrap--pad" delay={0.1}>
          <LfsCenterVideo src={LFS_ASSETS.ipadVideo} label="LED FaceShop — iPad" />
        </Reveal>

        <Reveal as="p" className="lfs-eyebrow" stagger={0.05}>
          {tt('02 / Context & Challenge')}
        </Reveal>
        <Reveal as="h3" className="lfs-h3">
          {tt('The Industry Bottleneck')}
        </Reveal>
        <Reveal as="p" className="lfs-body" delay={0.08}>
          {tt(
            'For decades, makeup artists have been trapped on flat sheets of paper and basic 2D digital templates. But faces are spatial, dynamic, and light-reactive. Traditional face charts fail to communicate how pigment bends over real bone structure, how lighting interacts with gloss, or how textures stretch across shifting facial anatomy.'
          )}
        </Reveal>
        <Reveal as="h3" className="lfs-h3">
          {tt('The Spatial Solution')}
        </Reveal>
        <Reveal as="p" className="lfs-body" delay={0.08}>
          {tt(
            'LED FaceShop bridges digital visualization and physical reality. It provides a tactile, hyper-realistic 3D skin canvas directly inside Procreate, allowing artists to prototype, iterate, and lock in concepts before touching a real client’s face.'
          )}
        </Reveal>
        <Reveal as="p" className="lfs-body lfs-body--accent" delay={0.16}>
          {tt(
            'Essential for: concert tours, commercial sets, runway tests, and beauty lookbooks where every concept must be approved with 100% visual fidelity before stepping onto set.'
          )}
        </Reveal>

        <Reveal as="div" className="lfs-cta" delay={0.12}>
          <button
            type="button"
            className="lfs-links__btn lfs-links__btn--lime"
            onClick={() => {
              onCloseProp?.();
              navigate('/design');
              // Конструктор заявки ниже первого экрана — подводим к нему.
              setTimeout(() => {
                document.querySelector('.builder')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }, 350);
            }}
          >
            {tt('Сделать свой кастомный face chart')}
          </button>
        </Reveal>

        <Reveal as="p" className="lfs-eyebrow" stagger={0.05}>
          {tt('03 / The Lineup: Drop 1.0')}
        </Reveal>
        <Reveal as="h3" className="lfs-h3">
          {tt('Diversity in Bone Structure and Tone')}
        </Reveal>
        <Reveal as="p" className="lfs-body" delay={0.08}>
          {tt(
            'Drop 1.0 delivers five meticulously sculpted anatomical types, covering varied facial planes, age markers, and undertones to test looks across a spectrum of real-world skin tones and lighting setups.'
          )}
        </Reveal>
        <div className="lfs-lineup lfs-lineup--chars">
          {[
            ['01 / Daze', 'Editorial edge, sharp cheekbones, high-contrast features, and piercing accents.'],
            ['02 / August', 'Natural male anatomy, raw skin texture, authentic micro-pores, and jawline character.'],
            ['03 / Skada', 'Deep rich tone, warm undertones, sculpted orbital space, and high-specular skin response.'],
            ['04 / Peo', 'Expressive features and versatile structure designed for experimental, graphic line work.'],
            ['05 / Luiza', 'Mature anatomy, delicate facial planes, authentic skin folds, and realistic elasticity.'],
          ].map(([name, text], i) => (
            <Reveal key={name} as="div" className="lfs-lineup__item" delay={0.06 * i} stagger={0.02}>
              {LFS_ASSETS.portraits[name] && (
                <img className="lfs-lineup__portrait" src={LFS_ASSETS.portraits[name]} alt={name} loading="lazy" draggable={false} />
              )}
              <span className="lfs-lineup__name">{tt(name)}</span>
              <p className="lfs-body">{tt(text)}</p>
            </Reveal>
          ))}
        </div>

        <Reveal as="p" className="lfs-eyebrow" stagger={0.05}>
          {tt('04 / Technical Deep Dive')}
        </Reveal>
        <Reveal as="h2" className="h2">
          {tt('Flawless geometry. No plastic look.')}
        </Reveal>
        {[
          ['01. Quad-Dominant Topology', 'Sculpted and retopologized from scratch in Blender 3D. The optimized quad mesh eliminates artifacts, pinching, and texture stretching, ensuring butter-smooth brush strokes across complex curves like eyelids and lips.'],
          ['02. UHD Micro-Texturing', 'Ultra-high-definition texture maps capture real human skin behavior: micro-pores, natural dryness, lip grain, and individual hair follicles. Maintains crisp resolution even at 400% zoom on Retina displays.'],
          ['03. Multi-Layer ORM Architecture', 'Integrated Ambient Occlusion, Roughness, and Metallic layers react dynamically to Procreate’s native lighting engine. Highlighter glitters, wet-look glosses, and matte foundations behave exactly as they do in physical life.'],
        ].map(([title, text], i) => (
          <Reveal key={title} as="div" delay={0.08 * i} stagger={0.03}>
            <h3 className="lfs-h3">{tt(title)}</h3>
            <p className="lfs-body">{tt(text)}</p>
          </Reveal>
        ))}

        <Reveal as="p" className="lfs-eyebrow" stagger={0.05}>
          {tt('05 / User Experience')}
        </Reveal>
        <Reveal as="h2" className="h2">
          {tt('Open → Grab the brush → Create.')}
        </Reveal>
        <div className="lfs-lineup">
          {[
            ['Native .procreate format', 'No OBJ/USDZ converting. No manual texture relinking.'],
            ['Zero setup time', 'Opens with pre-configured lighting rigs, multi-channel layers, and PBR materials ready to go.'],
            ['Optimized performance', 'Smooth painting experience without frame drops or thermal throttling on Apple Silicon iPads.'],
          ].map(([name, text], i) => (
            <Reveal key={name} as="div" className="lfs-lineup__item" delay={0.06 * i} stagger={0.02}>
              <span className="lfs-lineup__name">{tt(name)}</span>
              <p className="lfs-body">{tt(text)}</p>
            </Reveal>
          ))}
        </div>

        <Reveal as="p" className="lfs-eyebrow" stagger={0.05}>
          {tt('06 / AR Integration')}
        </Reveal>
        <Reveal as="h2" className="h2">
          {tt('UV-mapped directly to Lens Studio')}
        </Reveal>
        <Reveal as="p" className="lfs-body" delay={0.08}>
          {tt('The face mesh shares the identical UV unwrapping layout of Lens Studio’s built-in face mesh.')}
        </Reveal>
        <ol className="lfs-steps">
          <Reveal as="li" delay={0.1}>
            <strong>{tt('Paint')}</strong> {tt('your makeup concept directly in Procreate.')}
          </Reveal>
          <Reveal as="li" delay={0.18}>
            <strong>{tt('Export')}</strong> {tt('the texture maps.')}
          </Reveal>
          <Reveal as="li" delay={0.26}>
            <strong>{tt('Drop')}</strong> {tt('them straight into your Lens Studio or AR filter workflow.')}
          </Reveal>
        </ol>
        <Reveal as="p" className="lfs-body lfs-body--accent" delay={0.3}>
          {tt(
            'Routine manual alignment? Completely eliminated. Transfer textures directly from sketch to live face-tracking with zero guesswork.'
          )}
        </Reveal>

        <Reveal as="div" className="lfs-outro" stagger={0.05}>
          <h2 className="h2">{tt('LED FaceShop — Collection 1.0')}</h2>
          <p className="lfs-question">{tt('Available worldwide now')}</p>
          <div className="lfs-links">
            <a
              className="lfs-links__btn lfs-links__btn--lime"
              href="https://boosty.to/lednique/showcase"
              target="_blank"
              rel="noopener noreferrer"
            >
              {tt('Boosty — discounted')}
            </a>
            <a
              className="lfs-links__btn"
              href="https://www.shop.lednique.ru/l/faceshop?layout=profile"
              target="_blank"
              rel="noopener noreferrer"
            >
              Gumroad
            </a>
          </div>
        </Reveal>
      </article>
    </>
  );
}
