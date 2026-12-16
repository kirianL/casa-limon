import { $, $$, plural } from "./helpers.js";
import { animateHeight, reconcileList } from "./height.js";
import { scrollToId } from "./scroll.js";
import {
  FOOD_PLACE_LABELS,
  FOOD_MAP_STOPS,
  FOOD_CATEGORY_LABELS,
  FOOD_CATEGORY_PLURALS,
  filterFoodListings,
  formatFoodPrice,
  formatFoodDishes,
  formatFoodHighlights,
} from "./food-data.js";

const INITIAL_LIMIT = 6;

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

function buildFoodRow(item, showCategory) {
  const row = document.createElement("li");
  row.className = "stay-row food-row";

  const main = document.createElement("div");
  main.className = "stay-main";

  const top = document.createElement("div");
  top.className = "stay-top";

  const name = document.createElement("span");
  name.className = "stay-name";
  name.textContent = item.name;

  const metaParts = [];
  if (showCategory && FOOD_CATEGORY_LABELS[item.category]) {
    metaParts.push(FOOD_CATEGORY_LABELS[item.category]);
  }
  if (item.zone) {
    metaParts.push(item.zone);
  }
  if (item.vegetarian_friendly) {
    metaParts.push("opciones vegetarianas");
  }

  const zone = document.createElement("span");
  zone.className = "stay-zone";
  zone.textContent = metaParts.join(", ");

  top.append(name, zone);
  main.appendChild(top);

  const dishesText = formatFoodDishes(item.signature_dishes);
  if (dishesText) {
    const dish = document.createElement("p");
    dish.className = "food-dish";
    dish.textContent = dishesText;
    main.appendChild(dish);
  }

  if (item.summary_es) {
    const summary = document.createElement("p");
    summary.className = "stay-summary";
    summary.textContent = item.summary_es;
    main.appendChild(summary);
  }

  const highlightsText = formatFoodHighlights(item.highlights);
  if (highlightsText) {
    const highlights = document.createElement("p");
    highlights.className = "stay-highlights";
    highlights.textContent = highlightsText;
    main.appendChild(highlights);
  }

  const side = document.createElement("div");
  side.className = "stay-side";

  const { primary, secondary } = formatFoodPrice(item);
  const price = document.createElement("p");
  price.className = "stay-price";
  const strongPrice = document.createElement("strong");
  strongPrice.textContent = primary;
  const unitSpan = document.createElement("span");
  unitSpan.textContent = secondary;
  price.append(strongPrice, document.createTextNode(" "), unitSpan);
  side.appendChild(price);

  if (item.hours_summary_es) {
    const hours = document.createElement("p");
    hours.className = "food-hours";
    hours.textContent = item.hours_summary_es;
    side.appendChild(hours);
  }

  const links = document.createElement("div");
  links.className = "stay-links";
  const official = createExternalLink(item.links?.official_website, "Sitio oficial", item.name);
  const institutional = createExternalLink(item.links?.institutional_url, "Fuente ICT / CATCCAS", item.name);
  const maps = createExternalLink(item.links?.google_maps_url, "Google Maps", item.name);
  if (official) links.appendChild(official);
  else if (institutional) links.appendChild(institutional);
  if (maps) links.appendChild(maps);
  side.appendChild(links);

  row.append(main, side);
  return row;
}

function updateFoodRow(row, item, showCategory) {
  const zoneEl = $(".stay-zone", row);
  if (!zoneEl) return;
  const metaParts = [];
  if (showCategory && FOOD_CATEGORY_LABELS[item.category]) {
    metaParts.push(FOOD_CATEGORY_LABELS[item.category]);
  }
  if (item.zone) {
    metaParts.push(item.zone);
  }
  if (item.vegetarian_friendly) {
    metaParts.push("opciones vegetarianas");
  }
  const nextZone = metaParts.join(", ");
  if (zoneEl.textContent !== nextZone) {
    zoneEl.textContent = nextZone;
  }
}

