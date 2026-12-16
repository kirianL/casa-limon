// Fleet scenes (208x31 cells, x6 = 1248x186) and the CTA jetty (240x40 cells, x6 = 1440x240).
import { Raster, rgb, mix, rng, clamp, smooth, bayer, SKY_RAMP, WATER_RAMP, pickRamp, savePNG } from '../pixel.mjs';
import { C, X, paintSky, paintSea, glint, disc, sail, launch, palm } from './common.mjs';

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
const OCEAN = X.ocean, DEEP = X.oceanDeep, NAVY = X.oceanNavy;

function jettyArt(lit) {
  const W = 240, H = 40, top = 12, r = new Raster(W, H);
  const ramp = [OCEAN, OCEAN, DEEP, DEEP, NAVY, NAVY];
  for (let y = top; y < H; y++) {
    const t = (y - top) / (H - top);
    for (let x = 0; x < W; x++) {
      const a = smooth(clamp((t - 0.03) / 0.2));
      if (bayer(x, y) < a) {
        let idx = Math.floor(clamp((t - 0.1) / 0.8) * (ramp.length - 1));
        const f = clamp((t - 0.1) / 0.8) * (ramp.length - 1) - idx;
        if (f > 0.5 + (bayer(x + 1, y) - 0.5) * 0.7) idx++;
        r.set(x, y, ramp[clamp(idx, 0, ramp.length - 1)]);
      }
    }
  }
  const horizon = 22;
  // horizon glint
  for (let x = 0; x < W; x++) {
    const near = Math.exp(-(((x - 198) / 30) ** 2));
    if (bayer(x, horizon) < 0.45 + near * 0.45) r.set(x, horizon, near > 0.45 ? C.cream : C.blue3);
  }
  // surface dashes
  const rand = rng(121);
  for (let i = 0; i < 150; i++) {
    const x = Math.floor(rand() * W), y = horizon + 1 + Math.floor(rand() * 5), len = 2 + Math.floor(rand() * 5);
    const c = rand() < 0.35 ? C.blue4 : rand() < 0.5 ? C.blue3 : C.blue6;
    for (let k = 0; k < len; k++) if (rand() > 0.2) r.set(x + k, y, c);
  }
  // moon
  disc(r, 198, 17, 4, C.cream, C.sun, { r: lit ? 9 : 6, p: lit ? 0.55 : 0.4, c: C.blue3 });
  r.rect(196, 16, 2, 2, C.paper); r.set(196, 16, C.paper);
  // moon reflection
  for (let y = horizon + 1; y < H; y++) for (let x = 182; x <= 214; x++) {
    const p = 0.66 * Math.exp(-(((x - 198) / 7.5) ** 2)) * Math.exp(-(y - horizon) / (lit ? 26 : 20));
    if (bayer(x, y) < p) r.set(x, y, bayer(x + 1, y) > 0.5 ? C.cream : bayer(x, y + 1) > 0.5 ? C.blue2 : C.blue3);
  }
  // small launch far left
  launch(r, 28, 26, 0.72, { canopy: C.blue3, canopyShade: C.blue4, hull: C.ink, edge: C.blue5, refl: true });
  launch(r, 16, 21, 0.42, { canopy: C.blue4, canopyShade: C.blue5, hull: C.ink, edge: C.blue5, refl: true });

  // jetty deck
  const dx0 = 70, dx1 = 150, dy = 26;
  r.rect(dx0, dy, dx1 - dx0, 2, C.ink); r.hline(dx0, dx1 - 1, dy, C.blue5); r.hline(dx0, dx1 - 1, dy + 1, C.navy);
  for (let px = dx0 + 4; px < dx1; px += 12) {
    r.vline(px, dy + 2, 36, C.ink); r.vline(px + 1, dy + 2, 35, C.navy); r.set(px, dy + 2, C.blue5);
    for (let k = 0; k < 4; k++) if ((px + k) % 2 === 0) r.set(px + k, 38 + (k % 2), C.navy);
  }
  // crates and barrels on the deck
  const crate = (x, y, w, h, c, hi, dk) => {
    r.rect(x, y, w, h, c); r.hline(x, x + w - 1, y, hi); r.hline(x, x + w - 1, y + h - 1, dk);
    for (let k = 2; k < w - 1; k += 3) r.vline(x + k, y + 1, y + h - 2, dk);
  };
  crate(82, 21, 9, 5, lit ? C.blue4 : C.blue5, lit ? C.blue3 : C.blue4, C.navy);
  crate(92, 22, 8, 4, lit ? C.cream : C.blue3, C.paper, C.blue5);
  crate(86, 16, 8, 5, lit ? C.coral : C.blue6, lit ? C.sun : C.blue5, C.navy);
  r.hline(88, 91, 18, lit ? C.cream : C.blue3);
  // lamp post at the end
  r.vline(146, 15, dy - 1, C.ink); r.vline(145, 16, dy - 1, C.navy);
  r.hline(140, 146, 15, C.ink); r.rect(139, 16, 3, 2, C.navy);
  if (lit) { disc(r, 140, 17, 1.4, C.sun, C.cream, { r: 6, p: 0.5, c: C.sun }); }
  else { r.set(140, 16, C.blue4); r.set(140, 17, C.blue5); }
  // sailboat moored beside the jetty
  sail(r, 154, 25, 1.02, {});
  // tiny far sail
  sail(r, 224, 24, 0.4, { refl: true });
  // little flag at jetty root
  r.vline(70, 19, dy, C.ink); r.poly([[70, 19], [75, 20], [70, 22]], C.coral);

  if (lit) {
    // garland of warm bulbs along the deck and reflections
    const cols = [C.sun, C.cream, C.coral, C.mango, C.sun, C.blue2];
    let i = 0;
    for (let x = 72; x <= 144; x += 4) {
      const y = dy + 3 + Math.round(Math.sin(x * 0.21) * 1.2);
      r.rect(x, y, 2, 2, cols[i % cols.length]); r.set(x, y, C.cream);
      if (i % 2 === 0) { r.set(x, y + 5 + (i % 3), cols[(i + 1) % 4]); r.set(x + 1, y + 5 + (i % 3), cols[(i + 1) % 4]); }
      i++;
    }
    // floating lanterns
    for (const [lx, ly, c] of [[22, 34, C.sun], [50, 37, C.cream], [110, 37, C.sun], [228, 34, C.coral], [176, 38, C.mango]]) {
      r.rect(lx, ly, 2, 2, c); r.set(lx, ly, C.cream);
      for (let k = 1; k < 4; k++) if (bayer(lx + k, ly + k) < 0.65) r.set(lx + (k % 2 ? 1 : 0), ly + 1 + k, c);
    }
    // warm sparkle on the water
    const rr = rng(77);
    for (let i2 = 0; i2 < 34; i2++) {
      const x = Math.floor(rr() * W), y = 29 + Math.floor(rr() * 9);
      if (rr() < 0.5) r.set(x, y, rr() < 0.5 ? C.sun : C.mango);
    }
  }
  return r;
}

export async function buildFleetAndJetty() {
  const counts = [3, 7, 11, 16];
  for (let i = 0; i < counts.length; i++) await savePNG(fleetArt(counts[i]), `${OUT}/fleet-${i}.png`, 6);
  await savePNG(jettyArt(false), `${OUT}/jetty.png`, 6);
  await savePNG(jettyArt(true), `${OUT}/jetty-lit.png`, 6);
  console.log('fleet and jetty written');
}
