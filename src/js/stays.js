import { $, $$ } from "./helpers.js";
import { isEn, t } from "./i18n.js";
import { animateHeight, reconcileList } from "./height.js";
import { appendRow, photoCell } from "./directory-photo.js";
import {
  CATEGORY_MAP,
  CATEGORY_LABELS,
  CATEGORY_PLURALS,
  STAY_PLACE_LABELS,
  getDatasetForPlace,
  getStayCopy,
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
  sr.textContent = isEn ? ` for ${placeName}` : ` de ${placeName}`;
  link.appendChild(sr);
  return link;
}

function createNotebookButton(item, destShort) {
  const button = document.createElement("button");
  button.className = "text-button";
  button.type = "button";
  button.dataset.notebookToggle = "";
  button.dataset.nbKind = "stays";
  button.dataset.nbId = item.id;
  button.dataset.nbLabel = item.name;
  button.dataset.nbDetail = `${destShort}, ${formatUsdRange(item.pricing_usd.min, item.pricing_usd.max)} ${t("USD/noche", "USD/night")}`;
  button.setAttribute("aria-pressed", "false");
  button.textContent = t("Anotar", "Save");
  return button;
}

function buildStayRow(item, showCategory, destShort) {
  const row = document.createElement("li");
  row.className = "stay-row";
  const photo = photoCell(item);

  const copy = getStayCopy(item);

  const main = document.createElement("div");
  main.className = "stay-main";

  const top = document.createElement("div");
  top.className = "stay-top";

  const name = document.createElement("span");
  name.className = "stay-name";
  name.textContent = item.name;

  const metaParts = [];
  const mappedCat = CATEGORY_MAP[item.category];
  if (showCategory && CATEGORY_LABELS[mappedCat]) {
    metaParts.push(CATEGORY_LABELS[mappedCat]);
  }
  if (item.location?.zone) {
    metaParts.push(item.location.zone);
  }
  if (item.profile?.adults_only) {
    metaParts.push(t("solo adultos", "adults only"));
  }

  const zone = document.createElement("span");
  zone.className = "stay-zone";
  zone.textContent = metaParts.join(", ");

  top.append(name, zone);
  main.appendChild(top);

  if (copy.summary) {
    const summary = document.createElement("p");
    summary.className = "stay-summary";
    summary.textContent = copy.summary;
    main.appendChild(summary);
  }

  const highlightsText = formatHighlights(copy.highlights);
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
  unitSpan.textContent = t("USD / noche", "USD / night");
  price.append(strongPrice, document.createTextNode(" "), unitSpan);
  side.appendChild(price);

  if (item.reputation?.google_rating) {
    const rating = document.createElement("p");
    rating.className = "stay-rating";
    const score = Number(item.reputation.google_rating).toFixed(1);
    const count = item.reputation.review_count_display || String(item.reputation.review_count_approx || "");
    rating.setAttribute(
      "aria-label",
      t(
        `Calificación ${score} de 5 en Google Maps con ${count} reseñas`,
        `Rated ${score} out of 5 on Google Maps across ${count} reviews`
      )
    );
    rating.textContent = `${score} / 5 (${count})`;
    side.appendChild(rating);
  }

  const links = document.createElement("div");
  links.className = "stay-links";
  const official = createExternalLink(item.links?.official_website, t("Sitio oficial", "Official site"), item.name);
  const maps = createExternalLink(item.links?.google_maps_url, "Google Maps", item.name);
  const noteBtn = createNotebookButton(item, destShort);
  if (official) links.appendChild(official);
  if (maps) links.appendChild(maps);
  links.appendChild(noteBtn);
  side.appendChild(links);

  appendRow(row, photo, main, side);
  return row;
}

function updateStayRow(row, item, showCategory) {
  const zoneEl = $(".stay-zone", row);
  if (!zoneEl) return;
  const metaParts = [];
  const mappedCat = CATEGORY_MAP[item.category];
  if (showCategory && CATEGORY_LABELS[mappedCat]) {
    metaParts.push(CATEGORY_LABELS[mappedCat]);
  }
  if (item.location?.zone) {
    metaParts.push(item.location.zone);
  }
  if (item.profile?.adults_only) {
    metaParts.push(t("solo adultos", "adults only"));
  }
  const nextZone = metaParts.join(", ");
  if (zoneEl.textContent !== nextZone) {
    zoneEl.textContent = nextZone;
  }
}

