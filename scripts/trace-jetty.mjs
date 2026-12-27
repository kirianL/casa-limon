#!/usr/bin/env node
// Traces the pre-pixel-real Puerto Limón panorama into clean pixel art.
//
// The source of truth is the old art backed up at _research/backup-pre-pixel-real/
// (identical to tag backup-pre-pixel-real, commit b9cab81, public/assets/art/jetty*.png).
// It came from AI illustrations shrunk and color-quantized, so the composition is right
// but the pixels are noisy: speckles, orphan dots, resampling halos and muddy clusters.
//
// This script does NOT repaint: every pixel keeps its position and silhouette. It only
// snaps suspicious pixels onto the material around them, following the cleanup ideas of
// the Pixel Art Studio pipeline (pixelpipe.py) ported to Node + sharp:
//
//   1. palette lock   snap to the 59-color HEX_PALETTE (pixelize-jetty.mjs) + PAL (jetty-art.js)
//   2. despeckle      1-2 px islands that sit inside one material and are close to it
//   3. halo snap      edge pixels that are a blend of their two dominant neighbor colors
//   4. island merge   near-duplicate color islands inside a bigger material
//   5. sky lock       the sky is exactly #164A2B
//   6. edge lock      x=0 / x=1151 keep matching sampleCaribbeanSea (seamless 2560 px wings)
//
// The lit panorama goes through the same passes and is then reconciled with dusk wherever
// the two inputs are identical, so lit only differs where lights are on.
//
// Outputs: cleaned public/assets/art/jetty.png + jetty-lit.png, per-landmark layers in
// public/assets/art/scene/, review sheets in _research/trace/, and a stdout report.
// Deterministic: no randomness, fixed iteration order, same input -> same md5.

import sharp from "sharp";
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { PAL, LANDMARKS, JETTY_W, JETTY_H, sampleCaribbeanSea } from "../src/js/jetty-art.js";
import { loadBloodKernels } from "./blood-loader.mjs";

// ── Paths ────────────────────────────────────────────────────────────────────────
const SRC_DUSK = "_research/backup-pre-pixel-real/jetty.png";
const SRC_LIT = "_research/backup-pre-pixel-real/jetty-lit.png";
const OUT_DUSK = "public/assets/art/jetty.png";
const OUT_LIT = "public/assets/art/jetty-lit.png";
const OUT_SCENE = "public/assets/art/scene";
const OUT_REVIEW = "_research/trace";

// ── Palette ──────────────────────────────────────────────────────────────────────
// Mirrors HEX_PALETTE in scripts/pixelize-jetty.mjs (the palette the old panorama was
// quantized to); PAL from src/js/jetty-art.js is unioned in below.
const HEX_PALETTE = [
  "#08130D", "#0A2817", "#103A22", "#164A2B", "#1E5836", "#23643B", "#2E7449", "#3B8354",
  "#134234", "#1A5346", "#286C5B", "#3C8872", "#5BA68F", "#7ED6CD", "#3E5E3E", "#6D7B4A", "#968B50",
  "#16381C", "#225023", "#326B2B", "#4B883A", "#6EA84D", "#94C86E", "#2EA63A",
  "#1D8A8A", "#39B5AC", "#3F9169", "#5CB586", "#83CFA2", "#AFDFBE",
  "#1C4A78", "#3170AD", "#4B83A0", "#7CB3CB",
  "#181C1A", "#2C352F", "#435046", "#647267", "#8B998E", "#B6C1B5", "#D9D2BF",
  "#FEFEFA", "#EDF0E1", "#FFF6DE", "#FFE6A0", "#F3AE4B", "#F5C438",
  "#EED38B", "#D1AA62", "#A47B41", "#85532E", "#5C371E", "#382112",
  "#7C3A22", "#B3522D", "#DF753E", "#8F1D1D", "#C92A2A", "#E63935",
];

const hexToRgb = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const PALETTE = [...new Set([...HEX_PALETTE, ...Object.values(PAL)].map((h) => h.toUpperCase()))].map(hexToRgb);
const SKY = [22, 74, 43]; // #164A2B (source backup sky, kept for clean/WASM passes)
// Target Caribbean blue sky (exact topBg of hero day palette in hero-scene.js).
const SKY_BLUE = [15, 94, 142]; // #0F5E8E
// The six open-sea colors of the source backup, used to recognize water during clean().
const SEA = [
  [60, 136, 114], [40, 108, 91], [26, 83, 70], [19, 66, 52], [16, 58, 34], [10, 40, 23],
];
// Target Caribbean blue day sea ramp (mirrors sampleCaribbeanSea in jetty-art.js).
const SEA_BLUE = [
  [53, 201, 200], [27, 170, 178], [15, 136, 155], [10, 107, 130], [7, 83, 106], [6, 56, 78],
];

