// Shared 1152x144 Puerto Limón to Manzanillo coastal panorama constants,
// 12-landmark hitboxes, 4 coastal zones, ultrawide wings, and Kontra.js pixel sprites.
import { getBrowserWasmKernels } from "./wasm-kernels.js";

export const JETTY_W = 1152;
export const JETTY_H = 144;
export const SKY_PAD = 48;
export const SCENE_H = JETTY_H + SKY_PAD;
export const HORIZON_Y = 106;

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

const DAY_SKY_STOPS = ["#0c4f78", "#0d5580", "#0e5a87", "#0F5E8E"];
const NIGHT_SKY_STOPS = ["#0b2242", "#0d253e", "#0f2d54", "#153966"];

// Exact hero night sea palette (matches PALETTES.night in hero-scene.js)
const NIGHT_SEA_REMAP = [
  [[53, 201, 200], [24, 94, 128]],   // sea3 #35C9C8 -> #185E80
  [[27, 170, 178], [16, 69, 105]],   // sea2 #1BAAB2 -> #104569
  [[15, 136, 155], [11, 49, 82]],    // sea1 #0F889B -> #0B3152
  [[10, 107, 130], [7, 32, 58]],     // sea0 #0A6B82 -> #07203A
  [[7, 83, 106], [4, 18, 36]],       // seaDeep #07536A -> #041224
  [[6, 56, 78], [4, 18, 36]],        // abyss #06384E -> #041224
  [[15, 104, 128], [7, 32, 58]],     // muted reflect #0F6880 -> #07203A
  [[118, 209, 236], [77, 179, 201]], // bright glint #76D1EC -> #4DB3C9
  [[162, 244, 236], [126, 200, 224]],// surfHi #A2F4EC -> soft moonlit aqua
  [[231, 251, 249], [164, 220, 239]],// foam #E7FBF9 -> #A4DCEF
];

function matchColor(r, g, b, target, tol = 4) {
  return (
    Math.abs(r - target[0]) <= tol &&
    Math.abs(g - target[1]) <= tol &&
    Math.abs(b - target[2]) <= tol
  );
}

function isDaySkyRgb(r, g, b) {
  return Math.abs(r - 15) <= 6 && Math.abs(g - 94) <= 6 && Math.abs(b - 142) <= 6;
}

function remapNightSea(r, g, b) {
  for (let k = 0; k < NIGHT_SEA_REMAP.length; k++) {
    const [src, dst] = NIGHT_SEA_REMAP[k];
    if (matchColor(r, g, b, src, 4)) return dst;
  }
  return null;
}

const hexToRgbTuple = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const DAY_SKY_RGB = DAY_SKY_STOPS.map(hexToRgbTuple);
const NIGHT_SKY_RGB = NIGHT_SKY_STOPS.map(hexToRgbTuple);

function bayerPick(x, y, a, b, frac) {
  const th = (BAYER[y & 3][x & 3] + 0.5) / 16;
  return frac > th ? b : a;
}

function sampleDitherSky(x, y, stopsRgb, totalH) {
  const lead = 6;
  if (y < lead) return [stopsRgb[0][0], stopsRgb[0][1], stopsRgb[0][2], 0];
  const lin = Math.max(0, Math.min(1, (y - lead) / Math.max(1, totalH - lead - 1)));
  // Ease-in curve (like hero-scene.js) with transparent top lead so the
  // section background shows straight through — zero divider line even mid-transition.
  const u = Math.pow(lin, 1.65);
  const scaled = u * (stopsRgb.length - 1);
  const idx = Math.min(stopsRgb.length - 2, Math.floor(scaled));
  const picked = bayerPick(x, y, stopsRgb[idx], stopsRgb[idx + 1], scaled - idx);
  const a = idx === 0 && picked === stopsRgb[0] ? 0 : 255;
  return [picked[0], picked[1], picked[2], a];
}

// Hand-pixelated crisp crescent moon (16x16) and sun (16x16) so silhouettes stay
// sharp and balanced at every zoom without noisy Bayer halo dots.
const MOON_SPRITE = [
  ".....RRRRR......",
  "...RRWWWWWRR....",
  "..RWWWWWRR......",
  ".RWWWWC.........",
  ".RWWWC..........",
  "RWWWWC..........",
  "RWWWWC..........",
  "RWWWWC..........",
  "RWWWWC..........",
  "RWWWWC..........",
  "RWWWWC..........",
  ".RWWWC..........",
  ".RWWWWC.........",
  "..RWWWWWRR...R..",
  "...RRWWWWWRRR...",
  ".....RRRRR......",
];

