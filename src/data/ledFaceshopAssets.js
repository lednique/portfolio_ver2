/**
 * LED FaceShop — кейс (страница #/led-faceshop).
 * Все координаты — точные значения из макета Figma (фреймы led_faceshop_gallery_1..5,
 * файл led-faceshop_case). Канва кейса: 1400×800, окно показывает первые 1400px,
 * остальное — горизонтальный скролл пользователем (автоскролла нет).
 */

// Адреса ассетов, выгруженных из Figma (оригиналы + SVG-кривые логотипов).
export const LFS_ASSETS = {
  cover: './assets/uploads/led-faceshop/led_faceshop_represent.jpg', // represent 1400×1458
  video: './assets/uploads/led_faceshop_represent_new.mp4', // represent-анимация (новая версия)
  ipadVideo: './assets/uploads/led_faceshop_ipad.mp4', // iPad-видео по центру страницы
  avatars: {
    daze: './assets/uploads/led-faceshop/av_daze.png',
    august: './assets/uploads/led-faceshop/av_august.png',
    skada: './assets/uploads/led-faceshop/av_skada.png',
    peo: './assets/uploads/led-faceshop/av_peo.png',
    luiza: './assets/uploads/led-faceshop/av_luiza.png',
  },
  images: {
    daze_0: './assets/uploads/led-faceshop/img_daze_0.jpg',
    daze_1: './assets/uploads/led-faceshop/img_daze_1.jpg',
    daze_2: './assets/uploads/led-faceshop/img_daze_2.jpg',
    daze_3: './assets/uploads/led-faceshop/img_daze_3.jpg',
    daze_4: './assets/uploads/led-faceshop/img_daze_4.jpg',
    august_0: './assets/uploads/led-faceshop/img_august_0.jpg',
    august_1: './assets/uploads/led-faceshop/img_august_1.jpg',
    august_2: './assets/uploads/led-faceshop/img_august_2.jpg',
    august_3: './assets/uploads/led-faceshop/img_august_3.jpg',
    august_4: './assets/uploads/led-faceshop/img_august_4.jpg',
    august_5: './assets/uploads/led-faceshop/img_august_5.jpg',
    august_6: './assets/uploads/led-faceshop/img_august_6.jpg',
    skada_0: './assets/uploads/led-faceshop/img_skada_0.jpg',
    skada_1: './assets/uploads/led-faceshop/img_skada_1.jpg',
    skada_2: './assets/uploads/led-faceshop/img_skada_2.jpg',
    skada_3: './assets/uploads/led-faceshop/img_skada_3.jpg',
    skada_4: './assets/uploads/led-faceshop/img_skada_4.jpg',
    skada_5: './assets/uploads/led-faceshop/img_skada_5.jpg',
    peo_0: './assets/uploads/led-faceshop/img_peo_0.jpg',
    peo_1: './assets/uploads/led-faceshop/img_peo_1.jpg',
    peo_2: './assets/uploads/led-faceshop/img_peo_2.jpg',
    peo_3: './assets/uploads/led-faceshop/img_peo_3.jpg',
    peo_4: './assets/uploads/led-faceshop/img_peo_4.jpg',
    luiza_0: './assets/uploads/led-faceshop/img_luiza_0.jpg',
    luiza_1: './assets/uploads/led-faceshop/img_luiza_1.jpg',
    luiza_2: './assets/uploads/led-faceshop/img_luiza_2.jpg',
    luiza_3: './assets/uploads/led-faceshop/img_luiza_3.jpg',
    luiza_4: './assets/uploads/led-faceshop/img_luiza_4.jpg',
  },
  logos: {
    daze: './assets/uploads/led-faceshop/logos/svg/daze.svg',
    august: './assets/uploads/led-faceshop/logos/svg/august.svg',
    skada: './assets/uploads/led-faceshop/logos/svg/skada.svg',
    peo: './assets/uploads/led-faceshop/logos/svg/peo.svg',
    luiza: './assets/uploads/led-faceshop/logos/svg/luiza.svg',
  },
  // Силуэты букв для фрост-маски (блюр фона строго по форме букв)
  logoMasks: {
    daze: './assets/uploads/led-faceshop/logos/svg/daze.mask.svg',
    august: './assets/uploads/led-faceshop/logos/svg/august.mask.svg',
    skada: './assets/uploads/led-faceshop/logos/svg/skada.mask.svg',
    peo: './assets/uploads/led-faceshop/logos/svg/peo.mask.svg',
    luiza: './assets/uploads/led-faceshop/logos/svg/luiza.mask.svg',
  },
};