// ── Pixel helpers ───────────────────────────────────────────────────────────────
const pack = (r, g, b) => (r << 16) | (g << 8) | b;
const SEA_REMAP = new Map([
  [pack(60, 136, 114), pack(53, 201, 200)],   // #3C8872 -> #35C9C8 (sea3)
  [pack(40, 108, 91), pack(27, 170, 178)],    // #286C5B -> #1BAAB2 (sea2)
  [pack(26, 83, 70), pack(15, 136, 155)],     // #1A5346 -> #0F889B (sea1)
  [pack(19, 66, 52), pack(10, 107, 130)],     // #134234 -> #0A6B82 (sea0)
  [pack(16, 58, 34), pack(7, 83, 106)],       // #103A22 -> #07536A (seaDeep)
  [pack(10, 40, 23), pack(6, 56, 78)],        // #0A2817 -> #06384E (abyss)
]);
// Extra reflection tints only remapped inside the lower open water (y >= 106)
// so trees, grass, and building facades stay untouched.
const WATER_REFLECT_REMAP = new Map([
  [pack(91, 166, 143), pack(118, 209, 236)],  // #5BA68F -> #76D1EC
  [pack(126, 214, 205), pack(162, 244, 236)], // #7ED6CD -> #A2F4EC
  [pack(22, 74, 43), pack(7, 83, 106)],       // #164A2B -> #07536A
  [pack(35, 100, 59), pack(10, 107, 130)],    // #23643B -> #0A6B82
  [pack(63, 145, 105), pack(27, 170, 178)],   // #3F9169 -> #1BAAB2
  [pack(62, 94, 62), pack(15, 104, 128)],     // #3E5E3E -> #0F6880
]);
const unpack = (k) => [(k >> 16) & 255, (k >> 8) & 255, k & 255];
const same = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
const isSky = (c) => same(c, SKY);
const isSkyBlue = (c) => same(c, SKY_BLUE);
const isSea = (c) => SEA.some((s) => same(s, c));
const isSeaBlue = (c) => SEA_BLUE.some((s) => same(s, c));
// Perceptual distance: green weighs most, blue least.
const dist = (a, b) => {
  const dr = a[0] - b[0], dg = a[1] - b[1], db = a[2] - b[2];
  return Math.sqrt(dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114);
};
const nearestPalette = (c) => {
  let best = PALETTE[0], bd = Infinity;
  for (const p of PALETTE) {
    const d = dist(c, p);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
};
const N8 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
const LANDMARKS_BY_ID = new Map(LANDMARKS.map((lm) => [lm.id, lm]));
// Blood WASM kernels (blood/kernels.blood). Null keeps the pure-JS passes.
const kernels = loadBloodKernels();
const PALETTE_PACKED = PALETTE.map(([r, g, b]) => pack(r, g, b));

// ── Tuning ──────────────────────────────────────────────────────────────────────
// Contrasts are perceptual distances (see dist). A speckle is only removed when it is
// close to the material around it, so high-contrast intentional details (windows, sign
// letters, flags, lamps, beacon lights, boat names) survive untouched.
const TUNING = {
  despecklePasses: 2,
  despeckleMaxSize: 2,     // px: 1-2 px islands
  despeckleContrast: 28,   // only clear in-between colors
  despeckleShare: 0.6,     // the dominant neighbor must own 60% of the island's border
  haloPasses: 2,
  haloResidual: 8,        // how close to the A-B segment a blend must be
  mergePasses: 1,
  mergeMaxSize: 8,
  mergeDist: 10,          // only near-identical shades
  mergeDominance: 4,      // and only into a region 4x larger
  // Selective flat-surface polish (see planePolish): a plane is a large single-color
  // component, and only near-shade 1-2 px islands fully inside it are collapsed.
  planePasses: 2,
  planeMinSize: 48,      // px: a wall/roof/stand plane is big
  planeShare: 0.85,      // the plane must own almost the whole island border
  planeContrast: 26,     // the island must be a near-shade, not a window or sign
  planeHandMinSize: 16,  // smaller threshold inside an explicit hand-fix box
};

// Landmarks whose large architectural planes get the selective polish pass. Only
// interiors of big flat planes change: foliage, sea, silhouettes, doors, windows and
// signs are excluded by the plane/share/contrast rules and verified in the diff sheets.
const PLANE_LANDMARKS = ["edificio_correos", "black_star_line", "pollos_cyros_roosevelt", "estadio_juan_goban"];

// Hand fixes: explicit, documented edits for cases the generic passes cannot decide.
// Applied last (they win over every pass) to dusk and lit alike.
//   kind "text": inside box the plaque is cleared to ink and the text is stamped with
//     a hand-made 3x5 bitmap font, centered. The old lettering was antialiased at 3 px
//     (WELCOME TO) and could never be sharpened into readable glyphs, so it is redrawn.
//   kind "despeckle": 1-2 px islands inside box collapse into their dominant neighbor
//     when that neighbor is a small flat plane (the red banner is smaller than a wall).
const FONT_3X5 = {
  W: ["#.#", "#.#", "#.#", "###", "#.#"],
  E: ["###", "#..", "##.", "#..", "###"],
  L: ["#..", "#..", "#..", "#..", "###"],
  C: ["###", "#..", "#..", "#..", "###"],
  O: ["###", "#.#", "#.#", "#.#", "###"],
  M: ["#.#", "###", "#.#", "#.#", "#.#"],
  T: ["###", ".#.", ".#.", ".#.", ".#."],
  P: ["##.", "#.#", "##.", "#..", "#.."],
  U: ["#.#", "#.#", "#.#", "#.#", "###"],
  R: ["##.", "#.#", "##.", "#.#", "#.#"],
  V: ["#.#", "#.#", "#.#", "#.#", ".#."],
  I: ["###", ".#.", ".#.", ".#.", "###"],
  J: ["..#", "..#", "..#", "#.#", ".#."],
  " ": ["...", "...", "...", "...", "..."],
};
const HAND_FIXES = [
  {
    kind: "despeckle",
    landmark: "pollos_cyros_roosevelt",
    box: [0, 17, 68, 11], // the red sign banner across the facade
    why: "red sign banner: stray 1-2 px speckles collapse into the banner red",
  },
];

// ── I/O ────────────────────────────────────────────────────────────────────────
async function loadPng(path) {
  const { data, info } = await sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height;
  const rgb = new Uint32Array(w * h);
  const alpha = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    rgb[i] = pack(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
    alpha[i] = data[i * 4 + 3];
  }
  return { w, h, rgb, alpha };
}

async function savePng(rgb, alpha, w, h, path, scale = 1) {
  const buf = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const c = unpack(rgb[i]);
    buf[i * 4] = c[0]; buf[i * 4 + 1] = c[1]; buf[i * 4 + 2] = c[2]; buf[i * 4 + 3] = alpha[i];
  }
  let img = sharp(buf, { raw: { width: w, height: h, channels: 4 } });
  if (scale > 1) img = img.resize(w * scale, h * scale, { kernel: "nearest" });
  await img.png({ compressionLevel: 9 }).toFile(path);
}

const md5 = (buf) => createHash("md5").update(buf).digest("hex");
const rgbMd5 = (rgb, w, h) => md5(Buffer.from(rgb.buffer, rgb.byteOffset, w * h * 4));

// Magenta/white checkerboard preview of a cutout at 8x: any leftover background
// pixel inside a silhouette (or structure eaten by the fill) is obvious at a glance.
async function cutoutCheck(layer, alpha, w, h, id) {
  const scale = 8, cell = 4;
  const W = w * scale, H = h * scale;
  let buf;
  if (kernels) {
    buf = Buffer.from(kernels.cutout(layer, alpha, w, h));
  } else {
  buf = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = ((y / scale) | 0) * w + ((x / scale) | 0);
    const o = (y * W + x) * 4;
    if (alpha[i]) {
      const c = unpack(layer[i]);
      buf[o] = c[0]; buf[o + 1] = c[1]; buf[o + 2] = c[2]; buf[o + 3] = 255;
    } else {
      const magenta = ((Math.floor(x / cell) + Math.floor(y / cell)) & 1) === 1;
      buf[o] = 255; buf[o + 1] = magenta ? 0 : 255; buf[o + 2] = 255; buf[o + 3] = 255;
    }
  }
  }
  await sharp(buf, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 })
    .toFile(`${OUT_REVIEW}/cutout-check-${id}-8x.png`);
}

// ── Connected components of one exact color (8-connected) ──────────────────────
function components(w, h, rgb, filter) {
  const seen = new Uint8Array(w * h);
  const comps = [];
  for (let idx = 0; idx < w * h; idx++) {
    if (seen[idx]) continue;
    const c = rgb[idx];
    const stack = [idx];
    seen[idx] = 1;
    const pixels = [];
    while (stack.length) {
      const q = stack.pop();
      pixels.push(q);
      const qx = q % w, qy = (q / w) | 0;
      for (const [dx, dy] of N8) {
        const nx = qx + dx, ny = qy + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const ni = ny * w + nx;
        if (!seen[ni] && rgb[ni] === c) { seen[ni] = 1; stack.push(ni); }
      }
    }
    const comp = { color: unpack(c), pixels };
    if (!filter || filter(comp)) comps.push(comp);
  }
  return comps;
}

function dominantNeighbor(w, h, rgb, comp) {
  const counts = new Map();
  const inComp = new Set(comp.pixels);
  for (const q of comp.pixels) {
    const qx = q % w, qy = (q / w) | 0;
    for (const [dx, dy] of N8) {
      const nx = qx + dx, ny = qy + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const ni = ny * w + nx;
      if (inComp.has(ni)) continue;
      counts.set(rgb[ni], (counts.get(rgb[ni]) || 0) + 1);
    }
  }
  let best = null, bn = -1, total = 0;
  for (const [k, n] of counts) { total += n; if (n > bn) { bn = n; best = k; } }
  return best == null ? null : { color: unpack(best), count: bn, total };
}

// ── Components with ids, sizes and members (needed by the plane polish) ────────
function componentMap(w, h, rgb) {
  const ids = new Int32Array(w * h).fill(-1);
  const sizes = [];
  const members = [];
  for (let idx = 0; idx < w * h; idx++) {
    if (ids[idx] !== -1) continue;
    const c = rgb[idx];
    const id = sizes.length;
    const stack = [idx];
    ids[idx] = id;
    const pixels = [];
    while (stack.length) {
      const q = stack.pop();
      pixels.push(q);
      const qx = q % w, qy = (q / w) | 0;
      for (const [dx, dy] of N8) {
        const nx = qx + dx, ny = qy + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const ni = ny * w + nx;
        if (ids[ni] === -1 && rgb[ni] === c) { ids[ni] = id; stack.push(ni); }
      }
    }
    sizes.push(pixels.length);
    members.push(pixels);
  }
  return { ids, sizes, members };
}

