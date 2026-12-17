// A miniature of pixelcore's method for static sprites.
// Every sprite is a stack of surfaces. Each surface owns a shape (a mask), a
// form (which way its pixels face) and a material (a ramp). One key light is
// computed from the forms, never painted, and the result is snapped back to
// the material ramp with ordered dithering at the ramp boundaries.
import { Raster, rgb, bayer, clamp } from '../pixel.mjs';

const norm3 = (v) => {
  const m = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / m, v[1] / m, v[2] / m];
};

// Key light: upper-left, a little in front. Fill: cool bounce off the sea,
// lower-right and behind. No third lamp: every sprite is a small object under
// one sun and its own shadow.
export const KEY = norm3([-0.5, -0.66, 0.58]);
export const FILL = norm3([0.48, 0.62, 0.3]);
export const AMBIENT = 0.16;

// Material ramps, dark to light. Each step is a colour light actually makes on
// that material: shade leans cool and deep, light leans warm and pale.
export const RAMPS = {
  leaf: ['#0d2417', '#153a25', '#1f5133', '#2c6b45', '#46905f', '#79b184'],
  deep: ['#06140d', '#0a2417', '#10351f', '#17462b', '#215c39', '#3a7a50'],
  sand: ['#4a3a2a', '#7a6040', '#a98862', '#c9a878', '#e0c69c', '#f2ddb8'],
  wood: ['#2e2230', '#463338', '#5c4a46', '#7a5a4a', '#a07758', '#c79a6e'],
  canvas: ['#5d6f66', '#8fa79a', '#b9cbbf', '#dbe7dd', '#eef5ef', '#ffffff'],
  coral: ['#4d1913', '#7a281d', '#a83a2a', '#c94a36', '#ec6a4c', '#ff9d7d'],
  sun: ['#6b4415', '#96651f', '#c9912f', '#f3ae4b', '#ffc978', '#ffe9b0'],
  sea: ['#071a11', '#0b2a1a', '#114026', '#1a5735', '#2a7449', '#4c9f72'],
  metal: ['#2b3530', '#414f47', '#5a6b60', '#77897c', '#9aab9e', '#c1d2c6'],
  chalk: ['#6c8577', '#8ea798', '#b3c9bb', '#d5e4d9', '#eaf2ec', '#ffffff'],
};

// A mask is a 1-bit field built from the same geometry the old sprites used,
// so silhouettes stay recognisable and only the lighting changes.
export function M(w, h) {
  const m = new Uint8Array(w * h);
  const api = {
    m, w, h,
    set(x, y) {
      x |= 0; y |= 0;
      if (x >= 0 && y >= 0 && x < w && y < h) m[y * w + x] = 1;
    },
    rect(x, y, rw, rh) {
      for (let yy = y; yy < y + rh; yy++) for (let xx = x; xx < x + rw; xx++) api.set(xx, yy);
    },
    disc(cx, cy, r) { api.ellipse(cx, cy, r, r); },
    ellipse(cx, cy, rx, ry) {
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
        for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
          if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) api.set(x, y);
        }
    },
    ring(cx, cy, r, th = 1) {
      for (let y = Math.floor(cy - r - 1); y <= Math.ceil(cy + r + 1); y++)
        for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r + 1); x++) {
          const d = Math.hypot(x - cx, y - cy);
          if (d <= r + 0.35 && d >= r - th + 0.25) api.set(x, y);
        }
    },
    line(x0, y0, x1, y1, th = 1) {
      let dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
      let dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
      let err = dx + dy;
      for (;;) {
        if (th <= 1) api.set(x0, y0);
        else api.rect(x0 - ((th - 1) >> 1), y0 - ((th - 1) >> 1), th, th);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
      }
    },
    poly(pts) {
      const ys = pts.map((p) => p[1]);
      const minY = Math.floor(Math.min(...ys)), maxY = Math.ceil(Math.max(...ys));
      for (let y = minY; y <= maxY; y++) {
        const nodes = [];
        const yy = y + 0.5;
        for (let i = 0; i < pts.length; i++) {
          const [x1, y1] = pts[i];
          const [x2, y2] = pts[(i + 1) % pts.length];
          if ((y1 <= yy && y2 > yy) || (y2 <= yy && y1 > yy)) {
            nodes.push(x1 + ((yy - y1) / (y2 - y1)) * (x2 - x1));
          }
        }
        nodes.sort((a, b) => a - b);
        for (let i = 0; i + 1 < nodes.length; i += 2) {
          for (let x = Math.ceil(nodes[i] - 0.5); x <= Math.floor(nodes[i + 1] - 0.5); x++) api.set(x, y);
        }
      }
    },
    // Union another mask in, for grouped parts that share a form.
    add(other) { for (let i = 0; i < m.length; i++) m[i] |= other[i] ? 1 : 0; },
  };
  return api;
}

