// Deterministic 16-bit pixel-art converter for Casa Limón's Puerto Limón & Puerto Viejo panorama.
// Reads _research/art/jetty-raw-dusk.png and _research/art/jetty-raw-lit.png, preserves exact
// architectural proportions at 640x128, closes the Correos left facade cleanly with its heritage
// corner pilaster and stone Tajamar end, tapers Puerto Viejo smoothly into open sea, quantizes
// with mild Bayer 4x4 ordered dithering to a cohesive Caribbean palette, and fades upper sky
// seamlessly into #164A2B (.a-cta background).

import sharp from "sharp";

const OUT_W = 640;
const OUT_H = 128;

// Extract coherent dusk coastal panorama from 1344x756 source (y=280..650 => 1344x370)
const CROP = { left: 0, top: 280, width: 1344, height: 370 };
// Proportional width inside 640x128 to keep landmarks 1:1 unstretched: 1344 * (128/370) = 465
const SCENE_W = 465;
const SCENE_X = 96; // Open bay left (0..95) + Correos..Puerto Viejo (96..560) + Open bay right (561..639)

const RAW_DUSK = "C:/Users/Kirian/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/c452a16c-3581-433a-b6ee-3324b41c09a9/jetty_raw_dusk_1797453678293.jpg";
const RAW_LIT = "C:/Users/Kirian/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/c452a16c-3581-433a-b6ee-3324b41c09a9/jetty_lit_dusk_v2_1797453797159.jpg";

// 44-color cohesive 16-bit Caribbean Limón palette
const HEX_PALETTE = [
  "#08130D", "#0A2817", "#103A22", "#164A2B", "#1E5836", "#23643B", "#2E7449", "#3B8354",
  "#134234", "#1A5346", "#286C5B", "#3C8872", "#5BA68F",
  "#16381C", "#225023", "#326B2B", "#4B883A", "#6EA84D", "#94C86E",
  "#3F9169", "#5CB586", "#83CFA2", "#AFDFBE",
  "#2D5D78", "#4B83A0", "#7CB3CB",
  "#435046", "#647267", "#8B998E", "#B6C1B5",
  "#FEFEFA", "#EDF0E1", "#EED38B", "#D1AA62", "#A47B41",
  "#85532E", "#5C371E", "#382112",
  "#7C3A22", "#B3522D", "#DF753E", "#FFF6DE", "#FFE6A0", "#F3AE4B",
];

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const PAL_RGB = HEX_PALETTE.map(hexToRgb);
const OCEAN_RGB = [22, 74, 43]; // Exact var(--ocean) #164A2B

const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function clampByte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