// Selective flat-surface polish: only inside the given landmark boxes, only 1-2 px
// islands that sit fully inside one large flat plane (a wall, a roof, a concrete
// stand), and only when the island is a near-shade of that plane. Foliage, sea,
// silhouettes, windows, doors and signs survive: their islands either touch many
// colors (share) or are far from the surrounding plane color (contrast).
function planePolish(w, h, out, boxes, opts, log, tag) {
  const inside = new Uint8Array(w * h);
  for (const b of boxes) {
    for (let y = Math.max(0, b.y); y < Math.min(h, b.y + b.h); y++) {
      for (let x = Math.max(0, b.x); x < Math.min(w, b.x + b.w); x++) inside[y * w + x] = 1;
    }
  }
  let total = 0;
  for (let pass = 0; pass < TUNING.planePasses; pass++) {
    const { ids, sizes, members } = componentMap(w, h, out);
    let n = 0;
    for (let id = 0; id < sizes.length; id++) {
      const size = sizes[id];
      if (size > TUNING.despeckleMaxSize) continue;
      const pixels = members[id];
      if (!inside[pixels[0]]) continue;
      const c = unpack(out[pixels[0]]);
      if (isSky(c) || isSea(c)) continue;
      const counts = new Map();
      const planeOf = new Map(); // color key -> biggest neighbor component of that color
      let border = 0;
      for (const q of pixels) {
        const qx = q % w, qy = (q / w) | 0;
        for (const [dx, dy] of N8) {
          const nx = qx + dx, ny = qy + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const ni = ny * w + nx;
          if (ids[ni] === id) continue;
          const k = out[ni];
          counts.set(k, (counts.get(k) || 0) + 1);
          planeOf.set(k, Math.max(planeOf.get(k) || 0, sizes[ids[ni]]));
          border++;
        }
      }
      let dom = null, dn = 0;
      for (const [k, cnt] of counts) if (cnt > dn) { dn = cnt; dom = k; }
      if (dom == null) continue;
      const domColor = unpack(dom);
      if (isSky(domColor) || isSea(domColor)) continue;
      if (dn < border * TUNING.planeShare) continue;
      if ((planeOf.get(dom) || 0) < opts.minSize) continue;
      if (dist(c, domColor) > TUNING.planeContrast) continue;
      for (const q of pixels) out[q] = dom;
      n += size;
    }
    log(`  [${tag}] plane polish ${pass}: ${n} px`);
    total += n;
    if (!n) break;
  }
  return total;
}

// Applies one declarative HAND_FIXES entry to a pixel buffer and returns the count.
// The entry box is landmark-local; it is offset into the panorama here.
function applyHandFix(w, h, out, fix, log, tag) {
  const lm = LANDMARKS_BY_ID.get(fix.landmark);
  const [lx, ly, bw, bh] = fix.box;
  const x0 = lm.x + lx, y0 = lm.y + ly;
  let n = 0;
  if (fix.kind === "text") {
    const ink = hexToRgb(fix.ink), light = hexToRgb(fix.light);
    for (let y = y0; y < y0 + bh; y++) for (let x = x0; x < x0 + bw; x++) out[y * w + x] = pack(...ink);
    const chars = [...fix.text];
    let total = 0;
    for (const ch of chars) total += ch === " " ? 2 : fix.cell;
    total -= fix.cell - 3; // the last glyph is 3 px wide, no trailing gap
    let x = x0 + Math.floor((bw - total) / 2);
    for (const ch of chars) {
      const glyph = FONT_3X5[ch] || FONT_3X5[" "];
      for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) {
        if (glyph[r][c] === "#") out[(ly + lm.y + r) * w + x + c] = pack(...light);
      }
      x += ch === " " ? 2 : fix.cell;
    }
    log(`  [${tag}] hand fix ${fix.kind} ${fix.landmark} "${fix.text}"  ${fix.why}`);
    return 0;
  } else if (fix.kind === "despeckle") {
    const box = { x: x0, y: y0, w: bw, h: bh };
    n = planePolish(w, h, out, [box], { minSize: TUNING.planeHandMinSize }, () => {}, tag);
    log(`  [${tag}] hand fix ${fix.kind} ${fix.landmark} (${n} px)  ${fix.why}`);
  }
  return n;
}

// ── The cleaning passes ────────────────────────────────────────────────────────
function clean(src, tag, log) {
  const { w, h } = src;
  const base = src.rgb;
  const out = new Uint32Array(base);
  const set = (i, c) => { out[i] = pack(...c); };

  // The top rows carry the alpha gradient used by the site; they are sky.
  for (let y = 0; y < 5; y++) for (let x = 0; x < w; x++) set(y * w + x, SKY);

  // 1) palette lock
  if (kernels) kernels.paletteLock(out, PALETTE_PACKED);
  else for (let i = 0; i < w * h; i++) set(i, nearestPalette(unpack(out[i])));

  // 1b) selective flat-surface polish on the large architectural planes only
  planePolish(w, h, out, PLANE_LANDMARKS.map((id) => LANDMARKS_BY_ID.get(id)), { minSize: TUNING.planeMinSize }, log, tag);

  // 2) despeckle: 1-2 px islands sitting inside a single material
  for (let pass = 0; pass < TUNING.despecklePasses; pass++) {
    let n;
    if (kernels) {
      n = kernels.islandPass(out, w, h, {
        maxSize: TUNING.despeckleMaxSize,
        contrast: TUNING.despeckleContrast,
        share: TUNING.despeckleShare,
      });
    } else {
    n = 0;
    for (const comp of components(w, h, out, (c) => c.pixels.length <= TUNING.despeckleMaxSize)) {
      if (isSky(comp.color)) continue; // never touch the sky
      const dom = dominantNeighbor(w, h, out, comp);
      if (!dom || isSky(dom.color)) continue;
      if (isSea(comp.color) && !isSea(dom.color)) continue; // water stays water
      if (dist(comp.color, dom.color) > TUNING.despeckleContrast) continue;
      if (dom.count < dom.total * TUNING.despeckleShare) continue;
      for (const q of comp.pixels) set(q, dom.color);
      n += comp.pixels.length;
    }
    }
    log(`  [${tag}] despeckle ${pass}: ${n} px`);
    if (!n) break;
  }

  // 3) halo snap: an edge pixel whose color is a blend of the two colors around it
  //    snaps to the nearer one. Only fires between real neighbors, never on the sky.
  for (let pass = 0; pass < TUNING.haloPasses; pass++) {
    let n;
    if (kernels) {
      n = kernels.haloPass(out, w, h);
    } else {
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
      if (dist(c, proj) > TUNING.haloResidual) continue;
      const dst = t < 0.5 ? A : B;
      if (isSea(c) && !isSea(dst)) continue; // water stays water
      if (isSky(dst) && !isSky(A) && !isSky(B)) continue;
      snap[i] = pack(...dst);
    }
    n = 0;
    for (let i = 0; i < w * h; i++) if (snap[i] !== out[i]) { set(i, unpack(snap[i])); n++; }
    }
    log(`  [${tag}] halo ${pass}: ${n} px`);
    if (!n) break;
  }

  // 4) island merge: near-duplicate shades inside a bigger material
  for (let pass = 0; pass < TUNING.mergePasses; pass++) {
    let n;
    if (kernels) {
      n = kernels.islandPass(out, w, h, {
        maxSize: TUNING.mergeMaxSize,
        contrast: TUNING.mergeDist,
        dominance: TUNING.mergeDominance,
      });
    } else {
    n = 0;
    for (const comp of components(w, h, out, (c) => c.pixels.length <= TUNING.mergeMaxSize)) {
      if (isSky(comp.color)) continue;
      const dom = dominantNeighbor(w, h, out, comp);
      if (!dom || isSky(dom.color)) continue;
      if (isSea(comp.color) && !isSea(dom.color)) continue;
      if (dom.count < comp.pixels.length * TUNING.mergeDominance) continue;
      if (dist(comp.color, dom.color) > TUNING.mergeDist) continue;
      for (const q of comp.pixels) set(q, dom.color);
      n += comp.pixels.length;
    }
    }
    log(`  [${tag}] merge ${pass}: ${n} px`);
    if (!n) break;
  }

  // 5) sky lock: whatever is nearer the sky color than any other palette color, and
  //    connected to the top, becomes exactly #164A2B.
  {
    const seen = new Uint8Array(w * h);
    const queue = [];
    for (let x = 0; x < w; x++) { queue.push(x); seen[x] = 1; }
    let head = 0;
    while (head < queue.length) {
      const i = queue[head++];
      const x = i % w, y = (i / w) | 0;
      for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const ni = ny * w + nx;
        if (seen[ni]) continue;
        if (!same(nearestPalette(unpack(out[ni])), SKY)) continue;
        seen[ni] = 1;
        queue.push(ni);
      }
    }
    let n = 0;
    for (let i = 0; i < w * h; i++) if (seen[i] && !same(unpack(out[i]), SKY)) { set(i, SKY); n++; }
    log(`  [${tag}] sky locked: ${n} px`);
  }

  // 6) edge lock: keep the outermost sea columns on sampleCaribbeanSea so the
  //    runtime wings of buildWideBackdrop join seamlessly.
  for (let y = 96; y < h; y++) set(y * w, sampleCaribbeanSea(0, y, "left"));
  for (let y = 68; y < h; y++) set(y * w + (w - 1), sampleCaribbeanSea(w - 1, y, "right"));

  // Hand fixes last, so they win over every pass.
  for (const fix of HAND_FIXES) applyHandFix(w, h, out, fix, log, tag);

  return out;
}

