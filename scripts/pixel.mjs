// Tiny pixel-art toolkit: integer-cell RGBA rasters, nearest-neighbour export.
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

export function rgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
}
export function rgba(hex, a = 1) {
  const c = rgb(hex);
  c[3] = Math.round(a * 255);
  return c;
}
export function mix(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
    Math.round((a[3] ?? 255) + ((b[3] ?? 255) - (a[3] ?? 255)) * t),
  ];
}
export function clamp(v, a = 0, b = 1) { return Math.max(a, Math.min(b, v)); }
export function smooth(t) { t = clamp(t); return t * t * (3 - 2 * t); }
export function lerp(a, b, t) { return a + (b - a) * t; }

export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];
export function bayer(x, y) { return (BAYER4[y & 3][x & 3] + 0.5) / 16; }

export const P = {
  ink: '#08130D',
  navy: '#0A2817',
  tide: '#103A22',
  sea: '#164A2B',
  blue6: '#23643B',
  blue5: '#3B8354',
  blue4: '#63A678',
  blue3: '#9CC7A8',
  blue2: '#D2E6D5',
  mist: '#EEF5EF',
  paper: '#FEFEFE',
  cream: '#FFF6DE',
  sun: '#FFE6A0',
  coral: '#F06B4D',
  coralDark: '#C94A36',
  mango: '#F3AE4B',
  green: '#2F6B3A',
  greenDark: '#1B4426',
  teal: '#4C9F72',
  wood: '#5C4A46',
};

// Green ramps used for skies and water. Dark -> light.
export const SKY_RAMP = [
  '#0B2419', '#0F2D20', '#133727', '#17422E', '#1B4D36', '#225A3F',
  '#2B6A4A', '#387D58', '#4C9268', '#6DAE84', '#9ACAA9', '#CDE5D2', '#F7F3E1',
];
export const WATER_RAMP = [
  '#0A2116', '#0D291B', '#112F20', '#143826', '#18412C', '#1D4C33',
  '#24593D', '#2E6847', '#3B7A54', '#4F9066', '#6EAC83', '#A8CFB2',
];
export const COOL_GREY_RAMP = ['#333D35', '#455046', '#5A665B', '#748074', '#909C90', '#B9C4B8', '#DCE6DC'];

export class Raster {
  constructor(w, h, bg = null) {
    this.w = w; this.h = h;
    this.d = new Uint8ClampedArray(w * h * 4);
    if (bg) this.fill(bg);
  }
  fill(c) {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) this.set(x, y, c);
  }
  set(x, y, c) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = c[3] ?? 255;
  }
  blend(x, y, c, alpha = 1) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    const a = ((c[3] ?? 255) / 255) * alpha;
    this.d[i] = Math.round(this.d[i] * (1 - a) + c[0] * a);
    this.d[i + 1] = Math.round(this.d[i + 1] * (1 - a) + c[1] * a);
    this.d[i + 2] = Math.round(this.d[i + 2] * (1 - a) + c[2] * a);
    this.d[i + 3] = Math.min(255, Math.round(this.d[i + 3] + a * 255));
  }
  get(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return [0, 0, 0, 0];
    const i = (y * this.w + x) * 4;
    return [this.d[i], this.d[i + 1], this.d[i + 2], this.d[i + 3]];
  }
  rect(x, y, w, h, c) {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.set(xx, yy, c);
    return this;
  }
  blendRect(x, y, w, h, c, alpha = 1) {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.blend(xx, yy, c, alpha);
    return this;
  }
  clear(x, y, w, h) { return this.rect(x, y, w, h, [0, 0, 0, 0]); }
  hline(x0, x1, y, c) { for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) this.set(x, y, c); return this; }
  vline(x, y0, y1, c) { for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) this.set(x, y, c); return this; }
  line(x0, y0, x1, y1, c) {
    let dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
    let dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.set(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
    return this;
  }
  // Filled ellipse, optionally dithered with a second colour.
  ellipse(cx, cy, rx, ry, c, c2 = null, density = 0.5) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const v = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
        if (v <= 1) {
          if (c2 && ((x + y * 2) & 1 ? 0.25 : 0.75) > 1 - density) this.set(x, y, c2);
          else this.set(x, y, c);
        }
      }
    }
    return this;
  }
  // Rasterise a polygon given [[x,y],...] in grid cells.
  poly(points, c) {
    const ys = points.map((p) => p[1]);
    const minY = Math.floor(Math.min(...ys)), maxY = Math.ceil(Math.max(...ys));
    for (let y = minY; y <= maxY; y++) {
      const nodes = [];
      const yy = y + 0.5;
      for (let i = 0; i < points.length; i++) {
        const [x1, y1] = points[i];
        const [x2, y2] = points[(i + 1) % points.length];
        if ((y1 <= yy && y2 > yy) || (y2 <= yy && y1 > yy)) {
          nodes.push(x1 + ((yy - y1) / (y2 - y1)) * (x2 - x1));
        }
      }
      nodes.sort((a, b) => a - b);
      for (let i = 0; i + 1 < nodes.length; i += 2) {
        for (let x = Math.ceil(nodes[i] - 0.5); x <= Math.floor(nodes[i + 1] - 0.5); x++) this.set(x, y, c);
      }
    }
    return this;
  }
  // Per-pixel painter. fn(x, y) returns colour or null.
  paint(x, y, w, h, fn) {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) {
      const c = fn(xx, yy);
      if (c) this.set(xx, yy, c);
    }
    return this;
  }
  // Copy another raster with transparency onto this one.
  blit(src, x = 0, y = 0) {
    for (let yy = 0; yy < src.h; yy++) for (let xx = 0; xx < src.w; xx++) {
      const c = src.get(xx, yy);
      if (c[3] > 0) this.blend(x + xx, y + yy, c, c[3] / 255);
    }
    return this;
  }
}

