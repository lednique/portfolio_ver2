import React, { useEffect, useRef } from 'react';
import { useStillMode } from '../hooks/useA11y';

/**
 * Картинка, разобранная на частицы (квадратная полутоновая сетка).
 *
 * Референс — иллюстрация в блоке «Миссия» на disrupt.builders: чёрный фон,
 * плотная сетка мелких квадратов, яркость пикселя задаёт размер и плотность
 * точки, на краях точки «рассыпаются» и редеют.
 *
 * Здесь это не картинка и не спрайты: изображение читается в пиксели, из них
 * собирается сетка частиц, и каждый кадр рисуется одним WebGL-проходом
 * (gl.POINTS, квадратная точка — родная форма point sprite).
 *
 * Ключевое: частицы строятся в координатах КОНТЕЙНЕРА. При ресайзе сетка
 * пересобирается заново, поэтому частицы всегда лежат ровно по картинке —
 * ровно как вёл себя прежний <img> с object-fit: cover. Ничего не растянуто
 * и не обрезано иначе, чем было.
 *
 * Надёжность: под канвасом всегда лежит обычный <img> с той же картинкой.
 * Нет WebGL / не прочитались пиксели / упал шейдер — остаётся картинка,
 * блок никогда не пустеет.
 */
const DEFAULT_SRC = './assets/gfx/design-hero.jpg';

const TARGET_PITCH = 5; // шаг сетки в CSS px: как на референсе
const MIN_PITCH = 4;
const MAX_PARTICLES = 45000;
const MIN_LUMA = 0.02; // почти чёрный фон не занимаем частицами
const SAMPLE_WIDTH = 900; // во сколько px ужимаем источник для выборки
const FPS = 40;
const FRAME_MS = 1000 / FPS;

const VERT = `
attribute vec2 a_pos;      // позиция в координатах контейнера (0..1)
attribute float a_energy;  // яркость пикселя под этой точкой
attribute float a_rand;    // индивидуальный сдвиг фазы

uniform vec2 u_asp;        // аспект контейнера (для круглых возмущений)
uniform vec2 u_cursor;     // курсор в координатах контейнера
uniform float u_time;
uniform float u_enter;     // 0 → 1: сборка картинки
uniform float u_burst;     // импульс от клика
uniform float u_size;      // базовый размер частицы в px (pitch * DPR)
uniform float u_still;     // 1 = упрощённый режим

varying float v_alpha;

void main(){
  vec2 uv = a_pos;

  // ── спокойное «дыхание»: каждая точка живёт со своей фазой ───────────────
  float drift = u_still > 0.5 ? 0.0 : 1.0;
  uv += vec2(
    sin(u_time * 0.55 + a_rand * 6.2831),
    cos(u_time * 0.42 + a_rand * 4.1123)
  ) * 0.0009 * drift;

  // ── сборка из разброса при появлении ────────────────────────────────────
  float delay = a_rand * 0.5;
  float k = clamp((u_enter - delay) / max(0.0001, 1.0 - delay), 0.0, 1.0);
  k = mix(1.0, k, 1.0 - u_still);
  k = k * k * (3.0 - 2.0 * k);
  vec2 scatter = vec2(
    fract(a_rand * 13.7) - 0.5,
    fract(a_rand * 7.3) - 0.5
  ) * 1.4;
  uv = mix(0.5 + scatter, uv, k);

  // ── курсор: отталкивание и подсветка ────────────────────────────────────
  vec2 d = (uv - u_cursor) * u_asp;
  float dist = length(d) + 1e-5;
  float push = smoothstep(0.26, 0.0, dist) * (0.012 + u_burst * 0.10);
  uv += (d / dist) * push / u_asp;

  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);

  // Яркие пиксели — крупные плотные квадраты, тёмные — мелкая редкая крупа.
  float size = u_size * mix(0.42, 1.05, a_energy) * (1.0 + push * 16.0 * drift);
  gl_PointSize = max(1.0, size);
  v_alpha = a_energy * mix(0.30, 1.0, a_energy) * (0.25 + 0.75 * k);
  v_alpha *= 1.0 + smoothstep(0.22, 0.0, dist) * 0.45 * (0.4 + u_burst);
}
`;

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying float v_alpha;

