// Shared painting helpers for Casa Limón scene art.
import { Raster, P, rgb, rgba, mix, rng, clamp, smooth, lerp, bayer, SKY_RAMP, WATER_RAMP, pickRamp } from '../pixel.mjs';

export const C = Object.fromEntries(Object.entries(P).map(([k, v]) => [k, rgb(v)]));
export const X = {
  sand: rgb('#dcbd90'), sandDark: rgb('#a98862'), sandLight: rgb('#f2ddb8'),
  wood: rgb('#7a5a4a'), woodDark: rgb('#3c2d3d'), woodLight: rgb('#c79a6e'),
  grass: rgb('#25533a'), grassLight: rgb('#3e8654'), grassMid: rgb('#2e6b45'),
  ocean: rgb('#164a2b'), oceanDeep: rgb('#103a22'), oceanNavy: rgb('#0a2817'),
  teal: rgb('#4c9f72'), tealDark: rgb('#2a6444'), green: C.green, greenDark: C.greenDark,
};

export function paintSky(r, yMax, { ramp = SKY_RAMP, top = 0.2, bottom = 0.62, exp = 1.15, glow = null, dither = 0.85 } = {}) {
  for (let y = 0; y < yMax; y++) for (let x = 0; x < r.w; x++) {
    let t = top + (bottom - top) * Math.pow(y / Math.max(1, yMax - 1), exp);
    if (glow) {
      const dx = (x - glow.x) / glow.rx, dy = (y - glow.y) / glow.ry;
      t += (glow.amt ?? 0.4) * Math.exp(-(dx * dx + dy * dy));
    }
    r.set(x, y, pickRamp(ramp, clamp(t), x, y, dither));
  }
}

export function paintSea(r, y0, { ramp = WATER_RAMP, top = 0.44, bottom = 0.22, glow = null, dither = 0.85 } = {}) {
  const H = r.h;
  for (let y = y0; y < H; y++) for (let x = 0; x < r.w; x++) {
    const d = (y - y0) / Math.max(1, H - y0);
    let t = top - (top - bottom) * Math.pow(d, 1.15) + 0.16 * Math.exp(-(y - y0) / 3);
    if (glow) {
      const dx = (x - glow.x) / glow.rx;
      t += (glow.amt ?? 0.32) * Math.exp(-(dx * dx)) * Math.exp(-d * 1.5);
    }
    r.set(x, y, pickRamp(ramp, clamp(t), x, y, dither));
  }
}

export function glint(r, y, nearX, nearW, base = 0.55, cols = [C.blue3, C.cream, C.blue4]) {
  for (let x = 0; x < r.w; x++) {
    const near = nearest => Math.exp(-(((x - nearX) / nearW) ** 2));
    const p = base + 0.4 * near();
    if (bayer(x, y) < p) r.set(x, y, near() > 0.45 ? cols[1] : cols[0]);
  }
}

export function cloudBand(r, x0, x1, y, thick, cols, seed = 1) {
  const rand = rng(seed);
  const len = x1 - x0;
  if (len < 4) return;
  for (let t = 0; t < thick; t++) {
    const inset = t === 0 || t === thick - 1 ? Math.round(len * 0.14) : 0;
    for (let x = x0 + inset; x <= x1 - inset; x++) {
      if (rand() < 0.07) continue;
      const edge = x < x0 + inset + 2 || x > x1 - inset - 2;
      r.set(x, y + t, edge || rand() < 0.28 ? cols[0] : cols[Math.min(cols.length - 1, 1 + Math.floor(rand() * (cols.length - 1)))]);
    }
  }
}

export function dottedLine(r, x0, x1, y, cols, seed = 3, gap = 0.55) {
  const rand = rng(seed);
  for (let x = x0; x <= x1; x++) if (rand() > gap) r.set(x, y, cols[Math.floor(rand() * cols.length)]);
}

