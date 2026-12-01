import React, { useEffect, useRef } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { useStillMode } from '../hooks/useA11y';

/**
 * Интерактивная иллюстрация «Миссия» — низ страницы /design.
 *
 * Сделана из макета дизайнера (assets/gfx/design-hero.jpg): это полутоновая
 * (halftone) картинка. Вместо статичной вставки рисуем её в WebGL: точки
 * растра «прогибаются» под курсор, вокруг него идёт круглая волна, при
 * клике — всплеск. В покое по картинке медленно ходит автономная орбита,
 * поэтому блок живой даже без наведения.
 *
 * Всё локально: ни одного лишнего запроса. Если WebGL недоступен, остаётся
 * обычный <img> — тот же кадр, просто без эффекта.
 */
const SRC = './assets/gfx/design-hero.jpg';

const FPS = 30; // 30 кадров хватает: движение медленное, а GPU-время вдвое меньше
const FRAME_MS = 1000 / FPS;

const VERT = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main(){ v_uv = a_pos * 0.5 + 0.5; gl_Position = vec4(a_pos, 0.0, 1.0); }
`;

const FRAG = `
// highp поддерживается не на всех мобильных GPU — деградируем до mediump.
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v_uv;
uniform sampler2D u_tex;
uniform vec2 u_res;      // размер полотна в пикселях
uniform vec2 u_texRes;   // размер картинки в пикселях
uniform vec2 u_cursor;   // курсор в uv (ось Y вверх)
uniform float u_time;
uniform float u_reach;   // радиус возмущения
uniform float u_pull;    // сила втягивания к курсору
uniform float u_burst;   // всплеск от клика, 1 -> 0
uniform float u_parallax; // мягкий сдвиг всей картинки за курсором

// Картинка вписывается в блок по «cover» — без искажений пропорций.
vec2 coverUv(vec2 uv) {
  float sa = u_res.x / u_res.y;
  float ta = u_texRes.x / u_texRes.y;
  vec2 s = vec2(1.0);
  if (sa > ta) s.y = ta / sa; else s.x = sa / ta;
  return (uv - 0.5) * s + 0.5;
}

