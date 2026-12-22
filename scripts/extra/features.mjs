// Feature card art: 6 original scenes (130x72 cells, scaled x3 = 390x216).
import { Raster, rgb, rgba, mix, rng, clamp, smooth, bayer, pickRamp, savePNG } from '../pixel.mjs';
import { X, glint, cloudBand, disc, palm, broadleaf, sail, dashes } from './common.mjs';

const OUT = 'public/assets/art';

// Caribbean blue & turquoise palette matching the live hero scene
const C = {
  ink: rgb('#061522'),
  navy: rgb('#0A253A'),
  tide: rgb('#0F3E58'),
  sea: rgb('#145B78'),
  blue6: rgb('#197996'),
  blue5: rgb('#249FB0'),
  blue4: rgb('#4BC5C9'),
  blue3: rgb('#8CE2E4'),
  blue2: rgb('#CCF3F5'),
  mist: rgb('#EBF8F9'),
  paper: rgb('#FEFEFE'),
  cream: rgb('#FFF6DE'),
  sun: rgb('#FFE6A0'),
  coral: rgb('#F06B4D'),
  coralDark: rgb('#C94A36'),
  mango: rgb('#F3AE4B'),
  green: rgb('#2F6B3A'),
  greenDark: rgb('#1B4426'),
  teal: rgb('#35C9C8'),
  wood: rgb('#5C4A46'),
};

const CARIB_SKY_RAMP = [
  '#081E33', '#0B2B47', '#0F3B5E', '#134D75', '#18618C', '#1F76A3',
  '#2C8EBA', '#42A7CE', '#62BFDE', '#88D4EA', '#B4E6F2', '#DCF4F9', '#FFF6DE',
];
const CARIB_WATER_RAMP = [
  '#062133', '#082E45', '#0B3E59', '#0F526E', '#136A85', '#18849C',
  '#1F9EB0', '#2CB6BE', '#43C9C9', '#67DAD4', '#94E8DF', '#C9F6F0',
];

function paintSky(r, yMax, { top = 0.2, bottom = 0.62, exp = 1.15, glow = null, dither = 0.85 } = {}) {
  for (let y = 0; y < yMax; y++) for (let x = 0; x < r.w; x++) {
    let t = top + (bottom - top) * Math.pow(y / Math.max(1, yMax - 1), exp);
    if (glow) {
      const dx = (x - glow.x) / glow.rx, dy = (y - glow.y) / glow.ry;
      t += (glow.amt ?? 0.4) * Math.exp(-(dx * dx + dy * dy));
    }
    r.set(x, y, pickRamp(CARIB_SKY_RAMP, clamp(t), x, y, dither));
  }
}

function paintSea(r, y0, { top = 0.44, bottom = 0.22, glow = null, dither = 0.85 } = {}) {
  const H = r.h;
  for (let y = y0; y < H; y++) for (let x = 0; x < r.w; x++) {
    const d = (y - y0) / Math.max(1, H - y0);
    let t = top - (top - bottom) * Math.pow(d, 1.15) + 0.16 * Math.exp(-(y - y0) / 3);
    if (glow) {
      const dx = (x - glow.x) / glow.rx;
      t += (glow.amt ?? 0.32) * Math.exp(-(dx * dx)) * Math.exp(-d * 1.5);
    }
    r.set(x, y, pickRamp(CARIB_WATER_RAMP, clamp(t), x, y, dither));
  }
}

/* ---------------- Feature 1: puerto y faro ---------------- */
function container(r, x, y, wd, c) {
  r.rect(x, y, wd, 4, c);
  r.hline(x, x + wd - 1, y, mix(c, C.paper, 0.4));
  r.hline(x, x + wd - 1, y + 3, mix(c, C.ink, 0.35));
  for (let k = 1; k < wd - 1; k += 2) r.set(x + k, y + 1, mix(c, C.ink, 0.22));
}

