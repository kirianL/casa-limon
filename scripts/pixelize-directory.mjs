// Turns the directory photos into real pixel art in the site palette and
// writes three editable frames per place: 88x66 PNGs shown at 2x on desktop.
//
// Edit and re-run:
//   node scripts/pixelize-directory.mjs            all places
//   node scripts/pixelize-directory.mjs koki-beach one place
//
// The frames are plain PNGs, so they can also be repainted by hand in any
// pixel editor (Aseprite, Piskel): the script only regenerates them.
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import sharp from "sharp";
import { bayer, rng } from "./pixel.mjs";
import { loadBloodKernels } from "./blood-loader.mjs";

const kernels = loadBloodKernels();

const args = process.argv.slice(2);
const scaleArg = args.find((arg) => arg.startsWith("--scale="));
const SCALE = scaleArg ? Number(scaleArg.split("=")[1]) || 1 : 1;
const only = args.filter((arg) => !arg.startsWith("--"));

const GRID_W = 88 * SCALE;
const GRID_H = 66 * SCALE;
const DITHER = 26; // ordered-dither spread in RGB units, 0 disables it
const FADE_MS = 420; // frame length used by src/js/directory-photo.js
const FRAMES = 4; // ping-pong loop: 0, +1, 0, -1
const DRIFT = [0, 1, 0, -1].map((value) => value * SCALE);
const OUT_DIR = SCALE === 1 ? "public/assets/directory/pixel" : `public/assets/directory/pixel/${SCALE}x`;

// Same 59-color Limón & Caribe Sur palette as scripts/pixelize-jetty.mjs.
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

const PAL = HEX_PALETTE.map((hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
});
const PAL_PACKED = Uint32Array.from(PAL.map(([r, g, b]) => (r << 16) | (g << 8) | b));

// Palette families that move. Everything else stays rock solid. Foliage is
// deliberately out: green also lands on clothes and signs.
const WATER = new Set([8, 9, 10, 11, 12, 13, 24, 25, 30, 31, 32, 33]);
const LIGHT = new Set([41, 42, 43, 44, 45, 46, 47]);
const TWINKLE = { 41: 43, 42: 43, 43: 44, 44: 45, 45: 46, 46: 47, 47: 46 };

const luminance = (rgb) => 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];

// Dust in the light for scenes with nothing else moving: 1px motes that
// drift two steps and come back, over dark pixels only.
const MOTE_COUNT = 12 * SCALE;
const MOTE_COLOR = 40; // #D9D2BF
const MOTE_STEPS = [0, 1, 2, 1];

const seedFrom = (text) => {
  let hash = 7;
  for (const char of text) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash || 1;
};

function planMotes(indices, seed) {
  const rand = rng(seed);
  const motes = [];
  let guard = 0;
  while (motes.length < MOTE_COUNT && guard < 4000) {
    guard += 1;
    const x = 3 + Math.floor(rand() * (GRID_W - 6));
    const y = 3 + Math.floor(rand() * (GRID_H - 6));
    if (luminance(PAL[indices[y * GRID_W + x]]) > 70) continue;
    motes.push({ ox: x, oy: y, dx: rand() < 0.5 ? -1 : 1, dy: rand() < 0.35 ? 0 : rand() < 0.5 ? -1 : 1 });
  }
  return motes;
}

const nearest = (r, g, b) => {
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < PAL.length; i += 1) {
    const dr = r - PAL[i][0];
    const dg = g - PAL[i][1];
    const db = b - PAL[i][2];
    const dist = dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114;
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  }
  return best;
};

const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);

