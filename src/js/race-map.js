import { $ } from "./helpers.js";
import { t } from "./i18n.js";
import {
  STOPS,
  STOP_DIALOGS,
  edgeKey,
  getNodeCoords,
  getPlaceById,
  computeRoutesFromNode,
  formatCompactTime,
} from "./race-routes.js";
import { STOP_GUIDES } from "./stop-guides.js";
import GEO from "../data/limon-geo.json" with { type: "json" };

const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

const BOUNDS_CARIBE = {
  minLat: 9.48,
  maxLat: 10.58,
  minLon: -83.58,
  maxLon: -82.55,
};

const BOUNDS_CORRIDOR = {
  minLat: 9.46,
  maxLat: 10.59,
  minLon: -84.28,
  maxLon: -82.54,
};

const WESTERN_ORIGINS = new Set([
  "san_jose",
  "cartago",
  "turrialba",
  "heredia",
  "alajuela",
  "guapiles",
]);

const LABEL_META = {
  tortuguero: { tier: "anchor", pos: "right" },
  siquirres: { tier: "anchor", pos: "top" },
  limon: { tier: "anchor", pos: "left" },
  isla_uvita: { tier: "detail", pos: "right" },
  cahuita: { tier: "anchor", pos: "right" },
  puerto_vargas: { tier: "detail", pos: "left" },
  puerto_viejo: { tier: "detail", pos: "top" },
  punta_cocles: { tier: "detail", pos: "bottom" },
  bribri: { tier: "detail", pos: "left" },
  manzanillo: { tier: "detail", pos: "top" },
  punta_mona: { tier: "detail", pos: "left" },
  hitoy: { tier: "detail", pos: "left" },
  sixaola: { tier: "anchor", pos: "left" },
};

const STOPS_BY_ID = new Map(STOPS.map((stop) => [stop.id, stop]));
const ANCHOR_IDS = Object.entries(LABEL_META)
  .filter(([, meta]) => meta.tier === "anchor")
  .map(([id]) => id);

const PALETTES = {
  light: {
    sea: "#c6dfee",
    seaShelfA: "#e1f0f7",
    seaShelfB: "#d2e8f2",
    wave: "#8dbcd6",
    outerLand: "#eef2f5",
    outerBorder: "#b3c6d4",
    limonLand: "#fefefe",
    parkA: "#dceaf2",
    parkB: "#9cb6c7",
    coastLine: "#0f5e8e",
    coastShadow: "#638ba6",
    road: "#7c92a2",
    canal: "#1f86bc",
    trail: "#6b8191",
    activeHalo: "#fefefe",
    activeRoad: "#0f5e8e",
    activeWater: "#e8623f",
  },
  dark: {
    sea: "#061326",
    seaShelfA: "#0f3a5c",
    seaShelfB: "#0a243d",
    wave: "#1a4569",
    outerLand: "#0c1724",
    outerBorder: "#21364a",
    limonLand: "#102030",
    parkA: "#162d42",
    parkB: "#21415c",
    coastLine: "#7bb7d9",
    coastShadow: "#1b3d59",
    road: "#3d5c75",
    canal: "#329fd1",
    trail: "#3b556b",
    activeHalo: "#061326",
    activeRoad: "#8fd0f0",
    activeWater: "#f6c453",
  },
};

const rgb = (hex) => {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const COMPILED_PALETTES = {
  light: Object.fromEntries(Object.entries(PALETTES.light).map(([k, v]) => [k, rgb(v)])),
  dark: Object.fromEntries(Object.entries(PALETTES.dark).map(([k, v]) => [k, rgb(v)])),
};

const xNorm = (lon) => (lon + 180) / 360;
const yNorm = (lat) => {
  const s = Math.sin((lat * Math.PI) / 180);
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
};

const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

function bufferSizeForStage(cssWidth, cssHeight) {
  const aspect = cssHeight > 0 ? cssWidth / cssHeight : 1;
  if (aspect >= 1.28) return [280, 210];
  if (aspect >= 1.12) return [240, 192];
  return [240, 240];
}

function boundsForOrigin(origin) {
  if (!origin) return BOUNDS_CARIBE;
  if (WESTERN_ORIGINS.has(origin.id)) return BOUNDS_CORRIDOR;
  if (origin.id === "gps" && origin.coords && origin.coords.lon < -83.58) {
    return BOUNDS_CORRIDOR;
  }
  return BOUNDS_CARIBE;
}

function createProjection(bounds, W, H) {
  const pad = 12;
  const bxMin = xNorm(bounds.minLon);
  const bxMax = xNorm(bounds.maxLon);
  const byMin = yNorm(bounds.maxLat);
  const byMax = yNorm(bounds.minLat);
  const scale = Math.min(
    (W - pad * 2) / (bxMax - bxMin),
    (H - pad * 2) / (byMax - byMin)
  );
  const cx = (bxMin + bxMax) / 2;
  const cy = (byMin + byMax) / 2;
  const ox = W / 2;
  const oy = H / 2;

  return {
    W,
    H,
    project: (lon, lat) => [
      Math.round((xNorm(lon) - cx) * scale + ox),
      Math.round((yNorm(lat) - cy) * scale + oy),
    ],
  };
}

function setPx(data, W, H, x, y, color) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const idx = (y * W + x) * 4;
  data[idx] = color[0];
  data[idx + 1] = color[1];
  data[idx + 2] = color[2];
  data[idx + 3] = 255;
}