function lighthouseMini(r, x, baseY, h, lit) {
  for (let i = 0; i < h - 6; i++) {
    const t = i / (h - 6), w = Math.round(4.2 - t * 1.4), yy = baseY - 1 - i, xx = x - Math.floor(w / 2);
    const stripe = Math.floor(i / 4) % 2 === 1;
    r.hline(xx, xx + w, yy, stripe ? C.sea : C.paper);
    r.set(xx, yy, stripe ? C.navy : C.blue4);
  }
  const gy = baseY - h + 5;
  r.rect(x - 3, gy, 7, 1, C.navy);
  r.rect(x - 2, gy - 4, 5, 4, C.navy);
  r.rect(x - 1, gy - 3, 3, 2, lit ? C.sun : C.blue6);
  r.set(x, gy - 2, lit ? C.paper : C.blue4);
  r.poly([[x - 2, gy - 4], [x, gy - 6], [x + 2, gy - 4]], C.coral);
  r.set(x, gy - 7, C.navy);
  r.rect(x - 1, baseY - 4, 2, 3, C.navy);
}

function feature1(alt) {
  const W = 130, H = 72, hz = 46, r = new Raster(W, H);
  paintSky(r, hz, { top: 0.2, bottom: 0.58, glow: { x: 104, y: 26, rx: 28, ry: 20, amt: 0.42 } });
  disc(r, 104, 27, 3.6, C.cream, C.sun, { r: 6, p: 0.4, c: C.blue2 });
  cloudBand(r, 70, 98, 12, 1, [C.blue5, C.blue4, C.blue3], 3);
  cloudBand(r, 82, 122, 9, 2, [C.blue5, C.blue6, C.blue4, C.blue3], 4);
  cloudBand(r, 96, 128, 19, 1, [C.blue4, C.blue3, C.blue2], 5);
  cloudBand(r, 54, 76, 16, 1, [C.blue5, C.blue5, C.blue4], 6);
  cloudBand(r, 8, 34, 12, 1, [C.blue5, C.blue6, C.blue5], 7);
  paintSea(r, hz, { top: 0.5, bottom: 0.27, glow: { x: 104, rx: 9, amt: 0.34 } });
  glint(r, hz, 104, 16, 0.52);
  // sun reflection column
  for (let y = hz + 2; y < 68; y++) for (let x = 92; x <= 116; x++) {
    const p = 0.55 * Math.exp(-(((x - 104) / 6) ** 2)) * Math.exp(-(y - hz) / 22);
    if (bayer(x, y) < p) r.set(x, y, bayer(x + 1, y) > 0.5 ? C.cream : C.blue2);
  }
  // distant cay right
  r.ellipse(82, hz + 1, 7, 2, C.tide); r.hline(76, 88, hz + 1, C.navy);
  // quay deck + pilings
  r.rect(0, 51, 102, 2, C.navy); r.hline(0, 101, 51, C.blue6);
  for (let px = 4; px < 100; px += 8) {
    r.vline(px, 53, 61, C.navy); r.vline(px + 1, 53, 61, C.tide);
    for (let k = 0; k < 3; k++) if ((px + k) % 2) r.set(px + k, 63 + (k % 2), C.navy);
  }
  // tower crane
  const cx = 20, top = 22;
  r.vline(18, top + 2, 51, C.navy); r.vline(19, top + 2, 51, C.blue6);
  r.vline(25, top + 2, 51, C.navy); r.vline(26, top + 2, 51, C.tide);
  for (let y = top + 6; y < 50; y += 6) {
    r.hline(18, 26, y, C.navy); r.line(19, y, 25, y + 5, C.tide); r.line(25, y, 19, y + 5, C.navy);
  }
  r.rect(15, top, 15, 4, C.navy); r.hline(15, 29, top, C.blue6); r.rect(20, top + 1, 4, 2, C.sun); r.set(20, top + 1, C.cream);
  r.rect(4, top - 2, 42, 2, C.navy); r.hline(4, 45, top - 2, C.blue6);
  r.line(20, top, 26, top - 12, C.navy); r.line(26, top - 12, 40, top - 2, C.navy); r.set(26, top - 12, C.coral);
  r.rect(4, top, 6, 3, C.navy); r.hline(4, 9, top + 1, C.blue6);
  r.vline(41, top, top + 13, C.navy); r.rect(38, top + 13, 7, 5, C.coral); r.hline(38, 44, top + 13, C.cream); r.hline(38, 44, top + 17, mix(C.coral, C.ink, 0.3));
  // containers
  container(r, 31, 47, 10, C.coral); container(r, 42, 47, 10, C.blue6); container(r, 53, 47, 9, C.blue4);
  container(r, 35, 43, 9, C.mango);
  if (alt) { container(r, 45, 43, 10, C.coral); container(r, 57, 43, 8, C.blue5); }
  // bodega
  r.poly([[68, 46], [78, 39], [89, 46], [88, 48], [69, 48]], alt ? C.navy : C.tide);
  r.line(69, 40, 78, 39, C.blue6); r.hline(68, 89, 47, C.coral);
  r.rect(71, 48, 16, 3, C.tide); r.hline(71, 86, 48, C.blue6);
  r.rect(72, 49, 2, 2, alt ? C.sun : C.blue4); r.rect(83, 49, 2, 2, alt ? C.mango : C.blue4); r.rect(78, 49, 2, 2, C.sun);
  for (const px of [71, 75, 79, 84, 87]) r.vline(px, 51, 57, C.navy);
  r.hline(70, 89, 53, C.navy);
  // lighthouse or lamp post at pier head
  if (alt) {
    lighthouseMini(r, 95, 51, 25, true);
    const ly = 51 - 25 + 4; // lantern row
    // light beams, dithered
    for (let k = 3; k < 34; k++) {
      const xr = 95 + 2 + k, yy = ly + Math.round(k * 0.1 + Math.sin(k * 0.35) * 0.8);
      if (bayer(xr, yy) < 0.55 * (1 - k / 38)) { r.set(xr, yy, C.cream); if (bayer(xr, yy + 1) < 0.3) r.set(xr, yy + 1, C.sun); }
      const xl = 95 - 2 - k, yl = ly - 1 + Math.round(k * 0.28);
      if (k < 18 && bayer(xl, yl) < 0.4 * (1 - k / 22)) r.set(xl, yl, C.cream);
    }
    for (let k = 0; k < 5; k++) { if (bayer(96 + k, ly + k) < 0.6 - k * 0.1) r.set(95 + 1 + k, ly + k, C.blue2); }
  } else {
    r.vline(95, 42, 51, C.navy); r.rect(94, 41, 3, 3, C.navy); r.set(95, 42, C.blue4); r.hline(93, 97, 51, C.navy);
  }
  // sailboats
  sail(r, 108, 59, 0.95, {});
  sail(r, 82, 49, 0.34, { refl: false });
  // water texture
  dashes(r, hz + 2, 70, [C.blue5, C.blue6, C.blue4, C.navy], { seed: 11, density: 0.035, minLen: 2, maxLen: 6 });
  return r;
}