// ── Metrics ────────────────────────────────────────────────────────────────────
function metrics(src, out) {
  if (kernels) return kernels.metrics(out, src.rgb, src.alpha, src.w, src.h);
  const { w, h, rgb, alpha } = src;
  const colors = new Set();
  for (let i = 0; i < w * h; i++) colors.add(out[i]);
  // orphans: isolated single pixels; speckles: pixels in 1-2 px components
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
    if (alpha[i] === 0) continue; // fully transparent pixels are invisible
    visible++;
    if (out[i] !== rgb[i]) changed++;
  }
  return { colors: colors.size, orphans, speckles, changed, visible };
}

// Isolated single pixels inside one landmark box, for the per-landmark report.
function orphansIn(rgb, lm) {
  if (kernels) return kernels.orphansIn(rgb, JETTY_W, JETTY_H, lm);
  let n = 0;
  for (let y = lm.y; y < lm.y + lm.h; y++) for (let x = lm.x; x < lm.x + lm.w; x++) {
    const i = y * JETTY_W + x;
    let alone = true;
    for (const [dx, dy] of N8) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= JETTY_W || ny >= JETTY_H) continue;
      if (rgb[ny * JETTY_W + nx] === rgb[i]) { alone = false; break; }
    }
    if (alone) n++;
  }
  return n;
}

// ── Main ──────────────────────────────────────────────────────────────────────
const log = (s) => console.log(s);

const dusk = await loadPng(SRC_DUSK);
const lit = await loadPng(SRC_LIT);
if (dusk.w !== JETTY_W || dusk.h !== JETTY_H || lit.w !== JETTY_W || lit.h !== JETTY_H) {
  throw new Error(`expected ${JETTY_W}x${JETTY_H} backups, got ${dusk.w}x${dusk.h} / ${lit.w}x${lit.h}`);
}
const before = { dusk: metrics(dusk, dusk.rgb), lit: metrics(lit, lit.rgb) };

log("tracing dusk:");
const duskOut = clean(dusk, "dusk", log);
log("tracing lit:");
const litOut = clean(lit, "lit", log);

// Where the two inputs agree, both outputs must agree (lit only differs at lights).
let reconciled = 0;
for (let i = 0; i < JETTY_W * JETTY_H; i++) {
  if (dusk.rgb[i] === lit.rgb[i] && litOut[i] !== duskOut[i]) { litOut[i] = duskOut[i]; reconciled++; }
}
log(`lit reconciled to dusk on shared pixels: ${reconciled}`);

// In lit mode the warm window highlights of three facades must read on one ramp:
// only bright warm pixels are snapped to cream/sun/mango, so muddy orange spill
// becomes a consistent highlight while frames, wood and shadows keep their tone.
const LIT_RAMP = ["#FFF6DE", "#FFE6A0", "#F3AE4B"].map(hexToRgb);
const LIT_TIGHTEN = ["edificio_correos", "black_star_line", "parque_vargas"];
function tightenLit(litRgb, duskRgb) {
  const isWarm = (c) => c[0] >= c[1] && c[1] >= c[2] && c[0] - c[2] >= 24;
  const lum = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
  let snapped = 0;
  for (const id of LIT_TIGHTEN) {
    const b = LANDMARKS_BY_ID.get(id);
    for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) {
      const i = y * JETTY_W + x;
      if (litRgb[i] === duskRgb[i]) continue;
      const c = unpack(litRgb[i]);
      if (!isWarm(c) || lum(c) < 110) continue;
      let best = LIT_RAMP[0], bd = Infinity;
      for (const p of LIT_RAMP) { const d = dist(c, p); if (d < bd) { bd = d; best = p; } }
      litRgb[i] = pack(...best);
      snapped++;
    }
  }
  log(`lit warm highlights tightened: ${snapped} bright warm px snapped to the ramp`);
}
tightenLit(litOut, duskOut);

