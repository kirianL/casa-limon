import { $, $$, plural } from "./helpers.js";
import { isEn, t } from "./i18n.js";
import { animateHeight, reconcileList } from "./height.js";
import { appendRow, photoCell } from "./directory-photo.js";
import { scrollToId } from "./scroll.js";
import {
  FOOD_PLACE_LABELS,
  FOOD_MAP_STOPS,
  FOOD_CATEGORY_LABELS,
  FOOD_CATEGORY_PLURALS,
  getFoodCopy,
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
  sr.textContent = isEn ? ` for ${placeName}` : ` de ${placeName}`;
  link.appendChild(sr);
  return link;
}

function buildFoodRow(item, showCategory) {
  const row = document.createElement("li");
  row.className = "stay-row food-row";
  const photo = photoCell(item);

  const copy = getFoodCopy(item);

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
    metaParts.push(t("opciones vegetarianas", "vegetarian options"));
  }

  const zone = document.createElement("span");
  zone.className = "stay-zone";
  zone.textContent = metaParts.join(", ");

  top.append(name, zone);
  main.appendChild(top);

  const dishesText = formatFoodDishes(copy.dishes);
  if (dishesText) {
    const dish = document.createElement("p");
    dish.className = "food-dish";
    dish.textContent = dishesText;
    main.appendChild(dish);
  }

  if (copy.summary) {
    const summary = document.createElement("p");
    summary.className = "stay-summary";
    summary.textContent = copy.summary;
    main.appendChild(summary);
  }

  const highlightsText = formatFoodHighlights(copy.highlights);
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

  if (copy.hours) {
    const hours = document.createElement("p");
    hours.className = "food-hours";
    hours.textContent = copy.hours;
    side.appendChild(hours);
  }

  const links = document.createElement("div");
  links.className = "stay-links";
  const official = createExternalLink(item.links?.official_website, t("Sitio oficial", "Official site"), item.name);
  const institutional = createExternalLink(item.links?.institutional_url, t("Fuente ICT / CATCCAS", "ICT / CATCCAS source"), item.name);
  const maps = createExternalLink(item.links?.google_maps_url, "Google Maps", item.name);
  const noteBtn = document.createElement("button");
  noteBtn.className = "text-button";
  noteBtn.type = "button";
  noteBtn.dataset.notebookToggle = "";
  noteBtn.dataset.nbKind = "food";
  noteBtn.dataset.nbId = item.id;
  noteBtn.dataset.nbLabel = item.name;
  noteBtn.dataset.nbDetail = item.price_range_crc
    ? `${primary}`
    : copy.dishes?.[0] || FOOD_PLACE_LABELS[item.place] || t("Caribe", "Caribbean");
  noteBtn.setAttribute("aria-pressed", "false");
  noteBtn.textContent = t("Anotar", "Save");
  if (official) links.appendChild(official);
  else if (institutional) links.appendChild(institutional);
  if (maps) links.appendChild(maps);
  links.appendChild(noteBtn);
  side.appendChild(links);

  appendRow(row, photo, main, side);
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
    metaParts.push(t("opciones vegetarianas", "vegetarian options"));
  }
  const nextZone = metaParts.join(", ");
  if (zoneEl.textContent !== nextZone) {
    zoneEl.textContent = nextZone;
  }
}

export function initFood({ onSelectMapStop, onSyncNotebook } = {}) {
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
      state.zone === "all"
        ? t("Dónde comer en el Caribe", "Where to eat in the Caribbean")
        : t(`Dónde comer en ${placeLabel}`, `Where to eat in ${placeLabel}`);
    if (titleEl && titleEl.textContent !== nextTitle) {
      titleEl.textContent = nextTitle;
    }

    if (leadEl) {
      leadEl.textContent = t(
        "Listado curado y verificado con fuentes del ICT, CATCCAS y cartas oficiales. Confirma horarios antes de salir.",
        "Curated directory verified with ICT, CATCCAS, and official menus. Confirm opening hours before heading out."
      );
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
      const vegSuffix = state.vegOnly
        ? t(" con opciones vegetarianas", " with vegetarian options")
        : "";
      const area = state.zone === "all"
        ? t("Limón, Cahuita y Puerto Viejo", "Limón, Cahuita, and Puerto Viejo")
        : placeLabel;
      countEl.textContent = t(
        `${filtered.length} ${noun}${vegSuffix} en ${area}, verificación al 16 de diciembre de 2026.`,
        `${filtered.length} ${noun}${vegSuffix} in ${area}, verified December 16, 2026.`
      );
    }

    if (moreBtn) {
      const hasOverflow = filtered.length > INITIAL_LIMIT;
      moreBtn.hidden = !hasOverflow;
      if (hasOverflow) {
        moreBtn.setAttribute("aria-expanded", String(state.expanded));
        const remaining = filtered.length - INITIAL_LIMIT;
        const label = $(".food-more-label", moreBtn);
        if (label) {
          label.textContent = state.expanded
            ? t("Mostrar menos", "Show less")
            : t(`Ver ${plural(remaining, "lugar", "lugares")} más`, `Show ${remaining} more`);
        }
      }
    }

    const mutateList = () => {
      if (!visibleItems.length) {
        const empty = document.createElement("li");
        empty.className = "stay-empty";
        empty.dataset.key = "__empty__";
        empty.textContent = t(
          'No hay locales para ese filtro. Prueba en "Todos" o cambia la zona.',
          'No places match that filter. Try switching to "All" or another zone.'
        );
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