export function disc(r, cx, cy, rad, fill, edge = null, halo = null) {
  const R = Math.ceil(rad + (halo ? halo.rx : 2));
  for (let y = Math.floor(cy - R); y <= Math.ceil(cy + R); y++) for (let x = Math.floor(cx - R); x <= Math.ceil(cx + R); x++) {
    const d = Math.hypot(x - cx, y - cy);
    if (d <= rad + 0.2) r.set(x, y, edge && d > rad - 0.8 ? edge : fill);
    else if (halo && d <= rad + halo.r) {
      const p = halo.p * (1 - (d - rad) / halo.r);
      if (bayer(x, y) < p) r.set(x, y, halo.c);
    }
  }
}

export function grid(r) {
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

export function palm(r, bx, by, h, lean, dark, light, accent = null) {
  for (let i = 0; i <= h; i++) {
    const t = i / h;
    const x = Math.round(bx + lean * (1 - Math.pow(1 - t, 2.1)));
    const y = by - i;
    r.set(x, y, i % 5 === 0 ? light : dark);
    if (i < h * 0.3) r.set(x + 1, y, dark);
  }
  const tx = Math.round(bx + lean), ty = by - h;
  const fronds = [[-1, 0.15, h * 0.6, 1], [1, 0.15, h * 0.6, 1], [-1, 0.55, h * 0.45, 0.9], [1, 0.55, h * 0.45, 0.9], [-0.7, -0.25, h * 0.38, 0.8], [0.7, -0.25, h * 0.38, 0.8]];
  for (const [dx, arch, len, drop] of fronds) {
    const steps = Math.max(4, Math.round(len));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const fx = Math.round(tx + dx * len * t * 1.15);
      const fy = Math.round(ty + arch * len * 0.35 * t - len * 0.2 * Math.sin(t * Math.PI) + drop * len * 0.5 * t * t);
      r.set(fx, fy, s > steps * 0.72 ? light : dark);
      if (s % 3 === 1 && s < steps * 0.85) { r.set(fx, fy + 1, dark); r.set(fx + (dx >= 0 ? 1 : -1), fy + 1, dark); }
    }
  }
  r.rect(tx - 1, ty - 1, 2, 2, light);
  if (accent) { r.set(tx + 1, ty + 2, accent); r.set(tx - 2, ty + 1, accent); }
}

export function broadleaf(r, cx, cy, rx, ry, dark, mid, accent = null, seed = 3) {
  const rand = rng(seed);
  r.ellipse(cx, cy, rx, ry, dark);
  for (let i = 0; i < rx * ry * 0.9; i++) {
    const x = Math.round(cx + (rand() * 2 - 1) * rx * 0.82), y = Math.round(cy + (rand() * 2 - 1) * ry * 0.76);
    if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 0.9) r.set(x, y, rand() < 0.55 ? mid : dark);
  }
  if (accent) for (let i = 0; i < 4; i++) {
    const x = Math.round(cx + (rand() * 2 - 1) * rx * 0.65), y = Math.round(cy - ry * 0.35 + (rand() * 2 - 1) * ry * 0.3);
    r.set(x, y, accent); if (rand() < 0.5) r.set(x + 1, y, accent);
  }
}

