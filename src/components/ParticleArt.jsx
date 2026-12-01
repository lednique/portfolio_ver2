import React, { useEffect, useRef } from 'react';
import { useStillMode } from '../hooks/useA11y';
import { DATA, GRID, PALETTE } from '../data/designParticles';

/**
 * Иллюстрация hero /design: цветная картинка, разобранная на частицы.
 *
 * Картинка в проекте отсутствует — она переведена в код (src/data/designParticles.js):
 * сетка 200×113, у каждой ячейки свой цвет из палитры и прозрачность.
 * Прозрачные участки исходника — это просто отсутствующие ячейки, поэтому фон
 * остаётся реально прозрачным, а не залитым чёрным.
 *
 * Рисуется одним WebGL-проходом (gl.POINTS). Что важно в поведении:
 *
 *  1. Сетка привязана к КОНТЕЙНЕРУ: при любом размере блок показывает всю
 *     картинку целиком (как object-fit: contain для прежнего <img>), ничего
 *     не обрезается и не растягивается. Позиции считаются в шейдере от uv,
 *     поэтому ресайз не требует пересборки данных.
 *  2. Рисунок — пиксельный растр: размер точки зависит от яркости (чем
 *     темнее пиксель, тем он меньше), между точками остаётся зазор.
 *  3. Курсор работает как линза: рядом с указателем точки выталкиваются и
 *     закручиваются, остальная сетка стоит на месте.
 *  4. ~5% частиц отлетают от картинки и медленно дрейфуют — картинка
 *     выглядит слегка разобранной.
 *
 * Упрощённый режим (data-a11y / prefers-reduced-motion): один статичный кадр.
 */

const PITCH_DESKTOP = 7; // CSS px между частицами в исходном макете (1400 px)
const PITCH_MIN = 4.5;
const PITCH_MAX = 11;

const VERT = `
attribute vec2 a_uv;       // место в сетке (0..1)
attribute float a_alpha;   // прозрачность исходника
attribute vec3 a_color;    // цвет пикселя исходника (из палитры)
attribute float a_seed;    // индивидуальная фаза/направление частицы

uniform vec2 u_box;        // размер блока в CSS px
uniform vec2 u_data;       // пропорции данных: (w/h, 1)
uniform float u_pitch;     // шаг частиц в CSS px
uniform vec2 u_cursor;     // курсор в координатах блока (0..1)
uniform float u_time;
uniform float u_burst;     // 1 после клика: толчок сильнее
uniform float u_still;     // упрощённый режим (a11y)
uniform float u_dpr;
uniform float u_pointer;   // плавное включение поля курсора
uniform float u_maxPt;     // предел gl_PointSize на этом драйвере

varying float v_alpha;
varying vec3 v_color;

void main(){
  // ── 1. Картинка целиком внутри блока (contain), без искажений ────────────
  // Позиции считаем в пикселях блока, но БЕЗ деления на u_box: так размер
  // точки и смещение живут в одной (пиксельной) системе координат.
  float boxAsp = u_box.x / max(1.0, u_box.y);
  float dataAsp = u_data.x;
  vec2 scale = vec2(1.0);
  if (boxAsp > dataAsp) scale.x = dataAsp / boxAsp;
  else scale.y = boxAsp / dataAsp;

  vec2 px = (a_uv - 0.5) * scale * u_box;        // px от центра блока
  vec2 asp = vec2(max(1.0, boxAsp), 1.0);        // поправка на пропорции

  float alive = 1.0 - u_still;

  // ── 2. Искривление от курсора (линза) ────────────────────────────────────
  // ВАЖНО: всё в пикселях. Раньше радиус поля остался в долях единицы, и при
  // dist в сотнях пикселей exp(-d*d/0.045) был нулём — линза не работала.
  vec2 cpx = (u_cursor - 0.5) * scale * u_box;   // курсор в тех же px
  vec2 d = (px - cpx) / asp;
  float dist = length(d);
  float radius = u_box.y * 0.42;                 // ~0.42 высоты кадра
  float t = dist / max(radius, 1e-4);
  float field = exp(-t * t);                     // 1 под курсором, 0 на краю
  vec2 dir = d / max(dist, 1e-4);
  vec2 tangent = vec2(-dir.y, dir.x);
  float push = (0.085 + 0.070 * u_burst) * field * u_pointer * u_box.y;
  float swirl = (0.045 + 0.035 * u_burst) * field * u_pointer * u_box.y;
  px += (dir * push + tangent * swirl) * asp;

  // ── 3. Отлетевшие частицы ────────────────────────────────────────────────
  // ~5% точек живут отдельно от картинки: отлёт, медленный дрейф, пульсация.
  float settle = mix(1.0, u_still, 0.65);
  float flier = step(0.950, a_seed);
  vec2 flyDir = vec2(fract(a_seed * 37.13) - 0.5, fract(a_seed * 91.70) - 0.5);
  flyDir = normalize(flyDir + 1e-4);
  float flyDist = 0.035 + 0.130 * fract(a_seed * 53.10);
  float flyBreath = 1.0 + 0.30 * sin(u_time * 0.7 + a_seed * 6.2831);
  px += flyDir * flyDist * flyBreath * flier * u_box.y * settle;
  px += flyDir * flier * u_burst * 0.10 * u_box.y;

  gl_Position = vec4(px / (0.5 * u_box), 0.0, 1.0);

  v_color = a_color;
  v_alpha = a_alpha;

  // ── 4. Размер пикселя: чем темнее, тем меньше ─────────────────────────────
  // Светлые пиксели занимают почти всю ячейку, тёмные — маленькие квадраты,
  // поэтому между ними остаётся зазор и рисунок читается сеткой.
  float lum = dot(a_color, vec3(0.299, 0.587, 0.114));
  float bright = smoothstep(0.03, 0.80, lum);
  float sizeK = mix(0.45, 0.98, bright);
  sizeK *= mix(0.85, 1.0, clamp(a_alpha * 1.2, 0.0, 1.0));

  // Зазор ~1 CSS px: «малюсенькое» пространство, а не крупная сетка.
  float gap = min(1.0, u_pitch * 0.16) * u_dpr;
  float cell = max(1.0, u_pitch * u_dpr - gap);
  float flierK = mix(1.0, 0.85 + 0.30 * fract(a_seed * 17.3), flier);
  gl_PointSize = clamp(cell * sizeK * flierK, 1.0, u_maxPt);
}
`;

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying float v_alpha;
varying vec3 v_color;

