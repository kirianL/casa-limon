// Fleet scenes (208x31 cells, x6 = 1248x186) and the CTA jetty (480x96 cells, x3 = 1440x288).
import { Raster, rgb, mix, rng, clamp, smooth, bayer, SKY_RAMP, WATER_RAMP, pickRamp, savePNG } from '../pixel.mjs';
import { C, X, paintSky, paintSea, glint, disc, sail, launch, palm } from './common.mjs';
import { JETTY_W, JETTY_H, PAL, paintLimonBackdrop } from '../../src/js/jetty-art.js';

const OUT = 'public/assets/art';

/* ============================ Fleet ============================ */
const BOATS = [
  [84, 23, 0.72], [132, 23, 0.74], [58, 18, 0.54], [118, 28, 0.9], [26, 17, 0.5],
  [44, 23, 0.68], [150, 11, 0.36], [92, 16, 0.48], [172, 22, 0.66], [70, 11, 0.34],
  [122, 18, 0.54], [64, 28, 0.86], [186, 18, 0.5], [40, 12, 0.36], [100, 12, 0.36], [160, 28, 0.84],
];

function fleetArt(n) {
  const W = 208, H = 31, hz = 7, r = new Raster(W, H);
  paintSky(r, hz, { top: 0.2, bottom: 0.62, glow: { x: 128, y: 5, rx: 30, ry: 7, amt: 0.42 } });
  cloudBandFleet(r, 84, 112, 2, 1, 3); cloudBandFleet(r, 140, 174, 3, 1, 4); cloudBandFleet(r, 26, 50, 1, 1, 5);
  paintSea(r, hz, { top: 0.5, bottom: 0.26, glow: { x: 128, rx: 13, amt: 0.36 } });
  glint(r, hz, 128, 28, 0.5);
  disc(r, 128, 4, 2.7, C.cream, C.sun, { r: 4, p: 0.4, c: C.blue2 });
  // moon reflection column
  for (let y = hz + 1; y < H; y++) for (let x = 112; x <= 144; x++) {
    const p = 0.58 * Math.exp(-(((x - 128) / 7.5) ** 2)) * Math.exp(-(y - hz) / 16);
    if (bayer(x, y) < p) r.set(x, y, bayer(x + 1, y) > 0.5 ? C.cream : C.blue2);
  }
  // distant shores
  for (let x = 0; x < 26; x++) {
    const top = Math.round(hz - 1 - 2.4 * smooth(1 - x / 26) - 0.8 * Math.sin(x * 0.4));
    for (let y = top; y < hz + 1; y++) r.set(x, y, y === top ? C.blue6 : C.tide);
  }
  for (let x = 184; x < W; x++) {
    const t = (x - 184) / (W - 184);
    const top = Math.round(hz - 1 - 3.6 * smooth(t) - 0.9 * Math.sin(t * 17));
    for (let y = top; y < hz + 1; y++) r.set(x, y, y === top ? C.blue6 : C.tide);
  }
  // small landmark: lighthouse left, palm right
  r.rect(5, hz - 7, 2, 6, C.paper); r.set(5, hz - 7, C.sun); r.set(6, hz - 8, C.coral); r.hline(4, 7, hz - 4, C.sea);
  palm(r, 196, hz - 3, 6, -1, C.navy, C.blue6, C.coral);
  palm(r, 201, hz - 3, 5, 1, C.navy, C.blue6);
  // boats
  for (let i = 0; i < Math.min(n, BOATS.length); i++) {
    const [x, y, s] = BOATS[i];
    sail(r, x, y, s, { accent: i % 4 === 0 ? C.coral : C.coral });
  }
  // water sparkle
  const rand = rng(91 + n);
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(rand() * W), y = 10 + Math.floor(rand() * 20);
    r.set(x, y, rand() < 0.5 ? C.blue5 : C.blue6);
    if (rand() < 0.4) r.set(x + 1, y, C.blue5);
  }
  return r;
}

function cloudBandFleet(r, x0, x1, y, thick, seed) {
  const rand = rng(seed);
  for (let x = x0; x <= x1; x++) {
    if (rand() < 0.15) continue;
    r.set(x, y, rand() < 0.5 ? C.blue5 : C.blue4);
    if (thick > 1 && rand() < 0.55) r.set(x, y + 1, rand() < 0.5 ? C.blue4 : C.blue3);
  }
}

/* ============================ Jetty ============================ */
const PAL_RGB = Object.fromEntries(Object.entries(PAL).map(([k, hex]) => [k, rgb(hex)]));

function jettyArt(lit) {
  const r = new Raster(JETTY_W, JETTY_H);
  const px = {
    set: (x, y, key) => r.set(Math.round(x), Math.round(y), PAL_RGB[key] || C[key]),
    rect: (x, y, w, h, key) => r.rect(Math.round(x), Math.round(y), Math.round(w), Math.round(h), PAL_RGB[key] || C[key]),
    hline: (x0, x1, y, key) => r.hline(Math.round(x0), Math.round(x1), Math.round(y), PAL_RGB[key] || C[key]),
    vline: (x, y0, y1, key) => r.vline(Math.round(x), Math.round(y0), Math.round(y1), PAL_RGB[key] || C[key]),
    line: (x0, y0, x1, y1, key) => r.line(Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1), PAL_RGB[key] || C[key]),
  };
  paintLimonBackdrop(px, { lit, includeDynamic: true });
  return r;
}

export async function buildFleetAndJetty() {
  const counts = [3, 7, 11, 16];
  for (let i = 0; i < counts.length; i++) await savePNG(fleetArt(counts[i]), `${OUT}/fleet-${i}.png`, 6);
  await savePNG(jettyArt(false), `${OUT}/jetty.png`, 3);
  await savePNG(jettyArt(true), `${OUT}/jetty-lit.png`, 3);
  console.log('fleet and jetty written');
}
