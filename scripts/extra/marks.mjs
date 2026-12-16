// Cultural marks, brand emblem and editorial seal. Original pixel art, painted by code.
import { Raster, P, rgb, mix, savePNG } from '../pixel.mjs';

const OUT = 'public/assets/art';
const C = Object.fromEntries(Object.entries(P).map(([k, v]) => [k, rgb(v)]));
const W = rgb('#FFFFFF');
const B3 = C.blue3, SUN = C.sun, CORAL = C.coral, CREAM = C.cream, OCEAN = C.sea, TIDE = C.tide, NAVY = C.navy, B4 = C.blue4;

function G(r) {
  return {
    px: (x, y, c) => r.set(x, y, c),
    rect: (x, y, w, h, c) => r.rect(x, y, w, h, c),
    hl: (x0, x1, y, c) => r.hline(x0, x1, y, c),
    vl: (x, y0, y1, c) => r.vline(x, y0, y1, c),
    ln: (x0, y0, x1, y1, c) => r.line(x0, y0, x1, y1, c),
    el: (cx, cy, rx, ry, c) => r.ellipse(cx, cy, rx, ry, c),
    poly: (pts, c) => r.poly(pts, c),
  };
}
function ring(g, cx, cy, rad, c, thick = 1) {
  for (let y = Math.floor(cy - rad - 1); y <= Math.ceil(cy + rad + 1); y++)
    for (let x = Math.floor(cx - rad - 1); x <= Math.ceil(cx + rad + 1); x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d <= rad + 0.35 && d >= rad - thick + 0.25) g.px(x, y, c);
    }
}

const MARKS = {
  // Cahuita: cangrejo
  cangrejo(g) {
    g.el(8, 9, 4.6, 3.1, W); g.hl(4, 12, 9, B3); g.hl(5, 11, 11, B3);
    g.vl(6, 5, 6, W); g.vl(10, 5, 6, W); g.px(6, 4, CREAM); g.px(10, 4, CREAM);
    g.ln(4, 8, 1, 6, W); g.ln(3, 8, 1, 8, W); g.ln(12, 8, 15, 6, W); g.ln(13, 8, 15, 8, W);
    g.poly([[1, 6], [0, 3], [3, 4], [4, 6]], W); g.poly([[15, 6], [16, 3], [13, 4], [12, 6]], W);
    g.ln(5, 12, 3, 14, W); g.ln(6, 12, 5, 15, W); g.ln(11, 12, 13, 14, W); g.ln(10, 12, 11, 15, W);
  },
  // Puerto Viejo: sol
  sol(g) {
    g.el(8, 8, 3.6, 3.6, CREAM);
    g.el(8, 8, 2.1, 2.1, W);
    const rays = [[8, 0, 8, 2], [8, 14, 8, 15], [0, 8, 2, 8], [14, 8, 15, 8], [2, 2, 4, 4], [12, 12, 14, 14], [13, 2, 11, 4], [4, 12, 2, 14]];
    for (const [a, b, c, d] of rays) g.ln(a, b, c, d, W);
    g.px(3, 8, B3); g.px(13, 8, B3); g.px(8, 3, B3); g.px(8, 13, B3);
  },
  // Talamanca: montaña y luna
  montana(g) {
    g.poly([[0, 14], [5, 5], [8, 9], [11, 3], [16, 14]], W);
    g.poly([[11, 3], [13, 7], [11, 6], [10, 8], [9, 6]], B3);
    g.poly([[5, 5], [7, 8], [5, 7], [4, 9], [3, 8]], B3);
    g.poly([[12, 10], [16, 14], [10, 14]], CREAM);
    g.el(3.5, 3, 1.5, 1.5, CREAM);
    g.hl(0, 15, 14, W);
  },
  // Matina: mazorca de cacao
  cacao(g) {
    g.el(8, 8.5, 3.2, 5.2, W);
    g.vl(6, 5, 12, B3); g.vl(10, 5, 12, B3); g.vl(8, 4, 13, CREAM);
    g.ln(8, 3, 8, 1, W); g.ln(8, 2, 11, 0, CREAM); g.px(8, 1, W);
    g.px(5, 7, B3); g.px(11, 7, B3); g.px(5, 10, B3); g.px(11, 10, B3);
  },
  // Tortuguero: canoa y canal
  canoa(g) {
    g.poly([[1, 9], [15, 9], [12, 12], [4, 12]], W);
    g.hl(3, 12, 10, B3); g.px(1, 9, W); g.px(15, 9, W);
    g.vl(10, 5, 8, W); g.px(10, 4, CREAM); g.el(10, 5, 1.3, 1.3, CREAM);
    g.ln(9, 6, 5, 13, W); g.ln(12, 6, 14, 12, W);
    g.hl(0, 4, 14, W); g.hl(11, 15, 14, W); g.hl(3, 6, 15, B3); g.hl(10, 12, 15, B3);
  },
  // Siquirres: tren
  tren(g) {
    g.rect(2, 5, 10, 7, W); g.rect(2, 2, 5, 4, W); g.rect(3, 3, 3, 2, OCEAN);
    g.rect(9, 2, 2, 3, W); g.rect(8, 1, 4, 1, W);
    g.hl(2, 11, 6, B3);
    g.el(4, 13, 2, 2, W); g.el(10, 13, 2, 2, W);
    g.px(4, 13, OCEAN); g.px(10, 13, OCEAN);
    g.poly([[12, 10], [15, 14], [12, 14]], CREAM);
    g.hl(0, 15, 15, CREAM); g.px(1, 4, SUN); g.px(13, 6, CREAM); g.px(14, 5, CREAM);
  },
  // Moín: grúa de muelle
  grua(g) {
    g.vl(5, 4, 14, W); g.vl(9, 4, 14, W);
    for (let y = 6; y < 14; y += 3) { g.ln(5, y, 9, y + 2, W); g.ln(9, y, 5, y + 2, B3); }
    g.hl(1, 15, 3, W); g.hl(2, 14, 4, B3); g.ln(5, 3, 9, 0, W); g.ln(9, 0, 12, 3, W);
    g.rect(13, 4, 3, 2, CREAM); g.vl(14, 5, 8, W); g.rect(12, 8, 4, 3, CREAM);
    g.rect(0, 12, 4, 2, B3); g.hl(1, 15, 14, W);
  },
  // Bribri: tambor
  tambor(g) {
    g.el(8, 4.5, 4.6, 2, W); g.el(8, 4.5, 3.2, 1, OCEAN);
    g.poly([[3, 5], [13, 5], [12, 13], [4, 13]], W);
    g.hl(4, 12, 8, CREAM); g.hl(4, 12, 11, B3);
    g.ln(4, 6, 3, 9, W); g.ln(12, 6, 13, 9, W);
    g.ln(2, 2, 7, 5, CREAM); g.ln(14, 2, 9, 5, CREAM); g.px(1, 1, CREAM); g.px(15, 1, CREAM);
    g.hl(3, 13, 14, W);
  },
};