/* ---------------- Feature 2: cocina de casa ---------------- */
function kitchenHouse(r, x, baseY, w, h, warm, alt) {
  const roofH = 12, bodyTop = baseY - h + roofH, peakX = x + Math.floor(w / 2);
  // stilts + deck
  for (let i = 0; i < 7; i++) {
    const px = x + 3 + Math.round((i / 6) * (w - 6));
    r.vline(px, baseY, baseY + 7, C.navy); r.set(px, baseY + 7, C.navy);
  }
  r.rect(x - 2, baseY, w + 4, 1, C.navy); r.hline(x - 1, x + w, baseY - 1, C.blue6);
  // walls
  r.rect(x, bodyTop, w, baseY - bodyTop, C.tide);
  r.rect(x, bodyTop, w, 2, C.blue6);
  for (let yy = bodyTop + 4; yy < baseY - 1; yy += 3) for (let xx = x + (yy % 2) * 2; xx < x + w; xx += 5) r.set(xx, yy, C.blue6);
  // roof
  r.poly([[x - 3, bodyTop + 2], [peakX, bodyTop - roofH + 1], [x + w + 3, bodyTop + 2], [x + w + 2, bodyTop + 4], [x - 2, bodyTop + 4]], C.navy);
  for (let s = 1; s < roofH - 1; s++) {
    const lx = Math.round(peakX - s * (w / 2 + 1) / roofH), rx = Math.round(peakX + s * (w / 2 + 1) / roofH), yy = bodyTop - s + 1;
    if (s % 2 === 0) { r.set(lx, yy, C.blue6); r.set(rx, yy, C.blue4); }
  }
  r.hline(x - 4, x + w + 4, bodyTop + 3, C.navy); r.hline(x - 3, x + w + 3, bodyTop + 4, C.coral);
  // bays
  const gap = 3, bays = 3, bayW = Math.floor((w - gap * (bays + 1)) / bays), bh = baseY - bodyTop - 9;
  for (let b = 0; b < bays; b++) {
    const bx = x + gap + b * (bayW + gap), by = bodyTop + 6;
    r.rect(bx, by, bayW, bh, mix(C.tide, C.ink, 0.55)); r.hline(bx, bx + bayW - 1, by, C.blue6);
    r.rect(bx, by + bh - 2, bayW, 2, C.blue6);
    const wx = bx + Math.floor(bayW / 2) - 1, wy = by + 2;
    r.rect(wx - 1, wy - 1, 5, 5, C.navy);
    if (warm) { r.rect(wx, wy, 3, 3, C.sun); r.set(wx, wy, C.cream); r.set(wx + 1, wy + 1, C.mango); r.set(wx + 2, wy + 2, C.mango); }
    else { r.rect(wx, wy, 3, 3, C.blue4); r.set(wx, wy, C.blue3); r.set(wx + 2, wy + 2, C.blue5); }
    r.vline(wx + 1, wy, wy + 2, C.navy);
    if (alt && b === 2) { r.rect(bx + 2, by + 1, 2, 2, C.coral); r.set(bx + 2, by + 1, C.cream); }
  }
  // garland of little lights
  if (alt) {
    const cols = [C.sun, C.coral, C.cream, C.teal, C.mango, C.sun, C.blue3];
    for (let k = 0; k < 12; k++) {
      const px = Math.round(x - 2 + k * (w + 4) / 11), py = Math.round(bodyTop + 6 + Math.sin((k / 11) * Math.PI) * 4);
      r.hline(px, px + 2, py, cols[k % cols.length]);
      if (k % 3 === 0) { r.set(px + 1, py + 1, cols[(k + 1) % cols.length]); }
    }
  }
}

