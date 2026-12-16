// Deterministic 16-bit pixel-art stitcher & seamless coastal compiler for Casa Limón's
// 12-landmark Caribbean panorama (Limón Norte -> Limón Centro/Roosevelt -> Caribe Sur).
// Builds a unified 4032x504 high-res seamless coastal canvas from v4_seamless (Panel 1),
// Panel 2, and Panel 3, transfers pixel-locked evening illumination deltas cleanly onto v4,
// blends inter-panel stone/sea/canopy transitions (including arched Cahuita palms behind Cyro's annex
// and Parque Vargas foliage beside Correos), downscales once to 1152x144, composites the exact
// 8-bit WOLABA Puerto Viejo sign, harmonizes outer ocean edges for zero-seam ultrawide wings,
// and quantizes onto a 59-color Caribbean 16-bit palette.

import sharp from "sharp";

const HI_PANEL_W = 1344;
const HI_PANEL_H = 504;
const HI_W = HI_PANEL_W * 3; // 4032
const OUT_W = 1152;
const OUT_H = 144;
const SKY_END_OUT = 96;

const BRAIN_DIR =
  "C:/Users/Kirian/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/c452a16c-3581-433a-b6ee-3324b41c09a9";

const P1_V4 = `${BRAIN_DIR}/limon_panel_1_norte_puerto_v4_seamless_1797456392622.jpg`;
const P1_V3 = `${BRAIN_DIR}/limon_panel_1_norte_puerto_v3_1797455420082.jpg`;
const P1_EV = `${BRAIN_DIR}/limon_panel_1_norte_puerto_evening_1797455495753.jpg`;
const P2_DUSK = `${BRAIN_DIR}/limon_panel2_centro_roosevelt_v2_1797455428860.jpg`;
const P2_LIT = `${BRAIN_DIR}/limon_panel2_centro_roosevelt_lit_1797455502328.jpg`;
const P3_DUSK = `${BRAIN_DIR}/caribe_sur_panel3_panorama_1797455352574.jpg`;
const P3_LIT = `${BRAIN_DIR}/caribe_sur_panel3_panorama_lit_1797455497944.jpg`;

const CROPS = {
  p1: { left: 0, top: 177, width: HI_PANEL_W, height: HI_PANEL_H },
  p2: { left: 0, top: 231, width: HI_PANEL_W, height: HI_PANEL_H },
  p3: { left: 0, top: 204, width: HI_PANEL_W, height: HI_PANEL_H },
};

// 59-color curated 16-bit Limón & Caribe Sur pixel palette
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
  const u = Math.max(0, Math.min(1, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * u),
    Math.round(a[1] + (b[1] - a[1]) * u),
    Math.round(a[2] + (b[2] - a[2]) * u),
  ];
}

function cosBlend(t) {
  const u = Math.max(0, Math.min(1, t));
  return 0.5 - 0.5 * Math.cos(Math.PI * u);
}

function nearestPalette(r, g, b) {
  let best = PAL_RGB[0];
  let bestDist = Infinity;
  for (let i = 0; i < PAL_RGB.length; i++) {
    const dr = r - PAL_RGB[i][0];
    const dg = g - PAL_RGB[i][1];
    const db = b - PAL_RGB[i][2];
    const dist = dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114;
    if (dist < bestDist) {
      bestDist = dist;
      best = PAL_RGB[i];
    }
  }
  return best;
}

function isPureSky(r, g, b) {
  return Math.abs(r - OCEAN_RGB[0]) + Math.abs(g - OCEAN_RGB[1]) + Math.abs(b - OCEAN_RGB[2]) < 24;
}

function openSeaProfile(yOut) {
  if (yOut < 103) return mixRgb([26, 83, 70], [19, 66, 52], (yOut - 96) / 7);
  if (yOut < 115) return mixRgb([19, 66, 52], [16, 58, 34], (yOut - 103) / 12);
  return mixRgb([16, 58, 34], [10, 40, 23], (yOut - 115) / 29);
}

async function extractHi(path, crop) {
  const { data } = await sharp(path).extract(crop).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return new Uint8ClampedArray(data);
}

