import { $, formatColones, formatDuration } from "./helpers.js";
import { isEn, t } from "./i18n.js";
import { DEFAULT_STATION, FARES, LINES, SEGMENTS, STATIONS, TERMINALS } from "./bus-data.js";
import GEO from "../data/limon-geo.json" with { type: "json" };

const SVG_NS = "http://www.w3.org/2000/svg";
const VIEW_W = 960;
const VIEW_H = 450;
const PIX_W = 320;
const PIX_H = 150;

const BOUNDS = {
  minLat: 9.42,
  maxLat: 10.48,
  minLon: -84.22,
  maxLon: -82.52,
};

const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

const GEO_PALETTES = {
  light: {
    sea: [198, 223, 238],
    seaShelfA: [225, 240, 247],
    seaShelfB: [210, 232, 242],
    wave: [141, 188, 214],
    outerLand: [238, 242, 245],
    outerBorder: [179, 198, 212],
    limonLand: [254, 254, 254],
    parkA: [220, 234, 242],
    parkB: [156, 182, 199],
    coastLine: [15, 94, 142],
    coastShadow: [99, 139, 166],
  },
  dark: {
    sea: [6, 19, 38],
    seaShelfA: [15, 58, 92],
    seaShelfB: [10, 36, 61],
    wave: [26, 69, 105],
    outerLand: [12, 23, 36],
    outerBorder: [33, 54, 74],
    limonLand: [16, 32, 48],
    parkA: [22, 45, 66],
    parkB: [33, 65, 92],
    coastLine: [123, 183, 217],
    coastShadow: [27, 61, 89],
  },
};

const xNorm = (lon) => (lon + 180) / 360;
const yNorm = (lat) => {
  const s = Math.sin((lat * Math.PI) / 180);
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
};

function createProjection(W, H) {
  const padX = Math.round(W * 0.045);
  const padY = Math.round(H * 0.08);
  const bxMin = xNorm(BOUNDS.minLon);
  const bxMax = xNorm(BOUNDS.maxLon);
  const byMin = yNorm(BOUNDS.maxLat);
  const byMax = yNorm(BOUNDS.minLat);
  const scale = Math.min(
    (W - padX * 2) / (bxMax - bxMin),
    (H - padY * 2) / (byMax - byMin)
  );
  const cx = (bxMin + bxMax) / 2;
  const cy = (byMin + byMax) / 2;
  const ox = W / 2;
  const oy = H / 2;
  return {
    project: (lon, lat) => [
      Math.round((xNorm(lon) - cx) * scale + ox),
      Math.round((yNorm(lat) - cy) * scale + oy),
    ],
  };
}

