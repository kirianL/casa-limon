import { $, $$, reducedMotion } from "./helpers.js";
import {
  CATEGORY_MAP,
  CATEGORY_LABELS,
  CATEGORY_PLURALS,
  getDatasetForPlace,
  filterListings,
  formatUsdRange,
  formatBreakdown,
  formatHighlights,
} from "./stays-data.js";

function createExternalLink(url, label, placeName) {
  if (!url || !/^https?:\/\//i.test(url)) return null;
  const link = document.createElement("a");
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = label;

  const sr = document.createElement("span");
  sr.className = "sr";
  sr.textContent = ` de ${placeName}`;
  link.appendChild(sr);
  return link;
}

export function initStays() {
  const root = $("[data-stays]");
  if (!root) return null;

  const titleEl = $("[data-stays-title]", root);
  const leadEl = $("[data-stays-lead]", root);
  const countEl = $("[data-stays-count]", root);
  const listEl = $("[data-stays-list]", root);
  const catButtons = $$("[data-stays-cat]", root);
  const familyCheckbox = $("[data-stays-family]", root);

  const state = {
    place: "limon",
    category: "cabana",
    familyOnly: false,
  };

  let listAnim = null;

  const animateList = () => {
    if (!listEl || typeof listEl.animate !== "function") return;
    listAnim?.cancel();
    const reduce = reducedMotion();
    listAnim = listEl.animate(
      reduce
        ? [{ opacity: 0.45 }, { opacity: 1 }]
        : [
            { opacity: 0, transform: "translateY(4px)" },
            { opacity: 1, transform: "none" },
          ],
      {
        duration: reduce ? 120 : 160,
        easing: reduce ? "ease" : "cubic-bezier(0.23, 1, 0.32, 1)",
      }
    );
  };

  const render = ({ animate = false } = {}) => {
    const { dataset, isFallback } = getDatasetForPlace(state.place);
    const destShort = dataset.dataset_metadata.destination.replace(" de Talamanca", "");

    if (titleEl) {
      titleEl.textContent = `Hospedajes en ${destShort}`;
    }
    if (leadEl) {
      leadEl.textContent = isFallback
        ? `Referencia curada en ${destShort} (USD por noche). Limón centro y Cahuita se sumarán pronto.`
        : "Directorio curado en USD por noche. Rango orientativo; confirma la tarifa final en cada sitio oficial.";
    }

    catButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.staysCat === state.category));
    });

    const items = filterListings(dataset, {
      category: state.category,
      familyOnly: state.familyOnly,
    });

    if (countEl) {
      const [one, many] = CATEGORY_PLURALS[state.category] || CATEGORY_PLURALS.all;
      const noun = items.length === 1 ? one : many;
      const feminine = state.category === "cabana" || state.category === "casa";
      const familySuffix = state.familyOnly
        ? items.length === 1
          ? feminine
            ? " apta para familias"
            : " apto para familias"
          : feminine
            ? " aptas para familias"
            : " aptos para familias"
        : "";
      countEl.textContent = `${items.length} ${noun}${familySuffix} en ${destShort}, tarifas de referencia por noche en USD.`;
    }

    const fragment = document.createDocumentFragment();
    if (!items.length) {
      const empty = document.createElement("li");
      empty.className = "stay-empty";
      empty.textContent = 'No hay opciones para ese filtro. Prueba en "Todos".';
      fragment.appendChild(empty);
      listEl.replaceChildren(fragment);
      if (animate) animateList();
      return;
    }

    items.forEach((item) => {
      const row = document.createElement("li");
      row.className = "stay-row";

      const main = document.createElement("div");
      main.className = "stay-main";

      const top = document.createElement("div");
      top.className = "stay-top";

      const name = document.createElement("span");
      name.className = "stay-name";
      name.textContent = item.name;

      const metaParts = [];
      const mappedCat = CATEGORY_MAP[item.category];
      if (state.category === "all" && CATEGORY_LABELS[mappedCat]) {
        metaParts.push(CATEGORY_LABELS[mappedCat]);
      }
      if (item.location?.zone) {
        metaParts.push(item.location.zone);
      }
      if (item.profile?.adults_only) {
        metaParts.push("solo adultos");
      }

      const zone = document.createElement("span");
      zone.className = "stay-zone";
      zone.textContent = metaParts.join(", ");

      top.append(name, zone);
      main.appendChild(top);

      if (item.profile?.summary_es) {
        const summary = document.createElement("p");
        summary.className = "stay-summary";
        summary.textContent = item.profile.summary_es;
        main.appendChild(summary);
      }

      const highlightsText = formatHighlights(item.profile?.highlights);
      if (highlightsText) {
        const highlights = document.createElement("p");
        highlights.className = "stay-highlights";
        highlights.textContent = highlightsText;
        main.appendChild(highlights);
      }

      const breakdownText = formatBreakdown(item.pricing_usd?.breakdown);
      if (breakdownText) {
        const breakdown = document.createElement("p");
        breakdown.className = "stay-breakdown";
        breakdown.textContent = breakdownText;
        main.appendChild(breakdown);
      }

      const side = document.createElement("div");
      side.className = "stay-side";

      const price = document.createElement("p");
      price.className = "stay-price";
      const strongPrice = document.createElement("strong");
      strongPrice.textContent = formatUsdRange(item.pricing_usd.min, item.pricing_usd.max);
      const unitSpan = document.createElement("span");
      unitSpan.textContent = "USD / noche";
      price.append(strongPrice, document.createTextNode(" "), unitSpan);
      side.appendChild(price);

      if (item.reputation?.google_rating) {
        const rating = document.createElement("p");
        rating.className = "stay-rating";
        const score = Number(item.reputation.google_rating).toFixed(1);
        const count = item.reputation.review_count_display || String(item.reputation.review_count_approx || "");
        rating.setAttribute(
          "aria-label",
          `Calificación ${score} de 5 en Google Maps con ${count} reseñas`
        );
        rating.textContent = `${score} / 5 (${count})`;
        side.appendChild(rating);
      }

      const links = document.createElement("div");
      links.className = "stay-links";
      const official = createExternalLink(item.links?.official_website, "Sitio oficial", item.name);
      const maps = createExternalLink(item.links?.google_maps_url, "Google Maps", item.name);
      if (official) links.appendChild(official);
      if (maps) links.appendChild(maps);
      side.appendChild(links);

      row.append(main, side);
      fragment.appendChild(row);
    });

    listEl.replaceChildren(fragment);
    if (animate) animateList();
  };

  catButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const next = button.dataset.staysCat || "all";
      if (next === state.category) return;
      state.category = next;
      render({ animate: true });
    });
  });

  familyCheckbox?.addEventListener("change", () => {
    state.familyOnly = familyCheckbox.checked;
    render({ animate: true });
  });

  render({ animate: false });

  return {
    sync({ lodging, place } = {}, { animate = true } = {}) {
      const nextCat = lodging || state.category;
      const nextPlace = place || state.place;
      const changed = nextCat !== state.category || nextPlace !== state.place;
      state.category = nextCat;
      state.place = nextPlace;
      render({ animate: animate && changed });
    },
  };
}