void main(){
  // Квадрат почти без сглаживания: это пиксель растра, а не шарик.
  vec2 q = abs(gl_PointCoord - 0.5);
  float edge = smoothstep(0.5, 0.47, max(q.x, q.y));
  float a = clamp(v_alpha, 0.0, 1.0) * edge;
  if (a <= 0.004) discard;
  gl_FragColor = vec4(v_color * a, a);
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

/** 'abcdef' → [0xab, 0xcd, 0xef] */
function hexToRgb(hex) {
  return [
    parseInt(hex.slice(1, 3), 16) / 255,
    parseInt(hex.slice(3, 5), 16) / 255,
    parseInt(hex.slice(5, 7), 16) / 255,
  ];
}

/**
 * Раскодируем DATA один раз: тройки [skip, colorIndex, alpha].
 * Позиций в данных нет — они восстанавливаются из сетки, экономия 2/3 объёма.
 */
let decoded = null;
function decode() {
  if (decoded) return decoded;
  const raw = atob(DATA);
  const n = Math.floor(raw.length / 3);
  const uv = new Float32Array(n * 2);
  const alpha = new Float32Array(n);
  const color = new Float32Array(n * 3);
  const colorIndex = new Uint8Array(n);
  const seed = new Float32Array(n);
  const palette = PALETTE.map(hexToRgb);

  let cell = -1;
  for (let i = 0; i < n; i += 1) {
    const b = i * 3;
    cell += raw.charCodeAt(b) + 1;
    const ci = raw.charCodeAt(b + 1) % palette.length;
    const a = raw.charCodeAt(b + 2) / 15;

    const cx = cell % GRID.w;
    const cy = Math.floor(cell / GRID.w);
    uv[i * 2] = (cx + 0.5) / GRID.w;
    uv[i * 2 + 1] = 1 - (cy + 0.5) / GRID.h;
    alpha[i] = Math.max(0.04, a);
    colorIndex[i] = ci;
    color[i * 3] = palette[ci][0];
    color[i * 3 + 1] = palette[ci][1];
    color[i * 3 + 2] = palette[ci][2];
    // Фаза из позиции: соседние точки не мигают синхронно.
    seed[i] = ((cx * 0.618033 + cy * 0.414214) % 1 + 1) % 1;
  }

  decoded = { n, uv, alpha, seed, color, palette };
  return decoded;
}

function mountParticles(canvas, { still }) {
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

  let program;
  try {
    program = buildProgram(gl);
  } catch (error) {
    console.warn('[lednique] particle art disabled:', error);
    return null;
  }

  const { uv, alpha, seed, color, n } = decode();

  const aUv = gl.getAttribLocation(program, 'a_uv');
  const aAlpha = gl.getAttribLocation(program, 'a_alpha');
  const aSeed = gl.getAttribLocation(program, 'a_seed');
  const aColor = gl.getAttribLocation(program, 'a_color');
  const uni = {
    box: gl.getUniformLocation(program, 'u_box'),
    data: gl.getUniformLocation(program, 'u_data'),
    pitch: gl.getUniformLocation(program, 'u_pitch'),
    cursor: gl.getUniformLocation(program, 'u_cursor'),
    time: gl.getUniformLocation(program, 'u_time'),
    burst: gl.getUniformLocation(program, 'u_burst'),
    still: gl.getUniformLocation(program, 'u_still'),
    dpr: gl.getUniformLocation(program, 'u_dpr'),
    pointer: gl.getUniformLocation(program, 'u_pointer'),
    maxPt: gl.getUniformLocation(program, 'u_maxPt'),
  };

  // Буферы: полный набор атрибутов + индексированные подмножества по цвету.
  const bufUv = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bufUv);
  gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
  const bufAlpha = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bufAlpha);
  gl.bufferData(gl.ARRAY_BUFFER, alpha, gl.STATIC_DRAW);
  const bufSeed = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bufSeed);
  gl.bufferData(gl.ARRAY_BUFFER, seed, gl.STATIC_DRAW);
  const bufColor = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bufColor);
  gl.bufferData(gl.ARRAY_BUFFER, color, gl.STATIC_DRAW);

  gl.enable(gl.BLEND);
  // Обычная премультиплицированная альфа. Искры белых частиц выходят за
  // единицу в шейдере — они и дают мягкое свечение, без пересвета всей сцены.
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  // Верхняя граница gl_PointSize: у части драйверов это всего 63 px, и без
  // ограничения крупные точки выпадают из рисунка.
  const maxPoint = (() => {
    const range = gl.getParameter ? gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE) : null;
    const hi = range && range.length ? Number(range[1]) : 0;
    return Math.min(Number.isFinite(hi) && hi > 0 ? hi : 64, 96);
  })();

  const state = {
    cssW: 1,
    cssH: 1,
    dpr: 1,
    pointerX: 0.5,
    pointerY: 0.5,
    active: 0,
    cursorX: 0.5,
    cursorY: 0.5,
    burst: 0,
    pointer: 0,
  };

  let raf = 0;
  let last = 0;
  let visible = true;
  let pageVisible = !document.hidden;
  const start = performance.now();

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(1, rect.width || 1);
    const cssH = Math.max(1, rect.height || 1);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const pxW = Math.max(1, Math.round(cssW * dpr));
    const pxH = Math.max(1, Math.round(cssH * dpr));
    if (canvas.width !== pxW || canvas.height !== pxH) {
      canvas.width = pxW;
      canvas.height = pxH;
    }
    state.cssW = cssW;
    state.cssH = cssH;
    state.dpr = dpr;
  };

  /** Шаг частиц под размер блока: на узком экране мельче, но не в кашу. */
  const pitchFor = () => {
    const base = (PITCH_DESKTOP * state.cssW) / 1400;
    return Math.min(PITCH_MAX, Math.max(PITCH_MIN, base));
  };

  const draw = (now) => {
    resize();
    const t = (now - start) / 1000;
    // Шустрое слежение за указателем: раньше точка ползла (0.002 за кадр).
    const k = 0.35;
    state.burst = Math.max(0, state.burst - 0.018);

    // Без курсора по картинке медленно ходит автономная точка.
    const ox = 0.5 + Math.cos(t * 0.26) * 0.3;
    const oy = 0.5 + Math.sin(t * 0.21) * 0.2;
    const tx = state.active > 0 ? state.pointerX : ox;
    const ty = state.active > 0 ? state.pointerY : oy;
    state.cursorX += (tx - state.cursorX) * k;
    state.cursorY += (ty - state.cursorY) * k;
    // Поле включается/выключается плавно, чтобы не было щелчка на входе.
    state.pointer += ((state.active > 0 ? 1 : 0) - state.pointer) * 0.30;

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program);

    gl.uniform2f(uni.box, state.cssW, state.cssH);
    gl.uniform2f(uni.data, GRID.w / GRID.h, 1);
    gl.uniform1f(uni.pitch, pitchFor());
    gl.uniform2f(uni.cursor, state.cursorX, state.cursorY);
    gl.uniform1f(uni.time, still ? 0.0 : t);
    gl.uniform1f(uni.burst, still ? 0 : state.burst);
    gl.uniform1f(uni.still, still ? 1 : 0);
    gl.uniform1f(uni.dpr, state.dpr);
    gl.uniform1f(uni.pointer, (still ? 0.65 : 1.0) * state.pointer);
    gl.uniform1f(uni.maxPt, maxPoint);

    gl.bindBuffer(gl.ARRAY_BUFFER, bufUv);
    gl.enableVertexAttribArray(aUv);
    gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufAlpha);
    gl.enableVertexAttribArray(aAlpha);
    gl.vertexAttribPointer(aAlpha, 1, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufSeed);
    gl.enableVertexAttribArray(aSeed);
    gl.vertexAttribPointer(aSeed, 1, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufColor);
    gl.enableVertexAttribArray(aColor);
    gl.vertexAttribPointer(aColor, 3, gl.FLOAT, false, 0, 0);
    // Один draw call на всю картинку: цвет частицы — её данные, не проход.
    gl.drawArrays(gl.POINTS, 0, n);
  };

  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    if (!visible || !pageVisible) return;
    if (now - last < 1000 / 40) return;
    last = now;
    draw(now);
  };

  resize();
  if (still) {
    draw(performance.now());
  } else {
    raf = requestAnimationFrame(loop);
  }

  // Слушаем window, а не сам блок: у .particle-art стоит pointer-events: none,
  // иначе события до него просто не доходят (из-за этого линза «не работала»).
  // Координаты считаем от прямоугольника канваса и учитываем только попадание.
  const hit = (event) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;
    const x = (event.clientX - rect.left) / rect.width;
    const y = 1 - (event.clientY - rect.top) / rect.height;
    if (x < -0.05 || x > 1.05 || y < -0.05 || y > 1.05) return false;
    state.pointerX = x;
    state.pointerY = y;
    // Первое касание — сразу в точку, иначе рисунок дёргается от центра.
    if (!state.active) {
      state.cursorX = state.pointerX;
      state.cursorY = state.pointerY;
    }
    state.active = 1;
    return true;
  };
  const onMove = (event) => {
    if (!hit(event)) state.active = 0;
  };
  const onLeave = () => {
    state.active = 0;
  };
  const onDown = (event) => {
    if (hit(event)) state.burst = 1;
  };
  const onVisibility = () => {
    pageVisible = !document.hidden;
  };

  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerdown', onDown, { passive: true });
  window.addEventListener('pointerleave', onLeave, { passive: true });
  window.addEventListener('blur', onLeave);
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
          resize();
          if (still) draw(performance.now());
        })
      : null;
  ro?.observe(canvas);

  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointerleave', onLeave);
    window.removeEventListener('blur', onLeave);
    document.removeEventListener('visibilitychange', onVisibility);
    io?.disconnect();
    ro?.disconnect();
    gl.deleteBuffer(bufColor);
    gl.deleteBuffer(bufUv);
    gl.deleteBuffer(bufAlpha);
    gl.deleteBuffer(bufSeed);
    gl.deleteProgram(program);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  };
}

export function ParticleArt({ className = '', label = 'Графический дизайн' }) {
  const still = useStillMode();
  const rootRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const root = rootRef.current;
    if (!canvas || !root) return undefined;

    let teardown = null;
    try {
      teardown = mountParticles(canvas, { still });
    } catch (error) {
      console.warn('[lednique] particle art failed:', error);
    }
    if (teardown) root.dataset.particles = 'on';

    return () => {
      teardown?.();
      if (root.dataset.particles) delete root.dataset.particles;
    };
  }, [still]);

  return (
    <div className={`particle-art ${className}`.trim()} ref={rootRef} role="img" aria-label={label}>
      <canvas className="particle-art__canvas" ref={canvasRef} aria-hidden="true" />
    </div>
  );
}

export default ParticleArt;