async function quantize(file) {
  const { data } = await sharp(file)
    .resize(GRID_W, GRID_H, { fit: "cover", position: "attention" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (kernels) {
    return kernels.bayerQuantize(data, GRID_W, GRID_H, PAL_PACKED, DITHER);
  }
  const indices = new Uint8Array(GRID_W * GRID_H);
  for (let y = 0; y < GRID_H; y += 1) {
    for (let x = 0; x < GRID_W; x += 1) {
      const at = (y * GRID_W + x) * 3;
      const bias = (bayer(x, y) - 0.5) * DITHER;
      indices[y * GRID_W + x] = nearest(
        clamp(data[at] + bias),
        clamp(data[at + 1] + bias),
        clamp(data[at + 2] + bias)
      );
    }
  }
  return indices;
}

// One pixel to the side inside a run: water drifts, leaves sway.
function shiftRuns(indices, out, family, y, direction) {
  const row = y * GRID_W;
  let x = 0;
  while (x < GRID_W) {
    if (!family.has(indices[row + x])) {
      x += 1;
      continue;
    }
    let end = x;
    while (end < GRID_W && family.has(indices[row + end])) end += 1;
    const length = end - x;
    if (length >= 3) {
      for (let k = 0; k < length; k += 1) {
        const from = x + ((k - direction + length) % length);
        out[row + x + k] = indices[row + from];
      }
    }
    x = end;
  }
}

function frame(indices, phase, motes = null) {
  const out = indices.slice();
  const drift = DRIFT[phase];
  if (drift) {
    // Every other row, so the shimmer stays a texture and not a wobble.
    for (let y = 0; y < GRID_H; y += 2) {
      shiftRuns(indices, out, WATER, y, drift * (y % 4 === 0 ? 1 : -1));
    }
  }
  if (phase % 2 === 1) {
    for (let y = 0; y < GRID_H; y += 1) {
      for (let x = 0; x < GRID_W; x += 1) {
        const at = y * GRID_W + x;
        const k = indices[at];
        if (!LIGHT.has(k)) continue;
        if (bayer(x, y) > 0.45) out[at] = TWINKLE[k] ?? k;
      }
    }
  }
  if (motes) {
    const step = MOTE_STEPS[phase];
    for (const mote of motes) {
      const x = mote.ox + mote.dx * step;
      const y = mote.oy + mote.dy * step;
      if (x < 0 || y < 0 || x >= GRID_W || y >= GRID_H) continue;
      const at = y * GRID_W + x;
      if (luminance(PAL[indices[at]]) < 90) out[at] = MOTE_COLOR;
    }
  }
  return out;
}

async function writeFrame(indices, file) {
  const raw = Buffer.alloc(GRID_W * GRID_H * 3);
  for (let i = 0; i < indices.length; i += 1) {
    const [r, g, b] = PAL[indices[i]];
    raw[i * 3] = r;
    raw[i * 3 + 1] = g;
    raw[i * 3 + 2] = b;
  }
  await sharp(raw, { raw: { width: GRID_W, height: GRID_H, channels: 3 } })
    .png({ palette: true, compressionLevel: 9 })
    .toFile(file);
}

const files = readdirSync("public/assets/directory")
  .filter((name) => name.endsWith(".jpg"))
  .filter((name) => !only.length || only.includes(name.replace(/\.jpg$/, "")));

mkdirSync(OUT_DIR, { recursive: true });

const changedPixels = (a, b) => {
  let count = 0;
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) count += 1;
  return count;
};

for (const name of files) {
  const id = name.replace(/\.jpg$/, "");
  const indices = await quantize(`public/assets/directory/${name}`);
  let frames = Array.from({ length: FRAMES }, (_, phase) => frame(indices, phase));
  const motion = Math.max(...frames.slice(1).map((f) => changedPixels(frames[0], f))) / indices.length;
  const motes = motion < 0.015 ? planMotes(indices, seedFrom(id)) : null;
  if (motes) frames = Array.from({ length: FRAMES }, (_, phase) => frame(indices, phase, motes));
  for (const [index, pixels] of frames.entries()) {
    await writeFrame(pixels, `${OUT_DIR}/${id}-${index + 1}.png`);
  }
  const colors = new Set(indices).size;
  console.log(
    `${id.padEnd(36)} ${GRID_W}x${GRID_H} colours=${colors} motion=${(motion * 100).toFixed(1)}%${motes ? " +dust" : ""}`
  );
}
console.log(`\n${files.length} places`);