const SUN_SPRITE = [
  "......RRRR......",
  "....RRWWWWWR....",
  "...RWWWWWWWWR...",
  "..RWWCCCCCCWWR..",
  ".RWWCCCCCCCCWWR.",
  ".RWWCCCCCCCCWWR.",
  "RWWCCCCCCCCCCWWR",
  "RWWCCCCCCCCCCWWR",
  "RWWCCCCCCCCCCWWR",
  "RWWCCCCCCCCCCWWR",
  ".RWWCCCCCCCCWWR.",
  ".RWWCCCCCCCCWWR.",
  "..RWWCCCCCCWWR..",
  "...RWWWWWWWWR...",
  "....RRWWWWWR....",
  "......RRRR......",
];

const celestialBitmapCache = { day: null, night: null };

function getCelestialBitmap(isNight) {
  const key = isNight ? "night" : "day";
  if (celestialBitmapCache[key]) return celestialBitmapCache[key];
  const sprite = isNight ? MOON_SPRITE : SUN_SPRITE;
  const palette = isNight
    ? { C: "#FFFFFF", W: "#EBF2FF", R: "#B9D0F2" }
    : { C: "#FFFFFF", W: "#FFF3B0", R: "#FFD264" };
  const off = document.createElement("canvas");
  off.width = sprite[0].length;
  off.height = sprite.length;
  const octx = off.getContext("2d");
  for (let row = 0; row < sprite.length; row++) {
    const line = sprite[row];
    for (let col = 0; col < line.length; col++) {
      const color = palette[line[col]];
      if (!color) continue;
      octx.fillStyle = color;
      octx.fillRect(col, row, 1, 1);
    }
  }
  celestialBitmapCache[key] = off;
  return off;
}

export function drawCelestialBody(cx, canvasW, isNight, yOffset = 0) {
  const bmp = getCelestialBitmap(isNight);
  const bodyX = Math.round(canvasW * 0.5 + (815 - JETTY_W * 0.5));
  const x0 = bodyX - Math.floor(bmp.width / 2);
  const y0 = Math.round(20 + yOffset);
  cx.drawImage(bmp, x0, y0);
}

export const PAL = {
  ocean: "#0F5E8E",
  tide: "#0A6B82",
  navy: "#07536A",
  ink: "#070E13",
  blue5: "#1570A3",
  blue4: "#329FD1",
  blue3: "#76D1EC",
  blue2: "#D8F5FA",
  paper: "#FEFEFA",
  cream: "#FFF6DE",
  sun: "#FFE6A0",
  mango: "#F3AE4B",
  coral: "#DF753E",
  coralDark: "#B3522D",
  woodLight: "#85532E",
  teal: "#0F889B",
  tealHi: "#35C9C8",
  foam: "#E7FBF9",
  surfHi: "#A2F4EC",
  stoneHi: "#8B998E",
  creamWall: "#D9D2BF",
  rastaGreen: "#3B8354",
  rastaGold: "#F5C438",
  rastaRed: "#C92A2A",
  beaconRed: "#E63935",
  beaconDim: "#8F1D1D",
  darkWood: "#382112",
};

const SEA_CREST_HI = [53, 201, 200];
const SEA_LIGHT = [27, 170, 178];
const SEA_MID = [15, 136, 155];
const SEA_DEEP = [10, 107, 130];
const SEA_ABYSS_HI = [7, 83, 106];
const SEA_ABYSS = [6, 56, 78];