function feature2(alt) {
  const W = 130, H = 72, hz = 44, r = new Raster(W, H);
  paintSky(r, hz, { top: 0.24, bottom: 0.62, glow: { x: 100, y: 34, rx: 28, ry: 15, amt: 0.3 } });
  disc(r, 100, 36, 4, C.cream, C.sun, { r: 5, p: 0.35, c: C.blue2 });
  cloudBand(r, 6, 38, 10, 1, [C.blue5, C.blue4, C.blue5], 21);
  cloudBand(r, 62, 86, 7, 1, [C.blue5, C.blue4, C.blue3], 22);
  cloudBand(r, 76, 112, 13, 2, [C.blue5, C.blue6, C.blue4, C.blue3], 23);
  cloudBand(r, 102, 128, 22, 1, [C.blue4, C.blue3, C.blue2], 24);
  cloudBand(r, 4, 24, 24, 1, [C.blue5, C.blue4, C.blue5], 25);
  paintSea(r, hz, { top: 0.5, bottom: 0.34, glow: { x: 100, rx: 8, amt: 0.28 } });
  glint(r, hz, 100, 14, 0.5);
  // shoreline foreground
  for (let y = 54; y < H; y++) for (let x = 0; x < W; x++) r.set(x, y, pickRamp([C.blue6, C.tide, C.navy, C.ink], clamp((y - 54) / 20), x, y, 0.9));
  // sandy yard
  const yard = (cx, cy, rx, ry, seed = 5) => {
    const rand = rng(seed);
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
      if (d <= 1 && bayer(x, y) < clamp(1.35 - d * 0.8 + (rand() - 0.5) * 0.25)) r.set(x, y, d > 0.72 || rand() < 0.22 ? X.sandDark : X.sand);
    }
  };
  yard(34, 65, 36, 8, 6);
  yard(92, 67, 30, 6, 7);
  // palms & foliage
  palm(r, 8, 61, 31, 4, C.navy, C.blue6, C.coral);
  palm(r, 17, 62, 22, -3, C.navy, C.tide, null);
  broadleaf(r, 123, 46, 8, 8, C.navy, C.tide, C.coral, 31);
  broadleaf(r, 118, 56, 6, 5, C.navy, C.greenDark, C.teal, 32);
  // plantain plant near the house
  for (const [dx, dy, rx, ry] of [[0, 0, 5, 2], [-4, 4, 5, 2], [4, 5, 5, 2], [1, 9, 4, 2]]) {
    r.ellipse(57 + dx, 52 + dy, rx, ry, C.greenDark); r.ellipse(57 + dx, 51 + dy, rx - 1.5, ry - 0.8, C.green);
  }
  r.vline(57, 56, 64, C.greenDark); r.set(60, 58, C.mango);
  // house
  kitchenHouse(r, 66, 57, 44, 31, alt, alt);
  // paper lantern on alt
  if (alt) {
    r.vline(61, 43, 46, C.blue4); r.rect(59, 46, 5, 5, C.sun); r.set(60, 47, C.cream); r.set(62, 49, C.mango); r.hline(59, 63, 46, C.coral); r.hline(59, 63, 50, C.coral);
    for (let k = 0; k < 6; k++) if (bayer(59 + k, 44 - (k % 2)) < 0.5) r.set(56 + k, 45 - (k % 3), C.sun);
  }
  // fogón + pot on the left foreground
  for (const [sx, sy, sr] of [[17, 67, 3], [23, 68, 3], [40, 68, 3], [45, 67, 2.4], [28, 69, 2.6], [36, 69, 2.6]]) {
    r.ellipse(sx, sy, sr, 2, C.blue5); r.ellipse(sx, sy - 0.6, sr - 1, 1, C.blue4);
  }
  // fire
  const fireCols = [C.coral, C.mango, C.sun, C.cream];
  const fw = alt ? 14 : 6, fx0 = 30 - Math.floor(fw / 2);
  for (let k = 0; k < fw; k++) {
    const hgt = (alt ? 4 : 2) + (k % 3 === 0 ? 1 : 0) + (alt && k % 4 === 0 ? 1 : 0);
    for (let j = 0; j < hgt; j++) r.set(fx0 + k, 67 - j, fireCols[Math.min(3, j + (k % 2))]);
  }
  if (alt) { r.set(24, 64, C.sun); r.set(37, 63, C.mango); r.set(33, 62, C.cream); }
  // pot
  r.ellipse(30, 62, 8, 4.2, C.ink); r.ellipse(30, 61.5, 7.4, 3.4, mix(C.ink, C.tide, 0.35));
  r.hline(21, 39, 59, C.ink); r.hline(22, 38, 58, C.blue4); r.set(23, 58, C.blue3);
  r.hline(22, 38, 60, C.coral);
  r.rect(39, 60, 3, 2, C.ink); r.set(42, 61, C.ink);
  if (alt) { r.set(27, 61, C.sun); r.set(32, 60, C.mango); }
  // steam
  if (alt) {
    for (const [sx, sy, rx, ry] of [[29, 52, 7, 4], [35, 44, 8, 5], [27, 37, 6, 4.5], [34, 30, 7, 4.5], [25, 25, 4, 3]]) {
      for (let y = Math.floor(sy - ry); y <= sy + ry; y++) for (let x = Math.floor(sx - rx); x <= sx + rx; x++) {
        const d = ((x - sx) / rx) ** 2 + ((y - sy) / ry) ** 2;
        if (d <= 1 && bayer(x, y) < 0.95 - d * 0.55) r.set(x, y, d < 0.4 ? C.paper : bayer(x + 1, y) < 0.5 ? C.mist : C.blue2);
      }
    }
  } else {
    for (let i = 0; i < 12; i++) { r.set(29 + Math.round(Math.sin(i * 0.8) * 1.5), 55 - i, i % 3 === 0 ? C.blue3 : C.blue4); }
    for (let i = 0; i < 8; i++) { r.set(33 - Math.round(Math.sin(i * 0.9) * 1.2), 54 - i, C.blue4); }
  }
  // little side table in alt
  if (alt) {
    r.rect(47, 65, 18, 2, X.woodLight); r.hline(47, 64, 66, X.wood); r.vline(49, 67, 71, C.navy); r.vline(62, 67, 71, C.navy);
    r.ellipse(52, 64, 3, 1.4, C.cream); r.ellipse(59, 64, 3, 1.4, C.cream);
    r.set(52, 63, C.coral); r.set(59, 63, C.mango); r.rect(55, 62, 2, 3, C.blue3);
  }
  // water dashes on the right
  dashes(r, hz + 2, 54, [C.blue5, C.blue6, C.blue4], { seed: 33, density: 0.04, maxLen: 5 });
  return r;
}