/** Кадры каждого состояния: позиция и размер в канве 1400×800. */
export const LFS_STATES = [
  {
    id: 'daze',
    title: '01 / Daze',
    trackWidth: 2983,
    items: [
      { x: 100, y: 100, w: 450, h: 600 },
      { x: 550, y: 150, w: 375, h: 500 },
      { x: 925, y: 25, w: 450, h: 750 },
      { x: 1375, y: 0, w: 1058, h: 800 },
      { x: 2433, y: 100, w: 450, h: 600 },
    ],
    menu: [
      { x: 72.276, y: 40, w: 298.828, h: 72.884 },
      { x: 427.104, y: 50.683, w: 115.294, h: 51.518 },
      { x: 598.398, y: 65.33, w: 153.894, h: 22.225 },
      { x: 808.293, y: 55.355, w: 82.746, h: 42.174 },
      { x: 947.039, y: 54.023, w: 180.685, h: 44.838 },
    ],
  },
  {
    id: 'august',
    title: '02 / August',
    trackWidth: 3835,
    items: [
      { x: 100, y: 0, w: 619, h: 800 },
      { x: 719, y: 100, w: 403, h: 600 },
      { x: 1122, y: 200, w: 504, h: 400 },
      { x: 1626, y: 75, w: 472, h: 650 },
      { x: 2098, y: 0, w: 1284, h: 800 },
      { x: 3382, y: 0, w: 353, h: 400 },
      { x: 3382, y: 400, w: 353, h: 400 },
    ],
    menu: [
      { x: 92.396, y: 51.288, w: 209.181, h: 51.019 },
      { x: 357.577, y: 40, w: 164.7, h: 73.595 },
      { x: 578.277, y: 65.685, w: 153.894, h: 22.225 },
      { x: 788.172, y: 55.71, w: 82.746, h: 42.174 },
      { x: 926.918, y: 54.379, w: 180.685, h: 44.838 },
    ],
  },
  {
    id: 'skada',
    title: '03 / Skada',
    trackWidth: 2953,
    items: [
      { x: 100, y: 150, w: 387, h: 500 },
      { x: 487, y: 0, w: 619, h: 800 },
      { x: 1106, y: 200, w: 309, h: 400 },
      { x: 1415, y: 0, w: 619, h: 800 },
      { x: 2034, y: 101.339, w: 446, h: 597.321 },
      { x: 2480, y: 150, w: 373, h: 500 },
    ],
    menu: [
      { x: 84.127, y: 40.249, w: 209.181, h: 51.019 },
      { x: 349.308, y: 40, w: 115.29, h: 51.516 },
      { x: 520.598, y: 49.884, w: 219.843, h: 31.749 },
      { x: 796.441, y: 44.671, w: 82.746, h: 42.174 },
      { x: 935.187, y: 43.339, w: 180.685, h: 44.838 },
    ],
  },
  {
    id: 'peo',
    title: '04 / Peo',
    trackWidth: 3146,
    items: [
      { x: 100, y: 90, w: 465, h: 620 },
      { x: 565, y: 0, w: 619, h: 800 },
      { x: 1184, y: 0, w: 958, h: 800 },
      { x: 2142, y: 150, w: 377, h: 500 },
      { x: 2519, y: 50, w: 527, h: 700 },
    ],
    menu: [
      { x: 99.371, y: 44.616, w: 209.181, h: 51.019 },
      { x: 364.552, y: 44.367, w: 115.29, h: 51.516 },
      { x: 535.842, y: 59.014, w: 153.888, h: 22.224 },
      { x: 745.73, y: 40, w: 118.214, h: 60.251 },
      { x: 919.944, y: 47.707, w: 180.685, h: 44.838 },
    ],
  },
  {
    id: 'luiza',
    title: '05 / Luiza',
    trackWidth: 2995,
    items: [
      { x: 100, y: 0, w: 619, h: 800 },
      { x: 719, y: 70, w: 821, h: 660 },
      { x: 1540, y: 200, w: 302, h: 400 },
      { x: 1842, y: 0, w: 603, h: 800 },
      { x: 2445, y: 100, w: 450, h: 600 },
    ],
    menu: [
      { x: 78.383, y: 46.518, w: 209.181, h: 51.019 },
      { x: 343.564, y: 46.27, w: 115.29, h: 51.516 },
      { x: 514.854, y: 60.916, w: 153.888, h: 22.224 },
      { x: 724.742, y: 50.941, w: 82.747, h: 42.174 },
      { x: 863.489, y: 40, w: 258.129, h: 64.056 },
    ],
  },
];

export const LFS_CHARS = ['daze', 'august', 'skada', 'peo', 'luiza'];

/** Фон канвы каждого состояния (заливка из макета; поверх — чёрный градиент). */
export const LFS_BG = {
  daze: '#5189AE',
  august: '#E5E5E5',
  skada: '#0062FF',
  peo: '#FF3386',
  luiza: '#610501',
};