export function sampleCaribbeanSea(gx, y, side) {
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

export const LANDMARKS = [
  {
    id: "isla_uvita",
    x: 6,
    y: 78,
    w: 80,
    h: 32,
    action: "pelicans",
    es: "1/12 Isla Uvita (Quiribrí) - Limón Centro",
    en: "1/12 Isla Uvita (Quiribrí) - Limón Centro",
  },
  {
    id: "playa_bonita",
    x: 92,
    y: 60,
    w: 66,
    h: 48,
    action: "launch",
    es: "2/12 Playa Bonita - Entrada norte",
    en: "2/12 Playa Bonita - North bay",
  },
  {
    id: "muelle_limon",
    x: 160,
    y: 66,
    w: 102,
    h: 42,
    action: "lights",
    es: "3/12 Muelle Alemán - Puerto Limón",
    en: "3/12 Historic Cruise Pier - Puerto Limón",
  },
  {
    id: "parque_vargas",
    x: 266,
    y: 34,
    w: 118,
    h: 74,
    action: "lights",
    es: "4/12 Quiosco del Parque Vargas y Tajamar",
    en: "4/12 Parque Vargas Kiosk & Tajamar",
  },
  {
    id: "edificio_correos",
    x: 388,
    y: 34,
    w: 94,
    h: 72,
    action: "lights",
    es: "5/12 Edificio de Correos de Limón",
    en: "5/12 Limón Historic Post Office",
  },
  {
    id: "black_star_line",
    x: 484,
    y: 36,
    w: 96,
    h: 70,
    action: "lights",
    es: "6/12 Edificio Black Star Line - Limón Centro",
    en: "6/12 Black Star Line Building - Limón Centro",
  },
  {
    id: "estadio_juan_goban",
    x: 582,
    y: 8,
    w: 92,
    h: 98,
    action: "lights",
    es: "7/12 Estadio Juan Gobán Quirós",
    en: "7/12 Estadio Juan Gobán Quirós",
  },
  {
    id: "pollos_cyros_roosevelt",
    x: 676,
    y: 50,
    w: 68,
    h: 56,
    action: "lights",
    es: "8/12 Pollos Cyro's - Barrio Roosevelt",
    en: "8/12 Pollos Cyro's - Barrio Roosevelt",
  },
  {
    id: "parque_nacional_cahuita",
    x: 746,
    y: 28,
    w: 116,
    h: 80,
    action: "launch",
    es: "9/12 Parque Nacional Cahuita",
    en: "9/12 Cahuita National Park",
  },
  {
    id: "rotulo_wolaba",
    x: 864,
    y: 40,
    w: 96,
    h: 66,
    action: "lights",
    es: "10/12 Rótulo Welcome to WOLABA - Puerto Viejo",
    en: "10/12 Welcome to WOLABA Sign - Puerto Viejo",
  },
  {
    id: "puerto_viejo_costa",
    x: 962,
    y: 42,
    w: 96,
    h: 82,
    action: "launch",
    es: "11/12 Costa y barcaza de Puerto Viejo",
    en: "11/12 Puerto Viejo Coast & Sunken Barge",
  },
  {
    id: "punta_uva_y_manzanillo",
    x: 1058,
    y: 34,
    w: 78,
    h: 74,
    action: "pelicans",
    es: "12/12 Punta Uva, Manzanillo y barco Yicel",
    en: "12/12 Punta Uva, Manzanillo & Yicel Wreck",
  },
];

export const COAST_ZONES = [
  {
    id: "norte",
    centerX: 205,
    landmarkId: "parque_vargas",
    es: "Limón Norte - Isla Uvita, Playa Bonita, Muelle y Parque Vargas",
    en: "North Limón - Isla Uvita, Playa Bonita, Pier & Parque Vargas",
  },
  {
    id: "centro",
    centerX: 576,
    landmarkId: "pollos_cyros_roosevelt",
    es: "Limón Centro - Correos, Black Star Line, Juan Gobán y Pollos Cyro's",
    en: "Limón Centro - Post Office, Black Star Line, Stadium & Pollos Cyro's",
  },
  {
    id: "cahuita",
    centerX: 865,
    landmarkId: "rotulo_wolaba",
    es: "Cahuita y Puerto Viejo - Parque Nacional y rótulo WOLABA",
    en: "Cahuita & Puerto Viejo - National Park & WOLABA Sign",
  },
  {
    id: "sur",
    centerX: 1045,
    landmarkId: "punta_uva_y_manzanillo",
    es: "Caribe Sur - Costa de Puerto Viejo, Punta Uva, Manzanillo y Yicel",
    en: "South Caribbean - Puerto Viejo Coast, Punta Uva, Manzanillo & Yicel",
  },
];

export function createCanvasPainter(ctx, minX = 0, maxX = JETTY_W, height = JETTY_H, minY = 0) {
  let lastKey = "";
  const useColor = (key) => {
    const color = PAL[key] || key;
    if (color !== lastKey) {
      ctx.fillStyle = color;
      lastKey = color;
    }
  };
  return {
    set(x, y, key) {
      const ix = Math.round(x);
      const iy = Math.round(y);
      if (ix < minX || iy < minY || ix >= maxX || iy >= height) return;
      useColor(key);
      ctx.fillRect(ix, iy, 1, 1);
    },
    rect(x, y, w, h, key) {
      const ix = Math.round(x);
      const iy = Math.round(y);
      const iw = Math.round(w);
      const ih = Math.round(h);
      if (iw <= 0 || ih <= 0 || ix >= maxX || iy >= height || ix + iw <= minX || iy + ih <= minY) return;
      useColor(key);
      ctx.fillRect(ix, iy, iw, ih);
    },
    hline(x0, x1, y, key) {
      const start = Math.round(Math.min(x0, x1));
      const end = Math.round(Math.max(x0, x1));
      this.rect(start, Math.round(y), end - start + 1, 1, key);
    },
    vline(x, y0, y1, key) {
      const start = Math.round(Math.min(y0, y1));
      const end = Math.round(Math.max(y0, y1));
      this.rect(Math.round(x), start, 1, end - start + 1, key);
    },
  };
}

// Builds a cached canvasW x SCENE_H buffer with Bayer 4x4 ordered-dither sky
// transitioning seamlessly from --ocean (#16354a) into the Caribbean blue day sky
// (or deep night sky when isNight is true), a matching sun or crescent moon above
// the stadium towers, and continuous ultrawide open-sea wings.
export function buildWideBackdrop(canvasW, img, isNight = false) {
  const c = document.createElement("canvas");
  c.width = canvasW;
  c.height = SCENE_H;
  const cx = c.getContext("2d", { willReadFrequently: true });
  if (!cx || !img) return c;
  cx.imageSmoothingEnabled = false;

  const worldX = Math.max(0, Math.floor((canvasW - JETTY_W) / 2));
  const rightX = worldX + JETTY_W;
  const bandH = SKY_PAD + 6;
  const skyAt = (px, py) => sampleDitherSky(px, py, isNight ? NIGHT_SKY_RGB : DAY_SKY_RGB, bandH);

  // Read the raw panorama on an isolated software canvas so GPU readback/color
  // management never alters exact #0F5E8E sky or sea pixels.
  const srcCanvas = document.createElement("canvas");
  srcCanvas.width = JETTY_W;
  srcCanvas.height = JETTY_H;
  const sc = srcCanvas.getContext("2d", { willReadFrequently: true });
  sc.imageSmoothingEnabled = false;
  sc.drawImage(img, 0, 0);
  const srcData = sc.getImageData(0, 0, JETTY_W, JETTY_H).data;

  // Build the entire canvasW x SCENE_H frame in one deterministic ImageData pass.
  // When the Blood WASM module is loaded, the center 1152x144 RGBA recolor runs
  // in linear WASM memory; otherwise the identical JS path executes seamlessly.
  const outImg = cx.createImageData(canvasW, SCENE_H);
  const out = outImg.data;
  const wasm = getBrowserWasmKernels();
  let wasmCenter = null;
  if (wasm) {
    wasmCenter = new Uint8Array(srcData);
    if (!wasm.backdropRecolorRgba(wasmCenter, JETTY_W, JETTY_H, SKY_PAD, worldX, isNight)) {
      wasmCenter = null;
    }
  }
  for (let sy = 0; sy < SCENE_H; sy++) {
    const py = sy - SKY_PAD;
    for (let sx = 0; sx < canvasW; sx++) {
      const oi = (sy * canvasW + sx) * 4;

      // Top headroom (0..SKY_PAD-1)
      if (py < 0) {
        const [r, g, b, sa] = skyAt(sx, sy);
        out[oi] = r;
        out[oi + 1] = g;
        out[oi + 2] = b;
        out[oi + 3] = sa;
        continue;
      }

      // Ultrawide left/right wings
      if (sx < worldX || sx >= rightX) {
        const isLeft = sx < worldX;
        const skyLimit = isLeft ? 96 : 68;
        if (py < skyLimit) {
          const [r, g, b, sa] = skyAt(sx, sy);
          out[oi] = r;
          out[oi + 1] = g;
          out[oi + 2] = b;
          out[oi + 3] = sa;
        } else {
          const gx = isLeft ? sx - worldX : JETTY_W + (sx - rightX);
          const sea = sampleCaribbeanSea(gx, py, isLeft ? "left" : "right");
          const mapped = isNight ? remapNightSea(sea[0], sea[1], sea[2]) || sea : sea;
          out[oi] = mapped[0];
          out[oi + 1] = mapped[1];
          out[oi + 2] = mapped[2];
          out[oi + 3] = 255;
        }
        continue;
      }

      // Center 1152x144 panorama
      const lx = sx - worldX;
      const si = (py * JETTY_W + lx) * 4;
      if (wasmCenter) {
        out[oi] = wasmCenter[si];
        out[oi + 1] = wasmCenter[si + 1];
        out[oi + 2] = wasmCenter[si + 2];
        out[oi + 3] = wasmCenter[si + 3];
        continue;
      }
      let r = srcData[si];
      let g = srcData[si + 1];
      let b = srcData[si + 2];
      const a = srcData[si + 3];

      if (py < 5) {
        const bg = skyAt(sx, sy);
        if (a < 255 || isDaySkyRgb(r, g, b)) {
          r = bg[0];
          g = bg[1];
          b = bg[2];
          out[oi + 3] = bg[3];
        } else {
          out[oi + 3] = 255;
        }
      } else if (isNight) {
        const isKioskArchBlue = lx >= 304 && lx <= 347 && py >= 60 && py <= 92 && matchColor(r, g, b, [21, 112, 163], 6);
        const isStadiumSkyBlue = lx >= 580 && lx <= 676 && py < 36 && (matchColor(r, g, b, [21, 112, 163], 6) || matchColor(r, g, b, [49, 112, 173], 6));
        if (isDaySkyRgb(r, g, b) || isKioskArchBlue) {
          const bg = skyAt(sx, sy);
          r = bg[0];
          g = bg[1];
          b = bg[2];
          out[oi + 3] = bg[3];
        } else if (isStadiumSkyBlue) {
          const bg = skyAt(sx, sy);
          r = Math.min(255, bg[0] + 18);
          g = Math.min(255, bg[1] + 24);
          b = Math.min(255, bg[2] + 36);
          out[oi + 3] = 255;
        } else {
          const seaMapped = py >= 68 ? remapNightSea(r, g, b) : null;
          if (seaMapped) {
            r = seaMapped[0];
            g = seaMapped[1];
            b = seaMapped[2];
          }
          out[oi + 3] = 255;
        }
      } else {
        out[oi + 3] = 255;
      }

      out[oi] = r;
      out[oi + 1] = g;
      out[oi + 2] = b;
    }
  }
  cx.putImageData(outImg, 0, 0);
  return c;
}

export function drawLancha(px, x, waterY, dir = 1, wake = false) {
  const bx = Math.round(x);
  const by = Math.round(waterY);
  px.hline(bx + 1, bx + 15, by, "blue2");
  px.hline(bx, bx + 16, by + 1, "coral");
  px.hline(bx + 1, bx + 15, by + 2, "coralDark");
  px.hline(bx + 2, bx + 14, by + 3, "navy");
  if (dir >= 0) px.vline(bx + 16, by - 1, by + 1, "paper");
  else px.vline(bx, by - 1, by + 1, "paper");
  px.vline(bx + 5, by - 5, by - 1, "woodLight");
  px.vline(bx + 11, by - 5, by - 1, "woodLight");
  px.rect(bx + 4, by - 6, 9, 2, "cream");
  px.hline(bx + 4, bx + 12, by - 5, "blue3");
  px.set(dir >= 0 ? bx + 12 : bx + 4, by - 6, "mango");
  if (wake) {
    const tail = dir >= 0 ? bx - 2 : bx + 18;
    const step = dir >= 0 ? -1 : 1;
    px.hline(tail, tail + step * 4, by + 1, "cream");
    px.hline(tail + step * 5, tail + step * 10, by + 2, "tealHi");
  }
  px.hline(bx + 3, bx + 13, by + 4, "tide");
}

export function drawPelican(px, x, y, frame = 0) {
  const bx = Math.round(x);
  const by = Math.round(y);
  if (frame % 2 === 0) {
    px.set(bx - 3, by - 1, "blue2");
    px.set(bx - 2, by - 1, "paper");
    px.hline(bx - 1, bx + 1, by, "cream");
    px.set(bx + 2, by - 1, "paper");
    px.set(bx + 3, by - 1, "blue2");
  } else {
    px.set(bx - 3, by + 1, "blue3");
    px.set(bx - 2, by, "paper");
    px.set(bx, by - 1, "cream");
    px.set(bx + 2, by, "paper");
    px.set(bx + 3, by + 1, "blue3");
  }
}

export function drawHoverBrackets(px, box) {
  const { x, y, w, h } = box;
  const x1 = x + w - 1;
  const y1 = y + h - 1;
  const arm = 5;
  px.hline(x, x + arm, y, "sun");
  px.vline(x, y, y + arm, "sun");
  px.hline(x1 - arm, x1, y, "sun");
  px.vline(x1, y, y + arm, "sun");
  px.hline(x, x + arm, y1, "sun");
  px.vline(x, y1 - arm, y1, "sun");
  px.hline(x1 - arm, x1, y1, "sun");
  px.vline(x1, y1 - arm, y1, "sun");
}
