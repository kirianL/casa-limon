import TEMPORADA from "../data/temporada.json" with { type: "json" };
import { $, $$ } from "./helpers.js";
import { isEn } from "./i18n.js";

function getCostaRicaMonthIndex() {
  try {
    const formatted = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Costa_Rica",
      month: "numeric",
    }).format(new Date());
    const num = Number.parseInt(formatted, 10);
    if (Number.isFinite(num) && num >= 1 && num <= 12) return num - 1;
  } catch {
    /* fallback to September drier window when Intl timeZone is unavailable */
  }
  return 8;
}

export function initSeason() {
  const root = $("#temporada");
  if (!root) return null;

  const grid = $(".season-grid", root);
  const cells = $$(".season-cell", root);
  const panel = $("#season-panel", root);
  const scene = $("#season-scene", root);
  const monthEl = $("[data-season-month]", root);
  const nowBadge = $("[data-season-badge-now]", root);
  const rainEl = $("[data-season-rain-label]", root);
  const turtleEl = $("[data-season-turtle-label]", root);
  const summaryEl = $("[data-season-summary]", root);
  const tipEl = $("[data-season-tip]", root);

  const months = TEMPORADA.months;
  if (!grid || !cells.length || !panel || !scene || !Array.isArray(months) || !months.length) {
    return null;
  }

  const currentMonthIndex = getCostaRicaMonthIndex();
  let activeIndex = currentMonthIndex;

  cells.forEach((cell, idx) => {
    const month = months[idx];
    if (!month) return;
    const monthName = isEn ? month.name_en || month.name : month.name;
    if (idx === currentMonthIndex) {
      cell.dataset.current = "true";
      cell.setAttribute(
        "aria-description",
        isEn ? `${monthName}, current month in Costa Rica` : `${monthName}, mes actual en Costa Rica`
      );
    } else {
      delete cell.dataset.current;
    }
  });

  const selectMonth = (rawIndex, { focus = false } = {}) => {
    const total = cells.length;
    const index = ((rawIndex % total) + total) % total;
    const month = months[index];
    if (!month) return;

    activeIndex = index;

    cells.forEach((cell, idx) => {
      const selected = idx === index;
      cell.setAttribute("aria-selected", String(selected));
      cell.tabIndex = selected ? 0 : -1;
    });

    const activeCell = cells[index];
    panel.setAttribute("aria-labelledby", activeCell.id || `season-tab-${index}`);

    const monthName = isEn ? month.name_en || month.name : month.name;
    const rainLabel = isEn ? month.rain_label_en || month.rain_label : month.rain_label;
    const turtleLabel = isEn ? month.turtle_label_en || month.turtle_label : month.turtle_label;
    const summaryText = isEn ? month.summary_en || month.summary : month.summary;
    const tipText = isEn ? month.tip_en || month.tip : month.tip;

    scene.dataset.rain = month.rain;
    scene.dataset.turtle = month.turtle || "none";
    const wildlifePhrase = turtleLabel
      ? isEn
        ? ` and ${turtleLabel.toLowerCase()}`
        : ` y ${turtleLabel.toLowerCase()}`
      : "";
    scene.setAttribute(
      "aria-label",
      isEn
        ? `Pixel scene of ${monthName} on the Caribbean coast: ${rainLabel.toLowerCase()}${wildlifePhrase}.`
        : `Escena pixelada de ${monthName.toLowerCase()} en el Caribe: ${rainLabel.toLowerCase()}${wildlifePhrase}.`
    );

    if (monthEl) monthEl.textContent = monthName;
    if (nowBadge) nowBadge.hidden = index !== currentMonthIndex;
    if (rainEl) {
      rainEl.textContent = rainLabel;
      rainEl.dataset.rain = month.rain;
    }
    if (turtleEl) {
      if (turtleLabel) {
        turtleEl.hidden = false;
        turtleEl.textContent = turtleLabel;
        turtleEl.dataset.turtle = month.turtle || "verde";
      } else {
        turtleEl.hidden = true;
        turtleEl.textContent = "";
        delete turtleEl.dataset.turtle;
      }
    }
    if (summaryEl) summaryEl.textContent = summaryText;
    if (tipEl) tipEl.textContent = tipText;

    if (focus) activeCell.focus();
  };

  cells.forEach((cell, idx) => {
    cell.addEventListener("click", () => {
      selectMonth(idx);
    });
  });

  grid.addEventListener("keydown", (event) => {
    let next = null;
    if (event.key === "ArrowRight") next = activeIndex + 1;
    else if (event.key === "ArrowLeft") next = activeIndex - 1;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = cells.length - 1;
    else return;

    event.preventDefault();
    selectMonth(next, { focus: true });
  });

  selectMonth(currentMonthIndex);

  return {
    selectMonth,
    getActiveMonth: () => months[activeIndex] || null,
  };
}
