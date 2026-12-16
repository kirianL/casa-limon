// Racer sprites for the travel-time chart: 16x16 cells, transparent, scaled x2.
import { Raster, P, rgb, savePNG } from '../pixel.mjs';

const OUT = 'public/assets/art';
const C = Object.fromEntries(Object.entries(P).map(([k, v]) => [k, rgb(v)]));
const OCEAN = C.sea, TIDE = C.tide, CORAL = C.coral, SUN = C.sun, B4 = C.blue4, PAPER = C.paper;

function G(r, ox = 0, oy = 0) {
  return {
    px: (x, y, c) => r.set(ox + x, oy + y, c),
    rect: (x, y, w, h, c) => r.rect(ox + x, oy + y, w, h, c),
    hl: (x0, x1, y, c) => r.hline(ox + x0, ox + x1, oy + y, c),
    vl: (x, y0, y1, c) => r.vline(ox + x, oy + y0, oy + y1, c),
    ln: (x0, y0, x1, y1, c) => r.line(ox + x0, oy + y0, ox + x1, oy + y1, c),
    el: (cx, cy, rx, ry, c) => r.ellipse(ox + cx, oy + cy, rx, ry, c),
    poly: (pts, c) => r.poly(pts.map(([x, y]) => [ox + x, oy + y]), c),
  };
}
function ring(g, cx, cy, rad, c, thick = 1) {
  for (let y = Math.floor(cy - rad - 1); y <= Math.ceil(cy + rad + 1); y++)
    for (let x = Math.floor(cx - rad - 1); x <= Math.ceil(cx + rad + 1); x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d <= rad + 0.35 && d >= rad - thick + 0.25) g.px(x, y, c);
    }
}

