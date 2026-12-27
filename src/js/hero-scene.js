// Original real-time animated pixel-art Caribbean hero scene for Casa Limón.
// Adapts automatically to Costa Rica local time (day / sunset / night) with
// vivid Caribbean blue skies and turquoise ocean water, plus full offscreen
// static backdrop caching for rock-solid 60 fps and minimal CPU usage.
import { $, reducedMotion } from "./helpers.js";
import { t } from "./i18n.js";

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

const PALETTES = {
  day: {
    topBg: "#0F5E8E",
    sky: ["#0F5E8E", "#1570A3", "#1F86BC", "#329FD1", "#4FB9E0", "#76D1EC", "#A8E6F4", "#D8F5FA"],
    sunCore: "#FFFFFF",
    sunRim: "#FFF3B0",
    sunGlow: "#FFD264",
    cloudLit: "#FFFFFF",
    cloudMid: "#DCEFF7",
    cloudShd: "#9BC7DE",
    mtnFar: "#1A6B84",
    mtnMid: "#13636D",
    mtnNear: "#0E5245",
    seaDeep: "#07536A",
    sea0: "#0A6B82",
    sea1: "#0F889B",
    sea2: "#1BAAB2",
    sea3: "#35C9C8",
    seaGlint: "#A2F4EC",
    foam: "#E7FBF9",
    foamW: "#FFFFFF",
    stars: false,
    moon: false,
    lightsDefault: false,
    fireflies: false,
    reflectCore: "#FFFFFF",
    reflectMid: "#FFF4BE",
    reflectLow: "#9BF2EC",
    bird: "#0C394E",
  },
  sunset: {
    topBg: "#1B3F6B",
    sky: ["#1B3F6B", "#264B7B", "#3B5B8D", "#6E5A88", "#AD6376", "#DC7C5E", "#F4A45B", "#FFE09A"],
    sunCore: "#FFFBE0",
    sunRim: "#FFDF80",
    sunGlow: "#F59C4B",
    cloudLit: "#FFE8BA",
    cloudMid: "#E6A58A",
    cloudShd: "#6A5A80",
    mtnFar: "#274366",
    mtnMid: "#1E3A54",
    mtnNear: "#102E38",
    seaDeep: "#07263D",
    sea0: "#0B3A54",
    sea1: "#11536F",
    sea2: "#1C748C",
    sea3: "#2E9BA6",
    seaGlint: "#7CE0D8",
    foam: "#E5F7F5",
    foamW: "#FFFFFF",
    stars: true,
    moon: false,
    lightsDefault: true,
    fireflies: true,
    reflectCore: "#FFFBE0",
    reflectMid: "#FFD278",
    reflectLow: "#F39A58",
    bird: "#13293E",
  },
  night: {
    topBg: "#061326",
    sky: ["#061326", "#081931", "#0B2242", "#0F2D54", "#153966", "#1D4675", "#275482", "#34648F"],
    sunCore: "#FFFFFF",
    sunRim: "#E3EEFF",
    sunGlow: "#99BCE8",
    cloudLit: "#7EA1CC",
    cloudMid: "#3E628E",
    cloudShd: "#183254",
    mtnFar: "#0B223C",
    mtnMid: "#081B31",
    mtnNear: "#061524",
    seaDeep: "#041224",
    sea0: "#07203A",
    sea1: "#0B3152",
    sea2: "#104569",
    sea3: "#185E80",
    seaGlint: "#4DB3C9",
    foam: "#A4DCEF",
    foamW: "#E8F7FF",
    stars: true,
    moon: true,
    lightsDefault: true,
    fireflies: true,
    reflectCore: "#FFFFFF",
    reflectMid: "#CFE4FF",
    reflectLow: "#6CB2DE",
    bird: "#1B3B5E",
  },
};

const SHARED = {
  coral: "#E86B49",
  coralDk: "#B8472C",
  sandDk: "#8F6F49",
  sandMid: "#C69F6E",
  sandLit: "#EAD0A2",
  palmDk: "#0A2418",
  palmMid: "#14422B",
  palmLit: "#2C7046",
  trunkDk: "#3E2C22",
  trunkLit: "#6E4E38",
  woodDk: "#2B1E18",
  woodMid: "#523A2E",
  woodLit: "#7D5B45",
  houseWall: "#E4D1AB",
  houseShade: "#A48D69",
  winGlow: "#FFE699",
  winWarm: "#F3AE4B",
  lantern: "#FFF4C2",
  hullWhite: "#F4F8FA",
  hullBlue: "#1E88C7",
  hullRed: "#E05A3F",
  sailLit: "#FFFFFF",
  sailShd: "#C4E2EE",
};

function dither(x, y, a, b, frac) {
  const th = (BAYER[y & 3][x & 3] + 0.5) / 16;
  return frac > th ? b : a;
}

function getCostaRicaHour() {
  try {
    const h = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Costa_Rica",
      hour: "numeric",
      hour12: false,
    }).format(new Date());
    const num = parseInt(h, 10);
    if (!Number.isNaN(num)) return num % 24;
  } catch {
    /* fall back to device clock */
  }
  return new Date().getHours();
}

function modeForHour(hour) {
  if (hour >= 6 && hour < 17) return "day";
  if (hour >= 17 && hour < 19) return "sunset";
  return "night";
}