// Remap the green sky & sea to the hero's daytime Caribbean blue palette while
// preserving tropical greens inside foliage, palms, and the WOLABA sign.
function recolorToCaribbeanBlue(rgb, tag) {
  const skyKey = pack(...SKY);
  const skyBlueKey = pack(...SKY_BLUE);
  let skyPx = 0, seaPx = 0, reflectPx = 0;

  // 1-2) Sky, Correos sky noise, lit stadium floodlight halo, sea & reflections.
  //      Runs in the Blood WASM kernel when loaded; JS fallback stays bit-identical.
  if (kernels) {
    skyPx = kernels.recolorSkySea(rgb, JETTY_W, JETTY_H, tag === "lit");
  } else {
  const straySkyNoise = new Set([pack(16, 58, 34), pack(19, 66, 52)]); // #103A22, #134234
  for (let y = 0; y < 104; y++) {
    for (let x = 0; x < JETTY_W; x++) {
      const i = y * JETTY_W + x;
      if (rgb[i] === skyKey) {
        rgb[i] = skyBlueKey;
        skyPx++;
      } else if (y < 33 && x >= 390 && x < 460 && straySkyNoise.has(rgb[i])) {
        rgb[i] = skyBlueKey;
        skyPx++;
      }
    }
  }

  // 1b) Stadium floodlight halo (lit mode only): the backup blended yellow light
  //     over green sky (#3E5E3E, #225023, #6D7B4A, #968B50). Re-tint that outer
  //     halo to Caribbean blue glow tones so it melts naturally into #0F5E8E sky.
  if (tag === "lit") {
    const haloRemap = new Map([
      [pack(34, 80, 35), pack(21, 112, 163)],  // #225023 -> #1570A3
      [pack(62, 94, 62), pack(49, 112, 173)],  // #3E5E3E -> #3170AD
      [pack(109, 123, 74), pack(75, 131, 160)], // #6D7B4A -> #4B83A0
      [pack(150, 139, 80), pack(124, 179, 203)], // #968B50 -> #7CB3CB
      [pack(19, 66, 52), pack(15, 94, 142)],   // #134234 -> #0F5E8E
      [pack(16, 58, 34), pack(15, 94, 142)],   // #103A22 -> #0F5E8E
      [pack(22, 56, 28), pack(15, 94, 142)],   // #16381C -> #0F5E8E
    ]);
    for (let y = 0; y < 32; y++) {
      for (let x = 580; x < 676; x++) {
        const i = y * JETTY_W + x;
        const m = haloRemap.get(rgb[i]);
        if (m !== undefined) rgb[i] = m;
      }
    }
  }
  }

  // 1c) Sky-fringe cleanup: the original green sky left quantized fringe pixels
  //     (#0A2817, #103A22, #134234, #1A5346, #1E5836, #23643B, #2E7449) hugging
  //     the silhouettes of palms, the cruise ship, pier, kiosk, and towers.
  //     Peel only pixels of that emerald sky ramp that touch #0F5E8E sky, while
  //     protecting the WOLABA rasta flag/sign lettering and building facades.
  const emeraldFringe = new Set([
    pack(10, 40, 23),  // #0A2817
    pack(16, 58, 34),  // #103A22
    pack(19, 66, 52),  // #134234
    pack(26, 83, 70),  // #1A5346
    pack(30, 88, 54),  // #1E5836
    pack(35, 100, 59), // #23643B
    pack(46, 116, 73), // #2E7449
  ]);
  const isProtectedFromFringe = (x, y) => {
    // Protect WOLABA rasta flag + lettering
    if (x >= 890 && x <= 956 && y >= 55 && y <= 84) return true;
    // Protect Black Star Line facade
    if (x >= 488 && x <= 576 && y >= 48 && y <= 98) return true;
    // Protect Edificio de Correos facade
    if (x >= 392 && x <= 478 && y >= 44 && y <= 98) return true;
    // Protect Pollos Cyro's
    if (x >= 680 && x <= 740 && y >= 55 && y <= 98) return true;
    // Protect Estadio stands interior
    if (x >= 584 && x <= 670 && y >= 42 && y <= 98) return true;
    return false;
  };
  let fringePx = 0;
  for (let pass = 0; pass < 6; pass++) {
    const toClear = [];
    for (let y = 1; y < 98; y++) {
      for (let x = 1; x < JETTY_W - 1; x++) {
        if (isProtectedFromFringe(x, y)) continue;
        const i = y * JETTY_W + x;
        if (!emeraldFringe.has(rgb[i])) continue;
        const n4Sky =
          (rgb[i - 1] === skyBlueKey ? 1 : 0) +
          (rgb[i + 1] === skyBlueKey ? 1 : 0) +
          (rgb[i - JETTY_W] === skyBlueKey ? 1 : 0) +
          (rgb[i + JETTY_W] === skyBlueKey ? 1 : 0);
        const n8Sky = n4Sky +
          (rgb[i - JETTY_W - 1] === skyBlueKey ? 1 : 0) +
          (rgb[i - JETTY_W + 1] === skyBlueKey ? 1 : 0) +
          (rgb[i + JETTY_W - 1] === skyBlueKey ? 1 : 0) +
          (rgb[i + JETTY_W + 1] === skyBlueKey ? 1 : 0);
        if (n4Sky >= 1 || n8Sky >= 2) toClear.push(i);
      }
    }
    if (!toClear.length) break;
    for (const i of toClear) { rgb[i] = skyBlueKey; fringePx++; }
  }

  // Also clear isolated 1-2 px stray green dots sitting directly inside open sky
  // around the cruise ship (muelle_limon) and right of the ship, where no real
  // foliage exists.
  const shipGreenDots = new Set([
    ...emeraldFringe,
    pack(22, 56, 28),  // #16381C
    pack(34, 80, 35),  // #225023
    pack(59, 131, 84), // #3B8354
    pack(62, 94, 62),  // #3E5E3E
  ]);
  for (let pass = 0; pass < 2; pass++) {
    const toClear = [];
    for (let y = 50; y < 95; y++) {
      for (let x = 152; x < 268; x++) {
        const i = y * JETTY_W + x;
        if (!shipGreenDots.has(rgb[i])) continue;
        let skyN = 0;
        for (const [dx, dy] of N8) {
          if (rgb[(y + dy) * JETTY_W + (x + dx)] === skyBlueKey) skyN++;
        }
        if (skyN >= 4) toClear.push(i);
      }
    }
    for (const i of toClear) { rgb[i] = skyBlueKey; fringePx++; }
  }

  // 1d) Quiosco del Parque Vargas arches & Estadio Juan Gobán roof/tower gaps:
  //     the open background visible through the three kiosk arches and under
  //     the stadium roof/lattice still carries the old emerald green. Remap it
  //     to deep Caribbean blue (#0F5E8E / #1570A3) so they look out onto sky.
  const kioskArchRemap = new Map([
    [pack(59, 131, 84), pack(21, 112, 163)],  // #3B8354 -> #1570A3
    [pack(46, 116, 73), pack(15, 94, 142)],   // #2E7449 -> #0F5E8E
    [pack(35, 100, 59), pack(15, 94, 142)],   // #23643B -> #0F5E8E
    [pack(30, 88, 54), pack(15, 94, 142)],    // #1E5836 -> #0F5E8E
    [pack(26, 83, 70), pack(15, 94, 142)],    // #1A5346 -> #0F5E8E
    [pack(19, 66, 52), pack(15, 94, 142)],    // #134234 -> #0F5E8E
    [pack(16, 58, 34), pack(15, 94, 142)],    // #103A22 -> #0F5E8E
    [pack(10, 40, 23), pack(15, 94, 142)],    // #0A2817 -> #0F5E8E
  ]);
  for (let y = 62; y <= 92; y++) {
    for (let x = 304; x <= 347; x++) {
      const i = y * JETTY_W + x;
      const m = kioskArchRemap.get(rgb[i]);
      if (m !== undefined) { rgb[i] = m; fringePx++; }
    }
  }
  // Estadio Juan Gobán lattice towers & open gap under the roof (y=8..66)
  const stadiumGapRemap = new Map([
    ...kioskArchRemap,
    [pack(34, 80, 35), pack(15, 94, 142)],   // #225023 -> #0F5E8E
    [pack(22, 56, 28), pack(15, 94, 142)],   // #16381C -> #0F5E8E
    [pack(62, 94, 62), pack(15, 94, 142)],   // #3E5E3E -> #0F5E8E
  ]);
  for (let y = 8; y <= 66; y++) {
    for (let x = 584; x <= 670; x++) {
      // Only inside the two lattice towers (y < 42) or the dark open band right
      // beneath the roof (y = 53..65), leaving the stands & lower grass alone.
      if (y >= 42 && y < 53) continue;
      if (y >= 53 && y <= 65 && (x < 588 || x > 666)) continue;
      const i = y * JETTY_W + x;
      const m = stadiumGapRemap.get(rgb[i]);
      if (m !== undefined) { rgb[i] = m; fringePx++; }
    }
  }

  // 2) Open sea: remap the 6 sea ramp colors inside the water regions (JS fallback;
  //    already performed by kernels.recolorSkySea when WASM is loaded).
  if (!kernels) {
  for (let y = 68; y < JETTY_H; y++) {
    for (let x = 0; x < JETTY_W; x++) {
      const inWaterZone =
        y >= 106 ||
        (y >= 96 && x < 260) ||
        (y >= 68 && x >= 746);
      if (!inWaterZone) continue;
      const i = y * JETTY_W + x;
      const mapped = SEA_REMAP.get(rgb[i]);
      if (mapped !== undefined) {
        rgb[i] = mapped;
        seaPx++;
        continue;
      }
      if (y >= 106) {
        const refMapped = WATER_REFLECT_REMAP.get(rgb[i]);
        if (refMapped !== undefined) {
          rgb[i] = refMapped;
          reflectPx++;
        }
      }
    }
  }
  }

  // 3) Re-lock the outermost sea columns on the new Caribbean blue sampleCaribbeanSea
  //    so buildWideBackdrop ultrawide wings stay 100% seamless.
  for (let y = 96; y < JETTY_H; y++) rgb[y * JETTY_W] = pack(...sampleCaribbeanSea(0, y, "left"));
  for (let y = 68; y < JETTY_H; y++) rgb[y * JETTY_W + (JETTY_W - 1)] = pack(...sampleCaribbeanSea(JETTY_W - 1, y, "right"));

  log(`  [${tag}] caribbean blue remap: sky ${skyPx} px, fringe ${fringePx} px, sea ${seaPx} px, reflect ${reflectPx} px`);
}
recolorToCaribbeanBlue(duskOut, "dusk");
recolorToCaribbeanBlue(litOut, "lit");