function normalizeHiSkyBfs(buf, w, h) {
  const get = (x, y) => {
    const i = (y * w + x) * 4;
    return [buf[i], buf[i + 1], buf[i + 2]];
  };
  const set = (x, y, rgb) => {
    const i = (y * w + x) * 4;
    buf[i] = rgb[0];
    buf[i + 1] = rgb[1];
    buf[i + 2] = rgb[2];
  };
  const visited = new Uint8Array(w * h);
  const queue = [];
  const isSkyTone = (r, g, b) => r < 72 && g >= 62 && g <= 145 && g - r >= 22 && g - b >= 8;

  for (let x = 0; x < w; x++) {
    visited[x] = 1;
    queue.push(x, 0);
  }
  const maxSkyY = 338;
  let head = 0;
  while (head < queue.length) {
    const cx = queue[head++];
    const cy = queue[head++];
    const [cr, cg, cb] = get(cx, cy);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || nx >= w || ny < 0 || ny >= maxSkyY) continue;
      const idx = ny * w + nx;
      if (visited[idx]) continue;
      const [nr, ng, nb] = get(nx, ny);
      const stepDiff = Math.abs(nr - cr) + Math.abs(ng - cg) + Math.abs(nb - cb);
      if (isSkyTone(nr, ng, nb) && stepDiff < 26) {
        visited[idx] = 1;
        queue.push(nx, ny);
      }
    }
  }
  for (let y = 0; y < maxSkyY; y++) {
    for (let x = 0; x < w; x++) {
      if (visited[y * w + x]) set(x, y, OCEAN_RGB);
    }
  }
}

async function loadPanel1(isLit) {
  const v4 = await extractHi(P1_V4, CROPS.p1);
  if (!isLit) {
    normalizeHiSkyBfs(v4, HI_PANEL_W, HI_PANEL_H);
    return v4;
  }
  // Transfer pixel-locked warm evening lighting delta from (evening - v3) cleanly onto v4_seamless
  const v3 = await extractHi(P1_V3, CROPS.p1);
  const ev = await extractHi(P1_EV, CROPS.p1);
  normalizeHiSkyBfs(v4, HI_PANEL_W, HI_PANEL_H);
  for (let y = 0; y < HI_PANEL_H; y++) {
    for (let x = 560; x < HI_PANEL_W; x++) {
      const i = (y * HI_PANEL_W + x) * 4;
      const dr = ev[i] - v3[i];
      const dg = ev[i + 1] - v3[i + 1];
      const db = ev[i + 2] - v3[i + 2];
      // Preserve Tajamar streetlamps & warm deck/kiosk lights without bringing over old seam tint
      if (dr > 16 || dg > 18 || (dr + dg > 24 && Math.abs(x - 915) > 20)) {
        v4[i] = clampByte(v4[i] + Math.max(0, dr));
        v4[i + 1] = clampByte(v4[i + 1] + Math.max(0, dg));
        v4[i + 2] = clampByte(v4[i + 2] + Math.max(0, db));
      }
    }
  }
  return v4;
}

