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
 *  2. Курсор влияет широко (как на референсе), но в центре частицы почти не
 *     разбегаются — есть мягкое ядро, где смещение подавлено.
 *  3. Дисперсия: у каждой частицы свой сдвиг по спектру, и волна ненадолго
 *     перекрашивает её (красный → зелёный → синий), а не накладывает плёнку
 *     поверх картинки.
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
attribute float a_seed;    // индивидуальная фаза для дисперсии

uniform vec2 u_box;        // размер блока в CSS px
uniform vec2 u_data;       // пропорции данных: (w/h, 1)
uniform float u_pitch;     // шаг частиц в CSS px
uniform vec2 u_cursor;     // курсор в координатах блока (0..1)
uniform float u_time;
uniform float u_burst;
uniform float u_still;
uniform float u_dpr;
uniform float u_energy;    // общая яркость волн

varying float v_alpha;
varying vec2 v_tint;       // спектральный сдвиг тона частицы
varying vec3 v_color;      // собственный цвет частицы из палитры

void main(){
  // ── 1. Картинка целиком внутри блока (contain), без искажений ────────────
  // Рисуем в пикселях блока, а не в uv: так частица квадратная и шаг реальный.
  float boxAsp = u_box.x / max(1.0, u_box.y);
  float dataAsp = u_data.x;
  vec2 scale = vec2(1.0);
  if (boxAsp > dataAsp) scale.x = dataAsp / boxAsp;
  else scale.y = boxAsp / dataAsp;

  vec2 p = (a_uv - 0.5) * scale * u_box;         // позиция в px от центра блока
  vec2 uv = p / u_box + 0.5;

  // ── 2. Собственная жизнь частиц ─────────────────────────────────────────
  float alive = 1.0 - u_still;
  float phase = a_seed * 6.2831;
  uv += vec2(sin(u_time * 0.6 + phase), cos(u_time * 0.47 + phase * 1.3)) * (0.0012 * alive);

  // ── 3. Курсор: широкое кольцо, в центре воздействия нет совсем ──────────
  // ramp = 0 ровно под курсором и плавно растёт к краю поля. Из-за этого нет
  // ни воронки, ни «шара»: в центре точки стоят как вкопанные, а расходятся
  // только по широкому кольцу вокруг курсора.
  vec2 d = (uv - u_cursor) * vec2(boxAsp, 1.0);
  float dist = length(d) + 1e-5;
  float ramp = smoothstep(0.02, 0.40, dist);
  float field = smoothstep(0.93, 0.0, dist) * ramp;
  float push = field * (0.030 + u_burst * 0.05);
  uv += (d / dist) * push / vec2(boxAsp, 1.0);

  // ── 3b. Отлетевшие частицы: у части точек постоянное смещение ───────────
  // Картинка остаётся узнаваемой, но рядом с ней висят отдельные осколки,
  // которые медленно дрейфуют и слегка пульсируют.
  float flier = step(0.955, a_seed);                    // ~4.5% частиц
  vec2 flyDir = vec2(fract(a_seed * 37.13) - 0.5, fract(a_seed * 91.7) - 0.5);
  flyDir = normalize(flyDir + 1e-4);
  float flyDist = 0.03 + 0.10 * fract(a_seed * 53.1);
  float flyBreath = 1.0 + 0.28 * sin(u_time * 0.7 + a_seed * 6.2831);
  uv += flyDir * flyDist * flier * flyBreath * alive;
  uv += flyDir * flier * u_burst * 0.09;

  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);

  // ── 4. Дисперсия: волна перекрашивает частицу ───────────────────────────
  // Волна стала мягче: амплитуда ниже, частота реже — не «полосы», а дымка.
  float wave = sin(dist * 22.0 - u_time * 1.5 + phase * 0.6);
  float dispersion = clamp((0.5 + 0.5 * wave) * field, 0.0, 1.0);
  dispersion *= (0.75 + 0.55 * u_burst) * alive * u_energy * 0.9;

  // Спектр: у каждой частицы свой собственный сдвиг тона (a_seed), плюс
  // медленный дрейф по времени. Раньше сдвиг был общий на волну — из-за этого
  // дисперсия читалась как «красные и голубые полосы». Теперь красят
  // отдельные точки, вразнобой: мелкая цветная «крупа».
  float hue = fract(a_seed * 7.31 + a_seed * a_seed * 3.7)
            + dispersion * 0.22
            + u_time * 0.05 * alive;
  vec3 spectrum = vec3(
    0.5 + 0.5 * cos(6.2831 * (hue + 0.00)),
    0.5 + 0.5 * cos(6.2831 * (hue + 0.33)),
    0.5 + 0.5 * cos(6.2831 * (hue + 0.67))
  );
  v_tint = spectrum.rg;
  v_color = a_color;
  v_alpha = a_alpha * (1.0 + field * 0.12);

  // Квадратная точка размером с шаг сетки — плотная полутоновая сетка.
  // Частица = шаг минус ~0.75 CSS px: между соседями остаётся воздух, и
  // картинка читается сеткой, а не сплошной кашей.
  float gap = 0.75 * u_dpr;
  float cell = max(1.0, u_pitch * u_dpr - gap);
  gl_PointSize = max(1.0, cell * (0.72 + 0.28 * a_alpha)
    * (1.0 + field * 0.20)
    * mix(1.0, 0.75 + 0.35 * fract(a_seed * 17.3), flier));
}
`;

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform float u_dispersion;
varying float v_alpha;
varying vec2 v_tint;
varying vec3 v_color;

void main(){
  // Квадрат, чуть мягкий по краю — как растр на референсе, без «шариков».
  vec2 q = abs(gl_PointCoord - 0.5);
  float edge = smoothstep(0.5, 0.46, max(q.x, q.y));
  float a = clamp(v_alpha, 0.0, 1.0) * edge;
  if (a <= 0.004) discard;

  float disp = clamp(u_dispersion, 0.0, 1.0);

  // Дисперсия меняет ТОН частицы, а не накрывает картинку слоем.
  vec3 tinted = mix(v_color, v_tint.xyy * max(v_color, vec3(0.25)), 0.9);
  vec3 col = mix(v_color, tinted, disp);

  // Сияние — только у светлых частиц и только когда по ним идёт волна.
  // Тёмно-синие и чёрные остаются как есть, поэтому картинка не «выгорает».
  float lum = dot(v_color, vec3(0.299, 0.587, 0.114));
  float white = smoothstep(0.62, 0.95, lum);
  float glint = white * disp * a * 0.9;

  // Премультиплицированная альфа: обычный цвет + аддитивная искра сверх неё.
  gl_FragColor = vec4(col * a + v_tint.xyy * glint, a);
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
    energy: gl.getUniformLocation(program, 'u_energy'),
    dispersion: gl.getUniformLocation(program, 'u_dispersion'),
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
    const k = 1 - Math.pow(0.002, 1 / 60);
    state.burst = Math.max(0, state.burst - 0.018);

    // Без курсора по картинке медленно ходит автономная точка.
    const ox = 0.5 + Math.cos(t * 0.26) * 0.3;
    const oy = 0.5 + Math.sin(t * 0.21) * 0.2;
    const tx = state.active > 0 ? state.pointerX : ox;
    const ty = state.active > 0 ? state.pointerY : oy;
    state.cursorX += (tx - state.cursorX) * k;
    state.cursorY += (ty - state.cursorY) * k;

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program);

    gl.uniform2f(uni.box, state.cssW, state.cssH);
    gl.uniform2f(uni.data, GRID.w / GRID.h, 1);
    gl.uniform1f(uni.pitch, pitchFor());
    gl.uniform2f(uni.cursor, state.cursorX, state.cursorY);
    gl.uniform1f(uni.time, t);
    gl.uniform1f(uni.burst, still ? 0 : state.burst);
    gl.uniform1f(uni.still, still ? 1 : 0);
    gl.uniform1f(uni.dpr, state.dpr);
    gl.uniform1f(uni.energy, still ? 0 : 1);
    gl.uniform1f(uni.dispersion, still ? 0 : 1.0);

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