void main() {
  float asp = u_res.x / u_res.y;
  // Работаем в «квадратных» координатах, чтобы круглая волна была круглой.
  vec2 q = vec2((v_uv.x - 0.5) * asp, v_uv.y - 0.5);
  vec2 c = vec2((u_cursor.x - 0.5) * asp, u_cursor.y - 0.5);

  float d = length(q - c);
  float reach = u_reach * (1.0 + u_burst * 0.55);
  float mask = 1.0 - smoothstep(reach * 0.35, reach, d);
  vec2 dir = d > 1e-5 ? (q - c) / d : vec2(0.0);
  vec2 tang = vec2(-dir.y, dir.x);

  // Волны: расходятся от курсора и затухают с расстоянием.
  float wave = sin(d * 26.0 - u_time * 1.9) * exp(-d * 2.4);
  // Полутоновые точки слегка втягиваются к курсору и закручиваются.
  vec2 offset = dir * wave * 0.035;
  offset += tang * (0.016 + u_burst * 0.09) * sin(u_time * 0.9 + d * 9.0) * exp(-d * 1.4);
  offset -= dir * (u_pull * 0.05 + u_burst * 0.05);
  q += offset * mask;
  q -= u_parallax * 0.010;

  vec2 uv = vec2(q.x / asp + 0.5, q.y + 0.5);
  vec2 iuv = coverUv(uv);
  // Изображение загружено без flipY, поэтому ось Y инвертируем здесь.
  vec2 tuv = vec2(iuv.x, 1.0 - iuv.y);
  vec2 ab = dir * 0.0016 * mask * vec2(1.0 / asp, 1.0);

  vec3 col;
  col.r = texture2D(u_tex, tuv + ab).r;
  col.g = texture2D(u_tex, tuv).g;
  col.b = texture2D(u_tex, tuv - ab).b;

  // Гребни волны подсвечиваем фирменным лаймом — очень аккуратно.
  float crest = smoothstep(0.45, 1.0, wave) * mask;
  col = mix(col, vec3(0.78, 1.0, 0.0), crest * 0.10);
  // Всплеск добавляет короткую засветку у курсора.
  col += vec3(0.78, 1.0, 0.0) * u_burst * mask * 0.05;

  gl_FragColor = vec4(col, 1.0);
}
`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(log || 'shader compile failed');
  }
  return shader;
}

function createProgram(gl) {
  const vs = compile(gl, gl.VERTEX_SHADER, VERT);
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program) || 'program link failed');
  }
  return program;
}

/**
 * Поднимает WebGL-сцену на канвасе. Возвращает управление или null,
 * если контекст/шейдеры не завелись (тогда остаётся обычная картинка).
 */
function mountArt(canvas, image, { still }) {
  const opts = {
    antialias: false,
    alpha: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
    powerPreference: 'low-power',
  };
  const gl = canvas.getContext('webgl2', opts) || canvas.getContext('webgl', opts);
  if (!gl) return null;

  let program;
  try {
    program = createProgram(gl);
  } catch (error) {
    console.warn('[lednique] mission art disabled:', error);
    return null;
  }

  const posLoc = gl.getAttribLocation(program, 'a_pos');
  const uni = {
    tex: gl.getUniformLocation(program, 'u_tex'),
    res: gl.getUniformLocation(program, 'u_res'),
    texRes: gl.getUniformLocation(program, 'u_texRes'),
    cursor: gl.getUniformLocation(program, 'u_cursor'),
    time: gl.getUniformLocation(program, 'u_time'),
    reach: gl.getUniformLocation(program, 'u_reach'),
    pull: gl.getUniformLocation(program, 'u_pull'),
    burst: gl.getUniformLocation(program, 'u_burst'),
    parallax: gl.getUniformLocation(program, 'u_parallax'),
  };

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW
  );

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  const texRes = [image.naturalWidth || image.width, image.naturalHeight || image.height];

  // Состояние взаимодействия.
  const state = {
    pointerX: 0.5,
    pointerY: 0.5,
    pointerActive: 0,
    target: { x: 0.5, y: 0.5 },
    orbit: 0,
    burst: 0,
    parallaxX: 0,
    parallaxY: 0,
  };

  let raf = 0;
  let last = 0;
  let visible = true;
  let pageVisible = !document.hidden;
  const start = performance.now();

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.round((rect.width || 1) * dpr));
    const h = Math.max(1, Math.round((rect.height || 1) * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  };

  const draw = (now) => {
    resize();
    const t = (now - start) / 1000;

    // Автономная орбита, когда курсора нет (или он ушёл с блока).
    state.orbit = t * 0.22;
    const orbitX = 0.5 + Math.cos(state.orbit) * 0.22;
    const orbitY = 0.5 + Math.sin(state.orbit * 0.8) * 0.13;

    const k = 1 - Math.pow(0.001, 1 / 60); // плавное сглаживание курсора
    const targetX = state.pointerActive > 0 ? state.pointerX : orbitX;
    const targetY = state.pointerActive > 0 ? state.pointerY : orbitY;
    state.target.x += (targetX - state.target.x) * k;
    state.target.y += (targetY - state.target.y) * k;
    state.burst = Math.max(0, state.burst - 0.012);
    state.parallaxX += ((state.target.x - 0.5) - state.parallaxX) * 0.05;
    state.parallaxY += ((state.target.y - 0.5) - state.parallaxY) * 0.05;

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(uni.tex, 0);
    gl.uniform2f(uni.res, canvas.width, canvas.height);
    gl.uniform2f(uni.texRes, texRes[0], texRes[1]);
    gl.uniform2f(uni.cursor, state.target.x, state.target.y);
    gl.uniform1f(uni.time, t);
    gl.uniform1f(uni.reach, 0.40);
    gl.uniform1f(uni.pull, 0.6 + state.pointerActive * 0.4);
    gl.uniform1f(uni.burst, state.burst);
    gl.uniform2f(uni.parallax, state.parallaxX, state.parallaxY);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    if (!visible || !pageVisible) return;
    if (now - last < FRAME_MS) return;
    last = now;
    draw(now);
  };

  resize();
  if (still) {
    // Упрощённый режим: один статичный кадр без анимации и без rAF.
    draw(performance.now());
  } else {
    raf = requestAnimationFrame(loop);
  }

  // ── события ──────────────────────────────────────────────────────────────
  const onMove = (event) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    state.pointerX = (event.clientX - rect.left) / rect.width;
    state.pointerY = 1 - (event.clientY - rect.top) / rect.height;
    state.pointerActive = 1;
  };
  const onLeave = () => {
    state.pointerActive = 0;
  };
  const onDown = (event) => {
    onMove(event);
    state.burst = 1;
  };
  const onVisibility = () => {
    pageVisible = !document.hidden;
  };

  const host = canvas.parentElement || canvas;
  host.addEventListener('pointermove', onMove, { passive: true });
  host.addEventListener('pointerdown', onDown, { passive: true });
  host.addEventListener('pointerleave', onLeave, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);

  let io = null;
  if (typeof IntersectionObserver !== 'undefined') {
    io = new IntersectionObserver(
      (entries) => {
        visible = entries.some((entry) => entry.isIntersecting);
      },
      { rootMargin: '200px' }
    );
    io.observe(canvas);
  }

  const ro =
    typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => {
          resize();
          if (still) draw(performance.now());
        })
      : null;
  ro?.observe(canvas);

  return () => {
    cancelAnimationFrame(raf);
    host.removeEventListener('pointermove', onMove);
    host.removeEventListener('pointerdown', onDown);
    host.removeEventListener('pointerleave', onLeave);
    document.removeEventListener('visibilitychange', onVisibility);
    io?.disconnect();
    ro?.disconnect();
    gl.deleteTexture(texture);
    gl.deleteBuffer(quad);
    gl.deleteProgram(program);
    const lose = gl.getExtension('WEBGL_lose_context');
    lose?.loseContext();
  };
}

export function MissionArt() {
  const { t } = useI18n();
  const still = useStillMode();
  const rootRef = useRef(null);
  const canvasRef = useRef(null);
  const imgRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const root = rootRef.current;
    if (!canvas || !root) return undefined;

    let disposed = false;
    let teardown = null;
    let observer = null;

    // Картинку берём из уже отрисованного <img>: он же страховка, если
    // WebGL не поднимется. Ждём готовности без лишнего сетевого запроса.
    const img = imgRef.current;
    const boot = () => {
      if (disposed || !img || !img.complete || !img.naturalWidth) return;
      teardown = mountArt(canvas, img, { still });
      if (teardown) root.dataset.art = 'on';
    };

    if (img) {
      if (img.complete && img.naturalWidth) {
        boot();
      } else {
        observer = () => boot();
        img.addEventListener('load', observer, { once: true });
      }
    }

    return () => {
      disposed = true;
      if (observer) img?.removeEventListener('load', observer);
      teardown?.();
      if (root.dataset.art) delete root.dataset.art;
    };
  }, [still]);

  return (
    <section className="mission" aria-labelledby="mission-title">
      <figure className="mission__art" ref={rootRef}>
        <img
          className="mission__img"
          ref={imgRef}
          src={SRC}
          alt={t('Полутоновая иллюстрация: металлические формы и блики')}
          loading="lazy"
          decoding="async"
          width={736}
          height={1400}
        />
        <canvas className="mission__canvas" ref={canvasRef} aria-hidden="true" />
        <div className="mission__veil" aria-hidden="true" />
        <figcaption className="mission__copy">
          <span className="sub-eyebrow">{t('Миссия')}</span>
          <h2 className="mission__quote" id="mission-title">
            {t(
              'Моя миссия — делать сложное понятным: находить визуальный язык, который работает на бизнес и остаётся в памяти людей.'
            )}
          </h2>
          <p className="mission__hint">{t('Проведите курсором по картинке')}</p>
        </figcaption>
      </figure>
    </section>
  );
}

export default MissionArt;
