// Regression test for the Blood WASM kernels against the JS reference
// implementations they replace in trace-jetty.mjs.
//
//   node scripts/blood/test-kernels.mjs
//
// The reference code below is a copy of the original JS passes: the kernels
// must match it bit for bit, including tie-breaking and float rounding.
import { loadBloodKernels } from "../blood-loader.mjs";

const W_R = 0.299, W_G = 0.587, W_B = 0.114;
const pack = (r, g, b) => (r << 16) | (g << 8) | b;
const unpack = (k) => [(k >> 16) & 255, (k >> 8) & 255, k & 255];
const same = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
const SKY = [22, 74, 43];
const SEA = [
  [60, 136, 114], [40, 108, 91], [26, 83, 70], [19, 66, 52], [16, 58, 34], [10, 40, 23],
];
const isSky = (c) => same(c, SKY);
const isSea = (c) => SEA.some((s) => same(s, c));
const dist = (a, b) => {
  const dr = a[0] - b[0], dg = a[1] - b[1], db = a[2] - b[2];
  return Math.sqrt(dr * dr * W_R + dg * dg * W_G + db * db * W_B);
};
const N8 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

function refPaletteLock(out, palette) {
  const nearest = (c) => {
    let best = palette[0], bd = Infinity;
    for (const p of palette) { const d = dist(c, p); if (d < bd) { bd = d; best = p; } }
    return best;
  };
  for (let i = 0; i < out.length; i++) out[i] = pack(...nearest(unpack(out[i])));
}

function refHaloPass(out, w, h) {
  const snap = new Uint32Array(out);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    const c = unpack(out[i]);
    if (isSky(c)) continue;
    const counts = new Map();
    for (const [dx, dy] of N8) {
      const k = out[i + dy * w + dx];
      counts.set(k, (counts.get(k) || 0) + 1);
    }
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1]);
    if (top.length < 2 || top[0][1] < 2 || top[1][1] < 2) continue;
    const A = unpack(top[0][0]), B = unpack(top[1][0]);
    if (same(c, A) || same(c, B)) continue;
    const ab = [B[0] - A[0], B[1] - A[1], B[2] - A[2]];
    const ac = [c[0] - A[0], c[1] - A[1], c[2] - A[2]];
    const len2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2;
    if (!len2) continue;
    const t = (ac[0] * ab[0] + ac[1] * ab[1] + ac[2] * ab[2]) / len2;
    if (t <= 0.12 || t >= 0.88) continue;
    const proj = [A[0] + ab[0] * t, A[1] + ab[1] * t, A[2] + ab[2] * t];
    if (dist(c, proj) > 8) continue;
    const dst = t < 0.5 ? A : B;
    if (isSea(c) && !isSea(dst)) continue;
    if (isSky(dst) && !isSky(A) && !isSky(B)) continue;
    snap[i] = pack(...dst);
  }
  let n = 0;
  for (let i = 0; i < w * h; i++) if (snap[i] !== out[i]) { out[i] = snap[i]; n++; }
  return n;
}

// Metrics: same fields as the JS report function.
function refMetrics(src, out) {
  const { w, h, rgb, alpha } = src;
  const colors = new Set();
  for (let i = 0; i < w * h; i++) colors.add(out[i]);
  let speckles = 0;
  const seen = new Uint8Array(w * h);
  for (let idx = 0; idx < w * h; idx++) {
    if (seen[idx]) continue;
    const c = out[idx];
    const stack = [idx]; seen[idx] = 1; let size = 0;
    while (stack.length) {
      const q = stack.pop(); size++;
      const qx = q % w, qy = (q / w) | 0;
      for (const [dx, dy] of N8) {
        const nx = qx + dx, ny = qy + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const ni = ny * w + nx;
        if (!seen[ni] && out[ni] === c) { seen[ni] = 1; stack.push(ni); }
      }
    }
    if (size <= 2) speckles += size;
  }
  let orphans = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    let alone = true;
    for (const [dx, dy] of N8) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      if (out[ny * w + nx] === out[i]) { alone = false; break; }
    }
    if (alone) orphans++;
  }
  let changed = 0, visible = 0;
  for (let i = 0; i < w * h; i++) {
    if (alpha[i] === 0) continue;
    visible++;
    if (out[i] !== rgb[i]) changed++;
  }
  return { colors: colors.size, orphans, speckles, changed, visible };
}