function readRequestedMode() {
  try {
    const param = new URLSearchParams(window.location.search).get("sky");
    if (param === "day" || param === "sunset" || param === "night") return param;
  } catch {
    /* ignore */
  }
  try {
    const saved = localStorage.getItem("casa-limon-sky");
    if (saved === "day" || saved === "sunset" || saved === "night") return saved;
  } catch {
    /* ignore */
  }
  return document.documentElement.dataset.theme === "dark" ? "night" : "day";
}

export function initHeroScene() {
  const host = $(".a-lake");
  const hero = $(".hero");
  if (!host || !hero) return;

  const canvas = $(".hero-canvas", host) || document.createElement("canvas");
  if (!canvas.parentElement) {
    canvas.className = "hero-canvas";
    canvas.setAttribute("aria-hidden", "true");
    host.prepend(canvas);
  }
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return;

  const live = $("[data-lake-live]", host);
  const hint = $("[data-lake-hint]", host);
  const announce = (msg) => {
    if (live) live.textContent = msg;
  };

  let mode = readRequestedMode();
  let C = PALETTES[mode];
  let lightsOn = C.lightsDefault;

  const syncTopChrome = (hex) => {
    hero.style.setProperty("--hero-bg", hex);
    document.documentElement.style.setProperty("--hero-bg", hex);
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
      m.setAttribute("content", hex);
    });
  };

  const backdropCache = new Map();
  const clearBackdropCache = () => backdropCache.clear();

  const applyMode = (nextMode, syncLights = true) => {
    if (!PALETTES[nextMode]) return;
    if (nextMode !== mode && !reducedMotion() && W > 0 && H > 0) {
      prevBgRef = getModeBackdrop(mode);
      nextBgRef = getModeBackdrop(nextMode);
      prevMode = mode;
      // Set transStart = 0 so the next rAF frame captures the exact start timestamp
      // with zero synchronous paint stall or skipped first frame.
      transStart = 0;
    } else {
      prevMode = null;
      prevBgRef = null;
      nextBgRef = getModeBackdrop(nextMode);
    }
    mode = nextMode;
    C = PALETTES[mode];
    if (syncLights) lightsOn = C.lightsDefault;
    syncTopChrome(C.topBg);
    host.dataset.sky = mode;
    host.dataset.lit = String(lightsOn);
    bgDirty = false;
    startLoop();
  };

  let W = 320;
  let H = 100;
  let pxScale = 3;
  let inView = true;
  let rafId = 0;
  let bgDirty = true;
  let prevMode = null;
  let prevBgRef = null;
  let nextBgRef = null;
  let transStart = 0;
  const TRANS_MS = 520;
  let layout = { horizonY: 46, sunX: 170, sunY: 45, sunR: 12 };
  const ripples = [];
  const boats = [];

  const bgCanvas = document.createElement("canvas");
  const bgCtx = bgCanvas.getContext("2d", { alpha: true });

  const bp = (x, y, col, w = 1, h = 1) => {
    bgCtx.fillStyle = col;
    bgCtx.fillRect(x | 0, y | 0, w | 0, h | 0);
  };

  const STARS = [
    [0.08, 0.14], [0.19, 0.22], [0.31, 0.12], [0.47, 0.18],
    [0.64, 0.11], [0.78, 0.20], [0.91, 0.14], [0.55, 0.27],
    [0.14, 0.34], [0.41, 0.29], [0.72, 0.33], [0.85, 0.29],
  ];
  const CLOUDS = [
    { base: 0.16, y: 0.44, w: 24, h: 5, spd: 1.1 },
    { base: 0.56, y: 0.34, w: 30, h: 5, spd: 0.75 },
    { base: 0.84, y: 0.52, w: 20, h: 4, spd: 1.35 },
  ];
  const FLIES = [
    [0.14, 0.25], [0.22, 0.34], [0.82, 0.28], [0.91, 0.38], [0.09, 0.40],
  ];
  const FLOCK_OFFSETS = [[0, 0], [-6, -3], [-11, 2], [-16, -4]];

  const renderBackdropTo = (targetCanvas, targetCtx, targetMode) => {
    const pal = PALETTES[targetMode];
    targetCanvas.width = W;
    targetCanvas.height = H;
    targetCtx.imageSmoothingEnabled = false;
    targetCtx.clearRect(0, 0, W, H);
    const { horizonY, sunX, sunR } = layout;

    const rbp = (x, y, col, w = 1, h = 1) => {
      targetCtx.fillStyle = col;
      targetCtx.fillRect(x | 0, y | 0, w | 0, h | 0);
    };

    // 1. Dithered Caribbean sky gradient: longer transparent top lead + soft
    //    ease-in feather so .hero::before melts seamlessly with zero seam.
    const skyStops = pal.sky;
    const lead = 6;
    const featherRows = 18;
    for (let y = 0; y < horizonY; y++) {
      if (y < lead) continue;
      const lin = Math.min(1, (y - lead) / featherRows);
      const feather = Math.pow(lin, 1.5);
      const u = Math.pow(y / Math.max(1, horizonY - 1), 1.35) * feather;
      const scaled = u * (skyStops.length - 1);
      const i = Math.min(skyStops.length - 2, Math.floor(scaled));
      const frac = scaled - i;
      const colA = skyStops[i];
      const colB = skyStops[i + 1];
      for (let x = 0; x < W; x++) {
        const dist = Math.abs(x - sunX) / (W * 0.45);
        const boost = pal.moon ? 0 : Math.max(0, 1 - dist) * u * 0.36;
        const picked = dither(x, y, colA, colB, Math.min(1, frac + boost));
        if (i === 0 && picked === colA) continue;
        rbp(x, y, picked);
      }
    }

    // 3. Talamanca ridges, Isla Uvita & headland
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const farH =
        Math.max(0, Math.sin(u * Math.PI * 2.1 - 0.5) * 8) +
        Math.max(0, Math.sin(u * Math.PI * 5.2 + 0.8) * 3.5);
      if (u < 0.62) {
        const h = Math.round(farH * (1 - u / 0.62));
        if (h > 0) rbp(x, horizonY - h, pal.mtnFar, 1, h);
      }
      const uv = (u - 0.34) / 0.085;
      if (Math.abs(uv) < 1) {
        const ih = Math.round(Math.pow(1 - uv * uv, 0.75) * 5.5 + (Math.sin(x * 0.7) > 0.3 ? 1 : 0));
        if (ih > 0) rbp(x, horizonY - ih, pal.mtnMid, 1, ih);
      }
      const hd = (u - 0.88) / 0.22;
      if (hd > -1) {
        const k = Math.min(1, (hd + 1) * 0.65);
        const hh = Math.round(k * 9 + Math.sin(x * 0.28) * 1.6 + Math.cos(x * 0.65) * 0.8);
        if (hh > 0) rbp(x, horizonY - hh, pal.mtnNear, 1, hh);
      }
    }

    // 3b. APM Terminals Moín crane & cargo ship
    if (W >= 180) {
      const gx = Math.round(W * 0.14);
      const gy = horizonY;
      rbp(gx, gy - 13, "#2E8BC0", 1, 13);
      rbp(gx + 4, gy - 13, "#2E8BC0", 1, 13);
      rbp(gx + 1, gy - 8, "#E9F5EE", 3, 1);
      rbp(gx - 3, gy - 12, "#F4F8FA", 13, 1);
      rbp(gx - 3, gy - 11, "#2E8BC0", 13, 1);
      rbp(gx + 1, gy - 16, "#6BC4F0", 2, 4);
      rbp(gx - 4, gy - 2, "#1A5276", 16, 2);
      rbp(gx - 3, gy - 4, SHARED.coral, 3, 2);
      rbp(gx + 1, gy - 4, "#F3AE4B", 3, 2);
      rbp(gx + 7, gy - 5, "#F4F8FA", 3, 3);
    }

    // 3c. Black Star Line building
    const bsX = Math.round(W * 0.77);
    const bsY = horizonY - 13;
    for (const sx of [0, 6, 12, 18, 24]) rbp(bsX + sx, bsY + 11, SHARED.woodDk, 1, 3);
    rbp(bsX - 1, bsY, "#2E8B57", 27, 11);
    rbp(bsX + 20, bsY, "#1F633D", 6, 11);
    rbp(bsX - 2, bsY + 5, "#E9F5EE", 29, 1);
    rbp(bsX - 2, bsY + 10, "#164A2B", 29, 1);
    for (const px of [0, 8, 16, 24]) rbp(bsX + px, bsY, "#D5E8DC", 1, 10);
    for (let st = 0; st < 6; st++) {
      rbp(bsX + 26 + st, bsY + 5 + st, "#7D5B45", 2, 1);
      rbp(bsX + 26 + st, bsY + 6 + st, SHARED.woodDk, 1, 1);
    }
    rbp(bsX - 3, bsY - 1, "#7F938D", 31, 1);
    rbp(bsX - 2, bsY - 2, "#A8BBB5", 29, 1);
    rbp(bsX, bsY - 3, "#6D827B", 25, 1);
    rbp(bsX + 8, bsY - 4, "#2E8B57", 9, 1);
    rbp(bsX + 10, bsY - 5, "#A8BBB5", 5, 1);
    rbp(bsX + 12, bsY - 6, "#E9F5EE", 1, 1);

    // 4. Vivid turquoise Caribbean Sea base & horizon highlight
    const seaH = Math.max(1, H - horizonY);
    for (let y = horizonY; y < H; y++) {
      const d = (y - horizonY) / seaH;
      const base = d < 0.14 ? pal.sea3 : d < 0.4 ? pal.sea2 : d < 0.72 ? pal.sea1 : pal.sea0;
      const next = d < 0.14 ? pal.sea2 : d < 0.4 ? pal.sea1 : d < 0.72 ? pal.sea0 : pal.seaDeep;
      const localFrac = (d * 3.1) % 1;
      for (let x = 0; x < W; x++) {
        rbp(x, y, dither(x, y, base, next, localFrac * 0.65));
      }
    }
    rbp(0, horizonY, pal.seaGlint, W, 1);
    const hlW = Math.round(sunR * 2.8);
    rbp(Math.round(sunX - hlW / 2), horizonY, pal.reflectCore, hlW, 1);

    // 5. Sandy beach peninsula on left
    const waterLine = horizonY + Math.round((H - horizonY) * 0.36);
    const beachEnd = Math.min(W * 0.34, 92);
    for (let x = 0; x < beachEnd; x++) {
      const u = x / beachEnd;
      const topY = waterLine - Math.round(Math.pow(1 - u, 0.85) * 6);
      const botY = waterLine + Math.round(Math.pow(1 - u, 1.3) * 5) + 1;
      for (let y = topY; y < botY; y++) {
        rbp(x, y, y <= topY + 1 ? SHARED.sandLit : y >= botY - 2 ? SHARED.sandDk : SHARED.sandMid);
      }
    }
  };

  const getModeBackdrop = (targetMode) => {
    const key = `${targetMode}:${W}x${H}`;
    let cached = backdropCache.get(key);
    if (!cached) {
      const off = document.createElement("canvas");
      const octx = off.getContext("2d", { alpha: true });
      renderBackdropTo(off, octx, targetMode);
      cached = off;
      backdropCache.set(key, cached);
    }
    return cached;
  };

  const bakeBackdrop = () => {
    nextBgRef = getModeBackdrop(mode);
    bgDirty = false;
  };

  let lastMobileW = 0;
  const lockMobileHeroHeight = () => {
    const w = window.innerWidth;
    if (w <= 767) {
      // Only lock once per width/orientation change so mobile toolbar collapse never jumps.
      // window.screen.height guarantees the hero covers the entire physical iOS Safari screen
      // including behind Liquid Glass floating bars, with zero #features peeking on entry.
      if (w !== lastMobileW) {
        lastMobileW = w;
        const fullH = Math.max(window.innerHeight, window.screen?.height || 0);
        hero.style.height = `${fullH}px`;
        hero.style.minHeight = `${fullH}px`;
      }
    } else if (lastMobileW !== 0) {
      lastMobileW = 0;
      hero.style.height = "";
      hero.style.minHeight = "";
    }
  };

  const resize = () => {
    lockMobileHeroHeight();
    const rect = host.getBoundingClientRect();
    const cssW = Math.max(240, Math.round(rect.width));
    const cssH = Math.max(140, Math.round(rect.height));
    pxScale = cssW < 520 ? 3 : cssW < 1100 ? 3 : 4;
    const nextW = Math.max(100, Math.ceil(cssW / pxScale));
    const nextH = Math.max(64, Math.ceil(cssH / pxScale));
    if (nextW !== W || nextH !== H || canvas.width !== nextW || canvas.height !== nextH) {
      W = nextW;
      H = nextH;
      canvas.width = W;
      canvas.height = H;
      ctx.imageSmoothingEnabled = false;
      clearBackdropCache();
      const horizonY = Math.round(H * (W < 180 ? 0.50 : 0.46));
      layout = {
        horizonY,
        sunX: Math.round(W * (W < 180 ? 0.58 : 0.54)),
        sunY: horizonY - 1,
        sunR: W < 180 ? 11 : 12,
      };
      bgDirty = true;
    }
  };

  let lastFill = "";
  const p = (x, y, col, w = 1, h = 1) => {
    if (col !== lastFill) {
      ctx.fillStyle = col;
      lastFill = col;
    }
    ctx.fillRect(x | 0, y | 0, w | 0, h | 0);
  };

  const drawSkyDynamic = (sec, horizonY) => {
    if (C.stars) {
      for (let idx = 0; idx < STARS.length; idx++) {
        const twinkle = Math.sin(sec * 1.4 + idx * 1.9);
        if (twinkle < -0.35) continue;
        p(Math.round(STARS[idx][0] * W), Math.round(STARS[idx][1] * horizonY), twinkle > 0.45 ? C.sunCore : C.cloudLit);
      }
    }
    for (const cl of CLOUDS) {
      const cx = Math.round(((cl.base * W + sec * cl.spd) % (W + cl.w * 2)) - cl.w);
      const cy = Math.round(cl.y * horizonY);
      p(cx + 2, cy, C.cloudShd, cl.w - 4, cl.h);
      p(cx, cy + 1, C.cloudShd, cl.w, cl.h - 1);
      p(cx + 2, cy + 1, C.cloudLit, Math.max(4, cl.w - 6), 1);
      p(cx + 1, cy + cl.h - 1, C.cloudMid, cl.w - 2, 1);
    }
  };

  const drawOceanDynamic = (sec, horizonY, sunX, sunR) => {
    const seaH = Math.max(1, H - horizonY);
    for (let y = horizonY; y < H; y++) {
      const d = (y - horizonY) / seaH;
      const spread = sunR * 1.2 + d * sunR * 3.2;
      const waveShift = Math.sin(sec * 2.2 + y * 0.75) * (1.2 + d * 2.6);
      const segW = Math.max(2, Math.round(spread * (0.45 + 0.35 * Math.sin(sec * 1.7 + y * 1.3))));
      if ((y + Math.floor(sec * 1.5)) % 2 === 0 || d < 0.28) {
        const rx = Math.round(sunX - segW / 2 + waveShift);
        p(rx, y, d < 0.24 ? C.reflectCore : d < 0.58 ? C.reflectMid : C.reflectLow, segW, 1);
      }
      if (y > horizonY + 2 && (y % 4 === 0)) {
        const sx = Math.round((y * 37 + sec * (5 + (y % 3) * 3)) % (W + 12)) - 6;
        p(sx, y, C.seaGlint, 5 + (y % 4), 1);
      }
    }
  };

  const drawPalm = (bx, by, h, lean, sec, phase) => {
    const sway = Math.sin(sec * 1.15 + phase) * 1.4;
    let tx = bx;
    let ty = by;
    for (let i = 0; i <= h; i++) {
      const u = i / h;
      tx = bx + lean * u * u + sway * u * u;
      ty = by - i;
      p(tx, ty, i % 3 === 0 ? SHARED.trunkLit : SHARED.trunkDk, i < h * 0.3 ? 2 : 1, 1);
    }
    const fronds = [
      [-1, -0.45, 9], [1, -0.45, 9],
      [-1, -0.05, 11], [1, -0.05, 11],
      [-0.75, 0.35, 8], [0.75, 0.35, 8],
    ];
    for (const [dx, dy, len] of fronds) {
      const fSway = Math.sin(sec * 1.8 + phase + dx) * 0.14;
      for (let s = 1; s <= len; s++) {
        const u = s / len;
        const fx = tx + dx * len * u;
        const fy = ty + (dy + fSway) * len * u + u * u * 4.2;
        p(fx, fy, s > len * 0.65 ? SHARED.palmMid : SHARED.palmDk);
        if (s > 2 && s < len - 1) p(fx, fy + 1, s % 2 === 0 ? SHARED.palmLit : SHARED.palmDk);
      }
    }
    p(tx - 1, ty + 1, SHARED.trunkDk);
    p(tx + 1, ty + 1, SHARED.trunkLit);
  };

  const drawShoreHouseAndPier = (sec, horizonY) => {
    const waterLine = horizonY + Math.round((H - horizonY) * 0.36);
    const beachEnd = Math.min(W * 0.34, 92);
    for (let x = 0; x < beachEnd; x++) {
      const u = x / beachEnd;
      const botY = waterLine + Math.round(Math.pow(1 - u, 1.3) * 5) + 1;
      const foamOffset = Math.round(Math.sin(sec * 2.1 + x * 0.22) * 0.7);
      p(x, botY + foamOffset, foamOffset > 0 ? C.foamW : C.foam);
    }

    // Unified-grid pixel-art YELLOW octagonal Quiosco del Parque Vargas (~25% bigger + steps & bench!)
    const kx = Math.max(10, Math.round(beachEnd * 0.25));
    const ky = waterLine - 18;
    // Stepped white concrete octagonal platform + front stairs
    p(kx - 2, ky + 12, "#E5E7E3", 24, 2);
    p(kx - 1, ky + 11, "#C6CBC4", 22, 1);
    p(kx + 7, ky + 13, "#FFFFFF", 6, 1);
    // Open neoclassical arched interior + warm glow at night
    p(kx + 1, ky + 4, lightsOn ? SHARED.winWarm : "#2F584A", 18, 6);
    if (lightsOn) p(kx + 6, ky + 5, SHARED.winGlow, 8, 4);
    // Iconic tropical yellow corner columns & white balustrade
    for (const cx of [kx, kx + 6, kx + 12, kx + 18]) p(cx, ky + 3, "#F4C542", 1, 7);
    p(kx - 1, ky + 9, "#F4F8FA", 22, 2);
    p(kx + 7, ky + 9, "#2F584A", 6, 2);
    // Neoclassical yellow entablature frieze & stepped dome roof
    p(kx - 3, ky + 2, "#F4C542", 26, 2);
    p(kx - 2, ky + 2, "#FFE48A", 24, 1);
    p(kx - 1, ky + 1, "#D9A426", 22, 1);
    p(kx + 1, ky, "#F4C542", 18, 1);
    p(kx + 3, ky - 1, "#FFE48A", 14, 1);
    p(kx + 6, ky - 2, "#F4C542", 8, 1);
    p(kx + 9, ky - 3, "#FFE48A", 2, 2);
    // Little wooden park bench beside the kiosk
    p(kx + 24, waterLine - 5, SHARED.woodMid, 6, 1);
    p(kx + 24, waterLine - 6, SHARED.woodLit, 6, 1);
    p(kx + 24, waterLine - 4, SHARED.woodDk, 1, 2);
    p(kx + 29, waterLine - 4, SHARED.woodDk, 1, 2);
    if (lightsOn) {
      const rx = kx + 6 + Math.round(Math.sin(sec * 2.4) * 1);
      p(rx, waterLine + 5, SHARED.winWarm, 6, 1);
      p(rx + 2, waterLine + 7, SHARED.winGlow, 3, 1);
    }

    drawPalm(kx - 6, waterLine - 4, 22, -4, sec, 0.2);
    drawPalm(kx + 27, waterLine - 3, 19, 5, sec, 1.8);

    const pierStart = Math.round(W * 0.72);
    const pierY = waterLine + 4;
    for (let px = pierStart; px < W; px += 9) {
      p(px, pierY + 2, SHARED.woodDk, 2, 9);
      p(px - 1, pierY + 10 + (Math.floor(sec * 2 + px) % 2), C.foam, 4, 1);
    }
    p(pierStart - 2, pierY, SHARED.woodMid, W - pierStart + 2, 2);
    p(pierStart - 2, pierY, SHARED.woodLit, W - pierStart + 2, 1);
    const lx = pierStart;
    p(lx, pierY - 9, SHARED.woodDk, 1, 9);
    p(lx - 2, pierY - 9, SHARED.woodDk, 3, 1);
    p(lx - 2, pierY - 8, lightsOn ? SHARED.lantern : SHARED.woodLit, 2, 2);
    if (lightsOn) {
      p(lx - 3, pierY - 8, SHARED.winWarm);
      p(lx, pierY - 8, SHARED.winWarm);
      const glowW = 3 + (Math.sin(sec * 3.1) > 0.2 ? 1 : 0);
      p(lx - 2 + Math.round(Math.sin(sec * 2.2) * 0.8), pierY + 12, SHARED.winGlow, glowW, 1);
      p(lx - 1 + Math.round(Math.cos(sec * 2.0) * 1.1), pierY + 15, SHARED.winWarm, 2, 1);
    }

    // Warm glowing windows on the enlarged GREEN Black Star Line building
    const bsX = Math.round(W * 0.77);
    const bsY = horizonY - 13;
    const bsWin = lightsOn ? SHARED.winGlow : "#0D2F1D";
    for (const wx of [3, 11, 19]) {
      p(bsX + wx, bsY + 1, bsWin, 2, 3);
      p(bsX + wx, bsY + 6, bsWin, 2, 3);
    }
    // Animated hoisting coral shipping container on APM Terminals Moín crane!
    if (W >= 180) {
      const gx = Math.round(W * 0.14);
      const lift = Math.round((Math.sin(sec * 1.1) * 0.5 + 0.5) * 4);
      p(gx + 7, horizonY - 11, "#E5E7E3", 1, 2 + lift);
      p(gx + 6, horizonY - 9 + lift, SHARED.coral, 3, 2);
      p(gx + 6, horizonY - 9 + lift, "#FF9D7D", 3, 1);
      if (Math.sin(sec * 3.0) > 0) p(gx + 1, horizonY - 17, SHARED.coral);
    }

    drawPalm(W - 8, waterLine + 1, 22, -6, sec, 3.1);
  };

  const drawBoatsAndBirds = (sec, horizonY) => {
    const seaH = H - horizonY;

    const sailX = Math.round(((sec * 3.2) % (W + 30)) - 15);
    const sailY = horizonY + Math.round(seaH * 0.14);
    p(sailX, sailY + 3, SHARED.woodDk, 7, 1);
    p(sailX + 3, sailY - 3, SHARED.sailLit, 1, 6);
    p(sailX + 4, sailY - 2, SHARED.sailLit, 1, 4);
    p(sailX + 5, sailY, SHARED.sailShd, 1, 2);
    p(sailX + 2, sailY - 1, SHARED.sailLit, 1, 3);
    p(sailX + 3, sailY - 4, SHARED.hullRed);

    const pangaX = Math.round(W * 0.64);
    const pangaBob = Math.round(Math.sin(sec * 1.9) * 0.9);
    const pangaY = horizonY + Math.round(seaH * 0.56) + pangaBob;
    p(pangaX - 2, pangaY + 4, C.foam, 17, 1);
    p(pangaX + 1, pangaY + 3, SHARED.hullBlue, 11, 1);
    p(pangaX, pangaY + 2, SHARED.hullWhite, 13, 1);
    p(pangaX - 1, pangaY + 1, SHARED.hullRed, 2, 1);
    p(pangaX + 4, pangaY - 1, SHARED.woodDk, 1, 3);
    p(pangaX + 8, pangaY - 1, SHARED.woodDk, 1, 3);
    p(pangaX + 3, pangaY - 2, SHARED.sailLit, 7, 1);
    if (lightsOn) p(pangaX + 1, pangaY, SHARED.lantern);

    for (const b of boats) {
      const bx = Math.round(b.x * W);
      const bob = Math.round(Math.sin(sec * 2.2 + b.phase) * 0.8);
      const by = Math.round(b.y * H) + bob;
      p(bx - 3, by + 2, SHARED.hullBlue, 8, 1);
      p(bx - 4, by + 1, SHARED.hullWhite, 10, 1);
      p(bx + 1, by - 4, SHARED.sailLit, 1, 5);
      p(bx + 2, by - 3, SHARED.sailLit, 2, 3);
      p(bx + 1, by - 5, SHARED.hullRed);
      p(bx - 2, by + 3, C.foam, 6, 1);
    }

    const flockBaseX = ((sec * 6.5) % (W + 40)) - 20;
    const flockY = Math.round(horizonY * 0.42);
    FLOCK_OFFSETS.forEach(([ox, oy], idx) => {
      const bx = Math.round(flockBaseX + ox);
      const by = flockY + oy + Math.round(Math.sin(sec * 2.4 + idx) * 0.8);
      const wingUp = Math.sin(sec * 5.2 + idx * 0.9) > 0;
      p(bx, by, C.bird);
      p(bx - 1, by + (wingUp ? -1 : 1), C.bird);
      p(bx + 1, by + (wingUp ? -1 : 1), C.bird);
    });
  };

  const drawFirefliesAndRipples = (sec, horizonY) => {
    if (C.fireflies) {
      FLIES.forEach(([fx, fy], idx) => {
        const pulse = Math.sin(sec * 2.2 + idx * 2.1);
        if (pulse < 0.05) return;
        const x = Math.round(fx * W + Math.sin(sec * 0.9 + idx) * 3);
        const y = Math.round((horizonY - 12) + fy * 20 + Math.cos(sec * 1.1 + idx) * 2);
        p(x, y, pulse > 0.65 ? SHARED.lantern : SHARED.winWarm);
      });
    }

    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      const age = sec - r.t0;
      if (age > 1.6) {
        ripples.splice(i, 1);
        continue;
      }
      const rx = Math.round(r.x * W);
      const ry = Math.round(r.y * H);
      const rad = Math.round(2 + age * 11);
      const col = age < 0.7 ? C.foamW : C.seaGlint;
      p(rx - rad, ry, col, 2, 1);
      p(rx + rad - 1, ry, col, 2, 1);
      if (rad > 4) {
        p(rx - Math.round(rad * 0.6), ry - 1, col, Math.max(2, Math.round(rad * 1.2)), 1);
        p(rx - Math.round(rad * 0.6), ry + 1, col, Math.max(2, Math.round(rad * 1.2)), 1);
      }
    }
  };

  // Cache sun/sunset/moon sprites on tiny offscreen canvases so each frame
  // draws the celestial body with a single drawImage() instead of hundreds of Math.hypot/fillRect calls.
  const celestialCache = new Map();
  const getCelestialSprite = (targetMode) => {
    const pal = PALETTES[targetMode];
    if (!pal) return null;
    const { sunR } = layout;
    const bodyR = targetMode === "day" ? Math.max(7, sunR - 3) : targetMode === "night" ? Math.max(7, sunR - 4) : sunR;
    const key = `${targetMode}:${bodyR}`;
    const cached = celestialCache.get(key);
    if (cached) return cached;
    const pad = Math.ceil(bodyR * 1.45) + 2;
    const size = pad * 2 + 1;
    const off = document.createElement("canvas");
    off.width = size;
    off.height = size;
    const octx = off.getContext("2d");
    const cx = pad;
    const cy = pad;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const d = Math.hypot((x - cx) * 0.94, y - cy);
        if (pal.moon) {
          const cutout = Math.hypot(x - (cx + bodyR * 0.42), y - (cy - bodyR * 0.25));
          if (d <= bodyR && cutout >= bodyR * 0.8) {
            octx.fillStyle = d <= bodyR * 0.72 ? pal.sunCore : pal.sunRim;
            octx.fillRect(x, y, 1, 1);
          } else if (d <= bodyR * 1.35 && cutout >= bodyR * 0.8) {
            if (dither(x, y, 0, 1, 0.25 * (1 - (d - bodyR) / (bodyR * 0.35)))) {
              octx.fillStyle = pal.sunGlow;
              octx.fillRect(x, y, 1, 1);
            }
          }
        } else {
          if (d <= bodyR * 0.62) {
            octx.fillStyle = pal.sunCore;
            octx.fillRect(x, y, 1, 1);
          } else if (d <= bodyR * 0.92) {
            octx.fillStyle = pal.sunRim;
            octx.fillRect(x, y, 1, 1);
          } else if (d <= bodyR * 1.22) {
            if (dither(x, y, 0, 1, 1 - (d - bodyR * 0.92) / (bodyR * 0.3))) {
              octx.fillStyle = pal.sunGlow;
              octx.fillRect(x, y, 1, 1);
            }
          }
        }
      }
    }
    const entry = { canvas: off, pad, bodyR };
    celestialCache.set(key, entry);
    return entry;
  };

  const drawCelestialForMode = (targetMode, yOffset = 0, alpha = 1) => {
    if (alpha <= 0.01) return;
    const sprite = getCelestialSprite(targetMode);
    if (!sprite) return;
    const { horizonY, sunX, sunY } = layout;
    const { bodyR, pad } = sprite;
    // Keep the full crescent moon & daytime sun completely above the horizon
    // (never sunk/clipped); only the sunset sun rests on the horizon line.
    const baseBodyY =
      targetMode === "sunset"
        ? sunY
        : Math.max(bodyR + 3, Math.min(horizonY - bodyR - 4, Math.round(horizonY * 0.38)));
    const bodyY = Math.round(baseBodyY + yOffset);
    const maxDrawY = targetMode === "sunset" ? horizonY : horizonY - 3;
    const dx = Math.round(sunX - pad);
    const dy = Math.round(bodyY - pad);
    const clipH = Math.min(sprite.canvas.height, maxDrawY - dy + 1);
    if (clipH <= 0) return;
    const prevAlpha = ctx.globalAlpha;
    ctx.globalAlpha = prevAlpha * alpha;
    ctx.drawImage(sprite.canvas, 0, 0, sprite.canvas.width, clipH, dx, dy, sprite.canvas.width, clipH);
    ctx.globalAlpha = prevAlpha;
  };

  // Cubic ease-out matching CSS cubic-bezier(0.22, 1, 0.36, 1) so the hero
  // canvas crossfade stays locked frame-for-frame with .hero::before.
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOutSine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;

  const render = (nowMs) => {
    if (bgDirty || !nextBgRef) bakeBackdrop();
    const sec = nowMs / 1000;
    const { horizonY, sunX, sunR } = layout;
    lastFill = "";

    ctx.clearRect(0, 0, W, H);
    let rawMix = 1;
    if (prevMode && prevBgRef && !reducedMotion()) {
      if (transStart === 0) transStart = nowMs;
      rawMix = Math.min(1, Math.max(0, (nowMs - transStart) / TRANS_MS));
      if (rawMix >= 1) {
        prevMode = null;
        prevBgRef = null;
      }
    } else if (prevMode) {
      prevMode = null;
      prevBgRef = null;
    }

    if (prevMode && prevBgRef) {
      const easedMix = easeOutCubic(rawMix);
      ctx.drawImage(prevBgRef, 0, 0);
      ctx.globalAlpha = easedMix;
      ctx.drawImage(nextBgRef, 0, 0);
      ctx.globalAlpha = 1;
      // Fluid sequential set/rise handoff with zero overlap
      if (rawMix < 0.48) {
        const e = easeInOutSine(rawMix / 0.48);
        drawCelestialForMode(prevMode, e * 12, 1 - e);
      } else if (rawMix > 0.52) {
        const e = easeInOutSine((1 - rawMix) / 0.48);
        drawCelestialForMode(mode, e * 12, 1 - e);
      }
    } else {
      ctx.drawImage(nextBgRef, 0, 0);
      drawCelestialForMode(mode, 0, 1);
    }

    drawSkyDynamic(sec, horizonY);
    drawOceanDynamic(sec, horizonY, sunX, sunR);
    drawShoreHouseAndPier(sec, horizonY);
    drawBoatsAndBirds(sec, horizonY);
    drawFirefliesAndRipples(sec, horizonY);
  };

  const tick = (now) => {
    if (!inView || document.hidden || reducedMotion()) {
      rafId = 0;
      return;
    }
    render(now);
    rafId = requestAnimationFrame(tick);
  };

  const startLoop = () => {
    if (reducedMotion() || rafId || !inView) return;
    rafId = requestAnimationFrame(tick);
  };

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && inView) startLoop();
  });

  // Sync smoothly across all 3 modes (day / sunset / night) via custom theme event
  window.addEventListener("casa-limon:theme", (event) => {
    const explicitSky = event.detail?.sky;
    const isDark = Boolean(event.detail?.dark);
    const targetMode =
      explicitSky === "day" || explicitSky === "sunset" || explicitSky === "night"
        ? explicitSky
        : isDark
          ? "night"
          : modeForHour(getCostaRicaHour()) === "sunset"
            ? "sunset"
            : "day";
    if (mode !== targetMode) applyMode(targetMode);
  });

  resize();
  syncTopChrome(C.topBg);
  host.dataset.sky = mode;
  host.dataset.lit = String(lightsOn);
  render(performance.now());
  startLoop();

  // Pre-warm the other two sky backdrops & celestial sprites during idle time
  // so every day / sunset / night switch runs with 0 ms bake lag.
  const prewarm = () => {
    for (const m of ["day", "sunset", "night"]) {
      getModeBackdrop(m);
      getCelestialSprite(m);
    }
  };
  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(prewarm, { timeout: 1500 });
  } else {
    window.setTimeout(prewarm, 400);
  }

  if (typeof ResizeObserver === "function") {
    const ro = new ResizeObserver(() => {
      resize();
      render(performance.now());
    });
    ro.observe(host);
  } else {
    window.addEventListener("resize", () => {
      resize();
      render(performance.now());
    });
  }

  if (typeof IntersectionObserver === "function") {
    const io = new IntersectionObserver(
      (entries) => {
        inView = entries.some((e) => e.isIntersecting);
        if (inView) startLoop();
      },
      { threshold: 0.01 }
    );
    io.observe(hero);
  }

  host.addEventListener("click", (event) => {
    const rect = host.getBoundingClientRect();
    const x = (event.clientX - rect.left) / Math.max(1, rect.width);
    const y = Math.max(0.54, Math.min(0.92, (event.clientY - rect.top) / Math.max(1, rect.height)));
    const sec = performance.now() / 1000;
    ripples.push({ x, y, t0: sec });
    if (boats.length < 6) {
      boats.push({ x, y, phase: Math.random() * 6.28 });
      if (hint) hint.textContent = t("F: luces", "F: lights");
      announce(t(`Lancha añadida. ${boats.length} en el agua.`, `Boat added. ${boats.length} on the water.`));
    }
    if (reducedMotion()) render(performance.now());
  });

  host.addEventListener("keydown", (event) => {
    if (event.key === "f" || event.key === "F") {
      event.preventDefault();
      lightsOn = !lightsOn;
      host.dataset.lit = String(lightsOn);
      if (hint) hint.textContent = lightsOn ? t("F: apagar", "F: off") : t("F: luces", "F: lights");
      announce(
        lightsOn
          ? t("Luces del muelle encendidas.", "Pier lights switched on.")
          : t("Luces del muelle apagadas.", "Pier lights switched off.")
      );
      if (reducedMotion()) render(performance.now());
    } else if (event.key === "t" || event.key === "T") {
      event.preventDefault();
      const order = ["day", "sunset", "night"];
      applyMode(order[(order.indexOf(mode) + 1) % order.length]);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const x = 0.25 + ((boats.length * 0.13) % 0.52);
      const y = 0.62 + ((boats.length * 0.07) % 0.24);
      ripples.push({ x, y, t0: performance.now() / 1000 });
      if (boats.length < 6) boats.push({ x, y, phase: Math.random() * 6.28 });
      if (reducedMotion()) render(performance.now());
    }
  });
}