function drawBresenham(W, H, x0, y0, x1, y1, plot) {
  let cx = x0 | 0;
  let cy = y0 | 0;
  const tx = x1 | 0;
  const ty = y1 | 0;
  const dx = Math.abs(tx - cx);
  const sx = cx < tx ? 1 : -1;
  const dy = -Math.abs(ty - cy);
  const sy = cy < ty ? 1 : -1;
  let err = dx + dy;
  let step = 0;

  while (true) {
    if (cx >= 0 && cy >= 0 && cx < W && cy < H) {
      plot(cx, cy, step);
    }
    if (cx === tx && cy === ty) break;
    const e2 = err * 2;
    if (e2 >= dy) {
      err += dy;
      cx += sx;
    }
    if (e2 <= dx) {
      err += dx;
      cy += sy;
    }
    step += 1;
  }
}

function drawChainPoints(data, W, H, pts, color, patternFn, thick = false) {
  let totalStep = 0;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    drawBresenham(W, H, x0, y0, x1, y1, (px, py) => {
      if (patternFn(totalStep)) {
        setPx(data, W, H, px, py, color);
        if (thick) {
          setPx(data, W, H, px + 1, py, color);
          setPx(data, W, H, px, py + 1, color);
        }
      }
      totalStep += 1;
    });
  }
}

function scanlineFill(pts, W, H, onPixel) {
  if (pts.length < 3) return;
  let minY = H;
  let maxY = -1;
  for (let i = 0; i < pts.length; i += 1) {
    const py = pts[i][1];
    if (py < minY) minY = py;
    if (py > maxY) maxY = py;
  }
  minY = Math.max(0, minY);
  maxY = Math.min(H - 1, maxY);
  const xs = [];

  for (let y = minY; y <= maxY; y += 1) {
    xs.length = 0;
    const py = y + 0.5;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const x1 = pts[j][0];
      const y1 = pts[j][1];
      const x2 = pts[i][0];
      const y2 = pts[i][1];
      if ((y1 <= py && y2 > py) || (y2 <= py && y1 > py)) {
        xs.push(x1 + ((py - y1) * (x2 - x1)) / (y2 - y1));
      }
    }
    if (xs.length < 2) continue;
    xs.sort((a, b) => a - b);
    for (let k = 0; k < xs.length - 1; k += 2) {
      const start = Math.max(0, Math.ceil(xs[k] - 0.5));
      const end = Math.min(W - 1, Math.floor(xs[k + 1] - 0.5));
      for (let x = start; x <= end; x += 1) {
        onPixel(x, y);
      }
    }
  }
}