// Two-pass chamfer distance to the nearest empty cell, so the form is the
// shape's own thickness: edges turn away from the viewer, centres face it.
function distance(mask, w, h) {
  const INF = 1e6;
  const d = new Float32Array(w * h);
  for (let i = 0; i < d.length; i++) d[i] = mask[i] ? INF : 0;
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!mask[i]) continue;
    d[i] = Math.min(d[i],
      at(x - 1, y) + 1, at(x, y - 1) + 1,
      at(x - 1, y - 1) + 1.41, at(x + 1, y - 1) + 1.41);
  }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const i = y * w + x;
    if (!mask[i]) continue;
    d[i] = Math.min(d[i],
      at(x + 1, y) + 1, at(x, y + 1) + 1,
      at(x + 1, y + 1) + 1.41, at(x - 1, y + 1) + 1.41);
  }
  return d;
}

// Snap a lit amount to three tones of the ramp: shade, base and light.
// At sprite scale crisp bands read far better than a gradient: a dithered band
// across a flat facet turns into a checkerboard, which is what pixelcore's law
// against speckle warns about.
const LADDER = [1, 3, 4];
function snap(t, cols) {
  const f = clamp(t) * (LADDER.length - 1);
  return cols[Math.min(cols.length - 1, LADDER[Math.round(f)])];
}

export class Scene {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.layers = [];
  }
  // mat: a ramp name. form: 'bulge' | 'sphere' | 'plane' | 'cyl' | 'flat'.
  // normal: a fixed normal for 'plane'. tilt: shade bias.
  add(mask, { mat, form = 'bulge', normal = null, occl = true, gain = 1, shift = 0 } = {}) {
    this.layers.push({ mask: mask.m || mask, mat, form, normal, occl, gain, shift });
    return this;
  }
  bake() {
    const { w, h } = this;
    const out = new Raster(w, h);
    // Which layers sit nearer than this one, for contact shadows. Painting
    // itself runs back to front, so a nearer surface always covers a farther.
    const aheadMasks = [];
    let ahead = new Uint8Array(w * h);
    for (let li = this.layers.length - 1; li >= 0; li--) {
      aheadMasks[li] = ahead;
      const mask = this.layers[li].mask;
      const next = ahead.slice();
      for (let i = 0; i < mask.length; i++) if (mask[i]) next[i] = 1;
      ahead = next;
    }
    for (let li = 0; li < this.layers.length; li++) {
      const layer = this.layers[li];
      const mask = layer.mask;
      const cols = (RAMPS[layer.mat] || RAMPS.chalk).map(rgb);
      const d = distance(mask, w, h);
      let dmax = 0.0001;
      for (let i = 0; i < mask.length; i++) if (mask[i] && d[i] > dmax) dmax = d[i];

      const aheadMask = aheadMasks[li];

      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (!mask[i]) continue;
        let nx = 0, ny = 0, nz = 1;

        if (layer.form === 'flat') {
          out.set(x, y, cols[clamp(Math.round(((cols.length - 1) * 0.72) + layer.shift), 0, cols.length - 1)]);
          continue;
        } else if (layer.form === 'plane' && layer.normal) {
          [nx, ny, nz] = norm3(layer.normal);
        } else if (layer.form === 'cyl') {
          // Horizontal axis through the shape's centre line.
          let minX = w, maxX = -1;
          for (let xx = 0; xx < w; xx++) if (mask[y * w + xx]) { minX = Math.min(minX, xx); maxX = Math.max(maxX, xx); }
          const cx = (minX + maxX) / 2;
          const r = Math.max(1, (maxX - minX) / 2);
          const u = clamp((x - cx) / r, -1, 1);
          nx = Math.sin(u * Math.PI * 0.5);
          nz = Math.cos(u * Math.PI * 0.5);
        } else if (layer.form === 'sphere') {
          // Radial normal about the mask's centre of mass.
          let sx = 0, sy = 0, n = 0;
          for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) if (mask[yy * w + xx]) { sx += xx; sy += yy; n++; }
          const cx = sx / n, cy = sy / n;
          let rx = 1, ry = 1;
          for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) if (mask[yy * w + xx]) {
            rx = Math.max(rx, Math.abs(xx - cx)); ry = Math.max(ry, Math.abs(yy - cy));
          }
          const u = (x - cx) / rx, v = (y - cy) / ry;
          nx = u; ny = v; nz = Math.sqrt(Math.max(0.05, 1 - u * u - v * v)) * 1.15;
        } else {
          // Bulge: the gradient of the shape's own thickness.
          const gx = at(d, x + 1, y, w, h) - at(d, x - 1, y, w, h);
          const gy = at(d, x, y + 1, w, h) - at(d, x, y - 1, w, h);
          const depth = clamp(d[i] / dmax, 0, 1);
          nx = -gx; ny = -gy; nz = 0.35 + depth * 0.95;
        }
        [nx, ny, nz] = norm3([nx, ny, nz]);

        const lam = Math.max(0, nx * KEY[0] + ny * KEY[1] + nz * KEY[2]);
        const fill = Math.max(0, nx * FILL[0] + ny * FILL[1] + nz * FILL[2]);
        let t = (AMBIENT + layer.gain * 0.86 * lam + 0.16 * fill) + layer.shift * 0.14;

        if (layer.occl) {
          const shadow =
            (x > 0 && y > 0 && aheadMask && aheadMask[(y - 1) * w + x - 1]) ||
            (x > 0 && aheadMask && aheadMask[y * w + x - 1]) ||
            (y > 0 && aheadMask && aheadMask[(y - 1) * w + x]);
          if (shadow) t -= 0.24;
        }

        out.set(x, y, snap(t, cols, x, y));
      }
    }
    return out;
  }
}