// Brand emblem: sol sobre el mar. 12x12 cells.
const LOGO = [
  '............',
  '......**....',
  '..#...**..#.',
  '...#.**.#...',
  '....****....',
  '..********..',
  '.**********.',
  '....****....',
  '...#.**.#...',
  '..#...**..#.',
  '.###..##..##',
  '..#.##..#.#.',
];
function drawLogo(fill, sun, accent) {
  const r = new Raster(12, 12);
  LOGO.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '#') r.set(x, y, fill);
    else if (ch === '*') r.set(x, y, sun);
    else if (ch === '+') r.set(x, y, accent);
  }));
  return r;
}

function drawSeal() {
  // 18x18 editorial seal: frame, rising sun, waves, little roof.
  const r = new Raster(18, 18);
  const g = G(r);
  // square frame with notched corners
  g.hl(2, 15, 0, W); g.hl(2, 15, 17, W); g.vl(0, 2, 15, W); g.vl(17, 2, 15, W);
  g.hl(1, 16, 1, B3); g.hl(1, 16, 16, B3); g.vl(1, 1, 16, B3); g.vl(16, 1, 16, B3);
  // sun
  g.el(9, 7, 3.4, 3.4, CREAM); g.el(9, 7, 1.8, 1.8, W);
  const rays = [[9, 0, 9, 2], [3, 2, 4, 4], [15, 2, 14, 4], [2, 7, 4, 7], [14, 7, 16, 7]];
  for (const [a, b, c, d] of rays) g.ln(a, b, c, d, CORAL);
  // waves
  for (let x = 2; x <= 15; x++) {
    const y = 12 + Math.round(Math.sin((x - 2) * 0.95) * 1.2);
    g.px(x, y, W); if (x % 3 !== 0) g.px(x, y + 1, W);
  }
  g.hl(4, 13, 15, B3);
  // roof hint / gable
  g.ln(5, 10, 9, 9, SUN); g.ln(9, 9, 13, 10, SUN);
  return r;
}

export async function buildMarks() {
  const names = Object.keys(MARKS);
  for (let i = 0; i < names.length; i++) {
    const r = new Raster(16, 16);
    MARKS[names[i]](G(r));
    await savePNG(r, `${OUT}/mark-${String(i + 1).padStart(2, '0')}.png`, 4);
  }
  await savePNG(drawLogo(W, SUN, CORAL), `${OUT}/logo-light.png`, 4);
  await savePNG(drawLogo(OCEAN, C.mango, CORAL), `${OUT}/logo-dark.png`, 4);
  await savePNG(drawSeal(), `${OUT}/seal.png`, 5);
  console.log('marks, logos and seal written');
}