export function initRaceMap({ race, raceStart, dialogs, onSyncNotebook } = {}) {
  const root = $("[data-race-map]");
  if (!root || !race) return null;

  const stage = $("[data-map-stage]", root);
  const canvas = $("[data-map-canvas]", root);
  const pinsWrap = $("[data-map-pins]", root);
  const infoEl = $(".map-info", root);
  const originBeacon = $("[data-map-origin-pin]", root);
  const nameEl = $("[data-map-stop-name]", root);
  const timeEl = $("[data-map-time]", root);
  const routeEl = $("[data-map-route]", root);
  const setOriginBtn = $("[data-map-set-origin]", root);
  const openNoteBtn = $("[data-map-open-note]", root);
  const annotateBtn = $("[data-map-annotate]", root);
  const guideEl = $("[data-stop-guide]", root);

  if (!stage || !canvas || !pinsWrap) return null;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const initialRoutes = computeRoutesFromNode("limon");
  const initialOrigin = getPlaceById("limon");

  const state = {
    origin: {
      ...initialOrigin,
      coords: { lat: initialOrigin.lat, lon: initialOrigin.lon },
    },
    times: initialRoutes.times,
    paths: initialRoutes.paths,
    selectedId: "cahuita",
    hoveredId: null,
    bufW: 240,
    bufH: 240,
  };

  let stageWidth = stage.clientWidth || 394;
  let stageHeight = stage.clientHeight || 394;
  let imgData = ctx.createImageData(state.bufW, state.bufH);
  let basePixels = new Uint8ClampedArray(state.bufW * state.bufH * 4);
  let landMask = new Uint8Array(state.bufW * state.bufH);
  let distMap = new Uint8Array(state.bufW * state.bufH);
  let lastSizeBucket = `${state.bufW}x${state.bufH}`;

  let cachedBaseKey = "";
  let cachedProj = null;
  let cachedRoutes = new Map();
  const baseCache = new Map();
  let lastDrawnRouteKey = "";
  let prevHoveredId = null;
  let prevSelectedId = state.selectedId;
  let prevOriginId = state.origin.id;
  let prevInfoKey = "";
  let overlayRaf = 0;

  const pinButtons = new Map();
  STOPS.forEach((stop) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "map-pin";
    btn.dataset.mapStop = stop.id;
    const meta = LABEL_META[stop.id] || { pos: "right", tier: "detail" };
    btn.dataset.labelPos = meta.pos;

    const dot = document.createElement("span");
    dot.className = "map-pin-dot";
    dot.setAttribute("aria-hidden", "true");

    const label = document.createElement("span");
    label.className = "map-pin-label";
    label.textContent = stop.name.replace(" centro", "");

    btn.append(dot, label);
    pinsWrap.appendChild(btn);
    pinButtons.set(stop.id, btn);
  });

  const activeTheme = () =>
    document.documentElement.dataset.theme === "dark" ? "dark" : "light";

  const ensureBufferSize = () => {
    const [w, h] = bufferSizeForStage(
      stageWidth || stage.clientWidth || 394,
      stageHeight || stage.clientHeight || 394
    );
    const key = `${w}x${h}`;
    if (key !== lastSizeBucket) {
      lastSizeBucket = key;
      state.bufW = w;
      state.bufH = h;
      canvas.width = w;
      canvas.height = h;
      imgData = ctx.createImageData(w, h);
      basePixels = new Uint8ClampedArray(w * h * 4);
      landMask = new Uint8Array(w * h);
      distMap = new Uint8Array(w * h);
    }
  };

  const rebuildBase = (bounds) => {
    const W = state.bufW;
    const H = state.bufH;
    const total = W * H;
    const palette = COMPILED_PALETTES[activeTheme()];
    const proj = createProjection(bounds, W, H);
    const data = imgData.data;

    landMask.fill(0);

    // 1. Caribbean sea + deterministic wave ticks
    for (let y = 0; y < H; y += 1) {
      for (let x = 0; x < W; x += 1) {
        const idx = (y * W + x) * 4;
        const waveTick = y % 9 === 3 && ((x * 37 + y * 17) & 63) <= 1;
        const col = waveTick ? palette.wave : palette.sea;
        data[idx] = col[0];
        data[idx + 1] = col[1];
        data[idx + 2] = col[2];
        data[idx + 3] = 255;
      }
    }

    // 2. Land mask from Natural Earth 10m + Isla Uvita
    for (const ring of GEO.land) {
      const pts = ring.map(([lon, lat]) => proj.project(lon, lat));
      scanlineFill(pts, W, H, (x, y) => {
        landMask[y * W + x] = 1;
      });
    }
    for (const ring of GEO.islaUvita) {
      const pts = ring.map(([lon, lat]) => proj.project(lon, lat));
      scanlineFill(pts, W, H, (x, y) => {
        landMask[y * W + x] = 1;
      });
    }

    // 3. O(W*H) 2-pass Manhattan distance transform for shallow coastal shelf
    for (let i = 0; i < total; i += 1) {
      distMap[i] = landMask[i] ? 0 : 255;
    }
    for (let y = 0; y < H; y += 1) {
      const row = y * W;
      for (let x = 0; x < W; x += 1) {
        const i = row + x;
        if (distMap[i] === 0) continue;
        let d = distMap[i];
        if (y > 0 && distMap[i - W] + 1 < d) d = distMap[i - W] + 1;
        if (x > 0 && distMap[i - 1] + 1 < d) d = distMap[i - 1] + 1;
        distMap[i] = d;
      }
    }
    for (let y = H - 1; y >= 0; y -= 1) {
      const row = y * W;
      for (let x = W - 1; x >= 0; x -= 1) {
        const i = row + x;
        if (distMap[i] === 0) continue;
        let d = distMap[i];
        if (y < H - 1 && distMap[i + W] + 1 < d) d = distMap[i + W] + 1;
        if (x < W - 1 && distMap[i + 1] + 1 < d) d = distMap[i + 1] + 1;
        distMap[i] = d;
      }
    }

    for (let y = 0; y < H; y += 1) {
      const row = y * W;
      const bayerRow = BAYER4[y & 3];
      for (let x = 0; x < W; x += 1) {
        const i = row + x;
        if (landMask[i] === 1) {
          setPx(data, W, H, x, y, palette.outerLand);
          continue;
        }
        const d = distMap[i];
        if (d <= 2) {
          setPx(data, W, H, x, y, bayerRow[x & 3] < 10 ? palette.seaShelfA : palette.sea);
        } else if (d <= 5) {
          setPx(data, W, H, x, y, bayerRow[x & 3] < 5 ? palette.seaShelfB : palette.sea);
        }
      }
    }

    // 4. Terrestrial border inland only
    for (const ring of GEO.costaRica) {
      const pts = ring.map(([lon, lat]) => proj.project(lon, lat));
      for (let i = 0; i < pts.length; i += 1) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        drawBresenham(W, H, a[0], a[1], b[0], b[1], (px, py) => {
          if (px <= 0 || py <= 0 || px >= W - 1 || py >= H - 1) return;
          const idx = py * W + px;
          if (
            landMask[idx] === 1 &&
            landMask[idx - 1] === 1 &&
            landMask[idx + 1] === 1 &&
            landMask[idx - W] === 1 &&
            landMask[idx + W] === 1
          ) {
            setPx(data, W, H, px, py, palette.outerBorder);
          }
        });
      }
    }

    // 5. Provincia de Limón highlight fill + 5 protected parks + Isla Uvita
    for (const ring of GEO.limon) {
      const pts = ring.map(([lon, lat]) => proj.project(lon, lat));
      scanlineFill(pts, W, H, (x, y) => {
        if (landMask[y * W + x] === 1) {
          setPx(data, W, H, x, y, palette.limonLand);
        }
      });
    }

    for (const park of GEO.parks) {
      for (const ring of park.rings) {
        const pts = ring.map(([lon, lat]) => proj.project(lon, lat));
        scanlineFill(pts, W, H, (x, y) => {
          if (landMask[y * W + x] !== 1) return;
          setPx(
            data,
            W,
            H,
            x,
            y,
            BAYER4[y & 3][x & 3] < 6 ? palette.parkB : palette.parkA
          );
        });
      }
    }

    for (const ring of GEO.islaUvita) {
      const pts = ring.map(([lon, lat]) => proj.project(lon, lat));
      scanlineFill(pts, W, H, (x, y) => setPx(data, W, H, x, y, palette.limonLand));
    }

    // 6. Crisp coastal shoreline
    for (let y = 1; y < H - 1; y += 1) {
      const row = y * W;
      for (let x = 1; x < W - 1; x += 1) {
        const idx = row + x;
        if (landMask[idx] !== 1) continue;
        if (
          landMask[idx - 1] === 0 ||
          landMask[idx + 1] === 0 ||
          landMask[idx - W] === 0 ||
          landMask[idx + W] === 0
        ) {
          setPx(data, W, H, x, y, palette.coastLine);
          if (landMask[idx + W] === 0) {
            setPx(data, W, H, x, y + 1, palette.coastShadow);
          }
        }
      }
    }

    // 7. Pre-project and cache all base routes onto the static pixel buffer
    cachedRoutes = new Map();
    for (const [key, route] of Object.entries(GEO.routes)) {
      if (!route?.coords?.length) continue;
      const pts = route.coords.map(([lon, lat]) => proj.project(lon, lat));
      const color =
        route.mode === "road"
          ? palette.road
          : route.mode === "trail"
            ? palette.trail
            : palette.canal;
      const fn =
        route.mode === "road"
          ? () => true
          : route.mode === "trail"
            ? (s) => s % 4 < 2
            : (s) => s % 7 < 4;
      drawChainPoints(data, W, H, pts, color, fn, false);
      cachedRoutes.set(key, {
        mode: route.mode,
        pts,
        first: route.coords[0],
        last: route.coords[route.coords.length - 1],
      });
    }

    basePixels.set(data);
    cachedProj = proj;
  };

  const renderOverlay = () => {
    const W = state.bufW;
    const H = state.bufH;
    const focusStopId = state.hoveredId || state.selectedId;
    const activePath = focusStopId ? state.paths?.[focusStopId] : null;
    const routeKey = focusStopId
      ? `${cachedBaseKey}|${state.origin.id}|${focusStopId}|${(activePath || []).join(",")}`
      : `${cachedBaseKey}|none`;
    if (routeKey === lastDrawnRouteKey) return;
    lastDrawnRouteKey = routeKey;

    const palette = COMPILED_PALETTES[activeTheme()];
    const data = imgData.data;
    data.set(basePixels);

    if (Array.isArray(activePath) && activePath.length >= 2 && cachedProj) {
      const segments = [];
      for (let i = 0; i < activePath.length - 1; i += 1) {
        const u = activePath[i];
        const v = activePath[i + 1];
        if (u === "__gps__" && state.origin.coords) {
          const vCoords = getNodeCoords(v);
          if (vCoords) {
            segments.push({
              mode: "road",
              pts: [
                cachedProj.project(state.origin.coords.lon, state.origin.coords.lat),
                cachedProj.project(vCoords.lon, vCoords.lat),
              ],
            });
          }
          continue;
        }
        const cached = cachedRoutes.get(edgeKey(u, v));
        if (!cached) continue;
        const startCoord = getNodeCoords(u);
        let pts = cached.pts;
        if (startCoord) {
          const dFirst =
            (cached.first[0] - startCoord.lon) ** 2 + (cached.first[1] - startCoord.lat) ** 2;
          const dLast =
            (cached.last[0] - startCoord.lon) ** 2 + (cached.last[1] - startCoord.lat) ** 2;
          if (dLast < dFirst) pts = [...cached.pts].reverse();
        }
        segments.push({ mode: cached.mode, pts });
      }

      for (const seg of segments) {
        const fn =
          seg.mode === "road"
            ? () => true
            : seg.mode === "trail"
              ? (s) => s % 4 < 2
              : (s) => s % 6 < 4;
        drawChainPoints(data, W, H, seg.pts, palette.activeHalo, fn, true);
      }
      for (const seg of segments) {
        const isWater = seg.mode === "canal" || seg.mode === "boat";
        const color = isWater ? palette.activeWater : palette.activeRoad;
        const fn =
          seg.mode === "road"
            ? () => true
            : seg.mode === "trail"
              ? (s) => s % 4 < 2
              : (s) => s % 6 < 4;
        drawChainPoints(data, W, H, seg.pts, color, fn, false);
      }
    }

    ctx.putImageData(imgData, 0, 0);
  };

  const layoutOriginBeacon = (proj) => {
    if (!originBeacon || !proj) return;
    const isOriginStop = STOPS.some((s) => s.id === state.origin.id);
    if (isOriginStop) {
      originBeacon.hidden = true;
      return;
    }
    const originCoords = state.origin.coords || getNodeCoords(state.origin.id);
    if (!originCoords) {
      originBeacon.hidden = true;
      return;
    }
    const W = proj.W;
    const H = proj.H;
    const [ox, oy] = proj.project(originCoords.lon, originCoords.lat);
    const inside = ox >= 4 && ox <= W - 4 && oy >= 4 && oy <= H - 4;
    originBeacon.hidden = false;
    originBeacon.classList.toggle("is-offscreen-west", !inside && ox < 4);
    const cx = inside ? ox : clamp(ox, 8, W - 8);
    const cy = clamp(oy, 10, H - 10);
    originBeacon.style.left = `${((cx + 0.5) / W) * 100}%`;
    originBeacon.style.top = `${((cy + 0.5) / H) * 100}%`;
    const label = originBeacon.querySelector("[data-map-origin-label]");
    if (label) label.textContent = state.origin.name;
  };

  const layoutPins = (proj, updateLabels = true) => {
    if (!proj) return;
    const W = proj.W;
    const H = proj.H;
    const limonPx = proj.project(-83.035, 9.991);
    const uvitaPx = proj.project(-83.012, 9.993);
    const needUvitaNudge =
      Math.hypot(uvitaPx[0] - limonPx[0], uvitaPx[1] - limonPx[1]) < 6;

    STOPS.forEach((stop) => {
      const btn = pinButtons.get(stop.id);
      if (!btn) return;
      let [px, py] = proj.project(stop.lon, stop.lat);
      if (stop.id === "isla_uvita" && needUvitaNudge) {
        px = limonPx[0] + 7;
      }

      const visible = px >= -4 && px <= W + 4 && py >= -4 && py <= H + 4;
      btn.hidden = !visible;
      if (!visible) return;

      btn.style.left = `${((px + 0.5) / W) * 100}%`;
      btn.style.top = `${((py + 0.5) / H) * 100}%`;

      const meta = LABEL_META[stop.id] || { tier: "detail", pos: "right" };
      const labelText = stop.name.replace(/\s+(?:centro|town)$/, "");
      const cssW = stageWidth || stage.clientWidth || 328;
      const cssH = stageHeight || (cssW * H) / W;
      const cssX = ((px + 0.5) / W) * cssW;
      const cssY = ((py + 0.5) / H) * cssH;
      const approxW = labelText.length * 7.8 + 14;
      let effectivePos = meta.pos;

      if (effectivePos === "right" && cssX + 10 + approxW > cssW - 4) {
        effectivePos = "left";
      } else if (effectivePos === "left" && cssX - 10 - approxW < 4) {
        effectivePos = "right";
      } else if (effectivePos === "top" || effectivePos === "bottom") {
        if (cssX + approxW / 2 > cssW - 4) effectivePos = "left";
        else if (cssX - approxW / 2 < 4) effectivePos = "right";
      }
      if (effectivePos === "top" && cssY < 26) effectivePos = "bottom";
      else if (effectivePos === "bottom" && cssY > cssH - 26) effectivePos = "top";
      btn.dataset.labelPos = effectivePos;

      if (updateLabels) {
        const isOrigin = stop.id === state.origin.id;
        const minutes = state.times[stop.id] ?? 0;
        const timeStr = isOrigin
          ? t("salida actual", "current origin")
          : t(`${formatCompactTime(minutes)} desde ${state.origin.name}`, `${formatCompactTime(minutes)} from ${state.origin.name}`);
        btn.setAttribute("aria-label", `${stop.name}, ${timeStr}`);
      }
    });

    layoutOriginBeacon(proj);
  };

  const applyPinState = (stopId) => {
    const btn = pinButtons.get(stopId);
    if (!btn) return;
    const isOrigin = stopId === state.origin.id;
    const isSelected = stopId === state.selectedId;
    const isHovered = stopId === state.hoveredId;
    const meta = LABEL_META[stopId] || { tier: "detail" };

    let crowdedAnchor = false;
    if (!isOrigin && !isSelected && !isHovered && meta.tier === "anchor") {
      const focusStop = STOPS_BY_ID.get(state.hoveredId || state.selectedId);
      const stop = STOPS_BY_ID.get(stopId);
      if (focusStop && stop) {
        crowdedAnchor =
          Math.abs(stop.lat - focusStop.lat) < 0.18 &&
          Math.abs(stop.lon - focusStop.lon) < 0.28;
      }
    }

    btn.classList.toggle("is-origin", isOrigin);
    btn.classList.toggle("is-selected", isSelected);
    btn.classList.toggle("is-hovered", isHovered);
    btn.classList.toggle(
      "show-label",
      isOrigin || isSelected || isHovered || (meta.tier === "anchor" && !crowdedAnchor)
    );
    btn.setAttribute("aria-pressed", String(isSelected));
    btn.tabIndex = isSelected ? 0 : -1;
  };

  const syncPinStates = (forceAll = false) => {
    if (forceAll) {
      STOPS.forEach((s) => applyPinState(s.id));
    } else {
      const dirty = new Set([
        prevHoveredId,
        state.hoveredId,
        prevSelectedId,
        state.selectedId,
        prevOriginId,
        state.origin.id,
        ...ANCHOR_IDS,
      ]);
      dirty.forEach((id) => {
        if (id) applyPinState(id);
      });
    }
    prevHoveredId = state.hoveredId;
    prevSelectedId = state.selectedId;
    prevOriginId = state.origin.id;
  };

  let prevGuideId = "";
  let measuredGuideWidth = 0;

  const paintGuide = (stopId) => {
    if (!guideEl) return;
    const stop = STOPS_BY_ID.get(stopId);
    const guide = STOP_GUIDES[stopId];
    if (!stop || !guide) {
      guideEl.hidden = true;
      guideEl.replaceChildren();
      return;
    }
    const rows = [
      [t("Qué hacer", "What to do"), guide.do],
      [t("Cuándo ir", "When to go"), guide.when],
      [t("Ojo", "Watch out"), guide.watch],
    ];
    const head = document.createElement("p");
    head.className = "stop-guide-head";
    head.textContent = t(`Ficha de ${stop.name}`, `${stop.name} field card`);
    const list = document.createElement("dl");
    list.className = "stop-guide-list";
    rows.forEach(([label, text]) => {
      const row = document.createElement("div");
      row.className = "stop-guide-row";
      const dt = document.createElement("dt");
      dt.textContent = label;
      const dd = document.createElement("dd");
      dd.textContent = text;
      row.append(dt, dd);
      list.append(row);
    });
    guideEl.hidden = false;
    guideEl.replaceChildren(head, list);
  };

  const renderGuide = (stop) => {
    if (!guideEl || stop.id === prevGuideId) return;
    prevGuideId = stop.id;
    paintGuide(stop.id);
  };

  // Reserve the tallest field card at the current width so switching stops never shifts the page.
  const measureGuides = () => {
    if (!guideEl || guideEl.hidden) return;
    const width = guideEl.clientWidth;
    if (!width || Math.abs(width - measuredGuideWidth) < 2) return;
    measuredGuideWidth = width;
    const current = prevGuideId;
    guideEl.style.visibility = "hidden";
    guideEl.style.minHeight = "0";
    let tallest = 0;
    Object.keys(STOP_GUIDES).forEach((id) => {
      paintGuide(id);
      tallest = Math.max(tallest, guideEl.offsetHeight);
    });
    guideEl.style.visibility = "";
    guideEl.style.minHeight = `${tallest}px`;
    paintGuide(current);
  };

  const updateInfo = (stopId) => {
    const stop = STOPS.find((s) => s.id === stopId) || STOPS[0];
    if (!stop) return;
    renderGuide(stop);
    const minutes = state.times[stop.id] ?? 0;
    const infoKey = `${stop.id}|${state.origin.id}|${minutes}`;
    if (infoKey === prevInfoKey) return;
    prevInfoKey = infoKey;

    const isOrigin = stop.id === state.origin.id;
    const placeMeta = getPlaceById(stop.id);
    const dialogKey = STOP_DIALOGS[stop.id];

    if (nameEl) nameEl.textContent = stop.name;
    if (timeEl) {
      timeEl.textContent = isOrigin ? t("Salida", "Origin") : formatCompactTime(minutes);
    }
    if (routeEl) {
      routeEl.textContent = isOrigin
        ? state.origin.routeNote
        : placeMeta?.routeNote || t("Corredor del Caribe", "Caribbean corridor");
    }
    if (setOriginBtn) {
      setOriginBtn.hidden = isOrigin || !placeMeta;
      setOriginBtn.dataset.targetStop = stop.id;
    }
    if (openNoteBtn) {
      openNoteBtn.hidden = !dialogKey;
      openNoteBtn.dataset.noteKey = dialogKey || "";
      openNoteBtn.dataset.noteTitle = stop.name;
    }
    if (annotateBtn) {
      annotateBtn.dataset.nbKind = "stops";
      annotateBtn.dataset.nbId = stop.id;
      annotateBtn.dataset.nbLabel = stop.name;
      annotateBtn.dataset.nbDetail = isOrigin
        ? t("salida", "origin")
        : placeMeta?.routeNote || t("Corredor del Caribe", "Caribbean corridor");
      onSyncNotebook?.(annotateBtn.parentElement);
    }
  };

  const flushOverlay = ({ forceAllPins = false } = {}) => {
    renderOverlay();
    syncPinStates(forceAllPins);
    race.selectLane?.(state.selectedId);
    updateInfo(state.hoveredId || state.selectedId);
  };

  const scheduleOverlay = () => {
    if (overlayRaf) return;
    overlayRaf = requestAnimationFrame(() => {
      overlayRaf = 0;
      flushOverlay();
    });
  };

  const renderFull = ({ originChanged = false } = {}) => {
    if (overlayRaf) {
      cancelAnimationFrame(overlayRaf);
      overlayRaf = 0;
    }
    ensureBufferSize();
    const bounds = boundsForOrigin(state.origin);
    const boundsKey = bounds === BOUNDS_CORRIDOR ? "corridor" : "caribe";
    const nextBaseKey = `${activeTheme()}|${boundsKey}|${state.bufW}x${state.bufH}`;
    let baseRebuilt = false;
    if (nextBaseKey !== cachedBaseKey) {
      cachedBaseKey = nextBaseKey;
      const hit = baseCache.get(nextBaseKey);
      if (hit) {
        basePixels.set(hit.basePixels);
        cachedProj = hit.proj;
        cachedRoutes = hit.routes;
      } else {
        rebuildBase(bounds);
        baseCache.set(nextBaseKey, {
          basePixels: new Uint8ClampedArray(basePixels),
          proj: cachedProj,
          routes: cachedRoutes,
        });
      }
      layoutPins(cachedProj, true);
      lastDrawnRouteKey = "";
      baseRebuilt = true;
    } else if (originChanged) {
      layoutPins(cachedProj, true);
      lastDrawnRouteKey = "";
    }
    flushOverlay({ forceAllPins: baseRebuilt || originChanged });
  };

  const movePinFocus = (currentId, dir) => {
    const current = STOPS.find((s) => s.id === currentId);
    if (!current) return;
    if (dir === "Home" || dir === "End") {
      const sorted = [...STOPS].sort(
        (a, b) => (state.times[a.id] ?? 0) - (state.times[b.id] ?? 0)
      );
      const target = dir === "Home" ? sorted[0] : sorted[sorted.length - 1];
      if (target) {
        state.selectedId = target.id;
        flushOverlay();
        pinButtons.get(target.id)?.focus();
      }
      return;
    }

    const dirs = {
      ArrowRight: [1, 0],
      ArrowLeft: [-1, 0],
      ArrowUp: [0, 1],
      ArrowDown: [0, -1],
    };
    const vec = dirs[dir];
    if (!vec) return;

    let best = null;
    let bestScore = Infinity;
    for (const candidate of STOPS) {
      if (candidate.id === currentId) continue;
      const btn = pinButtons.get(candidate.id);
      if (!btn || btn.hidden) continue;
      const dx = candidate.lon - current.lon;
      const dy = candidate.lat - current.lat;
      const dot = dx * vec[0] + dy * vec[1];
      if (dot <= 0.002) continue;
      const perp = Math.abs(dx * -vec[1] + dy * vec[0]);
      const score = dot + perp * 2.4;
      if (score < bestScore) {
        bestScore = score;
        best = candidate;
      }
    }
    if (best) {
      state.selectedId = best.id;
      flushOverlay();
      pinButtons.get(best.id)?.focus();
    }
  };

  STOPS.forEach((stop) => {
    const btn = pinButtons.get(stop.id);
    if (!btn) return;
    btn.addEventListener("mouseenter", () => {
      state.hoveredId = stop.id;
      race.highlightLane(stop.id);
      scheduleOverlay();
    });
    btn.addEventListener("mouseleave", () => {
      if (state.hoveredId === stop.id) state.hoveredId = null;
      race.highlightLane(null);
      scheduleOverlay();
    });
    btn.addEventListener("focus", () => {
      state.hoveredId = stop.id;
      race.highlightLane(stop.id);
      scheduleOverlay();
    });
    btn.addEventListener("blur", () => {
      if (state.hoveredId === stop.id) state.hoveredId = null;
      race.highlightLane(null);
      scheduleOverlay();
    });
    btn.addEventListener("click", () => {
      state.selectedId = stop.id;
      flushOverlay();
    });
    btn.addEventListener("keydown", (event) => {
      if (
        event.key === "ArrowRight" ||
        event.key === "ArrowLeft" ||
        event.key === "ArrowUp" ||
        event.key === "ArrowDown" ||
        event.key === "Home" ||
        event.key === "End"
      ) {
        event.preventDefault();
        movePinFocus(stop.id, event.key);
      }
    });
  });

  const clearHover = () => {
    if (!state.hoveredId) return;
    state.hoveredId = null;
    race.highlightLane(null);
    flushOverlay();
  };

  infoEl?.addEventListener("pointerenter", clearHover);
  infoEl?.addEventListener("focusin", clearHover);

  setOriginBtn?.addEventListener("click", () => {
    const targetStop = setOriginBtn.dataset.targetStop;
    if (targetStop) raceStart?.selectPlace(targetStop);
  });

  openNoteBtn?.addEventListener("click", () => {
    const key = openNoteBtn.dataset.noteKey;
    if (key) dialogs?.open(key, openNoteBtn);
  });

  race.onOriginChange(({ origin, times, paths, coords }) => {
    state.origin = {
      ...origin,
      coords: coords || origin.coords || getNodeCoords(origin.id),
    };
    state.times = times;
    state.paths = paths || computeRoutesFromNode(origin.id).paths;

    if (state.selectedId === origin.id) {
      const nearest = race.getLanes().find((l) => l.finish > 0);
      if (nearest) state.selectedId = nearest.id;
    }
    renderFull({ originChanged: true });
  });

  race.onLaneHover((stopId) => {
    if (state.hoveredId === stopId) return;
    state.hoveredId = stopId;
    scheduleOverlay();
  });

  race.onLaneSelect((stopId) => {
    if (!stopId) return;
    state.selectedId = stopId;
    flushOverlay();
  });

  const themeObserver = new MutationObserver(() => renderFull());
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });

  if (typeof ResizeObserver === "function") {
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect?.width) return;
      stageWidth = rect.width;
      stageHeight = rect.height;
      const [w, h] = bufferSizeForStage(rect.width, rect.height);
      if (`${w}x${h}` !== lastSizeBucket) renderFull();
      else if (cachedProj) layoutPins(cachedProj, false);
      measureGuides();
    });
    ro.observe(stage);
  }

  renderFull({ originChanged: true });
  measureGuides();
  if (document.fonts?.ready) {
    document.fonts.ready.then(() => {
      measuredGuideWidth = 0;
      measureGuides();
    });
  }
  return {
    render: () => renderFull(),
    selectStop(stopId) {
      if (!STOPS_BY_ID.has(stopId)) return;
      state.selectedId = stopId;
      state.hoveredId = null;
      flushOverlay();
    },
    getOriginState: () => ({ origin: state.origin, times: state.times }),
  };
}
