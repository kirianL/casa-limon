// Deterministic 16-bit pixel-art stitcher & seamless coastal compiler for Casa Limón's
// 12-landmark Caribbean panorama (Limón Norte -> Limón Centro/Roosevelt -> Caribe Sur).
// Builds a unified 4032x504 high-res seamless canvas from v4_seamless (Panel 1), Panel 2, and Panel 3,
// transfers pixel-locked evening lighting onto v4, closes Barrio Roosevelt's Pollos Cyro's facade
// cleanly at x=741, paints an authentic sea-almond (almendro de playa) tree, wooden Tajamar guardrail,
// Cahuita trailhead lantern + 4 stepped timber-and-stone beach stairs down to golden sand & riprap boulders,
// composites the exact 8-bit WOLABA Puerto Viejo sign, harmonizes ultrawide ocean edges, and quantizes to 59 colors.

import sharp from "sharp";

const HI_PANEL_W = 1344;
const HI_PANEL_H = 504;
const HI_W = HI_PANEL_W * 3; // 4032
const OUT_W = 1152;
const OUT_H = 144;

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
const c = {
  ink: [8, 19, 13],
  darkWood: [56, 33, 18],
  midWood: [92, 55, 30],
  wood: [133, 83, 46],
  warmWood: [164, 123, 65],
  sandLit: [238, 211, 139],
  sand: [209, 170, 98],
  leafDark: [22, 56, 28],
  leafMid: [34, 80, 35],
  leaf: [50, 107, 43],
  leafHi: [75, 136, 58],
  leafTip: [110, 168, 77],
  stoneDark: [44, 53, 47],
  stoneMid: [67, 80, 70],
  stone: [100, 114, 103],
  stoneHi: [139, 153, 142],
  creamWall: [217, 210, 191],
  foam: [182, 193, 181],
  surfHi: [126, 214, 205],
  surf: [91, 166, 143],
  seaMid: [40, 108, 91],
  seaDark: [26, 83, 70],
  lampCore: [254, 254, 250],
  lampGlow: [255, 246, 222],
  lampWarm: [255, 230, 160],
  lampAmber: [243, 174, 75],
};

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

const SEA_CREST_HI = [60, 136, 114]; // #3C8872
const SEA_LIGHT = [40, 108, 91];     // #286C5B
const SEA_MID = [26, 83, 70];        // #1A5346
const SEA_DEEP = [19, 66, 52];       // #134234
const SEA_ABYSS_HI = [16, 58, 34];   // #103A22
const SEA_ABYSS = [10, 40, 23];      // #0A2817

function sampleCaribbeanSea(gx, y, side) {
  const swell =
    Math.sin(gx * 0.048 + y * 0.19) * 3.4 +
    Math.cos(gx * 0.125 - y * 0.48) * 2.2 +
    Math.sin(gx * 0.27 + y * 1.12) * 1.1;
  const streak =
    Math.sin(gx * 0.11 + Math.floor(y / 2) * 2.35) *
    Math.cos(gx * 0.041 - y * 0.72);
  const effY = y + swell;

  if (side === "left") {
    if (effY < 118.5) {
      if (y >= 98 && y < 111 && streak > 0.68) return SEA_LIGHT;
      if (y >= 104 && streak < -0.76) return SEA_DEEP;
      return SEA_MID;
    }
    if (effY < 136.5) {
      if (streak > 0.72 && y < 131) return SEA_MID;
      if (streak < -0.78 && y > 129) return SEA_ABYSS_HI;
      return SEA_DEEP;
    }
    if (effY < 140.2) {
      if (streak > 0.74) return SEA_DEEP;
      return SEA_ABYSS_HI;
    }
    if (y < 142 && streak > 0.8) return SEA_ABYSS_HI;
    return SEA_ABYSS;
  }

  // side === "right"
  if (effY < 112.5) {
    if (y >= 70 && y < 106 && streak > 0.73) return SEA_CREST_HI;
    if (y >= 76 && streak < -0.74) return SEA_MID;
    return SEA_LIGHT;
  }
  if (effY < 122.5) {
    if (streak > 0.68 && y < 119) return SEA_LIGHT;
    if (streak < -0.74) return SEA_DEEP;
    return SEA_MID;
  }
  if (effY < 138.5) {
    if (streak > 0.72 && y < 133) return SEA_MID;
    if (streak < -0.78 && y > 132) return SEA_ABYSS_HI;
    return SEA_DEEP;
  }
  if (effY < 141.0) {
    if (streak > 0.74) return SEA_DEEP;
    return SEA_ABYSS_HI;
  }
  if (y < 142 && streak > 0.82) return SEA_ABYSS_HI;
  return SEA_ABYSS;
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
  const v3 = await extractHi(P1_V3, CROPS.p1);
  const ev = await extractHi(P1_EV, CROPS.p1);
  normalizeHiSkyBfs(v4, HI_PANEL_W, HI_PANEL_H);
  for (let y = 0; y < HI_PANEL_H; y++) {
    for (let x = 560; x < HI_PANEL_W; x++) {
      const i = (y * HI_PANEL_W + x) * 4;
      const dr = ev[i] - v3[i];
      const dg = ev[i + 1] - v3[i + 1];
      const db = ev[i + 2] - v3[i + 2];
      if (dr > 16 || dg > 18 || (dr + dg > 24 && Math.abs(x - 915) > 20)) {
        v4[i] = clampByte(v4[i] + Math.max(0, dr));
        v4[i + 1] = clampByte(v4[i + 1] + Math.max(0, dg));
        v4[i + 2] = clampByte(v4[i + 2] + Math.max(0, db));
      }
    }
  }
  return v4;
}