export function initStays({ onSyncNotebook } = {}) {
  const root = $("[data-stays]");
  if (!root) return null;

  const titleEl = $("[data-stays-title]", root);
  const leadEl = $("[data-stays-lead]", root);
  const countEl = $("[data-stays-count]", root);
  const listEl = $("[data-stays-list]", root);
  const zoneButtons = $$("[data-stays-zone]", root);
  const catButtons = $$("[data-stays-cat]", root);
  const familyCheckbox = $("[data-stays-family]", root);

  const state = {
    place: "limon",
    category: "cabana",
    familyOnly: false,
  };

  if (listEl) {
    const initialDataset = getDatasetForPlace(state.place).dataset;
    const idByName = new Map((initialDataset?.listings || []).map((item) => [item.name, item.id]));
    [...listEl.children].forEach((row) => {
      const name = $(".stay-name", row)?.textContent.trim();
      const key = name ? idByName.get(name) : null;
      if (key) row.dataset.key = key;
    });
  }

  const render = ({ animate = false } = {}) => {
    const { dataset, destinationKey } = getDatasetForPlace(state.place);
    const destShort = isEn
      ? STAY_PLACE_LABELS[destinationKey] || "Limón town"
      : dataset.dataset_metadata.destination.replace(" de Talamanca", "");

    const nextTitle = t(`Hospedajes en ${destShort}`, `Stays in ${destShort}`);
    if (titleEl && titleEl.textContent !== nextTitle) {
      titleEl.textContent = nextTitle;
    }
    const nextLead = t(
      "Directorio curado en USD por noche para Limón centro, Cahuita y Puerto Viejo. Rango orientativo; confirma la tarifa final en cada sitio oficial.",
      "Curated USD nightly directory for Limón town, Cahuita, and Puerto Viejo. Indicative ranges; confirm final rates on each official site."
    );
    if (leadEl && leadEl.textContent !== nextLead) {
      leadEl.textContent = nextLead;
    }

    zoneButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.staysZone === destinationKey));
    });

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
        ? isEn
          ? " suitable for families"
          : items.length === 1
            ? feminine
              ? " apta para familias"
              : " apto para familias"
            : feminine
              ? " aptas para familias"
              : " aptos para familias"
        : "";
      const nextCount = t(
        `${items.length} ${noun}${familySuffix} en ${destShort}, tarifas de referencia por noche en USD.`,
        `${items.length} ${noun}${familySuffix} in ${destShort}, reference nightly rates in USD.`
      );
      if (countEl.textContent !== nextCount) {
        countEl.textContent = nextCount;
      }
    }

    const mutateList = () => {
      if (!items.length) {
        const empty = document.createElement("li");
        empty.className = "stay-empty";
        empty.dataset.key = "__empty__";
        empty.textContent =
          destinationKey === "limon" && state.category === "hostal"
            ? t(
                'En Limón centro predominan hoteles urbanos y cabinas; prueba en "Todos" o cambia a Cahuita o Puerto Viejo para ver hostales.',
                'Downtown Limón mostly has urban hotels and cabinas; try "All" or switch to Cahuita or Puerto Viejo for hostels.'
              )
            : t(
                'No hay opciones para ese filtro. Prueba en "Todos".',
                'No matches for that filter. Try switching to "All".'
              );
        listEl.replaceChildren(empty);
        return;
      }

      const showCategory = state.category === "all";
      reconcileList(listEl, items, {
        keyOf: (item) => item.id,
        create: (item) => buildStayRow(item, showCategory, destShort),
        update: (row, item) => updateStayRow(row, item, showCategory),
        animate,
      });
      onSyncNotebook?.(listEl);
    };

    if (animate && !root.hidden) {
      animateHeight(listEl, mutateList, { duration: 240 });
    } else {
      mutateList();
    }
  };

  zoneButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const nextPlace = button.dataset.staysZone || "limon";
      if (nextPlace === state.place) return;
      state.place = nextPlace;
      render({ animate: true });
    });
  });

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