// Clean muddy old-green/grey reflection blobs under the seawall (x=260..755, y=108..143)
// and paint crisp, shimmering pixel-art light reflections on the Caribbean blue water
// in lit mode aligned directly beneath every real light source.
function rebuildWaterReflections(duskRgb, litRgb) {
  const muddyWater = new Set([
    pack(67, 80, 70),   // #435046
    pack(100, 114, 103), // #647267
    pack(139, 153, 142), // #8B998E
    pack(44, 53, 47),   // #2C352F
    pack(109, 123, 74), // #6D7B4A
    pack(150, 139, 80), // #968B50
    pack(34, 80, 35),   // #225023
    pack(22, 56, 28),   // #16381C
    pack(30, 88, 54),   // #1E5836
    pack(46, 116, 73),  // #2E7449
    pack(59, 131, 84),  // #3B8354
    pack(62, 94, 62),   // #3E5E3E
    pack(15, 104, 128), // #0F6880
    pack(182, 193, 181), // #B6C1B5
    pack(217, 210, 191), // #D9D2BF
    pack(164, 123, 65), // #A47B41
    pack(209, 170, 98), // #D1AA62
    pack(133, 83, 46),  // #85532E
    pack(124, 58, 34),  // #7C3A22
    pack(179, 82, 45),  // #B3522D
    pack(223, 117, 62), // #DF753E
  ]);

  const seaColorAt = (x, y) => sampleCaribbeanSea(x, y, x < 576 ? "left" : "right");

  // 1) Scrub muddy blobs out of the seawall water band in BOTH dusk and lit
  //    so the Caribbean sea reads clean and crisp everywhere.
  for (let y = 108; y < JETTY_H; y++) {
    for (let x = 258; x < 756; x++) {
      const i = y * JETTY_W + x;
      if (muddyWater.has(duskRgb[i])) duskRgb[i] = pack(...seaColorAt(x, y));
      if (muddyWater.has(litRgb[i])) litRgb[i] = pack(...seaColorAt(x, y));
    }
  }

  // 2) Paint delicate, airy horizontal ripple reflections in lit mode only.
  //    Using broken scanlines with gaps of real sea water + aqua-tinted fade
  //    so reflections feel genuinely inside the Caribbean waves (never blocky).
  const REFLECT_COLS = [
    // Muelle Alemán dock lamps
    { cx: 186, y0: 112, len: 9, halfW: 2, ramp: ["#FFE6A0", "#76D1EC", "#35C9C8"] },
    { cx: 220, y0: 112, len: 9, halfW: 2, ramp: ["#FFE6A0", "#76D1EC", "#35C9C8"] },
    // Parque Vargas streetlamps & golden kiosk arches
    { cx: 277, y0: 110, len: 10, halfW: 2, ramp: ["#FFE6A0", "#F3AE4B", "#35C9C8"] },
    { cx: 289, y0: 110, len: 10, halfW: 2, ramp: ["#FFE6A0", "#F3AE4B", "#35C9C8"] },
    { cx: 314, y0: 110, len: 16, halfW: 3, ramp: ["#FFF6DE", "#FFE6A0", "#35C9C8"] },
    { cx: 326, y0: 110, len: 19, halfW: 4, ramp: ["#FFF6DE", "#FFE6A0", "#76D1EC"] },
    { cx: 339, y0: 110, len: 16, halfW: 3, ramp: ["#FFF6DE", "#FFE6A0", "#35C9C8"] },
    { cx: 363, y0: 110, len: 10, halfW: 2, ramp: ["#FFE6A0", "#F3AE4B", "#35C9C8"] },
    // Edificio de Correos (5 upper lit windows)
    { cx: 400, y0: 110, len: 14, halfW: 2, ramp: ["#FFE6A0", "#76D1EC", "#35C9C8"] },
    { cx: 418, y0: 110, len: 15, halfW: 2, ramp: ["#FFF6DE", "#FFE6A0", "#35C9C8"] },
    { cx: 435, y0: 110, len: 15, halfW: 2, ramp: ["#FFF6DE", "#FFE6A0", "#35C9C8"] },
    { cx: 452, y0: 110, len: 15, halfW: 2, ramp: ["#FFF6DE", "#FFE6A0", "#35C9C8"] },
    { cx: 469, y0: 110, len: 14, halfW: 2, ramp: ["#FFE6A0", "#76D1EC", "#35C9C8"] },
    // Black Star Line veranda lanterns & doorways
    { cx: 505, y0: 110, len: 13, halfW: 2, ramp: ["#FFE6A0", "#A2F4EC", "#35C9C8"] },
    { cx: 521, y0: 110, len: 14, halfW: 2, ramp: ["#FFE6A0", "#A2F4EC", "#35C9C8"] },
    { cx: 540, y0: 110, len: 14, halfW: 2, ramp: ["#FFE6A0", "#A2F4EC", "#35C9C8"] },
    { cx: 558, y0: 110, len: 13, halfW: 2, ramp: ["#FFE6A0", "#A2F4EC", "#35C9C8"] },
    // Estadio Juan Gobán twin floodlight towers + press box (cool aqua shimmer)
    { cx: 594, y0: 110, len: 22, halfW: 4, ramp: ["#E7FBF9", "#A2F4EC", "#76D1EC"] },
    { cx: 627, y0: 110, len: 13, halfW: 3, ramp: ["#FFF6DE", "#A2F4EC", "#35C9C8"] },
    { cx: 656, y0: 110, len: 22, halfW: 4, ramp: ["#E7FBF9", "#A2F4EC", "#76D1EC"] },
    // Pollos Cyro's warm storefront & neon red/gold sign
    { cx: 694, y0: 110, len: 12, halfW: 2, ramp: ["#FFE6A0", "#F3AE4B", "#35C9C8"] },
    { cx: 712, y0: 110, len: 15, halfW: 3, ramp: ["#FFF6DE", "#FFE6A0", "#F3AE4B"] },
    { cx: 730, y0: 110, len: 12, halfW: 2, ramp: ["#FFE6A0", "#F3AE4B", "#35C9C8"] },
  ];

  // Clear any old lit-only water residue left in the seawall band before painting fresh ripples
  for (let y = 108; y < JETTY_H; y++) {
    for (let x = 258; x < 756; x++) {
      const i = y * JETTY_W + x;
      if (litRgb[i] !== duskRgb[i]) {
        litRgb[i] = pack(...seaColorAt(x, y));
      }
    }
  }

  let painted = 0;
  for (const col of REFLECT_COLS) {
    const [cHi, cMid, cLow] = col.ramp.map((h) => pack(...hexToRgb(h)));
    for (let row = 0; row < col.len; row++) {
      const y = col.y0 + row;
      if (y >= JETTY_H - 2) break;
      const t = row / col.len;
      // Leave horizontal sea scanline gaps on alternating rows so the wave pattern breathes
      if (row % 2 === 1 && (t > 0.25 || ((row + col.cx) % 3 !== 0))) continue;
      if (t > 0.68 && ((row + col.cx) % 2 === 1)) continue;
      const shift = Math.round(Math.sin(row * 1.6 + col.cx * 0.31) * (t < 0.3 ? 1.0 : 1.8));
      const span = Math.max(1, Math.round(col.halfW * (1 - t * 0.72)));
      for (let dx = -span; dx <= span; dx++) {
        const x = col.cx + shift + dx;
        if (x < 1 || x >= JETTY_W - 1) continue;
        // Break solid bars into organic horizontal glints
        const edgeRatio = Math.abs(dx) / Math.max(1, span);
        if (edgeRatio > 0.65 && ((x + y) & 1) === 1) continue;
        if (t > 0.35 && Math.abs(dx) > 1 && ((x * 5 + y * 3) % 4 === 0)) continue;
        const i = y * JETTY_W + x;
        litRgb[i] =
          edgeRatio < 0.35 && t < 0.32
            ? cHi
            : t < 0.65 && edgeRatio < 0.75
              ? cMid
              : cLow;
        painted++;
      }
    }
  }
  log(`  [lit] clean water reflections painted: ${painted} px`);
}
rebuildWaterReflections(duskOut, litOut);

const after = { dusk: metrics(dusk, duskOut), lit: metrics(lit, litOut) };

// ── Write the cleaned composites ───────────────────────────────────────────────
await savePng(duskOut, dusk.alpha, JETTY_W, JETTY_H, OUT_DUSK);
await savePng(litOut, lit.alpha, JETTY_W, JETTY_H, OUT_LIT);

// ── Per-landmark layers ───────────────────────────────────────────────────────
// Sky and open sea are made transparent; they are recognized as the background colors
// that are 4-connected to the border of the landmark box, so interior pixels that use
// those same colors (window glass, hull shadow) stay with the landmark.
await mkdir(OUT_REVIEW, { recursive: true });
await mkdir(OUT_SCENE, { recursive: true });
const isBackgroundColor = (c) => isSkyBlue(c) || isSeaBlue(c);