// Hand-pixeled coherent Barrio Roosevelt (Pollos Cyro's) -> Parque Nacional Cahuita coastal bridge (x=741..782)
function paintCyrosToCahuitaBridge(imgBuf, isLit) {
  const get = (x, y) => {
    const cx = Math.max(0, Math.min(OUT_W - 1, x));
    const cy = Math.max(0, Math.min(OUT_H - 1, y));
    const i = (cy * OUT_W + cx) * 4;
    return [imgBuf[i], imgBuf[i + 1], imgBuf[i + 2]];
  };
  const set = (x, y, rgb) => {
    if (x < 0 || x >= OUT_W || y < 0 || y >= OUT_H) return;
    const i = (y * OUT_W + x) * 4;
    imgBuf[i] = rgb[0];
    imgBuf[i + 1] = rgb[1];
    imgBuf[i + 2] = rgb[2];
  };
  const fill = (x0, y0, x1, y1, rgb) => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) set(x, y, rgb);
    }
  };

  // 1) Smooth sea water across x=738..792 (y >= 106) BEFORE drawing stepped jetty toe/boulders,
  // erasing chopped neighbor-building reflections cleanly while preserving Cyro's left reflections (<=739).
  for (let y = 106; y < OUT_H; y++) {
    const leftSea = get(736, y);
    const rightSea = get(794, y);
    for (let x = 738; x <= 792; x++) {
      const w = cosBlend((x - 738) / 54);
      let sea = mixRgb(leftSea, rightSea, w);
      const rip = Math.sin(x * 0.36 + y * 2.1);
      if (rip > 0.68) sea = mixRgb(sea, x > 764 ? c.surf : c.seaMid, 0.35);
      else if (rip < -0.72) sea = mixRgb(sea, c.seaDark, 0.35);
      set(x, y, sea);
    }
  }

  // 2) Clear cut-off neighboring concrete annex (x=741..767, y=46..94) back to pure #164A2B sky,
  // while leaving x >= 768 Cahuita palms & bushes intact so zero gap opens at x=768..769.
  for (let x = 741; x <= 767; x++) {
    for (let y = 46; y <= 94; y++) {
      set(x, y, OCEAN_RGB);
    }
  }
  // Soften top-left silhouette of Cahuita tree crown (x=766..776) cleanly without cutting its lower trunk/foliage
  for (let x = 766; x <= 776; x++) {
    const topLim = Math.round(52 - (x - 766) * 2.1 + Math.sin(x * 0.7) * 1.5);
    for (let y = 26; y < topLim; y++) {
      set(x, y, OCEAN_RGB);
    }
  }

  // 3) Finish Pollos Cyro's clean shaded corner facade at x=740..742 (matching roofline y=68..75)
  fill(740, 68, 741, 68, c.darkWood);
  fill(740, 69, 740, 74, c.sand);
  fill(741, 69, 741, 75, c.stoneHi); // shaded concrete fascia end
  fill(741, 76, 741, 91, c.creamWall);
  fill(741, 92, 741, 94, c.stone);
  fill(742, 75, 742, 94, c.darkWood);

  // 4) Transplant REAL pixel-art Cahuita palm fronds & rainforest bushes from columns x=772..804
  // across x=743..769 so texture, palette, shading and pixel density match Cahuita 100% seamlessly!
  const cahuitaSnap = new Uint8ClampedArray(36 * 66 * 3);
  for (let sy = 0; sy < 66; sy++) {
    for (let sx = 0; sx < 36; sx++) {
      const rgb = get(770 + sx, 30 + sy);
      const idx = (sy * 36 + sx) * 3;
      cahuitaSnap[idx] = rgb[0];
      cahuitaSnap[idx + 1] = rgb[1];
      cahuitaSnap[idx + 2] = rgb[2];
    }
  }
  const readSnap = (sx, sy) => {
    const cx = Math.max(0, Math.min(35, sx));
    const cy = Math.max(0, Math.min(65, sy));
    const idx = (cy * 36 + cx) * 3;
    return [cahuitaSnap[idx], cahuitaSnap[idx + 1], cahuitaSnap[idx + 2]];
  };

  for (let x = 743; x <= 771; x++) {
    // Stepped natural canopy arc rising smoothly from Cyro's shoulder (y=63 @ 745) up into Cahuita (y=46 @ 769)
    const u = Math.max(0, Math.min(1, (x - 743) / 28));
    const curveTop = Math.round(67 - Math.pow(u, 0.85) * 21 + Math.sin(x * 0.55) * 2.5);
    for (let y = curveTop; y <= 94; y++) {
      if (x <= 742) continue;
      // Sample organic tree/palm foliage from Cahuita canopy (mirror-offset to avoid seam repeat)
      const sx = Math.min(34, Math.max(2, (771 - x) + (y > 76 ? 4 : 8)));
      const sy = Math.max(0, Math.min(61, (y - 30) - (y < 76 ? 8 : 2)));
      const [sr, sg, sb] = readSnap(sx, sy);
      // Only paint foliage greens/trunks (never paste Cahuita bright sky or sand)
      const isFoliageOrBark = !isPureSky(sr, sg, sb) && !(sr > 180 && sg > 155);
      if (isFoliageOrBark) {
        // Darken outermost leaf tip row subtly for clean silhouette against sky
        const curCol = get(x, y);
        if (x < 768 || isPureSky(curCol[0], curCol[1], curCol[2])) {
          set(x, y, y <= curveTop + 1 && sr < 90 ? c.leafDark : [sr, sg, sb]);
        }
      } else if (x <= 767 && y >= 85) {
        // Tuck dense sea-grape foliage along lower wall/rail where snap hit sky
        set(x, y, (x + y) % 3 === 0 ? c.leaf : c.leafMid);
      }
    }
  }

  // 5) Clear Tajamar promenade extension + wooden coastal guardrail (x=740..754)
  fill(740, 95, 754, 95, c.stoneHi);
  fill(740, 96, 754, 98, c.stone);
  fill(740, 99, 754, 102, c.stoneMid);
  fill(740, 103, 754, 105, c.stoneDark);
  // Subtle masonry joints
  for (const jx of [743, 747, 751]) {
    set(jx, 97, c.stoneMid);
    set(jx + 2, 100, c.stoneDark);
  }
  // Wooden coastal guardrail overlooking the bay
  for (const px of [744, 748, 752]) {
    fill(px, 90, px, 94, c.midWood);
    set(px, 91, c.wood);
  }
  fill(743, 91, 753, 91, c.warmWood);
  fill(743, 93, 753, 93, c.wood);

  // 6) Cahuita National Park trailhead lamppost & little green park marker sign (x=754..758)
  fill(754, 83, 754, 94, c.midWood);
  set(754, 89, c.wood);
  fill(753, 80, 755, 80, c.stoneDark); // lantern cap
  fill(753, 81, 755, 81, isLit ? c.lampWarm : c.stoneMid);
  // Small park trail sign ("Entrada Cahuita" motif)
  fill(755, 86, 758, 89, c.leafDark);
  fill(756, 87, 757, 87, c.leafTip);
  fill(756, 88, 757, 88, c.lampGlow);

  // 7) 4 Stepped timber-and-stone beach access stairs descending onto Cahuita golden sand (x=755..768)
  const steps = [
    { x0: 755, x1: 757, yTop: 96, yBot: 105 },
    { x0: 758, x1: 760, yTop: 98, yBot: 104 },
    { x0: 761, x1: 763, yTop: 100, yBot: 104 },
    { x0: 764, x1: 767, yTop: 102, yBot: 104 },
  ];
  // Taper golden sand smoothly behind/right of stairs (x=757..775), feathered with low beach shrubs at top edge
  for (let x = 757; x <= 776; x++) {
    const sandTop = Math.round(92 + Math.sin((x - 757) * 0.35) * 1.5);
    for (let y = sandTop; y <= 104; y++) {
      const shade = y >= 102 ? c.sand : ((x + y) % 5 === 0 ? c.sand : c.sandLit);
      set(x, y, shade);
    }
  }
  // Natural overlapping low coastal foliage softening the tree-line -> beach sand contact edge
  for (const [gx, gy, col] of [
    [758, 92, c.leafDark], [759, 92, c.leafMid], [760, 91, c.leafDark], [760, 92, c.leaf],
    [762, 92, c.leafMid], [764, 92, c.leafDark], [765, 92, c.leafMid], [767, 92, c.leaf],
    [768, 92, c.leafDark], [769, 91, c.leafMid], [770, 91, c.leafDark], [771, 91, c.leaf],
  ]) {
    set(gx, gy, col);
  }
  for (const s of steps) {
    fill(s.x0, s.yTop, s.x1, s.yTop, c.warmWood);
    if (isLit) fill(s.x0, s.yTop, s.x1, s.yTop, c.lampAmber);
    fill(s.x0, s.yTop + 1, s.x1, s.yTop + 1, c.midWood);
    if (s.yTop + 2 <= s.yBot) {
      fill(s.x0, s.yTop + 2, s.x1, s.yBot, c.stoneMid);
      fill(s.x0, s.yBot, s.x1, s.yBot, c.stoneDark);
    }
  }

  // 8) Weathered coastal basalt boulders anchoring seawall toe + curving surf foam (x=750..774, y=103..108)
  const boulders = [
    [751, 104, c.stoneDark], [752, 103, c.stoneMid], [752, 104, c.stoneDark], [753, 104, c.stone],
    [754, 104, c.stoneMid], [755, 104, c.stoneDark], [756, 105, c.stoneMid], [757, 104, c.stone],
    [758, 105, c.stoneDark], [759, 104, c.stoneMid], [760, 105, c.stone], [761, 105, c.stoneDark],
    [762, 105, c.stoneMid], [763, 105, c.stone], [764, 104, c.stoneDark], [765, 105, c.stoneMid],
    [766, 105, c.stone], [767, 104, c.leafMid], [768, 105, c.stoneMid], [769, 104, c.stoneDark],
  ];
  for (const [bx, by, col] of boulders) set(bx, by, col);

  // Curving white/turquoise Caribbean reef surf hugging the seawall boulders smoothly into Cahuita beach waves
  for (const [fx, fy, col] of [
    [750, 106, c.surf], [751, 106, c.foam], [752, 106, c.surfHi], [753, 107, c.surf],
    [754, 106, c.surfHi], [755, 107, c.foam], [756, 106, c.surf], [757, 107, c.surfHi],
    [758, 107, c.foam], [759, 107, c.surfHi], [760, 107, c.foam], [761, 107, c.surfHi],
    [762, 107, c.surf], [763, 106, c.foam], [764, 106, c.surfHi], [765, 106, c.foam],
    [766, 106, c.foam], [767, 106, c.surfHi], [768, 106, c.foam], [769, 106, c.foam],
    [770, 106, c.surfHi], [771, 106, c.surf], [772, 105, c.foam], [773, 105, c.surfHi],
    [762, 109, c.surfHi], [763, 109, c.surf], [769, 108, c.surfHi], [770, 108, c.surf],
  ]) {
    set(fx, fy, col);
  }

  // 9) Evening lit illumination on lantern globe, steps & water reflections
  if (isLit) {
    set(754, 82, c.lampCore);
    set(753, 82, c.lampGlow);
    set(755, 82, c.lampGlow);
    set(754, 83, c.lampWarm);
    set(753, 83, c.lampAmber);
    set(755, 83, c.lampAmber);
    // Warm amber reflections dancing beneath the coastal stair lantern
    for (const [rx, ry, col] of [
      [754, 111, c.lampWarm], [755, 111, c.lampAmber],
      [753, 114, c.lampGlow], [754, 114, c.lampWarm],
      [754, 118, c.lampAmber], [755, 118, c.lampAmber],
      [753, 122, c.lampAmber],
    ]) {
      set(rx, ry, col);
    }
  }
}