// Ordered-dither gradient. tFn(x,y) returns 0..1 mapped across the ramp.
export function ditherRamp(r, x, y, w, h, tFn, ramp, opts = {}) {
  const cols = ramp.map(hexOrRgb);
  const { dither = 0.9, yMax = h, xMax = w } = opts;
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      let t = clamp(tFn(xx - x, yy - y, w, h));
      const f = t * (cols.length - 1);
      let lo = Math.floor(f), hi = Math.ceil(f);
      const frac = f - lo;
      const b = bayer(xx, yy);
      const idx = frac > 0.5 + (b - 0.5) * dither ? hi : lo;
      r.set(xx, yy, cols[clamp(idx, 0, cols.length - 1)]);
    }
  }
}
export function hexOrRgb(c) { return typeof c === 'string' ? rgb(c) : c; }

export function pickRamp(ramp, t, x, y, dither = 1) {
  const cols = ramp.map(hexOrRgb);
  const f = clamp(t) * (cols.length - 1);
  const lo = Math.floor(f), hi = Math.ceil(f);
  const frac = f - lo;
  const b = bayer(x, y);
  return cols[clamp(frac > 0.5 + (b - 0.5) * dither ? hi : lo, 0, cols.length - 1)];
}

// Sparse random dashes across a rectangle, for water texture.
export function waveDashes(r, x, y, w, h, colors, opts = {}) {
  const { seed = 7, density = 0.05, minLen = 2, maxLen = 7, alpha = 1 } = opts;
  const rand = rng(seed);
  const count = Math.round(w * h * density);
  for (let i = 0; i < count; i++) {
    const px = x + Math.floor(rand() * w);
    const py = y + Math.floor(rand() * h);
    const len = minLen + Math.floor(rand() * (maxLen - minLen + 1));
    const c = colors[Math.floor(rand() * colors.length)];
    for (let k = 0; k < len; k++) {
      if (k > len * 0.5 && rand() < 0.25) continue;
      if (alpha >= 1) r.set(px + k, py, c); else r.blend(px + k, py, c, alpha);
    }
  }
}

export async function savePNG(raster, outFile, scale = 1) {
  await mkdir(dirname(outFile), { recursive: true });
  const W = raster.w * scale, H = raster.h * scale;
  let img = sharp(Buffer.from(raster.d), { raw: { width: raster.w, height: raster.h, channels: 4 } });
  if (scale !== 1) img = img.resize(W, H, { kernel: 'nearest' });
  await img.png({ compressionLevel: 9, palette: false }).toFile(outFile);
  return { file: outFile, width: W, height: H };
}