void main(){
  // Квадратная точка: почти без скругления, как полутоновая сетка на референсе.
  vec2 q = abs(gl_PointCoord - 0.5);
  float edge = smoothstep(0.5, 0.42, max(q.x, q.y));
  float a = clamp(v_alpha, 0.0, 1.0) * edge;
  if (a <= 0.002) discard;
  // Премультиплицированная альфа: белый цвет, домноженный на прозрачность.
  gl_FragColor = vec4(a, a, a, a);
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

function buildProgram(gl) {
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

/** Один раз ужимаем источник и держим его пиксели в памяти. */
function prepareSource(image) {
  const iw = image.naturalWidth || image.width;
  const ih = image.naturalHeight || image.height;
  if (!iw || !ih) return null;
  const scale = Math.min(1, SAMPLE_WIDTH / iw);
  const w = Math.max(1, Math.round(iw * scale));
  const h = Math.max(1, Math.round(ih * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(image, 0, 0, w, h);
  let data;
  try {
    data = ctx.getImageData(0, 0, w, h).data;
  } catch (error) {
    console.warn('[lednique] particle art: image is not readable', error);
    return null;
  }
  return { w, h, data };
}

/**
 * Сетка частиц под текущий размер контейнера.
 * u/v считаем в координатах контейнера, картинку вписываем по «cover» —
 * точно так же, как её показывал <img> с object-fit: cover.
 */
function buildGrid(source, cssW, cssH, pitch) {
  const cols = Math.max(1, Math.ceil(cssW / pitch));
  const rows = Math.max(1, Math.ceil(cssH / pitch));

  const sa = cssW / Math.max(1, cssH);
  const ta = source.w / Math.max(1, source.h);
  let sx = 1;
  let sy = 1;
  if (sa > ta) sy = ta / sa;
  else sx = sa / ta;

  const pos = [];
  const energy = [];
  const rand = [];

  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      // Центр ячейки; немного джиттера, чтобы сетка не выглядела машинной.
      const jx = (Math.random() - 0.5) * 0.35;
      const jy = (Math.random() - 0.5) * 0.35;
      const u = (x + 0.5 + jx) / cols;
      const vUp = 1 - (y + 0.5 + jy) / rows;

      const iu = (u - 0.5) * sx + 0.5;
      const iv = (vUp - 0.5) * sy + 0.5;
      if (iu < 0 || iu > 1 || iv < 0 || iv > 1) continue;

      const px = Math.min(source.w - 1, Math.max(0, Math.round(iu * (source.w - 1))));
      const py = Math.min(source.h - 1, Math.max(0, Math.round((1 - iv) * (source.h - 1))));
      const i = (py * source.w + px) * 4;
      const lum =
        (source.data[i] * 0.299 + source.data[i + 1] * 0.587 + source.data[i + 2] * 0.114) / 255;
      if (lum <= MIN_LUMA) continue;

      pos.push(u, vUp);
      energy.push(Math.min(1, Math.pow(lum, 0.72)));
      rand.push(Math.random());
    }
  }

  if (!pos.length) return null;
  return {
    pos: new Float32Array(pos),
    energy: new Float32Array(energy),
    rand: new Float32Array(rand),
    count: energy.length,
  };
}

function mountParticles(canvas, image, { still }) {
  const opts = {
    antialias: false,
    alpha: true,
    depth: false,
    stencil: false,
    premultipliedAlpha: true,
    powerPreference: 'low-power',
  };
  const gl = canvas.getContext('webgl2', opts) || canvas.getContext('webgl', opts);
  if (!gl) return null;

  const source = prepareSource(image);
  if (!source) return null;

  let program;
  try {
    program = buildProgram(gl);
  } catch (error) {
    console.warn('[lednique] particle art disabled:', error);
    return null;
  }

  const aPos = gl.getAttribLocation(program, 'a_pos');
  const aEnergy = gl.getAttribLocation(program, 'a_energy');
  const aRand = gl.getAttribLocation(program, 'a_rand');
  const uni = {
    asp: gl.getUniformLocation(program, 'u_asp'),
    cursor: gl.getUniformLocation(program, 'u_cursor'),
    time: gl.getUniformLocation(program, 'u_time'),
    enter: gl.getUniformLocation(program, 'u_enter'),
    burst: gl.getUniformLocation(program, 'u_burst'),
    size: gl.getUniformLocation(program, 'u_size'),
    still: gl.getUniformLocation(program, 'u_still'),
  };

  const bufPos = gl.createBuffer();
  const bufEnergy = gl.createBuffer();
  const bufRand = gl.createBuffer();

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const state = {
    count: 0,
    pitch: TARGET_PITCH,
    cssW: 0,
    cssH: 0,
    dpr: 1,
    pointerX: 0.5,
    pointerY: 0.5,
    active: 0,
    cursorX: 0.5,
    cursorY: 0.5,
    burst: 0,
    enter: 0,
  };

  let raf = 0;
  let last = 0;
  let visible = true;
  let pageVisible = !document.hidden;
  const start = performance.now();

  /** Пересобираем сетку под фактический размер блока (как object-fit: cover). */
  const rebuild = () => {
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(1, Math.round(rect.width || 1));
    const cssH = Math.max(1, Math.round(rect.height || 1));
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    // Шаг сетки растёт, только если частиц иначе было бы слишком много.
    let pitch = TARGET_PITCH;
    while ((cssW / pitch) * (cssH / pitch) > MAX_PARTICLES && pitch < 24) {
      pitch += 0.5;
    }
    pitch = Math.max(MIN_PITCH, pitch);

    const same =
      state.count > 0 && pitch === state.pitch && cssW === state.cssW && cssH === state.cssH;
    if (same) return;

    const grid = buildGrid(source, cssW, cssH, pitch);
    if (!grid) {
      state.count = 0;
      return;
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, bufPos);
    gl.bufferData(gl.ARRAY_BUFFER, grid.pos, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufEnergy);
    gl.bufferData(gl.ARRAY_BUFFER, grid.energy, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufRand);
    gl.bufferData(gl.ARRAY_BUFFER, grid.rand, gl.STATIC_DRAW);

    state.count = grid.count;
    state.pitch = pitch;
    state.cssW = cssW;
    state.cssH = cssH;
    state.dpr = dpr;

    const pw = Math.max(1, Math.round(cssW * dpr));
    const ph = Math.max(1, Math.round(cssH * dpr));
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
  };

  const draw = (now) => {
    rebuild();
    if (!state.count) return;
    const t = (now - start) / 1000;
    const k = 1 - Math.pow(0.002, 1 / 60);
    state.enter = Math.min(1, state.enter + 0.014);
    state.burst = Math.max(0, state.burst - 0.02);

    // Без курсора частицы «дышат» вокруг медленно плывущей точки.
    const orbitX = 0.5 + Math.cos(t * 0.28) * 0.3;
    const orbitY = 0.5 + Math.sin(t * 0.22) * 0.18;
    const tx = state.active > 0 ? state.pointerX : orbitX;
    const ty = state.active > 0 ? state.pointerY : orbitY;
    state.cursorX += (tx - state.cursorX) * k;
    state.cursorY += (ty - state.cursorY) * k;

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program);

    gl.bindBuffer(gl.ARRAY_BUFFER, bufPos);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufEnergy);
    gl.enableVertexAttribArray(aEnergy);
    gl.vertexAttribPointer(aEnergy, 1, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufRand);
    gl.enableVertexAttribArray(aRand);
    gl.vertexAttribPointer(aRand, 1, gl.FLOAT, false, 0, 0);

    const cssW = state.cssW || 1;
    const cssH = state.cssH || 1;
    gl.uniform2f(uni.asp, cssW / cssH, 1);
    gl.uniform2f(uni.cursor, state.cursorX, state.cursorY);
    gl.uniform1f(uni.time, t);
    gl.uniform1f(uni.enter, still ? 1 : state.enter);
    gl.uniform1f(uni.burst, still ? 0 : state.burst);
    gl.uniform1f(uni.size, state.pitch * state.dpr);
    gl.uniform1f(uni.still, still ? 1 : 0);
    gl.drawArrays(gl.POINTS, 0, state.count);
  };

  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    if (!visible || !pageVisible) return;
    if (now - last < FRAME_MS) return;
    last = now;
    draw(now);
  };

  rebuild();
  if (still) {
    state.enter = 1;
    draw(performance.now());
  } else {
    raf = requestAnimationFrame(loop);
  }

  const onMove = (event) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    state.pointerX = (event.clientX - rect.left) / rect.width;
    state.pointerY = 1 - (event.clientY - rect.top) / rect.height;
    state.active = 1;
  };
  const onLeave = () => {
    state.active = 0;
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
      { rootMargin: '150px' }
    );
    io.observe(canvas);
  }

  const ro =
    typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => {
          rebuild();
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
    gl.deleteBuffer(bufPos);
    gl.deleteBuffer(bufEnergy);
    gl.deleteBuffer(bufRand);
    gl.deleteProgram(program);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  };
}