export function initFood({ onSelectMapStop } = {}) {
  const root = $("[data-food]");
  if (!root) return null;

  const titleEl = $("[data-food-title]", root);
  const leadEl = $("[data-food-lead]", root);
  const countEl = $("[data-food-count]", root);
  const listEl = $("[data-food-list]", root);
  const moreBtn = $("[data-food-more]", root);
  const zoneButtons = $$("[data-food-zone]", root);
  const kindButtons = $$("[data-food-kind]", root);
  const vegCheckbox = $("[data-food-veg]", root);
  const mapButton = $("[data-food-map]", root);

  const state = {
    zone: "limon",
    category: "all",
    vegOnly: false,
    expanded: false,
  };

  const render = ({ animate = false } = {}) => {
    const placeLabel = FOOD_PLACE_LABELS[state.zone] || FOOD_PLACE_LABELS.all;
    const nextTitle =
      state.zone === "all" ? "Dónde comer en el Caribe" : `Dónde comer en ${placeLabel}`;
    if (titleEl && titleEl.textContent !== nextTitle) {
      titleEl.textContent = nextTitle;
    }

    if (leadEl) {
      leadEl.textContent =
        "Listado curado y verificado con fuentes del ICT, CATCCAS y cartas oficiales. Confirma horarios antes de salir.";
    }

    zoneButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.foodZone === state.zone));
    });

    kindButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.foodKind === state.category));
    });

    const filtered = filterFoodListings({
      zone: state.zone,
      category: state.category,
      vegOnly: state.vegOnly,
    });

    const visibleItems = state.expanded ? filtered : filtered.slice(0, INITIAL_LIMIT);

    if (countEl) {
      const [one, many] = FOOD_CATEGORY_PLURALS[state.category] || FOOD_CATEGORY_PLURALS.all;
      const noun = filtered.length === 1 ? one : many;
      const vegSuffix = state.vegOnly ? " con opciones vegetarianas" : "";
      const area = state.zone === "all" ? "Limón, Cahuita y Puerto Viejo" : placeLabel;
      countEl.textContent = `${filtered.length} ${noun}${vegSuffix} en ${area}, verificación al 16 de diciembre de 2026.`;
    }

    if (moreBtn) {
      const hasOverflow = filtered.length > INITIAL_LIMIT;
      moreBtn.hidden = !hasOverflow;
      if (hasOverflow) {
        moreBtn.setAttribute("aria-expanded", String(state.expanded));
        const remaining = filtered.length - INITIAL_LIMIT;
        const label = $(".food-more-label", moreBtn);
        if (label) {
          label.textContent = state.expanded ? "Mostrar menos" : `Ver ${plural(remaining, "lugar", "lugares")} más`;
        }
      }
    }

    const mutateList = () => {
      if (!visibleItems.length) {
        const empty = document.createElement("li");
        empty.className = "stay-empty";
        empty.dataset.key = "__empty__";
        empty.textContent = 'No hay locales para ese filtro. Prueba en "Todos" o cambia la zona.';
        listEl.replaceChildren(empty);
        return;
      }

      const showCategory = state.category === "all";
      reconcileList(listEl, visibleItems, {
        keyOf: (item) => item.id,
        create: (item) => buildFoodRow(item, showCategory),
        update: (row, item) => updateFoodRow(row, item, showCategory),
        animate,
      });
    };

    if (animate && !root.hidden) {
      animateHeight(listEl, mutateList, { duration: 240 });
    } else {
      mutateList();
    }
  };

  zoneButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const nextZone = button.dataset.foodZone || "limon";
      if (nextZone === state.zone) return;
      state.zone = nextZone;
      state.expanded = false;
      render({ animate: true });
    });
  });

  kindButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const nextKind = button.dataset.foodKind || "all";
      if (nextKind === state.category) return;
      state.category = nextKind;
      state.expanded = false;
      render({ animate: true });
    });
  });

  vegCheckbox?.addEventListener("change", () => {
    state.vegOnly = vegCheckbox.checked;
    state.expanded = false;
    render({ animate: true });
  });

  moreBtn?.addEventListener("click", () => {
    state.expanded = !state.expanded;
    render({ animate: true });
  });

  mapButton?.addEventListener("click", (event) => {
    event.preventDefault();
    const stopId = FOOD_MAP_STOPS[state.zone] || "limon";
    onSelectMapStop?.(stopId);
    scrollToId("benchmark");
  });

  render({ animate: false });

  return {
    sync({ place } = {}, { animate = true } = {}) {
      const nextZone = place || state.zone;
      if (nextZone === state.zone) return;
      state.zone = nextZone;
      state.expanded = false;
      render({ animate: animate && !root.hidden });
    },
  };
}