function at(d, x, y, w, h) {
  if (x < 0 || y < 0 || x >= w || y >= h) return 0;
  return d[y * w + x];
}

// A recorder for line art: the same drawing verbs the marks were authored
// with, but each call becomes a named material's surface instead of a colour.
export function record(matOf) {
  const ops = [];
  const add = (c, fn) => ops.push({ mat: matOf(c), fn });
  return {
    ops,
    px: (x, y, c) => add(c, (m) => m.set(x, y)),
    rect: (x, y, w, h, c) => add(c, (m) => m.rect(x, y, w, h)),
    hl: (x0, x1, y, c) => add(c, (m) => m.rect(Math.min(x0, x1), y, Math.abs(x1 - x0) + 1, 1)),
    vl: (x, y0, y1, c) => add(c, (m) => m.rect(x, Math.min(y0, y1), 1, Math.abs(y1 - y0) + 1)),
    ln: (x0, y0, x1, y1, c) => add(c, (m) => m.line(x0, y0, x1, y1)),
    el: (cx, cy, rx, ry, c) => add(c, (m) => m.ellipse(cx, cy, rx, ry)),
    poly: (pts, c) => add(c, (m) => m.poly(pts)),
  };
}

// Relief shading for carved line art: a lit upper-left flank, a shaded
// lower-right flank, and a cast shadow that lifts the glyph off its panel.
export function bakeOps(ops, w, h, { shadow = false } = {}) {
  const out = new Raster(w, h);
  const built = ops.map((op) => {
    const m = M(w, h);
    op.fn(m);
    return { mask: m.m, mat: op.mat };
  });
  const solid = new Uint8Array(w * h);
  for (const { mask } of built) for (let i = 0; i < solid.length; i++) if (mask[i]) solid[i] = 1;

  const shade = rgb(RAMPS.deep[1]);
  for (const { mask } of built) {
    if (!shadow) break;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!mask[y * w + x]) continue;
      const sx = x + 1, sy = y + 1;
      if (sx >= w || sy >= h) continue;
      const i = sy * w + sx;
      if (!solid[i]) out.set(sx, sy, shade);
    }
  }

  for (const { mask, mat } of built) {
    // Filled masses are lit as volumes; hairline strokes are carved instead,
    // since a 1 px stroke has no interior for a volume normal to sit in.
    const d = distance(mask, w, h);
    let dmax = 0;
    for (let i = 0; i < mask.length; i++) if (mask[i] && d[i] > dmax) dmax = d[i];
    if (dmax >= 1.5) {
      const single = new Scene(w, h);
      single.add({ m: mask }, { mat });
      out.blit(single.bake());
      continue;
    }
    const cols = (RAMPS[mat] || RAMPS.chalk).map(rgb);
    const has = (x, y) => x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!mask[y * w + x]) continue;
      const ul = !has(x - 1, y - 1), u = !has(x, y - 1), l = !has(x - 1, y);
      const dr = !has(x + 1, y + 1), d = !has(x, y + 1), r = !has(x + 1, y);
      let step = 4;
      if (dr && !ul) step = 2;
      else if (ul && !dr) step = 5;
      else if (u && !d) step = 5;
      else if (d && !u) step = 3;
      else if (l && !r) step = 5;
      else if (r && !l) step = 3;
      out.set(x, y, cols[Math.min(cols.length - 1, step)]);
    }
  }
  return out;
}

// Read a sprite back as text, so a run can be checked without an image
// viewer: "lum" prints brightness in ten steps, a ramp name prints its steps.
export function ascii(raster, mat = "lum") {
  const cols = RAMPS[mat] ? RAMPS[mat].map(rgb) : null;
  const rows = [];
  for (let y = 0; y < raster.h; y++) {
    let line = '';
    for (let x = 0; x < raster.w; x++) {
      const c = raster.get(x, y);
      if (c[3] < 8) { line += '.'; continue; }
      if (!cols) {
        const l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
        line += String(Math.min(9, Math.floor(l / 25.6)));
        continue;
      }
      let best = 0, bestD = Infinity;
      cols.forEach((r, i) => {
        const dd = (c[0] - r[0]) ** 2 + (c[1] - r[1]) ** 2 + (c[2] - r[2]) ** 2;
        if (dd < bestD) { bestD = dd; best = i; }
      });
      line += String(best);
    }
    rows.push(line);
  }
  return rows.join('\n');
}