// Replaces the mistaken Municipalidad sawtooth peaks above Estadio Juan Gobán Quirós (x=580..670)
// with the real stadium's flat corrugated zinc grandstand roof, white/emerald fascia, steel truss columns,
// uninterrupted twin floodlight towers, and subtle Limón emerald-and-yellow bleacher tiers.
function paintJuanGobanRoof(imgBuf, isLit) {
  const get = (x, y) => {
    const cx = Math.max(0, Math.min(OUT_W - 1, x));
    const cy = Math.max(0, Math.min(OUT_H - 1, y));
    const i = (cy * OUT_W + cx) * 4;
    return [imgBuf[i], imgBuf[i + 1], imgBuf[i + 2]];
  };
  const set = (x, y, rgb) => {
    if (x < 0 || x >= OUT_W || y < 0 || y >= OUT_H) return;
    const i = (y * OUT_W + x) * 4;
    imgBuf[i] = rgb[0];
    imgBuf[i + 1] = rgb[1];
    imgBuf[i + 2] = rgb[2];
  };
  const fill = (x0, y0, x1, y1, rgb) => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) set(x, y, rgb);
    }
  };

  // Sample rows y=30..36 of the existing twin floodlight lattice shafts BEFORE clearing y=39..54
  const copyTowerRow = (x0, x1, srcY, dstY) => {
    for (let x = x0; x <= x1; x++) {
      set(x, dstY, get(x, srcY));
    }
  };

  // 1) Erase the 3 green sawtooth peaks cleanly across x=580..670, y=38..56,
  // while preserving/extending the two steel floodlight tower shafts smoothly to y=47!
  const leftTowerBand = Array.from({ length: 6 }, (_, dy) =>
    Array.from({ length: 7 }, (__, dx) => get(592 + dx, 31 + dy))
  );
  const rightTowerBand = Array.from({ length: 6 }, (_, dy) =>
    Array.from({ length: 7 }, (__, dx) => get(651 + dx, 31 + dy))
  );

  for (let y = 38; y <= 57; y++) {
    for (let x = 580; x <= 670; x++) {
      if (y <= 47 || x < 583 || x > 667) {
        set(x, y, OCEAN_RGB);
      }
    }
  }

  for (let y = 38; y <= 47; y++) {
    const row = (y - 38) % 6;
    for (let dx = 0; dx < 7; dx++) {
      const lc = leftTowerBand[row][dx];
      if (!isPureSky(lc[0], lc[1], lc[2])) set(592 + dx, y, lc);
      const rc = rightTowerBand[row][dx];
      if (!isPureSky(rc[0], rc[1], rc[2])) set(651 + dx, y, rc);
    }
  }

  // 2) Paint Estadio Juan Gobán's authentic flat corrugated zinc grandstand roof (x=581..669, y=48..54)
  for (let x = 582; x <= 668; x++) {
    // Top roof ridge highlights alternating every 2px for corrugated zinc rib texture
    set(x, 48, x % 2 === 0 ? c.stoneHi : c.stone);
    if (isLit && x % 4 === 0) set(x, 48, c.creamWall);
  }
  for (let x = 581; x <= 669; x++) {
    // Main flat zinc roof slope
    const darkEdge = x === 581 || x === 669;
    set(x, 49, darkEdge ? c.stoneDark : x % 2 === 0 ? c.stone : c.stoneMid);
    set(x, 50, darkEdge ? c.stoneDark : x % 2 === 0 ? c.stoneHi : c.stone);
    // Thin white/cream stadium fascia strip with green center & side trim blocks
    const isTrim = (x >= 596 && x <= 604) || (x >= 621 && x <= 629) || (x >= 646 && x <= 654);
    set(x, 51, darkEdge ? c.stoneDark : isTrim ? c.leafMid : c.creamWall);
    // Shaded steel structural roof underside truss
    set(x, 52, c.stoneDark);
    set(x, 53, x % 3 === 0 ? c.stoneMid : c.ink);
    set(x, 54, isLit && x >= 588 && x <= 662 && x % 12 === 0 ? c.lampWarm : c.ink);
  }

  // Crisp steel canopy support stanchions descending to upper stand beam (y=55..62)
  for (const colX of [585, 610, 639, 664]) {
    fill(colX, 55, colX, 62, c.stoneMid);
    if (colX === 585 || colX === 664) set(colX, 56, c.stone);
  }

  // Clear upper stand shadow just below truss (y=55..57) so no sawtooth diagonal remains inside stand eaves
  for (let x = 586; x <= 663; x++) {
    if (x === 610 || x === 639) continue;
    for (let y = 55; y <= 57; y++) {
      const cur = get(x, y);
      if (cur[1] > cur[0] + 15) set(x, y, c.stoneDark);
    }
  }

  // 3) Subtle emerald-green bleacher row tint matching real Limón FC terraces (skip yellow staircases 602..611 & 640..649)
  for (let y = 68; y <= 83; y++) {
    for (let x = 586; x <= 664; x++) {
      if ((x >= 602 && x <= 611) || (x >= 640 && x <= 649)) continue;
      if (y % 2 === 0) {
        const cur = get(x, y);
        set(x, y, mixRgb(cur, c.leafMid, 0.36));
      }
    }
  }

  // 4) Evening lights-on subtle warm press box & canopy overhang glow
  if (isLit) {
    fill(616, 60, 621, 62, c.lampAmber);
    fill(623, 60, 628, 62, c.lampWarm);
    fill(630, 60, 634, 62, c.lampAmber);
    set(618, 61, c.lampGlow);
    set(625, 61, c.lampGlow);
    set(632, 61, c.lampGlow);
  }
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

  // Seam 1 Bridge (hi-res x = 1344): Parque Vargas Tajamar <-> Correos de Limón
  for (let y = 185; y < 332; y++) {
    for (let x = 1336; x <= 1366; x++) {
      const cur = getMaster(x, y);
      if (!isPureSky(cur[0], cur[1], cur[2])) continue;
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
  for (let y = 330; y < 375; y++) {
    for (let x = 1309; x <= 1379; x++) {
      const left = getP(b1, x - 35, y);
      const right = getP(b2, Math.max(0, x - HI_PANEL_W + 35), y);
      setMaster(x, y, mixRgb(left, right, cosBlend((x - 1309) / 70)));
    }
  }
  for (let y = 375; y < HI_PANEL_H; y++) {
    const leftEdge = getP(b1, 1288, y);
    const rightEdge = getP(b2, 56, y);
    for (let x = 1288; x <= 1400; x++) {
      const base = mixRgb(leftEdge, rightEdge, cosBlend((x - 1288) / 112));
      const cur = getMaster(x, y);
      const localWeight = Math.min(1, Math.abs(x - 1344) / 36);
      setMaster(x, y, mixRgb(base, cur, localWeight * 0.45));
    }
  }

  // Downscale unified 4032x504 continuous canvas -> 1152x144
  const { data: scaledData } = await sharp(Buffer.from(master), {
    raw: { width: HI_W, height: HI_PANEL_H, channels: 4 },
  })
    .resize(OUT_W, OUT_H, { kernel: "lanczos3" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const imgBuf = new Uint8ClampedArray(scaledData);

  // Coherent Barrio Roosevelt (Pollos Cyro's) -> Parque Nacional Cahuita coastal bridge
  paintCyrosToCahuitaBridge(imgBuf, isLit);
  // Real Estadio Juan Gobán flat corrugated zinc roof (removing Municipalidad background peaks)
  paintJuanGobanRoof(imgBuf, isLit);

  // Harmonize bottom deep water rows (y = 135..143) gently toward unified Caribbean twilight sea
  for (let y = 135; y < OUT_H; y++) {
    const depthT = (y - 135) / 8;
    const seaTarget = mixRgb(SEA_DEEP, SEA_ABYSS, depthT);
    for (let x = 0; x < OUT_W; x++) {
      const i = (y * OUT_W + x) * 4;
      const mixed = mixRgb([imgBuf[i], imgBuf[i + 1], imgBuf[i + 2]], seaTarget, depthT * 0.36);
      imgBuf[i] = mixed[0];
      imgBuf[i + 1] = mixed[1];
      imgBuf[i + 2] = mixed[2];
    }
  }

  // Smooth organic wave-field ocean feathering on outermost left & right sea margins
  // sharing exact sampleCaribbeanSea(gx, y, side) with runtime buildWideBackdrop for zero ultrawide seams.
  for (let y = 68; y < OUT_H; y++) {
    const target = sampleCaribbeanSea(OUT_W - 1, y, "right");
    const xStart = y < 80 ? 1140 : y < 99 ? 1124 : 1104;
    for (let x = xStart; x < OUT_W; x++) {
      const i = (y * OUT_W + x) * 4;
      const r = imgBuf[i];
      const g = imgBuf[i + 1];
      const b = imgBuf[i + 2];
      if (x < 1142 && y < 100 && (r > 52 || g > 118 || r > b + 6)) continue;
      const sample = sampleCaribbeanSea(x, y, "right");
      const t = cosBlend((x - xStart) / (OUT_W - 1 - xStart));
      const blended = mixRgb([r, g, b], sample || target, t);
      imgBuf[i] = blended[0];
      imgBuf[i + 1] = blended[1];
      imgBuf[i + 2] = blended[2];
    }
  }

  for (let y = 96; y < OUT_H; y++) {
    const xEnd = y < 103 ? 10 : 34;
    for (let x = 0; x <= xEnd; x++) {
      const i = (y * OUT_W + x) * 4;
      const r = imgBuf[i];
      const g = imgBuf[i + 1];
      const b = imgBuf[i + 2];
      if (x >= 5 && y < 103 && (r > 50 || g > 114 || g > b + 12)) continue;
      if (y >= 103 && (r > 64 || g > 130)) continue;
      const sample = sampleCaribbeanSea(x, y, "left");
      const t = cosBlend(1 - x / xEnd);
      const blended = mixRgb([r, g, b], sample, t);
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
      for (const [dx, dy, col] of [
        [0, 0, c.lampGlow],
        [-1, 0, c.lampWarm],
        [1, 0, c.lampWarm],
        [0, 1, c.lampAmber],
      ]) {
        const i = ((84 + dy) * OUT_W + (gx + dx)) * 4;
        const blended = mixRgb([imgBuf[i], imgBuf[i + 1], imgBuf[i + 2]], col, 0.75);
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

      const isOuterSea =
        ((x <= 3 && y >= 96) || (x >= OUT_W - 4 && y >= 68)) &&
        !isPureSky(rgb[0], rgb[1], rgb[2]);

      let pr;
      let pg;
      let pb;
      if (isOuterSea) {
        [pr, pg, pb] = sampleCaribbeanSea(x, y, x <= 3 ? "left" : "right");
      } else {
        const b = (BAYER4[y & 3][x & 3] / 16 - 0.5) * 4;
        [pr, pg, pb] = nearestPalette(
          clampByte(rgb[0] + b),
          clampByte(rgb[1] + b),
          clampByte(rgb[2] + b)
        );
      }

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

  console.log(`Wrote coherent seamless ${OUT_W}x${OUT_H} sprite -> ${outPath}`);
}

await buildPanorama("public/assets/art/jetty.png", false);
await buildPanorama("public/assets/art/jetty-lit.png", true);
