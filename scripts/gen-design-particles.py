#!/usr/bin/env python3
"""Генерирует src/data/designParticles.js из макета дизайнера.

Картинка в проект не кладётся: из неё снимается сетка (цвет + прозрачность),
и дальше hero рисует частицы уже из данных.

Запуск:  python3 scripts/gen-design-particles.py <картинка.png> [gridW]

Формат DATA: тройки [skip, colorIndex, alpha0to15], где skip — сколько ячеек
сетки пропустить перед следующей частицей, colorIndex — индекс в PALETTE,
alpha — прозрачность 0..15.
"""
import sys
import math
import base64
from collections import Counter

from PIL import Image

SRC = sys.argv[1] if len(sys.argv) > 1 else '/tmp/arena-coding-uploads/design-2.png'
GRID_W = int(sys.argv[2]) if len(sys.argv) > 2 else 200
OUT = 'src/data/designParticles.js'
MAX_COLORS = 48
ALPHA_STEPS = 15


def main():
    im = Image.open(SRC).convert('RGBA')
    w, h = im.size
    grid_h = max(1, round(GRID_W * h / w))
    cell_w = w / GRID_W
    cell_h = h / grid_h

    cells = []
    counts = Counter()
    for gy in range(grid_h):
        for gx in range(GRID_W):
            box = (
                int(gx * cell_w),
                int(gy * cell_h),
                max(int(gx * cell_w) + 1, int((gx + 1) * cell_w)),
                max(int(gy * cell_h) + 1, int((gy + 1) * cell_h)),
            )
            tile = im.crop(box)
            px = list(tile.get_flattened_data()) if hasattr(tile, 'get_flattened_data') else list(tile.getdata())
            # средний цвет по непрозрачным пикселям + средняя альфа
            total_a = sum(p[3] for p in px)
            a = total_a / (255.0 * len(px))
            if total_a == 0:
                cells.append(None)
                continue
            r = sum(p[0] * p[3] for p in px) / total_a
            g = sum(p[1] * p[3] for p in px) / total_a
            b = sum(p[2] * p[3] for p in px) / total_a
            cells.append((int(round(r)), int(round(g)), int(round(b)), a))
            counts[(int(round(r)) // 8 * 8, int(round(g)) // 8 * 8, int(round(b)) // 8 * 8)] += 1

    # палитра: самые частые квантованные цвета, добитые до MAX_COLORS
    palette_keys = [c for c, _ in counts.most_common(MAX_COLORS)]
    palette = ['#%02x%02x%02x' % k for k in palette_keys]

    def nearest(rgb):
        best, best_d = 0, 1e9
        for i, k in enumerate(palette_keys):
            d = (k[0] - rgb[0]) ** 2 + (k[1] - rgb[1]) ** 2 + (k[2] - rgb[2]) ** 2
            if d < best_d:
                best, best_d = i, d
        return best

    cache = {}
    stream = bytearray()
    prev = -1
    particles = 0
    for idx, cell in enumerate(cells):
        if cell is None:
            continue
        r, g, b, a = cell
        # очень прозрачные края не нужны — они и дают «грязь» вокруг силуэта
        if a < 0.06:
            continue
        key = (r // 8, g // 8, b // 8)
        ci = cache.get(key)
        if ci is None:
            ci = nearest((key[0] * 8 + 4, key[1] * 8 + 4, key[2] * 8 + 4))
            cache[key] = ci
        skip = idx - prev - 1
        alpha = max(1, min(ALPHA_STEPS, int(round(a * ALPHA_STEPS))))
        if skip > 255:
            raise SystemExit('слишком длинный пропуск: %d' % skip)
        stream += bytes((skip, ci, alpha))
        prev = idx
        particles += 1

    data = base64.b64encode(bytes(stream)).decode('ascii')
    chunks = [data[i:i + 120] for i in range(0, len(data), 120)]
    js = []
    js.append('/**')
    js.append(' * Данные частиц hero /design — сгенерированы из макета дизайнера')
    js.append(' * (эталон %dx%d: синие полутоновые волны с надписью и прозрачной каймой).' % (w, h))
    js.append(' *')
    js.append(' * Сама картинка в проект не кладётся. Здесь сетка %dx%d (шаг ~7 CSS px):' % (GRID_W, grid_h))
    js.append(' * для каждой ячейки записан цвет из палитры и прозрачность. Прозрачные')
    js.append(' * участки картинки — это отсутствующие в данных ячейки, поэтому фон')
    js.append(' * остаётся реально прозрачным, а не залитым чёрным.')
    js.append(' *')
    js.append(' * Формат DATA: тройки [skip, colorIndex, alpha0to15], где skip — сколько')
    js.append(' * ячеек сетки пропустить перед следующей частицей.')
    js.append(' *')
    js.append(' * Пересобрать: python3 scripts/gen-design-particles.py <картинка.png> %d' % GRID_W)
    js.append(' */')
    js.append('export const GRID = { w: %d, h: %d };' % (GRID_W, grid_h))
    js.append('')
    js.append('export const PALETTE = [%s];' % ', '.join('"%s"' % c for c in palette))
    js.append('')
    js.append('export const DATA =')
    body = ' +\n  '.join('"%s"' % c for c in chunks)
    js.append('  %s;' % body)
    js.append('')
    with open(OUT, 'w', encoding='utf-8') as fh:
        fh.write('\n'.join(js))

    print('сетка %dx%d, частиц %d, палитра %d, data %d символов, файл %d байт'
          % (GRID_W, grid_h, particles, len(palette), len(data),
             sum(len(x.encode()) + 1 for x in js)))


if __name__ == '__main__':
    main()