function cutLayer(rgb, box) {
  const { x: bx, y: by, w: bw, h: bh } = box;
  const layer = new Uint32Array(bw * bh);
  const alpha = new Uint8Array(bw * bh);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    const si = (by + y) * JETTY_W + (bx + x);
    layer[y * bw + x] = rgb[si];
    alpha[y * bw + x] = 255;
  }
  const seen = new Uint8Array(bw * bh);
  const queue = [];
  const push = (x, y) => {
    if (x < 0 || y < 0 || x >= bw || y >= bh) return;
    const i = y * bw + x;
    if (seen[i]) return;
    if (!isBackgroundColor(unpack(layer[i]))) return;
    seen[i] = 1;
    queue.push(i);
  };
  for (let x = 0; x < bw; x++) { push(x, 0); push(x, bh - 1); }
  for (let y = 0; y < bh; y++) { push(0, y); push(bw - 1, y); }
  let head = 0;
  while (head < queue.length) {
    const i = queue[head++];
    const x = i % bw, y = (i / bw) | 0;
    push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1);
  }
  // Shadow rescue: the fill is exact-color based, so a shadow pixel that happens to
  // reuse #164A2B is erased when it touches the open sky through a 1 px gap (tower
  // lattice, palm fronds). Such a pixel is kept only when structure really closes
  // around it: within 2 px left and right, and within 3 px above and below.
  const isStructure = (x, y) => {
    if (x < 0 || y < 0 || x >= bw || y >= bh) return false;
    return !seen[y * bw + x];
  };
  const gap = (x, y, dx, dy, max) => {
    for (let d = 1; d <= max; d++) if (isStructure(x + dx * d, y + dy * d)) return d;
    return max + 1;
  };
  let kept = 0;
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    const i = y * bw + x;
    if (!seen[i] || !isSkyBlue(unpack(layer[i]))) continue;
    if (gap(x, y, -1, 0, 2) > 2 || gap(x, y, 1, 0, 2) > 2) continue;
    if (gap(x, y, 0, -1, 3) > 3 || gap(x, y, 0, 1, 3) > 3) continue;
    seen[i] = 0;
    kept++;
  }
  let cleared = 0;
  for (let i = 0; i < bw * bh; i++) if (seen[i]) { alpha[i] = 0; cleared++; }
  return { layer, alpha, cleared, kept };
}

const scene = { width: JETTY_W, height: JETTY_H, background: { dusk: "background.png", lit: "background-lit.png" }, landmarks: [] };
let layerReport = "";
for (const lm of LANDMARKS) {
  const box = { x: lm.x, y: lm.y, w: lm.w, h: lm.h };
  for (const [variant, rgb] of [["", duskOut], ["-lit", litOut]]) {
    const { layer, alpha, cleared, kept } = cutLayer(rgb, box);
    await savePng(layer, alpha, lm.w, lm.h, `${OUT_SCENE}/${lm.id}${variant}.png`);
    if (variant === "") {
      layerReport += `${lm.id}: ${cleared}/${lm.w * lm.h} bg px cleared, ${kept} shadow px kept\n`;
      await cutoutCheck(layer, alpha, lm.w, lm.h, lm.id);
    }
  }
  scene.landmarks.push({ id: lm.id, x: lm.x, y: lm.y, w: lm.w, h: lm.h, dusk: `${lm.id}.png`, lit: `${lm.id}-lit.png`, parts: [] });
}
await savePng(duskOut, dusk.alpha, JETTY_W, JETTY_H, `${OUT_SCENE}/background.png`);
await savePng(litOut, lit.alpha, JETTY_W, JETTY_H, `${OUT_SCENE}/background-lit.png`);

// ── Animatable parts ─────────────────────────────────────────────────────────
// Tiny horizontal spritesheets built from the final composite: every frame is the
// exact base pixels of its box with only a few pixels shifted or re-tinted, so a part
// always blends into the landmark underneath. Palette locked, alpha 0/255 only, and
// every box is recorded in scene.json next to the sheet.
//
// kinds:
//   "wave"  shift whole rows of a small silhouette by 0/1 px (dx per row, frame by
//           frame); vacated pixels take the row's exterior color so nothing ghosts.
//   "glint" re-tint a handful of picked pixels, cycling a small color ramp with a
//           per-pixel phase so the light travels instead of blinking all at once.
const PARTS = [
  // Rasta flag next to the WOLABA sign: 4-frame wave, rows shift 0/1 px, exact colors.
  { landmark: "rotulo_wolaba", name: "flag", mode: "always", fps: 6, kind: "wave",
    box: [29, 16, 8, 9], wave: [[0], [0, 1], [0], [0, -1]] },
  // Warm pulse on the plaque lettering, only with the evening lights on.
  { landmark: "rotulo_wolaba", name: "sign_glow", mode: "lit", fps: 2, kind: "glint",
    picks: [[46, 23], [57, 22], [64, 24]], cycle: ["sun", "cream"] },
  // Shimmer on the two floodlight grids of the stadium towers, lit only.
  { landmark: "estadio_juan_goban", name: "floodlights", mode: "lit", fps: 3, kind: "glint", frames: 2,
    picks: [[8, 1], [13, 4], [16, 7], [19, 1], [72, 1], [72, 4], [75, 7], [78, 1]],
    cycle: ["paper", "sun", "cream"] },
  // Shoreline foam glints along the bottom edge, one bright pixel travelling.
  { landmark: "isla_uvita", name: "surf", mode: "always", fps: 5, kind: "glint",
    picks: [[10, 23], [16, 23], [21, 23], [14, 24]], cycle: ["surfHi", "foam", "tealHi"] },
  { landmark: "playa_bonita", name: "surf", mode: "always", fps: 5, kind: "glint",
    picks: [[2, 45], [4, 46], [15, 46], [0, 46]], cycle: ["surfHi", "foam", "tealHi"] },
  // Water ripple around the Yicel boat.
  { landmark: "punta_uva_y_manzanillo", name: "yicel_water", mode: "always", fps: 5, kind: "glint",
    picks: [[40, 63], [46, 64], [54, 64], [60, 65]], cycle: ["surfHi", "foam", "tealHi"] },
  // Pier lamp pulse on the cruise pier, lit only.
  { landmark: "muelle_limon", name: "beacon", mode: "lit", fps: 2, kind: "glint",
    picks: [[63, 25], [85, 29]], cycle: ["sun", "cream"] },
];

function partBox(spec) {
  if (spec.box) return spec.box;
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const [x, y] of spec.picks) {
    x1 = Math.min(x1, x); y1 = Math.min(y1, y);
    x2 = Math.max(x2, x); y2 = Math.max(y2, y);
  }
  return [x1, y1, x2 - x1 + 1, y2 - y1 + 1];
}

function buildPartFrames(spec, base) {
  const [bx, by, bw, bh] = partBox(spec);
  const lm = LANDMARKS_BY_ID.get(spec.landmark);
  const at = (x, y) => base[(lm.y + by + y) * JETTY_W + lm.x + bx + x];
  const frames = [];
  const baseRect = [];
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) baseRect.push(at(x, y));
  if (spec.kind === "wave") {
    for (const dxRow of spec.wave) {
      const out = new Uint32Array(bw * bh);
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) out[y * bw + x] = at(x, y);
      for (let y = 0; y < bh; y++) {
        const dx = dxRow[y % dxRow.length];
        if (!dx) continue;
        const row = y * bw;
        const mask = [];
        for (let x = 0; x < bw; x++) if (!isSkyBlue(unpack(out[row + x]))) mask.push(x);
        if (!mask.length) continue;
        const min = mask[0], max = mask[mask.length - 1];
        const src = mask.map((x) => out[row + x]);
        // Wipe the span to the exterior color on the nearer side, then stamp the
        // shifted pixels: the flag never leaves a ghost of itself behind.
        for (let x = min; x <= max; x++) {
          out[row + x] = x - min <= max - x ? out[row + Math.max(0, min - 1)] : out[row + Math.min(bw - 1, max + 1)];
        }
        for (let k = 0; k < mask.length; k++) {
          const tx = Math.min(bw - 1, Math.max(0, mask[k] + dx));
          out[row + tx] = src[k];
        }
      }
      frames.push(out);
    }
  } else if (spec.kind === "glint") {
    const cycle = spec.cycle.map((c) => hexToRgb(PAL[c] || c));
    const count = spec.frames || cycle.length;
    for (let f = 0; f < count; f++) {
      const out = new Uint32Array(bw * bh);
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) out[y * bw + x] = at(x, y);
      spec.picks.forEach(([px, py], k) => {
        out[(py - by) * bw + (px - bx)] = pack(...cycle[(f + k) % cycle.length]);
      });
      frames.push(out);
    }
  }
  return { w: bw, h: bh, frames, diffs: frames.map((fr) => fr.reduce((n, v, i) => n + (v !== baseRect[i] ? 1 : 0), 0)) };
}