async function buildPanorama(outPath, isLit) {
  const [b1, b2, b3] = await Promise.all([
    loadPanel1(isLit),
    extractHi(isLit ? P2_LIT : P2_DUSK, CROPS.p2),
    extractHi(isLit ? P3_LIT : P3_DUSK, CROPS.p3),
  ]);

  const master = new Uint8ClampedArray(HI_W * HI_PANEL_H * 4);
  const copyPanel = (src, offsetX) => {
    for (let y = 0; y < HI_PANEL_H; y++) {
      for (let x = 0; x < HI_PANEL_W; x++) {
        const si = (y * HI_PANEL_W + x) * 4;
        const di = (y * HI_W + (offsetX + x)) * 4;
        master[di] = src[si];
        master[di + 1] = src[si + 1];
        master[di + 2] = src[si + 2];
        master[di + 3] = 255;
      }
    }
  };
  copyPanel(b1, 0);
  copyPanel(b2, HI_PANEL_W);
  copyPanel(b3, HI_PANEL_W * 2);

  const getMaster = (x, y) => {
    const cx = Math.max(0, Math.min(HI_W - 1, x));
    const cy = Math.max(0, Math.min(HI_PANEL_H - 1, y));
    const i = (cy * HI_W + cx) * 4;
    return [master[i], master[i + 1], master[i + 2]];
  };
  const setMaster = (x, y, rgb) => {
    if (x < 0 || x >= HI_W || y < 0 || y >= HI_PANEL_H) return;
    const i = (y * HI_W + x) * 4;
    master[i] = rgb[0];
    master[i + 1] = rgb[1];
    master[i + 2] = rgb[2];
  };
  const getP = (buf, x, y) => {
    const cx = Math.max(0, Math.min(HI_PANEL_W - 1, x));
    const cy = Math.max(0, Math.min(HI_PANEL_H - 1, y));
    const i = (cy * HI_PANEL_W + cx) * 4;
    return [buf[i], buf[i + 1], buf[i + 2]];
  };

  // ---------------------------------------------------------------------------
  // 1) SEAM 1 BRIDGE (hi-res x = 1344): Parque Vargas Tajamar <-> Correos de Limón
  // ---------------------------------------------------------------------------
  // Wrap Parque Vargas right bush canopy organically across x=1336..1366 behind Correos corner (pure sky pixels only)
  for (let y = 185; y < 332; y++) {
    for (let x = 1336; x <= 1366; x++) {
      const cur = getMaster(x, y);
      if (!isPureSky(cur[0], cur[1], cur[2])) continue;
      // Sample foliage from Parque Vargas right grove (x=1295..1334)
      const fx = 1295 + ((x - 1336) % 30);
      const fy = y + 8;
      if (fy < 330) {
        const leaf = getP(b1, fx, fy);
        if (!isPureSky(leaf[0], leaf[1], leaf[2])) {
          const edgeFade = 1 - Math.max(0, (x - 1352) / 15);
          if (edgeFade > 0.2) setMaster(x, y, leaf);
        }
      }
    }
  }
  // Stone Tajamar seawall unbroken 70px cosine bridge (y=330..374, x=1309..1379)
  for (let y = 330; y < 375; y++) {
    for (let x = 1309; x <= 1379; x++) {
      const left = getP(b1, x - 35, y);
      const right = getP(b2, Math.max(0, x - HI_PANEL_W + 35), y);
      const w = cosBlend((x - 1309) / 70);
      setMaster(x, y, mixRgb(left, right, w));
    }
  }
  // Harbor water wide 112px cosine bridge (y=375..503, x=1288..1400) — clean wave flow, zero vertical column echo
  for (let y = 375; y < HI_PANEL_H; y++) {
    const leftEdge = getP(b1, 1288, y);
    const rightEdge = getP(b2, 56, y);
    for (let x = 1288; x <= 1400; x++) {
      const w = cosBlend((x - 1288) / 112);
      const base = mixRgb(leftEdge, rightEdge, w);
      const cur = getMaster(x, y);
      // Mix 65% local subtle water texture with 35% bridge so harbor wavelets flow uninterrupted
      const localWeight = Math.min(1, Math.abs(x - 1344) / 36);
      setMaster(x, y, mixRgb(base, cur, localWeight * 0.45));
    }
  }

  // ---------------------------------------------------------------------------
  // 2) SEAM 2 BRIDGE (hi-res x = 2688): Pollos Cyro's <-> Parque Nacional Cahuita
  // ---------------------------------------------------------------------------
  // Round off Cahuita's left forest edge smoothly and tuck natural tropical bushes behind Cyro's annex roof
  // along an organic bumpy leaf-cluster silhouette (ZERO flat vertical wall edge!).
  const canopyCurveY = (x) => {
    // Rises naturally from behind Cyro's annex roof (x=2652, y=268) up to Cahuita canopy top (x=2728, y=102)
    const u = Math.max(0, Math.min(1, (x - 2652) / 76));
    const curve = 268 - Math.pow(u, 0.85) * 166;
    const crownBump = Math.sin((x - 2652) * 0.19) * 14 + Math.cos((x - 2652) * 0.43) * 6;
    return Math.round(curve + crownBump);
  };
  for (let x = 2648; x <= 2732; x++) {
    const topY = canopyCurveY(x);
    for (let y = 96; y < 332; y++) {
      const cur = getMaster(x, y);
      if (y < topY) {
        // Above curved treeline: clear Cahuita's square corner crop edge cleanly to sky (only right of Cyro's building)
        if (x >= HI_PANEL_W * 2 - 4) setMaster(x, y, OCEAN_RGB);
        continue;
      }
      if (!isPureSky(cur[0], cur[1], cur[2]) && x < HI_PANEL_W * 2) continue;
      if (x < HI_PANEL_W * 2 || isPureSky(cur[0], cur[1], cur[2])) {
        // Sample rich deep Cahuita interior palm & bush pixels (avoid x=0..8 border)
        const sx = 24 + ((x - 2648) % 64);
        const sy = Math.min(324, Math.max(116, y + 8));
        const leaf = getP(b3, sx, sy);
        if (!isPureSky(leaf[0], leaf[1], leaf[2])) {
          // Crisp dark-green pixel leaf outline along top 4px of canopy edge
          setMaster(x, y, y < topY + 4 ? [22, 56, 28] : leaf);
        }
      }
    }
  }
  // Low coastal tropical bushes + warm wooden/stone step tapering Barrio Roosevelt annex cleanly into Cahuita sand
  for (let y = 268; y < 372; y++) {
    for (let x = HI_PANEL_W * 2 - 14; x <= HI_PANEL_W * 2 + 12; x++) {
      const cur = getMaster(x, y);
      if (y < 332 && isPureSky(cur[0], cur[1], cur[2])) continue;
      if (x >= HI_PANEL_W * 2 - 8 && x <= HI_PANEL_W * 2 + 6 && y >= 312 && y < 370) {
        // Blend low stone promenade curb down smoothly into beach sand
        const leftCurb = getP(b2, HI_PANEL_W - 16, y);
        const rightSand = getP(b3, 14, y);
        const w = cosBlend((x - (HI_PANEL_W * 2 - 8)) / 14);
        setMaster(x, y, mixRgb(leftCurb, rightSand, w));
      }
    }
  }
  // Wide 160px cosine bridge across Caribbean sea water (y=372..503, x=2608..2768)
  for (let y = 372; y < HI_PANEL_H; y++) {
    for (let x = 2608; x <= 2768; x++) {
      const refL = x < HI_PANEL_W * 2 ? getMaster(x, y) : getP(b2, HI_PANEL_W - 20, y);
      const refR = x >= HI_PANEL_W * 2 ? getMaster(x, y) : getP(b3, 18, y);
      const w = cosBlend((x - 2608) / 160);
      setMaster(x, y, mixRgb(refL, refR, w));
    }
  }

  // Downscale unified 4032x504 continuous panorama ONCE cleanly -> 1152x144
  const { data: scaledData } = await sharp(Buffer.from(master), {
    raw: { width: HI_W, height: HI_PANEL_H, channels: 4 },
  })
    .resize(OUT_W, OUT_H, { kernel: "lanczos3" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const imgBuf = new Uint8ClampedArray(scaledData);

  // Add subtle natural boulders & coastal shrubbery right at Cyro's/Cahuita pixel curb (x=762..772, y=91..105)
  const setPx = (x, y, rgb) => {
    const i = (y * OUT_W + x) * 4;
    imgBuf[i] = rgb[0];
    imgBuf[i + 1] = rgb[1];
    imgBuf[i + 2] = rgb[2];
  };
  for (const [bx, by, rgb] of [
    [762, 95, [67, 80, 70]], [763, 95, [100, 114, 103]], [764, 96, [67, 80, 70]],
    [764, 97, [100, 114, 103]], [765, 97, [67, 80, 70]], [766, 98, [67, 80, 70]],
    [765, 94, [22, 56, 28]], [766, 93, [34, 80, 35]], [767, 94, [22, 56, 28]],
  ]) {
    setPx(bx, by, rgb);
  }

  // Harmonize bottom deep water rows (y = 128..143) gently toward unified Caribbean emerald night-sea
  for (let y = 128; y < OUT_H; y++) {
    const depthT = (y - 128) / 15;
    const seaTarget = openSeaProfile(y);
    for (let x = 0; x < OUT_W; x++) {
      const i = (y * OUT_W + x) * 4;
      const mixed = mixRgb([imgBuf[i], imgBuf[i + 1], imgBuf[i + 2]], seaTarget, depthT * 0.42);
      imgBuf[i] = mixed[0];
      imgBuf[i + 1] = mixed[1];
      imgBuf[i + 2] = mixed[2];
    }
  }

  // Taper outermost far-left (x=0..11) and far-right (x=1140..1151) sea edges cleanly into shared openSeaProfile
  // so ultrawide 2560px sea connects with ZERO repeating island tips or vertical color cuts.
  for (let y = SKY_END_OUT; y < OUT_H; y++) {
    const sea = openSeaProfile(y);
    for (let x = 0; x < 12; x++) {
      const t = 1 - x / 12;
      const i = (y * OUT_W + x) * 4;
      const blended = mixRgb([imgBuf[i], imgBuf[i + 1], imgBuf[i + 2]], sea, t);
      imgBuf[i] = blended[0];
      imgBuf[i + 1] = blended[1];
      imgBuf[i + 2] = blended[2];
    }
    for (let x = OUT_W - 12; x < OUT_W; x++) {
      const t = (x - (OUT_W - 12)) / 11;
      const i = (y * OUT_W + x) * 4;
      const blended = mixRgb([imgBuf[i], imgBuf[i + 1], imgBuf[i + 2]], sea, t);
      imgBuf[i] = blended[0];
      imgBuf[i + 1] = blended[1];
      imgBuf[i + 2] = blended[2];
    }
  }

  // Composite exact crisp 8-bit WOLABA Puerto Viejo sign onto the Puerto Viejo boardwalk plinth
  const wolabaW = 54;
  const wolabaH = 23;
  const wolabaX = 905;
  const wolabaY = 60;
  const { data: wolabaRaw } = await sharp("public/assets/art/logo-wolaba.png")
    .resize(wolabaW, wolabaH, { kernel: "lanczos3" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  for (let wy = 0; wy < wolabaH; wy++) {
    for (let wx = 0; wx < wolabaW; wx++) {
      const si = (wy * wolabaW + wx) * 4;
      const a = wolabaRaw[si + 3] / 255;
      if (a < 0.15) continue;
      const di = ((wolabaY + wy) * OUT_W + (wolabaX + wx)) * 4;
      const out = mixRgb(
        [imgBuf[di], imgBuf[di + 1], imgBuf[di + 2]],
        [wolabaRaw[si], wolabaRaw[si + 1], wolabaRaw[si + 2]],
        a > 0.72 ? 1 : a
      );
      imgBuf[di] = out[0];
      imgBuf[di + 1] = out[1];
      imgBuf[di + 2] = out[2];
    }
  }

  if (isLit) {
    for (const gx of [914, 932, 950]) {
      for (const [dx, dy, c] of [
        [0, 0, [255, 246, 222]],
        [-1, 0, [255, 230, 160]],
        [1, 0, [255, 230, 160]],
        [0, 1, [243, 174, 75]],
      ]) {
        const i = ((84 + dy) * OUT_W + (gx + dx)) * 4;
        const blended = mixRgb([imgBuf[i], imgBuf[i + 1], imgBuf[i + 2]], c, 0.75);
        imgBuf[i] = blended[0];
        imgBuf[i + 1] = blended[1];
        imgBuf[i + 2] = blended[2];
      }
    }
  }

  // Final quantization + pure #164A2B sky fade
  const finalBuf = new Uint8ClampedArray(OUT_W * OUT_H * 4);
  for (let y = 0; y < OUT_H; y++) {
    for (let x = 0; x < OUT_W; x++) {
      const i = (y * OUT_W + x) * 4;
      let rgb = [imgBuf[i], imgBuf[i + 1], imgBuf[i + 2]];

      if (y < 14 && isPureSky(rgb[0], rgb[1], rgb[2])) {
        rgb = mixRgb(OCEAN_RGB, rgb, y / 14);
      }

      const b = (BAYER4[y & 3][x & 3] / 16 - 0.5) * 4;
      const [pr, pg, pb] = nearestPalette(
        clampByte(rgb[0] + b),
        clampByte(rgb[1] + b),
        clampByte(rgb[2] + b)
      );

      const alpha = y < 5 ? Math.round((y / 5) * 255) : 255;
      finalBuf[i] = pr;
      finalBuf[i + 1] = pg;
      finalBuf[i + 2] = pb;
      finalBuf[i + 3] = alpha;
    }
  }

  await sharp(Buffer.from(finalBuf), {
    raw: { width: OUT_W, height: OUT_H, channels: 4 },
  })
    .png({ palette: true, compressionLevel: 9 })
    .toFile(outPath);

  console.log(`Wrote seamless ${OUT_W}x${OUT_H} sprite -> ${outPath}`);
}

await buildPanorama("public/assets/art/jetty.png", false);
await buildPanorama("public/assets/art/jetty-lit.png", true);