function refCutout(layer, alpha, w, h) {
  const scale = 8, cell = 4;
  const W = w * scale, H = h * scale;
  const buf = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = ((y / scale) | 0) * w + ((x / scale) | 0);
    const o = (y * W + x) * 4;
    if (alpha[i]) {
      const [r, g, b] = unpack(layer[i]);
      buf[o] = r; buf[o + 1] = g; buf[o + 2] = b; buf[o + 3] = 255;
    } else {
      const magenta = ((Math.floor(x / cell) + Math.floor(y / cell)) & 1) === 1;
      buf[o] = 255; buf[o + 1] = magenta ? 0 : 255; buf[o + 2] = 255; buf[o + 3] = 255;
    }
  }
  return buf;
}

function refOrphansIn(rgb, w, h, lm) {
  let n = 0;
  for (let y = lm.y; y < lm.y + lm.h; y++) for (let x = lm.x; x < lm.x + lm.w; x++) {
    const i = y * w + x;
    let alone = true;
    for (const [dx, dy] of N8) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      if (rgb[ny * w + nx] === rgb[i]) { alone = false; break; }
    }
    if (alone) n++;
  }
  return n;
}

// One despeckle/merge pass, mirroring components() + dominantNeighbor() and
// the rule loops: components are snapshotted first, then folded in order.
function refIslandPass(out, w, h, maxSize, contrast, share, dominance) {
  const comps = [];
  {
    const seen = new Uint8Array(w * h);
    for (let idx = 0; idx < w * h; idx++) {
      if (seen[idx]) continue;
      const c = out[idx];
      const stack = [idx]; seen[idx] = 1;
      const pixels = [];
      while (stack.length) {
        const q = stack.pop(); pixels.push(q);
        const qx = q % w, qy = (q / w) | 0;
        for (const [dx, dy] of N8) {
          const nx = qx + dx, ny = qy + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const ni = ny * w + nx;
          if (!seen[ni] && out[ni] === c) { seen[ni] = 1; stack.push(ni); }
        }
      }
      if (pixels.length <= maxSize) comps.push({ color: unpack(c), pixels });
    }
  }
  let n = 0;
  for (const comp of comps) {
    if (isSky(comp.color)) continue;
    const counts = new Map();
    const inComp = new Set(comp.pixels);
    for (const q of comp.pixels) {
      const qx = q % w, qy = (q / w) | 0;
      for (const [dx, dy] of N8) {
        const nx = qx + dx, ny = qy + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const ni = ny * w + nx;
        if (inComp.has(ni)) continue;
        counts.set(out[ni], (counts.get(out[ni]) || 0) + 1);
      }
    }
    let best = null, bn = -1, total = 0;
    for (const [k, c] of counts) { total += c; if (c > bn) { bn = c; best = k; } }
    if (best == null) continue;
    const dom = { color: unpack(best), count: bn, total };
    if (isSky(dom.color)) continue;
    if (isSea(comp.color) && !isSea(dom.color)) continue;
    if (dist(comp.color, dom.color) > contrast) continue;
    if (share > 0 && dom.count < dom.total * share) continue;
    if (dominance > 0 && dom.count < comp.pixels.length * dominance) continue;
    for (const q of comp.pixels) out[q] = pack(...dom.color);
    n += comp.pixels.length;
  }
  return n;
}

// Deterministic PRNG so a failure is reproducible.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const kernels = loadBloodKernels();
if (!kernels) {
  console.log("kernels.wasm not built; run npm run blood:build first");
  process.exit(0);
}