async function saveSheet(w, h, frames, path) {
  const SW = w * frames.length;
  const buf = Buffer.alloc(SW * h * 4);
  frames.forEach((fr, f) => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = unpack(fr[y * w + x]);
      const o = (y * SW + f * w + x) * 4;
      buf[o] = c[0]; buf[o + 1] = c[1]; buf[o + 2] = c[2]; buf[o + 3] = 255;
    }
  });
  await sharp(buf, { raw: { width: SW, height: h, channels: 4 } }).png({ compressionLevel: 9 }).toFile(path);
}

const partReport = [];
for (const spec of PARTS) {
  const entry = scene.landmarks.find((s) => s.id === spec.landmark);
  const files = { dusk: null, lit: null };
  let built = null;
  for (const variant of spec.mode === "lit" ? ["lit"] : ["dusk", "lit"]) {
    const base = variant === "lit" ? litOut : duskOut;
    const part = buildPartFrames(spec, base);
    built = part;
    const file = `${spec.landmark}-${spec.name}${variant === "lit" ? "-lit" : ""}.png`;
    await saveSheet(part.w, part.h, part.frames, `${OUT_SCENE}/${file}`);
    files[variant] = file;
  }
  const [bx, by] = partBox(spec);
  entry.parts.push({
    name: spec.name,
    x: bx, y: by, w: built.w, h: built.h,
    frames: built.frames.length,
    fps: spec.fps,
    mode: spec.mode,
    dusk: files.dusk,
    lit: files.lit,
  });
  partReport.push(`${spec.landmark}/${spec.name}: ${built.w}x${built.h} ${built.frames.length} frames ${spec.mode}${files.dusk ? " dusk" : ""}${files.lit ? " lit" : ""}  diff vs base ${built.diffs.join("/")} px`);
}

await writeFile(`${OUT_SCENE}/scene.json`, JSON.stringify(scene, null, 2) + "\n");

// ── Review sheets ─────────────────────────────────────────────────────────────
async function fullSheet(rgb, path, scale) {
  const buf = Buffer.alloc(JETTY_W * JETTY_H * 4);
  for (let i = 0; i < JETTY_W * JETTY_H; i++) {
    const c = unpack(rgb[i]);
    buf[i * 4] = c[0]; buf[i * 4 + 1] = c[1]; buf[i * 4 + 2] = c[2]; buf[i * 4 + 3] = 255;
  }
  await sharp(buf, { raw: { width: JETTY_W, height: JETTY_H, channels: 4 } })
    .resize(JETTY_W * scale, JETTY_H * scale, { kernel: "nearest" })
    .png().toFile(path);
}

async function landmarkSheets(oldRgb, newRgb, lm, suffix) {
  const gap = 2;
  const sw = lm.w * 2 + gap;
  const side = Buffer.alloc(sw * lm.h * 4);
  const diff = Buffer.alloc(sw * lm.h * 4);
  for (let y = 0; y < lm.h; y++) for (let x = 0; x < lm.w; x++) {
    const si = (lm.y + y) * JETTY_W + (lm.x + x);
    const oc = unpack(oldRgb[si]), nc = unpack(newRgb[si]);
    const changed = oldRgb[si] !== newRgb[si];
    const di = (y * sw + x) * 4;
    side[di] = oc[0]; side[di + 1] = oc[1]; side[di + 2] = oc[2]; side[di + 3] = 255;
    const ri = (y * sw + lm.w + gap + x) * 4;
    side[ri] = nc[0]; side[ri + 1] = nc[1]; side[ri + 2] = nc[2]; side[ri + 3] = 255;
    const dim = Math.round((oc[0] * 0.299 + oc[1] * 0.587 + oc[2] * 0.114) * 0.25);
    diff[di] = changed ? 255 : dim; diff[di + 1] = changed ? 0 : dim; diff[di + 2] = changed ? 255 : dim; diff[di + 3] = 255;
    diff[ri] = changed ? 255 : dim; diff[ri + 1] = changed ? 0 : dim; diff[ri + 2] = changed ? 255 : dim; diff[ri + 3] = 255;
  }
  await sharp(side, { raw: { width: sw, height: lm.h, channels: 4 } })
    .resize(sw * 8, lm.h * 8, { kernel: "nearest" }).png().toFile(`${OUT_REVIEW}/${lm.id}${suffix}-side-8x.png`);
  await sharp(diff, { raw: { width: sw, height: lm.h, channels: 4 } })
    .resize(sw * 8, lm.h * 8, { kernel: "nearest" }).png().toFile(`${OUT_REVIEW}/${lm.id}${suffix}-diff-8x.png`);
}

await fullSheet(dusk.rgb, `${OUT_REVIEW}/full-before-4x.png`, 4);
await fullSheet(duskOut, `${OUT_REVIEW}/full-after-4x.png`, 4);
await fullSheet(lit.rgb, `${OUT_REVIEW}/full-before-lit-4x.png`, 4);
await fullSheet(litOut, `${OUT_REVIEW}/full-after-lit-4x.png`, 4);
for (const lm of LANDMARKS) {
  await landmarkSheets(dusk.rgb, duskOut, lm, "");
  await landmarkSheets(lit.rgb, litOut, lm, "-lit");
}

// ── Report ────────────────────────────────────────────────────────────────────
const pct = (n, d) => `${((100 * n) / d).toFixed(2)}%`;
log("");
log("=== trace-jetty report ===");
for (const [tag, b, a] of [["dusk", before.dusk, after.dusk], ["lit", before.lit, after.lit]]) {
  log(`${tag.padEnd(4)} colors ${b.colors} -> ${a.colors}   orphans(1px) ${b.orphans} -> ${a.orphans}   speckles(<=2px) ${b.speckles} -> ${a.speckles}`);
}
log("changed pixels per landmark (dusk, visible pixels only):");
for (const lm of LANDMARKS) {
  let n = 0;
  for (let y = lm.y; y < lm.y + lm.h; y++) for (let x = lm.x; x < lm.x + lm.w; x++) {
    const i = y * JETTY_W + x;
    if (dusk.alpha[i] && duskOut[i] !== dusk.rgb[i]) n++;
  }
  log(`  ${lm.id.padEnd(24)} ${String(n).padStart(5)} / ${lm.w * lm.h}  ${pct(n, lm.w * lm.h)}`);
}
log(`overall changed: dusk ${after.dusk.changed}/${after.dusk.visible} ${pct(after.dusk.changed, after.dusk.visible)}   lit ${after.lit.changed}/${after.lit.visible} ${pct(after.lit.changed, after.lit.visible)}`);
log("orphans(1px) per landmark, dusk before -> after:");
for (const lm of LANDMARKS) {
  log(`  ${lm.id.padEnd(24)} ${String(orphansIn(dusk.rgb, lm)).padStart(5)} -> ${String(orphansIn(duskOut, lm)).padStart(5)}`);
}
log(`hand fixes: ${HAND_FIXES.length ? HAND_FIXES.length : "none"}`);
log(`md5 dusk ${rgbMd5(duskOut, JETTY_W, JETTY_H)}  lit ${rgbMd5(litOut, JETTY_W, JETTY_H)}`);
log("layers:");
for (const line of layerReport.trimEnd().split("\n")) log("  " + line);
log("animatable parts:");
for (const line of partReport) log("  " + line);
log(`wrote ${OUT_DUSK}, ${OUT_LIT}, ${OUT_SCENE}/*, ${OUT_REVIEW}/review sheets`);
