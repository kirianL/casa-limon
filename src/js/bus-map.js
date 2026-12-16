import { $, formatColones, formatDuration } from "./helpers.js";
import { isEn, t } from "./i18n.js";
import { DEFAULT_STATION, FARES, LINES, SEGMENTS, STATIONS, TERMINALS } from "./bus-data.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const VIEW_W = 960;
const VIEW_H = 360;

const byId = new Map(STATIONS.map((station) => [station.id, station]));

const svgEl = (name, attrs = {}, text = "") => {
  const node = document.createElementNS(SVG_NS, name);
  Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
  if (text) node.textContent = text;
  return node;
};

const pathFor = (from, to) => {
  if (from.y === to.y) return `M${from.x} ${from.y}H${to.x}`;
  if (from.x === to.x) return `M${from.x} ${from.y}V${to.y}`;
  return `M${from.x} ${from.y}V${to.y}H${to.x}`;
};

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

  if (linesEl) {
    const sea = svgEl("g", { class: "bus-sea" });
    sea.append(
      svgEl("path", { class: "bus-wave", d: "M556 42H932" }),
      svgEl("path", { class: "bus-wave is-offset", d: "M572 49H916" }),
      svgEl("text", { class: "bus-sea-label", x: 932, y: 30, "text-anchor": "end" }, t("MAR CARIBE", "CARIBBEAN SEA"))
    );
    linesEl.append(sea);

    const compass = svgEl("g", { class: "bus-compass", "aria-hidden": "true" });
    compass.append(
      svgEl("path", { d: "M60 40L62 50L72 52L62 54L60 64L58 54L48 52L58 50Z" }),
      svgEl("text", { x: 60, y: 34, "text-anchor": "middle" }, "N")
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
    STATIONS.forEach((station) => {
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