let failures = 0;
const check = (name, got, want) => {
  const ok = String(got) === String(want);
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `  got ${got} want ${want}`}`);
};

// Palette lock on the project's real palette over random pixels.
{
  const palette = [
    "#08130D", "#0A2817", "#103A22", "#164A2B", "#1E5836", "#23643B", "#2E7449", "#3B8354",
    "#134234", "#1A5346", "#286C5B", "#3C8872", "#5BA68F", "#7ED6CD", "#3E5E3E", "#6D7B4A",
    "#968B50", "#16381C", "#225023", "#326B2B", "#4B883A", "#6EA84D", "#94C86E", "#2EA63A",
    "#1D8A8A", "#39B5AC", "#3F9169", "#5CB586", "#83CFA2", "#AFDFBE", "#1C4A78", "#3170AD",
    "#4B83A0", "#7CB3CB", "#181C1A", "#2C352F", "#435046", "#647267", "#8B998E", "#B6C1B5",
    "#D9D2BF", "#FEFEFA", "#EDF0E1", "#FFF6DE", "#FFE6A0", "#F3AE4B", "#F5C438", "#EED38B",
    "#D1AA62", "#A47B41", "#85532E", "#5C371E", "#382112", "#7C3A22", "#B3522D", "#DF753E",
    "#8F1D1D", "#C92A2A", "#E63935",
  ].map((hex) => {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  });
  const rand = rng(7);
  const px = new Uint32Array(4096);
  for (let i = 0; i < px.length; i++) px[i] = Math.floor(rand() * 0xffffff) & 0xffffff;
  const want = new Uint32Array(px);
  refPaletteLock(want, palette);
  kernels.paletteLock(px, Uint32Array.from(palette.map((c) => pack(...c))));
  check("palette_lock", px.every((v, i) => v === want[i]), true);
}

// Halo pass: several grids, including ties, sky and sea edges.
for (const [w, h, seed] of [[37, 29, 1], [64, 64, 2], [120, 80, 3], [1, 5, 4], [8, 2, 5]]) {
  const palette = [
    [22, 74, 43], [60, 136, 114], [40, 108, 91], [26, 83, 70], [19, 66, 52], [16, 58, 34],
    [10, 40, 23], [254, 254, 250], [255, 246, 222], [240, 107, 77], [243, 174, 75],
    [92, 74, 70], [8, 19, 13], [132, 204, 130],
  ].map((c) => pack(...c));
  const rand = rng(seed);
  const px = new Uint32Array(w * h);
  for (let i = 0; i < px.length; i++) {
    // Neighbouring runs make 2-count ties common, like the real panorama.
    const k = rand() < 0.5 && i > 0 ? px[i - 1] : palette[Math.floor(rand() * palette.length)];
    px[i] = k;
  }
  const want = new Uint32Array(px);
  const wantN = refHaloPass(want, w, h);
  const gotN = kernels.haloPass(px, w, h);
  check(`halo_pass ${w}x${h} count`, gotN, wantN);
  check(`halo_pass ${w}x${h} pixels`, px.every((v, i) => v === want[i]), true);
}

// Metrics, cutout preview and per-landmark orphan count on random data.
{
  const w = 53, h = 41;
  const rand = rng(11);
  const palette = [0x164a2b, 0x3c8872, 0xfefefa, 0xf06b4d, 0x08130d, 0x83cfa2];
  const px = new Uint32Array(w * h);
  for (let i = 0; i < px.length; i++) {
    px[i] = rand() < 0.6 && i > 0 ? px[i - 1] : palette[Math.floor(rand() * palette.length)];
  }
  const orig = new Uint32Array(px);
  for (let i = 0; i < orig.length; i++) if (rand() < 0.2) orig[i] ^= 0x010101;
  const alpha = new Uint8Array(w * h);
  for (let i = 0; i < alpha.length; i++) alpha[i] = rand() < 0.1 ? 0 : 255;

  const want = refMetrics({ w, h, rgb: orig, alpha }, px);
  const pxCopy = new Uint32Array(px);
  const got = kernels.metrics(px, orig, alpha, w, h);
  check("metrics", JSON.stringify(got), JSON.stringify(want));
  check("metrics input untouched", px.every((v, i) => v === pxCopy[i]), true);

  const wantCut = refCutout(px, alpha, w, h);
  const gotCut = kernels.cutout(px, alpha, w, h);
  check("cutout", gotCut.length === wantCut.length && gotCut.every((v, i) => v === wantCut[i]), true);

  const lm = { x: 5, y: 7, w: 20, h: 15 };
  check("orphans_in", kernels.orphansIn(px, w, h, lm), refOrphansIn(px, w, h, lm));
}

// Island pass, both rule sets, on random short runs (many 1-2 px components).
for (const [w, h, seed] of [[64, 48, 21], [120, 80, 22]]) {
  const palette = [0x164a2b, 0x3c8872, 0x40a86a, 0xfefefa, 0xf06b4d, 0x08130d, 0x83cfa2, 0xd9d2bf];
  const rand = rng(seed);
  const px = new Uint32Array(w * h);
  let i = 0;
  while (i < px.length) {
    const color = palette[Math.floor(rand() * palette.length)];
    const run = 1 + Math.floor(rand() * 4);
    for (let k = 0; k < run && i < px.length; k++, i++) px[i] = color;
  }
  for (const [name, cfg] of [
    ["despeckle", { maxSize: 2, contrast: 28, share: 0.6 }],
    ["merge", { maxSize: 8, contrast: 10, dominance: 4 }],
  ]) {
    const want = new Uint32Array(px);
    const wantN = refIslandPass(want, w, h, cfg.maxSize, cfg.contrast, cfg.share ?? 0, cfg.dominance ?? 0);
    const got = new Uint32Array(px);
    const gotN = kernels.islandPass(got, w, h, cfg);
    check(`island ${name} ${w}x${h} count`, gotN, wantN);
    check(`island ${name} ${w}x${h} pixels`, got.every((v, j) => v === want[j]), true);
  }
}

console.log(failures ? `\n${failures} failing check(s)` : "\nall checks passed");
process.exit(failures ? 1 : 0);