export function ParticleArt({
  src = DEFAULT_SRC,
  className = '',
  alt = '',
  width = 1400,
  height = 736,
  eager = false,
}) {
  const still = useStillMode();
  const rootRef = useRef(null);
  const canvasRef = useRef(null);
  const imgRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    const root = rootRef.current;
    if (!canvas || !img || !root) return undefined;

    let disposed = false;
    let teardown = null;

    const boot = () => {
      if (disposed || !img.complete || !img.naturalWidth) return;
      teardown?.();
      teardown = mountParticles(canvas, img, { still });
      if (teardown) root.dataset.particles = 'on';
    };

    if (img.complete && img.naturalWidth) {
      boot();
    } else {
      img.addEventListener('load', boot, { once: true });
    }

    return () => {
      disposed = true;
      img.removeEventListener('load', boot);
      teardown?.();
      if (root.dataset.particles) delete root.dataset.particles;
    };
  }, [src, still]);

  return (
    <div className={`particle-art ${className}`.trim()} ref={rootRef}>
      <img
        className="particle-art__img"
        ref={imgRef}
        src={src}
        alt={alt}
        width={width}
        height={height}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
      />
      <canvas className="particle-art__canvas" ref={canvasRef} aria-hidden="true" />
    </div>
  );
}

export default ParticleArt;