/* ---------------- Feature 3: calipso en el porche ---------------- */
function note(r, x, y, c, stem = 5) {
  r.rect(x, y, 2, 2, c); r.vline(x + 2, y - stem + 1, y + 1, c); r.rect(x + 2, y - stem, 2, 1, c);
}

function feature3(alt) {
  const W = 130, H = 72, hz = 44, r = new Raster(W, H);
  paintSky(r, hz, { top: 0.15, bottom: 0.56, glow: { x: 26, y: 29, rx: 22, ry: 15, amt: 0.4 } });
  const rand = rng(71);
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(rand() * W), y = Math.floor(rand() * 26);
    if (x < 62 && y < 22) continue;
    r.set(x, y, rand() > 0.6 ? C.cream : rand() > 0.3 ? C.blue3 : C.blue4);
  }
  cloudBand(r, 46, 78, 10, 1, [C.blue5, C.blue4, C.blue5], 41);
  cloudBand(r, 70, 104, 16, 1, [C.blue5, C.blue5, C.blue4], 42);
  disc(r, 26, 27, 5, C.cream, C.sun, { r: 7, p: 0.4, c: C.blue2 });
  paintSea(r, hz, { top: 0.48, bottom: 0.25, glow: { x: 26, rx: 8, amt: 0.34 } });
  glint(r, hz, 26, 15, 0.5);
  // moon reflection
  for (let y = hz + 2; y < 68; y++) for (let x = 12; x <= 40; x++) {
    const p = 0.58 * Math.exp(-(((x - 26) / 6.5) ** 2)) * Math.exp(-(y - hz) / 24);
    if (bayer(x, y) < p) r.set(x, y, bayer(x + 1, y) > 0.5 ? C.cream : C.blue2);
  }
  // tiny far sailboat on the left
  sail(r, 6, 53, 0.48, { refl: true });
  // palm behind porch
  palm(r, 50, 56, 27, -4, C.navy, C.blue6, C.coral);
  // porch floor + stilts
  r.rect(56, 54, 74, 2, C.navy); r.hline(56, 129, 54, C.blue6);
  for (let px = 59; px < 130; px += 8) { r.vline(px, 56, 63, C.navy); r.vline(px + 1, 56, 63, C.tide); }
  r.rect(56, 56, 74, 2, mix(C.navy, C.ink, 0.4));
  // back wall
  r.rect(62, 39, 64, 15, mix(C.tide, C.ink, 0.35));
  for (let yy = 42; yy < 54; yy += 3) for (let xx = 64 + (yy % 2) * 2; xx < 126; xx += 5) r.set(xx, yy, C.tide);
  // window
  r.rect(100, 41, 16, 11, C.navy); r.rect(101, 42, 14, 9, C.tide);
  if (alt) {
    for (let yy = 42; yy < 51; yy += 2) for (let xx = 101; xx < 115; xx += 2) { r.set(xx, yy, C.sun); r.set(xx + 1, yy, (xx + yy) % 4 === 0 ? C.cream : C.mango); }
  } else {
    for (let yy = 42; yy < 51; yy++) for (let xx = 101; xx < 115; xx++) r.set(xx, yy, (xx + yy * 2) % 5 === 0 ? C.blue4 : C.blue5);
  }
  r.vline(108, 42, 50, C.navy); r.hline(101, 114, 46, C.navy); r.hline(100, 115, 41, C.blue6);
  // shelf with bottles
  r.hline(68, 92, 46, X.wood);
  [71, 76, 82, 88].forEach((bx, i) => { r.rect(bx, 42, 2, 4, [C.coral, C.blue4, C.blue3, C.coral][i]); r.set(bx, 41, C.cream); });
  // roof
  r.poly([[50, 32], [130, 23], [130, 28], [52, 37]], C.navy);
  r.line(50, 32, 130, 23, C.blue6); r.line(52, 36, 130, 27, C.ink);
  r.line(52, 37, 130, 28, C.coral);
  // posts
  for (const px of [58, 93, 126]) { r.vline(px, 34, 54, C.navy); r.vline(px + 1, 34, 54, C.blue6); r.rect(px - 1, 53, 4, 1, C.navy); }
  // bench
  for (const px of [77, 99]) { r.vline(px, 43, 49, X.woodDark); }
  r.rect(76, 44, 24, 2, C.blue6); r.hline(76, 99, 44, alt ? X.woodLight : C.blue5);
  r.rect(74, 49, 28, 2, X.wood); r.hline(74, 101, 49, X.woodLight); r.hline(74, 101, 50, X.woodDark);
  for (const px of [76, 99]) r.vline(px, 51, 54, X.woodDark);
  // guitar leaning on the bench
  const gcol = alt ? C.mango : mix(C.mango, C.navy, 0.4), gcol2 = alt ? C.coral : X.wood;
  r.ellipse(86, 48, 4.5, 5, gcol); r.ellipse(86, 51, 3.4, 3, gcol);
  r.ellipse(86, 48.5, 1.6, 1.6, C.navy);
  r.line(88, 45, 96, 37, gcol2); r.line(89, 46, 97, 38, X.woodLight); r.rect(96, 35, 3, 3, gcol2);
  r.line(85, 51, 95, 41, alt ? C.cream : C.blue3);
  if (alt) { r.set(83, 49, C.coral); r.set(84, 50, C.coral); r.set(86, 46, C.cream); }
  // hanging bulb
  r.vline(68, 35, 40, C.blue4);
  if (alt) { disc(r, 68, 42, 2, C.sun, C.cream, { r: 5, p: 0.45, c: C.sun }); }
  else { r.rect(67, 41, 3, 3, C.blue4); r.set(67, 41, C.blue3); }
  // state B: string lights, notes, lantern
  if (alt) {
    const cols = [C.sun, C.coral, C.cream, C.teal, C.mango, C.blue3];
    const lights = [];
    for (let x = 52; x <= 128; x += 3) {
      const y = 36 + Math.round(5.2 * Math.sin(((x - 52) / 76) * Math.PI)) - Math.round((x - 52) * 0.06);
      lights.push([x, y]);
    }
    for (let i = 0; i < lights.length; i += 3) {
      const [lx, ly] = lights[i];
      r.rect(lx, ly + 1, 2, 2, cols[(i / 3) % cols.length]); r.set(lx, ly + 1, C.cream);
    }
    note(r, 72, 30, C.cream, 4); note(r, 80, 20, C.sun, 5); note(r, 90, 17, C.coral, 4);
    note(r, 110, 20, C.cream, 4); note(r, 117, 15, C.blue3, 5);
    // little paper flags at the far right
    for (let k = 0; k < 4; k++) { r.poly([[118 + k * 3, 29 - k * 0.4], [120 + k * 3, 33 - k * 0.4], [118 + k * 3, 31 - k * 0.4]], cols[k % 4]); }
  }
  dashes(r, hz + 2, 70, [C.blue5, C.blue6, C.blue4, C.navy], { seed: 44, density: 0.035, maxLen: 6, x0: 0, x1: 60 });
  dashes(r, 58, 70, [C.blue6, C.blue5, C.navy], { seed: 45, density: 0.03, maxLen: 5, x0: 60, x1: 130 });
  return r;
}

export async function buildFeatures() {
  await savePNG(feature1(false), `${OUT}/feature-1a.png`, 3);
  await savePNG(feature1(true), `${OUT}/feature-1b.png`, 3);
  await savePNG(feature2(false), `${OUT}/feature-2a.png`, 3);
  await savePNG(feature2(true), `${OUT}/feature-2b.png`, 3);
  await savePNG(feature3(false), `${OUT}/feature-3a.png`, 3);
  await savePNG(feature3(true), `${OUT}/feature-3b.png`, 3);
  console.log('feature scenes written');
}