function mixRgb(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

function nearestPalette(r, g, b) {
  let best = PAL_RGB[0];
  let bestDist = Infinity;
  for (let i = 0; i < PAL_RGB.length; i++) {
    const pr = PAL_RGB[i][0];
    const pg = PAL_RGB[i][1];
    const pb = PAL_RGB[i][2];
    const dr = r - pr;
    const dg = g - pg;
    const db = b - pb;
    const dist = dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114;
    if (dist < bestDist) {
      bestDist = dist;
      best = PAL_RGB[i];
    }
  }
  return best;
}

async function buildQuantizedSprite(rawInputPath, outRawPath, outFinalPath) {
  await sharp(rawInputPath).extract(CROP).png().toFile(outRawPath);

  const { data: srcData, info } = await sharp(outRawPath)
    .resize(SCENE_W, OUT_H, { kernel: "lanczos3" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const canvas = new Uint8ClampedArray(OUT_W * OUT_H * 4);
  const putPixel = (x, y, r, g, b, a = 255) => {
    if (x < 0 || x >= OUT_W || y < 0 || y >= OUT_H) return;
    const idx = (y * OUT_W + x) * 4;
    canvas[idx] = r;
    canvas[idx + 1] = g;
    canvas[idx + 2] = b;
    canvas[idx + 3] = a;
  };
  const getSrcPixel = (sx, sy) => {
    const cx = Math.max(0, Math.min(info.width - 1, sx));
    const cy = Math.max(0, Math.min(info.height - 1, sy));
    const idx = (cy * info.width + cx) * 4;
    return [srcData[idx], srcData[idx + 1], srcData[idx + 2]];
  };

  // Pure open-sea / open-sky vertical reference profile (col sx=376 lies strictly between Isla Uvita outcrop and sailboat)
  const openBay = (x, y) => {
    const base = getSrcPixel(376, y);
    if (y >= 88) {
      // Gentle horizontal Caribbean sea ripple modulation (organic pixels, zero diagonal stripes)
      const ripple = Math.sin(x * 0.28 + y * 1.9) * Math.cos(x * 0.11 - y * 0.7);
      if (ripple > 0.52) return mixRgb(base, [91, 166, 143], 0.28);
      if (ripple < -0.58) return mixRgb(base, [10, 40, 23], 0.35);
    }
    return base;
  };

  for (let y = 0; y < OUT_H; y++) {
    for (let x = 0; x < OUT_W; x++) {
      let rgb;
      if (x >= SCENE_X && x < SCENE_X + SCENE_W) {
        rgb = getSrcPixel(x - SCENE_X, y);
      } else if (x < SCENE_X) {
        const dist = SCENE_X - x;
        if (dist <= 3 && y >= 33 && y <= 114) {
          // Mirror right white corner pilaster + roof cornice of Edificio de Correos
          rgb = getSrcPixel(91 + dist, y);
        } else if (dist <= 6 && y >= 33 && y <= 41) {
          // Dark corrugated roof eave overhang matching left edge cleanly
          rgb = getSrcPixel(94 + (dist - 3), y);
        } else if (dist <= 6 && y >= 99 && y <= 114) {
          // Stone Tajamar wall flush beneath Correos corner
          rgb = getSrcPixel(88 - (dist % 4), y);
        } else if (dist <= 18 && y >= 100 && y <= 114) {
          // Stepped Tajamar stone seawall tapering smoothly into bay boulders
          const t = (dist - 6) / 12;
          const wallTop = 100 + Math.round(t * 9);
          const wallBot = 114 - Math.round(t * 3);
          if (y >= wallTop && y <= wallBot) {
            rgb = getSrcPixel(24 + ((x * 3) % 16), Math.min(111, y));
          } else {
            rgb = openBay(x, y);
          }
        } else {
          rgb = openBay(x, y);
        }
      } else {
        // Right wing past Puerto Viejo shoreline: curved organic lush headland & sandy tip tapering into bay
        const dx = x - (SCENE_X + SCENE_W);
        const canopyTop = 68 + Math.round((dx / 18) ** 1.15 * 21 + Math.sin(dx * 0.7) * 1.2);
        const shoreWidth = y >= 89 && y <= 119 ? Math.round(14 * Math.sin(((y - 88) / 31) * Math.PI) * (y < 110 ? 1.05 : 0.75)) : 0;
        if (dx < 18 && y >= canopyTop && y <= 88) {
          const depth = (y - canopyTop) / Math.max(1, 88 - canopyTop);
          rgb = depth < 0.25 ? [22, 56, 28] : depth < 0.65 ? [34, 80, 35] : [19, 66, 52];
        } else if (dx <= shoreWidth && y >= 89 && y <= 118) {
          const isOuterEdge = dx >= shoreWidth - 1;
          if (y >= 110) {
            // Rounded golden sand tip & damp shoreline edge
            rgb = isOuterEdge ? [134, 108, 72] : [206, 182, 130];
          } else {
            rgb = isOuterEdge ? [19, 66, 52] : [38, 86, 40];
          }
        } else {
          rgb = openBay(x, y);
        }
      }

      // Upper sky blend down toward exact var(--ocean) #164A2B (top 22px)
      if (y < 22) {
        const skyColorSample = openBay(x, y);
        const origDist =
          Math.abs(rgb[0] - skyColorSample[0]) +
          Math.abs(rgb[1] - skyColorSample[1]) +
          Math.abs(rgb[2] - skyColorSample[2]);
        // Only darken open-sky pixels (never darken palm fronds)
        if (origDist < 24 || x < SCENE_X || x >= SCENE_X + SCENE_W) {
          rgb = mixRgb(OCEAN_RGB, rgb, y / 22);
        }
      }

      // Mild 4x4 Bayer ordered dithering + perceptual palette quantization
      const b = (BAYER4[y & 3][x & 3] / 16 - 0.5) * 14;
      const [pr, pg, pb] = nearestPalette(
        clampByte(rgb[0] + b),
        clampByte(rgb[1] + b),
        clampByte(rgb[2] + b)
      );

      // Seamless transparent fade over rows y = 0..8 so .a-cta background transitions invisibly
      let alpha = 255;
      if (y < 9) {
        const t = y / 9;
        const th = BAYER4[y & 3][x & 3] / 16;
        if (th >= t) alpha = 0;
      }
      putPixel(x, y, pr, pg, pb, alpha);
    }
  }

  await sharp(Buffer.from(canvas), {
    raw: { width: OUT_W, height: OUT_H, channels: 4 },
  })
    .png({ palette: true, compressionLevel: 9 })
    .toFile(outFinalPath);

  console.log(`Wrote crisp ${OUT_W}x${OUT_H} sprite -> ${outFinalPath}`);
}

await buildQuantizedSprite(RAW_DUSK, "_research/art/jetty-raw-dusk.png", "public/assets/art/jetty.png");
await buildQuantizedSprite(RAW_LIT, "_research/art/jetty-raw-lit.png", "public/assets/art/jetty-lit.png");