function drawGeoCanvas(canvas) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const theme = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
  const pal = GEO_PALETTES[theme];
  const { project } = createProjection(PIX_W, PIX_H);

  const layer = (fill) => {
    const c = document.createElement("canvas");
    c.width = PIX_W;
    c.height = PIX_H;
    const g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    g.fillStyle = fill;
    return [c, g];
  };

  const tracePoly = (g, ring) => {
    ring.forEach(([lon, lat], i) => {
      const [x, y] = project(lon, lat);
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    });
    g.closePath();
  };

  const [crCanvas, crCtx] = layer("#fff");
  crCtx.beginPath();
  for (const ring of GEO.costaRica || []) tracePoly(crCtx, ring);
  crCtx.fill("evenodd");
  const crData = crCtx.getImageData(0, 0, PIX_W, PIX_H).data;

  const [limonCanvas, limonCtx] = layer("#fff");
  limonCtx.beginPath();
  for (const ring of GEO.limon || []) tracePoly(limonCtx, ring);
  limonCtx.fill("evenodd");
  const limonData = limonCtx.getImageData(0, 0, PIX_W, PIX_H).data;

  const [parkCanvas, parkCtx] = layer("#fff");
  parkCtx.beginPath();
  for (const park of GEO.parks || []) {
    for (const ring of park.rings || []) tracePoly(parkCtx, ring);
  }
  parkCtx.fill("evenodd");
  const parkData = parkCtx.getImageData(0, 0, PIX_W, PIX_H).data;

  const [coastCanvas, coastCtx] = layer("#fff");
  coastCtx.strokeStyle = "#fff";
  coastCtx.lineWidth = 1.4;
  coastCtx.beginPath();
  const coastRings = [...(GEO.costaRica || []), ...(GEO.limon || []), ...(GEO.islaUvita || [])];
  for (const line of coastRings) {
    line.forEach(([lon, lat], i) => {
      const [x, y] = project(lon, lat);
      if (i === 0) coastCtx.moveTo(x, y);
      else coastCtx.lineTo(x, y);
    });
  }
  coastCtx.stroke();
  const coastData = coastCtx.getImageData(0, 0, PIX_W, PIX_H).data;

  const img = ctx.createImageData(PIX_W, PIX_H);
  const out = img.data;
  for (let y = 0; y < PIX_H; y += 1) {
    for (let x = 0; x < PIX_W; x += 1) {
      const idx = (y * PIX_W + x) * 4;
      const inLimon = limonData[idx + 3] > 120;
      const inCR = crData[idx + 3] > 120 || inLimon;
      const inPark = parkData[idx + 3] > 120;
      const onCoast = coastData[idx + 3] > 110;
      const bayer = BAYER4[y & 3][x & 3];

      let col;
      if (onCoast) {
        col = pal.coastLine;
      } else if (inLimon) {
        col = inPark ? (bayer < 8 ? pal.parkA : pal.parkB) : pal.limonLand;
      } else if (inCR) {
        col = pal.outerLand;
      } else {
        const nearCoast =
          (x > 0 && coastData[idx - 1] > 110) ||
          (x < PIX_W - 1 && coastData[idx + 7] > 110);
        if (nearCoast) col = pal.coastShadow;
        else if (bayer < 3) col = pal.seaShelfA;
        else if (bayer < 6) col = pal.seaShelfB;
        else col = (x + y * 3) % 29 === 0 ? pal.wave : pal.sea;
      }
      out[idx] = col[0];
      out[idx + 1] = col[1];
      out[idx + 2] = col[2];
      out[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

const svgProj = createProjection(VIEW_W, VIEW_H);
const projectedStations = STATIONS.map((station) => {
  const [x, y] = svgProj.project(station.lon, station.lat);
  return { ...station, x, y };
});

// True geography bunches the south-coast stops into a couple of dozen pixels.
// A short relaxation pass pushes them just far enough apart that each one can be
// tapped, while staying recognisably on its own stretch of coast.
const MIN_GAP = 46;
for (let pass = 0; pass < 80; pass += 1) {
  let moved = false;
  for (let i = 0; i < projectedStations.length; i += 1) {
    for (let j = i + 1; j < projectedStations.length; j += 1) {
      const a = projectedStations[i];
      const b = projectedStations[j];
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 0.001;
      if (d >= MIN_GAP) continue;
      const push = (MIN_GAP - d) / 2;
      dx /= d;
      dy /= d;
      a.x -= dx * push;
      a.y -= dy * push;
      b.x += dx * push;
      b.y += dy * push;
      moved = true;
    }
  }
  for (const station of projectedStations) {
    station.x = Math.min(VIEW_W - 46, Math.max(46, station.x));
    station.y = Math.min(VIEW_H - 40, Math.max(28, station.y));
  }
  if (!moved) break;
}
const byId = new Map(projectedStations.map((station) => [station.id, station]));

const svgEl = (name, attrs = {}, text = "") => {
  const node = document.createElementNS(SVG_NS, name);
  Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
  if (text) node.textContent = text;
  return node;
};

const pathFor = (from, to) => `M${from.x} ${from.y}L${to.x} ${to.y}`;

const terminalText = (terminal, detail) => {
  const name = isEn ? terminal.en : terminal.es;
  const extra = detail ? (isEn ? terminal.detailEn : terminal.detailEs) : "";
  return { name, extra };
};

export function initBusMap() {
  const board = $("[data-bus-board]");
  if (!board) return;

  const linesEl = $("[data-bus-lines]", board);
  const stopsEl = $("[data-bus-stops]", board);
  const glyph = $("[data-bus-glyph]", board);
  const legendEl = $("[data-bus-legend]");
  const stationEl = $("[data-bus-station]");
  const countEl = $("[data-bus-count]");
  const listEl = $("[data-bus-list]");
  const scrollEl = board.closest(".bus-scroll");

  if (board) {
    const geoCanvas = document.createElement("canvas");
    geoCanvas.className = "bus-geo-canvas";
    geoCanvas.width = PIX_W;
    geoCanvas.height = PIX_H;
    geoCanvas.setAttribute("aria-hidden", "true");
    board.prepend(geoCanvas);
    drawGeoCanvas(geoCanvas);

    const observer = new MutationObserver(() => drawGeoCanvas(geoCanvas));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  }

  if (linesEl) {
    linesEl.setAttribute("viewBox", `0 0 ${VIEW_W} ${VIEW_H}`);
    const sea = svgEl("g", { class: "bus-sea" });
    sea.append(
      svgEl("text", { class: "bus-sea-label", x: VIEW_W - 24, y: 34, "text-anchor": "end" }, t("MAR CARIBE", "CARIBBEAN SEA"))
    );
    linesEl.append(sea);

    const compass = svgEl("g", { class: "bus-compass", "aria-hidden": "true" });
    compass.append(
      svgEl("path", { d: "M48 40L50 50L60 52L50 54L48 64L46 54L36 52L46 50Z" }),
      svgEl("text", { x: 48, y: 34, "text-anchor": "middle" }, "N")
    );
    linesEl.append(compass);

    SEGMENTS.forEach((segment) => {
      const from = byId.get(segment.a);
      const to = byId.get(segment.b);
      if (!from || !to) return;
      linesEl.append(
        svgEl("path", {
          class: `bus-line bus-line--${segment.line}`,
          d: pathFor(from, to),
        })
      );
    });
  }

  const buttons = new Map();
  if (stopsEl) {
    projectedStations.forEach((station) => {
      const routes = FARES.filter((fare) => fare.a === station.id || fare.b === station.id).length;
      const button = document.createElement("button");
      button.type = "button";
      button.className = `bus-stop${station.hub ? " bus-stop--hub" : ""}`;
      button.dataset.station = station.id;
      button.dataset.pos = station.label;
      button.style.left = `${(station.x / VIEW_W) * 100}%`;
      button.style.top = `${(station.y / VIEW_H) * 100}%`;
      button.setAttribute("aria-pressed", "false");
      button.setAttribute("aria-label", t(`${station.name}, ${routes} rutas`, `${station.name}, ${routes} routes`));

      const dot = document.createElement("span");
      dot.className = "bus-stop-dot";
      dot.setAttribute("aria-hidden", "true");
      const label = document.createElement("span");
      label.className = "bus-stop-label";
      label.setAttribute("aria-hidden", "true");
      label.textContent = station.name;
      button.append(dot, label);
      button.addEventListener("click", () => select(station.id));
      stopsEl.appendChild(button);
      buttons.set(station.id, button);
    });
  }

  if (legendEl) {
    LINES.forEach((line) => {
      const item = document.createElement("li");
      item.className = "bus-legend-item";
      const swatch = document.createElement("span");
      swatch.className = `bus-swatch bus-swatch--${line.id}`;
      swatch.setAttribute("aria-hidden", "true");
      const text = document.createElement("span");
      text.textContent = isEn ? line.en : line.es;
      item.append(swatch, text);
      legendEl.appendChild(item);
    });
  }

  const placeGlyph = (station) => {
    if (!glyph) return;
    const offset = station.label === "top" ? 36 : -36;
    glyph.style.left = `${(station.x / VIEW_W) * 100}%`;
    glyph.style.top = `${((station.y + offset) / VIEW_H) * 100}%`;
    glyph.classList.remove("is-moving");
    void glyph.offsetWidth;
    glyph.classList.add("is-moving");
  };

  const renderPanel = (stationId) => {
    const station = byId.get(stationId);
    if (!station || !listEl) return;
    if (stationEl) stationEl.textContent = station.name;

    const entries = FARES.flatMap((fare) => {
      if (fare.a === stationId) return [{ ...fare, dest: fare.b, term: fare.aTerm }];
      if (fare.b === stationId) return [{ ...fare, dest: fare.a, term: fare.bTerm }];
      return [];
    });

    if (countEl) countEl.textContent = t(`${entries.length} destinos`, `${entries.length} destinations`);

    const terminalCount = TERMINALS[stationId]?.length || 1;
    const groups = [];
    for (let index = 0; index < terminalCount; index += 1) {
      const rows = entries
        .filter((entry) => entry.term === index)
        .sort((x, y) => x.price - y.price);
      if (rows.length) groups.push({ index, rows });
    }

    listEl.replaceChildren();
    groups.forEach(({ index, rows }) => {
      const terminal = TERMINALS[stationId]?.[index] || { es: "", en: "" };
      const { name, extra } = terminalText(terminal, true);

      const group = document.createElement("div");
      group.className = "bus-group";

      const heading = document.createElement("h4");
      heading.className = "bus-terminal";
      const pin = document.createElementNS(SVG_NS, "svg");
      pin.setAttribute("class", "icon bus-terminal-icon");
      pin.setAttribute("width", "16");
      pin.setAttribute("height", "16");
      pin.setAttribute("aria-hidden", "true");
      const use = document.createElementNS(SVG_NS, "use");
      use.setAttribute("href", "#i-pin");
      pin.appendChild(use);
      const nameEl = document.createElement("span");
      nameEl.textContent = name;
      heading.append(pin, nameEl);
      if (extra) {
        const detail = document.createElement("span");
        detail.className = "bus-terminal-detail";
        detail.textContent = extra;
        heading.append(detail);
      }

      const list = document.createElement("ul");
      list.className = "bus-fares";
      rows.forEach((row) => {
        const dest = byId.get(row.dest);
        const item = document.createElement("li");
        item.className = "bus-fare";

        const route = document.createElement("span");
        route.className = "bus-route";
        route.textContent = row.route;

        const main = document.createElement("span");
        main.className = "bus-fare-main";
        const destEl = document.createElement("span");
        destEl.className = "bus-dest";
        destEl.textContent = dest?.name || row.dest;
        const meta = document.createElement("span");
        meta.className = "bus-meta";
        const bits = [row.operator, `${row.km} km`];
        if (row.minutes) bits.push(formatDuration(row.minutes));
        meta.textContent = bits.join(" - ");
        main.append(destEl, meta);

        const price = document.createElement("span");
        price.className = "bus-price";
        price.textContent = formatColones(row.price);

        item.append(route, main, price);
        list.appendChild(item);
      });

      group.append(heading, list);
      listEl.appendChild(group);
    });

    listEl.classList.remove("is-swapping");
    void listEl.offsetWidth;
    listEl.classList.add("is-swapping");
  };

  const select = (stationId) => {
    const station = byId.get(stationId);
    if (!station) return;
    buttons.forEach((button, id) => button.setAttribute("aria-pressed", String(id === stationId)));
    renderPanel(stationId);
    placeGlyph(station);
  };

  select(DEFAULT_STATION);

  if (scrollEl && scrollEl.scrollWidth > scrollEl.clientWidth + 8) {
    requestAnimationFrame(() => {
      const station = byId.get(DEFAULT_STATION);
      if (!station) return;
      scrollEl.scrollLeft = Math.max(
        0,
        (station.x / VIEW_W) * board.offsetWidth - scrollEl.clientWidth / 2
      );
    });
  }
}