// Simplified sailboat for scene art. waterY = row of hull top.
export function sail(r, x, waterY, s = 1, opts = {}) {
  const { hull = C.navy, edge = C.blue6, sailC = C.cream, shade = C.blue3, accent = C.coral, refl = true } = opts;
  const len = Math.max(6, Math.round(18 * s));
  const depth = Math.max(1, 2.6 * s);
  for (let i = 0; i < len; i++) {
    const t = i / (len - 1);
    const d = Math.round(1 + depth * Math.sin(Math.PI * t));
    for (let k = 0; k < Math.max(1, d); k++) r.set(x + i, waterY + k, k === 0 ? edge : hull);
  }
  r.set(x - 1, waterY - 1, hull); r.set(x + len, waterY - 1, hull);
  const mastH = Math.max(8, Math.round(21 * s)), mx = x + Math.round(len * 0.52);
  r.vline(mx, waterY - mastH, waterY - 1, hull);
  const mainW = Math.max(4, Math.round(11 * s));
  for (let yy = 1; yy < mastH - 2; yy++) {
    const wgt = Math.round(mainW * (yy / (mastH - 2)) ** 0.9);
    for (let k = 1; k <= wgt; k++) r.set(mx + k, waterY - mastH + 2 + yy, k >= wgt - 1 ? shade : sailC);
  }
  const jibW = Math.max(3, Math.round(mainW * 0.55)), jibH = Math.round((mastH - 4) * 0.72);
  for (let yy = 1; yy < jibH; yy++) {
    const wgt = Math.round(jibW * (yy / jibH) ** 1.1);
    for (let k = 1; k <= wgt; k++) r.set(mx - k, waterY - jibH + 1 + yy, k >= wgt ? shade : sailC);
  }
  r.set(mx + 1, waterY - mastH, accent); r.set(mx + 2, waterY - mastH, accent); r.set(mx + 2, waterY - mastH + 1, accent);
  if (refl) {
    const rand = rng(Math.round(x * 13 + waterY * 7));
    const rows = Math.max(3, Math.round(8 * s));
    for (let row = 0; row < rows; row++) {
      const w = Math.round(len * 0.8 * (1 - row / rows * 0.6));
      let px = x + Math.round((len - w) / 2 + (rand() * 2 - 1) * 2);
      const end = px + w;
      while (px < end) {
        const seg = 1 + Math.floor(rand() * 4), col = rand() < 0.3 ? shade : (rand() < 0.5 ? edge : hull);
        for (let k = 0; k < seg && px + k < end; k++) r.set(px + k, waterY + 3 + row, col);
        px += seg + (rand() < 0.45 ? 1 : 0);
      }
    }
  }
}

export function launch(r, x, waterY, s = 1, opts = {}) {
  const { hull = C.navy, edge = C.blue6, canopy = C.cream, canopyShade = C.blue3, accent = C.coral, refl = true } = opts;
  const len = Math.max(6, Math.round(15 * s));
  for (let i = 0; i < len; i++) {
    const t = i / (len - 1);
    const d = Math.max(1, Math.round((1 + 1.5 * Math.sin(Math.PI * t)) * Math.max(0.8, s)));
    for (let k = 0; k < d; k++) r.set(x + i, waterY + k, k === 0 ? edge : hull);
  }
  r.set(x - 1, waterY - 1, hull); r.set(x + len - 1, waterY - 1, hull);
  r.vline(x - 1, waterY - 2, waterY + 1, hull);
  const cw = Math.max(4, Math.round(8 * s)), cx = x + Math.round(len * 0.38), cy = waterY - Math.max(4, Math.round(6 * s));
  if (s >= 0.55) {
    r.vline(cx + 1, cy, waterY - 1, C.navy); r.vline(cx + cw, cy + 1, waterY - 1, C.navy);
    r.rect(cx, cy, cw + 3, Math.max(1, Math.round(2 * s)), canopy);
    r.hline(cx, cx + cw + 2, cy + Math.max(1, Math.round(2 * s)) - 1, canopyShade);
    r.set(cx + cw + 2, cy, accent);
  }
  if (refl) {
    const rand = rng(Math.round(x * 5 + waterY));
    for (let row = 0; row < Math.max(2, Math.round(4 * s)); row++) {
      for (let k = 0; k < Math.round(len * (0.7 - row * 0.15)); k++) {
        const px = x + Math.round(len * 0.15 + k + (rand() * 2 - 1) * 2);
        if (rand() < 0.75) r.set(px, waterY + 2 + row, rand() < 0.4 ? edge : hull);
      }
    }
  }
}

export function dashes(r, y0, y1, cols, { seed = 7, density = 0.05, minLen = 2, maxLen = 6, x0 = 0, x1 = r.w } = {}) {
  const rand = rng(seed);
  const count = Math.round((x1 - x0) * (y1 - y0) * density);
  for (let i = 0; i < count; i++) {
    const px = x0 + Math.floor(rand() * (x1 - x0)), py = y0 + Math.floor(rand() * (y1 - y0));
    const len = minLen + Math.floor(rand() * (maxLen - minLen + 1));
    const c = cols[Math.floor(rand() * cols.length)];
    for (let k = 0; k < len; k++) { if (k > len / 2 && rand() < 0.3) continue; r.set(px + k, py, c); }
  }
}
