/**
 * LED FaceShop — кейс (страница #/led-faceshop).
 * Все координаты — точные значения из макета Figma (фреймы led_faceshop_gallery_1..5,
 * файл led-faceshop_case). Канва кейса: 1400×800, окно показывает первые 1400px,
 * остальное — горизонтальный скролл пользователем (автоскролла нет).
 */

// Адреса ассетов, выгруженных из Figma (оригиналы + SVG-кривые логотипов).
export const LFS_ASSETS = {
  cover: 'https://3yqg9tnvf7.ucarecd.net/dcd64ae5-908b-45e6-b807-647b5af702b2/', // represent 1400×1458
  video: 'https://3yqg9tnvf7.ucarecd.net/826533a1-ec5b-4536-8afd-6335dd333609/', // represent-анимация (новая версия)
  ipadVideo: 'https://3yqg9tnvf7.ucarecd.net/6ba2ba79-5720-4ddc-a638-a504719e7168/', // iPad-видео по центру страницы
  bento: 'https://3yqg9tnvf7.ucarecd.net/5aa33b3b-2fb4-48a6-a19c-b9efd5686dc0/', // bento-схема lineup (1400×304)
  portraits: {
    '01 / Daze': 'https://3yqg9tnvf7.ucarecd.net/37c22f7a-f484-4d47-b22e-04d5c0ebf5fe/',
    '02 / August': 'https://3yqg9tnvf7.ucarecd.net/7f2cf62f-05de-42a4-b841-63a5f42b60fa/',
    '03 / Skada': 'https://3yqg9tnvf7.ucarecd.net/a07cb48f-ff44-488d-a31e-50135e9d942d/',
    '04 / Peo': 'https://3yqg9tnvf7.ucarecd.net/e79a4cf4-9478-430b-b77b-a72ac70971fa/',
    '05 / Luiza': 'https://3yqg9tnvf7.ucarecd.net/47625715-b9bc-4bd2-8724-746a306a0345/',
  },
  avatars: {
    daze: 'https://3yqg9tnvf7.ucarecd.net/8fa10258-ee55-47c3-b5b1-07eefede7251/',
    august: 'https://3yqg9tnvf7.ucarecd.net/a0298ab8-4b9c-453a-a090-3fc06096582c/',
    skada: 'https://3yqg9tnvf7.ucarecd.net/87cb4ce8-1249-4699-9709-9f2e1538d959/',
    peo: 'https://3yqg9tnvf7.ucarecd.net/dba9556b-56c8-4466-8964-ccff97ce0e6f/',
    luiza: 'https://3yqg9tnvf7.ucarecd.net/daaa9d17-4808-4e53-8e2f-326c723e5682/',
  },
  images: {
    daze_0: 'https://3yqg9tnvf7.ucarecd.net/9ce7a8ac-f77d-4393-abc5-531b27fc54f6/',
    daze_1: 'https://3yqg9tnvf7.ucarecd.net/e70e9f3a-ed99-440e-a7da-7adc2de3846e/',
    daze_2: 'https://3yqg9tnvf7.ucarecd.net/100a5c5b-ceab-4c9b-aab5-8f2e5a538df0/',
    daze_3: 'https://3yqg9tnvf7.ucarecd.net/18da218c-f87a-43ee-94da-7cf6252dd6b1/',
    daze_4: 'https://3yqg9tnvf7.ucarecd.net/aa28447b-5685-43a6-b06f-eca9ddef8ce8/',
    august_0: 'https://3yqg9tnvf7.ucarecd.net/fd908547-1511-425b-8d41-dc24f09d9f63/',
    august_1: 'https://3yqg9tnvf7.ucarecd.net/a9304881-af20-4d2b-9e4a-07ff55cb2806/',
    august_2: 'https://3yqg9tnvf7.ucarecd.net/f6055059-355f-4c88-9929-4c49d9b55451/',
    august_3: 'https://3yqg9tnvf7.ucarecd.net/eff28c04-ec01-42bf-b194-12afac235e18/',
    august_4: 'https://3yqg9tnvf7.ucarecd.net/02ac38f9-80e2-4831-9d35-f4504c7ec108/',
    august_5: 'https://3yqg9tnvf7.ucarecd.net/4a5112ac-6e50-40dd-96e9-8809e7730d4e/',
    august_6: 'https://3yqg9tnvf7.ucarecd.net/16e2a9ee-a156-4832-a2cf-1fdaf42b54cc/',
    skada_0: 'https://3yqg9tnvf7.ucarecd.net/5caca576-d9a0-4974-97f4-c0e0003beec2/',
    skada_1: 'https://3yqg9tnvf7.ucarecd.net/42b88cee-0729-474e-9cbb-710e4793ca79/',
    skada_2: 'https://3yqg9tnvf7.ucarecd.net/4c8e3735-8ce3-498d-9297-de9231d98a78/',
    skada_3: 'https://3yqg9tnvf7.ucarecd.net/db4b9bba-05f4-483c-8690-9af4b297ec01/',
    skada_4: 'https://3yqg9tnvf7.ucarecd.net/a53a9d51-147e-4757-bdff-b136ce6b58f0/',
    skada_5: 'https://3yqg9tnvf7.ucarecd.net/0d20e9d6-951f-427c-8e4d-c322d0ea1b79/',
    peo_0: 'https://3yqg9tnvf7.ucarecd.net/409455cd-d856-461a-b006-ff2246fea228/',
    peo_1: 'https://3yqg9tnvf7.ucarecd.net/e84a1654-d928-4b6d-8f86-23e6706aafe9/',
    peo_2: 'https://3yqg9tnvf7.ucarecd.net/f92a446e-8fed-4935-83be-f7bc677ade5f/',
    peo_3: 'https://3yqg9tnvf7.ucarecd.net/b7e9904e-b91b-46d8-bc9c-0e39c892f1d7/',
    peo_4: 'https://3yqg9tnvf7.ucarecd.net/b4c2b1aa-5758-42ff-b00b-21861befa179/',
    luiza_0: 'https://3yqg9tnvf7.ucarecd.net/508d7d5a-55e7-4e8c-8d65-b0365c5bcf36/',
    luiza_1: 'https://3yqg9tnvf7.ucarecd.net/cf49f2c1-f27f-485d-ac69-7f6ebb86ca16/',
    luiza_2: 'https://3yqg9tnvf7.ucarecd.net/5534b389-b18c-473f-8202-6d08cf19b526/',
    luiza_3: 'https://3yqg9tnvf7.ucarecd.net/3e5589b5-f8a4-41b9-b6dd-68cd3d5a4f1d/',
    luiza_4: 'https://3yqg9tnvf7.ucarecd.net/9fdcd087-706a-4458-b6c9-b01082c03585/',
  },
  logos: {
    daze: 'https://3yqg9tnvf7.ucarecd.net/cd461437-98b1-4937-9e4e-880ae8ddcb49/',
    august: 'https://3yqg9tnvf7.ucarecd.net/9bdadb71-98ae-4450-8cdb-3408e5c4a42a/',
    skada: 'https://3yqg9tnvf7.ucarecd.net/bb41c740-a147-4b0f-926d-ced7ade96094/',
    peo: 'https://3yqg9tnvf7.ucarecd.net/9690d9b8-b2d9-41cd-a7f0-d152a9041d10/',
    luiza: 'https://3yqg9tnvf7.ucarecd.net/10904221-90f0-41ff-8fcc-82326ed816f5/',
  },
  // Силуэты букв для фрост-маски (блюр фона строго по форме букв)
  logoMasks: {
    daze: 'https://3yqg9tnvf7.ucarecd.net/aaec2448-47af-4a56-a365-4f3e9d52245d/',
    august: 'https://3yqg9tnvf7.ucarecd.net/3dead8ae-d61d-4b80-a4b4-7c1dfa70f2c2/',
    skada: 'https://3yqg9tnvf7.ucarecd.net/6cec481a-f8b9-4c17-a132-5b821ad469d8/',
    peo: 'https://3yqg9tnvf7.ucarecd.net/c555fe48-0ea8-4bde-9529-7ed2373b2397/',
    luiza: 'https://3yqg9tnvf7.ucarecd.net/99371456-2cb8-4e5b-8f3d-8dc7e6582e6b/',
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
      { x: 598.398, y: 65.33, w: 184.673, h: 26.67 },
      { x: 808.293, y: 55.355, w: 99.295, h: 50.609 },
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
      { x: 578.277, y: 65.685, w: 184.673, h: 26.67 },
      { x: 788.172, y: 55.71, w: 99.295, h: 50.609 },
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
      { x: 520.598, y: 49.884, w: 263.812, h: 38.099 },
      { x: 796.441, y: 44.671, w: 99.295, h: 50.609 },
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
      { x: 535.842, y: 59.014, w: 184.666, h: 26.669 },
      { x: 745.73, y: 40, w: 141.857, h: 72.301 },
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
      { x: 514.854, y: 60.916, w: 184.666, h: 26.669 },
      { x: 724.742, y: 50.941, w: 99.296, h: 50.609 },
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