const RACERS = {
  isla(g) {
    g.poly([[1, 14], [4, 10], [8, 9], [12, 10], [15, 14]], OCEAN);
    g.poly([[5, 11], [8, 10], [11, 11], [12, 13], [4, 13]], TIDE);
    g.vl(9, 4, 9, OCEAN); g.vl(10, 5, 9, TIDE);
    g.ln(9, 4, 5, 5, OCEAN); g.ln(9, 4, 6, 2, OCEAN); g.ln(9, 4, 13, 3, OCEAN); g.ln(9, 4, 13, 7, OCEAN);
    g.px(12, 2, SUN); g.px(13, 2, SUN); g.px(12, 3, SUN); g.px(13, 3, SUN);
  },
  muelle(g) {
    g.hl(1, 14, 8, OCEAN); g.hl(2, 14, 9, TIDE);
    for (const x of [3, 7, 11, 14]) { g.vl(x, 10, 14, OCEAN); g.vl(x + 1, 10, 13, TIDE); }
    g.vl(14, 3, 7, OCEAN); g.poly([[14, 3], [10, 4], [14, 5]], CORAL);
    g.hl(1, 4, 13, TIDE); g.hl(8, 10, 14, TIDE);
  },
  bus(g) {
    g.rect(1, 4, 14, 9, TIDE);
    g.rect(2, 5, 12, 7, PAPER);
    g.rect(2, 8, 12, 4, CORAL);
    for (const x of [3, 7, 11]) g.rect(x, 5, 3, 3, OCEAN);
    g.px(3, 5, B4); g.px(7, 5, B4); g.px(11, 5, B4);
    g.px(13, 10, SUN); g.px(14, 10, SUN);
    g.rect(2, 4, 3, 1, SUN); g.rect(6, 4, 3, 1, SUN);
    g.el(4, 13, 2, 2, TIDE); g.el(12, 13, 2, 2, TIDE);
    g.px(4, 13, PAPER); g.px(12, 13, PAPER);
    g.px(1, 6, TIDE); g.px(15, 8, TIDE);
  },
  ola(g) {
    g.poly([[1, 14], [1, 9], [3, 6], [6, 4], [10, 4], [13, 6], [11, 8], [8, 7], [7, 9], [10, 10], [14, 9], [15, 11], [15, 14]], OCEAN);
    g.ln(4, 8, 7, 5, B4); g.ln(9, 5, 12, 6, B4);
    g.px(11, 3, PAPER); g.px(12, 3, PAPER); g.px(13, 4, PAPER); g.px(9, 3, SUN); g.px(8, 2, SUN);
    g.hl(2, 13, 13, TIDE);
  },
  snorkel(g) {
    g.el(8, 8, 5, 3, OCEAN); g.px(8, 8, OCEAN); g.px(9, 8, OCEAN);
    g.poly([[3, 8], [1, 5], [1, 11]], TIDE);
    g.poly([[7, 5], [9, 3], [11, 5]], CORAL);
    g.px(11, 7, PAPER); g.px(11, 8, TIDE);
    g.rect(13, 3, 1, 1, TIDE); g.rect(14, 1, 1, 1, B4); g.rect(12, 1, 1, 1, B4);
  },
  bici(g) {
    ring(g, 4, 11, 3, OCEAN); ring(g, 12, 11, 3, OCEAN);
    g.ln(4, 11, 8, 6, OCEAN); g.ln(8, 6, 12, 11, OCEAN); g.ln(4, 11, 9, 11, TIDE); g.ln(8, 6, 9, 11, OCEAN);
    g.ln(8, 6, 7, 4, OCEAN); g.ln(6, 4, 9, 4, TIDE); g.ln(12, 11, 13, 5, OCEAN); g.ln(12, 5, 14, 5, TIDE);
    g.px(4, 11, SUN); g.px(12, 11, SUN);
  },
  tren(g) {
    g.rect(2, 6, 12, 6, OCEAN); g.rect(2, 3, 5, 4, TIDE); g.rect(3, 4, 3, 2, SUN);
    g.rect(10, 3, 2, 3, TIDE); g.rect(9, 2, 4, 1, TIDE);
    g.hl(2, 13, 7, B4);
    g.el(4, 13, 2, 2, TIDE); g.el(8, 13, 2, 2, TIDE); g.el(12, 13, 2, 2, TIDE);
    g.px(4, 13, SUN); g.px(8, 13, SUN); g.px(12, 13, SUN);
    g.poly([[13, 11], [15, 14], [13, 14]], CORAL);
    g.hl(1, 15, 15, TIDE);
  },
  palmera(g) {
    g.ln(6, 14, 8, 8, OCEAN); g.ln(7, 14, 9, 8, TIDE); g.ln(8, 9, 9, 5, OCEAN);
    g.ln(9, 5, 4, 5, OCEAN); g.ln(9, 5, 6, 2, OCEAN); g.ln(9, 5, 12, 1, OCEAN);
    g.ln(9, 5, 14, 4, TIDE); g.ln(9, 5, 13, 7, OCEAN); g.ln(9, 5, 6, 8, TIDE);
    g.px(9, 6, CORAL); g.px(10, 6, CORAL); g.hl(3, 7, 14, TIDE);
  },
  casa(g) {
    g.poly([[1, 7], [8, 2], [15, 7]], OCEAN);
    g.hl(3, 13, 7, TIDE);
    g.rect(4, 8, 9, 4, TIDE);
    g.rect(7, 9, 2, 2, SUN); g.rect(5, 9, 1, 2, OCEAN);
    g.vl(5, 12, 14, OCEAN); g.vl(11, 12, 14, OCEAN);
    g.hl(2, 14, 12, OCEAN); g.px(8, 1, CORAL); g.px(8, 0, SUN);
  },
  puente(g) {
    g.hl(1, 15, 8, OCEAN); g.hl(2, 14, 9, TIDE); g.hl(3, 13, 4, OCEAN);
    g.vl(3, 4, 8, OCEAN); g.vl(13, 4, 8, OCEAN);
    for (const x of [6, 8, 10]) g.vl(x, 4, 8, TIDE);
    // arch
    for (let x = 3; x <= 13; x++) {
      const t = (x - 8) / 5; const y = Math.round(14 - 5 * Math.sqrt(Math.max(0, 1 - t * t)));
      g.px(x, y, OCEAN); if (x > 4 && x < 12) g.px(x, y + 1, TIDE);
    }
    g.hl(1, 4, 14, TIDE); g.hl(12, 15, 14, TIDE);
    g.px(7, 12, B4); g.px(8, 11, B4);
  },
  montana(g) {
    g.poly([[0, 14], [5, 5], [8, 9], [11, 3], [16, 14]], OCEAN);
    g.poly([[11, 3], [13, 7], [11, 6], [10, 8], [9, 6]], B4);
    g.poly([[5, 5], [7, 8], [5, 7], [4, 9], [3, 8]], B4);
    g.poly([[12, 9], [16, 14], [10, 14]], TIDE);
    g.px(3, 3, SUN); g.px(4, 3, SUN); g.px(3, 4, SUN); g.px(4, 4, SUN);
    g.hl(1, 14, 14, TIDE);
  },
  lancha(g) {
    g.poly([[2, 10], [14, 10], [12, 13], [4, 13]], OCEAN);
    g.hl(4, 12, 12, TIDE); g.px(13, 11, CORAL);
    g.rect(5, 4, 7, 1, SUN); g.rect(5, 5, 7, 1, OCEAN);
    g.vl(5, 5, 10, OCEAN); g.vl(11, 5, 10, OCEAN);
    g.vl(4, 9, 10, OCEAN); g.rect(2, 10, 1, 3, TIDE);
    g.px(1, 13, CORAL);
    g.px(8, 8, TIDE); g.px(8, 9, SUN); g.px(3, 8, TIDE);
    g.hl(1, 3, 15, B4); g.hl(12, 15, 15, B4);
  },
  brujula(g) {
    ring(g, 8, 8, 6.4, OCEAN, 1.4);
    g.poly([[8, 1], [10, 8], [8, 15], [6, 8]], OCEAN);
    g.poly([[1, 8], [8, 6], [15, 8], [8, 10]], TIDE);
    g.rect(7, 7, 2, 2, SUN); g.px(8, 2, CORAL); g.px(8, 13, B4);
    g.px(2, 4, CORAL); g.px(13, 4, CORAL); g.px(2, 11, CORAL); g.px(13, 11, CORAL);
  },
};

export async function buildRacers() {
  const names = Object.keys(RACERS);
  for (let i = 0; i < names.length; i++) {
    const r = new Raster(16, 16);
    RACERS[names[i]](G(r));
    await savePNG(r, `${OUT}/racer-${String(i + 1).padStart(2, '0')}.png`, 2);
  }
  console.log('racers written:', names.length);
}
